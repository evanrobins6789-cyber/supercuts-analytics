// Saves one emailed utility bill and emails an alert when it's up by more than
// the owner's limits (Utilities tab). Called from api/email-report.js. The
// parsing and comparing live in src/utilityBills.js.
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { parseUtilityBill, findSameBill, utilKeyFor, UTIL_SETTINGS_KEY, resolveBills, compareBill, overLimit, limitsSet, changeText, kindLabel } from '../src/utilityBills.js';
import { STORE_CODE_TO_NAME } from '../src/storeDirectory.js';
import { BRAND, FONT, escapeHtml } from './leaderboard-email.js';

// Loading a year of old bills shouldn't send a year of alerts.
const ALERT_MAX_AGE_DAYS = 45;

export function buildUtilityAlert(bill, cmp) {
  const store = STORE_CODE_TO_NAME[bill.code] || 'Store not set yet';
  const row = (k, v) => (v ? `<tr><td style="padding:4px 14px 4px 0;font-family:${FONT};font-size:14px;color:${BRAND.inkSoft};white-space:nowrap;vertical-align:top;">${k}</td><td style="padding:4px 0;font-family:${FONT};font-size:14px;color:#222;">${escapeHtml(v)}</td></tr>` : '');
  const was = c => (c ? `${changeText(c)}. That bill was $${c.base.amount.toFixed(2)}, dated ${c.base.date}.` : '');
  const html = `<!doctype html><html><body style="margin:0;padding:20px 10px;background:${BRAND.paper};"><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${BRAND.card};">
    <tr><td style="background:${BRAND.navy};padding:16px 22px;font-family:${FONT};font-size:20px;font-weight:700;color:#fff;">${escapeHtml(store)}: ${escapeHtml(bill.provider)} bill is up</td></tr>
    <tr><td style="padding:16px 22px;"><table role="presentation" cellpadding="0" cellspacing="0">
      ${row('This bill', `$${bill.amount.toFixed(2)}${bill.amountIs === 'due' ? ' (amount due; may include an unpaid balance)' : ''}`)}
      ${row('Type', kindLabel(bill.kind))}
      ${row('Dates', bill.start ? `${bill.start} to ${bill.end}` : bill.date)}
      ${row('Usage', bill.usage ? `${bill.usage.toLocaleString('en-US')} ${bill.unit}` : '')}
      ${row('Vs last bill', was(cmp.prev))}
      ${row('Vs last year', was(cmp.year))}
      ${row('Account', bill.account ? `ending in ${bill.account.slice(-4)}` : '')}
    </table><p style="font-family:${FONT};font-size:12px;color:${BRAND.inkSoft};">Read automatically from the emailed bill. Check the bill itself before acting on it.</p></td></tr></table></body></html>`;
  return { subject: `Utility increase: ${store}, ${bill.provider}`, html };
}

async function sendAlert(email) {
  const to = process.env.UTILITY_ALERT_EMAIL || process.env.DATA_FEEDBACK_EMAIL;
  if (!to || !process.env.GOALS_EMAIL_WEBAPP_URL || !process.env.LEADERBOARD_EMAIL_SECRET) return false;
  try {
    const r = await fetch(process.env.GOALS_EMAIL_WEBAPP_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'follow',
      body: JSON.stringify({ secret: process.env.LEADERBOARD_EMAIL_SECRET, action: 'goals', test: false, emails: {}, direct: [{ to, ...email }] }),
    });
    const json = await r.json();
    return !!(json?.ok && json.directSent?.length);
  } catch { return false; }
}

export async function saveUtilityBill(supabase, { text, html, from, subject, receivedISO, pdfs, skippedFiles }) {
  const notes = (Array.isArray(skippedFiles) ? skippedFiles : []).map(n => `${String(n).slice(0, 80)} was too big to send`);
  let pdfText = '';
  for (const f of (Array.isArray(pdfs) ? pdfs : []).slice(0, 5)) {
    try {
      // Its own copy: Node keeps small buffers in one shared block, and this
      // old pdf.js can misread those ("bad XRef entry").
      const raw = Buffer.from(f.contentBase64, 'base64');
      const own = Buffer.alloc(raw.length);
      raw.copy(own);
      const t = (await pdfParse(own)).text || '';
      if (t.trim().length < 40) notes.push(`${f.name} is a scan with no readable text`);
      pdfText += `\n${t}`;
    } catch { notes.push(`${f.name} couldn't be opened`); }
  }
  const bill = parseUtilityBill({ text, html, pdfText, from, subject, receivedISO, notes });
  if (!bill) return `Skipped: "${subject}" isn't a bill.`;

  const { data, error } = await supabase.from('loss_prevention').select('key, payload').like('key', 'lp_util_%');
  if (error) throw new Error(`Supabase load failed: ${error.message}`);
  const settings = (data || []).find(r => r.key === UTIL_SETTINGS_KEY)?.payload || {};
  const onFile = Object.assign({}, ...(data || []).filter(r => r.key !== UTIL_SETTINGS_KEY).map(r => r.payload?.bills || {}));
  if (onFile[bill.id] || findSameBill(bill, Object.values(onFile))) return `Already on file: ${bill.provider}, ${bill.date}.`;

  const key = utilKeyFor(bill);
  const save = async () => {
    const existing = (data || []).find(r => r.key === key)?.payload?.bills || {};
    const { error: e } = await supabase.from('loss_prevention')
      .upsert({ key, payload: { bills: { ...existing, [bill.id]: bill } }, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (e) throw new Error(`Supabase save failed: ${e.message}`);
  };
  await save();

  // From here on the bill is safe, so nothing below may fail the request (the
  // script would send the same email again).
  let alerted = '';
  const all = resolveBills({ ...onFile, [bill.id]: bill }, settings);
  const mine = all.find(b => b.id === bill.id);
  const age = (Date.now() - Date.parse(bill.date)) / 86400000;
  if (mine?.amount != null && limitsSet(settings.limits) && age <= ALERT_MAX_AGE_DAYS) {
    const cmp = compareBill(mine, all);
    if (overLimit(cmp.prev, settings.limits) || overLimit(cmp.year, settings.limits)) {
      const sent = await sendAlert(buildUtilityAlert(mine, cmp));
      alerted = sent ? ' Alert sent.' : ' Over the limit, but the alert email could not be sent.';
      bill.alertSent = sent;
      try { await save(); } catch { /* the bill itself is already saved */ }
    }
  }
  return `Utility bill saved: ${bill.provider}, ${bill.amount != null ? `$${bill.amount}` : 'amount not read'}.${alerted}`;
}
