/**
 * Dashboard View — Redesigned Executive SaaS Overview
 */

import { renderQrToElement } from './qr-generator.js';
import { getQrTypeMeta, QR_TYPES, validateAndBuildPayload } from './qr-types.js';
import { getDesigns } from './storage.js';
import { QR_TEMPLATES } from './templates.js';
import { escapeHtml, formatDate, refreshIcons } from './utils.js';

const QUICK_CREATE_CARDS = [
  {
    type: 'url',
    title: 'Website QR',
    desc: 'Link to any URL, landing page, or portfolio.',
    icon: 'globe',
    accent: 'purple',
  },
  {
    type: 'text',
    title: 'Text QR',
    desc: 'Encode plain or multi-line offline messages.',
    icon: 'file-text',
    accent: 'cyan',
  },
  {
    type: 'wifi',
    title: 'Wi-Fi QR',
    desc: 'Let guests connect without typing passwords.',
    icon: 'wifi',
    accent: 'green',
  },
  {
    type: 'vcard',
    title: 'vCard QR',
    desc: 'Share digital contact cards to any phone.',
    icon: 'contact',
    accent: 'amber',
  },
];

export function renderDashboardView(
  container,
  { onQuickCreate, onQuickCreateType, onOpenDesign, onViewAllDesigns, onBrowseTemplates, onUseTemplate }
) {
  if (!container) return;

  const designs = getDesigns();
  const totalDesigns = designs.length;
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentCount = designs.filter((d) => new Date(d.createdAt).getTime() >= sevenDaysAgo).length;

  const todayStr = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const recentDesigns = designs.slice(0, 4);

  container.innerHTML = `
    <!-- Top Welcome Header -->
    <div class="dash-header-bar">
      <div>
        <div class="dash-date-pill">
          <i data-lucide="calendar"></i>
          <span>${escapeHtml(todayStr)}</span>
        </div>
        <h2 class="dash-welcome-title">Welcome back to QR Studio Pro</h2>
        <p class="dash-welcome-sub">Manage your saved QR library, launch new designs, or start from curated presets.</p>
      </div>
      <div class="dash-header-actions">
        <button type="button" class="btn btn-secondary" id="dash-templates-btn">
          <i data-lucide="gallery-vertical"></i>
          <span>Browse Templates</span>
        </button>
        <button type="button" class="btn btn-primary" id="dash-quick-create-btn">
          <i data-lucide="plus"></i>
          <span>Create New QR</span>
        </button>
      </div>
    </div>

    <!-- 4 Modern Metric Cards -->
    <div class="stats-grid">
      <div class="stat-card">
        <div>
          <div class="stat-label">Total QR Designs</div>
          <div class="stat-value">${totalDesigns}</div>
          <div class="stat-sub">Saved in LocalStorage</div>
        </div>
        <div class="stat-icon"><i data-lucide="folders"></i></div>
      </div>

      <div class="stat-card">
        <div>
          <div class="stat-label">QR Types Available</div>
          <div class="stat-value">${QR_TYPES.length}</div>
          <div class="stat-sub">URL, vCard, Wi-Fi &amp; more</div>
        </div>
        <div class="stat-icon cyan"><i data-lucide="qr-code"></i></div>
      </div>

      <div class="stat-card">
        <div>
          <div class="stat-label">Recently Saved</div>
          <div class="stat-value">${recentCount}</div>
          <div class="stat-sub">Created in last 7 days</div>
        </div>
        <div class="stat-icon green"><i data-lucide="clock"></i></div>
      </div>

      <div class="stat-card">
        <div>
          <div class="stat-label">Available Templates</div>
          <div class="stat-value">${QR_TEMPLATES.length}</div>
          <div class="stat-sub">Across 6 use-case categories</div>
        </div>
        <div class="stat-icon amber"><i data-lucide="gallery-vertical"></i></div>
      </div>
    </div>

    <!-- Quick Create Shortcut Cards -->
    <div class="dash-section">
      <div class="dash-section-head">
        <div>
          <h3 class="dash-section-title">Quick Create</h3>
          <p class="dash-section-desc">Jump straight into the studio with a pre-selected format</p>
        </div>
      </div>
      <div class="quick-create-grid">
        ${QUICK_CREATE_CARDS.map((card) => `
          <button type="button" class="quick-create-card" data-quick-type="${card.type}">
            <div class="qc-icon ${card.accent}">
              <i data-lucide="${card.icon}"></i>
            </div>
            <div class="qc-body">
              <div class="qc-title">${escapeHtml(card.title)}</div>
              <div class="qc-desc">${escapeHtml(card.desc)}</div>
            </div>
            <div class="qc-footer">
              <span>Create</span>
              <i data-lucide="arrow-right"></i>
            </div>
          </button>
        `).join('')}
      </div>
    </div>

    <!-- Recent Designs Section -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Recent Designs</h3>
          <p class="card-desc">Your latest QR codes saved in this workspace</p>
        </div>
        ${totalDesigns > 0 ? '<button type="button" class="btn btn-ghost btn-xs" id="dash-view-all-btn">View All Library</button>' : ''}
      </div>
      <div class="card-body">
        ${recentDesigns.length === 0 ? `
          <div class="empty-state-graphic">
            <div class="css-qr-illustration" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
              <span></span><span></span><span></span><span></span>
              <span></span>
            </div>
            <h4 class="empty-title">Your QR design library is empty</h4>
            <p class="empty-desc">Create your first custom QR code with brand colors, patterns, and logos, then save it here for instant reuse.</p>
            <button type="button" class="btn btn-primary" id="dash-empty-create-btn">
              <i data-lucide="plus"></i>
              <span>Create Your First QR</span>
            </button>
          </div>
        ` : `
          <div class="designs-grid">
            ${recentDesigns.map((d) => `
              <article class="design-card">
                <div class="design-thumb" id="dash-thumb-${d.id}"></div>
                <div class="design-card-body">
                  <div class="design-card-top">
                    <h4 class="design-card-title">${escapeHtml(d.name)}</h4>
                    <span class="badge badge-cyan">${escapeHtml(getQrTypeMeta(d.type).label)}</span>
                  </div>
                  <div class="design-card-date">Created ${formatDate(d.createdAt)}</div>
                  <div class="design-card-actions">
                    <button type="button" class="btn btn-primary btn-xs" data-dash-open="${d.id}">
                      <i data-lucide="pencil"></i>
                      <span>Open in Studio</span>
                    </button>
                  </div>
                </div>
              </article>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;

  refreshIcons(container);

  recentDesigns.forEach((d) => {
    const thumb = container.querySelector(`#dash-thumb-${d.id}`);
    const { payload } = validateAndBuildPayload(d.type, d.fields);
    renderQrToElement(thumb, payload, d.config, 140);
  });

  container.querySelector('#dash-quick-create-btn')?.addEventListener('click', onQuickCreate);
  container.querySelector('#dash-empty-create-btn')?.addEventListener('click', onQuickCreate);
  container.querySelector('#dash-templates-btn')?.addEventListener('click', onBrowseTemplates);
  container.querySelector('#dash-view-all-btn')?.addEventListener('click', onViewAllDesigns);

  container.querySelectorAll('[data-quick-type]').forEach((btn) => {
    btn.addEventListener('click', () => onQuickCreateType?.(btn.dataset.quickType));
  });

  container.querySelectorAll('[data-dash-open]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDesign(btn.dataset.dashOpen));
  });
}
