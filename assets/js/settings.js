/**
 * Settings & Help Views for QR Code Studio Pro
 */

import {
  clearAllDesigns,
  getDesigns,
  getSettings,
  getStorageUsage,
  resetSettings,
  saveSettings,
} from './storage.js';
import { escapeHtml, isValidHex, openModal, refreshIcons, showToast } from './utils.js';

let activeSettingsTab = 'general';

export function renderSettingsView(container, { onAppearanceChanged, onStorageCleared }) {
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
    if (isValidHex(e.target.value)) fgPicker.value = e.target.value.trim();
  });
  bgPicker?.addEventListener('input', (e) => { bgHex.value = e.target.value.toUpperCase(); });
  bgHex?.addEventListener('input', (e) => {
    if (isValidHex(e.target.value)) bgPicker.value = e.target.value.trim();
  });

  container.querySelector('#set-theme-mode')?.addEventListener('change', (e) => {
    const current = getSettings();
    saveSettings({ ...current, theme: e.target.value });
    onAppearanceChanged?.();
    showToast(`Theme set to ${e.target.value === 'light' ? 'Light' : 'Dark'} mode.`, 'info');
  });

  container.querySelector('#set-density')?.addEventListener('change', (e) => {
    const current = getSettings();
    saveSettings({ ...current, density: e.target.value });
    onAppearanceChanged?.();
    showToast(`Interface density set to ${e.target.value}.`, 'info');
  });

  container.querySelector('#settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fgVal = fgHex.value.trim();
    const bgVal = bgHex.value.trim();
    if (!isValidHex(fgVal) || !isValidHex(bgVal)) {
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
        onAppearanceChanged?.();
        renderSettingsView(container, { onAppearanceChanged, onStorageCleared });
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
        onStorageCleared?.();
        renderSettingsView(container, { onAppearanceChanged, onStorageCleared });
        showToast('All LocalStorage design data cleared.', 'info');
      },
    });
  });
}

export function renderHelpView(container) {
  if (!container) return;

  const guides = [
    {
      q: 'How to create a QR code',
      a: 'Open Create QR Code from the sidebar, choose one of the 7 payload formats (URL, Text, Email, Phone, SMS, vCard, or Wi-Fi), and enter your details. The live preview updates automatically.',
    },
    {
      q: 'How to customize QR colors, patterns, and eyes',
      a: 'Use the Center Panel tabs (Colors, Patterns, Eyes, Logo, Settings) to pick curated palettes, linear/radial gradients, 6 module dot patterns, and outer/inner corner eye styles.',
    },
    {
      q: 'How to upload a center logo safely',
      a: 'In the Logo tab, upload a PNG, JPG, or SVG file (up to 2 MB). Raster logos are automatically optimized for LocalStorage, and Error Correction switches to Level H (30% recovery) so your QR remains scannable.',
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
