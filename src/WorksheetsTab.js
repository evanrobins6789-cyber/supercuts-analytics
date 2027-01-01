import React, { useEffect, useMemo, useState } from 'react';
import { salonCheckPhotoDelete } from './auth';
import { salonCheckList } from './salonCheck';
import { scUploadPhoto, useScPhotoUrls, ScPhotoStrip } from './photos';
import { WORKSHEETS, WORKSHEET_CATEGORIES, WS_METRICS, fmtWsMetric, getWorksheet, previousFollowUpText, worksheetFields, worksheetHeadline, worksheetList, isCombTemplate, combStepFor, COMB_STEPS, SUPER_BEHAVIORS, sectionTakesPhotos, sectionMaxPhotos, worksheetPhotoPaths, worksheetFamily } from './worksheets';
import { getRangeTotals, historyTotalsToReportShape, getStoreCutsPerDay, cpdOf } from './metrics';
import { getLeaderForStoreCode } from './leaderRoster';
import { STORE_CODE_TO_NAME } from './storeDirectory';
import { haircutPriceFor } from './payTracker';
import { normalizePersonName } from './myNumbers';

// Worksheets tab (2026-12-05). Fillable versions of leadership's printed
// worksheets (definitions: src/worksheets.js). Picking a store fills in what
// the dashboard knows (salon, DL, salon leader, the numbers tables, goals on
// file, last visit's commitments); everything stays editable. Save + the
// three email buttons work like Shear Check's (api/_worksheets.js).
//
// Auto-fill rule: a field (or one table cell) is only filled while it is
// empty or still holds what auto-fill put there, so typing over a number is
// never undone when the date range or the data changes.

const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const newId = () => `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const fmtLong = iso => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// The numbers' default dates: this month so far, or all of last month during
// the first week (too few days to mean much, and goals are monthly).
// Submit (Worksheets + Shear Check, 2026-12-10): save, then email Leadership,
// the DL and the manager one after another. `skipSent` = the form hasn't
// changed since those were sent, so a retry only re-sends what failed. Returns
// { sent, failed, skipped }. Skipped = nobody on file to send to (no DL for the
// store, no manager email, DL missing from the Apps Script list): retrying
// can't fix those, so the submit still finishes. One summary toast.
const SUBMIT_TO = ['exec', 'dl', 'manager'];
export async function submitToAll({ id, code, hasDl, sentBefore, skipSent, onEmail, notify }) {
  const sent = skipSent ? { ...(sentBefore || {}) } : {};
  const failed = [];
  const skipped = hasDl ? [] : [{ to: 'dl', why: 'no DL on file for this store' }];
  for (const to of SUBMIT_TO) {
    if (sent[to] || skipped.some(k => k.to === to)) continue;
    const r = await onEmail(code, id, to, { quiet: true });
    if (r?.ok) sent[to] = r.sentTo || true;
    else if (/^No manager email on file/.test(r?.error || '')) skipped.push({ to, why: 'no manager email on file (Setup → Managers)' });
    else if (/^No email address is set up for/.test(r?.error || '')) skipped.push({ to, why: 'their email isn\'t in the Apps Script RECIPIENTS list' });
    else failed.push({ to, error: r?.error || 'unknown error' });
  }
  const who = to => to === 'exec' ? 'Leadership' : to === 'dl' ? (typeof sent.dl === 'string' ? sent.dl : 'the DL') : (typeof sent.manager === 'string' ? sent.manager : 'the manager');
  const label = to => to === 'exec' ? 'Leadership' : to === 'dl' ? 'the DL' : 'the manager';
  const okList = SUBMIT_TO.filter(to => sent[to]).map(who);
  if (!failed.length) {
    const skipText = skipped.map(k => ` Not sent to ${label(k.to)}: ${k.why}.`).join('');
    notify(okList.length ? `Submitted and emailed to ${okList.join(', ')}.${skipText}` : `Submitted (saved).${skipText}`, skipped.length ? 'error' : undefined);
  } else {
    notify(`Saved${okList.length ? ` and emailed to ${okList.join(', ')}` : ''}, but not emailed to ${failed.map(f => `${label(f.to)} (${f.error})`).join('; ')}. Tap Submit to try again.`, 'error');
  }
  return { sent, failed, skipped };
}

export function defaultWorksheetRange(today = localToday()) {
  const [y, m, d] = today.split('-').map(Number);
  if (d >= 8) return { from: `${today.slice(0, 7)}-01`, to: today };
  const last = new Date(y, m - 1, 0);
  const lm = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}`;
  return { from: `${lm}-01`, to: `${lm}-${String(last.getDate()).padStart(2, '0')}` };
}

const SEND = [
  { to: 'exec', label: 'Email Leadership', name: () => 'Executive team' },
  { to: 'dl', label: 'Email DL', name: (leader) => leader?.leaderName || 'No DL on file' },
  { to: 'manager', label: 'Email Manager', name: (leader, manager) => manager || 'Store manager' },
];

const emptyForm = templateId => ({ template: templateId, code: '', date: localToday(), values: {}, photos: {}, auto: {}, savedId: null, savedKey: null, sent: {}, emails: null, noAuto: false });
const formKey = f => JSON.stringify([f.code, f.date, f.values, f.photos]);
const draftKey = id => `worksheetDraft:${id}`;
const loadDraft = id => { try { const d = JSON.parse(window.localStorage.getItem(draftKey(id)) || 'null'); return d && typeof d === 'object' && d.template === id ? { ...emptyForm(id), ...d } : null; } catch { return null; } };
const saveDraft = f => { try { window.localStorage.setItem(draftKey(f.template), JSON.stringify(f)); } catch { /* storage off */ } };
const clearDraft = id => { try { window.localStorage.removeItem(draftKey(id)); } catch { /* ignore */ } };
// For the Overview store snapshot's start buttons (App.js startVisit): the
// unfinished draft of this sheet, if any, so it can ask before replacing it.
export function worksheetDraftInfo(templateId) {
  const d = loadDraft(templateId);
  if (!d) return null;
  const photos = worksheetPhotoPaths(d);
  const hasProgress = (photos.length > 0 || Object.values(d.values || {}).some(v => !isEmpty(v))) && !!d.code;
  return { code: d.code, hasProgress, photos };
}

