/**
 * My QR Designs View — Library management with debounced search,
 * type filters, sorting, and Grid/List switching.
 */

import { exportQrCode } from './qr-export.js';
import { renderQrToElement } from './qr-generator.js';
import { getQrTypeMeta, QR_TYPES, validateAndBuildPayload } from './qr-types.js';
import { deleteDesign, duplicateDesign, getDesigns, renameDesign } from './storage.js';
import { debounce, escapeHtml, formatDate, openModal, refreshIcons, showToast } from './utils.js';

function getFilteredDesigns(allDesigns, state) {
  const q = state.designsSearch.trim().toLowerCase();
  return allDesigns
    .filter((d) => {
      const matchType = state.designsFilter === 'all' || d.type === state.designsFilter;
      const matchQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        getQrTypeMeta(d.type).label.toLowerCase().includes(q);
      return matchType && matchQuery;
    })
    .sort((a, b) => {
      if (state.designsSort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
      if (state.designsSort === 'name') return a.name.localeCompare(b.name);
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
}

function buildDesignActionsHtml(id) {
  return `
    <button type="button" class="btn btn-primary btn-xs" data-reopen-id="${id}">
      <i data-lucide="pencil"></i>
      <span>Open</span>
    </button>
    <button type="button" class="btn btn-secondary btn-xs" data-download-id="${id}" title="Download PNG">
      <i data-lucide="download"></i>
    </button>
    <button type="button" class="btn btn-secondary btn-xs" data-duplicate-id="${id}" title="Duplicate design">
      <i data-lucide="copy"></i>
    </button>
    <button type="button" class="btn btn-secondary btn-xs" data-rename-id="${id}" title="Rename design">
      <i data-lucide="type"></i>
    </button>
    <button type="button" class="btn btn-ghost btn-xs" data-delete-id="${id}" title="Delete design">
      <i data-lucide="trash-2"></i>
    </button>
  `;
}

function renderDesignsResults(container, allDesigns, state, callbacks) {
  const resultsEl = container.querySelector('#designs-results-container');
  if (!resultsEl) return;

  const filtered = getFilteredDesigns(allDesigns, state);

  if (allDesigns.length === 0) {
    resultsEl.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="empty-icon"><i data-lucide="folder-open"></i></div>
          <h3 class="empty-title">No saved QR designs yet</h3>
          <p class="empty-desc">Create a QR code in the Studio and click Save to store it here for instant reopening, duplicating, and exporting.</p>
          <button type="button" class="btn btn-primary btn-sm" id="designs-empty-btn">
            <i data-lucide="plus"></i>
            <span>Create QR Code</span>
          </button>
        </div>
      </div>
    `;
  } else if (filtered.length === 0) {
    resultsEl.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="empty-icon"><i data-lucide="search-x"></i></div>
          <h3 class="empty-title">No matching designs</h3>
          <p class="empty-desc">No saved designs match your current search or type filter.</p>
          <button type="button" class="btn btn-secondary btn-sm" id="designs-clear-filter-btn">Clear Filters</button>
        </div>
      </div>
    `;
  } else if (state.designsViewMode === 'list') {
    resultsEl.innerHTML = `
      <div class="designs-list">
        ${filtered.map((d) => `
          <article class="design-list-row">
            <div class="design-list-left">
              <div class="design-list-thumb" id="design-thumb-${d.id}"></div>
              <div style="min-width:0;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <h3 class="design-card-title">${escapeHtml(d.name)}</h3>
                  <span class="badge badge-cyan">${escapeHtml(getQrTypeMeta(d.type).label)}</span>
                </div>
                <div class="design-card-date">Created ${formatDate(d.createdAt)}</div>
              </div>
            </div>
            <div class="design-list-actions">${buildDesignActionsHtml(d.id)}</div>
          </article>
        `).join('')}
      </div>
    `;
  } else {
    resultsEl.innerHTML = `
      <div class="designs-grid">
        ${filtered.map((d) => `
          <article class="design-card">
            <div class="design-thumb" id="design-thumb-${d.id}"></div>
            <div class="design-card-body">
              <div class="design-card-top">
                <h3 class="design-card-title">${escapeHtml(d.name)}</h3>
                <span class="badge badge-cyan">${escapeHtml(getQrTypeMeta(d.type).label)}</span>
              </div>
              <div class="design-card-date">Created ${formatDate(d.createdAt)}</div>
              <div class="design-card-actions">${buildDesignActionsHtml(d.id)}</div>
            </div>
          </article>
        `).join('')}
      </div>
    `;
  }

  refreshIcons(resultsEl);

  filtered.forEach((d) => {
    const thumb = resultsEl.querySelector(`#design-thumb-${d.id}`);
    const { payload } = validateAndBuildPayload(d.type, d.fields);
    renderQrToElement(thumb, payload, d.config, state.designsViewMode === 'list' ? 48 : 140);
  });

  bindResultActions(resultsEl, container, state, callbacks);
}

function bindResultActions(resultsEl, container, state, callbacks) {
  const { onCreateNew, onOpenDesign, onWorkspaceChanged } = callbacks;

  resultsEl.querySelector('#designs-empty-btn')?.addEventListener('click', onCreateNew);

  resultsEl.querySelector('#designs-clear-filter-btn')?.addEventListener('click', () => {
    state.designsFilter = 'all';
    state.designsSearch = '';
    renderDesignsView(container, state, callbacks);
  });

  resultsEl.querySelectorAll('[data-reopen-id]').forEach((btn) => {
    btn.addEventListener('click', () => onOpenDesign(btn.dataset.reopenId));
  });

  resultsEl.querySelectorAll('[data-download-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const design = getDesigns().find((d) => d.id === btn.dataset.downloadId);
      if (!design) return;
      const { payload } = validateAndBuildPayload(design.type, design.fields);
      exportQrCode({
        payload,
        config: design.config,
        format: 'png',
        dimension: (Number(design.config.size) || 300) * 2,
        filenameBase: design.name,
      });
    });
  });

  resultsEl.querySelectorAll('[data-duplicate-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = duplicateDesign(btn.dataset.duplicateId);
      if (res.ok) {
        onWorkspaceChanged?.();
        renderDesignsView(container, state, callbacks);
        showToast(`Duplicated "${res.design.name}".`, 'success');
      } else {
        showToast(res.error || 'Could not duplicate design.', 'error');
      }
    });
  });

  resultsEl.querySelectorAll('[data-rename-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const design = getDesigns().find((d) => d.id === btn.dataset.renameId);
      if (!design) return;
      openModal({
        title: 'Rename QR Design',
        bodyHtml: `
          <div class="form-group">
            <label class="form-label" for="modal-rename-input">Design Name</label>
            <input type="text" id="modal-rename-input" class="input" value="${escapeHtml(design.name)}" maxlength="60" />
          </div>
        `,
        confirmText: 'Save Name',
        onConfirm: (body) => {
          const val = body.querySelector('#modal-rename-input')?.value.trim();
          if (!val) {
            showToast('Design name cannot be empty.', 'warning');
            return false;
          }
          renameDesign(design.id, val);
          renderDesignsResults(container, getDesigns(), state, callbacks);
          showToast('Design renamed.', 'success');
        },
      });
    });
  });

  resultsEl.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const design = getDesigns().find((d) => d.id === btn.dataset.deleteId);
      if (!design) return;
      openModal({
        title: 'Delete QR Design',
        bodyHtml: `<p>Are you sure you want to delete <strong>${escapeHtml(design.name)}</strong>? This cannot be undone.</p>`,
        confirmText: 'Delete',
        confirmClass: 'btn-danger',
        onConfirm: () => {
          deleteDesign(design.id);
          if (state.editingDesignId === design.id) {
            state.editingDesignId = null;
          }
          onWorkspaceChanged?.();
          renderDesignsView(container, state, callbacks);
          showToast('Design deleted.', 'info');
        },
      });
    });
  });
}

