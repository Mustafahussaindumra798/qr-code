/**
 * Wi-Fi QR payload builder
 * Spec: WIFI:T:<WPA|WEP|nopass>;S:<SSID>;P:<PASSWORD>;H:<true|false>;;
 */

export function escapeWifiField(value = '') {
  return String(value).replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiPayload(fields = {}) {
  const ssid = escapeWifiField((fields.ssid || '').trim());
  const security = fields.security || 'WPA';
  const password = security === 'nopass' ? '' : escapeWifiField(fields.password || '');
  const hidden = fields.hidden ? 'true' : 'false';

  const parts = [
    `T:${security}`,
    `S:${ssid}`,
  ];

  if (security !== 'nopass') {
    parts.push(`P:${password}`);
  }

  parts.push(`H:${hidden}`);
  return `WIFI:${parts.join(';')};;`;
}
