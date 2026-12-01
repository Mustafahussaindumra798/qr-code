/**
 * QR Code Studio Pro — Main Application Controller
 */

import { renderActivityView, renderAnalyticsView } from './analytics.js';
import { renderDashboardView } from './dashboard.js';
import { renderDesignsView } from './designs.js';
import { renderCustomizer } from './qr-customizer.js';
import { exportQrCode } from './qr-export.js';
import { createDefaultConfig, evaluateScannability, renderQrToElement } from './qr-generator.js';
import { getQrTypeMeta, QR_TYPES, validateAndBuildPayload } from './qr-types.js';
import { initRouter } from './router.js';
import { renderHelpView, renderSettingsView } from './settings.js';
import {
  getDesigns,
  getNotifications,
  getSettings,
  getSidebarCollapsed,
  getStorageUsage,
  markNotificationsRead,
  pushNotification,
  saveDesign,
  saveSettings,
  setSidebarCollapsed,
} from './storage.js';
import { QR_TEMPLATES, renderTemplatesView } from './templates.js';
import { debounce, escapeHtml, formatDate, openModal, refreshIcons, showToast } from './utils.js';

const state = {
  activeType: 'url',
  fields: { ...QR_TYPES[0].defaults },
  config: createDefaultConfig(),
  editingDesignId: null,
  editingDesignName: '',
  lastValidPayload: QR_TYPES[0].defaults.url,
  designsFilter: 'all',
  designsSearch: '',
  designsSort: 'newest',
  designsViewMode: 'grid',
};

let router = null;

/* ==========================================================================
   Initialization
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  applyAppearanceSettings();
  initThemeToggle();
  initSidebar();
  initPopovers();
  initGlobalSearch();
  initKeyboardShortcuts();
  initStudioControls();
  updateWorkspaceIndicators();

  router = initRouter((route) => {
    if (route === 'dashboard') {
      renderDashboard();
    } else if (route === 'create') {
      renderStudio();
    } else if (route === 'designs') {
      renderDesigns();
    } else if (route === 'templates') {
      renderTemplates();
    } else if (route === 'analytics') {
      renderAnalytics();
    } else if (route === 'activity') {
      renderActivity();
    } else if (route === 'settings') {
      renderSettings();
    } else if (route === 'help') {
      renderHelp();
    }
  });

  // Dismiss branded preloader smoothly
  setTimeout(() => {
    document.getElementById('app-preloader')?.classList.add('is-done');
  }, 220);

  document.getElementById('topbar-quick-create')?.addEventListener('click', () => {
    resetEditorToNew();
    router.navigate('create');
  });

  refreshIcons();
});

/* ==========================================================================
   Theme & Appearance Toggle
   ========================================================================== */

function applyAppearanceSettings() {
  const { theme, density } = getSettings();
  const root = document.documentElement;
  const isLight = theme === 'light';
  root.classList.toggle('light', isLight);
  root.classList.toggle('dark', !isLight);
  root.classList.toggle('compact', density === 'compact');

  const btn = document.getElementById('theme-toggle-btn');
  if (btn) {
    btn.innerHTML = `<i data-lucide="${isLight ? 'moon' : 'sun'}"></i>`;
    btn.title = isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    refreshIcons(btn);
  }
}

function initThemeToggle() {
  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    const current = getSettings();
    const nextTheme = current.theme === 'light' ? 'dark' : 'light';
    saveSettings({ ...current, theme: nextTheme });
    applyAppearanceSettings();
    const themeSelect = document.getElementById('set-theme-mode');
    if (themeSelect) themeSelect.value = nextTheme;
    // Re-render active chart views so Chart.js updates theme colors immediately
    if (document.getElementById('view-dashboard')?.classList.contains('active')) renderDashboard();
    if (document.getElementById('view-analytics')?.classList.contains('active')) renderAnalytics();
    showToast(`Switched to ${nextTheme === 'light' ? 'Light' : 'Dark'} mode.`, 'info');
  });
}