export function renderDesignsView(container, state, callbacks) {
  if (!container) return;

  const allDesigns = getDesigns();

  container.innerHTML = `
    <div class="page-section-header">
      <div>
        <h2>My QR Designs</h2>
        <p>Your personal library of saved QR codes, ready to reopen, duplicate, or export.</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="designs-new-btn">
        <i data-lucide="plus"></i>
        <span>Create New QR</span>
      </button>
    </div>

    <div class="view-toolbar">
      <div class="filter-pills">
        <button type="button" class="filter-pill ${state.designsFilter === 'all' ? 'active' : ''}" data-design-filter="all">
          All (${allDesigns.length})
        </button>
        ${QR_TYPES.map((t) => {
          const count = allDesigns.filter((d) => d.type === t.id).length;
          if (count === 0) return '';
          return `
            <button type="button" class="filter-pill ${state.designsFilter === t.id ? 'active' : ''}" data-design-filter="${t.id}">
              ${t.label} (${count})
            </button>
          `;
        }).join('')}
      </div>

      <div class="toolbar-controls">
        <div class="toolbar-search">
          <i data-lucide="search"></i>
          <input type="search" id="designs-search-input" class="input input-sm" value="${escapeHtml(state.designsSearch)}" placeholder="Search designs..." aria-label="Search saved designs" />
        </div>
        <select id="designs-sort-select" class="select select-sm" style="width:auto;" aria-label="Sort designs">
          <option value="newest" ${state.designsSort === 'newest' ? 'selected' : ''}>Newest first</option>
          <option value="oldest" ${state.designsSort === 'oldest' ? 'selected' : ''}>Oldest first</option>
          <option value="name" ${state.designsSort === 'name' ? 'selected' : ''}>Name A–Z</option>
        </select>
        <div class="view-switch" role="group" aria-label="View mode">
          <button type="button" class="view-switch-btn ${state.designsViewMode === 'grid' ? 'active' : ''}" data-designs-view="grid" title="Grid view" aria-label="Grid view">
            <i data-lucide="layout-grid"></i>
          </button>
          <button type="button" class="view-switch-btn ${state.designsViewMode === 'list' ? 'active' : ''}" data-designs-view="list" title="List view" aria-label="List view">
            <i data-lucide="list"></i>
          </button>
        </div>
      </div>
    </div>

    <div id="designs-results-container"></div>
  `;

  refreshIcons(container);
  renderDesignsResults(container, allDesigns, state, callbacks);

  const debouncedFilter = debounce(() => {
    renderDesignsResults(container, getDesigns(), state, callbacks);
  }, 140);

  container.querySelector('#designs-search-input')?.addEventListener('input', (e) => {
    state.designsSearch = e.target.value;
    debouncedFilter();
  });

  container.querySelector('#designs-sort-select')?.addEventListener('change', (e) => {
    state.designsSort = e.target.value;
    renderDesignsResults(container, getDesigns(), state, callbacks);
  });

  container.querySelectorAll('[data-designs-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.designsViewMode = btn.dataset.designsView;
      container.querySelectorAll('[data-designs-view]').forEach((b) => {
        b.classList.toggle('active', b.dataset.designsView === state.designsViewMode);
      });
      renderDesignsResults(container, getDesigns(), state, callbacks);
    });
  });

  container.querySelectorAll('[data-design-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.designsFilter = btn.dataset.designFilter;
      container.querySelectorAll('[data-design-filter]').forEach((b) => {
        b.classList.toggle('active', b.dataset.designFilter === state.designsFilter);
      });
      renderDesignsResults(container, getDesigns(), state, callbacks);
    });
  });

  container.querySelector('#designs-new-btn')?.addEventListener('click', callbacks.onCreateNew);
}
