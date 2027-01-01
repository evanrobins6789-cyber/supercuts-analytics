// Comb form requests (user, 2027-01-01). Not its own Vercel function (Hobby
// cap of 12).
//   requestCombForms     after reviews are saved (api/email-report.js imports,
//                        api/_kv.js manual uploads): each new review about the
//                        quality of the cut (src/cutQuality.js) is saved as a
//                        `comb_request_<id>` row and its DL is emailed, one
//                        email per DL. A failed email is tried again next time.
//   handleCombRequests   { action: 'comb-requests' }: owner sees all, a DL
//                        their stores'. Used by the Comb Coaching tab.
//   sendCombWeekly       Sunday evening (vercel.json schedule -> GET
//                        /api/leaderboard-email): one summary of every request
//                        not in an earlier summary, to COMB_SUMMARY_EMAIL
//                        (comma separated: Kendra, Patti, Lauren, Karen).
// DL addresses live in the Apps Script's RECIPIENTS, like every DL email.
// Both Vercel projects run this code on the same database, so a row's insert is
// what decides who sends: a second copy finds it there and stops.

import crypto from 'crypto';
import { createServiceClient, requireSession } from '../src/serverAuth.js';
import { getLeaderForStoreCode } from '../src/leaderRoster.js';
import { STORE_CODE_TO_NAME } from '../src/storeDirectory.js';
import { fixReviewText, isCutQualityReview } from '../src/cutQuality.js';
import { withCombStatus } from '../src/combRequests.js';
import { BRAND, FONT, escapeHtml } from './leaderboard-email.js';

export const COMB_REQUEST_PREFIX = 'comb_request_';
// Reviews posted before this never ask for a form (no backlog on day one).
const START_DATE = '2027-01-01';
const RETRY_DAYS = 14;
const DUPLICATE_DAYS = 30; // an edited review comes in again as a new one
const DAY = 86400000;
const TZ = 'America/New_York';
const SITE_URL = process.env.SITE_URL || 'https://supercuts-analytics-llxh.vercel.app';

const isoDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
// "2027-01-01 14:05:00 UTC" -> the day in Eastern time.
export function reviewDay(postedAt) {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}:\d{2}))?/.exec(String(postedAt || ''));
  if (!m) return null;
  return m[2] ? isoDay(`${m[1]}T${m[2]}Z`) : m[1];
}
const fmtDay = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

async function loadRequests(supabase) {
  const rows = [];
  let after = null;
  for (;;) {
    let q = supabase.from('weekly_report').select('report_id, payload').like('report_id', `${COMB_REQUEST_PREFIX}%`).order('report_id').limit(500);
    if (after) q = q.gt('report_id', after);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    rows.push(...(data || []).map(r => r.payload));
    if (!data || data.length < 500) return rows;
    after = data[data.length - 1].report_id;
  }
}

const sameReview = (a, b) => a.code === b.code && a.userName === b.userName
  && (a.text === b.text || (!!a.userName && Math.abs(Date.parse(a.reviewDate) - Date.parse(b.reviewDate)) <= DUPLICATE_DAYS * DAY));

// The new requests a list of reviews calls for. Pure, for testing.
export function findCombRequests(reviews, existing, now = new Date()) {
  const out = [];
  (reviews || []).forEach(r => {
    const reviewDate = reviewDay(r.postedAt);
    if (!reviewDate || reviewDate < START_DATE || !STORE_CODE_TO_NAME[r.code] || !isCutQualityReview(r)) return;
    const req = {
      id: crypto.createHash('sha256').update(`${r.code}|${r.userName || ''}|${r.postedAt}`).digest('hex').slice(0, 24),
      code: String(r.code), storeName: STORE_CODE_TO_NAME[r.code], dl: getLeaderForStoreCode(r.code)?.leaderName || null,
      rating: Number(r.rating), text: fixReviewText(r.message).slice(0, 3000), userName: fixReviewText(r.userName).slice(0, 120),
      reviewDate, url: /^https:\/\//.test(r.url || '') ? r.url : null,
      createdAt: now.toISOString(), emailedAt: null, summarizedAt: null,
    };
    if (![...existing, ...out].some(e => e.id === req.id || sameReview(e, req))) out.push(req);
  });
  return out;
}

