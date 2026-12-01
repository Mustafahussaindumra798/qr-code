/**
 * QR Code Studio Pro — Main Application Controller
 */

import { renderActivityView, renderAnalyticsView } from './analytics.js';
import { renderDashboardView } from './dashboard.js';
import { renderCustomizer } from './qr-customizer.js';
import { exportQrCode } from './qr-export.js';
import { createDefaultConfig, evaluateScannability, renderQrToElement } from './qr-generator.js';
import { getQrTypeMeta, QR_TYPES, validateAndBuildPayload } from './qr-types.js';
import { initRouter } from './router.js';
import {
  clearAllDesigns,
  deleteDesign,
  duplicateDesign,
  getDesigns,
  getNotifications,
  getSettings,
  getSidebarCollapsed,
  getStorageUsage,
  markNotificationsRead,
  pushNotification,
  renameDesign,
  resetSettings,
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
      renderDesignsView();
    } else if (route === 'templates') {
      renderTemplates();
    } else if (route === 'analytics') {
      renderAnalytics();
    } else if (route === 'activity') {
      renderActivity();
    } else if (route === 'settings') {
      renderSettingsView();
    } else if (route === 'help') {
      renderHelpView();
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
  const profileBtn = document.getElementById('profile-btn');
  const profilePanel = document.getElementById('profile-panel');

  const closeAll = () => {
    notifPanel?.classList.add('hidden');
    profilePanel?.classList.add('hidden');
    notifBtn?.setAttribute('aria-expanded', 'false');
    profileBtn?.setAttribute('aria-expanded', 'false');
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

  profileBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = profilePanel.classList.contains('hidden');
    closeAll();
    if (isHidden) {
      profilePanel.classList.remove('hidden');
      profileBtn.setAttribute('aria-expanded', 'true');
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

function renderDesignsView() {
  const container = document.getElementById('view-designs');
  if (!container) return;

  const allDesigns = getDesigns();
  const q = state.designsSearch.trim().toLowerCase();

  const filtered = allDesigns
    .filter((d) => {
      const matchType = state.designsFilter === 'all' || d.type === state.designsFilter;
      const matchQuery = !q || d.name.toLowerCase().includes(q) || getQrTypeMeta(d.type).label.toLowerCase().includes(q);
      return matchType && matchQuery;
    })
    .sort((a, b) => {
      if (state.designsSort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
      if (state.designsSort === 'name') return a.name.localeCompare(b.name);
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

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

    ${allDesigns.length === 0 ? `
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
    ` : filtered.length === 0 ? `
      <div class="card">
        <div class="empty-state">
          <div class="empty-icon"><i data-lucide="search-x"></i></div>
          <h3 class="empty-title">No matching designs</h3>
          <p class="empty-desc">No saved designs match your current search or type filter.</p>
          <button type="button" class="btn btn-secondary btn-sm" id="designs-clear-filter-btn">Clear Filters</button>
        </div>
      </div>
    ` : state.designsViewMode === 'list' ? `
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
            <div class="design-list-actions">
              <button type="button" class="btn btn-primary btn-xs" data-reopen-id="${d.id}">
                <i data-lucide="pencil"></i>
                <span>Open</span>
              </button>
              <button type="button" class="btn btn-secondary btn-xs" data-download-id="${d.id}" title="Download PNG">
                <i data-lucide="download"></i>
              </button>
              <button type="button" class="btn btn-secondary btn-xs" data-duplicate-id="${d.id}" title="Duplicate design">
                <i data-lucide="copy"></i>
              </button>
              <button type="button" class="btn btn-secondary btn-xs" data-rename-id="${d.id}" title="Rename design">
                <i data-lucide="type"></i>
              </button>
              <button type="button" class="btn btn-ghost btn-xs" data-delete-id="${d.id}" title="Delete design">
                <i data-lucide="trash-2"></i>
              </button>
            </div>
          </article>
        `).join('')}
      </div>
    ` : `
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
              <div class="design-card-actions">
                <button type="button" class="btn btn-primary btn-xs" data-reopen-id="${d.id}">
                  <i data-lucide="pencil"></i>
                  <span>Open</span>
                </button>
                <button type="button" class="btn btn-secondary btn-xs" data-download-id="${d.id}" title="Download PNG">
                  <i data-lucide="download"></i>
                </button>
                <button type="button" class="btn btn-secondary btn-xs" data-duplicate-id="${d.id}" title="Duplicate design">
                  <i data-lucide="copy"></i>
                </button>
                <button type="button" class="btn btn-secondary btn-xs" data-rename-id="${d.id}" title="Rename design">
                  <i data-lucide="type"></i>
                </button>
                <button type="button" class="btn btn-ghost btn-xs" data-delete-id="${d.id}" title="Delete design">
                  <i data-lucide="trash-2"></i>
                </button>
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    `}
  `;

  refreshIcons(container);

  filtered.forEach((d) => {
    const thumb = container.querySelector(`#design-thumb-${d.id}`);
    const { payload } = validateAndBuildPayload(d.type, d.fields);
    renderQrToElement(thumb, payload, d.config, state.designsViewMode === 'list' ? 48 : 140);
  });

  const searchInput = container.querySelector('#designs-search-input');
  searchInput?.addEventListener('input', (e) => {
    state.designsSearch = e.target.value;
    renderDesignsView();
    const next = container.querySelector('#designs-search-input');
    if (next) {
      next.focus();
      next.setSelectionRange(next.value.length, next.value.length);
    }
  });

  container.querySelector('#designs-sort-select')?.addEventListener('change', (e) => {
    state.designsSort = e.target.value;
    renderDesignsView();
  });

  container.querySelectorAll('[data-designs-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.designsViewMode = btn.dataset.designsView;
      renderDesignsView();
    });
  });

  container.querySelector('#designs-clear-filter-btn')?.addEventListener('click', () => {
    state.designsFilter = 'all';
    state.designsSearch = '';
    renderDesignsView();
  });

  container.querySelector('#designs-new-btn')?.addEventListener('click', () => {
    resetEditorToNew();
    router.navigate('create');
  });
  container.querySelector('#designs-empty-btn')?.addEventListener('click', () => {
    resetEditorToNew();
    router.navigate('create');
  });

  container.querySelectorAll('[data-design-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.designsFilter = btn.dataset.designFilter;
      renderDesignsView();
    });
  });

  container.querySelectorAll('[data-reopen-id]').forEach((btn) => {
    btn.addEventListener('click', () => loadDesignIntoStudio(btn.dataset.reopenId));
  });

  container.querySelectorAll('[data-download-id]').forEach((btn) => {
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

  container.querySelectorAll('[data-duplicate-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = duplicateDesign(btn.dataset.duplicateId);
      if (res.ok) {
        updateWorkspaceIndicators();
        renderDesignsView();
        showToast(`Duplicated "${res.design.name}".`, 'success');
      } else {
        showToast(res.error || 'Could not duplicate design.', 'error');
      }
    });
  });

  container.querySelectorAll('[data-rename-id]').forEach((btn) => {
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
          renderDesignsView();
          showToast('Design renamed.', 'success');
        },
      });
    });
  });

  container.querySelectorAll('[data-delete-id]').forEach((btn) => {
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
          updateWorkspaceIndicators();
          renderDesignsView();
          showToast('Design deleted.', 'info');
        },
      });
    });
  });
}

