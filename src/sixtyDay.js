// 60 Day Stylists tab (2026-12-17; was a view inside the Employees tab).
//
// Who: everyone on the employee start-date list (employee_start_dates) who
// started in the last 60 days (day 1-60), minus anyone leadership took off
// the list (the `sixty_day_removed` row: { [normalized name]: { name, by, at } }).
// Days 61-90 get the blue "90 DAY STYLIST" tag instead of the green 60 one.
//
// Numbers: each person's totals from their first day in the data through the
// latest day on file (getRangeTotals, summed across every store they worked
// at), so a stylist on day 12 shows 12 days of numbers. Per day = ÷ days
// they actually worked (a day with hours or cuts in the daily history), not
// calendar days.
//
// State comparison: the "average stylist" in the same state (PA / NJ / DE,
// payTracker.js storeState) over the last 60 days, leaving out every 60 Day
// Stylist and anyone with under MIN_COMPARE_HOURS hours. Rates are pooled
// (total sales ÷ total hours, total cuts ÷ total days worked), so a few
// people with a handful of hours can't swing them.

import { getRangeTotals, addDaysISO, avgTicketOf } from './metrics';
import { normalizePersonName } from './myNumbers';
import { storeState } from './payTracker';
import { getLeaderForStoreCode } from './leaderRoster';
import { STORE_CODE_TO_NAME } from './storeDirectory';
import { getWorksheet, isCombTemplate, worksheetList, combStepFor } from './worksheets';

export const NEW_STYLIST_DAYS = 60;
export const NINETY_DAY_STYLIST_DAYS = 90;
export const MIN_COMPARE_HOURS = 8;
const DAY_MS = 86400000;

export const localTodayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Start date (whatever the roster file stored) → local 'YYYY-MM-DD', or null.
export function startISO(raw) {
  const t = Date.parse(raw);
  if (!Number.isFinite(t)) return null;
  return new Date(t).toISOString().slice(0, 10);
}
// Days since the start date: 0 on the first day.
export const daysSinceStart = (startDate, now = Date.now()) => {
  const t = Date.parse(startDate);
  return Number.isFinite(t) ? Math.floor((now - t) / DAY_MS) : null;
};
// 'sixty' (day 1-60), 'ninety' (day 61-90) or null.
export function stylistStage(days) {
  if (days == null || days < 0) return null;
  if (days < NEW_STYLIST_DAYS) return 'sixty';
  if (days < NINETY_DAY_STYLIST_DAYS) return 'ninety';
  return null;
}

// Training classes that count for the "HSA class" column: HSA / HSA Cert and
// Day 6 (user, 2026-12-17: "anyone that did or is signed up for Day 6 also
// counts"). `classKeyOf(ev)` is App.js classCategory's key ('hsa', or the
// lower-cased class type for anything else).
export const isDay6Key = key => /^day\s*-?\s*(6|six)\b/.test(String(key || ''));
export function trainingStatusByName(events, hsaSignups, classKeyOf, today = localTodayISO()) {
  const classes = new Map();
  (events || []).forEach(ev => {
    const key = classKeyOf(ev);
    if (key === 'hsa' || isDay6Key(key)) classes.set(ev.id, { ev, kind: key === 'hsa' ? 'HSA' : 'Day 6' });
  });
  const out = new Map();
  (hsaSignups || []).forEach(sg => {
    const c = classes.get(sg.classId);
    if (!c || !sg.name) return;
    const done = (c.ev.endDate || c.ev.date) < today;
    const key = normalizePersonName(sg.name);
    const prev = out.get(key);
    const next = { status: done ? 'done' : 'signed', date: c.ev.date, kind: c.kind };
    // Keep 'done' over 'signed'; among the same kind keep the latest class.
    if (!prev || (next.status === 'done' && prev.status !== 'done') || (next.status === prev.status && next.date > prev.date)) out.set(key, next);
  });
  return out;
}

