/**
 * QR Templates Gallery & Presets
 * Categories: Business, Restaurant, Personal, Wi-Fi, Social Media, Events
 */

import { renderQrToElement } from './qr-generator.js';
import { validateAndBuildPayload } from './qr-types.js';
import { escapeHtml, refreshIcons } from './utils.js';

export const TEMPLATE_CATEGORIES = [
  'All',
  'Business',
  'Restaurant',
  'Personal',
  'Wi-Fi',
  'Social Media',
  'Events',
];

export const QR_TEMPLATES = [
  {
    id: 'tpl-business-vcard',
    name: 'Executive Contact Card',
    category: 'Business',
    description: 'Clean corporate vCard with rounded modules and deep slate contrast.',
    type: 'vcard',
    fields: {
      fullName: 'Jordan Vance',
      firstName: 'Jordan',
      lastName: 'Vance',
      organization: 'Northstar Labs',
      jobTitle: 'Head of Design',
      phone: '+1 415 555 0198',
      email: 'jordan@northstar.io',
      website: 'https://northstar.io',
      address: '240 Market St, San Francisco, CA',
    },
    config: {
      fgColor: '#0F172A',
      bgColor: '#FFFFFF',
      useGradient: false,
      dotsType: 'rounded',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-business-deck',
    name: 'Company Pitch Deck',
    category: 'Business',
    description: 'High-contrast Electric Purple gradient for investor & sales materials.',
    type: 'url',
    fields: { url: 'https://company.example.com/deck' },
    config: {
      fgColor: '#6D28D9',
      bgColor: '#FFFFFF',
      useGradient: true,
      gradientStart: '#6D28D9',
      gradientEnd: '#2563EB',
      gradientType: 'linear',
      gradientRotation: 45,
      dotsType: 'classy-rounded',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 12,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-restaurant-menu',
    name: 'Tabletop Digital Menu',
    category: 'Restaurant',
    description: 'Warm amber-to-crimson gradient styled for table tents & coasters.',
    type: 'url',
    fields: { url: 'https://bistro.example.com/menu' },
    config: {
      fgColor: '#9A3412',
      bgColor: '#FFFBEB',
      useGradient: true,
      gradientStart: '#B45309',
      gradientEnd: '#DC2626',
      gradientType: 'linear',
      gradientRotation: 135,
      dotsType: 'dots',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-restaurant-feedback',
    name: 'Guest Review & Tip',
    category: 'Restaurant',
    description: 'Classic crisp square pattern for receipts and counter displays.',
    type: 'url',
    fields: { url: 'https://bistro.example.com/review' },
    config: {
      fgColor: '#18181B',
      bgColor: '#FFFFFF',
      useGradient: false,
      dotsType: 'square',
      cornersSquareType: 'square',
      cornersDotType: 'square',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-personal-portfolio',
    name: 'Minimalist Portfolio',
    category: 'Personal',
    description: 'Modern cyan-indigo gradient for resumes and personal websites.',
    type: 'url',
    fields: { url: 'https://alexmercer.dev' },
    config: {
      fgColor: '#0E7490',
      bgColor: '#FFFFFF',
      useGradient: true,
      gradientStart: '#0891B2',
      gradientEnd: '#6366F1',
      gradientType: 'linear',
      gradientRotation: 45,
      dotsType: 'extra-rounded',
      cornersSquareType: 'dot',
      cornersDotType: 'dot',
      margin: 12,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-wifi-guest',
    name: 'Guest Wi-Fi Access',
    category: 'Wi-Fi',
    description: 'Instant wireless onboarding card for offices, cafes, and Airbnb.',
    type: 'wifi',
    fields: {
      ssid: 'Guest_Network_5G',
      password: 'WelcomeGuest2026',
      security: 'WPA',
      hidden: false,
    },
    config: {
      fgColor: '#0F172A',
      bgColor: '#F8FAFC',
      useGradient: true,
      gradientStart: '#0284C7',
      gradientEnd: '#0D9488',
      gradientType: 'linear',
      gradientRotation: 0,
      dotsType: 'rounded',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-social-creator',
    name: 'Creator Link Hub',
    category: 'Social Media',
    description: 'Vibrant magenta-violet radial gradient for social bios and merch.',
    type: 'url',
    fields: { url: 'https://links.example.com/creator' },
    config: {
      fgColor: '#7E22CE',
      bgColor: '#FFFFFF',
      useGradient: true,
      gradientStart: '#8B5CF6',
      gradientEnd: '#EC4899',
      gradientType: 'radial',
      gradientRotation: 0,
      dotsType: 'dots',
      cornersSquareType: 'extra-rounded',
      cornersDotType: 'dot',
      margin: 12,
      errorCorrectionLevel: 'M',
    },
  },
  {
    id: 'tpl-event-pass',
    name: 'Conference Check-In',
    category: 'Events',
    description: 'High-precision classy pattern built for badges, tickets, and signage.',
    type: 'url',
    fields: { url: 'https://summit.example.com/checkin' },
    config: {
      fgColor: '#1E1B4B',
      bgColor: '#FFFFFF',
      useGradient: false,
      dotsType: 'classy',
      cornersSquareType: 'square',
      cornersDotType: 'dot',
      margin: 14,
      errorCorrectionLevel: 'H',
    },
  },
];

let activeCategory = 'All';

export function renderTemplatesView(container, onUseTemplate) {
  if (!container) return;

  const filtered = activeCategory === 'All'
    ? QR_TEMPLATES
    : QR_TEMPLATES.filter((t) => t.category === activeCategory);

  container.innerHTML = `
    <div class="view-toolbar">
      <div class="filter-pills" role="tablist" aria-label="Template categories">
        ${TEMPLATE_CATEGORIES.map((cat) => `
          <button type="button" class="filter-pill ${activeCategory === cat ? 'active' : ''}" data-tpl-cat="${escapeHtml(cat)}">
            ${escapeHtml(cat)}
          </button>
        `).join('')}
      </div>
      <span class="badge badge-neutral">${filtered.length} templates</span>
    </div>

    <div class="templates-grid" id="templates-grid">
      ${filtered.map((tpl) => `
        <article class="template-card">
          <div class="template-thumb" id="tpl-thumb-${tpl.id}"></div>
          <div class="template-card-body">
            <div class="design-card-top">
              <h3 class="template-card-title">${escapeHtml(tpl.name)}</h3>
              <span class="badge badge-purple">${escapeHtml(tpl.category)}</span>
            </div>
            <p class="template-card-desc">${escapeHtml(tpl.description)}</p>
            <div class="design-card-actions">
              <button type="button" class="btn btn-secondary btn-sm template-use-btn" data-use-template="${tpl.id}">
                <i data-lucide="wand-2"></i>
                <span>Use Template</span>
              </button>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
  `;

  refreshIcons(container);

  // Render real QR previews for each template
  filtered.forEach((tpl) => {
    const thumb = container.querySelector(`#tpl-thumb-${tpl.id}`);
    const { payload } = validateAndBuildPayload(tpl.type, tpl.fields);
    renderQrToElement(thumb, payload, tpl.config, 140);
  });

  // Category filter clicks
  container.querySelectorAll('[data-tpl-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.tplCat;
      renderTemplatesView(container, onUseTemplate);
    });
  });

  // Use Template clicks
  container.querySelectorAll('[data-use-template]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tpl = QR_TEMPLATES.find((t) => t.id === btn.dataset.useTemplate);
      if (tpl && typeof onUseTemplate === 'function') {
        onUseTemplate(tpl);
      }
    });
  });
}