let activeSettingsTab = 'general';

function renderSettingsView() {
  const container = document.getElementById('view-settings');
  if (!container) return;

  const settings = getSettings();
  const designsCount = getDesigns().length;
  const storage = getStorageUsage();

  container.innerHTML = `
    <div class="page-section-header">
      <div>
        <h2>Settings</h2>
        <p>Configure default QR styling, appearance, and local browser storage.</p>
      </div>
    </div>

    <div class="settings-layout">
      <nav class="settings-nav" aria-label="Settings sections">
        <button type="button" class="settings-nav-btn ${activeSettingsTab === 'general' ? 'active' : ''}" data-settings-tab="general">
          <i data-lucide="sliders-horizontal"></i>
          <span>General</span>
        </button>
        <button type="button" class="settings-nav-btn ${activeSettingsTab === 'preferences' ? 'active' : ''}" data-settings-tab="preferences">
          <i data-lucide="palette"></i>
          <span>Preferences</span>
        </button>
        <button type="button" class="settings-nav-btn ${activeSettingsTab === 'storage' ? 'active' : ''}" data-settings-tab="storage">
          <i data-lucide="hard-drive"></i>
          <span>Storage</span>
        </button>
        <button type="button" class="settings-nav-btn ${activeSettingsTab === 'about' ? 'active' : ''}" data-settings-tab="about">
          <i data-lucide="info"></i>
          <span>About</span>
        </button>
      </nav>

      <div>
        <!-- GENERAL -->
        <div class="card ${activeSettingsTab === 'general' ? '' : 'hidden'}" data-settings-pane="general">
          <div class="card-header">
            <div>
              <h3 class="card-title">General Defaults</h3>
              <p class="card-desc">Applied automatically when creating a new QR code</p>
            </div>
            <span class="badge badge-neutral">GENERAL</span>
          </div>
          <div class="card-body">
            <form id="settings-form" class="qr-content-form">
              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="set-fg-color">Default QR Color</label>
                  <div class="color-field">
                    <input type="color" id="set-fg-picker" class="color-swatch" value="${escapeHtml(settings.defaultFgColor)}" />
                    <input type="text" id="set-fg-color" class="color-hex" value="${escapeHtml(settings.defaultFgColor)}" maxlength="7" />
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="set-bg-color">Default Background</label>
                  <div class="color-field">
                    <input type="color" id="set-bg-picker" class="color-swatch" value="${escapeHtml(settings.defaultBgColor)}" />
                    <input type="text" id="set-bg-color" class="color-hex" value="${escapeHtml(settings.defaultBgColor)}" maxlength="7" />
                  </div>
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="set-default-size">Default QR Size</label>
                  <select id="set-default-size" class="select">
                    <option value="240" ${Number(settings.defaultSize) === 240 ? 'selected' : ''}>240 &times; 240 px</option>
                    <option value="300" ${Number(settings.defaultSize) === 300 ? 'selected' : ''}>300 &times; 300 px</option>
                    <option value="400" ${Number(settings.defaultSize) === 400 ? 'selected' : ''}>400 &times; 400 px</option>
                    <option value="500" ${Number(settings.defaultSize) === 500 ? 'selected' : ''}>500 &times; 500 px</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="set-export-format">Default Export Format</label>
                  <select id="set-export-format" class="select">
                    <option value="png" ${settings.defaultExportFormat === 'png' ? 'selected' : ''}>PNG (Raster)</option>
                    <option value="svg" ${settings.defaultExportFormat === 'svg' ? 'selected' : ''}>SVG (Vector)</option>
                  </select>
                </div>
              </div>

              <div style="display:flex;gap:10px;padding-top:8px;">
                <button type="submit" class="btn btn-primary">
                  <i data-lucide="save"></i>
                  <span>Save Preferences</span>
                </button>
                <button type="button" class="btn btn-secondary" id="reset-prefs-btn">Reset Preferences</button>
              </div>
            </form>
          </div>
        </div>

        <!-- PREFERENCES -->
        <div class="card ${activeSettingsTab === 'preferences' ? '' : 'hidden'}" data-settings-pane="preferences">
          <div class="card-header">
            <div>
              <h3 class="card-title">Interface Preferences</h3>
              <p class="card-desc">Theme mode &amp; workspace layout density</p>
            </div>
            <span class="badge badge-purple">PREFERENCES</span>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
            <div class="form-group">
              <label class="form-label" for="set-theme-mode">Color Theme</label>
              <select id="set-theme-mode" class="select">
                <option value="dark" ${settings.theme !== 'light' ? 'selected' : ''}>Dark Studio (Default)</option>
                <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Light Studio</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="set-density">Interface Density</label>
              <select id="set-density" class="select">
                <option value="comfortable" ${settings.density !== 'compact' ? 'selected' : ''}>Comfortable</option>
                <option value="compact" ${settings.density === 'compact' ? 'selected' : ''}>Compact</option>
              </select>
            </div>
            <p class="field-hint" style="margin:0;">Changes apply immediately and are saved locally in your browser.</p>
          </div>
        </div>

        <!-- STORAGE -->
        <div class="card ${activeSettingsTab === 'storage' ? '' : 'hidden'}" data-settings-pane="storage">
          <div class="card-header">
            <div>
              <h3 class="card-title">Local Storage</h3>
              <p class="card-desc">All saved QR designs remain private on your device</p>
            </div>
            <span class="badge badge-cyan">STORAGE</span>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
            <div class="preview-meta-row">
              <div class="meta-pill">
                <span class="meta-label">Saved Designs</span>
                <strong>${designsCount}</strong>
              </div>
              <div class="meta-pill">
                <span class="meta-label">Space Used</span>
                <strong>${storage.kb} KB (${storage.percent}%)</strong>
              </div>
            </div>
            <div class="toggle-row">
              <div class="toggle-info">
                <span class="toggle-title">Clear All Saved Designs</span>
                <span class="toggle-desc">Permanently removes saved QR codes &amp; activity logs</span>
              </div>
              <button type="button" class="btn btn-danger btn-sm" id="clear-storage-btn">Clear Data</button>
            </div>
          </div>
        </div>

        <!-- ABOUT -->
        <div class="card ${activeSettingsTab === 'about' ? '' : 'hidden'}" data-settings-pane="about">
          <div class="card-header">
            <div>
              <h3 class="card-title">About QR Code Studio Pro</h3>
              <p class="card-desc">Commercial client-side QR creation suite</p>
            </div>
            <span class="badge badge-neutral">ABOUT</span>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:10px;">
            <div class="shortcut-row">
              <span style="color:var(--text-secondary);">Product Name</span>
              <strong>QR Code Studio Pro</strong>
            </div>
            <div class="shortcut-row">
              <span style="color:var(--text-secondary);">Version</span>
              <strong>v2.0.0</strong>
            </div>
            <div class="shortcut-row">
              <span style="color:var(--text-secondary);">QR Engine</span>
              <strong>qr-code-styling (100% Client-Side)</strong>
            </div>
            <div class="shortcut-row">
              <span style="color:var(--text-secondary);">Description</span>
              <span>Zero-backend QR designer with PNG &amp; vector SVG export.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  refreshIcons(container);

  container.querySelectorAll('[data-settings-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSettingsTab = btn.dataset.settingsTab;
      container.querySelectorAll('[data-settings-tab]').forEach((b) => {
        b.classList.toggle('active', b.dataset.settingsTab === activeSettingsTab);
      });
      container.querySelectorAll('[data-settings-pane]').forEach((pane) => {
        pane.classList.toggle('hidden', pane.dataset.settingsPane !== activeSettingsTab);
      });
    });
  });

  const fgPicker = container.querySelector('#set-fg-picker');
  const fgHex = container.querySelector('#set-fg-color');
  const bgPicker = container.querySelector('#set-bg-picker');
  const bgHex = container.querySelector('#set-bg-color');

  fgPicker?.addEventListener('input', (e) => { fgHex.value = e.target.value.toUpperCase(); });
  fgHex?.addEventListener('input', (e) => {
    if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value.trim())) {
      fgPicker.value = e.target.value.trim();
    }
  });
  bgPicker?.addEventListener('input', (e) => { bgHex.value = e.target.value.toUpperCase(); });
  bgHex?.addEventListener('input', (e) => {
    if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value.trim())) {
      bgPicker.value = e.target.value.trim();
    }
  });

  container.querySelector('#set-theme-mode')?.addEventListener('change', (e) => {
    const current = getSettings();
    saveSettings({ ...current, theme: e.target.value });
    applyAppearanceSettings();
    showToast(`Theme set to ${e.target.value === 'light' ? 'Light' : 'Dark'} mode.`, 'info');
  });

  container.querySelector('#set-density')?.addEventListener('change', (e) => {
    const current = getSettings();
    saveSettings({ ...current, density: e.target.value });
    applyAppearanceSettings();
    showToast(`Interface density set to ${e.target.value}.`, 'info');
  });

  container.querySelector('#settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fgVal = fgHex.value.trim();
    const bgVal = bgHex.value.trim();
    if (!/^#[0-9A-Fa-f]{6}$/.test(fgVal) || !/^#[0-9A-Fa-f]{6}$/.test(bgVal)) {
      showToast('Please enter valid 6-digit hex colors (e.g. #0F172A).', 'error');
      return;
    }
    const current = getSettings();
    saveSettings({
      ...current,
      defaultFgColor: fgVal.toUpperCase(),
      defaultBgColor: bgVal.toUpperCase(),
      defaultSize: Number(container.querySelector('#set-default-size').value),
      defaultExportFormat: container.querySelector('#set-export-format').value,
    });
    showToast('Preferences saved.', 'success');
  });

  container.querySelector('#reset-prefs-btn')?.addEventListener('click', () => {
    openModal({
      title: 'Reset Preferences',
      bodyHtml: '<p>Restore default QR colors, size, theme, and export format to factory defaults?</p>',
      confirmText: 'Reset Preferences',
      onConfirm: () => {
        resetSettings();
        applyAppearanceSettings();
        renderSettingsView();
        showToast('Preferences reset to defaults.', 'info');
      },
    });
  });

  container.querySelector('#clear-storage-btn')?.addEventListener('click', () => {
    openModal({
      title: 'Clear LocalStorage Data',
      bodyHtml: '<p>This will permanently delete all your saved QR designs and activity logs. Your preferences will be preserved. This action cannot be undone.</p>',
      confirmText: 'Clear All Data',
      confirmClass: 'btn-danger',
      onConfirm: () => {
        clearAllDesigns();
        state.editingDesignId = null;
        updateWorkspaceIndicators();
        renderSettingsView();
        showToast('All LocalStorage design data cleared.', 'info');
      },
    });
  });
}

function renderHelpView() {
  const container = document.getElementById('view-help');
  if (!container) return;

  const guides = [
    {
      q: 'How to create a QR code',
      a: 'Open Create QR Code from the sidebar, choose one of the 7 payload formats (URL, Text, Email, Phone, SMS, vCard, or Wi-Fi), and enter your details. The live preview updates automatically.',
    },
    {
      q: 'How to customize QR colors, patterns, and eyes',
      a: 'Use the Center Panel tabs (Colors, Shapes, Logo, Settings) to pick curated palettes, linear/radial gradients, 6 module dot patterns, and outer/inner corner eye styles.',
    },
    {
      q: 'How to upload a center logo safely',
      a: 'In the Logo tab, upload a PNG, JPG, or SVG file (up to 2 MB). Error Correction automatically switches to Level H (30% recovery) so your QR remains scannable.',
    },
    {
      q: 'How to download PNG (Standard, High-Res, or Custom)',
      a: 'In the Live Preview panel, select 1x, 2x, 4x, or Custom Dimension (128–4096 px) and click Download PNG.',
    },
    {
      q: 'How to download vector SVG',
      a: 'Click Download SVG in the Live Preview panel to export a crisp, infinitely scalable vector file for print, Figma, or Illustrator.',
    },
    {
      q: 'How to create a Wi-Fi QR code',
      a: 'Select Wi-Fi in Step 1, enter your Network SSID, choose WPA/WEP/None, enter the password, and toggle Hidden Network if needed. Special characters are escaped automatically.',
    },
    {
      q: 'How to create a vCard contact QR code',
      a: 'Select vCard in Step 1 and fill in name, organization, job title, phone, email, website, and address. Scanning opens an instant Add Contact prompt on iOS and Android.',
    },
  ];

  container.innerHTML = `
    <div class="page-section-header">
      <div>
        <h2>Help &amp; Documentation</h2>
        <p>Getting started guides, QR format references, and scannability best practices.</p>
      </div>
    </div>

    <div class="help-grid">
      <div class="card" style="grid-column: 1 / -1;">
        <div class="card-header">
          <div>
            <h3 class="card-title">Interactive Guides &amp; Documentation</h3>
            <p class="card-desc">Step-by-step help for creating, styling, and exporting QR codes</p>
          </div>
        </div>
        <div class="card-body">
          <div class="accordion-list">
            ${guides.map((g, idx) => `
              <div class="accordion-item ${idx === 0 ? 'open' : ''}">
                <button type="button" class="accordion-trigger" aria-expanded="${idx === 0}">
                  <span>${escapeHtml(g.q)}</span>
                  <i data-lucide="chevron-down"></i>
                </button>
                <div class="accordion-panel">${escapeHtml(g.a)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Scannability Best Practices</h3>
        </div>
        <div class="card-body">
          <ul class="help-list">
            <li><strong>Maintain High Contrast:</strong> Keep foreground modules noticeably darker than the background.</li>
            <li><strong>Preserve the Quiet Zone:</strong> Keep at least 8px–12px of clean margin around the QR code.</li>
            <li><strong>Use Level H with Logos:</strong> Center logos automatically enable 30% error recovery.</li>
            <li><strong>Test Before Printing:</strong> Scan exported PNG/SVG files with a smartphone camera before mass printing.</li>
          </ul>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Keyboard Shortcuts</h3>
        </div>
        <div class="card-body">
          <div class="shortcut-row">
            <span>Focus Global Search</span>
            <kbd>/</kbd>
          </div>
          <div class="shortcut-row">
            <span>Toggle Sidebar</span>
            <span><kbd>Ctrl</kbd> + <kbd>B</kbd></span>
          </div>
          <div class="shortcut-row">
            <span>Save Active QR Design</span>
            <span><kbd>Ctrl</kbd> + <kbd>S</kbd></span>
          </div>
          <div class="shortcut-row">
            <span>Close Active Modal</span>
            <kbd>Esc</kbd>
          </div>
        </div>
      </div>
    </div>
  `;

  refreshIcons(container);

  container.querySelectorAll('.accordion-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.accordion-item');
      const isOpen = item.classList.toggle('open');
      trigger.setAttribute('aria-expanded', String(isOpen));
    });
  });
}
