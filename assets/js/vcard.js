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
  let firstName = (fields.firstName || '').trim();
  let lastName = (fields.lastName || '').trim();
  const explicitFull = (fields.fullName || '').trim();
  const combined = [firstName, lastName].filter(Boolean).join(' ').trim();

  // If user edited Full Name without updating First/Last, derive N: from Full Name
  if (explicitFull && explicitFull !== combined && (!combined || fields._fullNamePrimary)) {
    const parts = explicitFull.split(/\s+/);
    firstName = parts[0] || '';
    lastName = parts.slice(1).join(' ');
  }

  const fullName = explicitFull || combined;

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