// Comb forms (Worksheets → Comb Coaching) per stylist, by normalized name:
// [{ id, code, date, template, color, occurrence, step, done, summary, ... }].
export function combFormsByName(worksheets) {
  const out = new Map();
  worksheetList(worksheets).forEach(w => {
    const t = getWorksheet(w.template);
    if (!isCombTemplate(t)) return;
    const key = normalizePersonName(w.values?.stylist);
    if (!key) return;
    const v = w.values || {};
    const entry = {
      id: w.id, code: w.code, date: w.date, template: t.id, color: t.comb, title: t.title,
      stylist: v.stylist, origin: v.origin || null, occurrence: v.occurrence || null,
      step: combStepFor(t, v.occurrence)?.step || null, done: (v.stepDone || []).includes('done'),
      feedbackDate: v.feedbackDate || null, summary: v.summary || '', wow: v.wow || '', by: w.by || '',
    };
    if (!out.has(key)) out.set(key, []);
    out.get(key).push(entry);
  });
  return out;
}

// Per-person totals over [start, end], merged across stores. Map(normName →
// { name, codes: { code: hours }, sales, colorSales, retail, bottles, haircuts,
// totalHours, signatureS, signatureSCount, otherServices, guests, guestSales, days }).
function personTotals(history, weeklyHistory, start, end) {
  const out = new Map();
  const byStore = getRangeTotals(history, weeklyHistory, start, end);
  Object.entries(byStore).forEach(([code, t]) => {
    (t.employees || []).forEach(e => {
      const key = normalizePersonName(e.name);
      if (!key) return;
      if (!out.has(key)) out.set(key, { name: e.name, codes: {}, sales: 0, colorSales: 0, retail: 0, bottles: 0, haircuts: 0, totalHours: 0, signatureS: 0, signatureSCount: 0, otherServices: 0, guests: 0, guestSales: 0, days: 0, dayKeys: new Set() });
      const p = out.get(key);
      ['sales', 'colorSales', 'retail', 'bottles', 'haircuts', 'totalHours', 'signatureS', 'signatureSCount', 'otherServices', 'guests', 'guestSales'].forEach(k => { p[k] += e[k] || 0; });
      p.codes[code] = (p.codes[code] || 0) + (e.totalHours || 0) + (e.haircuts || 0) / 100;
    });
  });
  // Days worked: a date with hours or cuts for that person (any store).
  Object.values(history || {}).forEach(r => {
    if (!r || r.date < start || r.date > end || !r.employees) return;
    Object.entries(r.employees).forEach(([name, v]) => {
      if (!((v.totalHours || 0) > 0 || (v.haircuts || 0) > 0)) return;
      const p = out.get(normalizePersonName(name));
      if (p) p.dayKeys.add(r.date);
    });
  });
  out.forEach(p => { p.days = p.dayKeys.size; delete p.dayKeys; });
  return out;
}

// The per-hour / per-day / per-cut numbers for one totals object.
export function rateStats(t) {
  const h = t.totalHours || 0;
  const d = t.days || 0;
  const c = t.haircuts || 0;
  const per = (v, n) => (n > 0 ? (v || 0) / n : null);
  return {
    tsth: per(t.sales, h), cph: per(c, h), retailPerHour: per(t.retail, h), colorPerHour: per(t.colorSales, h), bottlesPerHour: per(t.bottles, h),
    salesPerDay: per(t.sales, d), cpd: per(c, d), retailPerDay: per(t.retail, d), colorPerDay: per(t.colorSales, d), bottlesPerDay: per(t.bottles, d), hoursPerDay: per(h, d), ssPerDay: per(t.signatureSCount, d),
    rpc: per(t.retail, c), cpc: per(t.colorSales, c), opc: per(t.otherServices, c),
    avgTicket: avgTicketOf({ sales: t.sales || 0, haircuts: c, guests: t.guests || 0, guestSales: t.guestSales || 0 }),
  };
}

