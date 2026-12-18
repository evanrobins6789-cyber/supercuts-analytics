// Comb Coaching tab (2026-12-17): summary of the Blue / Red Comb Forms filled
// out in Worksheets (src/worksheets.js, templates 'blue-comb' / 'red-comb').
// Nothing extra is stored: everything here is worked out from the saved
// forms each time.
//
// Patterns: each form's "Summary of discussion & goals" + "How can I WOW next
// time" text runs through the same keyword buckets as negative reviews
// (src/reviewBuckets.js), so a comb form about an uneven fade and a Google
// review about an uneven fade land in the same "Technical – haircut" bucket.

import { getWorksheet, isCombTemplate, worksheetList, combStepFor, COMB_ORIGINS, COMB_DAYS_TO_COMPLETE, COMB_STEPS } from './worksheets';
import { reviewBucketKeys, REVIEW_BUCKETS } from './reviewBuckets';
import { normalizePersonName } from './myNumbers';
import { getLeaderForStoreCode } from './leaderRoster';
import { STORE_CODE_TO_NAME } from './storeDirectory';

const BUCKET = Object.fromEntries(REVIEW_BUCKETS.map(b => [b.key, b]));
const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
export const originLabel = id => COMB_ORIGINS.find(o => o.id === id)?.label || 'Not marked';

// Every comb form as a flat entry, newest first.
export function combEntries(worksheets) {
  return worksheetList(worksheets).flatMap(w => {
    const t = getWorksheet(w.template);
    if (!isCombTemplate(t)) return [];
    const v = w.values || {};
    const lateBy = v.feedbackDate && w.date ? daysBetween(v.feedbackDate, w.date) : null;
    const text = `${v.summary || ''}\n${v.wow || ''}`.trim();
    return [{
      ...w, t, color: t.comb, title: t.title,
      stylist: (v.stylist || '').trim(), key: normalizePersonName(v.stylist),
      store: STORE_CODE_TO_NAME[w.code] || `Store ${w.code}`, dl: getLeaderForStoreCode(w.code)?.leaderName || 'No DL',
      origin: v.origin || null, occurrence: v.occurrence || null, step: combStepFor(t, v.occurrence)?.step || null,
      done: (v.stepDone || []).includes('done'), doneDate: v.stepDoneDate || null,
      feedbackDate: v.feedbackDate || null, lateBy, late: lateBy != null && lateBy > COMB_DAYS_TO_COMPLETE,
      summary: v.summary || '', wow: v.wow || '',
      signed: { stylist: !!v.stylistSignature, manager: !!v.managerSignature, dl: !!v.dlSignature },
      buckets: text ? reviewBucketKeys(text).filter(k => !BUCKET[k]?.fallback) : [],
    }];
  });
}

const countBy = (list, fn) => {
  const m = {};
  list.forEach(x => { const k = fn(x); if (k != null) m[k] = (m[k] || 0) + 1; });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};

