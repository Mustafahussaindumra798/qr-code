/**
 * vCard 3.0 payload builder
 */

function escapeVCardValue(val = '') {
  return String(val)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .trim();
}

export function buildVCardPayload(fields = {}) {
  const firstName = (fields.firstName || '').trim();
  const lastName = (fields.lastName || '').trim();
  const fullName =
    (fields.fullName || '').trim() ||
    [firstName, lastName].filter(Boolean).join(' ').trim();

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVCardValue(lastName)};${escapeVCardValue(firstName)};;;`,
    `FN:${escapeVCardValue(fullName)}`,
  ];

  if (fields.organization?.trim()) {
    lines.push(`ORG:${escapeVCardValue(fields.organization)}`);
  }
  if (fields.jobTitle?.trim()) {
    lines.push(`TITLE:${escapeVCardValue(fields.jobTitle)}`);
  }
  if (fields.phone?.trim()) {
    lines.push(`TEL;TYPE=CELL,VOICE:${fields.phone.trim()}`);
  }
  if (fields.email?.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${fields.email.trim()}`);
  }
  if (fields.website?.trim()) {
    let url = fields.website.trim();
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    lines.push(`URL:${url}`);
  }
  if (fields.address?.trim()) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVCardValue(fields.address)};;;;`);
  }

  lines.push('END:VCARD');
  return lines.join('\n');
}
