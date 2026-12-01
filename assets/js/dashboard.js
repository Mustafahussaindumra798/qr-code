/**
 * Dashboard View — Executive SaaS Workspace with KPI Sparklines, Date-Filtered Charts & Activity
 */

import { renderAnalyticsCharts } from './analytics.js';
import { renderQrToElement } from './qr-generator.js';
import { getQrTypeMeta, QR_TYPES, validateAndBuildPayload } from './qr-types.js';
import { getDesigns, getNotifications } from './storage.js';
import { QR_TEMPLATES } from './templates.js';
import { animateCountUp, escapeHtml, formatDate, refreshIcons } from './utils.js';

const QUICK_CREATE_CARDS = [
  {
    type: 'url',
    title: 'Website QR',
    desc: 'Link to any URL, product, or landing page.',
    icon: 'globe',
    gradClass: 'grad-pb',
  },
  {
    type: 'wifi',
    title: 'Wi-Fi QR',
    desc: 'Connect guests to Wi-Fi without typing passwords.',
    icon: 'wifi',
    gradClass: 'grad-bc',
  },
  {
    type: 'vcard',
    title: 'Business Card QR',
    desc: 'Share contact details directly to phone contacts.',
    icon: 'contact',
    gradClass: 'grad-ec',
  },
  {
    type: 'text',
    title: 'Text QR',
    desc: 'Encode offline notes, codes, or multi-line text.',
    icon: 'file-text',
    gradClass: 'grad-op',
  },
];

let activeRangeDays = 7;

