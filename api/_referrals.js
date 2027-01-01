// Homepage "Friends with Scissors" box (src/friendsWithScissors.js), reached
// through api/scoped-data.js { action: 'friend-referral' } (the Hobby plan caps
// a deployment at 12 functions; the underscore keeps Vercel from counting it).
//
// Any logged-in person can refer a friend. Each referral is:
//   1. saved to its own `friend_referral_<id>` row in weekly_report (owner-only
//      to read, see api/_kv.js: it holds a friend's phone and email), then
//   2. emailed to REFERRAL_EMAIL (one or more addresses, comma
//      separated), or DATA_FEEDBACK_EMAIL if that isn't set,
//      through the same Apps Script web app as the data-error emails.

import { createServiceClient, requireSession } from '../src/serverAuth.js';
import { STORE_CODE_TO_NAME } from '../src/storeDirectory.js';
import { BRAND, FONT, escapeHtml } from './leaderboard-email.js';

const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
// (555) 123-4567, or null if it isn't a 10-digit US number.
export function cleanPhone(v) {
  const d = String(v || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : null;
}

export function buildReferral({ employee, body, id, now = new Date() }) {
  const storeCode = String(body.storeCode || '');
  const rec = {
    id, submittedAt: now.toISOString(),
    name: str(body.name, 100), storeCode, storeName: STORE_CODE_TO_NAME[storeCode] || '', phone: cleanPhone(body.phone),
    friendName: str(body.friendName, 100), friendPhone: cleanPhone(body.friendPhone), friendEmail: str(body.friendEmail, 200),
    sentBy: employee.name || '', sentById: employee.id,
  };
  if (!rec.name) return { error: 'Enter your name.' };
  if (!rec.storeName) return { error: 'Pick your store.' };
  if (!rec.phone) return { error: 'Enter your 10-digit phone number.' };
  if (!rec.friendName) return { error: 'Enter your friend’s name.' };
  if (!rec.friendPhone) return { error: 'Enter your friend’s 10-digit phone number.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rec.friendEmail)) return { error: 'Check your friend’s email address.' };
  return { rec };
}

export function buildReferralEmail(rec) {
  const row = (k, v) => `<tr><td style="padding:4px 16px 4px 0;font-family:${FONT};font-size:14px;color:${BRAND.inkSoft};white-space:nowrap;vertical-align:top;">${k}</td><td style="padding:4px 0;font-family:${FONT};font-size:14px;color:#222;">${escapeHtml(v)}</td></tr>`;
  const head = t => `<tr><td colspan="2" style="padding:14px 0 4px;font-family:${FONT};font-size:16px;font-weight:700;color:${BRAND.navy};">${t}</td></tr>`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:${BRAND.paper};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.paper};"><tr><td align="center" style="padding:20px 10px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${BRAND.card};border-radius:12px;overflow:hidden;">
      <tr><td style="background:${BRAND.navy};padding:16px 22px;font-family:${FONT};font-size:20px;font-weight:700;color:#fff;">Friends with Scissors: new referral</td></tr>
      <tr><td style="padding:4px 22px 20px;"><table role="presentation" cellpadding="0" cellspacing="0">
        ${head('The friend')}${row('Name', rec.friendName)}${row('Phone', rec.friendPhone)}${row('Email', rec.friendEmail)}
        ${head('Referred by')}${row('Name', rec.name)}${row('Store', rec.storeName)}${row('Phone', rec.phone)}
        ${rec.sentBy && rec.sentBy !== rec.name ? row('Sent from login', rec.sentBy) : ''}
        ${row('Sent', new Date(rec.submittedAt).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }))}
      </table></td></tr>
    </table>
  </td></tr></table></body></html>`;
  return { subject: `Friends with Scissors: ${rec.name} (${rec.storeName}) referred ${rec.friendName}`, html };
}

export async function handleReferral(req, res) {
  const supabase = createServiceClient();
  if (!supabase) { res.status(500).json({ error: 'Login is not configured on this deployment.' }); return; }
  const { employee, error: sessionError } = await requireSession(supabase, req.body?.token);
  if (!employee) { res.status(401).json({ error: sessionError }); return; }
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const { rec, error } = buildReferral({ employee, body: req.body, id });
  if (error) { res.status(400).json({ error }); return; }
  const { error: saveError } = await supabase.from('weekly_report').upsert({ report_id: `friend_referral_${id}`, payload: rec }, { onConflict: 'report_id' });
  if (saveError) { console.error('referral save failed:', saveError.message); res.status(500).json({ error: 'Could not send it. Please try again.' }); return; }

  // Saved either way; a failed email is only logged.
  const to = (process.env.REFERRAL_EMAIL || process.env.DATA_FEEDBACK_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean);
  let emailed = false;
  if (to.length && process.env.GOALS_EMAIL_WEBAPP_URL && process.env.LEADERBOARD_EMAIL_SECRET) {
    try {
      const r = await fetch(process.env.GOALS_EMAIL_WEBAPP_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'follow',
        body: JSON.stringify({ secret: process.env.LEADERBOARD_EMAIL_SECRET, action: 'goals', test: false, emails: {}, direct: to.map(address => ({ to: address, ...buildReferralEmail(rec) })) }),
      });
      const json = JSON.parse(await r.text());
      emailed = !!(json?.ok && Array.isArray(json.directSent) && json.directSent.length === to.length);
    } catch { /* logged below */ }
  }
  if (!emailed) console.error(`referral ${id} saved but not emailed to everyone`);
  res.status(200).json({ ok: true, emailed });
}
