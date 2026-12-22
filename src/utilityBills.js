// ─── Utility bills (Utilities tab, owner only) ──────────────────────────────
// User (2026-12-22): the utility-bill inbox forwards to supercutsdataai; read
// each bill and alert when a store's utility cost goes up.
//
// Flow: Gmail label SC-Utilities -> Apps Script -> api/email-report.js
// (type 'utility_bill') -> parseUtilityBill -> loss_prevention table, one row
// per month (lp_util_YYYY-MM = { bills: { [id]: bill } }). lp_util_settings =
// { accounts, fixes, limits } is written only by the browser, the month rows
// only by the server, so the two never overwrite each other.
//
// Free on purpose: plain text matching, NO AI call. The user had lease
// scanning moved off Claude because of the cost (see api/scan-lease-dates.js).
// What can't be read is kept and shown under "Needs a look", never guessed.

import { htmlToText } from './productOrders.js';
import { STORE_CODE_TO_NAME } from './storeDirectory.js';

export const UTIL_SETTINGS_KEY = 'lp_util_settings';
export const utilKeyFor = bill => `lp_util_${bill.date.slice(0, 7)}`;
const KIND_LABELS = { electric: 'Electric', gas: 'Gas', water: 'Water / sewer', internet: 'Internet / phone', trash: 'Trash', other: 'Other' };
export const kindLabel = k => KIND_LABELS[k] || KIND_LABELS.other;

const DAY = 86400000;
const toMs = iso => Date.parse(`${iso}T12:00:00Z`);
const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);
const r2 = n => Math.round(n * 100) / 100;
const num = s => Number(String(s).replace(/[$,\s]/g, ''));

// [test against sender + subject + text, name, kind]. Kind null = decided by
// the usage unit. Anything not listed falls back to the sender's name.
const PROVIDERS = [
  [/\bpeco\b/i, 'PECO', null],
  [/\bppl electric|pplelectric|pplweb/i, 'PPL Electric', 'electric'],
  [/met-?ed\b|metropolitan edison/i, 'Met-Ed', 'electric'],
  [/jcp&?l|jersey central power/i, 'JCP&L', 'electric'],
  [/firstenergy/i, 'FirstEnergy', 'electric'],
  [/pse&?g|public service electric/i, 'PSE&G', null],
  [/atlantic city electric/i, 'Atlantic City Electric', 'electric'],
  [/delmarva/i, 'Delmarva Power', null],
  [/\bugi\b/i, 'UGI', null],
  [/south jersey gas/i, 'South Jersey Gas', 'gas'],
  [/new jersey natural gas|\bnjng\b/i, 'New Jersey Natural Gas', 'gas'],
  [/elizabethtown gas/i, 'Elizabethtown Gas', 'gas'],
  [/philadelphia gas works|\bpgw\b/i, 'PGW', 'gas'],
  [/chesapeake utilities/i, 'Chesapeake Utilities', 'gas'],
  [/american water|amwater/i, 'American Water', 'water'],
  [/\baqua (pennsylvania|new jersey|pa|nj)\b|aquaamerica|aquawater/i, 'Aqua', 'water'],
  [/artesian/i, 'Artesian Water', 'water'],
  [/veolia|suez water/i, 'Veolia', 'water'],
  [/comcast|xfinity/i, 'Comcast', 'internet'],
  [/verizon/i, 'Verizon', 'internet'],
  [/waste management|\bwm\.com/i, 'Waste Management', 'trash'],
  [/republic services/i, 'Republic Services', 'trash'],
];

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const DATE = '(?:\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+\\d{1,2}(?:,?\\s+\\d{4})?)';
function toISO(text, fallbackYear) {
  if (!text) return null;
  let y, m, d;
  let x = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (x) { m = +x[1]; d = +x[2]; y = +x[3]; if (y < 100) y += 2000; }
  else {
    x = text.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/i);
    if (!x) return null;
    m = MONTHS[x[1].toLowerCase()]; d = +x[2]; y = x[3] ? +x[3] : fallbackYear;
  }
  if (!m || m > 12 || !d || d > 31 || !y || y < 2015 || y > 2100) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// The dollar amount after a label. PDF text often puts the value on a later
// line, and a due date can sit between them. A "$" is required unless the
// number directly follows the label.
function amountAfter(text, label) {
  const m = text.match(new RegExp(`(?:${label})(?:[^$]{0,70}?\\$\\s*|[\\s:]{1,6})(-?[\\d,]+\\.\\d{2})(?!\\d)(\\s*CR\\b)?`, 'i'));
  if (!m) return null;
  const n = num(m[1]);
  return Number.isFinite(n) ? (m[2] ? -Math.abs(n) : n) : null;
}