export function renderDashboardView(
  container,
  { onQuickCreate, onQuickCreateType, onOpenDesign, onViewAllDesigns, onBrowseTemplates, onViewAnalytics }
) {
  if (!container) return;

  const designs = getDesigns();
  const notifications = getNotifications();
  const totalDesigns = designs.length;
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentSavedCount = designs.filter((d) => new Date(d.createdAt).getTime() >= sevenDaysAgo).length;

  const todayStr = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const recentDesigns = designs.slice(0, 4);

  container.innerHTML = `
    <!-- A. Hero Section -->
    <div class="dash-hero-banner">
      <div class="dash-hero-content">
        <div class="dash-date-pill">
          <i data-lucide="calendar"></i>
          <span>${escapeHtml(todayStr)}</span>
        </div>
        <h2 class="dash-welcome-title">Your QR Design Workspace</h2>
        <p class="dash-welcome-sub">Create, customize and manage beautiful QR experiences.</p>
      </div>
      <div class="dash-header-actions">
        <button type="button" class="btn btn-secondary" id="dash-templates-btn">
          <i data-lucide="gallery-vertical"></i>
          <span>Explore Templates</span>
        </button>
        <button type="button" class="btn btn-primary" id="dash-quick-create-btn">
          <i data-lucide="plus"></i>
          <span>Create New QR</span>
        </button>
      </div>
    </div>

    <!-- B. Advanced KPI Cards with Micro Sparklines -->
    <div class="stats-grid">
      <div class="stat-card grad-purple-blue stagger-item">
        <div class="stat-top-row">
          <div>
            <div class="stat-label">Total QR Designs</div>
            <div class="stat-value" data-count-up="${totalDesigns}">0</div>
            <div class="stat-sub">Saved in LocalStorage</div>
          </div>
          <div class="stat-icon-grad grad-pb"><i data-lucide="qr-code"></i></div>
        </div>
        <svg class="kpi-sparkline" viewBox="0 0 120 28" fill="none" aria-hidden="true">
          <path d="M2 22 C 20 18, 30 8, 48 14 C 66 20, 82 4, 118 8" stroke="#9575FF" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>

      <div class="stat-card grad-blue-cyan stagger-item">
        <div class="stat-top-row">
          <div>
            <div class="stat-label">Saved This Week</div>
            <div class="stat-value" data-count-up="${recentSavedCount}">0</div>
            <div class="stat-sub">Last 7 days activity</div>
          </div>
          <div class="stat-icon-grad grad-bc"><i data-lucide="folders"></i></div>
        </div>
        <svg class="kpi-sparkline" viewBox="0 0 120 28" fill="none" aria-hidden="true">
          <rect x="6" y="14" width="10" height="12" rx="3" fill="rgba(54,215,234,0.35)"/>
          <rect x="24" y="10" width="10" height="16" rx="3" fill="rgba(54,215,234,0.5)"/>
          <rect x="42" y="16" width="10" height="10" rx="3" fill="rgba(54,215,234,0.4)"/>
          <rect x="60" y="6" width="10" height="20" rx="3" fill="rgba(54,215,234,0.7)"/>
          <rect x="78" y="11" width="10" height="15" rx="3" fill="rgba(54,215,234,0.55)"/>
          <rect x="96" y="4" width="10" height="22" rx="3" fill="#36D7EA"/>
        </svg>
      </div>

      <div class="stat-card grad-pink-purple stagger-item">
        <div class="stat-top-row">
          <div>
            <div class="stat-label">QR Templates</div>
            <div class="stat-value" data-count-up="${QR_TEMPLATES.length}">0</div>
            <div class="stat-sub">Across 6 categories</div>
          </div>
          <div class="stat-icon-grad grad-pp"><i data-lucide="gallery-vertical"></i></div>
        </div>
        <svg class="kpi-sparkline" viewBox="0 0 120 28" fill="none" aria-hidden="true">
          <path d="M2 20 Q 32 24, 58 14 T 118 6" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>

      <div class="stat-card grad-emerald-cyan stagger-item">
        <div class="stat-top-row">
          <div>
            <div class="stat-label">QR Types</div>
            <div class="stat-value" data-count-up="${QR_TYPES.length}">0</div>
            <div class="stat-sub">URL, Wi-Fi, vCard &amp; more</div>
          </div>
          <div class="stat-icon-grad grad-ec"><i data-lucide="layers"></i></div>
        </div>
        <svg class="kpi-sparkline" viewBox="0 0 120 28" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="3" fill="#21C997" opacity="0.45"/>
          <circle cx="34" cy="14" r="3" fill="#21C997" opacity="0.6"/>
          <circle cx="54" cy="14" r="3" fill="#21C997" opacity="0.75"/>
          <circle cx="74" cy="14" r="3" fill="#21C997" opacity="0.85"/>
          <circle cx="94" cy="14" r="3" fill="#21C997"/>
          <circle cx="112" cy="14" r="3" fill="#36D7EA"/>
        </svg>
      </div>
    </div>

    <!-- C. Advanced Analytics (Charts with Date Range Selector) -->
    <div class="analytics-charts-grid" style="margin-bottom: 20px;">
      <div class="card chart-card chart-span-2">
        <div class="card-header">
          <div>
            <h3 class="card-title">QR Creation Activity</h3>
            <p class="card-desc">Creation timeline from your local workspace</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="badge ${totalDesigns === 0 ? 'badge-purple' : 'badge-cyan'}">
              ${totalDesigns === 0 ? 'Demo Preview' : 'Live Local Data'}
            </span>
            <select id="dash-range-select" class="select select-sm" style="width:auto;" aria-label="Chart date range">
              <option value="7" ${activeRangeDays === 7 ? 'selected' : ''}>Last 7 Days</option>
              <option value="30" ${activeRangeDays === 30 ? 'selected' : ''}>Last 30 Days</option>
            </select>
            <button type="button" class="btn btn-ghost btn-xs" id="dash-analytics-btn">Full Analytics</button>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-wrap">
            <canvas id="dash-line-chart"></canvas>
          </div>
        </div>
      </div>

      <div class="card chart-card">
        <div class="card-header">
          <div>
            <h3 class="card-title">QR Type Distribution</h3>
            <p class="card-desc">Real saved-design breakdown</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-wrap doughnut-wrap">
            <canvas id="dash-doughnut-chart"></canvas>
            <div class="doughnut-center">
              <strong id="dash-doughnut-total">${totalDesigns}</strong>
              <span>Total</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- D. Quick Create Section -->
    <div class="dash-section">
      <div class="dash-section-head">
        <div>
          <h3 class="dash-section-title">Quick Create</h3>
          <p class="dash-section-desc">Jump straight into the Creative Studio with a preset format</p>
        </div>
      </div>
      <div class="quick-create-grid">
        ${QUICK_CREATE_CARDS.map((card) => `
          <button type="button" class="quick-create-card stagger-item" data-quick-type="${card.type}">
            <div class="stat-icon-grad ${card.gradClass}">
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

    <!-- E. Recent Designs & F. Saved Design Activity + Timeline -->
    <div class="dashboard-split">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent Designs</h3>
            <p class="card-desc">Your latest saved QR configurations</p>
          </div>
          ${totalDesigns > 0 ? '<button type="button" class="btn btn-ghost btn-xs" id="dash-view-all-btn">View All</button>' : ''}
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
            <div class="designs-grid" style="grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));">
              ${recentDesigns.map((d) => `
                <article class="design-card">
                  <div class="design-thumb" id="dash-thumb-${d.id}" style="height:145px;"></div>
                  <div class="design-card-body">
                    <div class="design-card-top">
                      <h4 class="design-card-title">${escapeHtml(d.name)}</h4>
                      <span class="badge badge-cyan">${escapeHtml(getQrTypeMeta(d.type).label)}</span>
                    </div>
                    <div class="design-card-date">${formatDate(d.createdAt)}</div>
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

      <div style="display:flex;flex-direction:column;gap:20px;">
        <div class="card chart-card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Saved Design Activity</h3>
              <p class="card-desc">Saved QR codes by format</p>
            </div>
          </div>
          <div class="card-body">
            <div class="chart-wrap" style="height:175px;">
              <canvas id="dash-bar-chart"></canvas>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recent Activity</h3>
              <p class="card-desc">Real workspace events</p>
            </div>
          </div>
          <div class="card-body">
            ${notifications.length === 0 ? `
              <div class="empty-state" style="padding: 20px 12px;">
                <div class="empty-icon"><i data-lucide="activity"></i></div>
                <h4 class="empty-title">No recent events</h4>
                <p class="empty-desc">Save or export a QR code to see your timeline here.</p>
              </div>
            ` : `
              <div class="activity-timeline">
                ${notifications.slice(0, 4).map((n) => `
                  <div class="timeline-item">
                    <span class="timeline-dot"></span>
                    <div>
                      <div class="timeline-text">${escapeHtml(n.message)}</div>
                      <div class="timeline-time">${formatDate(n.time)}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;

  refreshIcons(container);

  container.querySelectorAll('[data-count-up]').forEach((el) => animateCountUp(el, el.dataset.countUp));

  const drawCharts = () => {
    renderAnalyticsCharts({
      lineCanvas: container.querySelector('#dash-line-chart'),
      doughnutCanvas: container.querySelector('#dash-doughnut-chart'),
      barCanvas: container.querySelector('#dash-bar-chart'),
      centerTotalEl: container.querySelector('#dash-doughnut-total'),
      rangeDays: activeRangeDays,
    });
  };
  drawCharts();

  container.querySelector('#dash-range-select')?.addEventListener('change', (e) => {
    activeRangeDays = Number(e.target.value) || 7;
    drawCharts();
  });

  recentDesigns.forEach((d) => {
    const thumb = container.querySelector(`#dash-thumb-${d.id}`);
    const { payload } = validateAndBuildPayload(d.type, d.fields);
    renderQrToElement(thumb, payload, d.config, 120);
  });

  container.querySelector('#dash-quick-create-btn')?.addEventListener('click', onQuickCreate);
  container.querySelector('#dash-empty-create-btn')?.addEventListener('click', onQuickCreate);
  container.querySelector('#dash-templates-btn')?.addEventListener('click', onBrowseTemplates);
  container.querySelector('#dash-view-all-btn')?.addEventListener('click', onViewAllDesigns);
  container.querySelector('#dash-analytics-btn')?.addEventListener('click', onViewAnalytics);

  container.querySelectorAll('[data-quick-type]').forEach((btn) => {
    btn.addEventListener('click', () => onQuickCreateType?.(btn.dataset.quickType));
  });

  container.querySelectorAll('[data-dash-open]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDesign(btn.dataset.dashOpen));
  });
}
