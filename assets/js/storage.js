/**
 * LocalStorage persistence layer for QR Code Studio Pro
 * Safely handles storage quotas, preferences, saved designs, and activity feed.
 */

import { generateId } from './utils.js';

const KEYS = {
  DESIGNS: 'qr_studio_pro_designs_v1',
  SETTINGS: 'qr_studio_pro_settings_v1',
  NOTIFICATIONS: 'qr_studio_pro_notifications_v1',
  SIDEBAR: 'qr_studio_pro_sidebar_collapsed',
};

const MAX_LOGO_DATA_URL_LENGTH = 180_000; // ~180 KB safe limit per saved design

export const DEFAULT_SETTINGS = {
  defaultFgColor: '#0F172A',
  defaultBgColor: '#FFFFFF',
  defaultSize: 300,
  defaultExportFormat: 'png',
  theme: 'dark',       // 'dark' | 'light'
  density: 'comfortable', // 'comfortable' | 'compact'
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
      return { ok: false, error: 'Storage quota exceeded. Try removing large logos or old designs.' };
    }
    return { ok: false, error: 'Unable to save to browser LocalStorage.' };
  }
}

/* ---------------- Settings ---------------- */

export function getSettings() {
  const stored = safeRead(KEYS.SETTINGS, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(nextSettings) {
  const merged = { ...DEFAULT_SETTINGS, ...nextSettings };
  const result = safeWrite(KEYS.SETTINGS, merged);
  return { ...result, settings: merged };
}

export function resetSettings() {
  const result = safeWrite(KEYS.SETTINGS, { ...DEFAULT_SETTINGS });
  return { ...result, settings: { ...DEFAULT_SETTINGS } };
}

/* ---------------- Designs ---------------- */

export function getDesigns() {
  const list = safeRead(KEYS.DESIGNS, []);
  return Array.isArray(list) ? list : [];
}

export function saveDesign(designPayload) {
  const designs = getDesigns();
  const now = new Date().toISOString();

  // Clone config and guard against oversized embedded logo data URLs
  const configCopy = JSON.parse(JSON.stringify(designPayload.config));
  let logoTrimmed = false;

  if (configCopy.logoDataUrl && configCopy.logoDataUrl.length > MAX_LOGO_DATA_URL_LENGTH) {
    configCopy.logoDataUrl = '';
    configCopy.logoName = '';
    logoTrimmed = true;
  }

  if (designPayload.id) {
    const idx = designs.findIndex((d) => d.id === designPayload.id);
    if (idx !== -1) {
      designs[idx] = {
        ...designs[idx],
        name: designPayload.name,
        type: designPayload.type,
        fields: designPayload.fields,
        config: configCopy,
        updatedAt: now,
      };
      const res = safeWrite(KEYS.DESIGNS, designs);
      return { ...res, design: designs[idx], logoTrimmed, updated: true };
    }
  }

  const newDesign = {
    id: generateId('qr'),
    name: designPayload.name,
    type: designPayload.type,
    fields: designPayload.fields,
    config: configCopy,
    createdAt: now,
    updatedAt: now,
  };

  designs.unshift(newDesign);
  const res = safeWrite(KEYS.DESIGNS, designs);
  return { ...res, design: newDesign, logoTrimmed, updated: false };
}

export function renameDesign(id, newName) {
  const designs = getDesigns();
  const item = designs.find((d) => d.id === id);
  if (!item) return { ok: false, error: 'Design not found.' };
  item.name = newName.trim();
  item.updatedAt = new Date().toISOString();
  return safeWrite(KEYS.DESIGNS, designs);
}

export function duplicateDesign(id) {
  const designs = getDesigns();
  const source = designs.find((d) => d.id === id);
  if (!source) return { ok: false, error: 'Design not found.' };
  const now = new Date().toISOString();
  const copy = {
    ...JSON.parse(JSON.stringify(source)),
    id: generateId('qr'),
    name: `${source.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
  designs.unshift(copy);
  const res = safeWrite(KEYS.DESIGNS, designs);
  return { ...res, design: copy };
}

export function deleteDesign(id) {
  const designs = getDesigns().filter((d) => d.id !== id);
  return safeWrite(KEYS.DESIGNS, designs);
}

export function clearAllDesigns() {
  try {
    localStorage.removeItem(KEYS.DESIGNS);
    localStorage.removeItem(KEYS.NOTIFICATIONS);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Failed to clear LocalStorage.' };
  }
}

/* ---------------- Notifications ---------------- */

export function getNotifications() {
  const list = safeRead(KEYS.NOTIFICATIONS, []);
  return Array.isArray(list) ? list : [];
}

export function pushNotification(message) {
  const list = getNotifications();
  list.unshift({
    id: generateId('ntf'),
    message,
    time: new Date().toISOString(),
    read: false,
  });
  safeWrite(KEYS.NOTIFICATIONS, list.slice(0, 15));
}

export function markNotificationsRead() {
  const list = getNotifications().map((n) => ({ ...n, read: true }));
  safeWrite(KEYS.NOTIFICATIONS, list);
}

/* ---------------- Sidebar State ---------------- */

export function getSidebarCollapsed() {
  return localStorage.getItem(KEYS.SIDEBAR) === 'true';
}

export function setSidebarCollapsed(collapsed) {
  try {
    localStorage.setItem(KEYS.SIDEBAR, String(Boolean(collapsed)));
  } catch {
    // Ignore storage errors for UI preference
  }
}

/* ---------------- Storage Metrics ---------------- */

export function getStorageUsage() {
  let bytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('qr_studio_pro_')) {
        const v = localStorage.getItem(k) || '';
        bytes += (k.length + v.length) * 2;
      }
    }
  } catch {
    bytes = 0;
  }
  const kb = Math.round(bytes / 1024);
  const percent = Math.min(100, Math.max(2, Math.round((bytes / (5 * 1024 * 1024)) * 100)));
  return { bytes, kb, percent };
}
