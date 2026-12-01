/**
 * QR Type definitions, form schemas, validation, and payload builders
 */

import { buildVCardPayload } from './vcard.js';
import { buildWifiPayload } from './wifi.js';

export const QR_TYPES = [
  {
    id: 'url',
    label: 'URL',
    icon: 'link',
    description: 'Website or landing page link',
    defaults: { url: 'https://qrstudiopro.app' },
  },
  {
    id: 'text',
    label: 'Text',
    icon: 'align-left',
    description: 'Plain or multi-line text',
    defaults: { text: 'Welcome to QR Code Studio Pro!' },
  },
  {
    id: 'email',
    label: 'Email',
    icon: 'mail',
    description: 'Pre-filled email message',
    defaults: { email: 'hello@example.com', subject: '', body: '' },
  },
  {
    id: 'phone',
    label: 'Phone',
    icon: 'phone',
    description: 'Direct dial telephone number',
    defaults: { phone: '+1 555 019 2834' },
  },
  {
    id: 'sms',
    label: 'SMS',
    icon: 'message-square',
    description: 'Text message with recipient',
    defaults: { phone: '+1 555 019 2834', message: '' },
  },
  {
    id: 'vcard',
    label: 'vCard',
    icon: 'contact',
    description: 'Digital business contact card',
    defaults: {
      fullName: 'Alex Mercer',
      firstName: 'Alex',
      lastName: 'Mercer',
      organization: 'Studio Pro Inc.',
      jobTitle: 'Product Designer',
      phone: '+1 555 014 8890',
      email: 'alex@studiopro.io',
      website: 'https://studiopro.io',
      address: '500 Howard St, San Francisco, CA',
    },
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    icon: 'wifi',
    description: 'Instant wireless network join',
    defaults: {
      ssid: 'Studio_Guest_5G',
      password: 'Connect2026!',
      security: 'WPA',
      hidden: false,
    },
  },
];

export function getQrTypeMeta(typeId) {
  return QR_TYPES.find((t) => t.id === typeId) || QR_TYPES[0];
}

export function normalizeUrl(rawUrl = '') {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Validate fields for a given QR type and return { valid, errors, payload }
 */
export function validateAndBuildPayload(typeId, fields = {}) {
  const errors = {};
  let payload = '';

  switch (typeId) {
    case 'url': {
      const raw = (fields.url || '').trim();
      if (!raw) {
        errors.url = 'Please enter a website URL.';
      } else {
        const normalized = normalizeUrl(raw);
        try {
          const parsed = new URL(normalized);
          if (!parsed.hostname || !parsed.hostname.includes('.')) {
            errors.url = 'Enter a valid domain (e.g. https://example.com).';
          } else {
            payload = parsed.toString();
          }
        } catch {
          errors.url = 'Enter a valid URL (e.g. https://example.com).';
        }
      }
      break;
    }

    case 'text': {
      const text = (fields.text || '').trim();
      if (!text) {
        errors.text = 'Please enter text content.';
      } else if (text.length > 2000) {
        errors.text = 'Text is too long (maximum 2,000 characters for reliable scanning).';
      } else {
        payload = fields.text;
      }
      break;
    }

    case 'email': {
      const email = (fields.email || '').trim();
      if (!email) {
        errors.email = 'Please enter an email address.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = 'Enter a valid email address.';
      } else {
        const params = new URLSearchParams();
        if (fields.subject?.trim()) params.set('subject', fields.subject.trim());
        if (fields.body?.trim()) params.set('body', fields.body.trim());
        const qs = params.toString();
        payload = qs ? `mailto:${email}?${qs}` : `mailto:${email}`;
      }
      break;
    }

    case 'phone': {
      const phone = (fields.phone || '').trim();
      if (!phone) {
        errors.phone = 'Please enter a phone number.';
      } else if (!/^[+]?[\d\s().-]{5,24}$/.test(phone)) {
        errors.phone = 'Enter a valid phone number (digits, +, spaces, or dashes).';
      } else {
        payload = `tel:${phone.replace(/\s+/g, '')}`;
      }
      break;
    }

    case 'sms': {
      const phone = (fields.phone || '').trim();
      if (!phone) {
        errors.phone = 'Please enter a recipient phone number.';
      } else if (!/^[+]?[\d\s().-]{5,24}$/.test(phone)) {
        errors.phone = 'Enter a valid phone number.';
      } else {
        const msg = (fields.message || '').trim();
        payload = msg
          ? `SMSTO:${phone.replace(/\s+/g, '')}:${msg}`
          : `SMSTO:${phone.replace(/\s+/g, '')}:`;
      }
      break;
    }

    case 'vcard': {
      const hasName =
        (fields.fullName || '').trim() ||
        (fields.firstName || '').trim() ||
        (fields.lastName || '').trim();
      if (!hasName) {
        errors.fullName = 'Enter a full name, first name, or last name.';
      }
      if (fields.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) {
        errors.email = 'Enter a valid email address.';
      }
      if (fields.website?.trim()) {
        try {
          new URL(normalizeUrl(fields.website));
        } catch {
          errors.website = 'Enter a valid website URL.';
        }
      }
      if (Object.keys(errors).length === 0) {
        payload = buildVCardPayload(fields);
      }
      break;
    }

    case 'wifi': {
      const ssid = (fields.ssid || '').trim();
      const security = fields.security || 'WPA';
      const password = fields.password || '';
      if (!ssid) {
        errors.ssid = 'Please enter the Wi-Fi network name (SSID).';
      }
      if (security !== 'nopass' && !password.trim()) {
        errors.password = 'Password is required for WPA/WEP networks.';
      }
      if (security === 'WEP' && password && ![5, 10, 13, 26].includes(password.length)) {
        // Soft check: allow but warn only if empty; WEP keys vary in practice
      }
      if (Object.keys(errors).length === 0) {
        payload = buildWifiPayload(fields);
      }
      break;
    }

    default:
      errors.general = 'Unsupported QR type.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    payload,
  };
}
