// "Contact Us" forms from supercuts.com, emailed by Regis (noreply@regiscorp.com)
// and sent here by the Gmail script as type `contact_us`. No star rating, so
// they are stored apart from reviews and never touch review totals.
// Shared by api/_contact-us.js (saving + who sees what) and the Reviews tab.
import { STORE_CODE_TO_NAME, canonicalizeStoreCode } from './storeDirectory.js';
import { htmlToText } from './productOrders.js';

// Who follows up, so who gets the customer's email and phone. Everyone else
// sees the comment without them.
export const CONTACT_ROLES = new Set(['owner', 'district_leader']);

// In the order the email lists them. Fields can run together ("janeFirst Name:")
// and Gmail's plain text may wrap bold labels in asterisks.
const LABELS = ['Date', 'Ticket Number', 'Stylist', 'First Name', 'Last Name', 'Email Address', 'Phone Number', 'Home Address', 'City', 'State', 'Postal Code', 'Country', 'Comments'];
const labelRe = l => new RegExp(`\\*?${l.replace(/ /g, '\\s+')}\\s*:[ \\t]*\\*?`, 'i');
const SOURCE_RE = /\*?Source\s*:\s*\*?\s*Contact\s+Us\s+Form/gi;
const oneLine = (v, max = 200) => String(v || '').replace(/<(?:tel|mailto|https?):[^>]*>/gi, '').replace(/\s+/g, ' ').trim().slice(0, max);

function parseBody(raw) {
  const text = String(raw || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '');
  const ends = [...text.matchAll(SOURCE_RE)];
  if (!ends.length) return null;
  const end = ends[ends.length - 1].index;
  const found = [];
  let pos = Math.max(0, text.search(/Service\s+Details/i));
  LABELS.forEach(l => {
    const m = text.slice(pos, end).match(labelRe(l));
    if (!m) return;
    found.push({ l, at: pos + m.index, from: pos + m.index + m[0].length });
    pos += m.index + m[0].length;
  });
  if (!found.length || found[found.length - 1].l !== 'Comments') return null;
  const fields = {};
  found.forEach((f, i) => { fields[f.l] = text.slice(f.from, i + 1 < found.length ? found[i + 1].at : end); });
  return { fields, salon: text.match(/feedback\s+for\s+Salon\s*:\s*\*?\s*(\d{3,6})/i)?.[1] || null };
}

// Returns { rec } or { error }. An error is emailed and logged by the Gmail
// script, so it never contains anything from the customer.
export function parseContactUs({ text, html, subject, receivedISO }) {
  const body = parseBody(text) || parseBody(htmlToText(html));
  const salon = String(subject || '').match(/\|\s*(\d{3,6})\s*:/)?.[1] || body?.salon
    || `${text || ''} ${htmlToText(html)}`.match(/feedback\s+for\s+Salon\s*:\s*\*?\s*(\d{3,6})/i)?.[1];
  if (!salon) return { error: 'Could not find the salon number.' };
  const code = canonicalizeStoreCode(salon);
  if (!STORE_CODE_TO_NAME[code]) return { error: `Salon ${salon} is not one of our stores.` };
  if (!body) return { error: 'Could not find the comments.' };
  const f = body.fields;
  const d = oneLine(f.Date).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  const received = receivedISO && !Number.isNaN(Date.parse(receivedISO)) ? new Date(receivedISO).toISOString() : null;
  return {
    rec: {
      code,
      formDate: d ? `${d[3]}-${d[1].padStart(2, '0')}-${d[2].padStart(2, '0')}` : null,
      receivedAt: received,
      ticket: oneLine(f['Ticket Number'], 60), stylist: oneLine(f.Stylist, 100),
      name: oneLine(`${f['First Name'] || ''} ${f['Last Name'] || ''}`, 150),
      email: (oneLine(f['Email Address']).match(/[^\s<>*]+@[^\s<>*]+/) || [''])[0], phone: oneLine(f['Phone Number'], 40),
      comments: f.Comments.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 5000),
    },
  };
}

// The same form sent twice: same salon, form date and comments (ignoring case
// and spacing), and the same email or phone.
const flat = v => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
const digits = v => String(v || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
export function sameContact(a, b) {
  if (a.code !== b.code || a.formDate !== b.formDate || flat(a.comments) !== flat(b.comments)) return false;
  if (flat(a.email) && flat(a.email) === flat(b.email)) return true;
  if (digits(a.phone) && digits(a.phone) === digits(b.phone)) return true;
  return !a.email && !b.email && !digits(a.phone) && !digits(b.phone);
}

export const contactDay = r => r.formDate || String(r.receivedAt || '').slice(0, 10);

// What one person may see: their own stores, and no email or phone (including
// ones typed into the comments) unless they follow up.
export function contactUsFor(list, { role, store_codes: codes }) {
  const allowed = new Set((codes || []).map(String));
  const rows = (list || []).filter(r => role === 'owner' || allowed.has(r.code));
  if (CONTACT_ROLES.has(role)) return rows;
  const mask = s => String(s || '').replace(/[^\s<>]+@[^\s<>]+\.[^\s<>]+/g, '[email hidden]').replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone hidden]');
  return rows.map(({ email, phone, ...r }) => ({ ...r, comments: mask(r.comments) }));
}

// For Tilly: never the customer's name, email or phone.
export function contactUsContext(list) {
  if (!list?.length) return '';
  const safe = contactUsFor(list, { role: 'employee', store_codes: list.map(r => r.code) });
  return `\nCONTACT US FORMS from supercuts.com (no star rating, not counted in reviews): ${list.length} on file. Newest first:\n${safe.slice(0, 20).map(r => `- ${contactDay(r)}, ${STORE_CODE_TO_NAME[r.code]}: "${r.comments.replace(/\s+/g, ' ').slice(0, 400)}"${r.stylist ? ` (stylist as typed by the customer: ${r.stylist})` : ''}`).join('\n')}\n`;
}
