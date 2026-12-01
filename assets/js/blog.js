/**
 * Live Blogger Integration for QR Code Studio Pro (by Cloudexify)
 * Primary: /api/blog (Vercel Serverless Function driven by Environment Variables)
 * Fallback: Blogger JSONP feed for local static servers without /api/blog
 */

const DEFAULT_BLOGGER_URL = 'https://qr-code-cloudexify.blogspot.com';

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

function sanitizePostHtml(html = '') {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html);
  tpl.content.querySelectorAll('script, iframe, object, embed, form').forEach((el) => el.remove());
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

function normalizeJsonpEntry(entry) {
  const title = entry.title?.$t || 'Untitled Post';
  const content = entry.content?.$t || entry.summary?.$t || '';
  const text = stripHtml(content);
  const excerpt = text.length > 155 ? `${text.slice(0, 152)}...` : text;
  const linkObj = (entry.link || []).find((l) => l.rel === 'alternate');
  const url = linkObj?.href || '';
  const id = entry.id?.$t?.split('post-').pop() || url;
  const published = entry.published?.$t || entry.updated?.$t || '';
  const author = entry.author?.[0]?.name?.$t || 'Cloudexify Team';
  const tags = (entry.category || []).map((c) => c.term).filter(Boolean);
  const thumb = entry.media$thumbnail?.url
    ? entry.media$thumbnail.url.replace(/\/s\d+(-c)?\//, '/w800/')
    : (String(content).match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] || '');

  return { id, title, excerpt, content, url, published, author, tags, image: thumb };
}

function fetchViaJsonp(bloggerUrl = DEFAULT_BLOGGER_URL, maxResults = 12) {
  return new Promise((resolve, reject) => {
    const cbName = `__cloudexifyBlogCb_${Date.now()}`;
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
      const entries = data?.feed?.entry || [];
      resolve(entries.map(normalizeJsonpEntry));
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('Unable to load Blogger feed.'));
    };

    const cleanUrl = bloggerUrl.replace(/\/+$/, '');
    script.src = `${cleanUrl}/feeds/posts/default?alt=json-in-script&max-results=${maxResults}&callback=${cbName}`;
    document.head.appendChild(script);
  });
}

export async function fetchBlogPosts(maxResults = 12) {
  try {
    const res = await fetch('/api/blog', { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok && Array.isArray(data.posts)) {
        return { posts: data.posts.slice(0, maxResults), source: data.source || DEFAULT_BLOGGER_URL };
      }
    }
  } catch {
    // Fall back to Blogger JSONP when running locally without Vercel serverless functions
  }

  const posts = await fetchViaJsonp(DEFAULT_BLOGGER_URL, maxResults);
  return { posts, source: DEFAULT_BLOGGER_URL };
}

function injectBlogSeoSchema(posts) {
  if (!posts.length) return;
  const existing = document.getElementById('dynamic-blog-jsonld');
  if (existing) existing.remove();

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'QR Code Studio Pro Blog by Cloudexify',
    url: DEFAULT_BLOGGER_URL,
    blogPost: posts.slice(0, 6).map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      description: p.excerpt,
      datePublished: p.published,
      author: { '@type': 'Person', name: p.author || 'Cloudexify' },
      url: p.url || DEFAULT_BLOGGER_URL,
      keywords: (p.tags || []).join(', '),
    })),
  };

  const script = document.createElement('script');
  script.id = 'dynamic-blog-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