// ─── auto-fill ────────────────────────────────────────────────────────────
// Flat paths: 'field' for whole values, 'field|row|col' for one grid cell.
const isEmpty = v => v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.values(v).some(x => x));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function getPath(values, path) {
  const [f, r, c] = path.split('|');
  if (r == null) return values[f];
  return values[f]?.[Number(r)]?.[c];
}
function setPath(values, path, v) {
  const [f, r, c] = path.split('|');
  if (r == null) return { ...values, [f]: v };
  const rows = [...(values[f] || [])];
  rows[Number(r)] = { ...(rows[Number(r)] || {}), [c]: v };
  return { ...values, [f]: rows };
}

export function autoValues(template, ctx) {
  const out = {};
  if (!ctx) return out;
  worksheetFields(template).forEach(f => {
    if (f.auto === 'dl' && ctx.dl) out[f.id] = ctx.dl;
    if (f.auto === 'manager' && ctx.manager) out[f.id] = ctx.manager;
    if (f.auto === 'previous' && ctx.previous) out[f.id] = ctx.previous;
    if (f.auto === 'range') out[f.id] = ctx.defaultRange;
    if (f.auto === 'shearCheck' && ctx.shear) out[f.id] = ctx.shear.date;
    if ((f.auto === 'salonMetrics' || f.auto === 'managerMetrics') && f.rowLabels) {
      const stats = f.auto === 'salonMetrics' ? ctx.stats : ctx.managerStats;
      f.rowLabels.forEach((m, i) => {
        const metric = WS_METRICS[m];
        // Current numbers. The second column is open Comments on the sheets
        // from 2026-12-17; the Dec 31 Manager Follow Up has a real Goal column
        // again (autoGoals), filled where the Goals tab has one.
        if (f.autoGoals && ctx.goals?.[m] != null) { const g = fmtWsMetric(metric, ctx.goals[m]); if (g) out[`${f.id}|${i}|goal`] = g; }
        if (stats && metric?.key) { const a = fmtWsMetric(metric, stats[metric.key]); if (a) out[`${f.id}|${i}|${f.columns[0].id}`] = a; }
      });
    }
    if (f.auto === 'stylists' && ctx.stylists?.length) {
      out[f.id] = ctx.stylists.slice(0, f.maxRows || 25).map(e => ({
        name: e.name,
        actual: Object.fromEntries(f.metrics.map(m => [m, fmtWsMetric(WS_METRICS[m], e[WS_METRICS[m].key])]).filter(([, v]) => v)),
      }));
    }
    // Comb forms: which form this is for the stylist (1st, 2nd…), counted
    // from their earlier forms of the same color.
    if (f.auto === 'occurrence' && ctx.occurrence) out[f.id] = ctx.occurrence;
  });
  return out;
}

// Applies new auto values over the form, keeping anything the person typed.
// Paths auto-filled before but not now (a store change) are cleared if
// untouched.
function applyAuto(form, next) {
  let values = form.values;
  const prev = form.auto || {};
  let changed = false;
  new Set([...Object.keys(prev), ...Object.keys(next)]).forEach(path => {
    const cur = getPath(values, path);
    if (!(isEmpty(cur) || same(cur, prev[path]))) return;
    const want = next[path] ?? (path.includes('|') ? '' : undefined);
    if (same(cur, want) || (isEmpty(cur) && isEmpty(want))) return;
    values = setPath(values, path, want);
    changed = true;
  });
  if (!changed && same(prev, next)) return form;
  return { ...form, values, auto: next };
}

// What the dashboard knows about a store for these dates.
// Comb forms: earlier forms of this color for the same stylist (any store),
// before this form's date. Used for the "which form is this" suggestion.
export function priorCombForms(list, template, stylist, date, selfId) {
  const who = normalizePersonName(stylist);
  if (!who) return [];
  return list.filter(w => w.template === template.id && w.id !== selfId && normalizePersonName(w.values?.stylist) === who && (w.date || '') <= (date || '9999'));
}