const UNITS = [
  [/([\d,]+(?:\.\d+)?)\s*kwh\b/i, /\bkwh\b/i, 'kWh', 'electric'],
  [/([\d,]+(?:\.\d+)?)\s*(?:ccf|mcf|therms?)\b/i, /\b(ccf|mcf|therms?)\b/i, null, 'gas'],
  [/([\d,]+(?:\.\d+)?)\s*(?:gallons|gal)\b/i, /\bgallons\b/i, 'gallons', 'water'],
];
// Only a number labeled as the bill's usage counts; rate lines ("500 kWh x
// $0.09") and yearly charts have kWh in them too.
function findUsage(text) {
  for (const [, has, unit, kind] of UNITS) {
    const found = text.match(has);
    if (!found) continue;
    const u = unit || found[1].toLowerCase().replace(/s$/, '');
    const un = unit === 'kWh' ? 'kwh' : unit === 'gallons' ? 'gallons' : `${u}s?`;
    const m = text.match(new RegExp(`(?:total\\s+(?:energy\\s+|electric\\s+|gas\\s+|water\\s+)?(?:usage|use|used|consumption|${un})|(?:energy|electric|gas|water)\\s+(?:usage|used)|usage this (?:month|period)|${un}\\s+used|you used)[^\\d$]{0,40}([\\d,]+(?:\\.\\d+)?)\\s*(${un})?`, 'i'));
    return { usage: m ? num(m[1]) : null, unit: u, kind };
  }
  return { usage: null, unit: null, kind: null };
}