/* ==========================================================================
   Sidebar, Topbar & Global Indicators
   ========================================================================== */

function initSidebar() {
  const shell = document.getElementById('app-shell');
  const collapseBtn = document.getElementById('sidebar-collapse-btn');
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const backdrop = document.getElementById('sidebar-backdrop');

  if (getSidebarCollapsed()) {
    shell?.classList.add('sidebar-collapsed');
  }

  collapseBtn?.addEventListener('click', () => {
    const collapsed = shell.classList.toggle('sidebar-collapsed');
    setSidebarCollapsed(collapsed);
  });

  mobileBtn?.addEventListener('click', () => {
    shell.classList.toggle('mobile-nav-open');
  });

  backdrop?.addEventListener('click', () => {
    shell.classList.remove('mobile-nav-open');
  });
}

function initPopovers() {
  const notifBtn = document.getElementById('notifications-btn');
  const notifPanel = document.getElementById('notifications-panel');

  const closeAll = () => {
    notifPanel?.classList.add('hidden');
    notifBtn?.setAttribute('aria-expanded', 'false');
  };

  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = notifPanel.classList.contains('hidden');
    closeAll();
    if (isHidden) {
      renderNotificationsList();
      notifPanel.classList.remove('hidden');
      notifBtn.setAttribute('aria-expanded', 'true');
    }
  });

  document.getElementById('clear-notifications-btn')?.addEventListener('click', () => {
    markNotificationsRead();
    renderNotificationsList();
    updateWorkspaceIndicators();
  });

  document.querySelectorAll('[data-route-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeAll();
      router.navigate(btn.dataset.routeJump);
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popover-anchor')) {
      closeAll();
    }
  });
}

function renderNotificationsList() {
  const listEl = document.getElementById('notifications-list');
  if (!listEl) return;
  const items = getNotifications();
  if (items.length === 0) {
    listEl.innerHTML = '<div class="notification-item"><span style="color:var(--text-muted);">No recent activity yet. Save or export a QR code to see history here.</span></div>';
    return;
  }
  listEl.innerHTML = items.map((n) => `
    <div class="notification-item">
      <span>${escapeHtml(n.message)}</span>
      <span class="notification-time">${formatDate(n.time)}</span>
    </div>
  `).join('');
}

function updateWorkspaceIndicators() {
  const designs = getDesigns();
  const countEl = document.getElementById('nav-designs-count');
  if (countEl) countEl.textContent = String(designs.length);

  const storage = getStorageUsage();
  const usageText = document.getElementById('storage-usage-text');
  const barFill = document.getElementById('storage-bar-fill');
  if (usageText) usageText.textContent = `${storage.kb} KB`;
  if (barFill) barFill.style.width = `${storage.percent}%`;

  const unread = getNotifications().some((n) => !n.read);
  document.getElementById('notification-dot')?.classList.toggle('hidden', !unread);
}

function initGlobalSearch() {
  const input = document.getElementById('global-search-input');
  const dropdown = document.getElementById('global-search-dropdown');
  if (!input || !dropdown) return;

  const updateResults = () => {
    const q = input.value.trim().toLowerCase();
    if (!q) {
      dropdown.classList.add('hidden');
      dropdown.innerHTML = '';
      return;
    }

    const designMatches = getDesigns()
      .filter((d) => d.name.toLowerCase().includes(q) || d.type.toLowerCase().includes(q))
      .slice(0, 4)
      .map((d) => ({ kind: 'design', id: d.id, title: d.name, sub: `Saved • ${getQrTypeMeta(d.type).label}` }));

    const tplMatches = QR_TEMPLATES
      .filter((t) => t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
      .slice(0, 4)
      .map((t) => ({ kind: 'template', id: t.id, title: t.name, sub: `Template • ${t.category}` }));

    const results = [...designMatches, ...tplMatches];

    if (results.length === 0) {
      dropdown.innerHTML = '<div style="padding:10px 12px;color:var(--text-muted);font-size:12.5px;">No matching designs or templates.</div>';
    } else {
      dropdown.innerHTML = results.map((r) => `
        <button type="button" class="search-result-item" data-search-kind="${r.kind}" data-search-id="${r.id}">
          <div>
            <div class="search-result-title">${escapeHtml(r.title)}</div>
            <div class="search-result-sub">${escapeHtml(r.sub)}</div>
          </div>
          <span class="badge badge-neutral">${r.kind === 'design' ? 'Open' : 'Use'}</span>
        </button>
      `).join('');

      dropdown.querySelectorAll('.search-result-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          dropdown.classList.add('hidden');
          input.value = '';
          if (btn.dataset.searchKind === 'design') {
            loadDesignIntoStudio(btn.dataset.searchId);
          } else {
            const tpl = QR_TEMPLATES.find((t) => t.id === btn.dataset.searchId);
            if (tpl) applyTemplate(tpl);
          }
        });
      });
    }

    dropdown.classList.remove('hidden');
  };

  input.addEventListener('input', debounce(updateResults, 120));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.global-search')) {
      dropdown.classList.add('hidden');
    }
  });
}