export function buildContext({ code, range, history, weeklyHistory, goals, managers, reviews, goalForRange, prevWs, template, wsList, stylist, date, selfId, salonChecks }) {
  if (!code) return null;
  const leader = getLeaderForStoreCode(code);
  const manager = managers?.[code] || '';
  const ctx = { dl: leader?.leaderName || '', manager, defaultRange: defaultWorksheetRange(), previous: previousFollowUpText(template, prevWs) };
  // The store's latest Shear Check up to the visit date.
  const shear = salonCheckList({ [code]: salonChecks?.[code] }).find(v => v.date && (!date || v.date <= date));
  if (shear) ctx.shear = { date: shear.date, score: shear.score, thisMonth: shear.date.slice(0, 7) === (date || localToday()).slice(0, 7) };
  if (isCombTemplate(template)) {
    const steps = COMB_STEPS[template.comb] || [];
    const prior = priorCombForms(wsList || [], template, stylist, date, selfId);
    ctx.priorComb = prior;
    if (stylist && steps.length) ctx.occurrence = steps[Math.min(prior.length, steps.length - 1)].id;
  }
  const from = range?.from; const to = range?.to;
  if (!from || !to || from > to) return ctx;
  const totals = getRangeTotals(history, weeklyHistory, from, to)[code];
  const stats = totals ? historyTotalsToReportShape(totals) : null;
  ctx.stats = stats;
  let people = (stats?.employees || []).filter(e => (e.totalHours || 0) > 0 || (e.haircuts || 0) > 0);
  // Bottles per person are only on file from Sales-Accrual files uploaded since
  // 2026-12-17; store totals go back further. When people don't add up to the
  // store, their counts are too low, so leave them blank instead.
  const allPeople = stats?.employees || [];
  ctx.bottlesPartial = !!stats && allPeople.reduce((a, e) => a + (e.bottles || 0), 0) < (stats.bottles || 0) * 0.98;
  if (ctx.bottlesPartial) people = people.map(e => ({ ...e, bottles: null }));
  ctx.stylists = [...people].sort((a, b) => (b.haircuts || 0) - (a.haircuts || 0));
  ctx.managerStats = manager ? people.find(e => normalizePersonName(e.name) === normalizePersonName(manager)) || null : null;
  const g = field => goalForRange ? goalForRange(goals, code, field, from, to).value : null;
  const price = haircutPriceFor(code);
  ctx.goals = { sales: g('salesGoal'), bottles: g('bottleGoal'), ss: g('signatureSGoal'), retail: g('retailGoal'), color: g('colorGoal'), tsth: price ? price * 2 : null };
  ctx.cpd = cpdOf(getStoreCutsPerDay(history, weeklyHistory, from, to)[code]);
  const list = (reviews || []).filter(r => r.code === code && (r.postedAt || '').slice(0, 10) >= from && (r.postedAt || '').slice(0, 10) <= to);
  ctx.reviews = { count: list.length, avg: list.length ? list.reduce((a, r) => a + (r.rating || 0), 0) / list.length : null, low: list.filter(r => r.rating <= 3).length };
  ctx.rangeLabel = `${fmtLong(from)} – ${fmtLong(to)}`;
  return ctx;
}

function hintFor(f, ctx) {
  if (f.auto === 'shearCheck' && ctx) {
    if (!ctx.shear) return '📊 No Shear Check on file for this store yet.';
    return `📊 Last one on file: ${fmtLong(ctx.shear.date)}${ctx.shear.score != null ? `, scored ${Math.round(ctx.shear.score * 100)}%` : ''}.${ctx.shear.thisMonth ? '' : ' None yet in the month of this visit.'}`;
  }
  if (!ctx?.rangeLabel) return null;
  if (f.auto === 'cutGoalHint' && ctx.cpd != null) {
    const avg = ctx.cpd;
    return `📊 ${ctx.rangeLabel}: averaging ${avg.toFixed(1)} cuts a day, so a goal of ${Math.round(avg + 3)}–${Math.round(avg + 5)} a day.`;
  }
  if (f.auto === 'reviewsHint' && ctx.reviews) {
    const r = ctx.reviews;
    return r.count ? `📊 ${ctx.rangeLabel}: ${r.count} review${r.count === 1 ? '' : 's'}, average ${r.avg.toFixed(1)}★, ${r.low} at 3★ or below. Details on the Reviews tab.` : `📊 No reviews on file for ${ctx.rangeLabel}.`;
  }
  if (f.auto === 'salonMetrics' || f.auto === 'stylists' || f.auto === 'managerMetrics') {
    if (f.auto === 'managerMetrics' && ctx.manager && !ctx.managerStats) return `No numbers found for ${ctx.manager} on these dates; type them in.`;
    const bottlesNote = f.auto !== 'salonMetrics' && ctx.bottlesPartial && (f.metrics || f.rowLabels || []).includes('bottles') ? ' Bottles per person aren’t on file for all of these dates, so they’re left blank.' : '';
    if (f.autoGoals) return `📊 ${ctx.stats ? `Actual is filled from the dashboard for ${ctx.rangeLabel}.` : `No sales data on file for ${ctx.rangeLabel}.`} Goals on file are filled in (full month from the Goals tab; TSTH = 2× the haircut price). Type in the rest. + Ones isn’t in the dashboard.`;
    return ctx.stats ? `📊 Current numbers filled from the dashboard for ${ctx.rangeLabel}. Type your comments next to them.${bottlesNote}` : `No sales data on file for ${ctx.rangeLabel}.`;
  }
  return null;
}
// Comb forms: what the stylist's earlier forms say, under the "Circle one".
function combHint(f, ctx, template) {
  if (f.auto !== 'occurrence' || !ctx || !isCombTemplate(template)) return null;
  const prior = ctx.priorComb || [];
  if (!prior.length) return 'No earlier ' + template.title + 's on file for this stylist, so this is their 1st.';
  const steps = COMB_STEPS[template.comb] || [];
  const over = prior.length >= steps.length;
  return `${prior.length} earlier ${template.title}${prior.length === 1 ? '' : 's'} on file for this stylist (${prior.map(w => fmtLong(w.date)).join(', ')}), so this is form #${prior.length + 1}${over ? `: past the last step on the paper form, so it's marked ${steps[steps.length - 1].label}` : ''}.`;
}

