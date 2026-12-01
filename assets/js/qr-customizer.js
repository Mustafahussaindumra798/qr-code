/**
 * QR Customization Studio UI & State Controller
 * Features segmented tabs, curated color presets, and visual SVG shape previews.
 */

import { debounce, escapeHtml, isValidHex, refreshIcons, showToast } from './utils.js';

const COLOR_PRESETS = [
  { id: 'obsidian', name: 'Obsidian Ink', useGradient: false, fg: '#0F172A', bg: '#FFFFFF' },
  { id: 'violet', name: 'Electric Violet', useGradient: true, start: '#7C3AED', end: '#2563EB', bg: '#FFFFFF' },
  { id: 'cyan', name: 'Ocean Cyan', useGradient: true, start: '#0891B2', end: '#4F46E5', bg: '#FFFFFF' },
  { id: 'sunset', name: 'Sunset Ember', useGradient: true, start: '#EA580C', end: '#DB2777', bg: '#FFFBF5' },
  { id: 'emerald', name: 'Emerald Mint', useGradient: true, start: '#059669', end: '#0D9488', bg: '#F8FAFC' },
  { id: 'midnight', name: 'Midnight Dark', useGradient: false, fg: '#F8FAFC', bg: '#0F172A' },
];

const DOT_PATTERNS = [
  {
    id: 'square',
    label: 'Square',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><rect x="3" y="3" width="6" height="6"/><rect x="11" y="3" width="6" height="6"/><rect x="19" y="3" width="6" height="6"/><rect x="3" y="11" width="6" height="6"/><rect x="19" y="11" width="6" height="6"/><rect x="11" y="19" width="6" height="6"/><rect x="19" y="19" width="6" height="6"/></svg>`,
  },
  {
    id: 'dots',
    label: 'Dots',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="6" cy="6" r="3"/><circle cx="14" cy="6" r="3"/><circle cx="22" cy="6" r="3"/><circle cx="6" cy="14" r="3"/><circle cx="22" cy="14" r="3"/><circle cx="14" cy="22" r="3"/><circle cx="22" cy="22" r="3"/></svg>`,
  },
  {
    id: 'rounded',
    label: 'Rounded',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><rect x="3" y="3" width="6" height="6" rx="1.8"/><rect x="11" y="3" width="6" height="6" rx="1.8"/><rect x="19" y="3" width="6" height="6" rx="1.8"/><rect x="3" y="11" width="6" height="6" rx="1.8"/><rect x="19" y="11" width="6" height="6" rx="1.8"/><rect x="11" y="19" width="6" height="6" rx="1.8"/><rect x="19" y="19" width="6" height="6" rx="1.8"/></svg>`,
  },
  {
    id: 'extra-rounded',
    label: 'Fluid',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><rect x="3" y="3" width="14" height="6" rx="3"/><rect x="19" y="3" width="6" height="14" rx="3"/><rect x="3" y="11" width="6" height="14" rx="3"/><rect x="11" y="19" width="14" height="6" rx="3"/></svg>`,
  },
  {
    id: 'classy',
    label: 'Classy',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><path d="M3 3h6v6H5a2 2 0 0 1-2-2V3zm8 0h6v6h-6V3zm8 0h4a2 2 0 0 1 2 2v4h-6V3zM3 11h6v6H3v-6zm16 0h6v6h-6v-6zM11 19h6v6h-6v-6zm8 0h6v4a2 2 0 0 1-2 2h-4v-6z"/></svg>`,
  },
  {
    id: 'classy-rounded',
    label: 'Editorial',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><rect x="3" y="3" width="6" height="6" rx="2.5"/><path d="M11 3h6v6h-6z"/><rect x="19" y="3" width="6" height="6" rx="2.5"/><path d="M3 11h6v6H3z"/><rect x="19" y="11" width="6" height="6" rx="2.5"/><rect x="11" y="19" width="6" height="6" rx="2.5"/><path d="M19 19h6v6h-6z"/></svg>`,
  },
];