function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);

    if (e.key === '/' && !isTyping) {
      e.preventDefault();
      document.getElementById('global-search-input')?.focus();
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      const shell = document.getElementById('app-shell');
      const collapsed = shell.classList.toggle('sidebar-collapsed');
      setSidebarCollapsed(collapsed);
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      const createActive = document.getElementById('view-create')?.classList.contains('active');
      if (createActive) {
        e.preventDefault();
        handleSaveDesign();
      }
    }
  });
}

/* ==========================================================================
   Create QR Code Studio
   ========================================================================== */

function initStudioControls() {
  document.getElementById('reset-customizer-btn')?.addEventListener('click', () => {
    openModal({
      title: 'Reset Customization',
      bodyHtml: '<p>Reset colors, patterns, logo, and sizing back to your default studio preferences?</p>',
      confirmText: 'Reset Styling',
      onConfirm: () => {
        state.config = createDefaultConfig();
        renderStudio();
        showToast('Customization reset to defaults.', 'info');
      },
    });
  });

  document.getElementById('save-design-btn')?.addEventListener('click', handleSaveDesign);

  document.querySelectorAll('[data-stage-bg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bgMode = btn.dataset.stageBg;
      document.querySelectorAll('[data-stage-bg]').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('preview-stage')?.setAttribute('data-stage-theme', bgMode);
    });
  });

  document.getElementById('copy-payload-btn')?.addEventListener('click', async () => {
    const { valid, payload } = validateAndBuildPayload(state.activeType, state.fields);
    if (!valid || !payload) {
      showToast('Enter valid content first before copying payload.', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(payload);
      showToast('Encoded QR payload copied to clipboard.', 'success');
    } catch {
      showToast('Clipboard access denied by browser.', 'error');
    }
  });

  document.getElementById('copy-image-btn')?.addEventListener('click', async () => {
    const canvas = document.querySelector('#qr-preview-container canvas');
    if (!canvas) {
      showToast('QR preview is not ready yet.', 'warning');
      return;
    }
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        showToast('Image clipboard copy is not supported in this browser.', 'warning');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('QR PNG image copied to clipboard.', 'success');
    } catch {
      showToast('Could not copy image to clipboard.', 'error');
    }
  });

  const scaleSelect = document.getElementById('png-scale-select');
  const customRow = document.getElementById('custom-export-row');
  scaleSelect?.addEventListener('change', () => {
    customRow?.classList.toggle('hidden', scaleSelect.value !== 'custom');
  });

  document.getElementById('download-png-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const { valid, payload } = validateAndBuildPayload(state.activeType, state.fields);
    if (!valid) {
      renderContentForm(true);
      showToast('Fix content validation errors before exporting.', 'warning');
      return;
    }

    let dimension = Number(state.config.size) || 300;
    if (scaleSelect?.value === 'custom') {
      const customVal = Number(document.getElementById('custom-export-size')?.value);
      if (!customVal || customVal < 128 || customVal > 4096) {
        showToast('Custom dimension must be between 128 and 4096 pixels.', 'error');
        return;
      }
      dimension = customVal;
    } else {
      dimension = dimension * (Number(scaleSelect?.value) || 2);
    }

    const baseName = document.getElementById('design-name-input')?.value || `qr-${state.activeType}`;
    const labelSpan = btn.querySelector('span');
    const prevLabel = labelSpan?.textContent || 'Download PNG';
    btn.disabled = true;
    if (labelSpan) labelSpan.textContent = 'Exporting...';
    try {
      const ok = await exportQrCode({ payload, config: state.config, format: 'png', dimension, filenameBase: baseName });
      if (ok) {
        pushNotification(`Exported PNG (${dimension}×${dimension}px) for ${baseName}`);
        updateWorkspaceIndicators();
      }
    } finally {
      btn.disabled = false;
      if (labelSpan) labelSpan.textContent = prevLabel;
    }
  });

  document.getElementById('print-qr-btn')?.addEventListener('click', () => {
    const canvas = document.querySelector('#qr-preview-container canvas');
    if (!canvas) {
      showToast('Generate a QR code first before printing.', 'warning');
      return;
    }
    const dataUrl = canvas.toDataURL('image/png');
    const win = window.open('', '_blank', 'width=520,height=560');
    if (!win) {
      showToast('Pop-up blocked. Please allow pop-ups to print.', 'warning');
      return;
    }
    win.document.write(`<!DOCTYPE html><html><head><title>Print QR Code</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh;font-family:sans-serif;}img{max-width:340px;}</style></head><body><img src="${dataUrl}" onload="window.print();"/></body></html>`);
    win.document.close();
  });

  document.getElementById('download-svg-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const { valid, payload } = validateAndBuildPayload(state.activeType, state.fields);
    if (!valid) {
      renderContentForm(true);
      showToast('Fix content validation errors before exporting.', 'warning');
      return;
    }
    const baseName = document.getElementById('design-name-input')?.value || `qr-${state.activeType}`;
    const labelSpan = btn.querySelector('span');
    const prevLabel = labelSpan?.textContent || 'Download SVG';
    btn.disabled = true;
    if (labelSpan) labelSpan.textContent = 'Exporting...';
    try {
      const ok = await exportQrCode({
        payload,
        config: state.config,
        format: 'svg',
        dimension: Number(state.config.size) || 300,
        filenameBase: baseName,
      });
      if (ok) {
        pushNotification(`Exported vector SVG for ${baseName}`);
        updateWorkspaceIndicators();
      }
    } finally {
      btn.disabled = false;
      if (labelSpan) labelSpan.textContent = prevLabel;
    }
  });
}

