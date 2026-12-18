// "Do you see any errors with the data? Let us know" (2026-12-17). The box at
// the top of every page (src/DataFeedback.js). Reached through
// api/scoped-data.js { action: 'data-feedback' } (the Hobby plan caps a
// deployment at 12 functions; the underscore keeps Vercel from counting it).
//
// Any logged-in person can send one. Each one is:
//   1. saved to its own `data_feedback_<id>` row in weekly_report (so nothing
//      is lost even if the email fails), then
//   2. emailed to DATA_FEEDBACK_EMAIL (a Vercel env var: the owner's address
//      lives there, not in this public repo) through the same Apps Script web
//      app as the Shear Check emails (its `direct` list).
// Who sent it, their role and stores come from the session, never the browser.

import { createServiceClient, requireSession } from '../src/serverAuth.js';
import { STORE_CODE_TO_NAME } from '../src/storeDirectory.js';
import { BRAND, FONT, escapeHtml } from './leaderboard-email.js';

export const FEEDBACK_MAX = 3000;
const str = (v, max) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');

export function buildFeedbackEmail(rec) {
  const row = (k, v) => `<tr><td style="padding:3px 12px 3px 0;font-family:${FONT};font-size:13px;color:${BRAND.inkSoft};white-space:nowrap;vertical-align:top;">${k}</td><td style="padding:3px 0;font-family:${FONT};font-size:13px;color:#222;">${escapeHtml(v || '—')}</td></tr>`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:${BRAND.paper};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.paper};"><tr><td align="center" style="padding:20px 10px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${BRAND.card};border-radius:12px;overflow:hidden;">
      <tr><td style="background:${BRAND.navy};padding:16px 22px;">
        <div style="font-family:${FONT};font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#C9D4E3;">Dashboard &middot; Data error reported</div>
        <div style="font-family:${FONT};font-size:20px;font-weight:700;color:#fff;margin-top:4px;">${escapeHtml(rec.name || 'Someone')} (${escapeHtml(rec.roleLabel)})</div>
      </td></tr>
      <tr><td style="padding:16px 22px 4px;">
        <div style="font-family:${FONT};font-size:15px;line-height:1.5;color:#222;border-left:4px solid ${BRAND.navy2};padding:4px 0 4px 12px;">${escapeHtml(rec.message).replace(/\n/g, '<br>')}</div>
      </td></tr>
      <tr><td style="padding:12px 22px 20px;">
        <table role="presentation" cellpadding="0" cellspacing="0">
          ${row('Sent', new Date(rec.submittedAt).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }))}
          ${row('Tab they were on', rec.tab)}
          ${row('Their stores', rec.stores)}
          ${rec.viewingAs ? row('Viewing as', rec.viewingAs) : ''}
        </table>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
  return { subject: `Data error reported by ${rec.name || 'someone'}${rec.tab ? ` (${rec.tab} tab)` : ''}`, html };
}

const ROLE_LABELS = { owner: 'Leadership', district_leader: 'District Leader', manager: 'Manager', employee: 'Stylist' };

export async function handleDataFeedback(req, res) {
  const supabase = createServiceClient();
  if (!supabase) {
    res.status(500).json({ error: 'Login is not configured on this deployment.' });
    return;
  }
  const { token } = req.body || {};
  const { employee, error: sessionError } = await requireSession(supabase, token);
  if (!employee) {
    res.status(401).json({ error: sessionError });
    return;
  }
  const message = str(req.body?.message, FEEDBACK_MAX + 1);
  if (!message) { res.status(400).json({ error: 'Type what looks wrong first.' }); return; }
  if (message.length > FEEDBACK_MAX) { res.status(400).json({ error: `Please keep it under ${FEEDBACK_MAX} characters.` }); return; }
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const codes = (employee.store_codes || []).map(String);
  const rec = {
    id, submittedAt: new Date().toISOString(), message,
    name: employee.name || '', role: employee.role || '', roleLabel: ROLE_LABELS[employee.role] || employee.role || '',
    stores: employee.role === 'owner' ? 'All stores' : codes.map(c => STORE_CODE_TO_NAME[c] || c).join(', '),
    tab: str(req.body?.tab, 60),
    // The owner's "View as": who they were looking at the site as (display only).
    viewingAs: employee.role === 'owner' ? str(req.body?.viewingAs, 120) : '',
  };
  const { error: saveError } = await supabase.from('weekly_report').upsert({ report_id: `data_feedback_${id}`, payload: rec }, { onConflict: 'report_id' });
  if (saveError) { res.status(500).json({ error: `Couldn't save it: ${saveError.message}` }); return; }

  const to = process.env.DATA_FEEDBACK_EMAIL;
  if (!to || !process.env.GOALS_EMAIL_WEBAPP_URL || !process.env.LEADERBOARD_EMAIL_SECRET) {
    // Saved, not emailed: still a success for the person sending it.
    res.status(200).json({ ok: true, emailed: false });
    return;
  }
  try {
    const email = buildFeedbackEmail(rec);
    const r = await fetch(process.env.GOALS_EMAIL_WEBAPP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: process.env.LEADERBOARD_EMAIL_SECRET, action: 'goals', test: false, emails: {}, direct: [{ to, subject: email.subject, html: email.html }] }),
      redirect: 'follow',
    });
    const text = await r.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    const emailed = !!(json?.ok && Array.isArray(json.directSent) && json.directSent.length);
    res.status(200).json({ ok: true, emailed });
  } catch {
    res.status(200).json({ ok: true, emailed: false });
  }
}