const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const cell = (t, style = '') => `<div style="font-family:${FONT};font-size:14px;line-height:1.45;color:#222;${style}">${t}</div>`;
function reviewBlock(r, extra = '') {
  return `<tr><td style="padding:14px 22px;border-bottom:1px solid #E3E7EC;">
    ${cell(`${escapeHtml(r.storeName)} <span style="color:#C23B3B;">${stars(r.rating)}</span>`, `font-size:16px;font-weight:700;color:${BRAND.navy};`)}
    ${cell(`${fmtDay(r.reviewDate)}${r.userName ? ` · ${escapeHtml(r.userName)}` : ''}${r.url ? ` · <a href="${escapeHtml(r.url)}" style="color:${BRAND.navy2};">See it on Google</a>` : ''}`, `font-size:13px;color:${BRAND.inkSoft};`)}
    ${cell(`“${escapeHtml(r.text).replace(/\n/g, '<br>')}”`, 'padding-top:6px;')}${extra}
  </td></tr>`;
}
const shell = (title, intro, rows) => `<!doctype html><html><body style="margin:0;padding:0;background:${BRAND.paper};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.paper};"><tr><td align="center" style="padding:20px 10px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${BRAND.card};border-radius:12px;overflow:hidden;">
      <tr><td style="background:${BRAND.navy};padding:16px 22px;font-family:${FONT};font-size:20px;font-weight:700;color:#fff;">${title}</td></tr>
      <tr><td style="padding:16px 22px 6px;">${intro}</td></tr>${rows}
    </table>
  </td></tr></table></body></html>`;

export function buildDlEmail(list) {
  const one = list.length === 1;
  const html = shell('🔵 Blue Comb Form needed',
    cell(`${one ? 'A guest left a review' : `${list.length} guests left reviews`} about the quality of their haircut. Please talk with the stylist and fill out a Blue Comb Form${one ? '' : ' for each one'} within 7 days of the review.`)
    + cell(`<a href="${SITE_URL}" style="display:inline-block;margin:12px 0 4px;padding:10px 18px;border-radius:8px;background:${BRAND.navy};color:#fff;font-weight:700;text-decoration:none;">Open the site</a>`)
    + cell('Go to <b>Comb Coaching</b> and tap <b>Fill out the form</b> next to the review. The review is filled in for you.', `font-size:13px;color:${BRAND.inkSoft};`),
    list.map(r => reviewBlock(r)).join(''));
  return { subject: one ? `Blue Comb Form needed: ${list[0].storeName}` : `${list.length} Blue Comb Forms needed`, html };
}

export function buildWeeklyEmail(list, today) {
  const done = list.filter(r => r.form).length;
  const intro = list.length
    ? cell(`<b>${list.length}</b> ${list.length === 1 ? 'review' : 'reviews'} about the quality of a haircut asked a DL for a Blue Comb Form this week. <b>${done}</b> filled out so far, <b>${list.length - done}</b> still to do.`)
    : cell('No reviews asked for a comb form this week.', 'padding-bottom:14px;');
  const byDl = new Map();
  list.forEach(r => { const k = r.dl || ''; if (!byDl.has(k)) byDl.set(k, []); byDl.get(k).push(r); });
  const rows = [...byDl.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([dl, l]) =>
    `<tr><td style="padding:12px 22px;background:#EEF2F7;">${cell(dl ? `Sent to ${escapeHtml(dl)} (${l.length})` : `No DL for these stores, so no one was asked (${l.length})`, 'font-weight:700;')}</td></tr>`
    + l.map(r => reviewBlock(r, cell(r.form ? `✅ Form filled out ${fmtDay(r.form.date)}${r.form.stylist ? ` for ${escapeHtml(r.form.stylist)}` : ''}` : r.dl && !r.emailedAt ? '⚠️ The email to the DL did not go out. It is on their Comb Coaching page.' : 'Not filled out yet', 'padding-top:6px;font-weight:700;font-size:13px;'))).join('')).join('');
  return { subject: `Comb forms this week: ${list.length} sent to DLs (${fmtDay(today)})`, html: shell('Comb Forms: weekly summary', intro, rows) };
}

async function callScript(body) {
  const url = process.env.GOALS_EMAIL_WEBAPP_URL, secret = process.env.LEADERBOARD_EMAIL_SECRET;
  if (!url || !secret) throw new Error('email is not set up');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'follow', body: JSON.stringify({ secret, action: 'goals', test: false, emails: {}, ...body }) });
  const json = JSON.parse(await r.text());
  if (!json?.ok) throw new Error(json?.error || 'the email script reported a problem');
  return json;
}
const save = async (supabase, r) => {
  const { error } = await supabase.from('weekly_report').update({ payload: r }).eq('report_id', COMB_REQUEST_PREFIX + r.id);
  if (error) throw new Error(error.message);
};