// ─── tab ──────────────────────────────────────────────────────────────────
// start: { template, code } from the Overview snapshot (opens that sheet with
// the store picked). renderShearCheck: the Shear Check tab's own screen, shown
// here as a third Salon Visit sheet (its visits stay in salon_checks).
// only: a category id ('comb' on the Comb Coaching tab) to show just those
// sheets, embedded (no page heading). onSavedView: called when the saved list
// is shown (the Comb tab uses it to go back to its summary instead).
export default function WorksheetsTab(props) {
  const { worksheets, groups, start, renderShearCheck, shearResultsOnly = false, only = null, embedded = false } = props;
  const [view, setView] = useState(start ? (start.template === 'shear-check' ? 'shear' : 'form') : 'pick'); // 'pick' | 'form' | 'shear' | 'saved'
  const [templateId, setTemplateId] = useState(start && start.template !== 'shear-check' ? start.template : null);
  const [opened, setOpened] = useState(start?.opened || null); // a saved worksheet to edit
  const allList = useMemo(() => worksheetList(worksheets), [worksheets]);
  const list = useMemo(() => (only ? allList.filter(w => getWorksheet(w.template)?.category === only) : allList), [allList, only]);

  const startSheet = id => { setTemplateId(id); setOpened(null); setView('form'); window.scrollTo(0, 0); };
  const open = ws => { setTemplateId(ws.template); setOpened(ws); setView('form'); window.scrollTo(0, 0); };

  return (
    <div className={embedded ? 'ws-embedded' : 'tab-content'}>
      <div className="sc-head">
        <div>
          <p className="lease-card-title sc-title">{only === 'comb' ? '🪮 Comb Forms' : '📝 Worksheets'}</p>
          <p className="section-hint sc-sub">{only === 'comb' ? 'Fill out a Blue or Red Comb Form after the coaching talk. Submit emails it to Leadership, the DL and the manager.' : 'Fill out a worksheet on the site, then email it. Picking a store fills in what the dashboard knows.'}</p>
        </div>
        <div className="view-toggle">
          <button type="button" className={`view-toggle-btn ${view !== 'saved' ? 'active' : ''}`} onClick={() => setView(view === 'shear' ? 'shear' : templateId ? 'form' : 'pick')}>Fill Out</button>
          <button type="button" className={`view-toggle-btn ${view === 'saved' ? 'active' : ''}`} onClick={() => setView('saved')}>Saved ({list.length})</button>
        </div>
      </div>

      {view === 'pick' && <WorksheetPicker only={only} shearResultsOnly={shearResultsOnly} onPick={startSheet} withShearCheck={!!renderShearCheck && !only} onShearCheck={() => { setTemplateId(null); setView('shear'); window.scrollTo(0, 0); }} />}
      {view === 'shear' && renderShearCheck && (
        <>
          <button type="button" className="link-btn ws-back" onClick={() => setView('pick')}>‹ All worksheets</button>
          {renderShearCheck()}
        </>
      )}
      {view === 'form' && templateId && (
        <>
          <button type="button" className="link-btn ws-back" onClick={() => { setTemplateId(null); setOpened(null); setView('pick'); }}>‹ All worksheets</button>
          <WorksheetForm key={`${templateId}-${opened?.id || 'new'}`} {...props} template={getWorksheet(templateId)} opened={opened} list={allList} groups={groups}
            startCode={!opened && start?.template === templateId ? start.code : null}
            startStylist={!opened && start?.template === templateId ? start.stylist || '' : ''}
            startValues={!opened && start?.template === templateId ? start.values || null : null}
            onDone={() => { setOpened(null); setView('saved'); props.onDone?.(); }} />
        </>
      )}
      {view === 'saved' && <WorksheetSaved {...props} list={list} onOpen={open} only={only} />}
    </div>
  );
}

