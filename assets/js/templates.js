/**
 * QR Templates Gallery & Presets
 * Categories: Business, Restaurant, Personal, Wi-Fi, Social Media, Events
 */

import { renderQrToElement } from './qr-generator.js';
import { getQrTypeMeta, validateAndBuildPayload } from './qr-types.js';
import { debounce, escapeHtml, openModal, refreshIcons } from './utils.js';

export const TEMPLATE_CATEGORIES = [
  'All Templates',
  'Business',
  'Restaurant',
  'Personal',
  'Wi-Fi',
  'Social Media',
  'Events',
];

export const QR_TEMPLATES = [
  {
    id: 'tpl-business-vcard',
    name: 'Executive Contact Card',
    category: 'Business',
    description: 'Clean corporate vCard with rounded modules and deep slate contrast.',
    type: 'vcard',
    fields: {
      fullName: 'Jordan Vance',
      firstName: 'Jordan',
      lastName: 'Vance',
      organization: 'Northstar Labs',
      jobTitle: 'Head of Design',
      phone: '+1 415 555 0198',
      email: 'jordan@northstar.io',
      website: 'https://northstar.io',
      address: '240 Market St, San Francisco, CA',
    },
    config: {
      fgColor: '#0F172A',
      bgColor: '#FFFFFF',
      useGradient: false,
      dotsType: 'rounded',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-business-deck',
    name: 'Company Pitch Deck',
    category: 'Business',
    description: 'High-contrast Electric Purple gradient for investor & sales materials.',
    type: 'url',
    fields: { url: 'https://company.example.com/deck' },
    config: {
      fgColor: '#6D28D9',
      bgColor: '#FFFFFF',
      useGradient: true,
      gradientStart: '#6D28D9',
      gradientEnd: '#2563EB',
      gradientType: 'linear',
      gradientRotation: 45,
      dotsType: 'classy-rounded',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 12,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-restaurant-menu',
    name: 'Tabletop Digital Menu',
    category: 'Restaurant',
    description: 'Warm amber-to-crimson gradient styled for table tents & coasters.',
    type: 'url',
    fields: { url: 'https://bistro.example.com/menu' },
    config: {
      fgColor: '#9A3412',
      bgColor: '#FFFBEB',
      useGradient: true,
      gradientStart: '#B45309',
      gradientEnd: '#DC2626',
      gradientType: 'linear',
      gradientRotation: 135,
      dotsType: 'dots',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-restaurant-feedback',
    name: 'Guest Review & Tip',
    category: 'Restaurant',
    description: 'Classic crisp square pattern for receipts and counter displays.',
    type: 'url',
    fields: { url: 'https://bistro.example.com/review' },
    config: {
      fgColor: '#18181B',
      bgColor: '#FFFFFF',
      useGradient: false,
      dotsType: 'square',
      cornersSquareType: 'square',
      cornersDotType: 'square',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-personal-portfolio',
    name: 'Minimalist Portfolio',
    category: 'Personal',
    description: 'Modern cyan-indigo gradient for resumes and personal websites.',
    type: 'url',
    fields: { url: 'https://alexmercer.dev' },
    config: {
      fgColor: '#0E7490',
      bgColor: '#FFFFFF',
      useGradient: true,
      gradientStart: '#0891B2',
      gradientEnd: '#6366F1',
      gradientType: 'linear',
      gradientRotation: 45,
      dotsType: 'extra-rounded',
      cornersSquareType: 'dot',
      cornersDotType: 'dot',
      margin: 12,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-wifi-guest',
    name: 'Guest Wi-Fi Access',
    category: 'Wi-Fi',
    description: 'Instant wireless onboarding card for offices, cafes, and Airbnb.',
    type: 'wifi',
    fields: {
      ssid: 'Guest_Network_5G',
      password: 'WelcomeGuest2026',
      security: 'WPA',
      hidden: false,
    },
    config: {
      fgColor: '#0F172A',
      bgColor: '#F8FAFC',
      useGradient: true,
      gradientStart: '#0284C7',
      gradientEnd: '#0D9488',
      gradientType: 'linear',
      gradientRotation: 0,
      dotsType: 'rounded',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-social-creator',
    name: 'Creator Link Hub',
    category: 'Social Media',
    description: 'Vibrant magenta-violet radial gradient for social bios and merch.',
    type: 'url',
    fields: { url: 'https://links.example.com/creator' },
    config: {
      fgColor: '#7E22CE',
      bgColor: '#FFFFFF',
      useGradient: true,
      gradientStart: '#8B5CF6',
      gradientEnd: '#EC4899',
      gradientType: 'radial',
      gradientRotation: 0,
      dotsType: 'dots',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 12,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-event-pass',
    name: 'Conference Check-In',
    category: 'Events',
    description: 'High-precision classy pattern built for badges, tickets, and signage.',
    type: 'url',
    fields: { url: 'https://summit.example.com/checkin' },
    config: {
      fgColor: '#1E1B4B',
      bgColor: '#FFFFFF',
      useGradient: false,
      dotsType: 'classy',
      cornersSquareType: 'square',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'H',
    },
  },
];

let activeCategory = 'All Templates';
let searchQuery = '';

function getFilteredTemplates() {
  const q = searchQuery.trim().toLowerCase();
  return QR_TEMPLATES.filter((t) => {
    const matchCat = activeCategory === 'All Templates' || t.category === activeCategory;
    const matchQuery =
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });
}

function renderTemplatesResults(container, onUseTemplate) {
  const resultsEl = container.querySelector('#templates-results-container');
  const countBadge = container.querySelector('#templates-count-badge');
  if (!resultsEl) return;

  const filtered = getFilteredTemplates();
  const popularIds = ['tpl-business-vcard', 'tpl-wifi-guest', 'tpl-social-creator'];

  if (countBadge) {
    countBadge.textContent = `${filtered.length} Presets`;
  }

  resultsEl.innerHTML = filtered.length === 0 ? `
    <div class="card">
      <div class="empty-state">
        <div class="empty-icon"><i data-lucide="search-x"></i></div>
        <h3 class="empty-title">No matching templates</h3>
        <p class="empty-desc">Try clearing your search keyword or switching to All Templates.</p>
        <button type="button" class="btn btn-secondary btn-sm" id="tpl-clear-filters-btn">Reset Filters</button>
      </div>
    </div>
  ` : `
    <div class="templates-grid" id="templates-grid">
      ${filtered.map((tpl) => `
        <article class="template-card">
          <div class="template-thumb" id="tpl-thumb-${tpl.id}">
            ${popularIds.includes(tpl.id) ? '<span class="tpl-popular-tag">Popular</span>' : ''}
          </div>
          <div class="template-card-body">
            <div class="design-card-top">
              <h3 class="template-card-title">${escapeHtml(tpl.name)}</h3>
              <span class="badge badge-purple">${escapeHtml(tpl.category)}</span>
            </div>
            <p class="template-card-desc">${escapeHtml(tpl.description)}</p>
            <div class="design-card-actions">
              <button type="button" class="btn btn-secondary btn-sm template-use-btn" data-use-template="${tpl.id}">
                <i data-lucide="wand-2"></i>
                <span>Use Template</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-preview-template="${tpl.id}" title="Preview template">
                <i data-lucide="eye"></i>
              </button>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
  `;

  refreshIcons(resultsEl);

  filtered.forEach((tpl) => {
    const thumb = resultsEl.querySelector(`#tpl-thumb-${tpl.id}`);
    const { payload } = validateAndBuildPayload(tpl.type, tpl.fields);
    renderQrToElement(thumb, payload, tpl.config, 140);
  });

  resultsEl.querySelector('#tpl-clear-filters-btn')?.addEventListener('click', () => {
    activeCategory = 'All Templates';
    searchQuery = '';
    renderTemplatesView(container, onUseTemplate);
  });

  bindTemplateCardActions(resultsEl, onUseTemplate);
}

function bindTemplateCardActions(scopeEl, onUseTemplate) {
  scopeEl.querySelectorAll('[data-preview-template]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = QR_TEMPLATES.find((t) => t.id === btn.dataset.previewTemplate);
      if (!tpl) return;
      const { payload } = validateAndBuildPayload(tpl.type, tpl.fields);
      openModal({
        title: tpl.name,
        bodyHtml: `
          <div style="display:flex;flex-direction:column;align-items:center;gap:12px;">
            <div id="modal-tpl-preview" style="padding:16px;background:var(--bg-input);border-radius:12px;border:1px solid var(--border-subtle);"></div>
            <div style="display:flex;gap:8px;">
              <span class="badge badge-purple">${escapeHtml(tpl.category)}</span>
              <span class="badge badge-cyan">${escapeHtml(getQrTypeMeta(tpl.type).label)}</span>
            </div>
            <p style="margin:0;text-align:center;">${escapeHtml(tpl.description)}</p>
          </div>
        `,
        confirmText: 'Use Template',
        onConfirm: () => {
          if (typeof onUseTemplate === 'function') onUseTemplate(tpl);
        },
      });
      const previewEl = document.getElementById('modal-tpl-preview');
      renderQrToElement(previewEl, payload, tpl.config, 200);
    });
  });

  scopeEl.querySelectorAll('[data-use-template]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = QR_TEMPLATES.find((t) => t.id === btn.dataset.useTemplate);
      if (tpl && typeof onUseTemplate === 'function') {
        onUseTemplate(tpl);
      }
    });
  });
}

