/**
 * Vercel Serverless Function: /api/blog
 * Real-time headless Blogger CMS proxy using Vercel Environment Variables:
 *   - BLOGGER_URL (e.g. https://qr-code-cloudexify.blogspot.com)
 *   - BLOGGER_MAX_RESULTS (optional, default 12)
 *   - BLOGGER_API_KEY (optional, Google Blogger Data API v3)
 *   - BLOGGER_BLOG_ID (optional, used with BLOGGER_API_KEY)
 *
 * Supports:
 *   GET /api/blog          -> returns list of posts
 *   GET /api/blog?id=12345 -> returns single full post by ID
 */

function stripHtml(html = '') {
  return String(html)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function upgradeBloggerImageUrl(url = '') {
  if (!url) return '';
  return String(url)
    .replace(/^http:\/\//i, 'https://')
    .replace(/\/s\d+(-c)?\//, '/w1200/')
    .replace(/=s\d+(-c)?$/, '=w1200');
}

function extractFirstImage(html = '', mediaThumb = '') {
  const imgMatch = String(html).match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1]) {
    return upgradeBloggerImageUrl(imgMatch[1]);
  }
  if (mediaThumb) {
    return upgradeBloggerImageUrl(mediaThumb);
  }
  return '';
}

function estimateReadingTime(text = '') {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function normalizeFeedEntry(entry) {
  const title = entry.title?.$t || 'Untitled Post';
  const content = entry.content?.$t || entry.summary?.$t || '';
  const plainText = stripHtml(content);
  const excerpt = plainText.length > 160 ? `${plainText.slice(0, 157)}...` : plainText;
  const linkObj = (entry.link || []).find((l) => l.rel === 'alternate');
  const rawId = entry.id?.$t || linkObj?.href || '';
  const id = rawId.includes('post-') ? rawId.split('post-').pop() : rawId;
  const published = entry.published?.$t || entry.updated?.$t || '';
  const updated = entry.updated?.$t || published;
  const author = entry.author?.[0]?.name?.$t || 'Cloudexify Team';
  const tags = (entry.category || []).map((c) => c.term).filter(Boolean);
  const image = extractFirstImage(content, entry.media$thumbnail?.url || '');
  const readTime = estimateReadingTime(plainText);

  return { id, title, excerpt, content, published, updated, author, tags, image, readTime };
}

function normalizeApiItem(item) {
  const content = item.content || '';
  const plainText = stripHtml(content);
  const excerpt = plainText.length > 160 ? `${plainText.slice(0, 157)}...` : plainText;
  const image = upgradeBloggerImageUrl(item.images?.[0]?.url || '') || extractFirstImage(content);
  return {
    id: String(item.id),
    title: item.title || 'Untitled Post',
    excerpt,
    content,
    published: item.published || item.updated || '',
    updated: item.updated || item.published || '',
    author: item.author?.displayName || 'Cloudexify Team',
    tags: item.labels || [],
    image,
    readTime: estimateReadingTime(plainText),
  };
}

export default async function handler(req, res) {
  const baseUrl = (process.env.BLOGGER_URL || 'https://qr-code-cloudexify.blogspot.com').replace(/\/+$/, '');
  const maxResults = Math.min(25, Math.max(1, Number(process.env.BLOGGER_MAX_RESULTS) || 12));
  const apiKey = process.env.BLOGGER_API_KEY || '';
  const blogId = process.env.BLOGGER_BLOG_ID || '';
  const postId = req.query?.id ? String(req.query.id).trim() : '';

  try {
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');

    // Single post fetch: /api/blog?id=...
    if (postId) {
      let post = null;
      if (apiKey && blogId) {
        const singleApi = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(postId)}?key=${encodeURIComponent(apiKey)}&fetchImages=true`;
        const r = await fetch(singleApi, { cache: 'no-store' });
        if (r.ok) {
          post = normalizeApiItem(await r.json());
        }
      }
      if (!post) {
        const feedUrl = `${baseUrl}/feeds/posts/default/${encodeURIComponent(postId)}?alt=json`;
        const r = await fetch(feedUrl, { cache: 'no-store', headers: { Accept: 'application/json' } });
        if (r.ok) {
          const data = await r.json();
          if (data?.entry) post = normalizeFeedEntry(data.entry);
        }
      }
      if (!post) {
        return res.status(404).json({ ok: false, error: 'Article not found.' });
      }
      return res.status(200).json({ ok: true, post });
    }

    // List all posts: /api/blog
    let posts = [];
    if (apiKey && blogId) {
      const apiUrl = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts?key=${encodeURIComponent(apiKey)}&maxResults=${maxResults}&fetchImages=true`;
      const r = await fetch(apiUrl, { cache: 'no-store' });
      if (!r.ok) throw new Error(`Blogger API HTTP ${r.status}`);
      const data = await r.json();
      posts = (data.items || []).map(normalizeApiItem);
    } else {
      const feedUrl = `${baseUrl}/feeds/posts/default?alt=json&max-results=${maxResults}`;
      const r = await fetch(feedUrl, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!r.ok) throw new Error(`Blogger feed HTTP ${r.status}`);
      const data = await r.json();
      const entries = data?.feed?.entry || [];
      posts = entries.map(normalizeFeedEntry);
    }

    return res.status(200).json({ ok: true, posts });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err.message || 'Failed to fetch Blogger posts.',
      posts: [],
    });
  }
}
