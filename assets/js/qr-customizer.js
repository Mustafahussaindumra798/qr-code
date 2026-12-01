/**
 * QR Customization Studio UI & State Controller
 */

import { debounce, escapeHtml, isValidHex, refreshIcons, showToast } from './utils.js';

const DOT_PATTERNS = [
  { id: 'square', label: 'Square' },
  { id: 'dots', label: 'Dots' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'extra-rounded', label: 'Extra Round' },
  { id: 'classy', label: 'Classy' },
  { id: 'classy-rounded', label: 'Classy Round' },
];

const EYE_SQUARE_STYLES = [
  { id: 'square', label: 'Square' },
  { id: 'dot', label: 'Dot' },
  { id: 'extra-rounded', label: 'Extra Round' },
];

const EYE_DOT_STYLES = [
  { id: 'square', label: 'Square' },
  { id: 'dot', label: 'Dot' },
];

const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml'];
const MAX_LOGO_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export function renderCustomizer(container, config, onChange) {
  if (!container) return;

  const notifyDebounced = debounce(() => onChange(config), 90);
  const notifyImmediate = () => onChange(config);

  container.innerHTML = `
    <!-- Colors Section -->
    <div class="customizer-section">
      <div class="section-heading">
        <span>Colors &amp; Gradient</span>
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

        <div class="form-row-2" style="margin-top: 10px;">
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

        <div class="form-group" style="margin-top: 10px;">
          <label class="form-label" for="cust-bg-hex-grad">Background Color</label>
          <div class="color-field">
            <input type="color" id="cust-bg-picker-grad" class="color-swatch" value="${escapeHtml(config.bgColor)}" aria-label="Background color" ${config.bgTransparent ? 'disabled' : ''} />
            <input type="text" id="cust-bg-hex-grad" class="color-hex" value="${escapeHtml(config.bgColor)}" maxlength="7" ${config.bgTransparent ? 'disabled' : ''} />
          </div>
        </div>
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

    <!-- QR Patterns -->
    <div class="customizer-section">
      <div class="section-heading">
        <span>QR Module Pattern</span>
      </div>
      <div class="style-option-grid" role="radiogroup" aria-label="QR module pattern">
        ${DOT_PATTERNS.map((p) => `
          <button type="button" class="style-chip ${config.dotsType === p.id ? 'active' : ''}" data-dot-pattern="${p.id}">
            ${p.label}
          </button>
        `).join('')}
      </div>
    </div>

    <!-- Corner Eye Styles -->
    <div class="customizer-section">
      <div class="section-heading">
        <span>Corner Eye Styles</span>
      </div>
      <div class="form-group">
        <span class="form-label">Outer Eye Frame</span>
        <div class="style-option-grid">
          ${EYE_SQUARE_STYLES.map((e) => `
            <button type="button" class="style-chip ${config.cornersSquareType === e.id ? 'active' : ''}" data-eye-square="${e.id}">
              ${e.label}
            </button>
          `).join('')}
        </div>
      </div>
      <div class="form-group">
        <span class="form-label">Inner Eye Pupil</span>
        <div class="form-row-2">
          ${EYE_DOT_STYLES.map((e) => `
            <button type="button" class="style-chip ${config.cornersDotType === e.id ? 'active' : ''}" data-eye-dot="${e.id}">
              ${e.label}
            </button>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Center Logo -->
    <div class="customizer-section">
      <div class="section-heading">
        <span>Center Logo</span>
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
    </div>

    <!-- QR Technical Settings -->
    <div class="customizer-section">
      <div class="section-heading">
        <span>QR Settings</span>
      </div>

      <div class="form-row-2">
        <div class="form-group">
          <div class="range-header">
            <span>Preview Size</span>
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
  // Gradient toggle
  const gradToggle = container.querySelector('#cust-use-gradient');
  gradToggle?.addEventListener('change', (e) => {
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
    reader.onload = () => {
      config.logoDataUrl = String(reader.result || '');
      config.logoName = file.name;
      config.errorCorrectionLevel = 'H';
      renderCustomizer(container, config, onChange);
      notifyImmediate();
      showToast('Logo added & Error Correction set to High (H).', 'success');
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