const homeCode = codes => Object.entries(codes || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

// The list for the tab. Returns { rows, latest, windowStart, stateAvg, removedRows }.
//   rows: [{ key, name, startDate, day, store, code, dl, state, matched,
//            ...totals, ...rateStats, training, combs }]
export function buildSixtyDayData({ employeeRoster, history, weeklyHistory, removed = {}, training = new Map(), combs = new Map(), now = Date.now() }) {
  const today = localTodayISO();
  // Latest day with sales on file, so "through" is honest when uploads lag.
  let latest = '';
  Object.values(history || {}).forEach(r => { if (r?.date && r.date <= today && r.date > latest && ((r.service || 0) + (r.retail || 0)) > 0) latest = r.date; });
  if (!latest) latest = today;
  const people = [];
  const removedRows = [];
  (employeeRoster?.employees || []).forEach(e => {
    const day = daysSinceStart(e.startDate, now);
    if (stylistStage(day) !== 'sixty') return;
    const key = normalizePersonName(e.name);
    if (removed[key]) { removedRows.push({ key, name: e.name, startDate: startISO(e.startDate), ...removed[key] }); return; }
    people.push({ key, name: e.name, startDate: startISO(e.startDate), day });
  });
  const windowStart = people.reduce((min, p) => (p.startDate && p.startDate < min ? p.startDate : min), addDaysISO(today, -(NEW_STYLIST_DAYS - 1)));
  const totals = personTotals(history, weeklyHistory, windowStart, today);
  const rows = people.map(p => {
    const t = totals.get(p.key);
    const code = t ? homeCode(t.codes) : null;
    const leader = code ? getLeaderForStoreCode(code) : null;
    const base = t || { sales: 0, colorSales: 0, retail: 0, bottles: 0, haircuts: 0, totalHours: 0, signatureS: 0, signatureSCount: 0, otherServices: 0, guests: 0, guestSales: 0, days: 0 };
    return {
      ...p, matched: !!t, code, store: code ? (STORE_CODE_TO_NAME[code] || `Store ${code}`) : null, dl: leader?.leaderName || null, state: code ? storeState(code) : null,
      sales: base.sales, colorSales: base.colorSales, retail: base.retail, bottles: base.bottles, haircuts: base.haircuts, totalHours: base.totalHours,
      signatureS: base.signatureS, signatureSCount: base.signatureSCount, otherServices: base.otherServices, days: base.days,
      ...rateStats(base),
      training: training.get(p.key) || null,
      combs: combs.get(p.key) || [],
    };
  });
  // State averages: last 60 days, everyone except the 60 Day Stylists (the
  // removed ones count as regular stylists, since leadership said they aren't new).
  const newKeys = new Set(people.map(p => p.key));
  const recent = windowStart === addDaysISO(today, -(NEW_STYLIST_DAYS - 1)) ? totals : personTotals(history, weeklyHistory, addDaysISO(today, -(NEW_STYLIST_DAYS - 1)), today);
  const pools = {};
  recent.forEach((t, key) => {
    if (newKeys.has(key) || (t.totalHours || 0) < MIN_COMPARE_HOURS) return;
    const st = storeState(homeCode(t.codes));
    if (!pools[st]) pools[st] = { people: 0, sales: 0, colorSales: 0, retail: 0, bottles: 0, haircuts: 0, totalHours: 0, signatureS: 0, signatureSCount: 0, otherServices: 0, guests: 0, guestSales: 0, days: 0 };
    const pool = pools[st];
    pool.people += 1;
    ['sales', 'colorSales', 'retail', 'bottles', 'haircuts', 'totalHours', 'signatureS', 'signatureSCount', 'otherServices', 'guests', 'guestSales', 'days'].forEach(k => { pool[k] += t[k] || 0; });
  });
  const stateAvg = {};
  Object.entries(pools).forEach(([st, pool]) => { stateAvg[st] = { people: pool.people, ...rateStats(pool) }; });
  return { rows, latest, windowStart, stateAvg, removedRows, compareStart: addDaysISO(today, -(NEW_STYLIST_DAYS - 1)) };
}

// The stats shown in a stylist's drop-down, grouped. `better`: 'up' = higher
// is better (everything here).
export const SIXTY_DETAIL_GROUPS = [
  {
    title: 'Per hour', items: [
      { key: 'tsth', label: 'Sales / hour (TSTH)', fmt: 'money2' },
      { key: 'cph', label: 'Cuts / hour (CPH)', fmt: 'num2' },
      { key: 'retailPerHour', label: 'Retail $ / hour', fmt: 'money2' },
      { key: 'colorPerHour', label: 'Color $ / hour', fmt: 'money2' },
      { key: 'bottlesPerHour', label: 'Bottles / hour', fmt: 'num2' },
    ],
  },
  {
    title: 'Per day worked', items: [
      { key: 'salesPerDay', label: 'Sales / day', fmt: 'money' },
      { key: 'cpd', label: 'Cuts / day (CPD)', fmt: 'num1' },
      { key: 'retailPerDay', label: 'Retail $ / day', fmt: 'money2' },
      { key: 'colorPerDay', label: 'Color $ / day', fmt: 'money2' },
      { key: 'bottlesPerDay', label: 'Bottles / day', fmt: 'num2' },
      { key: 'ssPerDay', label: 'Signature Services / day', fmt: 'num2' },
      { key: 'hoursPerDay', label: 'Hours / day', fmt: 'num1' },
    ],
  },
  {
    title: 'Per cut / ticket', items: [
      { key: 'avgTicket', label: 'Average ticket', fmt: 'money2' },
      { key: 'rpc', label: 'Retail per cut (RPC)', fmt: 'money2' },
      { key: 'cpc', label: 'Color per cut (CPC)', fmt: 'money2' },
      { key: 'opc', label: 'Other per cut (OPC)', fmt: 'money2' },
    ],
  },
];

export function fmtSixty(fmt, v) {
  if (v == null || !Number.isFinite(v)) return '—';
  if (fmt === 'money') return `$${Math.round(v).toLocaleString('en-US')}`;
  if (fmt === 'money2') return `$${v.toFixed(2)}`;
  if (fmt === 'num2') return v.toFixed(2);
  if (fmt === 'num1') return v.toFixed(1);
  return String(Math.round(v));
}

// Tilly's block (buildAIContext extraContext).
export function sixtyDayContext(data) {
  if (!data?.rows?.length) return '';
  const f = fmtSixty;
  const lines = [`60 DAY STYLISTS (the "60 Day Stylists" tab: everyone who started in the last 60 days, from the employee start-date list; days 61-90 get a blue "90 DAY STYLIST" tag instead). Numbers are each person's totals since they started, through ${data.latest}. Per day = per day actually worked. "HSA class" counts HSA, HSA Cert and Day 6 classes they did or signed up for. Compared with the average stylist in their state over the last 60 days (60 Day Stylists left out; pooled rates).`];
  Object.entries(data.stateAvg || {}).forEach(([st, a]) => lines.push(`${st} average stylist (${a.people} people): TSTH ${f('money2', a.tsth)}, CPH ${f('num2', a.cph)}, CPD ${f('num1', a.cpd)}, retail/day ${f('money2', a.retailPerDay)}, bottles/day ${f('num2', a.bottlesPerDay)}, avg ticket ${f('money2', a.avgTicket)}.`));
  data.rows.forEach(r => {
    const tr = r.training ? `${r.training.kind} ${r.training.status === 'done' ? 'taken' : 'signed up'} ${r.training.date}` : 'NO HSA / Day 6 class';
    const combs = r.combs.length ? `; comb forms: ${r.combs.map(c => `${c.color} ${c.date}${c.occurrence ? ` #${c.occurrence}` : ''}${c.done ? ' (step done)' : ''}`).join(', ')}` : '';
    lines.push(`${r.name}: day ${r.day + 1}, started ${r.startDate}, ${r.store || 'no sales/hours matched yet'}${r.dl ? ` (DL ${r.dl})` : ''}; ${f('num1', r.totalHours)} hrs over ${r.days} days; cuts ${Math.round(r.haircuts)}, CPH ${f('num2', r.cph)}, CPD ${f('num1', r.cpd)}, TSTH ${f('money2', r.tsth)}, retail ${f('money', r.retail)} (${Math.round(r.bottles)} bottles), color ${f('money', r.colorSales)}; ${tr}${combs}.`);
  });
  if (data.removedRows?.length) lines.push(`Taken off the 60 Day list by leadership: ${data.removedRows.map(r => r.name).join(', ')}.`);
  return `${lines.join('\n')}\n`;
}
