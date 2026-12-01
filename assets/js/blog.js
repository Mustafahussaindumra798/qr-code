/**
 * Headless Blogger CMS Client & Real-Time View Counter
 * Primary: /api/blog & /api/views (Vercel Serverless Functions)
 * Fallback: Blogger JSONP + LocalStorage views for local static servers
 */

const DEFAULT_BLOGGER_URL = 'https://qr-code-cloudexify.blogspot.com';
const LOCAL_VIEWS_KEY = 'qr_studio_blog_local_views_v1';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

function sanitizePostHtml(html = '') {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html);
  tpl.content.querySelectorAll('script, iframe, object, embed, form').forEach((el) => el.remove());
  tpl.content.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src');
    if (src) img.setAttribute('src', upgradeBloggerImageUrl(src));
    img.setAttribute('loading', 'lazy');
  });
  tpl.content.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((attr) => {
      if (attr.name.toLowerCase().startsWith('on')) {
        el.removeAttribute(attr.name);
      }
      if (attr.name === 'href' || attr.name === 'src') {
        const val = attr.value.trim().toLowerCase();
        if (val.startsWith('javascript:')) {
          el.removeAttribute(attr.name);
        }
      }
    });
  });
  return tpl.innerHTML;
}

function formatDate(iso = '') {
  if (!iso) return 'Recent';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatViews(count = 0) {
  const n = Number(count) || 0;
  return `${n.toLocaleString()} ${n === 1 ? 'view' : 'views'}`;
}

function normalizeJsonpEntry(entry) {
  const title = entry.title?.$t || 'Untitled Post';
  const content = entry.content?.$t || entry.summary?.$t || '';
  const plainText = stripHtml(content);
  const excerpt = plainText.length > 160 ? `${plainText.slice(0, 157)}...` : plainText;
  const linkObj = (entry.link || []).find((l) => l.rel === 'alternate');
  const rawId = entry.id?.$t || linkObj?.href || '';
  const id = rawId.includes('post-') ? rawId.split('post-').pop() : rawId;
  const published = entry.published?.$t || entry.updated?.$t || '';
  const author = entry.author?.[0]?.name?.$t || 'Cloudexify Team';
  const tags = (entry.category || []).map((c) => c.term).filter(Boolean);
  const firstImg = String(content).match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] || '';
  const image = upgradeBloggerImageUrl(firstImg || entry.media$thumbnail?.url || '');
  const readTime = Math.max(1, Math.ceil(plainText.split(/\s+/).filter(Boolean).length / 200));

  return { id, title, excerpt, content, published, author, tags, image, readTime };
}