export function renderTemplatesView(container, onUseTemplate) {
  if (!container) return;

  const q = searchQuery.trim().toLowerCase();
  const filtered = getFilteredTemplates();
  const featured = QR_TEMPLATES[1]; // Company Pitch Deck (Electric Purple-Blue)

  container.innerHTML = `
    <div class="page-section-header">
      <div>
        <h2>Explore QR Templates</h2>
        <p>Curated, colorful, and ready-to-customize QR code presets for business, events, and creators.</p>
      </div>
      <span class="badge badge-purple" id="templates-count-badge">${filtered.length} Presets</span>
    </div>

    ${activeCategory === 'All Templates' && !q ? `
      <div class="featured-template-banner" id="featured-template-banner">
        <div class="featured-template-info">
          <span class="badge badge-cyan" style="width:fit-content;">Featured Preset &bull; ${escapeHtml(featured.category)}</span>
          <h3>${escapeHtml(featured.name)}</h3>
          <p>${escapeHtml(featured.description)}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-use-template="${featured.id}">
              <i data-lucide="wand-2"></i>
              <span>Use Featured Template</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-preview-template="${featured.id}">
              <i data-lucide="eye"></i>
              <span>Preview</span>
            </button>
          </div>
        </div>
        <div class="featured-template-qr" id="featured-tpl-thumb"></div>
      </div>
    ` : ''}

    <div class="view-toolbar">
      <div class="filter-pills" role="tablist" aria-label="Template categories">
        ${TEMPLATE_CATEGORIES.map((cat) => `
          <button type="button" class="filter-pill ${activeCategory === cat ? 'active' : ''}" data-tpl-cat="${escapeHtml(cat)}">
            ${escapeHtml(cat)}
          </button>
        `).join('')}
      </div>
      <div class="toolbar-controls">
        <div class="toolbar-search">
          <i data-lucide="search"></i>
          <input type="search" id="tpl-search-input" class="input input-sm" value="${escapeHtml(searchQuery)}" placeholder="Search templates..." aria-label="Search templates" />
        </div>
      </div>
    </div>

    <div id="templates-results-container"></div>
  `;

  refreshIcons(container);

  const featuredBanner = container.querySelector('#featured-template-banner');
  const featuredThumb = container.querySelector('#featured-tpl-thumb');
  if (featuredBanner && featuredThumb) {
    const { payload } = validateAndBuildPayload(featured.type, featured.fields);
    renderQrToElement(featuredThumb, payload, featured.config, 148);
    bindTemplateCardActions(featuredBanner, onUseTemplate);
  }

  renderTemplatesResults(container, onUseTemplate);

  const debouncedSearch = debounce(() => {
    const showBanner = activeCategory === 'All Templates' && !searchQuery.trim();
    if (featuredBanner) featuredBanner.classList.toggle('hidden', !showBanner);
    renderTemplatesResults(container, onUseTemplate);
  }, 140);

  container.querySelector('#tpl-search-input')?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    debouncedSearch();
  });

  container.querySelectorAll('[data-tpl-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.tplCat;
      container.querySelectorAll('[data-tpl-cat]').forEach((b) => {
        b.classList.toggle('active', b.dataset.tplCat === activeCategory);
      });
      if (featuredBanner) {
        featuredBanner.classList.toggle('hidden', activeCategory !== 'All Templates' || Boolean(searchQuery.trim()));
      }
      renderTemplatesResults(container, onUseTemplate);
    });
  });
}