const EYE_SQUARE_STYLES = [
  {
    id: 'square',
    label: 'Square',
    svg: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="3"><rect x="4" y="4" width="20" height="20"/></svg>`,
  },
  {
    id: 'dot',
    label: 'Circle',
    svg: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="3"><circle cx="14" cy="14" r="10"/></svg>`,
  },
  {
    id: 'extra-rounded',
    label: 'Rounded',
    svg: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="3"><rect x="4" y="4" width="20" height="20" rx="6"/></svg>`,
  },
];

const EYE_DOT_STYLES = [
  {
    id: 'square',
    label: 'Square Pupil',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><rect x="8" y="8" width="12" height="12" rx="1"/></svg>`,
  },
  {
    id: 'dot',
    label: 'Dot Pupil',
    svg: `<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="14" cy="14" r="6"/></svg>`,
  },
];

const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml'];
const MAX_LOGO_FILE_BYTES = 2 * 1024 * 1024;
const TARGET_LOGO_DATA_URL_LENGTH = 150_000;

/**
 * Downscale oversized raster logos (PNG/JPEG) on an offscreen canvas so they
 * fit comfortably inside LocalStorage without being stripped on save.
 */
function optimizeLogoDataUrl(dataUrl, mimeType) {
  return new Promise((resolve) => {
    if (!dataUrl || dataUrl.length <= TARGET_LOGO_DATA_URL_LENGTH || mimeType === 'image/svg+xml') {
      resolve({ dataUrl, optimized: false });
      return;
    }

    const img = new Image();
    img.onload = () => {
      const maxDim = 320;
      const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
      const w = Math.max(32, Math.round((img.width || maxDim) * scale));
      const h = Math.max(32, Math.round((img.height || maxDim) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl, optimized: false });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);

      let result = canvas.toDataURL('image/png');
      if (result.length > TARGET_LOGO_DATA_URL_LENGTH) {
        result = canvas.toDataURL('image/webp', 0.86);
      }
      if (result.length > TARGET_LOGO_DATA_URL_LENGTH) {
        result = canvas.toDataURL('image/jpeg', 0.82);
      }
      resolve({ dataUrl: result, optimized: true });
    };
    img.onerror = () => resolve({ dataUrl, optimized: false });
    img.src = dataUrl;
  });
}

let activeTab = 'colors';

