/**
 * Shared utility helpers for QR Code Studio Pro
 */

export function debounce(fn, delay = 140) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilename(name = 'qr-code') {
  const cleaned = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'qr-code';
}

export function formatDate(isoString) {
  if (!isoString) return 'Just now';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function generateId(prefix = 'qr') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function isValidHex(hex) {
  return /^#[0-9A-Fa-f]{6}$/.test(String(hex).trim());
}

/**
 * Compute WCAG relative luminance contrast ratio between two hex colors.
 * Used to warn users when QR foreground/background contrast is too low for scanners.
 */
export function getContrastRatio(hex1, hex2) {
  const toRgb = (hex) => {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    ];
  };

  const luminance = (hex) => {
    const [r, g, b] = toRgb(hex).map((c) =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  if (!isValidHex(hex1) || !isValidHex(hex2)) return 21;
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function refreshIcons(root = document) {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons({ root });
  }
}

/**
 * Smoothly animate integer count-up for KPI metric cards
 */
export function animateCountUp(el, target, duration = 480) {
  if (!el) return;
  const end = Number(target) || 0;
  if (end === 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = String(end);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = String(Math.round(end * eased));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * Display a toast notification
 * @param {string} message
 * @param {'info'|'success'|'warning'|'error'} type
 */
export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const iconMap = {
    success: 'check-circle-2',
    error: 'x-circle',
    warning: 'alert-triangle',
    info: 'info',
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'status');
  toast.innerHTML = `
    <i data-lucide="${iconMap[type] || 'info'}"></i>
    <div class="toast-content">${escapeHtml(message)}</div>
  `;

  container.appendChild(toast);
  refreshIcons(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'opacity 160ms ease, transform 160ms ease';
    setTimeout(() => toast.remove(), 170);
  }, 3400);
}

/**
 * Reusable confirmation or input modal
 */
export function openModal({
  title = 'Confirm',
  bodyHtml = '',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmClass = 'btn-primary',
  onConfirm = null,
}) {
  const backdrop = document.getElementById('modal-backdrop');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  const footerEl = document.getElementById('modal-footer');
  const closeBtn = document.getElementById('modal-close-btn');

  if (!backdrop || !titleEl || !bodyEl || !footerEl) return;

  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  footerEl.innerHTML = '';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'btn btn-secondary';
  cancelBtn.textContent = cancelText;

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = `btn ${confirmClass}`;
  confirmBtn.textContent = confirmText;

  footerEl.append(cancelBtn, confirmBtn);
  backdrop.classList.remove('hidden');

  const cleanup = () => {
    backdrop.classList.add('hidden');
    document.removeEventListener('keydown', onKeyDown);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') cleanup();
  };

  cancelBtn.onclick = cleanup;
  closeBtn.onclick = cleanup;
  backdrop.onclick = (e) => {
    if (e.target === backdrop) cleanup();
  };
  document.addEventListener('keydown', onKeyDown);

  confirmBtn.onclick = async () => {
    if (typeof onConfirm === 'function') {
      const shouldClose = await onConfirm(bodyEl);
      if (shouldClose === false) return;
    }
    cleanup();
  };

  const firstInput = bodyEl.querySelector('input, select, textarea');
  if (firstInput) {
    setTimeout(() => firstInput.focus(), 20);
  } else {
    setTimeout(() => confirmBtn.focus(), 20);
  }
}
