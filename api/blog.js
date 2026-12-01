/**
 * Vercel Serverless Function: /api/blog
 * Fetches live posts from Blogger using Vercel Environment Variables:
 *   - BLOGGER_URL (e.g. https://qr-code-cloudexify.blogspot.com)
 *   - BLOGGER_MAX_RESULTS (optional, default 12)
 *   - BLOGGER_API_KEY (optional, uses public Atom/JSON feed if omitted)
 *   - BLOGGER_BLOG_ID (optional, used only when BLOGGER_API_KEY is set)
 */

function stripHtml(html = '') {
  return String(html)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstImage(html = '', mediaThumb = '') {
  if (mediaThumb) {
    return mediaThumb.replace(/\/s\d+(-c)?\//, '/w800/');
  }
  const match = String(html).match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : '';
}

function normalizeFeedEntry(entry) {
  const title = entry.title?.$t || 'Untitled Post';
  const content = entry.content?.$t || entry.summary?.$t || '';
  const excerptText = stripHtml(content);
  const excerpt = excerptText.length > 155 ? `${excerptText.slice(0, 152)}...` : excerptText;
  const linkObj = (entry.link || []).find((l) => l.rel === 'alternate');
  const url = linkObj?.href || '';
  const id = entry.id?.$t?.split('post-').pop() || url;
  const published = entry.published?.$t || entry.updated?.$t || '';
  const author = entry.author?.[0]?.name?.$t || 'Cloudexify Team';
  const tags = (entry.category || []).map((c) => c.term).filter(Boolean);
  const image = extractFirstImage(content, entry.media$thumbnail?.url || '');

  return { id, title, excerpt, content, url, published, author, tags, image };
}

export default async function handler(req, res) {
  const baseUrl = (process.env.BLOGGER_URL || 'https://qr-code-cloudexify.blogspot.com').replace(/\/+$/, '');
  const maxResults = Math.min(25, Math.max(1, Number(process.env.BLOGGER_MAX_RESULTS) || 12));
  const apiKey = process.env.BLOGGER_API_KEY || '';
  const blogId = process.env.BLOGGER_BLOG_ID || '';

  try {
    let posts = [];

    if (apiKey && blogId) {
      const apiUrl = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts?key=${encodeURIComponent(apiKey)}&maxResults=${maxResults}&fetchImages=true`;
      const r = await fetch(apiUrl);
      if (!r.ok) throw new Error(`Blogger API HTTP ${r.status}`);
      const data = await r.json();
      posts = (data.items || []).map((item) => {
        const text = stripHtml(item.content || '');
        return {
          id: item.id,
          title: item.title || 'Untitled Post',
          excerpt: text.length > 155 ? `${text.slice(0, 152)}...` : text,
          content: item.content || '',
          url: item.url || '',
          published: item.published || item.updated || '',
          author: item.author?.displayName || 'Cloudexify Team',
          tags: item.labels || [],
          image: item.images?.[0]?.url || extractFirstImage(item.content || ''),
        };
      });
    } else {
      const feedUrl = `${baseUrl}/feeds/posts/default?alt=json&max-results=${maxResults}`;
      const r = await fetch(feedUrl, {
        headers: { Accept: 'application/json' },
      });
      if (!r.ok) throw new Error(`Blogger feed HTTP ${r.status}`);
      const data = await r.json();
      const entries = data?.feed?.entry || [];
      posts = entries.map(normalizeFeedEntry);
    }

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json({ ok: true, source: baseUrl, posts });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err.message || 'Failed to fetch Blogger posts.',
      posts: [],
    });
  }
}
