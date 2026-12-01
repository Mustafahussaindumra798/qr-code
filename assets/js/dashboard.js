/**
 * Dashboard View — Real LocalStorage statistics, Quick Launch Formats & Studio Highlights
 */

import { renderQrToElement } from './qr-generator.js';
import { getQrTypeMeta, QR_TYPES, validateAndBuildPayload } from './qr-types.js';
import { getDesigns, getStorageUsage } from './storage.js';
import { QR_TEMPLATES } from './templates.js';
import { escapeHtml, formatDate, refreshIcons } from './utils.js';

export function renderDashboardView(
  container,
  { onQuickCreate, onQuickCreateType, onOpenDesign, onViewAllDesigns, onBrowseTemplates, onUseTemplate }
) {
  if (!container) return;

  const designs = getDesigns();
  const totalDesigns = designs.length;
  const storage = getStorageUsage();

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentCount = designs.filter((d) => new Date(d.createdAt).getTime() >= sevenDaysAgo).length;

  const typeCounts = {};
  designs.forEach((d) => {
    typeCounts[d.type] = (typeCounts[d.type] || 0) + 1;
  });
  const sortedTypes = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
  const topType = sortedTypes.length ? getQrTypeMeta(sortedTypes[0][0]).label : 'None yet';

  const recentDesigns = designs.slice(0, 4);
  const featuredTemplates = [QR_TEMPLATES[1], QR_TEMPLATES[5], QR_TEMPLATES[4], QR_TEMPLATES[6]];

  container.innerHTML = `
    <div class="dashboard-hero">
      <div>
        <div class="hero-eyebrow">
          <i data-lucide="sparkles" style="width:13px;height:13px;"></i>
          <span>Client-Side Studio &bull; Zero Backend</span>
        </div>
        <h2>Design print-ready QR codes in seconds</h2>
        <p>Customize dot geometry, gradients, corner eyes, and center brand logos with live contrast checks and high-res PNG / vector SVG exports.</p>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" id="dash-quick-create-btn">
            <i data-lucide="plus"></i>
            <span>Launch QR Studio</span>
          </button>
          <button type="button" class="btn btn-secondary" id="dash-templates-btn">
            <i data-lucide="layout-grid"></i>
            <span>Browse Templates</span>
          </button>
        </div>
      </div>

      <div class="quick-launch-panel">
        <div class="quick-launch-title">Quick Start by Format</div>
        <div class="quick-launch-grid">
          ${QR_TYPES.map((t) => `
            <button type="button" class="quick-launch-item" data-quick-type="${t.id}">
              <i data-lucide="${t.icon}"></i>
              <span>${t.label}</span>
            </button>
          `).join('')}
        </div>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div>
          <div class="stat-label">Total Saved Designs</div>
          <div class="stat-value">${totalDesigns}</div>
          <div class="stat-sub">Stored locally in browser</div>
        </div>
        <div class="stat-icon"><i data-lucide="folder-kanban"></i></div>
      </div>

      <div class="stat-card">
        <div>
          <div class="stat-label">Created Last 7 Days</div>
          <div class="stat-value">${recentCount}</div>
          <div class="stat-sub">Recent QR activity</div>
        </div>
        <div class="stat-icon cyan"><i data-lucide="clock"></i></div>
      </div>

      <div class="stat-card">
        <div>
          <div class="stat-label">Most Used QR Type</div>
          <div class="stat-value" style="font-size:21px;">${escapeHtml(topType)}</div>
          <div class="stat-sub">${sortedTypes.length ? `${sortedTypes[0][1]} saved design(s)` : 'Create your first QR'}</div>
        </div>
        <div class="stat-icon"><i data-lucide="bar-chart-2"></i></div>
      </div>

      <div class="stat-card">
        <div>
          <div class="stat-label">Workspace Storage</div>
          <div class="stat-value">${storage.kb} KB</div>
          <div class="stat-sub">${storage.percent}% of 5 MB quota</div>
        </div>
        <div class="stat-icon cyan"><i data-lucide="hard-drive"></i></div>
      </div>
    </div>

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
            <div class="empty-state">
              <div class="empty-icon"><i data-lucide="qr-code"></i></div>
              <h4 class="empty-title">No saved QR designs yet</h4>
              <p class="empty-desc">Design your first custom QR code and save it to your local workspace for quick re-editing and export.</p>
              <button type="button" class="btn btn-secondary btn-sm" id="dash-empty-create-btn">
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
                      <button type="button" class="btn btn-secondary btn-xs" data-dash-open="${d.id}">
                        <i data-lucide="external-link"></i>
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

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Popular QR Types</h3>
            <p class="card-desc">Breakdown of your saved designs</p>
          </div>
        </div>
        <div class="card-body">
          ${sortedTypes.length === 0 ? `
            <div class="empty-state" style="padding: 32px 16px;">
              <div class="empty-icon"><i data-lucide="pie-chart"></i></div>
              <h4 class="empty-title">No type data yet</h4>
              <p class="empty-desc">Save QR codes to see which formats you use most.</p>
            </div>
          ` : `
            <div class="type-breakdown-list">
              ${sortedTypes.map(([typeId, count]) => {
                const meta = getQrTypeMeta(typeId);
                const pct = Math.round((count / totalDesigns) * 100);
                return `
                  <div class="type-breakdown-row">
                    <div class="type-breakdown-meta">
                      <span>${escapeHtml(meta.label)}</span>
                      <span style="color:var(--text-secondary);">${count} (${pct}%)</span>
                    </div>
                    <div class="type-breakdown-bar">
                      <div class="type-breakdown-fill" style="width:${pct}%;"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Featured Studio Presets</h3>
          <p class="card-desc">Start with a professionally styled QR layout</p>
        </div>
        <button type="button" class="btn btn-ghost btn-xs" id="dash-all-tpl-btn">All Templates</button>
      </div>
      <div class="card-body">
        <div class="templates-grid">
          ${featuredTemplates.map((tpl) => `
            <article class="template-card">
              <div class="template-thumb" id="dash-tpl-thumb-${tpl.id}"></div>
              <div class="template-card-body">
                <div class="design-card-top">
                  <h4 class="template-card-title">${escapeHtml(tpl.name)}</h4>
                  <span class="badge badge-purple">${escapeHtml(tpl.category)}</span>
                </div>
                <p class="template-card-desc">${escapeHtml(tpl.description)}</p>
                <div class="design-card-actions">
                  <button type="button" class="btn btn-secondary btn-sm template-use-btn" data-dash-tpl="${tpl.id}">
                    <i data-lucide="wand-2"></i>
                    <span>Use Preset</span>
                  </button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  refreshIcons(container);

  recentDesigns.forEach((d) => {
    const thumb = container.querySelector(`#dash-thumb-${d.id}`);
    const { payload } = validateAndBuildPayload(d.type, d.fields);
    renderQrToElement(thumb, payload, d.config, 120);
  });

  featuredTemplates.forEach((tpl) => {
    const thumb = container.querySelector(`#dash-tpl-thumb-${tpl.id}`);
    const { payload } = validateAndBuildPayload(tpl.type, tpl.fields);
    renderQrToElement(thumb, payload, tpl.config, 136);
  });

  container.querySelector('#dash-quick-create-btn')?.addEventListener('click', onQuickCreate);
  container.querySelector('#dash-empty-create-btn')?.addEventListener('click', onQuickCreate);
  container.querySelector('#dash-templates-btn')?.addEventListener('click', onBrowseTemplates);
  container.querySelector('#dash-all-tpl-btn')?.addEventListener('click', onBrowseTemplates);
  container.querySelector('#dash-view-all-btn')?.addEventListener('click', onViewAllDesigns);

  container.querySelectorAll('[data-quick-type]').forEach((btn) => {
    btn.addEventListener('click', () => onQuickCreateType?.(btn.dataset.quickType));
  });

  container.querySelectorAll('[data-dash-open]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDesign(btn.dataset.dashOpen));
  });

  container.querySelectorAll('[data-dash-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = QR_TEMPLATES.find((t) => t.id === btn.dataset.dashTpl);
      if (tpl) onUseTemplate?.(tpl);
    });
  });
}