export function renderCustomizer(container, config, onChange) {
  if (!container) return;

  const notifyDebounced = debounce(() => onChange(config), 90);
  const notifyImmediate = () => onChange(config);

  container.innerHTML = `
    <div class="studio-tabs studio-tabs-5" role="tablist" aria-label="Customization categories">
      <button type="button" class="studio-tab-btn ${activeTab === 'colors' ? 'active' : ''}" data-cust-tab="colors" role="tab" aria-selected="${activeTab === 'colors'}">
        <i data-lucide="palette"></i>
        <span>Colors</span>
      </button>
      <button type="button" class="studio-tab-btn ${activeTab === 'patterns' ? 'active' : ''}" data-cust-tab="patterns" role="tab" aria-selected="${activeTab === 'patterns'}">
        <i data-lucide="grid-3x3"></i>
        <span>Patterns</span>
      </button>
      <button type="button" class="studio-tab-btn ${activeTab === 'eyes' ? 'active' : ''}" data-cust-tab="eyes" role="tab" aria-selected="${activeTab === 'eyes'}">
        <i data-lucide="scan"></i>
        <span>Eyes</span>
      </button>
      <button type="button" class="studio-tab-btn ${activeTab === 'logo' ? 'active' : ''}" data-cust-tab="logo" role="tab" aria-selected="${activeTab === 'logo'}">
        <i data-lucide="image"></i>
        <span>Logo</span>
      </button>
      <button type="button" class="studio-tab-btn ${activeTab === 'settings' ? 'active' : ''}" data-cust-tab="settings" role="tab" aria-selected="${activeTab === 'settings'}">
        <i data-lucide="sliders-horizontal"></i>
        <span>Settings</span>
      </button>
    </div>

    <!-- TAB 1: COLORS -->
    <div class="customizer-pane ${activeTab === 'colors' ? '' : 'hidden'}" data-cust-pane="colors">
      <div class="section-heading"><span>Visual Color Themes</span></div>
      <div class="color-theme-grid">
        ${COLOR_PRESETS.map((p) => {
          const qrFg = p.useGradient ? p.start : p.fg;
          const isMatch = p.useGradient
            ? (config.useGradient && config.gradientStart === p.start && config.gradientEnd === p.end)
            : (!config.useGradient && config.fgColor === p.fg && config.bgColor === p.bg);
          return `
            <button type="button" class="color-theme-card ${isMatch ? 'active' : ''}" data-palette-id="${p.id}">
              <div class="theme-mini-qr" style="background:${p.bg};color:${qrFg};">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="2" y="2" width="7" height="7" rx="1.5"/>
                  <rect x="15" y="2" width="7" height="7" rx="1.5"/>
                  <rect x="2" y="15" width="7" height="7" rx="1.5"/>
                  <rect x="11" y="11" width="4" height="4" rx="1"/>
                  <rect x="17" y="15" width="5" height="7" rx="1"/>
                  <rect x="11" y="17" width="4" height="5" rx="1"/>
                </svg>
              </div>
              <span class="theme-card-name">${escapeHtml(p.name)}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="toggle-row">
        <div class="toggle-info">
          <span class="toggle-title">Use Gradient Fill</span>
          <span class="toggle-desc">Blend two colors across QR modules</span>
        </div>
        <label class="switch">
          <input type="checkbox" id="cust-use-gradient" ${config.useGradient ? 'checked' : ''} />
          <span class="switch-slider"></span>
        </label>
      </div>

      <div class="form-row-2 ${config.useGradient ? 'hidden' : ''}" id="solid-color-row">
        <div class="form-group">
          <label class="form-label" for="cust-fg-hex">Foreground</label>
          <div class="color-field">
            <input type="color" id="cust-fg-picker" class="color-swatch" value="${escapeHtml(config.fgColor)}" aria-label="Foreground color picker" />
            <input type="text" id="cust-fg-hex" class="color-hex" value="${escapeHtml(config.fgColor)}" maxlength="7" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="cust-bg-hex">Background</label>
          <div class="color-field">
            <input type="color" id="cust-bg-picker" class="color-swatch" value="${escapeHtml(config.bgColor)}" aria-label="Background color picker" ${config.bgTransparent ? 'disabled' : ''} />
            <input type="text" id="cust-bg-hex" class="color-hex" value="${escapeHtml(config.bgColor)}" maxlength="7" ${config.bgTransparent ? 'disabled' : ''} />
          </div>
        </div>
      </div>

      <div class="${config.useGradient ? '' : 'hidden'}" id="gradient-controls">
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="cust-grad-start-hex">Start Color</label>
            <div class="color-field">
              <input type="color" id="cust-grad-start-picker" class="color-swatch" value="${escapeHtml(config.gradientStart)}" aria-label="Gradient start color" />
              <input type="text" id="cust-grad-start-hex" class="color-hex" value="${escapeHtml(config.gradientStart)}" maxlength="7" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="cust-grad-end-hex">End Color</label>
            <div class="color-field">
              <input type="color" id="cust-grad-end-picker" class="color-swatch" value="${escapeHtml(config.gradientEnd)}" aria-label="Gradient end color" />
              <input type="text" id="cust-grad-end-hex" class="color-hex" value="${escapeHtml(config.gradientEnd)}" maxlength="7" />
            </div>
          </div>
        </div>

        <div class="form-row-2" style="margin-top: 12px;">
          <div class="form-group">
            <label class="form-label" for="cust-grad-type">Gradient Type</label>
            <select id="cust-grad-type" class="select select-sm">
              <option value="linear" ${config.gradientType === 'linear' ? 'selected' : ''}>Linear</option>
              <option value="radial" ${config.gradientType === 'radial' ? 'selected' : ''}>Radial</option>
            </select>
          </div>
          <div class="form-group">
            <div class="range-header">
              <span>Rotation</span>
              <span class="range-value" id="grad-rot-val">${config.gradientRotation}&deg;</span>
            </div>
            <input type="range" id="cust-grad-rot" class="range-input" min="0" max="360" step="15" value="${config.gradientRotation}" />
          </div>
        </div>

        <div class="form-group" style="margin-top: 12px;">
          <label class="form-label" for="cust-bg-hex-grad">Background Color</label>
          <div class="color-field">
            <input type="color" id="cust-bg-picker-grad" class="color-swatch" value="${escapeHtml(config.bgColor)}" aria-label="Background color" ${config.bgTransparent ? 'disabled' : ''} />
            <input type="text" id="cust-bg-hex-grad" class="color-hex" value="${escapeHtml(config.bgColor)}" maxlength="7" ${config.bgTransparent ? 'disabled' : ''} />
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: PATTERNS -->
    <div class="customizer-pane ${activeTab === 'patterns' ? '' : 'hidden'}" data-cust-pane="patterns">
      <div class="section-heading"><span>Module Pattern Style</span></div>
      <div class="style-option-grid" role="radiogroup" aria-label="QR module pattern">
        ${DOT_PATTERNS.map((p) => `
          <button type="button" class="style-chip ${config.dotsType === p.id ? 'active' : ''}" data-dot-pattern="${p.id}">
            ${p.svg}
            <span>${p.label}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <!-- TAB 3: EYES -->
    <div class="customizer-pane ${activeTab === 'eyes' ? '' : 'hidden'}" data-cust-pane="eyes">
      <div class="section-heading"><span>Outer Eye Frame</span></div>
      <div class="style-option-grid">
        ${EYE_SQUARE_STYLES.map((e) => `
          <button type="button" class="style-chip ${config.cornersSquareType === e.id ? 'active' : ''}" data-eye-square="${e.id}">
            ${e.svg}
            <span>${e.label}</span>
          </button>
        `).join('')}
      </div>

      <div class="section-heading" style="margin-top: 8px;"><span>Inner Eye Pupil</span></div>
      <div class="form-row-2">
        ${EYE_DOT_STYLES.map((e) => `
          <button type="button" class="style-chip ${config.cornersDotType === e.id ? 'active' : ''}" data-eye-dot="${e.id}">
            ${e.svg}
            <span>${e.label}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <!-- TAB 4: LOGO -->
    <div class="customizer-pane ${activeTab === 'logo' ? '' : 'hidden'}" data-cust-pane="logo">
      <div class="section-heading">
        <span>Center Brand Logo</span>
        ${config.logoDataUrl ? '<span class="badge badge-cyan">ECC Auto: H</span>' : ''}
      </div>

      <div class="logo-upload-box">
        <div class="logo-preview-thumb" id="logo-preview-thumb">
          ${config.logoDataUrl
            ? `<img src="${config.logoDataUrl}" alt="Uploaded logo preview" />`
            : '<i data-lucide="image-plus" style="width:20px;height:20px;color:var(--text-muted);"></i>'}
        </div>
        <div class="logo-upload-info">
          <div class="logo-upload-title" id="logo-file-name">${escapeHtml(config.logoName || 'No logo uploaded')}</div>
          <div class="logo-upload-sub">PNG, JPG, or SVG (max 2 MB)</div>
        </div>
        <div class="logo-upload-actions">
          <input type="file" id="cust-logo-input" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" class="sr-only" />
          <button type="button" class="btn btn-secondary btn-xs" id="upload-logo-btn">Upload</button>
          ${config.logoDataUrl
            ? '<button type="button" class="btn btn-ghost btn-xs" id="remove-logo-btn" title="Remove logo"><i data-lucide="trash-2"></i></button>'
            : ''}
        </div>
      </div>

      <div class="${config.logoDataUrl ? '' : 'hidden'}" id="logo-sliders">
        <div class="form-row-2">
          <div class="form-group">
            <div class="range-header">
              <span>Logo Size</span>
              <span class="range-value" id="logo-size-val">${Math.round(config.logoSize * 100)}%</span>
            </div>
            <input type="range" id="cust-logo-size" class="range-input" min="0.15" max="0.45" step="0.02" value="${config.logoSize}" />
          </div>
          <div class="form-group">
            <div class="range-header">
              <span>Logo Margin</span>
              <span class="range-value" id="logo-margin-val">${config.logoMargin}px</span>
            </div>
            <input type="range" id="cust-logo-margin" class="range-input" min="0" max="20" step="1" value="${config.logoMargin}" />
          </div>
        </div>
      </div>

      <p class="field-hint" style="margin:0;">
        Adding a center logo automatically raises Error Correction to <strong>Level H (30%)</strong> so the QR stays reliably scannable.
      </p>
    </div>

    <!-- TAB 5: SETTINGS -->
    <div class="customizer-pane ${activeTab === 'settings' ? '' : 'hidden'}" data-cust-pane="settings">
      <div class="section-heading"><span>Dimensions, Margin &amp; Transparency</span></div>

      <div class="form-row-2">
        <div class="form-group">
          <div class="range-header">
            <span>QR Size</span>
            <span class="range-value" id="qr-size-val">${config.size}px</span>
          </div>
          <input type="range" id="cust-qr-size" class="range-input" min="200" max="600" step="20" value="${config.size}" />
        </div>
        <div class="form-group">
          <div class="range-header">
            <span>Quiet Zone</span>
            <span class="range-value" id="qr-margin-val">${config.margin}px</span>
          </div>
          <input type="range" id="cust-qr-margin" class="range-input" min="4" max="40" step="2" value="${config.margin}" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="cust-ecc">
          <span>Error Correction Level</span>
          ${config.logoDataUrl ? '<span class="field-hint">Locked to H for logo</span>' : ''}
        </label>
        <select id="cust-ecc" class="select select-sm" ${config.logoDataUrl ? 'disabled' : ''}>
          <option value="L" ${config.errorCorrectionLevel === 'L' ? 'selected' : ''}>L — Low (7% recovery)</option>
          <option value="M" ${config.errorCorrectionLevel === 'M' ? 'selected' : ''}>M — Medium (15% recovery)</option>
          <option value="Q" ${config.errorCorrectionLevel === 'Q' ? 'selected' : ''}>Q — Quartile (25% recovery)</option>
          <option value="H" ${(config.logoDataUrl || config.errorCorrectionLevel === 'H') ? 'selected' : ''}>H — High (30% recovery)</option>
        </select>
      </div>

      <div class="toggle-row">
        <div class="toggle-info">
          <span class="toggle-title">Transparent Background</span>
          <span class="toggle-desc">Export with alpha channel</span>
        </div>
        <label class="switch">
          <input type="checkbox" id="cust-bg-transparent" ${config.bgTransparent ? 'checked' : ''} />
          <span class="switch-slider"></span>
        </label>
      </div>
    </div>
  `;

  refreshIcons(container);
  bindCustomizerEvents(container, config, notifyImmediate, notifyDebounced, onChange);
}

function bindColorPair(pickerEl, hexEl, onColor) {
  if (!pickerEl || !hexEl) return;
  pickerEl.addEventListener('input', (e) => {
    hexEl.value = e.target.value.toUpperCase();
    onColor(e.target.value);
  });
  hexEl.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    if (isValidHex(val)) {
      pickerEl.value = val;
      onColor(val);
    }
  });
}

function bindCustomizerEvents(container, config, notifyImmediate, notifyDebounced, onChange) {
  // Tab switching
  container.querySelectorAll('[data-cust-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      activeTab = tabBtn.dataset.custTab;
      container.querySelectorAll('[data-cust-tab]').forEach((b) => {
        const isActive = b.dataset.custTab === activeTab;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
      });
      container.querySelectorAll('[data-cust-pane]').forEach((pane) => {
        pane.classList.toggle('hidden', pane.dataset.custPane !== activeTab);
      });
    });
  });

  // Curated color presets
  container.querySelectorAll('[data-palette-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = COLOR_PRESETS.find((x) => x.id === btn.dataset.paletteId);
      if (!p) return;
      config.useGradient = p.useGradient;
      config.bgColor = p.bg;
      config.bgTransparent = false;
      if (p.useGradient) {
        config.gradientStart = p.start;
        config.gradientEnd = p.end;
      } else {
        config.fgColor = p.fg;
      }
      renderCustomizer(container, config, onChange);
      notifyImmediate();
    });
  });

  // Gradient toggle
  container.querySelector('#cust-use-gradient')?.addEventListener('change', (e) => {
    config.useGradient = e.target.checked;
    renderCustomizer(container, config, onChange);
    notifyImmediate();
  });

  // Solid colors
  bindColorPair(
    container.querySelector('#cust-fg-picker'),
    container.querySelector('#cust-fg-hex'),
    (val) => { config.fgColor = val; notifyDebounced(); }
  );
  bindColorPair(
    container.querySelector('#cust-bg-picker'),
    container.querySelector('#cust-bg-hex'),
    (val) => { config.bgColor = val; notifyDebounced(); }
  );

  // Gradient colors & controls
  bindColorPair(
    container.querySelector('#cust-grad-start-picker'),
    container.querySelector('#cust-grad-start-hex'),
    (val) => { config.gradientStart = val; notifyDebounced(); }
  );
  bindColorPair(
    container.querySelector('#cust-grad-end-picker'),
    container.querySelector('#cust-grad-end-hex'),
    (val) => { config.gradientEnd = val; notifyDebounced(); }
  );
  bindColorPair(
    container.querySelector('#cust-bg-picker-grad'),
    container.querySelector('#cust-bg-hex-grad'),
    (val) => { config.bgColor = val; notifyDebounced(); }
  );

  container.querySelector('#cust-grad-type')?.addEventListener('change', (e) => {
    config.gradientType = e.target.value;
    notifyImmediate();
  });

  container.querySelector('#cust-grad-rot')?.addEventListener('input', (e) => {
    config.gradientRotation = Number(e.target.value);
    const label = container.querySelector('#grad-rot-val');
    if (label) label.textContent = `${config.gradientRotation}°`;
    notifyDebounced();
  });

  // Transparent BG
  container.querySelector('#cust-bg-transparent')?.addEventListener('change', (e) => {
    config.bgTransparent = e.target.checked;
    renderCustomizer(container, config, onChange);
    notifyImmediate();
  });

  // Dot patterns
  container.querySelectorAll('[data-dot-pattern]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.dotsType = btn.dataset.dotPattern;
      container.querySelectorAll('[data-dot-pattern]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      notifyImmediate();
    });
  });

  // Eye square
  container.querySelectorAll('[data-eye-square]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.cornersSquareType = btn.dataset.eyeSquare;
      container.querySelectorAll('[data-eye-square]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      notifyImmediate();
    });
  });

  // Eye dot
  container.querySelectorAll('[data-eye-dot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.cornersDotType = btn.dataset.eyeDot;
      container.querySelectorAll('[data-eye-dot]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      notifyImmediate();
    });
  });

  // Logo upload
  const fileInput = container.querySelector('#cust-logo-input');
  container.querySelector('#upload-logo-btn')?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      showToast('Unsupported file format. Please upload PNG, JPG, or SVG.', 'error');
      fileInput.value = '';
      return;
    }

    if (file.size > MAX_LOGO_FILE_BYTES) {
      showToast('Logo file is too large (max 2 MB).', 'error');
      fileInput.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const rawUrl = String(reader.result || '');
      const { dataUrl, optimized } = await optimizeLogoDataUrl(rawUrl, file.type);
      config.logoDataUrl = dataUrl;
      config.logoName = file.name;
      config.errorCorrectionLevel = 'H';
      renderCustomizer(container, config, onChange);
      notifyImmediate();
      showToast(
        optimized
          ? 'Logo optimized for storage & Error Correction set to High (H).'
          : 'Logo added & Error Correction set to High (H).',
        'success'
      );
    };
    reader.onerror = () => {
      showToast('Failed to read the selected image file.', 'error');
    };
    reader.readAsDataURL(file);
  });

  container.querySelector('#remove-logo-btn')?.addEventListener('click', () => {
    config.logoDataUrl = '';
    config.logoName = '';
    renderCustomizer(container, config, onChange);
    notifyImmediate();
    showToast('Logo removed.', 'info');
  });

  container.querySelector('#cust-logo-size')?.addEventListener('input', (e) => {
    config.logoSize = Number(e.target.value);
    const label = container.querySelector('#logo-size-val');
    if (label) label.textContent = `${Math.round(config.logoSize * 100)}%`;
    notifyDebounced();
  });

  container.querySelector('#cust-logo-margin')?.addEventListener('input', (e) => {
    config.logoMargin = Number(e.target.value);
    const label = container.querySelector('#logo-margin-val');
    if (label) label.textContent = `${config.logoMargin}px`;
    notifyDebounced();
  });

  // QR Size & Margin & ECC
  container.querySelector('#cust-qr-size')?.addEventListener('input', (e) => {
    config.size = Number(e.target.value);
    const label = container.querySelector('#qr-size-val');
    if (label) label.textContent = `${config.size}px`;
    notifyDebounced();
  });

  container.querySelector('#cust-qr-margin')?.addEventListener('input', (e) => {
    config.margin = Number(e.target.value);
    const label = container.querySelector('#qr-margin-val');
    if (label) label.textContent = `${config.margin}px`;
    notifyDebounced();
  });

  container.querySelector('#cust-ecc')?.addEventListener('change', (e) => {
    config.errorCorrectionLevel = e.target.value;
    notifyImmediate();
  });
}