function WorksheetPicker({ onPick, withShearCheck, onShearCheck, only, shearResultsOnly }) {
  // A replaced sheet only shows while this browser has an unfinished one.
  const offered = w => !w.retired || !!worksheetDraftInfo(w.id)?.hasProgress;
  return (
    <div className="ws-picker">
      {WORKSHEET_CATEGORIES.filter(cat => !only || cat.id === only).map(cat => (
        <div key={cat.id} className="sc-card ws-cat">
          <p className="ws-cat-title">{cat.title}</p>
          <div className="ws-cat-grid">
            {cat.id === 'salon-visit' && withShearCheck && (
              <button type="button" className="ws-pick" onClick={onShearCheck}>
                <span className="ws-pick-title">✂️ Shear Check</span>
                <span className="ws-pick-sub">{shearResultsOnly ? 'Your store’s results: scores, answers, notes and photos from your DL’s visits' : 'Salon visit checklist · Yes / No / N/A, scored'}</span>
                <span className="ws-pick-go">{shearResultsOnly ? 'See results ›' : 'Fill out ›'}</span>
              </button>
            )}
            {WORKSHEETS.filter(w => w.category === cat.id && offered(w)).map(w => (
              <button key={w.id} type="button" className={`ws-pick ${w.comb ? `ws-pick--${w.comb}` : ''}`} onClick={() => onPick(w.id)}>
                <span className="ws-pick-title">{w.comb === 'blue' ? '🔵 ' : w.comb === 'red' ? '🔴 ' : ''}{w.title}</span>
                <span className="ws-pick-sub">{w.retired ? 'Old version: you have an unfinished one' : w.sub}</span>
                <span className="ws-pick-go">{w.retired ? 'Finish it ›' : 'Fill out ›'}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function WorksheetForm({ template, opened, ownOnly = false, startCode, startStylist = '', startValues = null, list, groups, history, weeklyHistory, goals, managers, reviews, goalForRange, salonChecks, canPhotos = false, token, onSave, onEmail, notify, userName, onDone }) {
  const [form, setForm] = useState(() => {
    if (opened) {
      const f = { ...emptyForm(template.id), code: opened.code, date: opened.date, values: opened.values || {}, photos: opened.photos || {}, savedId: opened.id, emails: opened.emails || null, noAuto: true, sent: Object.fromEntries(Object.entries(opened.emails || {}).map(([k, e]) => [k, e.to])) };
      return { ...f, savedKey: formKey(f) };
    }
    const draft = loadDraft(template.id);
    // Started from a review that asked for a comb form.
    if (startValues) return { ...emptyForm(template.id), code: startCode || '', values: startValues };
    // Started for one stylist (60 Day Stylists / Comb tab): a fresh form.
    if (startStylist) return { ...emptyForm(template.id), code: startCode || '', values: { stylist: startStylist } };
    // Started from a store's snapshot: keep the draft only if it's that store
    // (App.js already asked before replacing one for another store).
    if (startCode) return draft && draft.code === startCode ? draft : { ...emptyForm(template.id), code: startCode };
    return draft || emptyForm(template.id);
  });
  // Managers can read a sheet their DL filled out, but not change it (the
  // server refuses it too, api/_worksheets.js).
  const readOnly = !!opened && ownOnly && opened.by !== userName;
  const [busy, setBusy] = useState(null);
  const [uploading, setUploading] = useState(0); // photos still on their way up
  useEffect(() => { if (!opened) saveDraft(form); }, [form, opened]);
  const formPhotos = form.photos;
  const photoPaths = useMemo(() => worksheetPhotoPaths({ photos: formPhotos }), [formPhotos]);
  const [photoUrls, setPhotoUrls] = useScPhotoUrls(token, form.code, photoPaths, canPhotos);
  // Photos on the saved copy: the server clears those itself once a save drops
  // them. Anything else can be deleted right away.
  const savedPhotos = new Set(worksheetPhotoPaths(list.find(w => w.id === form.savedId)));
  const dropUnsavedPhotos = () => photoPaths.filter(p => !savedPhotos.has(p)).forEach(p => salonCheckPhotoDelete(token, form.code, p));
  const addPhotos = async (sec, fileList) => {
    const max = sectionMaxPhotos(sec);
    const files = [...fileList].slice(0, Math.max(0, max - (form.photos[sec.id] || []).length));
    if (files.length < fileList.length) notify(`This section holds ${max} photos, so ${fileList.length - files.length} ${fileList.length - files.length === 1 ? 'was' : 'were'} left out.`, 'error');
    setUploading(n => n + files.length);
    for (const file of files) {
      try {
        const { path, preview } = await scUploadPhoto(token, form.code, file);
        setPhotoUrls(prev => ({ ...prev, [path]: preview }));
        setForm(prev => ({ ...prev, photos: { ...prev.photos, [sec.id]: [...(prev.photos[sec.id] || []), path] } }));
      } catch (err) {
        notify(`Photo not added: ${err.message}`, 'error');
      }
      setUploading(n => n - 1);
    }
  };
  const removePhoto = (secId, path) => {
    if (!savedPhotos.has(path)) salonCheckPhotoDelete(token, form.code, path);
    setForm(prev => ({ ...prev, photos: { ...prev.photos, [secId]: (prev.photos[secId] || []).filter(p => p !== path) } }));
  };

  const rangeField = worksheetFields(template).find(f => f.type === 'daterange' && f.auto === 'range');
  const range = (rangeField && form.values[rangeField.id]) || defaultWorksheetRange();
  const prevWs = useMemo(() => list.find(w => w.code === form.code && worksheetFamily(getWorksheet(w.template)) === worksheetFamily(template) && w.id !== form.savedId) || null, [list, form.code, form.savedId, template]);
  const stylist = form.values.stylist || '';
  const ctx = useMemo(() => buildContext({ code: form.code, range, history, weeklyHistory, goals, managers, reviews, goalForRange, prevWs, template, wsList: list, stylist, date: form.date, selfId: form.savedId, salonChecks }),
    [form.code, range.from, range.to, history, weeklyHistory, goals, managers, reviews, goalForRange, prevWs, template, list, stylist, form.date, form.savedId, salonChecks]);
  const isComb = isCombTemplate(template);
  useEffect(() => {
    if (form.noAuto || !form.code) return;
    setForm(prev => applyAuto(prev, autoValues(template, ctx)));
  }, [ctx, form.noAuto, form.code, template]);

  const leader = form.code ? getLeaderForStoreCode(form.code) : null;
  const managerName = form.code ? managers?.[form.code] || '' : '';
  const setValue = (id, v) => setForm(prev => ({ ...prev, values: { ...prev.values, [id]: v } }));
  // Photos are filed under their store, so they can't follow a store change.
  const pickStore = code => {
    if (photoPaths.length) {
      if (!window.confirm('Changing the salon removes the photos added so far. Continue?')) return;
      dropUnsavedPhotos();
    }
    setForm(prev => ({ ...prev, code, photos: {}, savedId: null, savedKey: null, sent: {}, emails: null }));
  };

  const saveWs = async () => {
    const key = formKey(form);
    if (form.savedId && form.savedKey === key) return form.savedId;
    const id = form.savedId || newId();
    const prior = list.find(w => w.id === id);
    const ws = {
      id, code: form.code, template: template.id, date: form.date, values: form.values, photos: form.photos,
      by: prior?.by || userName, savedAt: prior?.savedAt || new Date().toISOString(),
      ...(prior?.emails ? { emails: prior.emails } : {}),
    };
    const r = await onSave(ws);
    if (!r?.ok) return null;
    setForm(prev => ({ ...prev, savedId: id, savedKey: key }));
    return id;
  };
  const finish = () => { clearDraft(template.id); onDone(); };
  // Submit = save, then email Leadership + DL + manager (submitToAll).
  const missing = !form.code ? 'Pick a salon at the top.' : isComb && !stylist.trim() ? 'Type the stylist’s name at the top.' : isComb && !form.values.origin ? 'Circle the origin of the feedback at the top.' : null;
  const submit = async () => {
    if (missing || busy || readOnly || uploading > 0) return;
    setBusy('submit');
    const key = formKey(form);
    const id = await saveWs();
    if (!id) { setBusy(null); return; }
    const res = await submitToAll({ id, code: form.code, hasDl: !!leader, sentBefore: form.sent, skipSent: form.sentKey === key, onEmail, notify });
    setForm(prev => ({ ...prev, sent: res.sent, sentKey: key }));
    setBusy(null);
    if (!res.failed.length) finish();
  };
  const startOver = () => { if (window.confirm('Clear this worksheet and start over?')) { dropUnsavedPhotos(); clearDraft(template.id); setForm(emptyForm(template.id)); } };
  const closeOpened = () => { if (!readOnly) dropUnsavedPhotos(); finish(); };

  return (
    <div className={`sc-form ws-form ${template.comb ? `ws-form--${template.comb}` : ''}`}>
      <fieldset className="ws-fieldset" disabled={readOnly}>
      <div className="sc-card ws-title-card">
        <p className="ws-sheet-title">{template.title}</p>
        <p className="ws-sheet-sub">{template.sub}{template.retired ? ' · Old version' : ''}</p>
      </div>
      <div className="sc-card sc-info">
        <label className="sc-field sc-field-store">
          <span>Salon</span>
          <select className="text-input" value={form.code} disabled={!!opened || uploading > 0} onChange={e => pickStore(e.target.value)}>
            <option value="">Pick a store…</option>
            {groups.map(g => (
              <optgroup key={g.leaderName} label={g.leaderName}>
                {g.stores.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="sc-field"><span>{template.dateLabel || 'Date of Visit'}</span><input type="date" className="text-input" value={form.date} onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))} /></label>
        {template.sections[0].fields.map(f => <WsField key={f.id} f={f} value={form.values[f.id]} onChange={v => setValue(f.id, v)} ctx={ctx} />)}
        {isComb && form.values.feedbackDate && form.date && daysBetween(form.values.feedbackDate, form.date) > 7 && (
          <p className="ws-late">⚠ This is {daysBetween(form.values.feedbackDate, form.date)} days after the feedback. Comb Forms are due within 7 days of the feedback date.</p>
        )}
        {!isComb && form.code && prevWs && <p className="sc-dl-line">Last {template.title} for this store: {fmtLong(prevWs.date)}{prevWs.by ? ` by ${prevWs.by}` : ''}.</p>}
        {!form.code && <p className="sc-dl-line">{isComb ? 'Pick the salon, then type the stylist’s name (the store’s stylists are suggested).' : 'Pick a store and the worksheet fills in what the dashboard knows.'}</p>}
      </div>

      {template.sections.slice(1).map(sec => (
        <div key={sec.id} className="sc-card ws-section">
          <p className="ws-sec-title">{sec.title}</p>
          {sec.intro && <p className="ws-intro">{sec.intro}</p>}
          {sec.fields.map(f => <WsField key={f.id} f={f} value={form.values[f.id]} onChange={v => setValue(f.id, v)} ctx={ctx} extraHint={combHint(f, ctx, template)} />)}
          {sec.id === 'occurrence' && isComb && combStepFor(template, form.values.occurrence) && (
            <p className="ws-comb-step">Coaching step for this form: <strong>{combStepFor(template, form.values.occurrence).step}</strong></p>
          )}
          {canPhotos && sectionTakesPhotos(template, sec) && (
            <div className="ws-photos">
              {!readOnly && sec.photoHint && <span className="ws-label">{sec.photoHint}</span>}
              {!readOnly && (
                <label className="ws-photo-btn" onClick={e => { if (!form.code) { e.preventDefault(); notify('Pick a salon first, then add photos.', 'error'); } }}>
                  <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => { if (e.target.files.length) addPhotos(sec, e.target.files); e.target.value = ''; }} />
                  📷 Add photos
                </label>
              )}
              <ScPhotoStrip paths={form.photos[sec.id] || []} urls={photoUrls} onRemove={readOnly ? undefined : p => removePhoto(sec.id, p)} />
            </div>
          )}
        </div>
      ))}
      </fieldset>

      <div className="sc-card sc-footer">
        <p className="ws-tagline">{template.tagline}</p>
        <div className="sc-footer-btns">
          {!opened && <button type="button" className="link-btn" onClick={startOver} disabled={!!busy || uploading > 0}>Start over</button>}
          {opened && <button type="button" className="link-btn" onClick={closeOpened} disabled={!!busy || uploading > 0}>{readOnly ? 'Close' : 'Close without sending'}</button>}
          {!readOnly && <button type="button" className="sc-btn-save sc-btn-submit" disabled={!!missing || !!busy || uploading > 0} onClick={submit}>{busy === 'submit' ? 'Submitting…' : 'Submit'}</button>}
        </div>
        {readOnly
          ? <p className="sc-footer-hint">Filled out by {opened.by || 'someone else'}. You can read it, but only they can change it.</p>
          : missing
          ? <p className="sc-footer-hint">{missing}</p>
          : uploading > 0
          ? <p className="sc-footer-hint">Uploading {uploading} photo{uploading === 1 ? '' : 's'}…</p>
          : <p className="sc-footer-hint">Submit saves this {isComb ? 'form' : 'worksheet'} and emails it to Leadership, {leader ? leader.leaderName : 'the DL (none on file)'} and {form.values.salonLeader || managerName || 'the store manager'}.</p>}
      </div>
    </div>
  );
}

const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);

function WsField({ f, value, onChange, ctx, extraHint = null }) {
  const hint = hintFor(f, ctx) || extraHint;
  const head = (f.label || f.hint) && (
    <>
      {f.label && <span className="ws-label">{f.label}</span>}
      {f.hint && <span className="ws-hint">{f.hint}</span>}
    </>
  );
  const dash = hint && <span className="ws-auto-hint">{hint}</span>;
  if (f.type === 'note') return <p className="ws-note">{f.text}</p>;
  if (f.type === 'super') {
    return (
      <details className="ws-super">
        <summary>EARN THE RETURN: see the SUPER behaviors</summary>
        <div className="ws-super-grid">
          {SUPER_BEHAVIORS.map(b => (
            <div key={b.letter} className="ws-super-col">
              <p className="ws-super-letter">{b.letter}</p>
              <p className="ws-super-title">{b.title}</p>
              {b.items.map(([verb, rest]) => <p key={rest} className="ws-super-item"><b>{verb}</b> {rest}</p>)}
            </div>
          ))}
        </div>
        <p className="ws-hint">Small actions can make a BIG difference in your guest’s experience.</p>
      </details>
    );
  }
  if (f.type === 'checknotes') {
    const v = value || {};
    const set = (id, patch) => onChange({ ...v, [id]: { ...(v[id] || {}), ...patch } });
    return (
      <div className="ws-field">
        {head}
        {f.options.map(o => (
          <div key={o.id} className="ws-checknote">
            <label className="ws-check"><input type="checkbox" checked={!!v[o.id]?.on} onChange={e => set(o.id, { on: e.target.checked })} /> {o.label}</label>
            <input type="text" className="text-input" placeholder="Comments" maxLength={1000} value={v[o.id]?.note || ''} onChange={e => set(o.id, { note: e.target.value })} aria-label={`Comments: ${o.label}`} />
          </div>
        ))}
      </div>
    );
  }
  if (f.type === 'text') return <label className={`sc-field ${f.wide ? 'sc-field-wide' : ''}`}><span>{f.label}</span><input type="text" className="text-input" value={value || ''} placeholder={f.placeholder || ''} onChange={e => onChange(e.target.value)} /></label>;
  if (f.type === 'date') return <label className="sc-field"><span>{f.label}</span>{f.hint && <span className="ws-hint">{f.hint}</span>}<input type="date" className="text-input" value={value || ''} onChange={e => onChange(e.target.value)} />{dash}</label>;
  if (f.type === 'stylist') {
    const listId = `ws-stylists-${f.id}`;
    return (
      <label className="sc-field">
        <span>{f.label}</span>
        <input type="text" className="text-input" list={listId} value={value || ''} placeholder="Start typing a name" onChange={e => onChange(e.target.value)} />
        <datalist id={listId}>{(ctx?.stylists || []).map(e => <option key={e.name} value={e.name} />)}</datalist>
      </label>
    );
  }
  if (f.type === 'choice') {
    return (
      <div className="ws-field ws-field-wide">
        {f.label && <span className="ws-label">{f.label}</span>}
        {dash}
        <div className="ws-choice" role="radiogroup" aria-label={f.label}>
          {f.options.map(o => (
            <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className={`ws-choice-btn ${value === o.id ? 'on' : ''}`} onClick={() => onChange(value === o.id ? '' : o.id)}>{o.label}</button>
          ))}
        </div>
      </div>
    );
  }
  if (f.type === 'textarea') {
    return (
      <div className="ws-field">
        {head}{dash}
        <textarea className="text-input ws-text" rows={f.rows || 3} value={value || ''} onChange={e => onChange(e.target.value)} />
      </div>
    );
  }
  if (f.type === 'daterange') {
    const v = value || {};
    return (
      <div className="ws-field">
        <span className="ws-label">{f.label}</span>
        <div className="ws-range">
          <input type="date" className="text-input" value={v.from || ''} onChange={e => onChange({ ...v, from: e.target.value })} />
          <span>to</span>
          <input type="date" className="text-input" value={v.to || ''} onChange={e => onChange({ ...v, to: e.target.value })} />
        </div>
      </div>
    );
  }
  if (f.type === 'checks') {
    const on = new Set(value || []);
    const toggle = id => { const next = new Set(on); if (next.has(id)) next.delete(id); else next.add(id); onChange(f.options.map(o => o.id).filter(x => next.has(x))); };
    return (
      <div className="ws-field">
        {head}
        <div className={`ws-checks ${f.stacked || f.options.some(o => o.bullets) ? 'ws-checks--stacked' : ''}`}>
          {f.options.map(o => (
            <div key={o.id}>
              <label className={`ws-check ${o.bullets ? 'ws-check--head' : ''}`}><input type="checkbox" checked={on.has(o.id)} onChange={() => toggle(o.id)} /> {o.label}</label>
              {o.bullets && <ul className="ws-bullets">{o.bullets.map(b => <li key={b}>{b}</li>)}</ul>}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (f.type === 'grid') return <WsGrid f={f} stylists={ctx?.stylists} value={value} onChange={onChange} head={head} dash={dash} />;
  if (f.type === 'stylists') return <WsStylists f={f} value={value} onChange={onChange} head={head} dash={dash} />;
  return null;
}

function WsGrid({ f, stylists = [], value, onChange, head, dash }) {
  const rows = value || [];
  const count = f.rowLabels ? f.rowLabels.length : Math.max(f.rows || 1, rows.length);
  const setCell = (i, col, v) => { const next = [...rows]; while (next.length <= i) next.push({}); next[i] = { ...(next[i] || {}), [col]: v }; onChange(next); };
  const canAdd = !f.rowLabels && count < (f.maxRows || count);
  return (
    <div className="ws-field">
      {head}{dash}
      <div className="ws-table-wrap">
        <table className={`ws-table ${f.rowLabels ? 'ws-metric-table' : ''}`}>
          <thead><tr>{f.rowLabels && <th>Metric</th>}{f.columns.map(c => <th key={c.id} className={c.wide ? 'ws-wide' : c.type === 'check' ? 'ws-narrow' : ''}>{c.label}</th>)}</tr></thead>
          <tbody>
            {Array.from({ length: count }, (_, i) => (
              <tr key={i}>
                {f.rowLabels && <td className="ws-row-label">{WS_METRICS[f.rowLabels[i]]?.label}</td>}
                {f.columns.map(c => {
                  const v = rows[i]?.[c.id];
                  if (c.type === 'check') return <td key={c.id} className="ws-narrow"><input type="checkbox" checked={!!v} onChange={e => setCell(i, c.id, e.target.checked)} aria-label={c.label} /></td>;
                  return <td key={c.id}><input type={c.type === 'date' ? 'date' : 'text'} className="ws-cell" list={c.stylist ? `ws-names-${f.id}` : undefined} value={v || ''} onChange={e => setCell(i, c.id, e.target.value)} aria-label={c.label} /></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {f.columns.some(c => c.stylist) && <datalist id={`ws-names-${f.id}`}>{stylists.map(e => <option key={e.name} value={e.name} />)}</datalist>}
      {canAdd && <button type="button" className="link-btn ws-add" onClick={() => onChange([...Array.from({ length: count }, (_, i) => rows[i] || {}), {}])}>+ Add row</button>}
    </div>
  );
}

// One row per stylist: the current numbers, then open Comments (2026-12-17;
// it was an Actual row + a Goal row). A sheet saved before then still has its
// goals: they show under the name as "Old goals".
function WsStylists({ f, value, onChange, head, dash }) {
  const rows = value && value.length ? value : Array.from({ length: f.rows || 5 }, () => ({ name: '', actual: {} }));
  const set = (i, patch) => { const next = rows.map((r, j) => (j === i ? { ...r, ...patch } : r)); onChange(next); };
  const setM = (i, m, v) => set(i, { actual: { ...(rows[i].actual || {}), [m]: v } });
  const oldGoals = r => Object.entries(r.goal || {}).filter(([, v]) => v).map(([m, v]) => `${WS_METRICS[m]?.label || m} ${v}`).join(' · ');
  return (
    <div className="ws-field">
      {head}{dash}
      <div className="ws-table-wrap">
        <table className="ws-table ws-stylist-table">
          <thead><tr><th>Stylist Name</th>{f.metrics.map(m => <th key={m}>{WS_METRICS[m].label}</th>)}<th className="ws-wide">Comments</th><th aria-label="Remove" /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <input type="text" className="ws-cell" value={r.name || ''} onChange={e => set(i, { name: e.target.value })} aria-label="Stylist name" />
                  {oldGoals(r) && <span className="ws-old-goals">Old goals: {oldGoals(r)}</span>}
                </td>
                {f.metrics.map(m => <td key={m}><input type="text" className="ws-cell" value={r.actual?.[m] || ''} onChange={e => setM(i, m, e.target.value)} aria-label={`${WS_METRICS[m].label} current`} /></td>)}
                <td className="ws-wide"><textarea className="ws-cell ws-comment" rows={2} value={r.comment || ''} onChange={e => set(i, { comment: e.target.value })} aria-label={`Comments for ${r.name || 'this stylist'}`} /></td>
                <td className="ws-narrow"><button type="button" className="sc-q-delete" aria-label="Remove stylist" onClick={() => onChange(rows.filter((_, j) => j !== i))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length < (f.maxRows || 25) && <button type="button" className="link-btn ws-add" onClick={() => onChange([...rows, { name: '', actual: {} }])}>+ Add stylist</button>}
    </div>
  );
}

// ─── saved worksheets ─────────────────────────────────────────────────────
function sentText(w) {
  const names = [];
  if (w.emails?.exec) names.push('Leadership');
  if (w.emails?.dl) names.push(w.emails.dl.to);
  if (w.emails?.manager) names.push(w.emails.manager.to);
  return names.length ? `Sent to ${names.join(', ')}` : 'Not emailed yet';
}

function WorksheetSaved({ list, groups, onEmail, onDelete, isOwner, onOpen, only }) {
  const [code, setCode] = useState('');
  const [kind, setKind] = useState('');
  const [sending, setSending] = useState(null);
  const shown = list.filter(w => (!code || w.code === code) && (!kind || worksheetFamily(getWorksheet(w.template)) === kind));
  const send = async (w, to) => { setSending(`${w.id}-${to}`); await onEmail(w.code, w.id, to); setSending(null); };
  return (
    <div className="sc-card">
      <div className="ws-saved-filters">
        <select className="text-input" value={code} onChange={e => setCode(e.target.value)}>
          <option value="">All stores</option>
          {groups.map(g => <optgroup key={g.leaderName} label={g.leaderName}>{g.stores.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}</optgroup>)}
        </select>
        <select className="text-input" value={kind} onChange={e => setKind(e.target.value)}>
          <option value="">All worksheets</option>
          {WORKSHEETS.filter(w => !w.retired && (!only || w.category === only)).map(w => <option key={w.id} value={worksheetFamily(w)}>{w.title}</option>)}
        </select>
      </div>
      {!shown.length && <p className="empty-note">No saved worksheets{code || kind ? ' match' : ' yet'}.</p>}
      {shown.map(w => {
        const t = getWorksheet(w.template);
        if (!t) return null;
        const head = worksheetHeadline(t, w);
        return (
          <div key={`${w.code}-${w.id}`} className="ws-saved-row">
            <div className="ws-saved-main">
              <p className="ws-saved-title">{STORE_CODE_TO_NAME[w.code] || `Store ${w.code}`} · {t.title}</p>
              <p className="ws-saved-meta">{fmtLong(w.date)}{w.by ? ` · ${w.by}` : ''}{worksheetPhotoPaths(w).length ? ` · 📷 ${worksheetPhotoPaths(w).length}` : ''} · {sentText(w)}</p>
              {head && <p className="ws-saved-head">{head}</p>}
            </div>
            <div className="ws-saved-btns">
              <button type="button" className="sc-btn-save" onClick={() => onOpen(w)}>Open</button>
              {SEND.map(b => (
                <button key={b.to} type="button" className="link-btn" disabled={!!sending || (b.to === 'dl' && !getLeaderForStoreCode(w.code))} onClick={() => send(w, b.to)}>
                  {sending === `${w.id}-${b.to}` ? 'Sending…' : b.label}
                </button>
              ))}
              {isOwner && <button type="button" className="link-btn ws-delete" onClick={() => { if (window.confirm('Delete this worksheet for good?')) onDelete(w.code, w.id); }}>Delete</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