function fetchViaJsonp(url) {
  return new Promise((resolve, reject) => {
    const cbName = `__cloudexifyBlogCb_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const script = document.createElement('script');
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Blogger JSONP request timed out.'));
    }, 8000);

    function cleanup() {
      clearTimeout(timer);
      delete window[cbName];
      script.remove();
    }

    window[cbName] = (data) => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('Unable to load Blogger feed.'));
    };

    script.src = `${url}&callback=${cbName}`;
    document.head.appendChild(script);
  });
}

export async function fetchBlogPosts(maxResults = 12) {
  try {
    const res = await fetch(`/api/blog?t=${Date.now()}`, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && Array.isArray(data.posts)) {
        return data.posts.slice(0, maxResults);
      }
    }
  } catch {
    // Fallback to JSONP locally
  }

  const data = await fetchViaJsonp(`${DEFAULT_BLOGGER_URL}/feeds/posts/default?alt=json-in-script&max-results=${maxResults}`);
  return (data?.feed?.entry || []).map(normalizeJsonpEntry);
}

export async function fetchSinglePost(postId) {
  try {
    const res = await fetch(`/api/blog?id=${encodeURIComponent(postId)}`, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && data.post) return data.post;
    }
  } catch {
    // Fallback to JSONP locally
  }

  try {
    const data = await fetchViaJsonp(`${DEFAULT_BLOGGER_URL}/feeds/posts/default/${encodeURIComponent(postId)}?alt=json-in-script`);
    if (data?.entry) return normalizeJsonpEntry(data.entry);
  } catch {
    // Try list search fallback
  }

  const all = await fetchBlogPosts(20);
  return all.find((p) => p.id === postId) || null;
}

/* ---------------- Real-Time View Counter ---------------- */

function getLocalViewsMap() {
  try { return JSON.parse(localStorage.getItem(LOCAL_VIEWS_KEY) || '{}'); } catch { return {}; }
}

async function fetchBatchViews(ids = []) {
  if (!ids.length) return {};
  try {
    const res = await fetch(`/api/views?ids=${encodeURIComponent(ids.join(','))}`, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && data.counts) return data.counts;
    }
  } catch {
    // Fallback to local views
  }
  const local = getLocalViewsMap();
  const out = {};
  ids.forEach((id) => { out[id] = local[id] || 0; });
  return out;
}

async function incrementPostView(postId) {
  try {
    const res = await fetch(`/api/views?id=${encodeURIComponent(postId)}`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && typeof data.views === 'number') return data.views;
    }
  } catch {
    // Fallback to local views
  }
  const local = getLocalViewsMap();
  const next = (Number(local[postId]) || 0) + 1;
  local[postId] = next;
  try { localStorage.setItem(LOCAL_VIEWS_KEY, JSON.stringify(local)); } catch { /* ignore */ }
  return next;
}

/* ---------------- SEO Helpers ---------------- */

function injectBlogSeoSchema(posts) {
  if (!posts.length) return;
  document.getElementById('dynamic-blog-jsonld')?.remove();

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'QR Code Studio Pro Blog by Cloudexify',
    blogPost: posts.slice(0, 6).map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      description: p.excerpt,
      datePublished: p.published,
      image: p.image || undefined,
      author: { '@type': 'Person', name: p.author || 'Cloudexify' },
      keywords: (p.tags || []).join(', '),
    })),
  };

  const script = document.createElement('script');
  script.id = 'dynamic-blog-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

function updateArticleSeo(post) {
  document.title = `${post.title} — QR Code Studio Pro Blog | Cloudexify`;
  const desc = post.excerpt || 'Read full article on QR Code Studio Pro.';
  const kw = (post.tags || []).join(', ');

  document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
  if (kw) document.querySelector('meta[name="keywords"]')?.setAttribute('content', kw);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', post.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', desc);

  document.getElementById('dynamic-article-jsonld')?.remove();
  const script = document.createElement('script');
  script.id = 'dynamic-article-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: desc,
    datePublished: post.published,
    image: post.image || undefined,
    author: { '@type': 'Person', name: post.author || 'Cloudexify' },
    publisher: { '@type': 'Organization', name: 'Cloudexify', url: 'https://www.cloudexify.site' },
    keywords: kw,
  });
  document.head.appendChild(script);
}

/* ---------------- Card & Page Renderers ---------------- */

function renderPostCard(post, views = 0) {
  const tagsHtml = (post.tags || [])
    .slice(0, 3)
    .map((t) => `<span class="badge badge-purple">${escapeHtml(t)}</span>`)
    .join('');
  const articleHref = `./article.html?id=${encodeURIComponent(post.id)}`;

  return `
    <article class="blog-card" data-blog-id="${escapeHtml(post.id)}">
      <a href="${articleHref}" class="blog-card-media" aria-label="${escapeHtml(post.title)}">
        ${post.image
          ? `<img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy" />`
          : `<div class="blog-card-fallback"><i data-lucide="file-text"></i><span>Cloudexify Insights</span></div>`}
      </a>
      <div class="blog-card-body">
        <div class="blog-card-meta">
          <span>${formatDate(post.published)}</span>
          <span>&bull;</span>
          <span>${post.readTime || 1} min read</span>
          <span class="blog-views-pill"><i data-lucide="eye"></i> ${formatViews(views)}</span>
        </div>
        <h3 class="blog-card-title"><a href="${articleHref}">${escapeHtml(post.title)}</a></h3>
        <p class="blog-card-excerpt">${escapeHtml(post.excerpt || 'Read the full article on QR Code Studio Pro.')}</p>
        ${tagsHtml ? `<div class="blog-card-tags">${tagsHtml}</div>` : ''}
        <div class="blog-card-footer">
          <a href="${articleHref}" class="btn btn-secondary btn-xs" style="width:100%;">
            <i data-lucide="book-open"></i>
            <span>Read Article</span>
          </a>
        </div>
      </div>
    </article>
  `;
}

function renderEmptyState(gridEl, message) {
  gridEl.innerHTML = `
    <div class="card" style="grid-column: 1 / -1;">
      <div class="empty-state" style="padding:36px 20px;">
        <div class="empty-icon"><i data-lucide="file-text"></i></div>
        <h3 class="empty-title">No articles available yet</h3>
        <p class="empty-desc">${escapeHtml(message)}</p>
        <a href="./app.html#create" class="btn btn-primary btn-sm">Launch QR Studio</a>
      </div>
    </div>
  `;
  window.lucide?.createIcons({ root: gridEl });
}

export async function initHomeBlogSection() {
  const gridEl = document.getElementById('home-blog-grid');
  if (!gridEl) return;

  try {
    const posts = await fetchBlogPosts(6);
    if (!posts.length) {
      renderEmptyState(gridEl, 'New guides and articles will appear here automatically as soon as they are published.');
      return;
    }

    injectBlogSeoSchema(posts);
    const visible = posts.slice(0, 3);
    const viewsMap = await fetchBatchViews(visible.map((p) => p.id));

    gridEl.innerHTML = visible.map((p) => renderPostCard(p, viewsMap[p.id] || 0)).join('');
    window.lucide?.createIcons({ root: gridEl });
  } catch {
    renderEmptyState(gridEl, 'Articles are syncing. Please check back shortly.');
  }
}

export async function initBlogPage() {
  const gridEl = document.getElementById('blog-page-grid');
  const tagsEl = document.getElementById('blog-tag-filters');
  const searchEl = document.getElementById('blog-search-input');
  if (!gridEl) return;

  let allPosts = [];
  let viewsMap = {};
  let activeTag = 'All';
  let query = '';

  const renderFiltered = () => {
    const q = query.trim().toLowerCase();
    const filtered = allPosts.filter((p) => {
      const matchTag = activeTag === 'All' || (p.tags || []).includes(activeTag);
      const matchQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchTag && matchQ;
    });

    if (!filtered.length) {
      renderEmptyState(gridEl, allPosts.length ? 'No articles match your current filter or keyword.' : 'New articles will appear here automatically.');
      return;
    }

    gridEl.innerHTML = filtered.map((p) => renderPostCard(p, viewsMap[p.id] || 0)).join('');
    window.lucide?.createIcons({ root: gridEl });
  };

  try {
    allPosts = await fetchBlogPosts(20);
    injectBlogSeoSchema(allPosts);
    viewsMap = await fetchBatchViews(allPosts.map((p) => p.id));

    const uniqueTags = ['All', ...new Set(allPosts.flatMap((p) => p.tags || []))];
    if (tagsEl && uniqueTags.length > 1) {
      tagsEl.innerHTML = uniqueTags
        .map((t) => `<button type="button" class="filter-pill ${t === activeTag ? 'active' : ''}" data-blog-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`)
        .join('');
      tagsEl.querySelectorAll('[data-blog-tag]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTag = btn.dataset.blogTag;
          tagsEl.querySelectorAll('[data-blog-tag]').forEach((b) => b.classList.toggle('active', b.dataset.blogTag === activeTag));
          renderFiltered();
        });
      });
    }

    searchEl?.addEventListener('input', (e) => {
      query = e.target.value;
      renderFiltered();
    });

    renderFiltered();
  } catch {
    renderEmptyState(gridEl, 'Unable to load articles right now. Please try again shortly.');
  }
}

export async function initArticlePage() {
  const mount = document.getElementById('article-content-mount');
  if (!mount) return;

  const params = new URLSearchParams(window.location.search);
  const postId = params.get('id') || '';

  if (!postId) {
    mount.innerHTML = `
      <div class="card"><div class="empty-state">
        <h2 class="empty-title">Article not specified</h2>
        <p class="empty-desc">Choose an article from our Blog Hub to read.</p>
        <a href="./blog.html" class="btn btn-primary btn-sm">Browse All Articles</a>
      </div></div>`;
    return;
  }

  try {
    const post = await fetchSinglePost(postId);
    if (!post) {
      mount.innerHTML = `
        <div class="card"><div class="empty-state">
          <h2 class="empty-title">Article not found</h2>
          <p class="empty-desc">This article may have been moved or removed.</p>
          <a href="./blog.html" class="btn btn-primary btn-sm">Back to Blog</a>
        </div></div>`;
      return;
    }

    updateArticleSeo(post);
    const liveViews = await incrementPostView(post.id);

    const tagsHtml = (post.tags || [])
      .map((t) => `<span class="badge badge-purple">${escapeHtml(t)}</span>`)
      .join('');

    mount.innerHTML = `
      <header class="article-header">
        ${tagsHtml ? `<div class="blog-card-tags" style="margin-bottom:14px;">${tagsHtml}</div>` : ''}
        <h1 class="article-title">${escapeHtml(post.title)}</h1>
        <div class="article-meta-bar">
          <span>By <strong>${escapeHtml(post.author || 'Cloudexify Team')}</strong></span>
          <span>&bull;</span>
          <span>${formatDate(post.published)}</span>
          <span>&bull;</span>
          <span>${post.readTime || 1} min read</span>
          <span>&bull;</span>
          <span class="blog-views-pill"><i data-lucide="eye"></i> ${formatViews(liveViews)}</span>
        </div>
      </header>

      ${post.image ? `
        <div class="article-cover">
          <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" />
        </div>
      ` : ''}

      <div class="prose-card article-prose">
        ${sanitizePostHtml(post.content || `<p>${escapeHtml(post.excerpt)}</p>`)}
      </div>

      <div class="article-cta-box">
        <div>
          <h3>Ready to design your own QR code?</h3>
          <p>Create custom gradient, branded, and vector SVG QR codes 100% free in our Studio.</p>
        </div>
        <a href="./app.html#create" class="btn btn-primary">Launch QR Studio</a>
      </div>
    `;
    window.lucide?.createIcons({ root: mount });
  } catch {
    mount.innerHTML = `
      <div class="card"><div class="empty-state">
        <h2 class="empty-title">Unable to load article</h2>
        <p class="empty-desc">Please check your connection and try again.</p>
        <a href="./blog.html" class="btn btn-secondary btn-sm">Back to Blog</a>
      </div></div>`;
  }
}