function renderPostCard(post) {
  const tagsHtml = (post.tags || [])
    .slice(0, 3)
    .map((t) => `<span class="badge badge-purple">${escapeHtml(t)}</span>`)
    .join('');

  return `
    <article class="blog-card" data-blog-id="${escapeHtml(post.id)}">
      <div class="blog-card-media">
        ${post.image
          ? `<img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy" />`
          : `<div class="blog-card-fallback"><i data-lucide="file-text"></i><span>Cloudexify Insights</span></div>`}
      </div>
      <div class="blog-card-body">
        <div class="blog-card-meta">
          <span>${formatDate(post.published)}</span>
          <span>&bull;</span>
          <span>${escapeHtml(post.author || 'Cloudexify')}</span>
        </div>
        <h3 class="blog-card-title">${escapeHtml(post.title)}</h3>
        <p class="blog-card-excerpt">${escapeHtml(post.excerpt || 'Read the full article from Cloudexify.')}</p>
        ${tagsHtml ? `<div class="blog-card-tags">${tagsHtml}</div>` : ''}
        <div class="blog-card-footer">
          <button type="button" class="btn btn-secondary btn-xs" data-read-post="${escapeHtml(post.id)}">
            <i data-lucide="book-open"></i>
            <span>Read Article</span>
          </button>
          ${post.url ? `<a href="${escapeHtml(post.url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-xs" title="Open on Blogger"><i data-lucide="external-link"></i></a>` : ''}
        </div>
      </div>
    </article>
  `;
}

export function openArticleModal(post) {
  const backdrop = document.getElementById('blog-modal-backdrop');
  const titleEl = document.getElementById('blog-modal-title');
  const metaEl = document.getElementById('blog-modal-meta');
  const bodyEl = document.getElementById('blog-modal-body');
  const extLink = document.getElementById('blog-modal-external');

  if (!backdrop || !titleEl || !bodyEl) return;

  titleEl.textContent = post.title;
  if (metaEl) {
    metaEl.textContent = `${formatDate(post.published)} • By ${post.author || 'Cloudexify Team'}`;
  }
  bodyEl.innerHTML = sanitizePostHtml(post.content || `<p>${escapeHtml(post.excerpt)}</p>`);

  if (extLink) {
    if (post.url) {
      extLink.href = post.url;
      extLink.classList.remove('hidden');
    } else {
      extLink.classList.add('hidden');
    }
  }

  backdrop.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  const close = () => {
    backdrop.classList.add('hidden');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onEsc);
  };
  const onEsc = (e) => {
    if (e.key === 'Escape') close();
  };

  document.getElementById('blog-modal-close')?.addEventListener('click', close, { once: true });
  backdrop.onclick = (e) => {
    if (e.target === backdrop) close();
  };
  document.addEventListener('keydown', onEsc);
}

function renderEmptyOrError(gridEl, message) {
  gridEl.innerHTML = `
    <div class="card" style="grid-column: 1 / -1;">
      <div class="empty-state" style="padding:36px 20px;">
        <div class="empty-icon"><i data-lucide="rss"></i></div>
        <h3 class="empty-title">No blog posts published yet</h3>
        <p class="empty-desc">${escapeHtml(message)}</p>
        <a href="${DEFAULT_BLOGGER_URL}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">
          <i data-lucide="external-link"></i>
          <span>Visit Blogger</span>
        </a>
      </div>
    </div>
  `;
  window.lucide?.createIcons({ root: gridEl });
}

export async function initHomeBlogSection() {
  const gridEl = document.getElementById('home-blog-grid');
  if (!gridEl) return;

  try {
    const { posts } = await fetchBlogPosts(6);
    if (!posts.length) {
      renderEmptyOrError(gridEl, 'Publish your first post on Blogger and it will appear here automatically.');
      return;
    }

    injectBlogSeoSchema(posts);
    const visible = posts.slice(0, 3);
    gridEl.innerHTML = visible.map(renderPostCard).join('');
    window.lucide?.createIcons({ root: gridEl });

    gridEl.querySelectorAll('[data-read-post]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const post = visible.find((p) => p.id === btn.dataset.readPost);
        if (post) openArticleModal(post);
      });
    });
  } catch {
    renderEmptyOrError(gridEl, 'Posts from qr-code-cloudexify.blogspot.com will appear here once published.');
  }
}

export async function initBlogPage() {
  const gridEl = document.getElementById('blog-page-grid');
  const tagsEl = document.getElementById('blog-tag-filters');
  const searchEl = document.getElementById('blog-search-input');
  if (!gridEl) return;

  let allPosts = [];
  let activeTag = 'All';
  let query = '';

  const renderFiltered = () => {
    const q = query.trim().toLowerCase();
    const filtered = allPosts.filter((p) => {
      const matchTag = activeTag === 'All' || (p.tags || []).includes(activeTag);
      const matchQ = !q || p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q) || (p.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchTag && matchQ;
    });

    if (!filtered.length) {
      renderEmptyOrError(gridEl, allPosts.length ? 'No articles match your current filter or keyword.' : 'Publish your first post on Blogger and it will sync here automatically.');
      return;
    }

    gridEl.innerHTML = filtered.map(renderPostCard).join('');
    window.lucide?.createIcons({ root: gridEl });

    gridEl.querySelectorAll('[data-read-post]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const post = filtered.find((p) => p.id === btn.dataset.readPost);
        if (post) openArticleModal(post);
      });
    });
  };

  try {
    const { posts } = await fetchBlogPosts(20);
    allPosts = posts;
    injectBlogSeoSchema(allPosts);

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
    renderEmptyOrError(gridEl, 'Unable to reach Blogger feed right now. Please publish a post or check your network.');
  }
}