function renderStudio() {
  renderTypeSelector();
  renderContentForm(false);
  renderCustomizer(document.getElementById('customizer-controls'), state.config, () => {
    updateLivePreview();
  });

  const nameInput = document.getElementById('design-name-input');
  const saveLabel = document.getElementById('save-design-btn-label');
  if (nameInput) nameInput.value = state.editingDesignName || '';
  if (saveLabel) saveLabel.textContent = state.editingDesignId ? 'Update' : 'Save';

  const { defaultExportFormat } = getSettings();
  const pngBtn = document.getElementById('download-png-btn');
  const svgBtn = document.getElementById('download-svg-btn');
  if (pngBtn && svgBtn) {
    const preferSvg = defaultExportFormat === 'svg';
    pngBtn.classList.toggle('btn-primary', !preferSvg);
    pngBtn.classList.toggle('btn-outline', preferSvg);
    svgBtn.classList.toggle('btn-primary', preferSvg);
    svgBtn.classList.toggle('btn-outline', !preferSvg);
  }

  updateLivePreview();
}

function renderTypeSelector() {
  const container = document.getElementById('qr-type-selector');
  if (!container) return;

  container.innerHTML = QR_TYPES.map((t) => `
    <button
      type="button"
      class="qr-type-btn ${state.activeType === t.id ? 'active' : ''}"
      data-qr-type="${t.id}"
      role="tab"
      aria-selected="${state.activeType === t.id}"
    >
      <i data-lucide="${t.icon}"></i>
      <span>${t.label}</span>
    </button>
  `).join('');

  refreshIcons(container);

  container.querySelectorAll('[data-qr-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextType = btn.dataset.qrType;
      if (nextType === state.activeType) return;
      state.activeType = nextType;
      state.fields = { ...getQrTypeMeta(nextType).defaults };
      renderTypeSelector();
      renderContentForm(false);
      updateLivePreview();
    });
  });

  const badge = document.getElementById('active-type-badge');
  if (badge) badge.textContent = getQrTypeMeta(state.activeType).label;
}