// The tab's summary for a list of entries (already filtered by date/store).
// sixtyKeys: Set of normalized names of current 60 Day Stylists.
// cuts: { sixty, others } haircuts over the same dates, for forms per 1,000 cuts.
export function combSummary(entries, { sixtyKeys = new Set(), cuts = null } = {}) {
  const blue = entries.filter(e => e.color === 'blue');
  const red = entries.filter(e => e.color === 'red');
  // Patterns: bucket counts, per color.
  const bucketCounts = list => {
    const m = {};
    list.forEach(e => e.buckets.forEach(k => { m[k] = (m[k] || 0) + 1; }));
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([key, count]) => ({ key, count, label: BUCKET[key]?.label || key, group: BUCKET[key]?.groupLabel || '', color: BUCKET[key]?.color || '#5A6B80' }));
  };
  // Stylists with more than one form (any color), most first.
  const byStylist = new Map();
  entries.forEach(e => {
    if (!e.key) return;
    if (!byStylist.has(e.key)) byStylist.set(e.key, { key: e.key, name: e.stylist, store: e.store, code: e.code, dl: e.dl, blue: 0, red: 0, list: [] });
    const s = byStylist.get(e.key);
    s[e.color] += 1;
    s.list.push(e);
  });
  const stylists = [...byStylist.values()].map(s => ({ ...s, total: s.blue + s.red, sixty: sixtyKeys.has(s.key), latest: s.list[0] }))
    .sort((a, b) => b.total - a.total || (b.latest?.date || '').localeCompare(a.latest?.date || ''));
  // The next step for each stylist, by their latest form of each color.
  const openSteps = entries.filter(e => e.step && !e.done);
  const sixtyForms = entries.filter(e => sixtyKeys.has(e.key));
  const per1000 = (n, c) => (c > 0 ? (n / c) * 1000 : null);
  return {
    total: entries.length, blue: blue.length, red: red.length,
    stylists, repeat: stylists.filter(s => s.total > 1),
    byOrigin: countBy(entries, e => originLabel(e.origin)),
    byStore: countBy(entries, e => e.store),
    byDl: countBy(entries, e => e.dl),
    byOccurrence: { blue: countBy(blue, e => e.occurrence || '?'), red: countBy(red, e => e.occurrence || '?') },
    buckets: bucketCounts(entries), blueBuckets: bucketCounts(blue), redBuckets: bucketCounts(red),
    unsorted: entries.filter(e => (e.summary || e.wow) && !e.buckets.length).length,
    late: entries.filter(e => e.late), noFeedbackDate: entries.filter(e => !e.feedbackDate).length,
    openSteps, doneSteps: entries.filter(e => e.done).length,
    unsigned: entries.filter(e => !(e.signed.stylist && e.signed.manager && e.signed.dl)).length,
    sixty: {
      forms: sixtyForms.length, blue: sixtyForms.filter(e => e.color === 'blue').length, red: sixtyForms.filter(e => e.color === 'red').length,
      stylists: new Set(sixtyForms.map(e => e.key)).size, of: sixtyKeys.size,
      sharePct: entries.length ? sixtyForms.length / entries.length : null,
      per1000: cuts ? per1000(sixtyForms.length, cuts.sixty) : null,
      othersPer1000: cuts ? per1000(entries.length - sixtyForms.length, cuts.others) : null,
      buckets: bucketCounts(sixtyForms),
    },
  };
}

// What the guide says comes next for a stylist, from their latest form of a
// color: the step for the following occurrence.
export function nextCombStep(color, occurrence) {
  const steps = COMB_STEPS[color] || [];
  const i = steps.findIndex(s => s.id === String(occurrence));
  return i >= 0 && i + 1 < steps.length ? steps[i + 1] : null;
}

// Tilly's block.
export function combContext(worksheets, sixtyKeys = new Set()) {
  const entries = combEntries(worksheets);
  if (!entries.length) return '';
  const s = combSummary(entries, { sixtyKeys });
  const lines = [`COMB COACHING FORMS (the "Comb Coaching" tab, filled out in Worksheets → Comb Coaching). Blue Comb = technical support (a redo/adjustment/technical guest feedback; steps: 1st rewatch technique video, 2nd Live Feed refresher, 3rd DL enrolls in Day 6, 4th DL enrolls in HSA). Red Comb = guest experience support (1st rewatch Service Excellence videos, 2nd DL-led Best in Class meeting). Gold Comb = excellence recognition (given on the Reviews tab). Forms are due within ${COMB_DAYS_TO_COMPLETE} days of the feedback and are a support tool, not a write-up. ${s.total} forms on file: ${s.blue} blue, ${s.red} red; ${s.doneSteps} with the coaching step marked done, ${s.openSteps.length} not yet; ${s.late.length} filled out more than ${COMB_DAYS_TO_COMPLETE} days after the feedback.`];
  if (s.buckets.length) lines.push(`What they're about (same buckets as negative reviews): ${s.buckets.slice(0, 8).map(b => `${b.label} ${b.count}`).join(', ')}.`);
  if (s.byOrigin.length) lines.push(`Origin of feedback: ${s.byOrigin.map(([k, n]) => `${k} ${n}`).join(', ')}.`);
  lines.push(`To 60 Day Stylists: ${s.sixty.forms} of ${s.total} forms (${s.sixty.stylists} of ${s.sixty.of} current 60 Day Stylists have one).`);
  entries.slice(0, 60).forEach(e => {
    lines.push(`${e.date} ${e.title} · ${e.stylist || 'no name'} at ${e.store} (DL ${e.dl}) · ${originLabel(e.origin)}${e.occurrence ? ` · form #${e.occurrence}` : ''}${e.step ? ` → ${e.step}${e.done ? ' (done)' : ' (not done yet)'}` : ''}${e.late ? ` · ${e.lateBy} days after feedback` : ''}${sixtyKeys.has(e.key) ? ' · 60 Day Stylist' : ''}. Summary: ${(e.summary || '—').slice(0, 220)}${e.wow ? ` WOW next time: ${e.wow.slice(0, 160)}` : ''}`);
  });
  return `${lines.join('\n')}\n`;
}
