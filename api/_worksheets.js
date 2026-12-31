// Worksheets tab, server side (2026-12-05). Reached through api/scoped-data.js
// (the Hobby plan caps a deployment at 12 functions; the underscore keeps
// Vercel from counting this file).
//
// - cleanWorksheetPatch: validates a save to the `worksheets` row
//   ({ [code]: { [id]: worksheet } }); only known fields of the sheet's
//   template are kept (src/worksheets.js).
// - handleWorksheetEmail: emails one saved worksheet to Leadership (the Apps
//   Script's 'ALL' recipients), the store's DL, or the store's manager, the
//   same three audiences and the same Apps Script path as Shear Check
//   (sendStoreEmail in api/_salon-check.js).

import { createServiceClient, requireSession } from '../src/serverAuth.js';
import { STORE_CODE_TO_NAME } from '../src/storeDirectory.js';
import { WS_METRICS, cleanWorksheetValues, getWorksheet, isCombTemplate, combStepFor, sectionTakesPhotos, sectionMaxPhotos, worksheetPhotoPaths } from '../src/worksheets.js';
import { WORKSHEET_ROLES } from '../src/scopeFilter.js';
import { SALON_CHECK_SEND_TO, sendStoreEmail, storeEmailSetupError, isPhotoPath, signPhotosForEmail } from './_salon-check.js';
import { BRAND, FONT, escapeHtml } from './leaderboard-email.js';

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const WORKSHEET_SEND_TO = SALON_CHECK_SEND_TO; // exec (Leadership) | dl | manager

function cleanEmailLog(emails) {
  if (!emails || typeof emails !== 'object') return {};
  const out = {};
  WORKSHEET_SEND_TO.forEach(k => {
    const e = emails[k];
    if (e && typeof e.at === 'string') out[k] = { at: str(e.at, 40), to: str(e.to, 200) };
  });
  return Object.keys(out).length ? { emails: out } : {};
}

// Only photos in a section that takes them, and only under the sheet's store.
function cleanPhotos(code, photos, template) {
  const out = {};
  template.sections.filter(sec => sectionTakesPhotos(template, sec)).forEach(sec => {
    const list = Array.isArray(photos?.[sec.id]) ? [...new Set(photos[sec.id])].filter(p => isPhotoPath(code, p)).slice(0, sectionMaxPhotos(sec)) : [];
    if (list.length) out[sec.id] = list;
  });
  return out;
}

// patch: { [code]: { [id]: worksheet | null } } -> { patch } or { error, status }.
// Store scoping is checked by the caller, like every other patchable key.
// existing: the saved worksheets. A manager may only change sheets they filled
// out themselves (a DL's visit report is read-only to them), and a save from a
// page loaded before photos existed (no `photos` at all) keeps the saved ones.
export function cleanWorksheetPatch(patch, employee, existing = null) {
  const isManager = employee.role === 'manager';
  if (!patch || typeof patch !== 'object') return { error: 'Nothing to save.' };
  const out = {};
  for (const [code, list] of Object.entries(patch)) {
    if (!list || typeof list !== 'object' || Array.isArray(list)) return { error: 'Worksheets are saved one at a time.' };
    out[code] = {};
    for (const [id, w] of Object.entries(list)) {
      if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return { error: 'Bad worksheet id.' };
      if (w === null) {
        if (employee.role !== 'owner') return { error: 'Only leadership can delete a worksheet.', status: 403 };
        out[code][id] = null;
        continue;
      }
      if (!w || typeof w !== 'object') return { error: 'A worksheet must be an object.' };
      const saved = existing?.[code]?.[id];
      if (isManager && saved && saved.by !== employee.name) return { error: 'Only the person who filled out this worksheet can change it.', status: 403 };
      const template = getWorksheet(w.template);
      if (!template) return { error: 'Unknown worksheet.' };
      if (!ISO_DATE.test(w.date || '')) return { error: 'Pick the visit date.' };
      const photos = cleanPhotos(code, w.photos === undefined ? saved?.photos : w.photos, template);
      out[code][id] = {
        id, code, template: template.id, date: w.date,
        values: cleanWorksheetValues(template, w.values),
        ...(Object.keys(photos).length ? { photos } : {}),
        by: (isManager ? '' : str(w.by, 120)) || employee.name || '',
        savedAt: str(w.savedAt, 40) || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...cleanEmailLog(w.emails),
      };
    }
  }
  return { patch: out };
}