function renderContentForm(showAllErrors = false) {
  const form = document.getElementById('qr-content-form');
  if (!form) return;

  const { errors } = validateAndBuildPayload(state.activeType, state.fields);
  const f = state.fields;

  const fieldHtml = (id, label, type = 'text', placeholder = '', required = false, extra = '') => {
    const err = showAllErrors && errors[id] ? errors[id] : '';
    return `
      <div class="form-group">
        <label class="form-label" for="field-${id}">
          <span>${label}${required ? '<span class="required">*</span>' : ''}</span>
        </label>
        <input
          type="${type}"
          id="field-${id}"
          name="${id}"
          class="input ${err ? 'is-invalid' : ''}"
          value="${escapeHtml(f[id] ?? '')}"
          placeholder="${escapeHtml(placeholder)}"
          ${extra}
        />
        ${err ? `<div class="field-error">${escapeHtml(err)}</div>` : ''}
      </div>
    `;
  };

  let html = '';

  switch (state.activeType) {
    case 'url':
      html = fieldHtml('url', 'Website URL', 'url', 'https://example.com', true) +
        '<span class="field-hint">Missing protocols (e.g. example.com) automatically default to https://</span>';
      break;

    case 'text': {
      const err = showAllErrors && errors.text ? errors.text : '';
      html = `
        <div class="form-group">
          <label class="form-label" for="field-text">
            <span>Text Content<span class="required">*</span></span>
            <span class="field-hint">${(f.text || '').length}/2000</span>
          </label>
          <textarea id="field-text" name="text" class="textarea ${err ? 'is-invalid' : ''}" placeholder="Enter plain or multi-line text...">${escapeHtml(f.text ?? '')}</textarea>
          ${err ? `<div class="field-error">${escapeHtml(err)}</div>` : ''}
        </div>
      `;
      break;
    }

    case 'email':
      html =
        fieldHtml('email', 'Email Address', 'email', 'hello@company.com', true) +
        fieldHtml('subject', 'Subject', 'text', 'Project Inquiry') +
        `<div class="form-group">
          <label class="form-label" for="field-body">Message</label>
          <textarea id="field-body" name="body" class="textarea" placeholder="Write your pre-filled email body...">${escapeHtml(f.body ?? '')}</textarea>
        </div>`;
      break;

    case 'phone':
      html = fieldHtml('phone', 'Phone Number', 'tel', '+1 555 019 2834', true);
      break;

    case 'sms':
      html =
        fieldHtml('phone', 'Recipient Phone Number', 'tel', '+1 555 019 2834', true) +
        `<div class="form-group">
          <label class="form-label" for="field-message">SMS Message</label>
          <textarea id="field-message" name="message" class="textarea" placeholder="Pre-filled SMS text...">${escapeHtml(f.message ?? '')}</textarea>
        </div>`;
      break;

    case 'vcard':
      html =
        fieldHtml('fullName', 'Full Name', 'text', 'Alex Mercer', true) +
        `<div class="form-row-2">
          ${fieldHtml('firstName', 'First Name', 'text', 'Alex')}
          ${fieldHtml('lastName', 'Last Name', 'text', 'Mercer')}
        </div>` +
        `<div class="form-row-2">
          ${fieldHtml('organization', 'Organization', 'text', 'Studio Pro Inc.')}
          ${fieldHtml('jobTitle', 'Job Title', 'text', 'Product Designer')}
        </div>` +
        `<div class="form-row-2">
          ${fieldHtml('phone', 'Phone', 'tel', '+1 555 014 8890')}
          ${fieldHtml('email', 'Email', 'email', 'alex@studiopro.io')}
        </div>` +
        fieldHtml('website', 'Website', 'url', 'https://studiopro.io') +
        fieldHtml('address', 'Address', 'text', '500 Howard St, San Francisco, CA');
      break;

    case 'wifi': {
      const security = f.security || 'WPA';
      html =
        fieldHtml('ssid', 'Network Name (SSID)', 'text', 'Office_Guest_5G', true) +
        `<div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="field-security">Security Type</label>
            <select id="field-security" name="security" class="select">
              <option value="WPA" ${security === 'WPA' ? 'selected' : ''}>WPA / WPA2 / WPA3</option>
              <option value="WEP" ${security === 'WEP' ? 'selected' : ''}>WEP</option>
              <option value="nopass" ${security === 'nopass' ? 'selected' : ''}>None (Open)</option>
            </select>
          </div>
          ${security === 'nopass'
            ? '<div class="form-group"><label class="form-label">Password</label><input type="text" class="input" value="No password required" disabled /></div>'
            : fieldHtml('password', 'Password', 'text', 'Enter Wi-Fi password', true)}
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <span class="toggle-title">Hidden Network</span>
            <span class="toggle-desc">Check if SSID is not broadcast</span>
          </div>
          <label class="switch">
            <input type="checkbox" id="field-hidden" name="hidden" ${f.hidden ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>`;
      break;
    }
  }

  form.innerHTML = html;

  const debouncedPreview = debounce(() => updateLivePreview(true), 120);

  form.querySelectorAll('input, textarea, select').forEach((el) => {
    const eventName = el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input';
    el.addEventListener(eventName, (e) => {
      const key = e.target.name;
      if (!key) return;
      state.fields[key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;

      if (key === 'security' && state.activeType === 'wifi') {
        renderContentForm(false);
        updateLivePreview(true);
        return;
      }

      if (state.activeType === 'vcard') {
        if (key === 'fullName') {
          const parts = String(state.fields.fullName || '').trim().split(/\s+/);
          state.fields.firstName = parts[0] || '';
          state.fields.lastName = parts.slice(1).join(' ');
          const fnInput = form.querySelector('#field-firstName');
          const lnInput = form.querySelector('#field-lastName');
          if (fnInput) fnInput.value = state.fields.firstName;
          if (lnInput) lnInput.value = state.fields.lastName;
        } else if (key === 'firstName' || key === 'lastName') {
          const combined = [state.fields.firstName, state.fields.lastName]
            .map((s) => (s || '').trim())
            .filter(Boolean)
            .join(' ');
          state.fields.fullName = combined;
          const fullInput = form.querySelector('#field-fullName');
          if (fullInput) fullInput.value = combined;
        }
      }

      // Live inline validation feedback for the active field
      const check = validateAndBuildPayload(state.activeType, state.fields);
      const group = e.target.closest('.form-group');
      if (group) {
        const existingErr = group.querySelector('.field-error');
        if (check.errors[key]) {
          e.target.classList.add('is-invalid');
          if (existingErr) {
            existingErr.textContent = check.errors[key];
          } else {
            const errDiv = document.createElement('div');
            errDiv.className = 'field-error';
            errDiv.textContent = check.errors[key];
            group.appendChild(errDiv);
          }
        } else {
          e.target.classList.remove('is-invalid');
          existingErr?.remove();
        }
      }

      debouncedPreview();
    });
  });

  form.onsubmit = (e) => e.preventDefault();
}

function updateLivePreview() {
  const { valid, payload } = validateAndBuildPayload(state.activeType, state.fields);
  const previewPayload = valid ? payload : state.lastValidPayload;
  if (valid) {
    state.lastValidPayload = payload;
  }

  const container = document.getElementById('qr-preview-container');
  renderQrToElement(container, previewPayload, state.config, Number(state.config.size) || 300);

  // Update metadata pills
  const typeMeta = getQrTypeMeta(state.activeType);
  const ecc = state.config.logoDataUrl ? 'H' : state.config.errorCorrectionLevel;
  document.getElementById('preview-meta-type').textContent = typeMeta.label;
  document.getElementById('preview-meta-size').textContent = `${state.config.size} × ${state.config.size} px`;
  document.getElementById('preview-meta-ecc').textContent = `Level ${ecc}`;

  const fgDot = document.getElementById('meta-fg-dot');
  const bgDot = document.getElementById('meta-bg-dot');
  if (fgDot) {
    fgDot.style.background = state.config.useGradient
      ? `linear-gradient(135deg, ${state.config.gradientStart}, ${state.config.gradientEnd})`
      : state.config.fgColor;
  }
  if (bgDot) {
    bgDot.style.background = state.config.bgTransparent
      ? 'repeating-conic-gradient(#475569 0% 25%, #1E293B 0% 50%) 50% / 8px 8px'
      : state.config.bgColor;
  }

  // Scannability evaluation
  const scanCheck = evaluateScannability(state.config);
  const badge = document.getElementById('scan-status-badge');
  const statusText = document.getElementById('scan-status-text');
  const warningBox = document.getElementById('scannability-warning');
  const warningText = document.getElementById('scannability-warning-text');

  if (!valid) {
    badge?.classList.add('is-warning');
    if (statusText) statusText.textContent = 'Check Content';
  } else if (!scanCheck.scannable) {
    badge?.classList.add('is-warning');
    if (statusText) statusText.textContent = 'Low Contrast / Check';
  } else {
    badge?.classList.remove('is-warning');
    if (statusText) statusText.textContent = 'Scan Ready';
  }

  if (scanCheck.warnings.length > 0) {
    warningBox?.classList.remove('hidden');
    if (warningText) warningText.textContent = scanCheck.warnings[0];
  } else {
    warningBox?.classList.add('hidden');
  }

  // Update Scan Safety card & Payload preview bar
  const safetyCard = document.getElementById('scan-safety-card');
  const safetyTitle = document.getElementById('scan-safety-title');
  const safetyDesc = document.getElementById('scan-safety-desc');
  if (safetyCard && safetyTitle && safetyDesc) {
    const hasWarn = !valid || scanCheck.warnings.length > 0;
    safetyCard.classList.toggle('is-warning', hasWarn);
    safetyTitle.textContent = hasWarn ? 'Scan Safety: Attention Needed' : 'Scan Safety: 100% Reliable';
    safetyDesc.textContent = !valid
      ? 'Fix content validation errors to update payload.'
      : (scanCheck.warnings[0] || 'High contrast and proper quiet zone detected.');
  }

  const payloadEl = document.getElementById('payload-preview-text');
  if (payloadEl) {
    payloadEl.textContent = previewPayload;
  }
}

function handleSaveDesign() {
  const { valid } = validateAndBuildPayload(state.activeType, state.fields);
  if (!valid) {
    renderContentForm(true);
    showToast('Please fix validation errors before saving.', 'warning');
    return;
  }

  const nameInput = document.getElementById('design-name-input');
  const defaultName = `${getQrTypeMeta(state.activeType).label} QR — ${formatDate(new Date().toISOString())}`;
  const designName = (nameInput?.value || '').trim() || defaultName;

  const result = saveDesign({
    id: state.editingDesignId,
    name: designName,
    type: state.activeType,
    fields: { ...state.fields },
    config: { ...state.config },
  });

  if (!result.ok) {
    showToast(result.error || 'Could not save design.', 'error');
    return;
  }

  state.editingDesignId = result.design.id;
  state.editingDesignName = result.design.name;
  if (nameInput) nameInput.value = result.design.name;
  document.getElementById('save-design-btn-label').textContent = 'Update';

  pushNotification(`${result.updated ? 'Updated' : 'Saved'} "${result.design.name}"`);
  updateWorkspaceIndicators();

  if (result.logoTrimmed) {
    showToast('Design saved, but oversized logo was omitted to fit LocalStorage limits.', 'warning');
  } else {
    showToast(result.updated ? 'Design updated in My QR Designs.' : 'Design saved to My QR Designs.', 'success');
  }
}

function resetEditorToNew() {
  state.activeType = 'url';
  state.fields = { ...QR_TYPES[0].defaults };
  state.config = createDefaultConfig();
  state.editingDesignId = null;
  state.editingDesignName = '';
}

function loadDesignIntoStudio(designId) {
  const design = getDesigns().find((d) => d.id === designId);
  if (!design) {
    showToast('Design not found.', 'error');
    return;
  }
  state.activeType = design.type;
  state.fields = { ...design.fields };
  state.config = { ...createDefaultConfig(), ...design.config };
  state.editingDesignId = design.id;
  state.editingDesignName = design.name;
  router.navigate('create');
  showToast(`Loaded "${design.name}" into Studio.`, 'info');
}

function applyTemplate(tpl) {
  state.activeType = tpl.type;
  state.fields = { ...tpl.fields };
  state.config = { ...createDefaultConfig(), ...tpl.config };
  state.editingDesignId = null;
  state.editingDesignName = tpl.name;
  router.navigate('create');
  showToast(`Applied "${tpl.name}" template.`, 'success');
}

/* ==========================================================================
   Other Views: Dashboard, My QR Designs, Templates, Settings, Help
   ========================================================================== */

function renderDashboard() {
  renderDashboardView(document.getElementById('view-dashboard'), {
    onQuickCreate: () => {
      resetEditorToNew();
      router.navigate('create');
    },
    onQuickCreateType: (typeId) => {
      resetEditorToNew();
      state.activeType = typeId;
      state.fields = { ...getQrTypeMeta(typeId).defaults };
      router.navigate('create');
    },
    onOpenDesign: loadDesignIntoStudio,
    onViewAllDesigns: () => router.navigate('designs'),
    onBrowseTemplates: () => router.navigate('templates'),
    onViewAnalytics: () => router.navigate('analytics'),
    onUseTemplate: applyTemplate,
  });
}

function renderAnalytics() {
  renderAnalyticsView(document.getElementById('view-analytics'), {
    onCreateNew: () => {
      resetEditorToNew();
      router.navigate('create');
    },
  });
}

function renderActivity() {
  renderActivityView(document.getElementById('view-activity'), {
    onCreateNew: () => {
      resetEditorToNew();
      router.navigate('create');
    },
    onClearActivity: () => {
      openModal({
        title: 'Clear Activity Log',
        bodyHtml: '<p>Clear all recorded workspace activity events? Your saved QR designs will not be affected.</p>',
        confirmText: 'Clear Log',
        confirmClass: 'btn-danger',
        onConfirm: () => {
          localStorage.removeItem('qr_studio_pro_notifications_v1');
          updateWorkspaceIndicators();
          renderActivity();
          showToast('Activity log cleared.', 'info');
        },
      });
    },
  });
}

function renderTemplates() {
  renderTemplatesView(document.getElementById('view-templates'), applyTemplate);
}

function renderDesigns() {
  renderDesignsView(document.getElementById('view-designs'), state, {
    onCreateNew: () => {
      resetEditorToNew();
      router.navigate('create');
    },
    onOpenDesign: loadDesignIntoStudio,
    onWorkspaceChanged: updateWorkspaceIndicators,
  });
}

function renderSettings() {
  renderSettingsView(document.getElementById('view-settings'), {
    onAppearanceChanged: applyAppearanceSettings,
    onStorageCleared: () => {
      state.editingDesignId = null;
      updateWorkspaceIndicators();
    },
  });
}

function renderHelp() {
  renderHelpView(document.getElementById('view-help'));
}