// Never throws: the reviews are already saved, and this must not fail that.
export async function requestCombForms(supabase, reviews, now = new Date()) {
  try {
    const recent = (reviews || []).filter(r => (reviewDay(r.postedAt) || '') >= START_DATE);
    if (!supabase || !recent.length) return { created: 0, emailed: 0 };
    const existing = await loadRequests(supabase);
    const mine = [];
    for (const r of findCombRequests(recent, existing, now)) {
      // A plain insert: if the other deployment saved it first, this fails.
      const { error } = await supabase.from('weekly_report').insert({ report_id: COMB_REQUEST_PREFIX + r.id, payload: r });
      if (!error) mine.push(r);
      else if (error.code !== '23505') throw new Error(error.message);
    }
    // Ones whose email failed before (an hour old, so not one being sent now).
    const retry = existing.filter(r => r.dl && !r.emailedAt && now - Date.parse(r.createdAt) > 3600000 && now - Date.parse(r.createdAt) < RETRY_DAYS * DAY);
    const byDl = {};
    [...mine, ...retry].filter(r => r.dl).forEach(r => { (byDl[r.dl] = byDl[r.dl] || []).push(r); });
    let emailed = 0;
    if (Object.keys(byDl).length) {
      const json = await callScript({ emails: Object.fromEntries(Object.entries(byDl).map(([dl, l]) => [dl, buildDlEmail(l)])) });
      const sent = (json.sent || []).map(String);
      for (const [dl, l] of Object.entries(byDl)) {
        if (!sent.some(s => s.startsWith(`${dl} (`) || s === dl)) { console.error(`comb request: no email address for ${dl} in the Apps Script RECIPIENTS`); continue; }
        for (const r of l) { await save(supabase, { ...r, emailedAt: now.toISOString() }); emailed += 1; }
      }
    }
    return { created: mine.length, emailed };
  } catch (err) {
    console.error('comb requests failed:', err.message);
    return { created: 0, emailed: 0, error: err.message };
  }
}

export async function handleCombRequests(req, res) {
  const supabase = createServiceClient();
  if (!supabase) { res.status(500).json({ error: 'Login is not configured on this deployment.' }); return; }
  const { employee, error: sessionError } = await requireSession(supabase, req.body?.token);
  if (!employee) { res.status(401).json({ error: sessionError }); return; }
  if (!['owner', 'district_leader'].includes(employee.role)) { res.status(403).json({ error: 'Not allowed.' }); return; }
  try {
    const mine = new Set((employee.store_codes || []).map(String));
    const list = (await loadRequests(supabase)).filter(r => employee.role === 'owner' || mine.has(r.code));
    res.status(200).json({ ok: true, requests: list });
  } catch (err) { res.status(500).json({ error: err.message }); }
}

// One send per day at most, whichever deployment gets there first.
export async function sendCombWeekly(now = new Date()) {
  const supabase = createServiceClient();
  if (!supabase) throw new Error('Supabase is not configured on this deployment.');
  const to = (process.env.COMB_SUMMARY_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!to.length) throw new Error('COMB_SUMMARY_EMAIL is not set.');
  const today = isoDay(now);
  const claim = `comb_weekly_${today}`;
  const { error: claimError } = await supabase.from('weekly_report').insert({ report_id: claim, payload: { at: now.toISOString() } });
  if (claimError) {
    if (claimError.code === '23505') return { skipped: 'already sent today' };
    throw new Error(claimError.message);
  }
  try {
    const list = (await loadRequests(supabase)).filter(r => !r.summarizedAt);
    const { data: row, error } = await supabase.from('weekly_report').select('payload').eq('report_id', 'worksheets').maybeSingle();
    if (error) throw new Error(error.message);
    const email = buildWeeklyEmail(withCombStatus(list, row?.payload || {}), today);
    const json = await callScript({ direct: to.map(address => ({ to: address, ...email })) });
    if (!(json.directSent || []).length) throw new Error('the email script sent nothing');
    if (json.directSent.length < to.length) console.error('comb weekly: not every address was sent to');
    for (const r of list) await save(supabase, { ...r, summarizedAt: now.toISOString() });
    return { sent: json.directSent.length, requests: list.length };
  } catch (err) {
    await supabase.from('weekly_report').delete().eq('report_id', claim); // let it be run again
    throw err;
  }
}