const fmtDate = iso => {
  if (!iso || !ISO_DATE.test(iso)) return iso || '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};
const blank = `<span style="color:${BRAND.inkSoft};">&mdash;</span>`;
const text = v => (v ? escapeHtml(v).replace(/\n/g, '<br>') : blank);
const cellText = (col, v) => (col.type === 'check' ? (v ? '&#10003;' : '') : col.type === 'date' ? escapeHtml(fmtDate(v)) : escapeHtml(v || ''));

export function buildWorksheetEmail({ ws, storeName, siteUrl, photoUrls = {} }) {
  const t = getWorksheet(ws.template);
  const v = ws.values || {};
  const th = `padding:6px 8px;font-family:${FONT};font-size:12px;font-weight:700;text-align:left;background:${BRAND.paper};border:1px solid ${BRAND.line};color:#222;`;
  const td = `padding:6px 8px;font-family:${FONT};font-size:13px;border:1px solid ${BRAND.line};vertical-align:top;color:#222;`;
  const label = l => (l ? `<div style="font-family:${FONT};font-size:13px;font-weight:700;color:${BRAND.navy2};margin:10px 0 3px;">${escapeHtml(l)}</div>` : '');
  const table = (head, rows) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:4px 0 6px;"><tr>${head.map(h => `<td style="${th}">${escapeHtml(h)}</td>`).join('')}</tr>${rows.join('')}</table>`;

  const fieldHtml = f => {
    const val = v[f.id];
    if (f.type === 'note') return `<div style="font-family:${FONT};font-size:12.5px;font-style:italic;color:${BRAND.inkSoft};margin:8px 0;">${escapeHtml(f.text)}</div>`;
    if (f.type === 'text' || f.type === 'textarea' || f.type === 'stylist') return `${label(f.label)}<div style="font-family:${FONT};font-size:13.5px;line-height:1.45;color:#222;">${text(val)}</div>`;
    if (f.type === 'choice') {
      const picked = f.options.find(o => o.id === val);
      const step = f.auto === 'occurrence' ? combStepFor(t, val) : null;
      return `${label(f.label)}<div style="font-family:${FONT};font-size:13.5px;color:#222;">${picked ? `<b>${escapeHtml(picked.label)}</b>${step ? ` &rarr; ${escapeHtml(step.step)}` : ''}` : blank}</div>`;
    }
    if (f.type === 'date') return `${label(f.label)}<div style="font-family:${FONT};font-size:13.5px;color:#222;">${val ? escapeHtml(fmtDate(val)) : blank}</div>`;
    if (f.type === 'daterange') return `${label(f.label)}<div style="font-family:${FONT};font-size:13.5px;color:#222;">${val?.from || val?.to ? `${escapeHtml(fmtDate(val.from))} &ndash; ${escapeHtml(fmtDate(val.to))}` : blank}</div>`;
    if (f.type === 'checks') {
      const on = new Set(val || []);
      return `${label(f.label)}${f.options.map(o => `<div style="font-family:${FONT};font-size:13px;color:#222;padding:1px 0;">${on.has(o.id) ? '&#9745;' : '&#9744;'} ${escapeHtml(o.label)}</div>`).join('')}`;
    }
    if (f.type === 'checknotes') {
      return `${label(f.label)}${table(['', 'Area', 'Comments'], f.options.map(o => `<tr><td style="${td}width:18px;">${val?.[o.id]?.on ? '&#9745;' : '&#9744;'}</td><td style="${td}">${escapeHtml(o.label)}</td><td style="${td}">${val?.[o.id]?.note ? text(val[o.id].note) : ''}</td></tr>`))}`;
    }
    if (f.type === 'grid') {
      const rows = val || [];
      if (f.rowLabels) {
        return `${label(f.label)}${table(['Metric', ...f.columns.map(c => c.label)], f.rowLabels.map((m, i) => `<tr><td style="${td}font-weight:600;">${escapeHtml(WS_METRICS[m]?.label || m)}</td>${f.columns.map(c => `<td style="${td}">${cellText(c, rows[i]?.[c.id])}</td>`).join('')}</tr>`))}`;
      }
      const filled = rows.filter(r => r && Object.keys(r).length);
      if (!filled.length) return `${label(f.label)}<div style="font-family:${FONT};font-size:13px;">${blank}</div>`;
      return `${label(f.label)}${table(f.columns.map(c => c.label), filled.map(r => `<tr>${f.columns.map(c => `<td style="${td}">${cellText(c, r[c.id])}</td>`).join('')}</tr>`))}`;
    }
    if (f.type === 'stylists') {
      const rows = val || [];
      if (!rows.length) return `${label(f.label)}<div style="font-family:${FONT};font-size:13px;">${blank}</div>`;
      // One row per stylist: current numbers + comments (2026-12-17). Goals
      // typed on sheets saved before then show under the name.
      const oldGoals = r => Object.entries(r.goal || {}).filter(([, x]) => x).map(([m, x]) => `${WS_METRICS[m]?.label || m} ${x}`).join(' · ');
      const body = rows.map(r => `<tr><td style="${td}font-weight:600;">${escapeHtml(r.name || '')}${oldGoals(r) ? `<div style="font-weight:400;font-size:11.5px;color:${BRAND.inkSoft};">Old goals: ${escapeHtml(oldGoals(r))}</div>` : ''}</td>${f.metrics.map(m => `<td style="${td}">${escapeHtml(r.actual?.[m] || '')}</td>`).join('')}<td style="${td}">${r.comment ? escapeHtml(r.comment).replace(/\n/g, '<br>') : ''}</td></tr>`);
      return `${label(f.label)}${table(['Stylist', ...f.metrics.map(m => WS_METRICS[m].label), 'Comments'], body)}`;
    }
    return '';
  };

  const photosHtml = sec => {
    const paths = ws.photos?.[sec.id] || [];
    if (!paths.length) return '';
    const shown = paths.filter(p => photoUrls[p]);
    const missing = paths.length - shown.length;
    return `<div style="margin:10px 0 4px;">${shown.map(p => `<a href="${escapeHtml(photoUrls[p])}" style="display:inline-block;margin:0 6px 6px 0;"><img src="${escapeHtml(photoUrls[p])}" width="180" alt="${escapeHtml(sec.title)} photo" style="display:block;width:180px;max-width:100%;height:auto;border-radius:6px;border:1px solid ${BRAND.line};"></a>`).join('')}${missing ? `<div style="font-family:${FONT};font-size:12px;color:${BRAND.inkSoft};">${missing} photo${missing === 1 ? '' : 's'} couldn't be loaded.</div>` : ''}</div>`;
  };
  const sections = t.sections.map(sec => `
      <tr><td style="padding:14px 22px 0;">
        <div style="font-family:${FONT};font-size:14px;font-weight:700;color:#fff;background:${BRAND.navy2};padding:8px 10px;border-radius:6px;">${escapeHtml(sec.title)}</div>
        <div style="padding:2px 4px 4px;">${sec.fields.map(fieldHtml).join('')}${photosHtml(sec)}</div>
      </td></tr>`).join('');

  const html = `<!doctype html><html><body style="margin:0;padding:0;background:${BRAND.paper};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.paper};"><tr><td align="center" style="padding:20px 10px;">
    <table role="presentation" width="680" cellpadding="0" cellspacing="0" style="max-width:680px;width:100%;background:${BRAND.card};border-radius:12px;overflow:hidden;">
      <tr><td style="background:${BRAND.navy};padding:18px 22px;">
        <div style="font-family:${FONT};font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#C9D4E3;">${escapeHtml(t.title)}</div>
        <div style="font-family:${FONT};font-size:22px;font-weight:700;color:#fff;margin-top:4px;">${escapeHtml(storeName)}</div>
        <div style="font-family:${FONT};font-size:13px;color:#C9D4E3;margin-top:4px;">${escapeHtml(fmtDate(ws.date))}${ws.by ? ` &middot; filled out by ${escapeHtml(ws.by)}` : ''}</div>
      </td></tr>
      ${sections}
      <tr><td style="padding:16px 22px 22px;font-family:${FONT};font-size:12px;color:${BRAND.inkSoft};">
        ${escapeHtml(t.tagline || '')}${siteUrl ? ` <a href="${siteUrl}" style="color:${BRAND.navy2};">Open the Worksheets tab</a> to see this store's past worksheets.` : ''}
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
  const who = isCombTemplate(t) && v.stylist ? `${v.stylist} at ` : '';
  return { subject: `${t.title}: ${who}${storeName} (${fmtDate(ws.date)})`, html };
}

export async function handleWorksheetEmail(req, res) {
  const supabase = createServiceClient();
  if (!supabase) {
    res.status(500).json({ error: 'Login is not configured on this deployment.' });
    return;
  }
  const { token, code, id } = req.body || {};
  const to = WORKSHEET_SEND_TO.includes(req.body?.to) ? req.body.to : 'dl';
  const { employee, error: sessionError } = await requireSession(supabase, token);
  if (!employee) {
    res.status(401).json({ error: sessionError });
    return;
  }
  if (employee.role !== 'owner' && !(WORKSHEET_ROLES.has(employee.role) && (employee.store_codes || []).includes(code))) {
    res.status(403).json({ error: 'You can only email worksheets for your own stores.' });
    return;
  }
  const setupError = storeEmailSetupError(to, code);
  if (setupError) {
    res.status(setupError.status).json({ error: setupError.message });
    return;
  }
  try {
    const { data: row, error: loadError } = await supabase.from('weekly_report').select('payload').eq('report_id', 'worksheets').maybeSingle();
    if (loadError) throw new Error(loadError.message);
    const ws = row?.payload?.[code]?.[id];
    if (!ws || !getWorksheet(ws.template)) {
      res.status(404).json({ error: 'That worksheet isn\'t saved yet.' });
      return;
    }
    const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0];
    const siteUrl = req.headers.host ? `${proto}://${req.headers.host}` : null;
    const storeName = STORE_CODE_TO_NAME[code] || `Store ${code}`;
    const photoUrls = await signPhotosForEmail(supabase, worksheetPhotoPaths(ws));
    const email = buildWorksheetEmail({ ws, storeName, siteUrl, photoUrls });
    const sent = await sendStoreEmail(supabase, { to, code, email, execName: 'Leadership' });
    if (sent.error) {
      res.status(sent.status).json({ error: sent.error });
      return;
    }
    // Record who it went to (re-read so a save in between isn't lost).
    const emailedAt = new Date().toISOString();
    const { data: fresh, error: freshError } = await supabase.from('weekly_report').select('payload').eq('report_id', 'worksheets').maybeSingle();
    if (!freshError && fresh?.payload?.[code]?.[id]) {
      const cur = fresh.payload[code][id];
      const next = { ...cur, emails: { ...(cur.emails || {}), [to]: { at: emailedAt, to: sent.sentTo } } };
      const payload = { ...fresh.payload, [code]: { ...fresh.payload[code], [id]: next } };
      await supabase.from('weekly_report').upsert({ report_id: 'worksheets', payload }, { onConflict: 'report_id' });
    }
    res.status(200).json({ ok: true, to, sentTo: sent.sentTo, emailedAt });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}