function findProvider(from, subject, body) {
  // Sender and subject first: a PECO bill's text can name other companies.
  for (const hay of [`${from} ${subject}`, body.slice(0, 1500)]) {
    const hit = PROVIDERS.find(([re]) => re.test(hay));
    if (hit) return { provider: hit[1], kind: hit[2] };
  }
  const name = String(from || '').replace(/<.*/, '').replace(/"/g, '').trim();
  const domain = (String(from || '').match(/@([\w.-]+)/) || [])[1] || '';
  return { provider: (name && !name.includes('@') ? name : domain.split('.').slice(-2)[0]) || 'Unknown company', kind: null };
}

const NOT_A_BILL = /(payment (received|confirmation|posted|scheduled|processed)|thank you for your payment|we('ve| have)? received your payment|autopay (enrollment|confirmation)|password|verify your email|outage|survey)/i;

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

// One email (body + the text of its PDFs) -> one bill. Returns null for an
// email that plainly isn't a bill (payment receipts and so on).
export function parseUtilityBill({ text, html, pdfText = '', from = '', subject = '', receivedISO, notes = [] }) {
  const received = String(receivedISO || new Date().toISOString()).slice(0, 10);
  const year = Number(received.slice(0, 4));
  const pdf = String(pdfText || '').replace(/[ \t\u00a0]+/g, ' ');
  if (!pdf.trim() && NOT_A_BILL.test(subject)) return null;
  const plain = String(text || '').replace(/[ \t\u00a0]+/g, ' ');
  const mail = `${plain}\n${htmlToText(html).replace(/[ \t\u00a0]+/g, ' ')}`;
  // The PDF is the bill itself, so it wins; the email fills in what's missing.
  const sources = [pdf, mail].filter(s => s.trim());
  const first = fn => { for (const s of sources) { const v = fn(s); if (v != null) return v; } return null; };

  // This period's charges, separately from the amount due: the amount due can
  // include an unpaid balance, which isn't a cost increase.
  const charges = first(s => amountAfter(s, 'total (?:current|new) charges|current (?:month(?:\'s)? )?charges|new charges(?: this (?:month|period))?|total charges (?:for )?this (?:month|period)'));
  const due = first(s => amountAfter(s, '(?:total )?amount (?:now )?due|total due|balance due|(?:please )?pay this amount|total amount (?:due|owed)|new balance|account balance|(?:bill|statement) (?:amount|total|balance)|amount of (?:your )?bill|your bill is'));

  const account = first(s => { const m = s.match(/(?:account|acct\.?|customer)\s*(?:number|num\.?|no\.?|#|id)?\s*(?:is|ending in)?\s*[:#]?\s*([*xX.]*\d[\d*xX\- ]{2,24}\d)/i); return m ? m[1].replace(/[^\d]/g, '') : null; });
  const period = first(s => {
    const m = s.match(new RegExp(`(${DATE})\\s*(?:to|through|thru|-|–|—)\\s*(${DATE})`, 'i'));
    if (!m) return null;
    const end = toISO(m[2], year);
    let start = toISO(m[1], end ? Number(end.slice(0, 4)) : year);
    if (start && end && start > end) start = `${Number(start.slice(0, 4)) - 1}${start.slice(4)}`;
    const len = start && end ? daysBetween(start, end) : 0;
    return len >= 5 && len <= 125 ? { start, end, len } : null; // anything else isn't a billing period
  });
  const statedDays = first(s => { const m = s.match(/(?:billing days|days (?:in|of) (?:billing|service)(?: period)?|number of days)\s*:?\s*(\d{1,3})\b/i) || s.match(/\b(\d{2,3})\s*(?:billing |service )?days\b(?!\s*(?:of|after|from|before|past|late|to|notice))/i); const n = m ? +m[1] : 0; return n >= 5 && n <= 125 ? n : null; });
  const labeled = label => first(s => { const m = s.match(new RegExp(`(?:${label})[\\s:]{0,10}(${DATE})`, 'i')); return m ? toISO(m[1], year) : null; });
  const billDate = labeled('bill(?:ing)? date|statement date|invoice date|date (?:of bill|issued|billed)|issue date');
  const dueDate = labeled('due date|due by|payment due(?: date| by)?|amount due by|please pay by|due on');
  const u = first(s => { const x = findUsage(s); return x.unit ? x : null; }) || { usage: null, unit: null, kind: null };
  const { provider, kind } = findProvider(from, subject, sources.join('\n'));
  const all = `${subject}\n${sources.join('\n')}`;
  // Only a number written next to the salon's name: a bare 5-digit number on a
  // bill is far more likely a ZIP or a meter reading.
  const codeHit = (all.match(/(?:supercuts?|salon|store)\W{0,12}(?:store|salon)?\W{0,4}#?\s*(\d{4,5})\b/i) || [])[1];
  const guesses = Object.entries(STORE_CODE_TO_NAME).filter(([, n]) => new RegExp(`\\b${n.replace(/[^\w ]/g, '.')}\\b`, 'i').test(all)).map(([c]) => c);

  const amount = charges != null ? charges : due;
  const date = billDate && Math.abs(daysBetween(billDate, received)) < 400 ? billDate : received;
  const bill = {
    provider, kind: kind || u.kind || 'other', account,
    code: STORE_CODE_TO_NAME[codeHit] ? codeHit : null, guess: guesses.length === 1 ? guesses[0] : null,
    amount, amountIs: charges != null ? 'charges' : due != null ? 'due' : null, due,
    start: period?.start || null, end: period?.end || null, days: period?.len || statedDays || null,
    usage: u.usage, unit: u.unit, date, dueDate,
    subject: String(subject).slice(0, 200), from: String(from).slice(0, 200), received,
    notes: notes.slice(0, 5),
  };
  bill.id = account && (bill.end || billDate) && amount != null
    ? hash(`${provider}|${account}|${bill.end || billDate}|${amount}`)
    : hash(`${from}|${subject}|${receivedISO}`);
  return bill;
}

// A reminder for a bill already on file ("your bill is due in 5 days") isn't
// a second bill: same company + account + amount within 25 days.
export function findSameBill(bill, bills) {
  if (bill.amount == null || !bill.account) return null;
  return bills.find(b => b.provider === bill.provider && b.account === bill.account
    && (b.amount === bill.amount || (b.due != null && b.due === bill.due))
    && Math.abs(daysBetween(b.date, bill.date)) <= 25) || null;
}

// ─── Comparing ──────────────────────────────────────────────────────────────

export const accountKey = b => `${b.provider}|${b.account || ''}`;

// Applies what the owner set on the tab: which store an account belongs to,
// a corrected amount, or "not a bill".
export function resolveBills(bills, settings) {
  const s = settings || {};
  return Object.values(bills || {}).map(b => {
    const fix = s.fixes?.[b.id] || {};
    return {
      ...b,
      amount: fix.amount != null ? fix.amount : b.amount,
      amountIs: fix.amount != null ? 'charges' : b.amountIs,
      code: fix.code || (b.account && s.accounts?.[accountKey(b)]) || b.code || null,
      hidden: !!fix.hidden,
    };
  }).filter(b => !b.hidden);
}

function change(bill, base) {
  if (!base || !(base.amount > 0) || bill.amount == null) return null;
  // Billing periods run 27-35 days, so compare cost per day when both are known.
  const perDay = !!(bill.days && base.days);
  const was = perDay ? (base.amount / base.days) * bill.days : base.amount;
  const out = { base, was: r2(was), dollars: r2(bill.amount - was), pct: bill.amount / was - 1, perDay, usagePct: null, ratePct: null };
  if (bill.usage > 0 && base.usage > 0 && bill.unit === base.unit) {
    const useWas = perDay ? (base.usage / base.days) * bill.days : base.usage;
    out.usagePct = bill.usage / useWas - 1;
    out.ratePct = (bill.amount / bill.usage) / (base.amount / base.usage) - 1;
  }
  return out;
}

const sameSeries = (a, b) => a.provider === b.provider && (a.account && b.account ? a.account === b.account : a.kind === b.kind && !!a.code && a.code === b.code);
const when = b => b.end || b.date;

export function compareBill(bill, bills) {
  const older = bills.filter(b => b.id !== bill.id && b.amount != null && sameSeries(bill, b) && daysBetween(when(b), when(bill)) >= 15)
    .sort((a, b) => when(b).localeCompare(when(a)));
  const gap = b => daysBetween(when(b), when(bill));
  const prev = older.find(b => gap(b) <= 125) || null;
  const year = older.filter(b => gap(b) >= 345 && gap(b) <= 385).sort((a, b) => Math.abs(gap(a) - 365) - Math.abs(gap(b) - 365))[0] || null;
  return { prev: change(bill, prev), year: change(bill, year) };
}

export const limitsSet = limits => !!limits && (limits.pct > 0 || limits.dollars > 0);
// Every limit that's filled in has to be passed.
export function overLimit(c, limits) {
  if (!c || !limitsSet(limits) || c.dollars <= 0) return false;
  return (!(limits.pct > 0) || c.pct * 100 >= limits.pct) && (!(limits.dollars > 0) || c.dollars >= limits.dollars);
}

export const needsLook = b => (b.amount == null ? 'Couldn\'t read the amount' : !b.code ? 'Which store?' : null);

export function analyzeUtilities(util) {
  const bills = resolveBills(util?.bills, util?.settings);
  const limits = util?.settings?.limits;
  const rows = bills.map(b => {
    const c = compareBill(b, bills);
    return { ...b, ...c, look: needsLook(b), alert: overLimit(c.prev, limits) || overLimit(c.year, limits) };
  }).sort((a, b) => when(b).localeCompare(when(a)));
  return { rows, look: rows.filter(r => r.look), limits };
}

const pctText = p => `${p >= 0 ? '+' : ''}${Math.round(p * 100)}%`;
export function changeText(c) {
  if (!c) return null;
  const why = c.usagePct != null ? `; usage ${pctText(c.usagePct)}, cost per unit ${pctText(c.ratePct)}` : '';
  return `${pctText(c.pct)} (${c.dollars >= 0 ? '+' : '-'}$${Math.abs(c.dollars).toFixed(2)}${c.perDay ? ', adjusted for days billed' : ''}${why})`;
}

// Tilly's block.
export function utilitiesContext(util) {
  if (!Object.keys(util?.bills || {}).length) return '';
  const { rows, look, limits } = analyzeUtilities(util);
  const cutoff = new Date(Date.now() - 100 * DAY).toISOString().slice(0, 10);
  const lines = [`UTILITY BILLS (owner-only "Utilities" tab), read automatically from emailed bills by text matching, so a figure can be misread; say so if one looks odd. Bills from the last 100 days; "vs last bill" and "vs last year" are adjusted for days billed where known. Alert limit: ${limitsSet(limits) ? [limits.pct > 0 ? `${limits.pct}%` : '', limits.dollars > 0 ? `$${limits.dollars}` : ''].filter(Boolean).join(' and ') : 'not set yet'}. ${look.length} bills need a look (no amount or no store).`];
  rows.filter(r => !r.look && r.date >= cutoff).slice(0, 300).forEach(r => lines.push(`  ${STORE_CODE_TO_NAME[r.code] || r.code}, ${r.provider} (${kindLabel(r.kind)}), ${r.date}: $${r.amount.toFixed(2)}${r.amountIs === 'due' ? ' amount due' : ''}${r.usage ? `, ${r.usage} ${r.unit}` : ''}${r.prev ? `; vs last bill ${changeText(r.prev)}` : ''}${r.year ? `; vs last year ${changeText(r.year)}` : ''}${r.alert ? ' [OVER LIMIT]' : ''}`));
  return lines.join('\n');
}
