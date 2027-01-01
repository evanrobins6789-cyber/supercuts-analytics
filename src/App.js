import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { loadData, saveData, clearData, isConfigured, loadDataByPrefix, clearDataByPrefix, supabase, saveRemote, setDbToken } from './db';
import {
  parseStylistReport, parseEmployeeStartDates, parseManagerFile, parseMilestoneGoalFile, parseReviews, normalizeName,
  parseSalesAccrualFile, parseAttendanceHistoryFile, mergeSalesIntoHistory, mergeAttendanceIntoHistory, parseGiftCardFile, mergeGiftCardsIntoHistory, parseTipsFile, mergeTipsIntoHistory, parsePayRateFile,
  buildWeeklyRecord, mergeWeeklyIntoHistory, parseEmployeeAccessFile, parseMasterSalonListFile, parseHsaScheduleFile, downloadWorkbook, readWorkbookGrid,
  parseMasterManagerEmailsFile,
} from './parser';
import {
  getSession, setSession, clearSession, checkEligible, signUp, logIn, logOut, deleteAccount,
  loadScoped, loadScopedByPrefix, saveScoped, rosterList, rosterUpload, rosterResetPin, rosterSetPin, rosterUpdate, rosterLoginCounts,
  pointsBalance, pointsAllBalances, pointsTransactions, pointsDeleteTransaction, finalizeGoals,
  pointsListRewards, pointsSaveReward, pointsDeleteReward, pointsMarkFulfilled,
  leaseUploadUrl, leaseViewUrl, leaseDeleteFile, scanLeaseDates, storeRank, lpLoad, lpSave, emailSalonCheck, emailWorksheet, changeSalonCheckQuestion, salonCheckPhotoDelete, myNumbers, teamNumbers, payRatesLoad, payRatesUpload, couponStats,
  loadCombRequests, loadContactUs,
} from './auth';
import { combRequestContext } from './combRequests';
import ContactUsCard from './ContactUsCard';
import { contactDay, contactUsContext, contactUsFor } from './contactUs';
import TilliesNestTab from './TilliesNest';
import { NEST_OPEN, REWARD_IDEAS, STARTER_REWARDS, nestVisible } from './nestConfig';
import { SALON_CHECK_MAX_PHOTOS, activeChecklist, checklistItems, visitChecklist, scoreSalonCheck, salonCheckList, salonCheckPhotoPaths } from './salonCheck';
import { LP_RULES, parseLpSalesFile, parseLpAttendanceFile, parseLpRegisterFile, mergeLpDays, lpMonthPayload, analyzeLp, lpDefaultRange } from './lossPrevention';
import UtilitiesTab from './UtilitiesTab';
import { utilitiesContext, UTIL_SETTINGS_KEY } from './utilityBills';
import { ORDER_RULES, analyzeOrders, classifyOrderItem, isToolItem, NOT_SOLD_DAYS, halfMonthsBack, storeSpendVsBudget, orderBudgetPeriod } from './productOrders';
import { LEADER_ROSTER_SECTIONS as REAL_LEADER_ROSTER_SECTIONS, DIRECT_REPORTS, getLeaderForStoreCode as realGetLeaderForStoreCode } from './leaderRoster';
import { isPresenting, initPresenterMode, setPresenterMode, presenterView, fakeLeaderSections, fakePersonName, initViewAsDl, setViewAsDl, isWriteBlocked, PRESENTER_BLOCKED_ERROR } from './presenter';
import { filterPayload, filterDailyHistory } from './scopeFilter';
import { scUploadPhoto, useScPhotoUrls, ScPhotoStrip } from './photos';
import { getCodeForStoreName, STORE_CODE_TO_NAME, pickerStores } from './storeDirectory';
import { LEASE_STORE_CODE_TO_NAME, LEASE_INACTIVE_CODES, leaseStoreName, matchStoreCodeFromPath, extractTermDatesFromFilename } from './leaseStoreDirectory';
import { exportReviewsToPDF, exportPinListToPDF } from './reviewExport';
import { REVIEW_GROUPS, UNSORTED_KEY, NO_TEXT_KEY, reviewBucketKeys, reviewMatchesBucket, bucketLabel, bucketShortLabel, bucketColor, countBuckets, topBuckets, bucketLegendLines } from './reviewBuckets';
import {
  EMPTY_RANGE_TOTALS, addRangeInto, expandDateRangeDays, mergeEmployeesInto, finalizeEmployee,
  getRangeTotals, historyTotalsToReportShape, rollupRows, addDaysISO, isoWeekStart, getLastFullWeekRange, sortByMetric,
  shiftYearISO, getStoreCutsPerDay, cpdOf, avgTicketOf, computeStoreBudget,
  shiftMonthKey, salesGoalBreakdown, monthlyReference as sharedMonthlyReference, openDaysInRange, closedDaysInMonth,
} from './metrics';
import { BITMOJI_POOLS } from './bitmoji';
import { buildPayRows, topTsthRow, payPeriodFor, MIN_HOURS_FOR_TOP, buildRateLookup, haircutPriceFor } from './payTracker';
import { buildMyNumbers, pickOwnRecords, normalizePersonName, buildPeerStats, bestSellerStart } from './myNumbers';
import { buildPayBreakdown, buildCoaching } from './payCoach';
import { buildReputation, reputationContext } from './reputation';
import { TabMenu } from './TabMenu';
import { Popups, TutorialButton } from './Popups';
import WorksheetsTab, { worksheetDraftInfo, submitToAll } from './WorksheetsTab';
import SixtyDayTab from './SixtyDayTab';
import CombTab from './CombTab';
import ShearCheckSummaryView from './ShearCheckSummaryView';
import DataFeedbackBar, { DataFeedbackButton } from './DataFeedback';
import { NEW_STYLIST_DAYS, NINETY_DAY_STYLIST_DAYS, stylistStage, trainingStatusByName, combFormsByName, buildSixtyDayData, sixtyDayContext } from './sixtyDay';
import { combContext } from './combForms';
import { shearSummaryContext } from './shearCheckSummary';
import { worksheetsContext, getWorksheet } from './worksheets';
import { FocusStoresTab, focusStoresContext } from './focusStores';
import { SchedulingTab, parseShiftFile, mergeShiftMonth, analyzeSchedules, schedulingContext, lastWorkedDate, planSchedules, bookedContext } from './scheduling';
import { parseAppointmentsFile, classifyAppointments, mergeApptMonth, apptMonths, analyzeAppointments, appointmentsContext, lostForSchedules } from './appointments';
import { CouponsTab, couponsContext, couponPresets } from './coupons';
import { CollectiveGoalBars } from './CollectiveGoalBars';
import { FriendsWithScissorsWidget } from './friendsWithScissors';
import { MaintenanceRequestWidget, MaintenanceSetupTab } from './maintenance';
import { startPush, stopPush, sendPushNotification, PushSetupTab } from './push';
import { ScreensSetupTab, loadScreens, signageContext } from './signage';
import { loadHistoryFast, clearHistoryCache } from './historyLoader';
import { parseManagerListGrid, planManagerPromotions, PLAN_STATUS_LABELS } from './managerList';
import { collectiveGoal, goalPace, goalHeat, GIFT_CARD_GOAL_PERIODS, giftCardPeriodFor, giftCardPeriodGoal, periodThrough, periodPace } from './goalProgress';
import supercutsWordmarkWhite from './assets/branding/supercuts-wordmark-white.png';
import supercutsWordmarkBlue from './assets/branding/supercuts-wordmark-blue.png';
import gcRobinBadge from './assets/branding/gc-robin-badge.png';
import './App.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

// DL/Area Supervisor names come from the hardcoded roster file rather than
// loaded data, so presenter mode fakes them here (same name map as
// everything else, so e.g. an HSA sign-up's DL still matches the DL tab).
const leaderSections = () => (isPresenting() ? fakeLeaderSections(REAL_LEADER_ROSTER_SECTIONS) : REAL_LEADER_ROSTER_SECTIONS);
function getLeaderForStoreCode(code) {
  const info = realGetLeaderForStoreCode(code);
  return info && isPresenting() ? { ...info, leaderName: fakePersonName(info.leaderName) } : info;
}

// ─── Login ──────────────────────────────────────────────────────────────────
const ROLE_LABELS = { owner: 'Owner', district_leader: 'District Leader', manager: 'Manager', employee: 'Employee' };
const PIN_PATTERN = /^[a-zA-Z0-9]{5,}$/;

// Global PIN-only login, no username — opening the site offers a choice
// (Sign In / Create a Login), Sign In is just a PIN, and Create a Login is a
// two-step wizard: phone number (checked against the roster the owner
// uploaded) first, then a PIN is set. Because there's no username at login
// time, the PIN itself is what api/auth.js uses to find the account
// (scanning every registered employee's hashed PIN) — see HANDOFF.md for
// the trade-off that comes with that. Phone alone has to resolve to exactly
// one not-yet-registered account — api/auth.js rejects a phone shared by
// more than one such account (a handful of real people share a phone with
// someone else) rather than guessing, and sends them to the owner, who can
// set their PIN directly in Setup > Employee Access.
function LoginScreen({ onLoggedIn }) {
  const [mode, setMode] = useState('choice'); // 'choice' | 'signin' | 'create1' | 'create2'
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [signinPin, setSigninPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const goTo = next => { setMode(next); setErr(''); };

  const submitSignIn = async () => {
    setErr('');
    setBusy(true);
    const result = await logIn({ pin: signinPin });
    setBusy(false);
    if (!result.ok) { setErr(result.error); return; }
    const session = { token: result.token, name: result.name, role: result.role };
    onLoggedIn(session, setSession(session));
  };

  const submitStep1 = async () => {
    setErr('');
    setBusy(true);
    const result = await checkEligible({ phone });
    setBusy(false);
    if (!result.ok) { setErr(result.error); return; }
    goTo('create2');
  };

  const submitStep2 = async () => {
    setErr('');
    if (!PIN_PATTERN.test(pin)) { setErr('PIN must be at least 5 letters and/or numbers.'); return; }
    if (pin !== confirmPin) { setErr("PINs don't match."); return; }
    setBusy(true);
    const result = await signUp({ phone, pin });
    setBusy(false);
    if (!result.ok) { setErr(result.error); return; }
    const session = { token: result.token, name: result.name, role: result.role };
    onLoggedIn(session, setSession(session));
  };

  return (
    <div className="app">
      <div className="login-screen">
        <div className="password-gate login-card">
          <img src={supercutsWordmarkBlue} alt="Supercuts" className="login-wordmark" />
          {mode === 'choice' && (
            <>
              <img src={gcRobinBadge} alt="" className="login-robin-badge" />
              <p className="password-gate-title">🔒 Supercuts Metrics</p>
              <p className="password-gate-hint">Sign in with your PIN, or create a login if this is your first time.</p>
              <button className="btn-primary" onClick={() => goTo('signin')}>Sign In</button>
              <button className="btn-primary btn-secondary" onClick={() => goTo('create1')}>Create a Login</button>
            </>
          )}

          {mode === 'signin' && (
            <>
              <p className="password-gate-title">🔒 Sign In</p>
              <p className="password-gate-hint">Enter your PIN.</p>
              <input
                className="text-input" type="password" placeholder="PIN" value={signinPin} autoFocus
                onChange={e => setSigninPin(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') submitSignIn(); }}
              />
              <button className="btn-primary" onClick={submitSignIn} disabled={busy}>{busy ? '…' : 'Sign In'}</button>
              {err && <p className="password-error">{err}</p>}
              <p className="login-toggle">
                New here? <button type="button" className="link-btn" onClick={() => goTo('create1')}>Create a Login</button>
              </p>
            </>
          )}

          {mode === 'create1' && (
            <>
              <p className="password-gate-title">🔒 Create a Login</p>
              <p className="password-gate-hint">Enter the phone number you were given.</p>
              <input
                className="text-input" type="tel" placeholder="Phone number" value={phone} autoFocus
                onChange={e => setPhone(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') submitStep1(); }}
              />
              <button className="btn-primary" onClick={submitStep1} disabled={busy}>{busy ? '…' : 'Next'}</button>
              {err && <p className="password-error">{err}</p>}
              <p className="login-toggle">
                Already have a PIN? <button type="button" className="link-btn" onClick={() => goTo('signin')}>Sign In</button>
              </p>
            </>
          )}

          {mode === 'create2' && (
            <>
              <p className="password-gate-title">🔒 Create Your PIN</p>
              <p className="password-gate-hint">At least 5 letters and/or numbers. You'll use just this PIN to sign in from now on — no need to re-enter your employee code or phone number.</p>
              <input
                className="text-input" type="password" placeholder="New PIN" value={pin} autoFocus
                onChange={e => setPin(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') submitStep2(); }}
              />
              <input
                className="text-input" type="password" placeholder="Confirm PIN" value={confirmPin}
                onChange={e => setConfirmPin(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') submitStep2(); }}
              />
              <button className="btn-primary" onClick={submitStep2} disabled={busy}>{busy ? '…' : 'Create Login'}</button>
              {err && <p className="password-error">{err}</p>}
              <p className="login-toggle">
                <button type="button" className="link-btn" onClick={() => goTo('create1')}>Back</button>
              </p>
            </>
          )}
          <p className="login-privacy"><a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a></p>
        </div>
      </div>
    </div>
  );
}

// Warns then logs out after IDLE_LIMIT_MS with no mouse/keyboard/touch/scroll
// activity — worth having now that Sign In is a bare global PIN with no
// username to also match, on a device that might be shared in the salon.
// Resets on any activity, not a flat un-renewable session cap.
const IDLE_LIMIT_MS = 30 * 60 * 1000;
const IDLE_WARNING_MS = 60 * 1000;

function useIdleLogout(active, onTimeout) {
  const lastActivityRef = useRef(Date.now());
  const [warning, setWarning] = useState(false);

  useEffect(() => {
    if (!active) { setWarning(false); return; }
    const markActive = () => { lastActivityRef.current = Date.now(); setWarning(false); };
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(ev => window.addEventListener(ev, markActive, { passive: true }));
    markActive();

    const interval = setInterval(() => {
      const idleFor = Date.now() - lastActivityRef.current;
      if (idleFor >= IDLE_LIMIT_MS) onTimeout();
      else if (idleFor >= IDLE_LIMIT_MS - IDLE_WARNING_MS) setWarning(true);
    }, 5000);

    return () => {
      events.forEach(ev => window.removeEventListener(ev, markActive));
      clearInterval(interval);
    };
  }, [active, onTimeout]);

  return warning;
}

// ─── Bitmoji peeks — Homepage-only. One mascot at a time, hopping between a
// fixed set of named spots that are each anchored to a real widget's corner
// (never a free-floating page position) — see BITMOJI_PEEK_CORNERS below.
const BITMOJI_PEEK_CORNERS = {
  'bottom-right': { style: { right: -8, bottom: -10 }, hiddenT: 'translateY(65%) rotate(6deg)', shownT: 'translateY(20%) rotate(0deg)' },
  'bottom-left': { style: { left: -8, bottom: -10 }, hiddenT: 'translateY(65%) rotate(-6deg)', shownT: 'translateY(20%) rotate(0deg)' },
  'top-right': { style: { right: -8, top: -10 }, hiddenT: 'translateY(-65%) rotate(6deg)', shownT: 'translateY(-16%) rotate(0deg)' },
  'top-left': { style: { left: -8, top: -10 }, hiddenT: 'translateY(-65%) rotate(-6deg)', shownT: 'translateY(-16%) rotate(0deg)' },
};

// Drives ONE shared "which spot is active right now" state so only a single
// bitmoji is ever visible across the whole page — individual BitmojiPeek
// instances are dumb/controlled, just rendering whatever this says. Picks a
// different spot than last time so it visibly hops around rather than
// sitting still.
function useBitmojiCycler(slots, { visibleFor = 3800, minGap = 4500, maxGap = 11000 } = {}) {
  const [activeKey, setActiveKey] = useState(null);
  const [img, setImg] = useState(null);
  const lastKeyRef = useRef(null);

  useEffect(() => {
    let showTimer, hideTimer, cancelled = false;
    const scheduleNext = () => {
      const gap = minGap + Math.random() * (maxGap - minGap);
      showTimer = setTimeout(() => {
        if (cancelled) return;
        let next = slots[Math.floor(Math.random() * slots.length)];
        if (slots.length > 1) {
          while (next.key === lastKeyRef.current) next = slots[Math.floor(Math.random() * slots.length)];
        }
        lastKeyRef.current = next.key;
        const pool = BITMOJI_POOLS[next.pool] || BITMOJI_POOLS.all;
        setImg(pool[Math.floor(Math.random() * pool.length)]);
        setActiveKey(next.key);
        hideTimer = setTimeout(() => {
          if (cancelled) return;
          setActiveKey(null);
          scheduleNext();
        }, visibleFor);
      }, gap);
    };
    scheduleNext();
    return () => { cancelled = true; clearTimeout(showTimer); clearTimeout(hideTimer); };
  }, [slots, visibleFor, minGap, maxGap]);

  return { activeKey, img };
}

function BitmojiPeek({ img, active, corner = 'bottom-right', size = 72 }) {
  if (!img) return null;
  const c = BITMOJI_PEEK_CORNERS[corner] || BITMOJI_PEEK_CORNERS['bottom-right'];
  return (
    <img
      src={img} alt="" aria-hidden="true" className="bitmoji-peek"
      style={{ ...c.style, width: size, height: size, opacity: active ? 1 : 0, transform: active ? c.shownT : c.hiddenT }}
    />
  );
}

const fmt$ = n => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtInt = n => Number(n || 0).toLocaleString('en-US');
const fmtRate = n => (n == null || isNaN(n) ? '—' : `$${n.toFixed(2)}`);
const fmtNum = (n, d = 2) => (n == null || isNaN(n) ? '—' : Number(n).toFixed(d));
const fmtPct = n => (n == null || isNaN(n) ? '—' : `${(Number(n) * 100).toFixed(0)}%`);
// Compact $ for tight spaces (thermometer labels) — $45,231 -> "$45K"
const fmtCompact$ = n => {
  if (n == null || isNaN(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 10000) return `$${Math.round(n / 1000)}K`;
  if (abs >= 1000) return `$${(n / 1000).toFixed(1)}K`;
  return `$${Math.round(n)}`;
};
// Signature S shows as "count|$amount" everywhere it's a per-row/per-total
// figure (e.g. "8|$412") so a count and a dollar total are both visible at a
// glance without a second column.
const fmtSS = (count, amount) => `${fmtInt(count)}|${fmt$(amount)}`;

// ─── Date display — named months everywhere, instead of raw ISO numbers ────
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// "2026-05-14..." -> "May 14, 2026"
function fmtDateLong(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}
// "2026-05" -> "May 2026"
function fmtMonthLong(monthKey) {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}
// True if `iso` (a date or full timestamp) is within the last `days` days —
// used to badge recently-posted news as "New" on the Homepage carousel.
function isWithinDays(iso, days) {
  if (!iso) return false;
  const then = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (isNaN(then)) return false;
  return (Date.now() - then.getTime()) / 86400000 <= days;
}
// "2026-05-01" + "2026-05-07" -> "May 1 – May 7, 2026" (or across months/years, spells both out)
function fmtDateRangeLong(startISO, endISO) {
  if (!startISO || !endISO) return '';
  const [sy, sm, sd] = startISO.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = endISO.slice(0, 10).split('-').map(Number);
  if (!sy || !ey) return `${startISO} – ${endISO}`;
  const startPart = sy === ey ? `${MONTH_NAMES[sm - 1]} ${sd}` : `${MONTH_NAMES[sm - 1]} ${sd}, ${sy}`;
  return `${startPart} – ${MONTH_NAMES[em - 1]} ${ed}, ${ey}`;
}

// Store-level metrics shown on the Overview tab.
const STORE_METRICS = [
  { key: 'sales', label: 'Net Sales', fmt: fmt$ },
  { key: 'avgTicket', label: 'Avg Ticket', fmt: fmt$ },
  { key: 'tsth', label: 'TSTH', fmt: fmtRate },
  { key: 'totalHours', label: 'Total Hours', fmt: n => fmtNum(n, 0) },
  { key: 'colorSales', label: 'Color Sales', fmt: fmt$ },
  // Wrapped (not the bare `fmtNum` reference) because every caller here
  // renders `m.fmt(value, row)` — the shared 2-arg column convention every
  // metric in this list needs, since e.g. SS's fmt below reads `row` for the
  // count. fmtNum is the one formatter with a real 2nd param (`d`, decimal
  // places) — passed bare, that `row` object lands in `d` and
  // `Number(n).toFixed(row)` silently coerces to 0 decimals (1.08 -> "1").
  { key: 'cpc', label: 'CPC', fmt: n => fmtNum(n) },
  { key: 'retail', label: 'Retail', fmt: fmt$ },
  { key: 'rpc', label: 'RPC', fmt: n => fmtNum(n) },
  // "Other Services" — beard trims, waxes, shampoos, and anything else not
  // already captured by Color/Signature Service/the haircut itself. OPC
  // pairs with it the same way CPC pairs with Color Sales.
  { key: 'otherServices', label: 'Other Svcs', fmt: fmt$ },
  { key: 'opc', label: 'OPC', fmt: n => fmtNum(n) },
  { key: 'haircuts', label: 'Cuts', fmt: fmtInt },
  { key: 'cph', label: 'CPH', fmt: n => fmtNum(n, 2) },
  { key: 'signatureS', label: 'SS', fmt: (v, row) => fmtSS(row?.signatureSCount, v) },
];

// CPD (Cuts Per Day) — Overview tab only, deliberately NOT in STORE_METRICS
// (that list also drives the Homepage Top 10). Shown as "this period|same
// period last year", e.g. "34|33". Whole numbers, per the ask.
const fmtCPD = (cur, ly) => `${cur == null ? '—' : Math.round(cur)}|${ly == null ? '—' : Math.round(ly)}`;
const CPD_METRIC = { key: 'cpd', label: 'CPD', fmt: (v, row) => fmtCPD(v, row?.cpdLY) };
const OVERVIEW_METRICS = [...STORE_METRICS, CPD_METRIC];
// Overview tiles' change vs the same dates last year: how to print the raw
// difference for each metric (the % is computed the same way for all).
// Metrics not listed here (gift cards) get no comparison.
const YOY_DIFF_FMT = {
  sales: fmt$, avgTicket: fmtRate, tsth: fmtRate, totalHours: n => fmtInt(Math.round(n)),
  colorSales: fmt$, cpc: n => fmtNum(n), retail: fmt$, rpc: n => fmtNum(n),
  otherServices: fmt$, opc: n => fmtNum(n), haircuts: fmtInt, cph: n => fmtNum(n, 2),
  signatureS: fmt$, cpd: n => fmtNum(n, 1),
};
function yoyChange(key, cur, ly) {
  const fmt = YOY_DIFF_FMT[key];
  if (!fmt || cur == null || ly == null || !ly) return null;
  const diff = cur - ly;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  return {
    dir: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat',
    pct: `${sign}${Math.abs((diff / ly) * 100).toFixed(1)}%`,
    diff: `${sign}${fmt(Math.abs(diff))}`,
  };
}
// Cuts tile: what the change in cuts vs last year is worth in dollars —
// cuts gained/lost × this period's average ticket (sales ÷ guests, see
// avgTicketOf in metrics.js; it was sales ÷ cuts until 2026-11-30) for the same
// like-for-like stores the % compares. "gained"/"lost" in words so it reads
// at a glance next to the cut count.
function cutsValueChange(yoy) {
  const cur = yoy?.cur, ly = yoy?.ly;
  if (!cur || !ly || cur.haircuts == null || ly.haircuts == null || !cur.avgTicket) return null;
  const diff = cur.haircuts - ly.haircuts;
  if (!diff) return null;
  const dollars = Math.round(Math.abs(diff) * cur.avgTicket);
  return {
    dir: diff > 0 ? 'up' : 'down',
    text: `${diff > 0 ? '+' : '−'}${fmt$(dollars)} ${diff > 0 ? 'gained' : 'lost'}`,
    title: `${fmtInt(Math.abs(diff))} cuts ${diff > 0 ? 'more' : 'fewer'} than last year × ${fmtRate(cur.avgTicket)} average ticket this period`,
  };
}
// Gift card sales (not redemptions) — owner-only, so OverviewTab only adds
// this when it's handed gift card history (App passes it on the owner's
// login only). "count|$", same as SS.
const GIFT_CARD_METRIC = { key: 'giftCards', label: 'Gift Cards', fmt: (v, row) => fmtSS(row?.giftCardCount, v) };

// Employee-level metrics shown on Employees and within each Stores card.
const EMPLOYEE_METRICS = [
  { key: 'totalHours', label: 'Hours', fmt: n => fmtNum(n, 1) },
  { key: 'sales', label: 'Sales', fmt: fmt$ },
  { key: 'avgTicket', label: 'Avg Ticket', fmt: fmt$ },
  { key: 'colorSales', label: 'Color Sales', fmt: fmt$ },
  { key: 'retail', label: 'Retail', fmt: fmt$ },
  // See STORE_METRICS above — fmtNum wrapped for the same reason (this list
  // is rendered the same `m.fmt(value, row)` way).
  { key: 'cpc', label: 'CPC', fmt: n => fmtNum(n) },
  { key: 'rpc', label: 'RPC', fmt: n => fmtNum(n) },
  { key: 'otherServices', label: 'Other Svcs', fmt: fmt$ },
  { key: 'opc', label: 'OPC', fmt: n => fmtNum(n) },
  { key: 'tsth', label: 'TSTH', fmt: fmtRate },
  { key: 'haircuts', label: 'Cuts', fmt: fmtInt },
  { key: 'cph', label: 'CPH', fmt: n => fmtNum(n, 2) },
  { key: 'signatureS', label: 'SS', fmt: (v, row) => fmtSS(row?.signatureSCount, v) },
];

// Green when at/above goal, red when under — used everywhere a "vs Goal" cell renders.
function vsGoalClass(diff) { return diff == null ? '' : diff < 0 ? 'ledger-margin-neg' : 'ledger-margin-pos'; }

// TSTH of 54+ is green, under 54 is red — used everywhere a TSTH value renders.
const TSTH_TARGET = 54;
function tsthClass(value) { return value == null ? '' : value >= TSTH_TARGET ? 'tsth-good' : 'tsth-bad'; }

// Manager tagging — `managers` is a { storeCode: managerName } map the user
// maintains in Setup. Matched by normalized name against that store's
// employee rows so the MANAGER tag follows whoever's currently assigned,
// even if the manager's own sales/hours row is present or not that week.
function withManagerFlag(employees, managers, code) {
  const managerName = managers?.[code];
  if (!managerName) return employees;
  const target = normalizeName(managerName);
  return employees.map(e => ({ ...e, isManager: normalizeName(e.name) === target }));
}

// Sideways progress bar toward a Milestone (stretch) goal, with a tick mark
// showing where the Goal (the number they HAVE to hit) sits along the same
// bar, and the exact % off to the right — % is against Milestone specifically
// (not Goal), and is allowed to read over 100% rather than clamping the label
// once a store blows past its stretch target.
// `milestone` is the only required target — pass `goal` too when there's a
// separate "have to hit" number below the stretch target (shows as a tick
// mark on the bar); omit it for a single-target progress bar (Retail/Color).
// The milestone $ figure renders inside the bar itself (compact-formatted)
// so a summary row doesn't need its own separate "Milestone" column to show it.
function MilestoneThermometer({ actual, goal, milestone, fmt, compactFmt }) {
  if (milestone == null || milestone <= 0) return <span className="empty-note">—</span>;
  const format = fmt || fmt$;
  const compactFormat = compactFmt || fmtCompact$;
  const pct = actual != null ? (actual / milestone) * 100 : null;
  const fillPct = pct != null ? Math.max(0, Math.min(100, pct)) : 0;
  const goalPct = goal != null ? Math.max(0, Math.min(100, (goal / milestone) * 100)) : null;
  const status = pct == null ? 'none' : goal != null && actual < goal ? 'behind' : pct < 100 ? 'onpace' : 'hit';
  return (
    <div className="thermo-wrap">
      <div className="thermo-bar-col">
        <div className={`thermo-bar thermo-bar--${status}`}>
          <div className="thermo-fill" style={{ width: `${fillPct}%` }} />
          {goalPct != null && <div className="thermo-goal-tick" style={{ left: `${goalPct}%` }} title={`Goal: ${format(goal)}`} />}
        </div>
        <span className="thermo-milestone-label">of {compactFormat(milestone)}</span>
      </div>
      <span className="thermo-pct">{pct != null ? `${Math.round(pct)}%` : '—'}</span>
    </div>
  );
}

// Groups store rows (each needs a `code` and `name`) under their District
// Leader / Area Supervisor, in the roster's own order. Stores with no match
// in the roster land in a trailing "Unassigned" group instead of vanishing.
function groupStoresByLeader(storeRows) {
  const order = [];
  leaderSections().forEach(sec => sec.leaders.forEach(l => order.push({ name: l.name, role: sec.role })));

  const withLeader = storeRows.map(r => {
    const info = getLeaderForStoreCode(r.code);
    return { ...r, leaderName: info ? info.leaderName : 'Unassigned', role: info ? info.role : 'Unassigned' };
  });

  const byLeader = new Map();
  withLeader.forEach(r => {
    if (!byLeader.has(r.leaderName)) byLeader.set(r.leaderName, []);
    byLeader.get(r.leaderName).push(r);
  });

  const groups = order
    .map(o => ({ leaderName: o.name, role: o.role, stores: byLeader.get(o.name) || [] }))
    .filter(g => g.stores.length > 0);

  if (byLeader.has('Unassigned')) {
    groups.push({ leaderName: 'Unassigned', role: 'Unassigned', stores: byLeader.get('Unassigned') });
  }
  return groups;
}

// ─── Historical date-range querying (shared by Stores/Retail/Color/DL) ─────
// EMPTY_RANGE_TOTALS/addRangeInto/expandDateRangeDays/mergeEmployeesInto/
// finalizeEmployee/getRangeTotals/historyTotalsToReportShape all moved to
// ./metrics so api/leaderboard-email.js can compute the exact same numbers
// outside a browser, without a second copy of the dedup rules to drift.

// A `report` blob cached before CPH existed (e.g. sitting in Supabase from
// an old upload) won't have `.cph` on its stores/employees — it's baked in
// at parse time, not recomputed on load, unlike the historical/date-range
// paths above which always derive it fresh. Patch it in here so CPH shows
// up immediately rather than only after the next weekly upload.
// The live "current period" report is stored in Supabase as a fully
// pre-computed JSON blob (parsed once at upload time, then loaded as-is on
// every later page load) — so a derived field added to the parser after a
// report was last uploaded doesn't retroactively appear just because the
// client code changed; the stored blob still has the old shape until the
// next real re-upload. This patches a just-loaded report on the client to
// backfill any derived fields the parser has grown since it was last
// uploaded, so a metric added today doesn't sit blank until someone
// re-uploads this week's file. `cph` was the first field that needed this
// (hence the name); `otherServices`/`opc`/`avgTicket` (2026-09-02) reuse the
// same patch point rather than each inventing their own.
function ensureReportDerivedFields(report) {
  if (!report) return report;
  const emp = e => {
    // Legacy stored employees (pre-2026-09-02) may still carry the old
    // `otherNet` field name instead of `otherServices` — see parser.js's
    // rollup() comment for why it was renamed.
    const otherServices = e.otherServices ?? e.otherNet ?? 0;
    e.otherServices = otherServices;
    e.cph = e.totalHours > 0 ? e.haircuts / e.totalHours : null;
    e.avgTicket = e.haircuts > 0 ? e.sales / e.haircuts : null;
    // Per-employee OPC is the source file's own OPC column value directly
    // (same convention CPC/RPC already use at the employee level) — only
    // fall back to recomputing it if this employee predates that column
    // being parsed at all.
    if (e.opc == null) e.opc = e.haircuts > 0 ? otherServices / e.haircuts : null;
    return otherServices;
  };
  report.stores.forEach(s => {
    let totalOther = 0;
    s.employees.forEach(e => { totalOther += emp(e); });
    s.totals.otherServices = s.totals.otherServices ?? Math.round(totalOther * 100) / 100;
    s.totals.cph = s.totals.totalHours > 0 ? s.totals.haircuts / s.totals.totalHours : null;
    s.totals.avgTicket = s.totals.haircuts > 0 ? s.totals.sales / s.totals.haircuts : null;
    s.totals.opc = s.totals.haircuts > 0 ? s.totals.otherServices / s.totals.haircuts : null;
  });
  report.allEmployees = report.stores.flatMap(s => s.employees.map(e => ({ ...e, store: s.name })));
  const companyOther = report.stores.reduce((sum, s) => sum + (s.totals.otherServices || 0), 0);
  report.companyTotals.otherServices = report.companyTotals.otherServices ?? Math.round(companyOther * 100) / 100;
  report.companyTotals.cph = report.companyTotals.totalHours > 0 ? report.companyTotals.haircuts / report.companyTotals.totalHours : null;
  report.companyTotals.avgTicket = report.companyTotals.haircuts > 0 ? report.companyTotals.sales / report.companyTotals.haircuts : null;
  report.companyTotals.opc = report.companyTotals.haircuts > 0 ? report.companyTotals.otherServices / report.companyTotals.haircuts : null;
  return report;
}

// Default "current period" once there's no live weekly Stylist Report upload
// to anchor on — month-to-date (the 1st through today), fed by
// Sales-Accrual/Attendance historical imports instead. Used by every main
// tab's `usingDefaultRange` fallback, and by Tilly's mirrored context, so
// opening a tab never requires manually picking a date range first.
//
// The end is the latest day with uploaded data, not today: a day's numbers
// are uploaded after the stores close, so until then "today" has nothing in
// it, and every same-dates-last-year comparison (shiftYearISO of this end)
// would count a full day last year against an empty day this year. The App
// sets latestDataISO from history on every render (setLatestDataDate) before
// any tab renders. Dates are local, not toISOString (UTC), which reads as
// tomorrow from ~7–8pm Eastern on.
let latestDataISO = null;
const localISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function setLatestDataDate(history, weeklyHistory) {
  let max = null;
  Object.values(history || {}).forEach(r => {
    // Sales or cuts, not hours alone: Attendance by itself isn't a finished day.
    if (r?.date && (r.service || r.retail || r.haircuts) && (!max || r.date > max)) max = r.date;
  });
  Object.values(weeklyHistory || {}).forEach(w => { if (w?.endDate && (!max || w.endDate > max)) max = w.endDate; });
  latestDataISO = max;
}
function getCurrentMonthRange() {
  const now = new Date();
  const start = localISO(new Date(now.getFullYear(), now.getMonth(), 1));
  const today = localISO(now);
  let end = latestDataISO && latestDataISO < today ? latestDataISO : today;
  // Nothing uploaded yet this month (e.g. the 1st, before close): a one-day
  // range on the 1st, which has no data, so tabs show empty and the
  // last-year comparison hides itself (it needs stores with data both years).
  if (end < start) end = start;
  return { start, end };
}

// This Mon–Sun week (the Weekly tab's weeks) through the latest day with
// data, like getCurrentMonthRange.
function getCurrentWeekRange() {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  let start = localISO(monday);
  const today = localISO(now);
  let end = latestDataISO && latestDataISO < today ? latestDataISO : today;
  // Nothing uploaded yet this week (a Monday before the first upload): show
  // the latest week that has data instead of an empty day.
  if (end < start) {
    const d = new Date(`${end}T12:00:00`);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    start = localISO(d);
  }
  return { start, end };
}

// Company-level CPD = average per store per day (total cuts ÷ total
// store-days), so it reads on the same scale as a single store's CPD.
function companyCpd(byStore, codes) {
  let cuts = 0, days = 0;
  codes.forEach(c => { const e = byStore?.[c]; if (e) { cuts += e.cuts; days += e.days; } });
  return days > 0 ? cuts / days : null;
}

// The Budgets tab's period, not the same as month-to-date — budgets recompute
// twice a month rather than accumulating all month long. From the 1st through
// the 15th, budgets are set from the PREVIOUS month's 16th-through-end sales
// (that half-month just closed and hasn't been budgeted from yet). From the
// 16th through month-end, budgets are set from THIS month's 1st-through-15th
// sales instead. Either way it's always the most recently *completed*
// half-month, same "look back at what just finished" idea as
// getLastFullWeekRange, just on a half-month cadence instead of weekly.
function getCurrentBudgetPeriodRange() {
  const now = new Date();
  const toISO = d => d.toISOString().slice(0, 10);
  if (now.getDate() >= 16) {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 15);
    return { start: toISO(start), end: toISO(end) };
  }
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 16);
  const end = new Date(now.getFullYear(), now.getMonth(), 0); // day 0 = last day of the previous month
  return { start: toISO(start), end: toISO(end) };
}

// A live `report` object never expires on its own — it's whatever Stylist
// Report was last uploaded, however long ago, and Supabase just keeps
// serving it. A weekly report is only ever meant to represent about a
// week, so once its own end date is more than ~10 days stale, treat it as
// absent and fall back to the historical (Sales-Accrual/Attendance) path
// instead of silently showing an increasingly out-of-date snapshot forever
// once someone stops uploading new ones. The live report format also never
// carried Signature S at all (no item-level detail in that export), which
// is what made a stale-but-still-"present" report look like SS was stuck
// at $0 even once real Signature S data existed in history.
const REPORT_STALE_AFTER_DAYS = 10;
function isReportStale(report) {
  if (!report || !report.endDateISO) return true;
  const daysSince = (Date.now() - new Date(report.endDateISO + 'T00:00:00').getTime()) / 86400000;
  return daysSince > REPORT_STALE_AFTER_DAYS;
}

// Employee-name-mention matching (Reviews tab, Homepage shoutouts) and
// "which store is this person at" lookups (Employees tab's New Hires sort) all used to
// read report.stores[].employees directly — fine while a live report existed,
// but that roster goes stale exactly like everything else about `report`
// once uploads stop. This gives the same {code: [{name}, ...]} shape sourced
// from Sales-Accrual/Attendance instead, using a trailing window (not just
// this week) since the point here is "who works here at all", not a
// financial total — a wider window catches someone who didn't happen to
// have a sale this specific week.
const EMPLOYEE_ROSTER_LOOKBACK_DAYS = 90;
function getEmployeesByStoreFromHistory(history, weeklyHistory) {
  const end = new Date().toISOString().slice(0, 10);
  const start = new Date(Date.now() - EMPLOYEE_ROSTER_LOOKBACK_DAYS * 86400000).toISOString().slice(0, 10);
  const totals = getRangeTotals(history, weeklyHistory, start, end);
  const map = {};
  // Full finalized employee records (name + sales/color/retail/hours/etc,
  // same shape report.allEmployees entries have) — mention-matching only
  // ever reads .name, but the Employees tab's New Hires fallback needs the
  // real metrics too, so keep everything rather than stripping to name-only.
  Object.entries(totals).forEach(([code, t]) => { map[code] = t.employees || []; });
  return map;
}

function DateRangeBar({ start, end, onChange }) {
  const applyCurrentMonth = () => { const r = getCurrentMonthRange(); onChange(r.start, r.end); };
  const applyCurrentWeek = () => { const r = getCurrentWeekRange(); onChange(r.start, r.end); };
  return (
    <div className="date-range-bar">
      <span className="date-range-label">Date range:</span>
      <input type="date" className="date-range-input" value={start || ''} onChange={e => onChange(e.target.value || null, end)} />
      <span className="date-range-to">to</span>
      <input type="date" className="date-range-input" value={end || ''} onChange={e => onChange(start, e.target.value || null)} />
      <button className="date-range-quick-btn" onClick={applyCurrentWeek}>Current Week</button>
      <button className="date-range-quick-btn" onClick={applyCurrentMonth}>Current Month</button>
      {(start || end) && (
        <button className="btn-ghost date-range-clear" onClick={() => onChange(null, null)}>Clear — use current report</button>
      )}
      {(start && end) && <span className="date-range-note">Showing historical data for this range. Employee-level detail is included wherever your Sales-Accrual/Attendance imports cover these dates.</span>}
    </div>
  );
}

// ─── Search ─────────────────────────────────────────────────────────────────
function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="search-box">
      <span className="search-icon">⌕</span>
      <input
        type="text" value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} className="search-input"
      />
      {value && <button className="search-clear" onClick={() => onChange('')}>×</button>}
    </div>
  );
}

// ─── Leaderboard (signature element) ───────────────────────────────────────
function Leaderboard({ rows, metric, formatter, title, count = 8, order = 'desc' }) {
  const ranked = useMemo(() => sortByMetric(rows, metric, order).slice(0, count), [rows, metric, count, order]);
  const maxVal = Math.max(...ranked.map(s => Math.abs(s[metric] || 0)), 1);
  const medalClass = i => {
    if (order !== 'desc') return 'rank-plain';
    return i === 0 ? 'rank-gold' : i === 1 ? 'rank-silver' : i === 2 ? 'rank-bronze' : 'rank-plain';
  };

  return (
    <div className="leaderboard">
      <p className="leaderboard-title">{title}</p>
      {ranked.map((s, i) => (
        <div className="leaderboard-row" key={s.name}>
          <div className={`rank-badge ${medalClass(i)}`}>{i + 1}</div>
          <div className="leaderboard-body">
            <div className="leaderboard-row-head">
              <span className="leaderboard-name">{s.name}<HundredDayTag name={String(s.name).split(' · ')[0]} /></span>
              <span className="leaderboard-value">{formatter(s[metric], s)}</span>
            </div>
            <div className="leaderboard-bar-track">
              <div className="leaderboard-bar-fill" style={{ width: `${Math.max(4, (Math.abs(s[metric] || 0) / maxVal) * 100)}%` }} />
            </div>
          </div>
        </div>
      ))}
      {!ranked.length && <p className="empty-note">No results.</p>}
    </div>
  );
}

// Manager-only stand-in for Top 10 / Bottom 10 on the Overview tab: their
// store plus the 5 stores directly above and below it, numbered by real
// company-wide rank. Rows come from api/store-rank.js, since a manager's
// own data never includes other stores' numbers.
function RankWindow({ rows, storeCount, formatter, title }) {
  const maxVal = Math.max(...rows.map(s => Math.abs(s.value || 0)), 1);
  const mine = rows.find(r => r.isMine);
  return (
    <div className="leaderboard rank-window">
      <p className="leaderboard-title">{title}</p>
      {mine && <p className="rank-window-sub">{mine.name} is #{mine.rank} of {storeCount} stores company-wide</p>}
      {rows.map(s => (
        <div className={`leaderboard-row ${s.isMine ? 'leaderboard-row--mine' : ''}`} key={s.code}>
          <div className="rank-badge">{s.rank}</div>
          <div className="leaderboard-body">
            <div className="leaderboard-row-head">
              <span className="leaderboard-name">{s.name}{s.isMine ? ' (you)' : ''}</span>
              <span className="leaderboard-value">{formatter(s.value, s)}</span>
            </div>
            <div className="leaderboard-bar-track">
              <div className="leaderboard-bar-fill" style={{ width: `${Math.max(4, (Math.abs(s.value || 0) / maxVal) * 100)}%` }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Upload ─────────────────────────────────────────────────────────────────
function UploadSlot({ id, title, hint, fileInfo, uploading, onFile }) {
  return (
    <label htmlFor={id} className={`upload-slot ${fileInfo ? 'upload-slot--filled' : ''}`}>
      <input
        id={id} type="file" accept=".xlsx,.xls,.csv"
        onChange={e => { if (e.target.files[0]) onFile(e.target.files[0]); e.target.value = ''; }}
        style={{ display: 'none' }}
      />
      <div className="upload-slot-icon">{uploading ? <span className="spinner small" /> : (fileInfo ? '✓' : '+')}</div>
      <div className="upload-slot-body">
        <p className="upload-slot-title">{title}</p>
        {fileInfo ? (
          <>
            <p className="upload-slot-file">{fileInfo.fileName}</p>
            <p className="upload-slot-sub">{fileInfo.sub}</p>
            <span className="upload-slot-replace">Replace file</span>
          </>
        ) : (
          <p className="upload-slot-hint">{hint}</p>
        )}
      </div>
    </label>
  );
}

function UploadTab({ report, uploading, onFile, onClear, employeeRoster, uploadingRoster, onRosterFile, onClearRoster, reviews, uploadingReviews, onReviewsFile, onClearReviews }) {
  return (
    <div className="tab-content">
      <UploadSlot
        id="weekly-report-file" title="Stylist Report" hint="Upload this week's store + stylist export"
        fileInfo={report ? { fileName: report.fileName, sub: `${report.storeCount} stores · ${report.employeeCount} employees · ${fmt$(report.companyTotals.sales)} total sales` } : null}
        uploading={uploading}
        onFile={onFile}
      />
      {report && <button className="btn-ghost btn-danger" onClick={onClear}>Clear stylist report</button>}

      <UploadSlot
        id="employee-start-file" title="Employee Start Dates" hint="Upload the employee name + start date export"
        fileInfo={employeeRoster ? { fileName: employeeRoster.fileName, sub: `${employeeRoster.employees.length} employees on file` } : null}
        uploading={uploadingRoster}
        onFile={onRosterFile}
      />
      {employeeRoster && <button className="btn-ghost btn-danger" onClick={onClearRoster}>Clear start-date list</button>}

      <UploadSlot
        id="reviews-file" title="Reviews Export" hint="Upload the reviews export (CSV)"
        fileInfo={reviews ? { fileName: reviews.fileName, sub: `${reviews.reviews.length} reviews on file` } : null}
        uploading={uploadingReviews}
        onFile={onReviewsFile}
      />
      {reviews && <button className="btn-ghost btn-danger" onClick={onClearReviews}>Clear reviews</button>}
    </div>
  );
}

// ─── Homepage ───────────────────────────────────────────────────────────────
// Advances `index` every `intervalMs`, wrapping around; pass `paused` to
// freeze it (e.g. on hover). Returns a setter too so dots/nav can jump
// directly. Shared by the core-values hero and the review spotlight so both
// auto-advancing widgets stay in sync with one implementation.
function useCarousel(length, intervalMs, paused = false) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (paused || length <= 1) return undefined;
    const id = setInterval(() => setIndex(i => (i + 1) % length), intervalMs);
    return () => clearInterval(id);
  }, [length, intervalMs, paused]);
  useEffect(() => { if (index >= length && length > 0) setIndex(0); }, [length, index]);
  return [index, setIndex];
}

// ─── Homepage — Top 10 widgets ─────────────────────────────────────────────
// Paints a plain white rect behind the chart on every frame — a chart.js
// canvas is transparent by default, so without this the exported PNG has no
// background and looks broken when dropped into a dark Slack/email client.
const homepagePngBg = {
  id: 'homepagePngBg',
  beforeDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, chart.width, chart.height);
    ctx.restore();
  },
};

const TOP_TEN_METRICS = [
  { key: 'retail', label: 'Retail', emoji: '🛍️', color: '#2E7D4F' },
  { key: 'colorSales', label: 'Color Sales', emoji: '🎨', color: '#9B2E2E' },
  { key: 'cph', label: 'CPH', emoji: '✂️', color: '#1F3A63' },
  { key: 'tsth', label: 'TSTH', emoji: '⭐', color: '#C9A227' },
];

// One store-per-bar leaderboard chart. Single series (one metric) so no
// legend box is needed — the title already says what's plotted; the top 3
// bars get a medal emoji baked into their label for a little personality.
// `rankWindow` (manager logins): rows already ranked by api/store-rank.js —
// the manager's store plus the 5 above and below, each with its real
// company-wide `rank` — drawn in that order with "#rank" labels and the
// other stores' bars faded so the manager's own bar stands out.
function TopTenChart({ title, emoji, rows, metricKey, formatter, color, rankWindow }) {
  const chartRef = useRef(null);
  const ranked = useMemo(
    () => rankWindow || sortByMetric(rows, metricKey, 'desc').filter(r => r[metricKey] != null).slice(0, 10),
    [rows, metricKey, rankWindow]
  );
  const medal = i => {
    const place = rankWindow ? ranked[i].rank - 1 : i;
    const m = place === 0 ? '🥇 ' : place === 1 ? '🥈 ' : place === 2 ? '🥉 ' : '';
    return rankWindow ? `${m}#${ranked[i].rank} ` : m;
  };
  // Employee rows carry a `store` field (store rows don't) — same person's
  // name can legitimately appear more than once in an Employees ranking (a
  // District Leader or multi-store manager who also shows up as a stylist
  // at more than one of their own stores), so the store name is appended
  // whenever it's there to tell those rows apart.
  // Chart labels are canvas text, so a focus stylist gets a star, not the tag.
  const isFocus = useIsFocusStylist();
  const rowLabel = r => (r.store ? `${r.name}${isFocus(r.name) ? ' ★' : ''} (${r.store})` : `${r.name}${r.isMine ? ' (you)' : ''}`);

  const data = useMemo(() => ({
    labels: ranked.map((r, i) => `${medal(i)}${rowLabel(r)}`),
    datasets: [{
      data: ranked.map(r => r[metricKey] || 0),
      backgroundColor: rankWindow ? ranked.map(r => (r.isMine ? color : `${color}55`)) : color,
      borderRadius: 4, barThickness: 18, maxBarThickness: 20,
    }],
  }), [ranked, metricKey, color, rankWindow]);

  // Draws the value at the tip of each bar (bar → value at the tip) in ink
  // color, never the series color — the layout.padding.right below reserves
  // room for it so it's never clipped even when a bar reaches the max.
  const valueLabelPlugin = useMemo(() => ({
    id: `value-label-${metricKey}`,
    afterDatasetsDraw(chart) {
      const meta = chart.getDatasetMeta(0);
      const { ctx } = chart;
      ctx.save();
      ctx.font = "600 11px 'IBM Plex Mono', monospace";
      ctx.fillStyle = '#142A4A';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      meta.data.forEach((bar, i) => {
        const val = ranked[i]?.[metricKey];
        if (val == null) return;
        ctx.fillText(formatter(val), bar.x + 6, bar.y);
      });
      ctx.restore();
    },
  }), [ranked, metricKey, formatter]);

  const options = useMemo(() => ({
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { right: 52 } },
    animation: { duration: 650, easing: 'easeOutQuart' },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#142A4A', titleColor: '#fff', bodyColor: '#fff',
        titleFont: { family: 'Inter', size: 12, weight: '600' }, bodyFont: { family: 'IBM Plex Mono', size: 12 },
        padding: 10, cornerRadius: 8, displayColors: false,
        callbacks: {
          title: items => { const r = ranked[items[0].dataIndex]; return r ? rowLabel(r) : ''; },
          label: item => formatter(item.raw),
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: '#E1E7ED' }, border: { display: false },
        ticks: { font: { family: 'IBM Plex Mono', size: 10 }, color: '#5A6B80', callback: v => formatter(v) },
      },
      y: {
        grid: { display: false }, border: { display: false },
        ticks: { font: { family: 'Inter', size: 11.5 }, color: '#142A4A' },
      },
    },
  }), [ranked, formatter]);

  const handleExport = () => {
    const chart = chartRef.current;
    if (!chart) return;
    const url = chart.toBase64Image('image/png', 1);
    const a = document.createElement('a');
    a.href = url;
    a.download = `top10-${title.replace(/\s+/g, '-').toLowerCase()}.png`;
    a.click();
  };

  return (
    <div className="homepage-widget">
      <div className="homepage-widget-head">
        <p className="homepage-widget-title">{emoji} {rankWindow ? 'Your Rank' : 'Top 10'} — {title}</p>
        <button className="homepage-export-btn" onClick={handleExport} disabled={!ranked.length}>⬇ PNG</button>
      </div>
      {ranked.length ? (
        <div className="homepage-widget-chart">
          <Bar ref={chartRef} data={data} options={options} plugins={[homepagePngBg, valueLabelPlugin]} />
        </div>
      ) : <p className="empty-note">No data yet.</p>}
    </div>
  );
}

const genId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// Auto-assigned when a group is first used — cycled by position so groups
// stay visually distinct without anyone having to hand-pick a color.
const NEWS_GROUP_PALETTE = ['#C23B3B', '#1F3A63', '#2E7D4F', '#C9A227', '#6B4FA0', '#2B8A9E'];
const NEWS_GROUP_EMOJI = ['📣', '🎉', '📌', '🚀', '⭐', '🧩', '🔥', '💡'];

// Reads an uploaded image, downscales it to a reasonable header-banner size,
// and re-encodes as a JPEG data URL — a phone photo can be several MB, and
// these get stored inline in the same Supabase jsonb payload as everything
// else, so an unresized image would bloat every load/save. maxDim 960 / 0.72
// quality lands most photos in the tens-of-KB range, plenty for a banner.
function readImageAsDataURL(file, maxDim = 960, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not read this image — try a different file.'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read the image file.'));
    reader.readAsDataURL(file);
  });
}

function ImageUploadField({ value, onChange, label, onError }) {
  const [busy, setBusy] = useState(false);
  const handleFile = async file => {
    setBusy(true);
    try {
      onChange(await readImageAsDataURL(file));
    } catch (err) {
      if (onError) onError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="homepage-image-field">
      <label className="homepage-image-upload">
        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { if (e.target.files[0]) handleFile(e.target.files[0]); e.target.value = ''; }} />
        {busy ? <span className="spinner small" /> : (value ? '🖼 Replace image' : `🖼 ${label}`)}
      </label>
      {value && (
        <div className="homepage-image-preview-wrap">
          <img className="homepage-image-preview" src={value} alt="" />
          <button type="button" className="homepage-delete-btn" onClick={() => onChange(null)} title="Remove image">✕</button>
        </div>
      )}
    </div>
  );
}

// Reads an uploaded PDF as a data URL for inline storage — same jsonb-blob
// approach as header images, but no re-encoding is possible for a PDF, so a
// size cap stands in for the downscaling images get (keeps a single
// long-lived news row from ballooning as posts accumulate).
const NEWS_PDF_MAX_MB = 8;
function readPdfAsDataURL(file, maxSizeMB = NEWS_PDF_MAX_MB) {
  return new Promise((resolve, reject) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      reject(new Error('Please choose a PDF file.'));
      return;
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      reject(new Error(`That PDF is ${(file.size / (1024 * 1024)).toFixed(1)}MB — please keep attachments under ${maxSizeMB}MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => resolve({ id: genId(), dataUrl: ev.target.result, name: file.name, sizeKB: Math.round(file.size / 1024) });
    reader.onerror = () => reject(new Error('Failed to read the PDF file.'));
    reader.readAsDataURL(file);
  });
}

// Combined cap across all of one post's PDFs. They're stored in their own
// pieces (see saveNews), but every viewer still loads every post's PDFs.
const NEWS_PDF_TOTAL_MAX_MB = 16;

// A post's attachments as a list. Posts saved before multi-PDF support carry
// a single `pdf` object instead of `pdfs` — still read here, so they keep
// working without a data migration (the next edit rewrites them as `pdfs`).
function getNewsPdfs(post) {
  if (!post) return [];
  if (Array.isArray(post.pdfs)) return post.pdfs;
  return post.pdf ? [post.pdf] : [];
}

// ─── News PDF storage ───────────────────────────────────────────────────────
// PDFs used to live inline in the single `homepage_news` row, so every post/
// edit/delete re-sent every PDF ever attached — at ~5MB that row started
// hitting Postgres's statement timeout on save (2026-10-02). Each PDF's data
// URL is now split into ~1.5MB pieces, one `homepage_news_pdf_<id>_<n>` row
// each (tested: a ~3MB row upserts in under 2s, an incompressible 16MB one
// times out). `homepage_news` itself only keeps `{ id, name, sizeKB, chunks }`.
// In memory, posts still carry `dataUrl` on each PDF (re-attached on load),
// so the composer/viewer code is unchanged — only persistence strips it.
const NEWS_PDF_PREFIX = 'homepage_news_pdf_';
const NEWS_PDF_CHUNK_CHARS = 1.5 * 1024 * 1024;
// PDF ids whose pieces are confirmed in Supabase — those are never re-sent.
const savedNewsPdfIds = new Set();

// Gives every PDF a stable id (legacy inline PDFs never had one) so a PDF is
// only ever uploaded once no matter how many times its post gets re-saved.
function withNewsPdfIds(posts) {
  return posts.map(post => {
    const pdfs = getNewsPdfs(post);
    if (!pdfs.length || pdfs.every(p => p.id)) return post;
    const { pdf: _legacy, ...rest } = post;
    return { ...rest, pdfs: pdfs.map((p, i) => (p.id ? p : { ...p, id: `legacy${post.id}x${i}` })) };
  });
}

// PDFs load only when a post is opened (2026-11-23; they used to all download
// at every login, ~23 MB). Pieces are fetched one request at a time (each is
// up to 1.5 MB, so batching them could pass Vercel's 4.5 MB response cap) and
// kept in memory for the rest of the visit.
const newsPdfCache = new Map(); // pdf id -> data URL
async function loadNewsPdf(pdf) {
  if (pdf.dataUrl) return pdf.dataUrl;
  if (!pdf.id || !pdf.chunks) return null;
  if (newsPdfCache.has(pdf.id)) return newsPdfCache.get(pdf.id);
  const parts = [];
  for (let i = 0; i < pdf.chunks; i++) {
    const r = await loadData(`${NEWS_PDF_PREFIX}${pdf.id}_${i}`);
    if (typeof r.data !== 'string') return null;
    parts.push(r.data);
  }
  const url = parts.join('');
  newsPdfCache.set(pdf.id, url);
  return url;
}

// PDF id -> piece count for every PDF in the last loaded/saved post list.
// When a save drops a PDF (its post or the PDF was deleted), its pieces are
// deleted too; before 2026-11-23 they were left behind (12.6 MB of orphans
// were purged by hand that day).
const knownNewsPdfs = new Map();
function rememberNewsPdfs(posts) {
  knownNewsPdfs.clear();
  (posts || []).forEach(post => getNewsPdfs(post).forEach(p => { if (p.id && p.chunks) knownNewsPdfs.set(p.id, p.chunks); }));
}
async function deleteDroppedNewsPdfs(slim) {
  const kept = new Set(slim.flatMap(post => getNewsPdfs(post).map(p => p.id)));
  for (const [id, chunks] of [...knownNewsPdfs]) {
    if (kept.has(id)) continue;
    for (let i = 0; i < chunks; i++) await clearData(`${NEWS_PDF_PREFIX}${id}_${i}`);
    savedNewsPdfIds.delete(id);
    newsPdfCache.delete(id);
  }
  rememberNewsPdfs(slim);
}

function NewsPdfView({ pdf }) {
  const [url, setUrl] = useState(() => pdf.dataUrl || newsPdfCache.get(pdf.id) || null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (url) return undefined;
    let off = false;
    loadNewsPdf(pdf).then(u => { if (off) return; if (u) setUrl(u); else setFailed(true); });
    return () => { off = true; };
  }, [pdf, url]);
  if (url) {
    return (
      <>
        <iframe className="news-post-pdf-frame" src={url} title={pdf.name} />
        <a className="news-post-pdf-link" href={url} download={pdf.name}>⬇ Download {pdf.name}</a>
      </>
    );
  }
  return <p className="news-post-text">📄 {failed ? `${pdf.name} couldn’t be loaded — try refreshing the page.` : `Loading ${pdf.name}…`}</p>;
}

// Drop-in for saveData('homepage_news', posts): uploads any PDF not yet in
// Supabase as its own pieces first, then saves the slim post list. If a piece
// fails, the post list isn't saved, so it never references a missing PDF.
// Queued so a slow save (uploading PDF pieces) can't finish after a later
// one and overwrite it with an older post list.
let newsSaveQueue = Promise.resolve();
function saveNews(posts) {
  const run = newsSaveQueue.then(() => saveNewsNow(posts));
  newsSaveQueue = run.catch(() => {});
  return run;
}
async function saveNewsNow(posts) {
  const slim = [];
  for (const post of withNewsPdfIds(posts)) {
    if (!Array.isArray(post.pdfs)) { slim.push(post); continue; }
    const pdfs = [];
    for (const p of post.pdfs) {
      if (!p.dataUrl) { pdfs.push(p); continue; } // never loaded — keep its stored pieces as-is
      const chunks = Math.max(1, Math.ceil(p.dataUrl.length / NEWS_PDF_CHUNK_CHARS));
      if (!savedNewsPdfIds.has(p.id)) {
        for (let i = 0; i < chunks; i++) {
          const result = await saveData(`${NEWS_PDF_PREFIX}${p.id}_${i}`, p.dataUrl.slice(i * NEWS_PDF_CHUNK_CHARS, (i + 1) * NEWS_PDF_CHUNK_CHARS));
          if (!result.ok) return { ok: false, error: `PDF "${p.name}": ${result.error}` };
        }
        savedNewsPdfIds.add(p.id);
      }
      pdfs.push({ id: p.id, name: p.name, sizeKB: p.sizeKB, chunks });
    }
    slim.push({ ...post, pdfs });
  }
  const res = await saveData('homepage_news', slim);
  if (res.ok) await deleteDroppedNewsPdfs(slim);
  return res;
}

function newsPdfBadge(post) {
  const n = getNewsPdfs(post).length;
  if (!n) return undefined;
  return n === 1 ? '📄 PDF' : `📄 ${n} PDFs`;
}

function PdfUploadField({ value, onChange, onError }) {
  const [busy, setBusy] = useState(false);
  const pdfs = value || [];
  const handleFiles = async files => {
    setBusy(true);
    const added = [];
    let totalKB = pdfs.reduce((sum, p) => sum + (p.sizeKB || 0), 0);
    try {
      for (const file of files) {
        try {
          const pdf = await readPdfAsDataURL(file);
          if (totalKB + pdf.sizeKB > NEWS_PDF_TOTAL_MAX_MB * 1024) {
            throw new Error(`Skipped ${file.name} — a post's PDFs can total at most ${NEWS_PDF_TOTAL_MAX_MB}MB.`);
          }
          totalKB += pdf.sizeKB;
          added.push(pdf);
        } catch (err) {
          if (onError) onError(err.message);
        }
      }
      if (added.length) onChange([...pdfs, ...added]);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="homepage-image-field">
      <label className="homepage-image-upload">
        <input type="file" accept="application/pdf" multiple style={{ display: 'none' }} onChange={e => { const files = Array.from(e.target.files || []); if (files.length) handleFiles(files); e.target.value = ''; }} />
        {busy ? <span className="spinner small" /> : (pdfs.length ? '📄 Add more PDFs' : '📄 Attach PDFs (optional)')}
      </label>
      {pdfs.map((p, i) => (
        <div key={`${p.name}-${i}`} className="homepage-pdf-field-preview">
          <span>📄 {p.name} ({p.sizeKB} KB)</span>
          <button type="button" className="homepage-delete-btn" onClick={() => onChange(pdfs.filter((_, j) => j !== i))} title="Remove PDF">✕</button>
        </div>
      ))}
    </div>
  );
}

// `initial` (a news item, or null for a fresh post) drives both create and
// edit — the parent remounts this component with a fresh `key` whenever the
// edit target changes, so plain useState initializers are enough to load
// the right values without an extra sync effect.
function NewsComposer({ initial, onSubmit, onCancel, onImageError, existingGroups }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [body, setBody] = useState(initial?.body || '');
  const [image, setImage] = useState(initial?.headerImage || null);
  const [pdfs, setPdfs] = useState(() => getNewsPdfs(initial));
  const [group, setGroup] = useState(initial?.group || '');
  const [link, setLink] = useState(initial?.link || '');
  const [requireSignoff, setRequireSignoff] = useState(initial?.requireSignoff || false);
  // A pasted link like "engage.attensi.com/…" has no scheme — used to get
  // rejected outright by the field's old `type="url"` browser validation
  // ("please enter a URL"). Now plain text, normalized here instead: a
  // scheme-less value is treated as https (also needed for the href to
  // actually be absolute wherever the link is rendered as a real <a>, not
  // just to satisfy validation).
  const normalizeLink = raw => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  };
  const submit = e => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({ title: title.trim(), body: body.trim(), headerImage: image, pdfs, pdf: null, group: group.trim() || null, link: normalizeLink(link), requireSignoff });
    if (!initial) { setTitle(''); setBody(''); setImage(null); setPdfs([]); setGroup(''); setLink(''); setRequireSignoff(false); }
  };
  return (
    <form className="homepage-composer" onSubmit={submit}>
      <input className="homepage-input" placeholder="Headline…" value={title} onChange={e => setTitle(e.target.value)} />
      <textarea className="homepage-textarea" placeholder="Details — as long as you like, shows in full on the News tab…" value={body} onChange={e => setBody(e.target.value)} rows={4} />
      <input className="homepage-input" list="news-group-options" placeholder="Group (optional) — e.g. Team Updates" value={group} onChange={e => setGroup(e.target.value)} />
      <datalist id="news-group-options">
        {(existingGroups || []).map(g => <option key={g} value={g} />)}
      </datalist>
      <input className="homepage-input" type="text" placeholder="Website link (optional) — e.g. https://… or just the address" value={link} onChange={e => setLink(e.target.value)} onBlur={() => setLink(l => normalizeLink(l) || '')} />
      <ImageUploadField value={image} onChange={setImage} onError={onImageError} label="Header image (optional)" />
      <PdfUploadField value={pdfs} onChange={setPdfs} onError={onImageError} />
      <label className="news-signoff-check">
        <input type="checkbox" checked={requireSignoff} onChange={e => setRequireSignoff(e.target.checked)} />
        <span>Require District Leader sign-off (they must check a box confirming they read it — tracked in Setup → Homepage)</span>
      </label>
      <div className="homepage-composer-actions">
        <button type="submit" className="btn-primary homepage-post-btn" disabled={!title.trim()}>{initial ? 'Save changes' : 'Post update'}</button>
        {initial && <button type="button" className="homepage-cancel-btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

const DEFAULT_EVENT_COLOR = '#1F3A63'; // matches the calendar pill's old hardcoded var(--navy-2)

// Same create/edit-via-remount pattern as NewsComposer. `endDate` is
// optional — a single-day event just leaves it blank, and the calendar/
// featured-strip code treats a missing endDate as "same as start".
function EventComposer({ initial, onSubmit, onCancel, onImageError }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [startDate, setStartDate] = useState(initial?.date || '');
  const [endDate, setEndDate] = useState(initial?.endDate || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [image, setImage] = useState(initial?.headerImage || null);
  const [color, setColor] = useState(initial?.color || DEFAULT_EVENT_COLOR);
  const submit = e => {
    e.preventDefault();
    if (!title.trim() || !startDate) return;
    onSubmit({
      title: title.trim(), date: startDate,
      endDate: endDate && endDate > startDate ? endDate : null,
      description: description.trim(), headerImage: image, color,
    });
    if (!initial) { setTitle(''); setStartDate(''); setEndDate(''); setDescription(''); setImage(null); setColor(DEFAULT_EVENT_COLOR); }
  };
  return (
    <form className="homepage-composer" onSubmit={submit}>
      <input className="homepage-input" placeholder="Event name…" value={title} onChange={e => setTitle(e.target.value)} />
      <div className="homepage-daterange-row">
        <label className="homepage-daterange-field">
          <span>Start</span>
          <input type="date" className="date-range-input" value={startDate} onChange={e => setStartDate(e.target.value)} />
        </label>
        <label className="homepage-daterange-field">
          <span>End (optional)</span>
          <input type="date" className="date-range-input" value={endDate} min={startDate || undefined} onChange={e => setEndDate(e.target.value)} />
        </label>
        <label className="homepage-color-field">
          <span>Color</span>
          <input type="color" className="homepage-color-input" value={color} onChange={e => setColor(e.target.value)} />
        </label>
      </div>
      <textarea className="homepage-textarea" placeholder="Details (optional)…" value={description} onChange={e => setDescription(e.target.value)} rows={2} />
      <ImageUploadField value={image} onChange={setImage} onError={onImageError} label="Header image (optional)" />
      <div className="homepage-composer-actions">
        <button type="submit" className="btn-primary homepage-post-btn" disabled={!title.trim() || !startDate}>{initial ? 'Save changes' : 'Add event'}</button>
        {initial && <button type="button" className="homepage-cancel-btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

// One card style shared by the News grid and the featured-events strip, so
// "mirror the size of the featured events" is true by construction — same
// component, same CSS, not just a matched width. When there's a header
// image, the whole card opens it full-size in the lightbox (onImageClick) —
// the card itself is small/cropped, so this is how the poster/flyer text
// actually gets read.
// `onClick` (e.g. "open this post on the News tab") takes priority over
// `onImageClick` (the image lightbox, used by Events) — a card is one or the
// other, never both, so there's no ambiguity about what a tap does.
// No header image: the card becomes a "plain" card in `accent` (class or
// group color) with `icon` as a big faded watermark, and drops to a slim
// height. In a grid row next to a photo card it still stretches to match.
function HomepageMediaCard({ image, badge, title, date, desc, onImageClick, onClick, compact, link, isNew, accent, icon }) {
  const clickable = !!(onClick || (image && onImageClick));
  const handleClick = onClick ? onClick : (image ? () => onImageClick(image) : undefined);
  const plain = !image;
  return (
    <div
      className={`homepage-featured-card ${compact ? 'homepage-featured-card--compact' : ''} ${clickable ? 'homepage-featured-card--clickable' : ''} ${plain ? 'homepage-featured-card--plain' : ''}`}
      style={image ? { backgroundImage: `url(${image})` } : { '--card-accent': accent || DEFAULT_EVENT_COLOR }}
      onClick={clickable ? handleClick : undefined}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } } : undefined}
    >
      {isNew && <span className="homepage-featured-new">🆕 New</span>}
      {plain && icon && <span className="homepage-featured-icon" aria-hidden="true">{icon}</span>}
      <div className="homepage-featured-overlay">
        {badge && <span className="homepage-featured-badge">{badge}</span>}
        <p className="homepage-featured-title">{title}</p>
        {date && <p className="homepage-featured-date">{date}</p>}
        {desc && <p className="homepage-featured-desc">{desc}</p>}
        {onClick && <span className="homepage-featured-zoom-hint">📖 Tap to read full post</span>}
        {!onClick && clickable && <span className="homepage-featured-zoom-hint">🔍 Tap to view image</span>}
        {link && (
          <a className="homepage-featured-link" href={link} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
            🔗 Visit link
          </a>
        )}
      </div>
    </div>
  );
}

// A simple full-screen viewer for a card's header image — cards crop/shrink
// the photo, so this is how a flyer or poster's text actually gets read.
function ImageLightbox({ src, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="homepage-lightbox" onClick={onClose}>
      <button type="button" className="homepage-lightbox-close" onClick={onClose} aria-label="Close">✕</button>
      <img className="homepage-lightbox-img" src={src} alt="" onClick={e => e.stopPropagation()} />
    </div>
  );
}

// The 3 soonest upcoming events, shown as large banner cards above the
// calendar grid — the "featured" strip the user asked for.
function FeaturedEvents({ events, todayISO, onImageClick }) {
  // A multi-day event stays "upcoming" until its LAST day has passed, not
  // just its start — otherwise a 3-day event would drop off this strip on
  // day 2 even though it's still happening.
  const upcoming = useMemo(
    () => events.filter(ev => (ev.endDate || ev.date) >= todayISO).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3),
    [events, todayISO]
  );
  const daysUntil = ev => {
    if (ev.date <= todayISO && (ev.endDate || ev.date) >= todayISO) return 'Happening now 🎉';
    const diff = Math.round((new Date(`${ev.date}T00:00:00`) - new Date(`${todayISO}T00:00:00`)) / 86400000);
    if (diff === 1) return 'Tomorrow';
    return `In ${diff} days`;
  };
  const dateLabel = ev => (ev.endDate ? `${fmtDateLong(ev.date)} – ${fmtDateLong(ev.endDate)}` : fmtDateLong(ev.date));
  if (!upcoming.length) return <p className="empty-note">No upcoming events on the calendar.</p>;
  return (
    <div className="homepage-card-grid">
      {upcoming.map(ev => (
        <HomepageMediaCard
          key={ev.id} image={ev.headerImage} badge={daysUntil(ev)}
          title={ev.title} date={dateLabel(ev)} desc={ev.description} onImageClick={onImageClick}
          accent={eventPillColor(ev) || DEFAULT_EVENT_COLOR} icon={classCategory(ev)?.icon || '📅'}
        />
      ))}
    </div>
  );
}

const CAL_WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// Plain month-grid calendar — Sun-start, prev/next nav, a colored pill per
// event landing on that day (capped at 2 visible + an overflow count).
// Full name + description on hover — the pill itself truncates with an
// ellipsis once several events land on one day, so this (a native title
// attribute, shown as the browser's own tooltip) is the only place the
// untruncated text and any extra detail (HSA's location/time, or a
// hand-authored event's description) actually gets read.
function pillTooltip(ev) {
  const head = ev.location ? `${ev.title} — ${ev.location}` : ev.title;
  return ev.description ? `${head}\n${ev.description}` : head;
}

// Class colors on the calendar, one per class type, picked at render time
// so classes already saved (all stored with the old single HSA green) change
// too. Type names are matched case/space-insensitively ("Stylist  RECERT"
// exists in the data), and "HSA Cert" counts as HSA. A type not listed
// here gets a stable color from CLASS_COLOR_FALLBACK. Hand-authored
// (non-class) events keep the color picked in their composer.
// `icon` is the watermark on a class's Upcoming Events card when it has no photo.
const CLASS_COLORS = {
  hsa: { label: 'HSA', color: '#2E7D4F', icon: '🎓' },
  supercolor: { label: 'SuperColor', color: '#8E3BB5', icon: '🎨' },
  'new gold comb contest': { label: 'Gold Comb Contest', color: '#A87A12', icon: '🏆' },
  'manager training': { label: 'Manager Training', color: '#1F5FA8', icon: '📋' },
  'fade class': { label: 'Fade Class', color: '#3A3A3A', icon: '💈' },
  'dl recert': { label: 'DL Recert', color: '#C23B3B', icon: '📜' },
  'manager recert': { label: 'Manager Recert', color: '#D2691E', icon: '📜' },
  'stylist recert': { label: 'Stylist Recert', color: '#C2185B', icon: '📜' },
  'tt mastery class': { label: 'TT Mastery Class', color: '#00838F', icon: '🌟' },
};
const CLASS_COLOR_FALLBACK = ['#5D4037', '#455A64', '#6A1B9A', '#2E5E4E', '#AD1457', '#4E5BA6'];
function classCategory(ev) {
  if (ev.source !== 'hsa' || !ev.eventType) return null;
  const raw = String(ev.eventType).replace(/\s+/g, ' ').trim();
  let key = raw.toLowerCase();
  if (key.startsWith('hsa')) key = 'hsa';
  if (CLASS_COLORS[key]) return { key, ...CLASS_COLORS[key] };
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { key, label: raw, color: CLASS_COLOR_FALLBACK[h % CLASS_COLOR_FALLBACK.length], icon: '✂️' };
}
const eventPillColor = ev => classCategory(ev)?.color || ev.color || null;

function EventsCalendar({ events, todayISO }) {
  const [cal, setCal] = useState(() => { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth() }; });
  const monthLabel = fmtMonthLong(`${cal.y}-${String(cal.m + 1).padStart(2, '0')}`);

  // Each event occupies every day from `date` through `endDate` (inclusive)
  // — walk the displayed month's days and check range overlap via plain ISO
  // string comparison, rather than just matching the start day, so a
  // multi-day event shows a pill on every day it spans.
  const eventsByDay = useMemo(() => {
    const map = {};
    const monthKey = `${cal.y}-${String(cal.m + 1).padStart(2, '0')}`;
    const daysInMonth = new Date(cal.y, cal.m + 1, 0).getDate();
    events.forEach(ev => {
      if (!ev.date) return;
      const end = ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${monthKey}-${String(d).padStart(2, '0')}`;
        if (iso >= ev.date && iso <= end) (map[d] = map[d] || []).push(ev);
      }
    });
    return map;
  }, [events, cal]);
  // Key for the class colors showing in the displayed month only.
  const legend = useMemo(() => {
    const seen = new Map();
    Object.values(eventsByDay).flat().forEach(ev => {
      const c = classCategory(ev);
      if (c && !seen.has(c.key)) seen.set(c.key, c);
    });
    return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [eventsByDay]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(cal.y, cal.m, 1).getDay();
    const daysInMonth = new Date(cal.y, cal.m + 1, 0).getDate();
    const arr = [];
    for (let i = 0; i < firstWeekday; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(d);
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cal]);

  const prevMonth = () => setCal(c => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
  const nextMonth = () => setCal(c => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));

  return (
    <div className="homepage-calendar">
      <div className="homepage-calendar-head">
        <button type="button" className="homepage-cal-nav" onClick={prevMonth} aria-label="Previous month">‹</button>
        <p className="homepage-calendar-month">{monthLabel}</p>
        <button type="button" className="homepage-cal-nav" onClick={nextMonth} aria-label="Next month">›</button>
      </div>
      <div className="homepage-calendar-weekdays">
        {CAL_WEEKDAYS.map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="homepage-calendar-grid">
        {cells.map((day, i) => {
          if (day == null) return <div key={i} className="homepage-cal-cell homepage-cal-cell--empty" />;
          const iso = `${cal.y}-${String(cal.m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const dayEvents = eventsByDay[day] || [];
          return (
            <div key={i} className={`homepage-cal-cell ${iso === todayISO ? 'homepage-cal-cell--today' : ''}`}>
              <span className="homepage-cal-daynum">{day}</span>
              {dayEvents.slice(0, 3).map(ev => {
                const color = eventPillColor(ev);
                return <span key={ev.id} className="homepage-cal-pill" style={color ? { background: color } : undefined} title={pillTooltip(ev)}>{ev.title}</span>;
              })}
              {dayEvents.length > 3 && <span className="homepage-cal-more">+{dayEvents.length - 3} more</span>}
            </div>
          );
        })}
      </div>
      {legend.length > 0 && (
        <div className="homepage-cal-legend">
          {legend.map(c => <span key={c.key} className="homepage-cal-legend-item"><span className="homepage-cal-legend-dot" style={{ background: c.color }} />{c.label}</span>)}
        </div>
      )}
    </div>
  );
}

// "Our Core Values" — the 4 operating principles from the salon's internal
// poster, cycled in the hero banner (20s each) instead of a static welcome.
const CORE_VALUES = [
  { n: 1, icon: '💙', title: 'Serve', subtitle: 'Others First', body: "Service isn't something we do — it's the heart of who we are. We put our guests and co-workers first, listen with empathy, and go the extra mile to create an exceptional experience. We give more than we get." },
  { n: 2, icon: '🌱', title: 'Grow', subtitle: 'Every Day', body: "We're committed to continuous improvement, embracing feedback and coaching each other beyond our comfort zone to achieve excellence. We embrace learning from our mistakes — mistakes made from lack of caring are simply unacceptable." },
  { n: 3, icon: '🤝', title: 'Be a Super Teammate', subtitle: '', body: "We take responsibility for our relationships, treating everyone with kindness, gratitude, honesty, and fairness. Working as a team, we hold each other accountable to meet our salon goals — we never let our team down." },
  { n: 4, icon: '⭐', title: 'Commit to Excellence', subtitle: '', body: "How we do something speaks volumes about who we are. The attitude and effort we put in elevates the experience for our guests and co-workers. Accountability to these high standards isn't just a value — it's a way of working." },
];

// Sidebar widget (below Shoutouts) — cycles the 4 "Our Core Values" every
// 20s. Used to live in the hero banner; moved down here so the hero can go
// back to a plain, non-cycling welcome.
function CoreValuesWidget({ bitmojiImg, bitmojiActive }) {
  const [index, setIndex] = useCarousel(CORE_VALUES.length, 20000);
  const v = CORE_VALUES[index];
  return (
    <div className="homepage-widget">
      <div className="homepage-widget-head">
        <p className="homepage-widget-title">🧭 Our Core Values</p>
        <span className="homepage-spotlight-count">{index + 1} / {CORE_VALUES.length}</span>
      </div>
      <div key={v.n} className="homepage-corevalue-card">
        <p className="homepage-corevalue-title">
          <span className="homepage-hero-icon">{v.icon}</span>{v.title}{v.subtitle ? ' ' : ''}
          {v.subtitle && <span className="homepage-hero-subtitle">{v.subtitle}</span>}
        </p>
        <div className="homepage-corevalue-body-wrap"><p className="homepage-corevalue-body">{v.body}</p></div>
      </div>
      <div className="homepage-hero-dots">
        {CORE_VALUES.map((cv, i) => (
          <button key={cv.n} type="button" className={`homepage-hero-dot homepage-hero-dot--dark ${i === index ? 'active' : ''}`} onClick={() => setIndex(i)} aria-label={`Show ${cv.title}`} />
        ))}
      </div>
      <BitmojiPeek img={bitmojiImg} active={bitmojiActive} corner="bottom-right" />
    </div>
  );
}

// "Tips & Tricks" widget (below Core Values): short explanations of the
// site's features, filtered to what the logged-in role can actually use.
// roles: which roles see the tip (omit = everyone).
const LEADERS = ['owner', 'district_leader', 'manager'];
// Tilly chat bubble: turned off for everyone (user, 2026-11-16). Flip to true to bring it back.
const SHOW_TILLY = false;
const SITE_TIPS = [
  { icon: '🔥', title: 'Collective goal bars', body: 'The bars at the top of Retail, Color Sales, Signature Service and Gift Cards count sales at every store against the goals that are set, so a store with no goal still adds to the total. The line on each bar marks where the company should be by now, based on the days finished so far. The Gift Card goal runs Nov 1 – Dec 31.', roles: ['owner'] },
  { icon: '⭐', title: 'Favorite tabs', body: 'Open the ☰ menu and tap the ☆ next to any tab to keep it at the top of your screen. Your favorites are saved to your login, so they follow you to any phone or computer.' },
  { icon: '📊', title: 'My Numbers', body: 'Open the My Numbers tab to see your own hours, sales, TSTH and tips, split by each store you worked at, plus your base pay, bonus and what you’re making per hour. Only you can see your numbers.' },
  { icon: '🎯', title: 'How the bonus works', body: 'TSTH is your total sales (services, color and product) divided by your hours. Beat the goal (2 × the haircut price: $56 in PA, $60 in NJ/DE) and you earn 25% of everything above it on every hour you work.' },
  { icon: '📈', title: 'Raise your TSTH', body: 'My Numbers compares you with the other stylists at your store and tells you exactly what would help, like "sell 1 more product (~$25)", and how much more bonus that would earn you.' },
  { icon: '🛍️', title: 'Best sellers', body: 'At the bottom of My Numbers you’ll find your store’s best-selling products and most popular extra services (beard trims, waxing, blowdries). Great ones to suggest to your guests.' },
  { icon: '📅', title: 'Pay period shortcuts', body: 'Pay periods run the 1st–15th and the 16th–end of the month. On My Numbers, tap "This pay period" or "Last pay period" instead of picking dates.' },
  SHOW_TILLY && { icon: '💬', title: 'Ask Tilly', body: 'Tap the chat bubble in the corner and ask Tilly things like "How am I doing this pay period?" or "What should I sell more of?" She knows your numbers.' },
  { icon: '📣', title: 'News & Events', body: 'The News tab has every update and event. Posts marked "New" are from the last 10 days. Tap any post to read the whole thing and open its attachments.' },
  { icon: '🎓', title: 'HSA classes', body: 'Sign up for upcoming HSA and SuperColor classes on the HSA tab. You can edit or remove your own sign-up there too.' },
  NEST_OPEN && { icon: '🏆', title: "Tillie's Nest", body: "Earn points and spend them on rewards in Tillie's Nest. 1 point = $1." },
  { icon: '🥅', title: 'Setting goals', body: 'On the Goals tab, set your stores’ monthly Retail $, Color $, Bottles, Signature Service and % goals. Sales and Milestone goals are set by leadership. Goals save when you click out of the box.', roles: LEADERS },
  { icon: '🗓️', title: 'Goals by the month', body: 'Every tab compares sales with the full monthly goal, so a week into the month "vs Goal" shows progress toward the whole month.', roles: LEADERS },
  { icon: '✂️', title: 'Shear Check', body: 'Use Shear Check during a salon visit: pick the store, answer each item Yes / No / N/A, add notes, and email it to that store’s DL. Scores are tracked over time.', roles: ['owner', 'district_leader'] },
  { icon: '📷', title: 'Shear Check photos', body: 'Tap Add photos on any Shear Check section to attach pictures from your phone or computer. They go out with the email to the DL and stay with the visit in Past Visits.', roles: ['owner', 'district_leader'] },
  { icon: '✂️', title: 'Shear Check results', body: 'The Shear Check tab shows your store’s results from each visit: the score, every answer, your District Leader’s notes, the photos and what to follow up on.', roles: ['manager'] },
  { icon: '📷', title: 'Photos on worksheets', body: 'Tap Add photos on any section of the Salon Visit Report, Manager Follow Up or a Comb Form to attach pictures from your phone or computer. They go out with the email and stay with the saved worksheet.', roles: ['owner', 'district_leader', 'manager'] },
  { icon: '📝', title: 'Worksheets', body: 'The Worksheets tab has the Shear Check, the Salon Visit Report and Manager Follow Up to fill out on the site. You can also start any of them from a store’s snapshot on the Overview tab. Pick the store and it fills in the DL, salon leader, numbers and goals; then email it to Leadership, the DL or the manager.', roles: ['owner', 'district_leader'] },
  { icon: '📝', title: 'Worksheets', body: 'The Worksheets tab has the Salon Visit Report, Manager Follow Up and Comb Forms to fill out on the site. Pick your store and it fills in the numbers; Submit emails it to Leadership and your DL. Your store’s Shear Check results are there too. Reports your DL filled out for your store are under Saved.', roles: ['manager'] },
  { icon: '✂️', title: 'Change the Shear Check', body: 'Use Add question or Delete question in any Shear Check section to change the checklist for every future visit. Saved reports keep the questions and score they were filled out with.', roles: ['owner'] },
  { icon: '⭐', title: 'Focus Stylist', body: 'Tap FOCUS next to a stylist on the Overview tab to pick them for the month, then track their TSTH and cuts-per-hour goals on the Focus Stylist tab. They get a FOCUS STYLIST tag next to their name.', roles: ['owner', 'district_leader'] },
  { icon: '🎁', title: 'Gift Cards', body: 'The Gift Cards tab shows gift card sales and progress toward the gift card goal for your stores. Tap a store to see who sold them.', roles: ['owner', 'district_leader'] },
  { icon: '🗓️', title: 'Scheduling', body: 'The Scheduling tab shows how many people were on at every 15 minutes of the day, from Attendance clock-ins. It flags stores with too many people on during slow times, times one person was alone, and times nobody was on, and suggests shift cuts that never leave anyone working alone. Tap a store for its tips and a day-by-day view.' },
  { icon: '👥', title: 'Team TSTH', body: 'The Team TSTH tab shows each of your stores’ TSTH against goal. Tap a store to see everyone there, highest TSTH first, then tap a name to see exactly what their My Numbers tab shows them, including pay and how they can raise their TSTH.', roles: LEADERS },
  { icon: '👀', title: 'Pick who’s on the pay card', body: 'On the Homepage pay card or the My Numbers tab, use the "Showing" menu to look at any employee. It lists everyone by TSTH, highest first: green is bonusing, red is not. It starts on the top-TSTH person.', roles: ['owner'] },
  { icon: '📥', title: 'Keep the numbers fresh', body: 'Setup › Historical Import takes Sales-Accrual, Attendance, Tips and Pay Rates files. Re-uploading the same dates is safe; those days are replaced, not doubled.', roles: ['owner'] },
  { icon: '🔗', title: 'Different POS names', body: 'If someone’s name in the POS differs from their login ("Sammy" vs "Samantha"), type the POS spelling in Setup › Employee Access › "Also in sales as" so their numbers and pay rate line up.', roles: ['owner'] },
  { icon: '🏁', title: 'Focus Stores', body: 'On the Focus Stores tab, pick the stores leadership is focusing on for 90 days. Each one tracks its monthly Sales goal (hit it 3 months in a row to graduate) and a checklist of Karen’s, Kendra’s and Evan’s responsibilities to check off as they’re done.', roles: ['owner'] },
  { icon: '🎟️', title: 'Ad coupons', body: 'The Coupons tab shows what people do on the ad coupon pages: page views, email signups and Book Now taps (with % of visitors), a daily chart, and where visits came from (Facebook, Google, etc.), by offer, by ad source and by day.', roles: ['owner'] },
  { icon: '✉️', title: 'Finalize goals', body: 'On the Goals tab, "Finalize & email DLs" sends each DL their Sales goals and leadership a roll-up of everyone. Send yourself a test first.', roles: ['owner'] },
  { icon: '🎭', title: 'Presenter mode', body: 'Showing the site in a meeting? Turn on Presenter Mode in Setup and every name and number is made up. Nothing saves while it’s on.', roles: ['owner'] },
].filter(Boolean);
function SiteTipsWidget({ role }) {
  const tips = useMemo(() => SITE_TIPS.filter(t => !t.roles || t.roles.includes(role)), [role]);
  const [index, setIndex] = useCarousel(tips.length, 15000);
  const t = tips[index] || tips[0];
  if (!t) return null;
  return (
    <div className="homepage-widget site-tips-widget">
      <div className="homepage-widget-head">
        <p className="homepage-widget-title">💡 Tips &amp; Tricks</p>
        <span className="homepage-spotlight-count">{index + 1} / {tips.length}</span>
      </div>
      <div key={t.title} className="homepage-corevalue-card">
        <p className="homepage-corevalue-title"><span className="homepage-hero-icon">{t.icon}</span>{t.title}</p>
        <div className="homepage-corevalue-body-wrap"><p className="homepage-corevalue-body">{t.body}</p></div>
      </div>
      <div className="site-tips-nav">
        <button type="button" className="site-tips-arrow" onClick={() => setIndex((index - 1 + tips.length) % tips.length)} aria-label="Previous tip">‹</button>
        <div className="homepage-hero-dots">
          {tips.map((tip, i) => (
            <button key={tip.title} type="button" className={`homepage-hero-dot homepage-hero-dot--dark ${i === index ? 'active' : ''}`} onClick={() => setIndex(i)} aria-label={`Show tip: ${tip.title}`} />
          ))}
        </div>
        <button type="button" className="site-tips-arrow" onClick={() => setIndex((index + 1) % tips.length)} aria-label="Next tip">›</button>
      </div>
    </div>
  );
}

// Keyword tags for celebrating WHY a 5-star review is great, matched against
// the salon's core operating principles — separate from the negative-review buckets (reviewBuckets.js)
// above, which uses complaint-shaped keywords to bucket NEGATIVE reviews.
const CORE_VALUE_CATEGORIES = [
  { key: 'quality', label: 'Quality', emoji: '💇', keywords: ['quality', 'skilled', 'talented', 'best haircut', 'great haircut', 'amazing haircut', 'perfect cut', 'professional', 'precise', 'expert', 'flawless', 'exceptional', 'great color', 'amazing color', 'love my hair', 'love my color', 'great job', 'good job', 'amazing job', 'awesome job', 'excellent job', 'fantastic job', 'incredible job', 'wonderful job', 'well done', 'nailed it'] },
  { key: 'convenience', label: 'Convenience', emoji: '⏱️', keywords: ['convenient', 'quick', 'fast', 'easy to book', 'walk-in', 'walk in', 'no wait', 'short wait', 'in and out', 'efficient', 'flexible', 'on time', 'punctual', 'easy scheduling'] },
  { key: 'hospitality', label: 'Hospitality', emoji: '🤗', keywords: ['friendly', 'welcoming', 'kind', 'warm', 'polite', 'attentive', 'hospitality', 'greeted', 'made me feel', 'caring', 'genuine', 'personable', 'sweet', 'nice staff'] },
  { key: 'atmosphere', label: 'Atmosphere', emoji: '✨', keywords: ['atmosphere', 'clean', 'cozy', 'vibe', 'relaxing', 'comfortable', 'ambiance', 'inviting', 'great space', 'nice place', 'environment'] },
];
function matchCoreValueCategories(message) {
  if (!message) return [];
  const text = message.toLowerCase();
  return CORE_VALUE_CATEGORIES.filter(c => c.keywords.some(kw => text.includes(kw)));
}

// Cycles through 5-star reviews that name a stylist by name (via the same
// detectEmployeeMention used on the Reviews tab) — a little "shoutouts" wall
// for the front desk to leave running. 10s per review, pauses on hover.
function ReviewSpotlightWidget({ report, fallbackEmployeesByStore, reviews, bitmojiImg, bitmojiActive }) {
  const [paused, setPaused] = useState(false);
  const reportUsable = report && !isReportStale(report);
  const spotlightReviews = useMemo(() => {
    if (!reviews || (!reportUsable && !fallbackEmployeesByStore)) return [];
    return reviews.reviews
      .filter(r => r.rating === 5)
      .map(r => {
        const employees = reportUsable
          ? (report.stores.find(st => st.code === r.code)?.employees || null)
          : (fallbackEmployeesByStore?.[r.code] || null);
        const mention = detectEmployeeMention(r.message, employees);
        return mention ? { ...r, mention, categories: matchCoreValueCategories(r.message) } : null;
      })
      .filter(Boolean);
  }, [reviews, reportUsable, report, fallbackEmployeesByStore]);
  const [index] = useCarousel(spotlightReviews.length, 10000, paused);
  const current = spotlightReviews[index];

  return (
    <div className="homepage-widget homepage-spotlight" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="homepage-widget-head">
        <p className="homepage-widget-title">🌟 Shoutouts</p>
        {spotlightReviews.length > 1 && <span className="homepage-spotlight-count">{index + 1} / {spotlightReviews.length}</span>}
      </div>
      {!current ? (
        <p className="empty-note">No 5-star reviews naming a stylist yet.</p>
      ) : (
        <div key={reviewKey(current)} className="homepage-spotlight-card">
          {current.categories.length > 0 && (
            <div className="homepage-spotlight-tags">
              {current.categories.map(c => <span key={c.key} className="homepage-spotlight-tag">{c.emoji} {c.label}</span>)}
            </div>
          )}
          <p className="homepage-spotlight-stars">⭐⭐⭐⭐⭐</p>
          <div className="homepage-spotlight-quote-wrap"><p className="homepage-spotlight-quote">“{current.message}”</p></div>
          <p className="homepage-spotlight-mention">
            💇 Shoutout to <strong>{current.mention}</strong><FocusTag name={current.mention} />!
          </p>
          <p className="homepage-spotlight-meta">
            {current.userName || 'A happy guest'} · {STORE_CODE_TO_NAME[current.code] || current.code}
            {current.postedAt ? ` · ${fmtDateLong(current.postedAt)}` : ''}
          </p>
          {spotlightReviews.length > 1 && (
            <div className="homepage-spotlight-progress-track">
              <span key={index} className={`homepage-spotlight-progress-fill ${paused ? 'homepage-spotlight-progress-fill--paused' : ''}`} />
            </div>
          )}
        </div>
      )}
      <BitmojiPeek img={bitmojiImg} active={bitmojiActive} corner="top-right" />
    </div>
  );
}

const HOMEPAGE_BITMOJI_SLOTS = [
  { key: 'hero', corner: 'bottom-right', pool: 'curious' },
  { key: 'news', corner: 'top-right', pool: 'curious' },
  { key: 'events', corner: 'bottom-left', pool: 'positive' },
  { key: 'top10', corner: 'bottom-right', pool: 'positive' },
  { key: 'spotlight', corner: 'top-right', pool: 'positive' },
  { key: 'corevalues', corner: 'bottom-right', pool: 'curious' },
];

// Cycles through every news post 3-at-a-time, sliding one at a time (so a
// full advance shows 2 of the previous 3 plus 1 new one) — wraps around
// forever rather than stopping at the end. Auto-advances on a timer, with
// manual prev/next for anyone who doesn't want to wait for the next slide.
const NEWS_CAROUSEL_WINDOW = 3;
// No-photo news cards: their group's color + emoji (same emoji the News tab
// gives that group), or these for an ungrouped post.
const NEWS_CARD_COLOR = '#C23B3B';
const NEWS_CARD_ICON = '📣';
const NEWS_UNGROUPED_LABEL = 'General Updates';
function newsCardLook(n, newsGroups) {
  const i = (newsGroups || []).findIndex(g => g.name === n.group);
  if (i < 0) return { accent: NEWS_CARD_COLOR, icon: NEWS_CARD_ICON };
  return { accent: newsGroups[i].color || NEWS_CARD_COLOR, icon: NEWS_GROUP_EMOJI[i % NEWS_GROUP_EMOJI.length] };
}
const NEWS_CAROUSEL_INTERVAL_MS = 7000;
function NewsCarousel({ news, onOpenPost, newsGroups }) {
  const [index, setIndex] = useState(0);
  const total = news.length;
  const canCycle = total > NEWS_CAROUSEL_WINDOW;

  useEffect(() => {
    if (!canCycle) return;
    const id = setInterval(() => setIndex(i => (i + 1) % total), NEWS_CAROUSEL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [canCycle, total]);

  // Index can outlive a shrinking list (a post gets deleted mid-cycle) —
  // clamp back in range rather than reading past the end.
  useEffect(() => { if (index >= total && total > 0) setIndex(0); }, [index, total]);

  if (!total) return null;
  const windowSize = Math.min(NEWS_CAROUSEL_WINDOW, total);
  const visible = Array.from({ length: windowSize }, (_, k) => news[(index + k) % total]);

  return (
    <div className="news-carousel">
      {canCycle && (
        <button type="button" className="news-carousel-nav news-carousel-nav--prev" onClick={() => setIndex(i => (i - 1 + total) % total)} aria-label="Previous">‹</button>
      )}
      <div className={`news-carousel-track news-carousel-track--${windowSize}`}>
        {visible.map(n => (
          <HomepageMediaCard
            key={n.id} image={n.headerImage}
            badge={newsPdfBadge(n)}
            isNew={isWithinDays(n.createdAt || n.date, 10)}
            title={n.title} date={fmtDateLong(n.date)} desc={n.body} link={n.link}
            onClick={() => onOpenPost(n.id)} {...newsCardLook(n, newsGroups)}
          />
        ))}
      </div>
      {canCycle && (
        <button type="button" className="news-carousel-nav news-carousel-nav--next" onClick={() => setIndex(i => (i + 1) % total)} aria-label="Next">›</button>
      )}
    </div>
  );
}

// Owner shortcut on the Homepage itself — same composers (and the same
// add handlers) as Setup → Homepage, just in a modal so a post or event can
// go up without leaving the page. Editing/deleting still lives in Setup.
function HomepageQuickPostModal({ kind, onClose, onAddNews, onAddEvent, existingGroups, onImageError }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="news-modal-overlay" onClick={onClose}>
      <div className="news-modal-panel" onClick={e => e.stopPropagation()}>
        <button type="button" className="news-modal-close" onClick={onClose} aria-label="Close">✕</button>
        <p className="section-label">{kind === 'news' ? '📣 Post News & Updates' : '📅 Post an Upcoming Event'}</p>
        {kind === 'news' ? (
          <NewsComposer initial={null} onSubmit={fields => { onAddNews(fields); onClose(); }} onImageError={onImageError} existingGroups={existingGroups} />
        ) : (
          <EventComposer initial={null} onSubmit={fields => { onAddEvent(fields); onClose(); }} onImageError={onImageError} />
        )}
      </div>
    </div>
  );
}

const fmtPayDate = iso => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const localTodayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// The pay period before the one containing `iso` (1–15 ↔ 16–end).
const previousPayPeriod = iso => {
  const cur = payPeriodFor(iso);
  if (cur.start.endsWith('-16')) return payPeriodFor(`${cur.start.slice(0, 8)}01`);
  const [y, m] = cur.start.split('-').map(Number);
  const pm = m === 1 ? 12 : m - 1;
  const py = m === 1 ? y - 1 : y;
  return payPeriodFor(`${py}-${String(pm).padStart(2, '0')}-16`);
};

// Pay period dropdown (My Numbers, Team TSTH; 2026-11-09): every pay period
// (1st–15th, 16th–end) from PAY_HISTORY_START to now, newest first, plus
// "This month" and custom dates. ‹ › step one pay period. The current period
// ends today, the way the tabs already treat it.
const PAY_HISTORY_START = '2025-01-01';
function payPeriodList(today) {
  const out = [];
  let p = payPeriodFor(today);
  while (p.end >= PAY_HISTORY_START) {
    out.push({ start: p.start, end: p.end < today ? p.end : today, fullEnd: p.end });
    p = previousPayPeriod(p.start);
  }
  return out;
}
const payPeriodLabel = p => {
  const s = new Date(`${p.start}T00:00:00`);
  const e = new Date(`${p.fullEnd}T00:00:00`);
  return `${s.toLocaleDateString('en-US', { month: 'short' })} ${s.getDate()}–${e.getDate()}, ${s.getFullYear()}`;
};
function PayPeriodPicker({ range, onChange }) {
  const today = localTodayISO();
  const periods = useMemo(() => payPeriodList(today), [today]);
  const month = getCurrentMonthRange();
  const idx = periods.findIndex(p => p.start === range.start && p.end === range.end);
  const isMonth = idx < 0 && range.start === month.start && range.end === month.end;
  const [customOpen, setCustomOpen] = useState(false);
  const value = idx >= 0 ? String(idx) : isMonth ? 'month' : 'custom';
  const showCustom = customOpen || value === 'custom';
  const pick = v => {
    if (v === 'custom') { setCustomOpen(true); return; }
    setCustomOpen(false);
    if (v === 'month') onChange(month.start, month.end);
    else onChange(periods[Number(v)].start, periods[Number(v)].end);
  };
  const byYear = [];
  periods.forEach((p, i) => {
    const y = p.start.slice(0, 4);
    if (!byYear.length || byYear[byYear.length - 1].year !== y) byYear.push({ year: y, items: [] });
    byYear[byYear.length - 1].items.push({ ...p, i });
  });
  return (
    <div className="pay-period-picker">
      <span className="pay-period-label">Pay period</span>
      <button type="button" className="pay-period-step" aria-label="Older pay period" disabled={idx < 0 || idx >= periods.length - 1} onClick={() => pick(String(idx + 1))}>‹</button>
      <select className="text-input pay-period-select" value={value} onChange={e => pick(e.target.value)}>
        {byYear.map(g => (
          <optgroup key={g.year} label={g.year}>
            {g.items.map(p => <option key={p.start} value={String(p.i)}>{payPeriodLabel(p)}{p.i === 0 ? ' (this pay period)' : p.i === 1 ? ' (last pay period)' : ''}</option>)}
          </optgroup>
        ))}
        <optgroup label="Other">
          <option value="month">This month so far</option>
          <option value="custom">Custom dates…</option>
        </optgroup>
      </select>
      <button type="button" className="pay-period-step" aria-label="Newer pay period" disabled={idx <= 0} onClick={() => pick(String(idx - 1))}>›</button>
      {idx === 0 && range.end < periods[0].fullEnd && <span className="pay-period-note">through today</span>}
      {showCustom && (
        <span className="pay-period-custom">
          <input type="date" className="date-range-input" value={range.start || ''} max={range.end || undefined} onChange={e => e.target.value && onChange(e.target.value, range.end)} />
          <span className="date-range-to">to</span>
          <input type="date" className="date-range-input" value={range.end || ''} min={range.start || undefined} onChange={e => e.target.value && onChange(range.start, e.target.value)} />
        </span>
      )}
    </div>
  );
}

// TSTH progress bar with the goal line labeled and the bonus zone marked.
// Scale runs to 1.5× the goal (further if their TSTH is past that).
function TsthBar({ tsth, goal, dark = true }) {
  const max = Math.max(goal * 1.5, (tsth || 0) * 1.08);
  const pct = Math.max(0, Math.min(100, ((tsth || 0) / max) * 100));
  const goalPct = (goal / max) * 100;
  const over = tsth >= goal;
  return (
    <div className={`tsth-bar ${dark ? 'tsth-bar--dark' : ''}`}>
      <div className="tsth-bar-track" title={`TSTH $${(tsth || 0).toFixed(2)} vs goal $${goal}`}>
        <div className="tsth-bar-bonus-zone" style={{ left: `${goalPct}%` }} />
        <div className={`tsth-bar-fill ${over ? 'tsth-bar-fill--over' : ''}`} style={{ width: `${pct}%` }} />
        <div className="tsth-bar-goal" style={{ left: `${goalPct}%` }} />
      </div>
      <div className="tsth-bar-labels">
        <span className="tsth-bar-label-goal" style={{ left: `${goalPct}%` }}>TSTH goal ${goal}</span>
        <span className="tsth-bar-label-bonus" style={{ left: `${goalPct + (100 - goalPct) / 2}%` }}>BONUS ▸</span>
      </div>
    </div>
  );
}

// "How your pay works" + "Ways to raise your TSTH" (My Numbers).
function PayExplainer({ pay, coaching, leaderName = null, stores = [], peers = null }) {
  if (!pay) return null;
  const you = leaderName ? `${leaderName}'s` : 'Your';
  const money2 = v => `$${(v || 0).toFixed(2)}`;
  const perHour = [
    { label: 'Base rate', v: pay.payRate },
    { label: 'Tips', v: pay.tipsPerHour },
    { label: 'Bonus', v: pay.bonusPerHour, note: 'if you finish the pay period' },
  ];
  return (
    <div className="pay-explainer">
      <p className="section-label">💵 How {leaderName ? `${leaderName}'s` : 'your'} pay works</p>
      <div className="pay-explainer-card">
        <ol className="pay-explainer-steps">
          <li><b>TSTH</b> = total sales (service + color + product) ÷ hours worked. {you} TSTH: <b>{fmt$(pay.sales)} ÷ {pay.hours.toFixed(1)} hrs = {money2(pay.tsth)}</b>.</li>
          <li><b>TSTH goal</b> = 2 × the haircut price at {leaderName ? 'their' : 'your'} main store ({pay.homeStore}, {pay.state} ${pay.price}) = <b>${pay.goal}</b>.</li>
          <li><b>Bonus</b> = everything above the goal × {Math.round(pay.bonusRate * 100)}%{pay.manager ? ' (management rate)' : ''}, paid on every hour worked, if {leaderName ? 'they finish' : 'you finish'} the pay period.{' '}
            {pay.tsth > pay.goal
              ? <>({money2(pay.tsth)} − ${pay.goal}) × {Math.round(pay.bonusRate * 100)}% = <b>{money2(pay.bonusPerHour)}/hr</b> × {pay.hours.toFixed(1)} hrs = <b>{fmt$(pay.bonus)}</b>.</>
              : <>{you} TSTH is under the goal, so no bonus yet.</>}
          </li>
          <li><b>Guaranteed pay</b> = base pay + tips. <b>Potential pay</b> = guaranteed + bonus.</li>
        </ol>
        <TsthBar tsth={pay.tsth} goal={pay.goal} dark={false} />
        <div className="ledger-scroll">
          <table className="ledger-table pay-explainer-table">
            <thead><tr><th className="ledger-name-col">Per hour</th>{perHour.map(p => <th key={p.label}>{p.label}</th>)}<th>Guaranteed / hr</th><th>Potential / hr</th></tr></thead>
            <tbody>
              <tr>
                <td className="ledger-name-col">$ per hour</td>
                {perHour.map(p => <td key={p.label}>{p.v == null ? '—' : money2(p.v)}</td>)}
                <td>{pay.guaranteedPerHour == null ? '—' : money2(pay.guaranteedPerHour)}</td>
                <td><b>{pay.possiblePerHour == null ? '—' : money2(pay.possiblePerHour)}</b></td>
              </tr>
              <tr>
                <td className="ledger-name-col">Total so far</td>
                <td>{pay.base == null ? '—' : fmt$(pay.base)}</td>
                <td>{fmt$(pay.tips)}</td>
                <td>{fmt$(pay.bonus)}</td>
                <td>{pay.guaranteed == null ? '—' : fmt$(pay.guaranteed)}</td>
                <td><b>{pay.possible == null ? '—' : fmt$(pay.possible)}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
        {pay.payRate == null && <p className="empty-note">Base pay isn't shown because no hourly rate is on file for {leaderName ? 'this name' : 'you'} yet.</p>}
      </div>

      {coaching?.length > 0 && (
        <>
          <p className="section-label">📈 Ways to raise {leaderName ? `${leaderName}'s` : 'your'} TSTH</p>
          <p className="section-hint">Compared with the other stylists at the same store over the same dates (or company-wide when fewer than 3 others worked there). Each idea is on its own; doing more than one adds up.</p>
          <div className="coach-list">
            {coaching.map(c => (
              <div key={c.key} className={`coach-card coach-card--${c.kind}`}>
                <p className="coach-title">{c.title}</p>
                <p className="coach-detail">{c.detail}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* What sells best at each store they worked, as a reference for the
          product and extras ideas above. Store-wide counts, no names. */}
      {stores.some(st => peers?.stores?.[st.code]?.topProducts?.length || peers?.stores?.[st.code]?.topExtras?.length) && (
        <>
          <p className="section-label">🛍️ Best sellers {stores.length > 1 ? 'at your stores' : `at ${stores[0].name}`}</p>
          <p className="section-hint">What sold the most at the store in the last 90 days (everyone there combined), with the average price. Good ones to suggest.</p>
          <div className="coach-list">
            {stores.map(st => {
              const ps = peers?.stores?.[st.code];
              if (!ps) return null;
              const list = (title, items, empty) => (
                <div className="best-sellers-col">
                  <p className="best-sellers-head">{title}</p>
                  {items?.length ? (
                    <ol className="best-sellers-list">{items.map(it => <li key={it.name}><span>{it.name}</span><em>{it.qty} sold{it.avg != null ? ` · ~${fmt$(it.avg)}` : ''}</em></li>)}</ol>
                  ) : <p className="empty-note">{empty}</p>}
                </div>
              );
              return (
                <div key={st.code} className="coach-card best-sellers-card">
                  {stores.length > 1 && <p className="coach-title">{st.name}</p>}
                  <div className="best-sellers-grid">
                    {list('Top products', ps.topProducts, 'No product sales on file for the last 90 days.')}
                    {list('Top extra services', ps.topExtras, 'No extra services on file for the last 90 days.')}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ─── My Numbers tab (every role) ───────────────────────────────────────────
// The logged-in person's own numbers, one row per store where the POS
// recorded them doing the work, plus a combined total when there's more than
// one store. The server sends only their own lines (api/_my-numbers.js).
// Leadership (owner) instead sees the TOP-TSTH person for the dates picked
// (min MIN_HOURS_FOR_TOP hours), worked out locally from the full history the
// owner already has, in the same by-store layout.
// "My Reputation" on My Numbers (src/reputation.js has the rules).
function ReputationSection({ rep, range, self }) {
  const [showAll, setShowAll] = useState(false);
  const l = rep.lost;
  const shown = showAll ? rep.reviews : rep.reviews.slice(0, 5);
  const their = self ? 'your' : 'their';
  const card = (label, n, all) => (
    <div className="sched-card"><span>{label}</span><strong>{n}</strong><em>{l.from ? `${all} on file since ${fmtDateLong(l.from)}` : 'no appointment data yet'}</em></div>
  );
  return (
    <div className="rep-section">
      <h3 className="chart-title">⭐ {self ? 'My' : 'Their'} Reputation</h3>
      <div className="sched-cards">
        <div className="sched-card"><span>Reviews naming {self ? 'you' : 'them'}</span><strong>{rep.reviewCount}</strong><em>{rep.avgRating != null ? `${rep.avgRating.toFixed(1)} ★ average` : 'none yet'}</em></div>
        {card('No-shows', l.range.N, l.all.N)}
        {card('Cancels', l.range.C, l.all.C)}
        {card('Walkouts', l.range.W, l.all.W)}
      </div>
      <p className="section-hint">No-shows, cancels and walkouts are for {fmtDateLong(range.start)} – {fmtDateLong(range.end)}, from appointments booked under {their} name (the system picks a stylist for "anyone" bookings). A guest who was serviced that same day anyway isn't counted. Reviews are every review at {their} stores with {their} first name in it.</p>
      {shown.length > 0 && (
        <div className="rep-reviews">
          {shown.map((r, i) => (
            <div key={`${r.code}|${r.postedAt}|${i}`} className="rep-review">
              <div className="rep-review-head"><StarRating value={Math.round(r.rating || 0)} /><span>{STORE_CODE_TO_NAME[r.code] || `Store ${r.code}`}{r.postedAt ? ` · ${String(r.postedAt).slice(0, 10)}` : ''}{r.userName ? ` · ${r.userName}` : ''}</span></div>
              <p>{r.message}</p>
            </div>
          ))}
          {rep.reviews.length > 5 && <button className="link-btn" onClick={() => setShowAll(v => !v)}>{showAll ? 'Show fewer' : `Show all ${rep.reviews.length}`}</button>}
        </div>
      )}
    </div>
  );
}

function MyNumbersTab({ token, userName, userRole = null, presenting, isOwner = false, history = null, weeklyHistory = null, tipsHistory = null, payRates = [], nameAliases = {}, payFocusName = null, onPayPick = null, localSelf = null, reviews = null, apptStaff = null }) {
  const today = localTodayISO();
  const cur = payPeriodFor(today);
  const [range, setRange] = useState({ start: cur.start, end: today < cur.end ? today : cur.end });
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    if (presenting || isOwner || localSelf || !range.start || !range.end) return undefined;
    let cancelled = false;
    setState(s => ({ ...s, loading: true, error: null }));
    myNumbers(token, range.start, range.end).then(r => {
      if (!cancelled) setState({ loading: false, data: r.ok ? r : null, error: r.ok ? null : r.error });
    });
    return () => { cancelled = true; };
  }, [token, range.start, range.end, presenting, isOwner, localSelf]);
  // Owner's "View as DL": the DL's own lines, worked out here from the full
  // data the owner already has, the same way api/_my-numbers.js does it.
  const localSelfData = useMemo(() => {
    if (!localSelf || !range.start || !range.end) return null;
    const names = new Set((localSelf.names || []).map(normalizePersonName).filter(Boolean));
    const picked = pickOwnRecords({ dailyRows: [{ payload: localSelf.history || {} }], weeklyRows: [{ payload: localSelf.weeklyHistory || {} }], tipRows: [{ payload: localSelf.tipsHistory || {} }], names, start: range.start, end: range.end });
    const codes = [...new Set(Object.values(picked.history).map(r => r.code))];
    Object.values(picked.weeklyHistory).forEach(w => Object.entries(w.stores || {}).forEach(([c, st]) => { if (st.employees?.length) codes.push(c); }));
    const peers = buildPeerStats({ history: localSelf.history || {}, weeklyHistory: localSelf.weeklyHistory || {}, names, codes: [...new Set(codes)], start: range.start, end: range.end, bestStart: bestSellerStart(range.end) });
    return { ...picked, peers, payRate: localSelf.payRate ?? null, matchedNames: [...names] };
  }, [localSelf, range.start, range.end]);
  const serverData = localSelf ? localSelfData : state.data;
  const leaderTop = useMemo(() => {
    if (!isOwner || !range.start || !range.end) return null;
    const rateFor = payRates.length ? buildRateLookup(payRates, nameAliases) : null;
    const rows = buildPayRows({ history, weeklyHistory, tipsHistory, start: range.start, end: range.end, rateFor });
    const chosen = payFocusName ? rows.find(r => normalizePersonName(r.name) === normalizePersonName(payFocusName)) : null;
    const top = chosen || topTsthRow(rows);
    if (!top) return { top: null, rows };
    const names = new Set([normalizePersonName(top.name)]);
    const picked = pickOwnRecords({ dailyRows: [{ payload: history }], weeklyRows: [{ payload: weeklyHistory }], tipRows: [{ payload: tipsHistory }], names, start: range.start, end: range.end });
    const result = buildMyNumbers({ ...picked, start: range.start, end: range.end });
    const peers = buildPeerStats({ history, weeklyHistory, names, codes: result.stores.map(st => st.code), start: range.start, end: range.end, bestStart: bestSellerStart(range.end) });
    const lastDate = Object.values(picked.history).map(h => h.date).sort().pop() || null;
    return { top, result, peers, lastDate, rows, picked: !!chosen };
  }, [isOwner, history, weeklyHistory, tipsHistory, payRates, nameAliases, payFocusName, range.start, range.end]);
  const result = useMemo(() => {
    if (isOwner) return leaderTop?.result || (leaderTop ? { stores: [], total: null } : null);
    return serverData
      ? buildMyNumbers({ history: serverData.history, weeklyHistory: serverData.weeklyHistory, tips: serverData.tips, start: range.start, end: range.end })
      : null;
  }, [isOwner, leaderTop, serverData, range.start, range.end]);
  const loading = isOwner || localSelf ? false : state.loading;
  // My Reputation. Employees: from the server (their own only). Leadership's
  // pick and View as DL: worked out here the same way (src/reputation.js).
  const reputation = useMemo(() => {
    if (!isOwner && !localSelf) return serverData?.reputation || null;
    const who = isOwner ? (leaderTop?.top ? [leaderTop.top.name] : null) : localSelf.names;
    if (!who || !range.start || !range.end) return null;
    const names = new Set(who.map(normalizePersonName).filter(Boolean));
    const codes = new Set();
    Object.values((isOwner ? history : localSelf.history) || {}).forEach(r => { if (r && r.code && Object.keys(r.employees || {}).some(n => names.has(normalizePersonName(n)))) codes.add(String(r.code)); });
    return buildReputation({ names, codes, reviews: reviews || [], staffDays: apptStaff || {}, start: range.start, end: range.end });
  }, [isOwner, localSelf, serverData, leaderTop, history, reviews, apptStaff, range.start, range.end]);
  // Pay breakdown + coaching. Employees: their own rate and store-peer
  // averages come from the server. Leadership: worked out locally for the
  // top-TSTH person.
  const { pay, coaching } = useMemo(() => {
    if (!result?.stores?.length) return { pay: null, coaching: [] };
    const tipsSrc = isOwner ? null : serverData?.tips;
    const managerFromTips = Object.values(tipsSrc || {}).some(rec => Object.values(rec.employees || {}).some(v => /manager/i.test(v.job || '')));
    const p = isOwner
      ? buildPayBreakdown({ stores: result.stores, total: result.total, payRate: leaderTop?.top?.hourly ?? null, manager: !!leaderTop?.top?.manager })
      : buildPayBreakdown({ stores: result.stores, total: result.total, payRate: serverData?.payRate ?? null, manager: userRole === 'manager' || managerFromTips });
    const peers = isOwner ? leaderTop?.peers : serverData?.peers;
    // Scale so-far bonus to the whole pay period at the same pace, when the
    // dates shown are the start of a pay period that isn't over yet.
    const lastDate = isOwner ? leaderTop?.lastDate : Object.values(serverData?.history || {}).map(h => h.date).sort().pop();
    const per = payPeriodFor(range.start);
    const dayCount = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000) + 1;
    const periodFactor = range.start === per.start && range.end <= per.end && lastDate && lastDate < per.end
      ? dayCount(per.start, per.end) / dayCount(per.start, lastDate) : 1;
    return { pay: p, coaching: buildCoaching({ stores: result.stores, pay: p, peers, periodFactor }) };
  }, [result, isOwner, leaderTop, serverData, userRole, range.start, range.end]);

  const cols = [
    { key: 'hours', label: 'Hours', fmt: v => fmtNum(v, 1) },
    { key: 'haircuts', label: 'Haircuts', fmt: fmtInt },
    { key: 'service', label: 'Service $', fmt: fmt$ },
    { key: 'colorSales', label: 'Color $', fmt: fmt$ },
    { key: 'retail', label: 'Retail $', fmt: fmt$ },
    { key: 'sales', label: 'Total Sales', fmt: fmt$ },
    { key: 'tsth', label: 'TSTH', fmt: v => (v == null ? '—' : `$${v.toFixed(2)}`) },
    { key: 'cph', label: 'Cuts / hr', fmt: v => fmtNum(v, 2) },
    { key: 'tips', label: 'Tips', fmt: fmt$ },
  ];
  const row = (label, r, cls) => (
    <tr key={label} className={cls}>
      <td className="ledger-name-col">{label}</td>
      {cols.map(c => <td key={c.key}>{c.fmt(r[c.key])}</td>)}
    </tr>
  );

  return (
    <div className="tab-content">
      {isOwner ? (
        <>
          <div className="my-numbers-picker-row">
            <span className="my-numbers-picker-label">Showing:</span>
            <EmployeePicker rows={leaderTop?.rows} value={payFocusName} onChange={onPayPick} />
          </div>
          <p className="section-hint">Leadership view: {leaderTop?.picked ? 'the employee you picked' : `the top-TSTH person for these dates (at least ${MIN_HOURS_FOR_TOP} hours)`}{leaderTop?.top ? <>: <b>{leaderTop.top.name}</b><HundredDayTag name={leaderTop.top.name} /> ({leaderTop.top.store}, TSTH ${leaderTop.top.tsth.toFixed(2)})</> : ''}. Pick anyone above; the Homepage card follows the same pick. Everyone else sees only their own numbers here. TSTH is total sales (service, color and retail) ÷ hours.</p>
          {payFocusName && !leaderTop?.picked && <p className="empty-note">{payFocusName} has no hours in these dates, so the top-TSTH person is shown.</p>}
        </>
      ) : (
        <p className="section-hint">Your own numbers{userName ? <>, {userName}<HundredDayTag name={userName} /></> : ''}, by the store where you did the work (as the POS recorded it). TSTH is total sales (service, color and retail) ÷ hours. Only you can see this.</p>
      )}
      <PayPeriodPicker range={range} onChange={(st, en) => setRange({ start: st, end: en })} />
      {loading && <span className="spinner small" />}
      {!isOwner && state.error && <p className="password-error">Couldn't load your numbers: {state.error}</p>}
      {!loading && result && (result.stores.length ? (
        <>
          <div className="ledger-scroll">
            <table className="ledger-table">
              <thead><tr><th className="ledger-name-col">Store</th>{cols.map(c => <th key={c.key}>{c.label}</th>)}</tr></thead>
              <tbody>{result.stores.map(s => row(s.name, s))}</tbody>
              {result.stores.length > 1 && <tfoot>{row('All stores', result.total, 'ledger-avg-row')}</tfoot>}
            </table>
          </div>
          <PayExplainer pay={pay} coaching={coaching} leaderName={isOwner ? leaderTop?.top?.name : null} stores={result.stores} peers={isOwner ? leaderTop?.peers : serverData?.peers} />
        </>
      ) : isOwner ? (
        <p className="empty-note">No one has {MIN_HOURS_FOR_TOP}+ hours with sales on file for {fmtDateLong(range.start)} – {fmtDateLong(range.end)}.</p>
      ) : (
        <p className="empty-note">No sales, hours or tips found under your name ({(serverData?.matchedNames || []).join(', ') || userName}) for {fmtDateLong(range.start)} – {fmtDateLong(range.end)}. If the POS spells your name differently, ask leadership to link that spelling to your login in Setup › Employee Access.</p>
      ))}
      {!loading && reputation && <ReputationSection rep={reputation} range={range} self={!isOwner} />}
    </div>
  );
}
// ─── Team TSTH tab (owner, District Leaders, managers; 2026-11-09) ─────────
// Their stores (a DL's group, a manager's own store, every store for the
// owner, grouped by DL) with each store's TSTH. Open a store to see its
// people, highest TSTH first; open a person to see exactly what My Numbers
// shows them, pay and coaching included (the user's call). Sales and hours
// come from the store-scoped history the login already has. Tips and pay
// rates: the owner's own full data, or for a DL/manager api/_team-numbers.js,
// which sends only their stores' tips and the rates of people who worked there.
const MY_NUMBERS_COLS = [
  { key: 'hours', label: 'Hours', fmt: v => fmtNum(v, 1) },
  { key: 'haircuts', label: 'Haircuts', fmt: fmtInt },
  { key: 'service', label: 'Service $', fmt: fmt$ },
  { key: 'colorSales', label: 'Color $', fmt: fmt$ },
  { key: 'retail', label: 'Retail $', fmt: fmt$ },
  { key: 'sales', label: 'Total Sales', fmt: fmt$ },
  { key: 'tsth', label: 'TSTH', fmt: v => (v == null ? '—' : `$${v.toFixed(2)}`) },
  { key: 'cph', label: 'Cuts / hr', fmt: v => fmtNum(v, 2) },
  { key: 'tips', label: 'Tips', fmt: fmt$ },
];

// Scale a so-far bonus to the whole pay period at the same pace (same rule
// as My Numbers).
function payPeriodFactor(range, lastDate) {
  const per = payPeriodFor(range.start);
  const dayCount = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000) + 1;
  return range.start === per.start && range.end <= per.end && lastDate && lastDate < per.end
    ? dayCount(per.start, per.end) / dayCount(per.start, lastDate) : 1;
}

// How many people are bonusing, close (within $5/hr under their goal) or
// under, counting each person once. Uses their pay row (TSTH across every
// store they worked, as pay is figured) and falls back to this store's TSTH.
const BONUS_CLOSE_GAP = 5;
function bonusStatus(p) {
  const tsth = p.row ? p.row.tsth : p.tsth;
  const goal = p.row ? p.row.goal : p.goal;
  const gap = goal - tsth;
  return p.row ? (p.row.bonusPerHour > 0 ? 'bonus' : gap <= BONUS_CLOSE_GAP ? 'close' : 'under')
    : (tsth > goal ? 'bonus' : gap <= BONUS_CLOSE_GAP ? 'close' : 'under');
}
function bonusSplit(people) {
  const seen = new Map();
  people.forEach(p => {
    const key = normalizePersonName(p.name);
    if (seen.has(key)) return;
    seen.set(key, bonusStatus(p));
  });
  const out = { bonus: 0, close: 0, under: 0, total: seen.size };
  seen.forEach(v => { out[v] += 1; });
  return out;
}

function BonusHeatBar({ split, title, big = false }) {
  if (!split || !split.total) return null;
  const pct = n => (n / split.total) * 100;
  const segs = [
    { key: 'bonus', n: split.bonus },
    { key: 'close', n: split.close },
    { key: 'under', n: split.under },
  ];
  return (
    <span className={`bonus-heat ${big ? 'bonus-heat--big' : ''}`}>
      {title && (
        <span className="bonus-heat-head">
          <span className="bonus-heat-title">{title}</span>
          <span className="bonus-heat-big-num"><b>{split.bonus}</b> of {split.total} bonusing · {Math.round(pct(split.bonus))}%</span>
        </span>
      )}
      <span className="bonus-heat-bar" role="img" aria-label={`${split.bonus} bonusing, ${split.close} within $${BONUS_CLOSE_GAP} of goal, ${split.under} further under, of ${split.total}`}>
        {segs.map(s => s.n > 0 && (
          <span key={s.key} className={`bonus-heat-seg bonus-heat-seg--${s.key}`} style={{ width: `${pct(s.n)}%` }}>{big && pct(s.n) >= 8 ? s.n : ''}</span>
        ))}
      </span>
      {big && <span className="bonus-heat-legend">
        <span><i className="bonus-heat-dot bonus-heat-seg--bonus" />{split.bonus} bonusing</span>
        <span><i className="bonus-heat-dot bonus-heat-seg--close" />{split.close} close (under goal by ${BONUS_CLOSE_GAP}/hr or less)</span>
        <span><i className="bonus-heat-dot bonus-heat-seg--under" />{split.under} further under</span>
      </span>}
    </span>
  );
}

function TeamTsthTab({ token, role, history = null, weeklyHistory = null, tipsHistory = null, payRates = [], nameAliases = {}, localData = false }) {
  const isOwner = role === 'owner';
  // Owner, or the owner's "View as DL": tips and rates are already in this
  // browser (scoped to the DL's stores by the caller), so no server call.
  const useLocal = isOwner || localData;
  const today = localTodayISO();
  const cur = payPeriodFor(today);
  const [range, setRange] = useState({ start: cur.start, end: today < cur.end ? today : cur.end });
  const [openCode, setOpenCode] = useState(null);
  const [person, setPerson] = useState(null);
  // The last person opened, so going back to the store's list lands on
  // (and highlights) their row instead of the top.
  const [lastPerson, setLastPerson] = useState(null);
  const topRef = useRef(null);
  const lastRowRef = useRef(null);
  const openPerson = name => { setPerson(name); setLastPerson(name); };
  // A new screen (store, person) starts at its top; back to a store's list
  // scrolls to the person just viewed.
  useEffect(() => {
    if (!person && openCode && lastRowRef.current) { lastRowRef.current.scrollIntoView({ block: 'center' }); lastRowRef.current.focus({ preventScroll: true }); return; }
    const el = topRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  }, [person, openCode]);
  const [server, setServer] = useState({ loading: !useLocal, data: null, error: null });
  useEffect(() => {
    if (useLocal || !range.start || !range.end) return undefined;
    let cancelled = false;
    setServer(s => ({ ...s, loading: true, error: null }));
    teamNumbers(token, range.start, range.end).then(r => {
      if (!cancelled) setServer({ loading: false, data: r.ok ? r : null, error: r.ok ? null : r.error });
    });
    return () => { cancelled = true; };
  }, [useLocal, token, range.start, range.end]);

  const tipsSrc = useLocal ? tipsHistory : server.data?.tips;
  const rateFor = useMemo(() => {
    if (useLocal) return payRates.length ? buildRateLookup(payRates, nameAliases) : null;
    const rates = server.data?.rates;
    return rates ? (name => (rates[name] != null ? { rate: rates[name] } : null)) : null;
  }, [useLocal, payRates, nameAliases, server.data]);

  // One row per person (across their stores, as the pay rules count them),
  // and each store's own people and totals for these dates.
  const { rowsByName, stores } = useMemo(() => {
    const rows = buildPayRows({ history, weeklyHistory, tipsHistory: tipsSrc, start: range.start, end: range.end, rateFor });
    const byName = {};
    rows.forEach(r => { byName[normalizePersonName(r.name)] = r; });
    const totals = getRangeTotals(history, weeklyHistory, range.start, range.end);
    const list = Object.entries(totals).map(([code, t]) => {
      const goal = haircutPriceFor(code) * 2;
      const people = (t.employees || []).filter(e => e.totalHours > 0).map(e => {
        const sales = e.sales || 0;
        const hours = e.totalHours || 0;
        return { name: e.name, hours, sales, tsth: sales / hours, goal, row: byName[normalizePersonName(e.name)] || null };
      }).sort((a, b) => b.tsth - a.tsth);
      const hours = people.reduce((s, p) => s + p.hours, 0);
      const sales = people.reduce((s, p) => s + p.sales, 0);
      return {
        code, name: STORE_CODE_TO_NAME[code] || `Store ${code}`, goal, people, hours, sales,
        tsth: hours > 0 ? sales / hours : null,
        split: bonusSplit(people),
        leader: getLeaderForStoreCode(code)?.leaderName || null,
      };
    }).filter(s => s.people.length);
    list.sort((a, b) => (isOwner ? (a.leader || '~').localeCompare(b.leader || '~') : 0) || a.name.localeCompare(b.name));
    return { rowsByName: byName, stores: list };
  }, [history, weeklyHistory, tipsSrc, rateFor, range.start, range.end, isOwner]);

  // The picked person: what My Numbers would show them for these dates.
  const detail = useMemo(() => {
    if (!person) return null;
    const names = new Set([normalizePersonName(person)]);
    const picked = pickOwnRecords({ dailyRows: [{ payload: history }], weeklyRows: [{ payload: weeklyHistory }], tipRows: [{ payload: tipsSrc }], names, start: range.start, end: range.end });
    const result = buildMyNumbers({ ...picked, start: range.start, end: range.end });
    if (!result.stores.length) return { result, pay: null, coaching: [], peers: null };
    const peers = buildPeerStats({ history, weeklyHistory, names, codes: result.stores.map(st => st.code), start: range.start, end: range.end, bestStart: bestSellerStart(range.end) });
    if (!isOwner && server.data?.company) peers.company = server.data.company;
    const row = rowsByName[normalizePersonName(person)];
    const pay = buildPayBreakdown({ stores: result.stores, total: result.total, payRate: row?.hourly ?? null, manager: !!row?.manager });
    const lastDate = Object.values(picked.history).map(h => h.date).sort().pop() || null;
    const coaching = buildCoaching({ stores: result.stores, pay, peers, periodFactor: payPeriodFactor(range, lastDate) });
    return { result, pay, coaching, peers };
  }, [person, history, weeklyHistory, tipsSrc, range, isOwner, server.data, rowsByName]);

  const openStore = stores.find(s => s.code === openCode) || null;
  const money2 = v => (v == null ? '—' : `$${v.toFixed(2)}`);
  const tsthClass = (tsth, goal) => (tsth == null ? '' : tsth >= goal ? 'employee-picker-tsth--bonus' : 'employee-picker-tsth--none');
  const toAllStores = () => { setPerson(null); setOpenCode(null); setLastPerson(null); };
  const toStore = () => setPerson(null);
  // Prev / next through the open store's people, in the list's order
  // (highest TSTH first).
  const people = openStore?.people || [];
  const pIdx = person ? people.findIndex(p => normalizePersonName(p.name) === normalizePersonName(person)) : -1;
  const switcher = person && people.length > 0 && (
    <div className="team-tsth-switch">
      <button type="button" className="pay-period-step" aria-label="Previous employee" disabled={pIdx <= 0} onClick={() => openPerson(people[pIdx - 1].name)}>‹</button>
      <select className="text-input team-tsth-switch-select" aria-label={`Employees at ${openStore.name}`} value={pIdx >= 0 ? people[pIdx].name : ''} onChange={e => openPerson(e.target.value)}>
        {pIdx < 0 && <option value="">{person}</option>}
        {people.map(p => <option key={p.name} value={p.name}>{p.name} · ${p.tsth.toFixed(2)}</option>)}
      </select>
      <button type="button" className="pay-period-step" aria-label="Next employee" disabled={pIdx < 0 || pIdx >= people.length - 1} onClick={() => openPerson(people[pIdx + 1].name)}>›</button>
      {pIdx >= 0 && <span className="pay-period-note">{pIdx + 1} of {people.length} at {openStore.name}</span>}
    </div>
  );
  const groups = [];
  stores.forEach(s => {
    const last = groups[groups.length - 1];
    if (isOwner && last && last.leader === s.leader) last.stores.push(s);
    else if (!isOwner && last) last.stores.push(s);
    else groups.push({ leader: s.leader, stores: [s] });
  });
  groups.forEach(g => { g.split = bonusSplit(g.stores.flatMap(s => s.people)); });
  const allSplit = bonusSplit(stores.flatMap(s => s.people));

  return (
    <div className="tab-content">
      <p className="section-hint">
        TSTH for {isOwner ? 'every store, grouped by DL' : role === 'manager' ? 'your store' : 'your stores'}: total sales (service, color and retail) ÷ hours. The goal is 2 × the store's haircut price (PA $56, NJ/DE $60). <b className="employee-picker-tsth--bonus">Green</b> is at or over goal, <b className="employee-picker-tsth--none">red</b> is under. Open a store, then a person, to see what their My Numbers tab shows them, pay included.
      </p>
      <PayPeriodPicker range={range} onChange={(st, en) => setRange({ start: st, end: en })} />
      {server.loading && <span className="spinner small" />}
      {server.error && <p className="password-error">Couldn't load tips and pay rates: {server.error}. Sales, hours and TSTH below are still right.</p>}

      <div ref={topRef} className="team-tsth-top" />
      {(openStore || person) && (
        <nav className="team-tsth-crumbs" aria-label="Where you are">
          <button type="button" className="team-tsth-crumb" onClick={toAllStores}>All stores</button>
          {openStore && <><span aria-hidden="true">›</span>{person ? <button type="button" className="team-tsth-crumb" onClick={toStore}>{openStore.name}</button> : <span className="team-tsth-crumb-here">{openStore.name}</span>}</>}
          {person && <><span aria-hidden="true">›</span><span className="team-tsth-crumb-here">{person}</span></>}
        </nav>
      )}
      {switcher}

      {person && detail ? (
        detail.result.stores.length ? (
          <>
            <p className="section-hint"><b>{person}</b>{rowsByName[normalizePersonName(person)]?.manager ? ' (manager, 30% bonus rate)' : ''}: their own numbers, by the store where the POS recorded the work{isOwner ? '' : ' (stores outside yours aren\'t included)'}. The tips below are written to them, so you can pass them on as is.</p>
            <div className="ledger-scroll">
              <table className="ledger-table">
                <thead><tr><th className="ledger-name-col">Store</th>{MY_NUMBERS_COLS.map(c => <th key={c.key}>{c.label}</th>)}</tr></thead>
                <tbody>{detail.result.stores.map(s => (
                  <tr key={s.code}><td className="ledger-name-col">{s.name}</td>{MY_NUMBERS_COLS.map(c => <td key={c.key}>{c.fmt(s[c.key])}</td>)}</tr>
                ))}</tbody>
                {detail.result.stores.length > 1 && (
                  <tfoot><tr className="ledger-avg-row"><td className="ledger-name-col">All stores</td>{MY_NUMBERS_COLS.map(c => <td key={c.key}>{c.fmt(detail.result.total[c.key])}</td>)}</tr></tfoot>
                )}
              </table>
            </div>
            <PayExplainer pay={detail.pay} coaching={detail.coaching} leaderName={person} stores={detail.result.stores} peers={detail.peers} />
            {/* The same controls at the bottom, so a long page doesn't mean
                scrolling back up to move on. */}
            <div className="team-tsth-bottom">
              {openStore && <button type="button" className="view-toggle-btn" onClick={toStore}>← Everyone at {openStore.name}</button>}
              {pIdx >= 0 && pIdx < people.length - 1 && <button type="button" className="view-toggle-btn active" onClick={() => openPerson(people[pIdx + 1].name)}>Next: {people[pIdx + 1].name} ›</button>}
            </div>
          </>
        ) : <p className="empty-note">{person} has no hours or sales on file for {fmtDateLong(range.start)} – {fmtDateLong(range.end)}. Pick another pay period or another person above.</p>
      ) : openStore ? (
        <div className="ledger-scroll">
          <BonusHeatBar big split={openStore.split} title={`${openStore.name}: who's bonusing`} />
          <table className="ledger-table team-tsth-table">
            <thead><tr><th className="ledger-name-col">Employee</th><th>Hours here</th><th>Sales here</th><th>TSTH here</th><th>Bonus / hr</th><th>Tips</th><th>Potential pay</th></tr></thead>
            <tbody>
              {openStore.people.map(p => (
                <tr key={p.name} ref={p.name === lastPerson ? lastRowRef : undefined} className={`team-tsth-row ${p.name === lastPerson ? 'team-tsth-row--last' : ''}`} tabIndex={0} role="button" onClick={() => openPerson(p.name)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPerson(p.name); } }}>
                  <td className="ledger-name-col"><span className="team-tsth-link">{p.name}</span><FocusTag name={p.name} /></td>
                  <td>{fmtNum(p.hours, 1)}</td>
                  <td>{fmt$(p.sales)}</td>
                  <td><b className={tsthClass(p.tsth, openStore.goal)}>{money2(p.tsth)}</b></td>
                  <td>{p.row ? money2(p.row.bonusPerHour) : '—'}</td>
                  <td>{p.row ? fmt$(p.row.tips) : '—'}</td>
                  <td>{p.row?.basePay != null ? fmt$(p.row.madeSoFar) : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="ledger-avg-row"><td className="ledger-name-col">Store</td><td>{fmtNum(openStore.hours, 1)}</td><td>{fmt$(openStore.sales)}</td><td><b className={tsthClass(openStore.tsth, openStore.goal)}>{money2(openStore.tsth)}</b></td><td colSpan={3}>Goal ${openStore.goal}</td></tr></tfoot>
          </table>
          <p className="section-hint">"Here" is this store only. Bonus, tips and potential pay count every store they worked{isOwner ? '' : ' that you can see'}, the way pay is figured. Potential pay is base + tips + bonus so far; it's blank when no pay rate is on file for that name. Tap a name for the full breakdown.</p>
        </div>
      ) : stores.length ? (
        <>
        <BonusHeatBar big split={allSplit} title={isOwner ? 'Company: who’s bonusing' : role === 'manager' ? 'Your store: who’s bonusing' : 'Your stores: who’s bonusing'} />
        {isOwner && groups.length > 1 && (
          <div className="ledger-scroll">
            <table className="ledger-table bonus-heat-table">
              <thead><tr><th className="ledger-name-col">DL</th><th>Stores</th><th>People</th><th>Bonusing</th><th>Close</th><th>Further under</th><th>% bonusing</th><th className="bonus-heat-table-bar">Split</th></tr></thead>
              <tbody>{[...groups].sort((a, b) => (b.split.bonus / (b.split.total || 1)) - (a.split.bonus / (a.split.total || 1))).map(g => (
                <tr key={g.leader || 'none'}>
                  <td className="ledger-name-col">{g.leader || 'No DL listed'}</td>
                  <td>{g.stores.length}</td>
                  <td>{g.split.total}</td>
                  <td className="employee-picker-tsth--bonus">{g.split.bonus}</td>
                  <td>{g.split.close}</td>
                  <td className="employee-picker-tsth--none">{g.split.under}</td>
                  <td><b>{g.split.total ? Math.round((g.split.bonus / g.split.total) * 100) : 0}%</b></td>
                  <td className="bonus-heat-table-bar"><BonusHeatBar split={g.split} /></td>
                </tr>
              ))}</tbody>
            </table>
            <p className="section-hint">Each person counts once, even if they worked at more than one store. Bonusing is figured across every store they worked, the way pay is. Close means under their goal by ${BONUS_CLOSE_GAP}/hr or less. Highest % bonusing first.</p>
          </div>
        )}
        {groups.map(g => (
          <div key={g.leader || 'none'}>
            {isOwner && (
              <div className="team-tsth-group">
                <p className="section-label">{g.leader || 'No DL listed'} <span className="team-tsth-group-count">{g.split.bonus} of {g.split.total} bonusing · {g.split.close} close · {g.stores.length} stores</span></p>
                <BonusHeatBar split={g.split} />
              </div>
            )}
            <div className="team-tsth-grid">
              {g.stores.map(s => (
                <button type="button" key={s.code} className="team-tsth-card" onClick={() => { setOpenCode(s.code); setPerson(null); setLastPerson(null); }}>
                  <span className="team-tsth-card-name">{s.name}</span>
                  <span className={`team-tsth-card-tsth ${tsthClass(s.tsth, s.goal)}`}>{money2(s.tsth)}</span>
                  <span className="team-tsth-card-meta"><b className="employee-picker-tsth--bonus">{s.split.bonus} of {s.split.total} bonusing</b>{s.split.close ? ` · ${s.split.close} close` : ''}</span>
                  <BonusHeatBar split={s.split} />
                  <span className="team-tsth-card-meta">goal ${s.goal} · {fmtNum(s.hours, 0)} hrs</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        </>
      ) : (
        <p className="empty-note">No hours with sales on file for {fmtDateLong(range.start)} – {fmtDateLong(range.end)}.</p>
      )}
    </div>
  );
}

// Pay-period earnings tracker (Homepage hero). Leadership preview for now:
// shows the highest-TSTH employee this pay period (see src/payTracker.js for
// the pay rules). Each employee will later see their own.
// Leadership picker: anyone with hours in the dates shown, highest TSTH first,
// or the top-TSTH person (the default). A custom list rather than a <select>,
// because phones and Macs won't color part of an option. Green = above their
// own TSTH goal (bonusing), red = not; the goal depends on the store's state.
function EmployeePicker({ rows, value, onChange, dark = false }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const options = [...(rows || [])].filter(r => r.hours > 0).sort((a, b) => b.tsth - a.tsth);
  const isFocus = useIsFocusStylist();
  const selected = value ? options.find(r => r.name === value) : null;

  useEffect(() => {
    if (!open) return undefined;
    panelRef.current?.querySelector('.employee-picker-option--on')?.focus();
    const close = e => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') { setOpen(false); triggerRef.current?.focus(); } };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const pick = name => { setOpen(false); onChange(name); triggerRef.current?.focus(); };
  const moveFocus = e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...panelRef.current.querySelectorAll('button')];
    const next = items.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
  };

  return (
    <div className="employee-picker-wrap" ref={wrapRef}>
      <button type="button" ref={triggerRef} className={`employee-picker ${dark ? 'employee-picker--dark' : ''}`} aria-label="Show employee" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="employee-picker-current">{selected ? `${selected.name}${isFocus(selected.name) ? ' ★ Focus' : ''} · ${selected.store}` : '⭐ Top TSTH (auto)'}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className={`employee-picker-panel ${dark ? 'employee-picker-panel--dark' : ''}`} ref={panelRef} role="group" aria-label="Employees, highest TSTH first" onKeyDown={moveFocus}>
          <p className="employee-picker-hint">Highest TSTH first. <b className="employee-picker-tsth--bonus">Green</b> is bonusing, <b className="employee-picker-tsth--none">red</b> is not.</p>
          <button type="button" className={`employee-picker-option ${selected ? '' : 'employee-picker-option--on'}`} onClick={() => pick(null)}>
            <span className="employee-picker-name">⭐ Top TSTH (auto)</span>
          </button>
          {options.map(r => {
            const bonusing = r.bonusPerHour > 0;
            return (
              <button type="button" key={r.name + r.code} className={`employee-picker-option ${selected?.name === r.name ? 'employee-picker-option--on' : ''}`} onClick={() => pick(r.name)}>
                <span className="employee-picker-who">
                  <span className="employee-picker-name">{r.name}{isFocus(r.name) ? ' ★ Focus' : ''}<HundredDayTag name={r.name} /></span>
                  <span className="employee-picker-store">{r.store}</span>
                </span>
                <span className={`employee-picker-tsth ${bonusing ? 'employee-picker-tsth--bonus' : 'employee-picker-tsth--none'}`} aria-label={`TSTH $${r.tsth.toFixed(2)}, ${bonusing ? 'bonusing' : 'not bonusing'}`}>${r.tsth.toFixed(2)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PayTrackerCard({ data, onPick = null, pickedName = null }) {
  if (!data) return null;
  const { period, through, top } = data;
  const picker = onPick ? <EmployeePicker rows={data.rows} value={pickedName} onChange={onPick} dark /> : null;
  const periodLabel = `${data.previous ? 'Last pay period, ' : 'Pay period '}${fmtPayDate(period.start)} – ${fmtPayDate(period.end)}`;
  if (!top) {
    return (
      <div className="pay-tracker">
        <div className="pay-tracker-head"><p className="pay-tracker-eyebrow">{periodLabel} · Top TSTH</p>{picker}</div>
        <p className="pay-tracker-empty">No one has {MIN_HOURS_FOR_TOP}+ hours with sales on file yet this pay period. Upload Sales-Accrual and Attendance to fill this in.</p>
      </div>
    );
  }
  return (
    <div className="pay-tracker">
      <div className="pay-tracker-head"><p className="pay-tracker-eyebrow">{periodLabel} · {data.picked ? 'Selected employee' : 'Top TSTH'}{through ? ` · through ${fmtPayDate(through)}` : ''}</p>{picker}</div>
      <p className="pay-tracker-name">{top.name}<FocusTag name={top.name} /> <span>{top.store} ({top.state}) · {top.manager ? 'Manager, 30%' : 'Stylist, 25%'}</span></p>
      <TsthBar tsth={top.tsth} goal={top.goal} />
      <div className="pay-tracker-stats">
        <div><span>Hours worked</span><strong>{fmtNum(top.hours, 1)}</strong></div>
        <div><span>Production</span><strong>{fmt$(top.sales)}</strong></div>
        <div><span>TSTH</span><strong>${top.tsth.toFixed(2)}</strong><em>goal ${fmtInt(top.goal)}</em></div>
        <div><span>Bonus</span><strong>{fmt$(top.bonus)}</strong><em>${top.bonusPerHour.toFixed(2)}/hr</em></div>
        <div><span>Tips</span><strong>{fmt$(top.tips)}</strong><em>${(top.hours > 0 ? top.tips / top.hours : 0).toFixed(2)}/hr</em></div>
      </div>
      <div className="pay-tracker-pay">
        {/* Guaranteed = hourly base + tips, theirs no matter what. Potential =
            guaranteed + the bonus earned so far, paid if they make it to the
            end of the pay period. */}
        {top.hourly != null ? (
          <>
            <div className="pay-tracker-total pay-tracker-total--sure">
              <span>Guaranteed pay</span>
              <strong>{fmt$(top.basePay + top.tips)}</strong>
              <em>${((top.basePay + top.tips) / top.hours).toFixed(2)}/hr · ${top.hourly.toFixed(2)} base + ${(top.tips / top.hours).toFixed(2)} tips</em>
            </div>
            <div className="pay-tracker-total">
              <span>Potential pay</span>
              <strong>{fmt$(top.madeSoFar)}</strong>
              <em>${(top.madeSoFar / top.hours).toFixed(2)}/hr · adds the {fmt$(top.bonus)} bonus if they finish the pay period</em>
            </div>
          </>
        ) : (
          <div className="pay-tracker-total">
            <span>Guaranteed / possible</span>
            <strong>{fmt$(top.tips)} / {fmt$(top.tips + top.bonus)} + base</strong>
            <em>{data.ratesLoaded ? 'No pay rate matched for this name' : 'Pay rates not uploaded'}</em>
          </div>
        )}
      </div>
    </div>
  );
}

function HomepageTab({ report, history, weeklyHistory, fallbackEmployeesByStore, news, events, reviews, onOpenNews, canPost, onAddNews, onAddEvent, newsGroups, onImageError, rankToken, rankRole, payTracker = null, onPayPick = null, payFocusName = null, maintenance = null, userName = '' }) {
  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const sortedNews = useMemo(() => [...news].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')), [news]);
  const reportUsable = report && !isReportStale(report);
  const historicalAsOf = useMemo(() => {
    if (reportUsable) return null;
    const dates = Object.keys(history || {}).map(k => history[k].date).filter(Boolean);
    return dates.length ? dates.sort().slice(-1)[0] : null;
  }, [reportUsable, history]);
  // Only matters once there's no live report to show instead — picks which
  // historical window the Top 10 charts pull from. 'week' is the most
  // recently *completed* Mon–Sun week (not week-to-date, which looks sparse
  // early in the week); 'mtd' is month-to-date.
  const [top10Period, setTop10Period] = useState('mtd'); // 'week' | 'mtd' — defaults to Month to Date so it matches every other tab's default, no click needed
  const top10Range = top10Period === 'mtd' ? getCurrentMonthRange() : getLastFullWeekRange();
  const storeRows = useMemo(() => {
    if (reportUsable) return report.stores.map(s => ({ name: s.name, code: s.code, ...s.totals }));
    const totals = getRangeTotals(history, weeklyHistory, top10Range.start, top10Range.end);
    return Object.entries(totals).map(([code, t]) => ({ name: STORE_CODE_TO_NAME[code] || `Store ${code}`, code, ...historyTotalsToReportShape(t) }));
  }, [reportUsable, report, history, weeklyHistory, top10Range.start, top10Range.end]);
  // Same shape as storeRows but flattened to one row per employee — mirrors
  // EmployeesTab's own report.allEmployees / historical-flatten split. Whichever
  // report/history this user's role already got scoped to server-side (see
  // api/scoped-data.js) is what these are built from, so a District Leader's
  // Top 10 here is automatically limited to their own stores/employees, same
  // as every other tab — nothing extra to gate on the frontend.
  const employeeRows = useMemo(() => {
    if (reportUsable) return report.allEmployees;
    const totals = getRangeTotals(history, weeklyHistory, top10Range.start, top10Range.end);
    return Object.entries(totals).flatMap(([code, t]) => {
      const shape = historyTotalsToReportShape(t);
      const storeName = STORE_CODE_TO_NAME[code] || `Store ${code}`;
      return shape.employees.map(e => ({ ...e, store: storeName }));
    });
  }, [reportUsable, report, history, weeklyHistory, top10Range.start, top10Range.end]);
  const [top10Mode, setTop10Mode] = useState('store'); // 'store' | 'employee'
  const top10Rows = top10Mode === 'employee' ? employeeRows : storeRows;
  const top10Metrics = top10Mode === 'employee' ? EMPLOYEE_METRICS : STORE_METRICS;

  // Managers and DLs only have their own stores' data, so their charts come
  // from api/store-rank.js instead, in the Stores view only: a manager gets
  // their store's company rank with the 5 stores above and below, a DL gets
  // the company-wide Top 10 stores. The Employees view is unchanged — still
  // just the DL's / manager's own employees.
  const rankStart = reportUsable ? report.startDateISO : top10Range.start;
  const rankEnd = reportUsable ? report.endDateISO : top10Range.end;
  const rankKey = rankToken && rankStart && rankEnd ? `${rankStart}|${rankEnd}` : null;
  const [rank, setRank] = useState({ key: null, data: null, error: null });
  useEffect(() => {
    if (!rankKey) return;
    let cancelled = false;
    setRank({ key: rankKey, data: null, error: null });
    storeRank(rankToken, rankStart, rankEnd).then(res => {
      if (!cancelled) setRank({ key: rankKey, data: res.ok ? res : null, error: res.ok ? null : res.error });
    });
    return () => { cancelled = true; };
  }, [rankKey, rankToken, rankStart, rankEnd]);
  const rankData = rank.key === rankKey ? rank.data : null;
  const usesCompanyRank = !!rankKey && top10Mode === 'store';
  const rankLoading = usesCompanyRank && !rankData && !(rank.key === rankKey && rank.error);
  const rankFailed = usesCompanyRank && rank.key === rankKey && !!rank.error;
  const chartPropsFor = key => {
    if (!usesCompanyRank || !rankData) return { rows: top10Rows };
    if (rankRole === 'district_leader') {
      return { rows: rankData.top10?.stores?.[key] || [] };
    }
    const win = Object.values(rankData.windows?.[key] || {})[0];
    return win ? { rows: [], rankWindow: win.map(r => ({ ...r, [key]: r.value })) } : { rows: [] };
  };
  const [lightboxImage, setLightboxImage] = useState(null);
  const { activeKey: bitmojiKey, img: bitmojiImg } = useBitmojiCycler(HOMEPAGE_BITMOJI_SLOTS);
  const [quickPost, setQuickPost] = useState(null); // null | 'news' | 'event'
  const closeQuickPost = useCallback(() => setQuickPost(null), []);
  const existingGroups = useMemo(() => (newsGroups || []).map(g => g.name), [newsGroups]);

  return (
    <div className="tab-content">
      {quickPost && (
        <HomepageQuickPostModal
          kind={quickPost} onClose={closeQuickPost} onAddNews={onAddNews} onAddEvent={onAddEvent}
          existingGroups={existingGroups} onImageError={onImageError}
        />
      )}
      <div className="homepage-hero">
        {payTracker ? (
          // With the pay tracker: welcome, date, post buttons and blurb stack
          // on the left, and the tracker card stretches across the rest.
          <>
            <div className="homepage-hero-left">
              <p className="homepage-hero-title">Welcome back 👋</p>
              <p className="homepage-hero-eyebrow">{fmtDateLong(todayISO)}</p>
              {canPost && (
                <div className="homepage-hero-actions">
                  <button type="button" className="homepage-hero-action" onClick={() => setQuickPost('news')}>📣 Post Update</button>
                  <button type="button" className="homepage-hero-action" onClick={() => setQuickPost('event')}>📅 Post Event</button>
                </div>
              )}
              <p className="homepage-hero-blurb homepage-hero-blurb--left">Catch up on the latest news, see what's coming up, and find out who's leading the pack. Let's make it a great day! ✂️</p>
            </div>
            <PayTrackerCard data={payTracker} onPick={onPayPick} pickedName={payFocusName} />
          </>
        ) : (
          <>
            <div>
              <p className="homepage-hero-title">Welcome back 👋</p>
              <p className="homepage-hero-eyebrow">{fmtDateLong(todayISO)}</p>
            </div>
            <p className="homepage-hero-blurb">Catch up on the latest news, see what's coming up, and find out who's leading the pack. Let's make it a great day! ✂️</p>
            {canPost && (
              <div className="homepage-hero-actions">
                <button type="button" className="homepage-hero-action" onClick={() => setQuickPost('news')}>📣 Post Update</button>
                <button type="button" className="homepage-hero-action" onClick={() => setQuickPost('event')}>📅 Post Event</button>
              </div>
            )}
          </>
        )}
        <BitmojiPeek img={bitmojiImg} active={bitmojiKey === 'hero'} corner="bottom-right" />
      </div>

      <div className="homepage-grid">
        <div className="homepage-main">
          <div className="homepage-section">
            <p className="section-label">📣 News &amp; Updates</p>
            {sortedNews.length ? (
              <NewsCarousel news={sortedNews} onOpenPost={onOpenNews} newsGroups={newsGroups} />
            ) : <p className="empty-note">No news posted yet — post one from Setup → Homepage.</p>}
            <BitmojiPeek img={bitmojiImg} active={bitmojiKey === 'news'} corner="top-right" />
          </div>

          <div className="homepage-section">
            <p className="section-label">📅 Upcoming Events</p>
            <FeaturedEvents events={events} todayISO={todayISO} onImageClick={setLightboxImage} />
            <EventsCalendar events={events} todayISO={todayISO} />
            <BitmojiPeek img={bitmojiImg} active={bitmojiKey === 'events'} corner="bottom-left" />
          </div>

          <div className="homepage-section">
            <div className="ledger-head-row">
              <p className="section-label">🏆 Top 10 Leaderboards</p>
              <div className="view-toggle">
                <button className={`view-toggle-btn ${top10Mode === 'store' ? 'active' : ''}`} onClick={() => setTop10Mode('store')}>Stores</button>
                <button className={`view-toggle-btn ${top10Mode === 'employee' ? 'active' : ''}`} onClick={() => setTop10Mode('employee')}>Employees</button>
              </div>
            </div>
            {!reportUsable && (
              <div className="ledger-head-row">
                <div className="view-toggle">
                  <button className={`view-toggle-btn ${top10Period === 'week' ? 'active' : ''}`} onClick={() => setTop10Period('week')}>Past 7 Days</button>
                  <button className={`view-toggle-btn ${top10Period === 'mtd' ? 'active' : ''}`} onClick={() => setTop10Period('mtd')}>Month to Date</button>
                </div>
                <p className="section-hint" style={{ margin: 0 }}>{fmtDateLong(top10Range.start)}–{fmtDateLong(top10Range.end)}</p>
              </div>
            )}
            {historicalAsOf && <p className="section-hint">Data current through {fmtDateLong(historicalAsOf)} (Sales-Accrual/Attendance — no current Stylist Report on file).</p>}
            {usesCompanyRank && (
              <p className="section-hint">
                {rankRole === 'district_leader'
                  ? `Company-wide Top 10 stores${rankData ? ` (out of ${rankData.storeCount})` : ''}.`
                  : `Where your store ranks company-wide${rankData ? ` out of ${rankData.storeCount} stores` : ''}, with the 5 stores above and below you.`}
              </p>
            )}
            {rankFailed && <p className="empty-note">Couldn't load company rankings: {rank.error}</p>}
            {rankLoading ? (
              <p className="empty-note">Loading company rankings…</p>
            ) : rankFailed ? null : (top10Rows.length || usesCompanyRank) ? (
              <div className="homepage-top10-grid">
                {TOP_TEN_METRICS.map(m => (
                  <TopTenChart
                    key={`${top10Mode}-${m.key}`} title={m.label} emoji={m.emoji} metricKey={m.key} {...chartPropsFor(m.key)}
                    formatter={top10Metrics.find(sm => sm.key === m.key).fmt} color={m.color}
                  />
                ))}
              </div>
            ) : <p className="empty-note">Upload a stylist report, or run a Sales-Accrual/Attendance historical import, to see the Top 10 leaderboards.</p>}
            <BitmojiPeek img={bitmojiImg} active={bitmojiKey === 'top10'} corner="bottom-right" />
          </div>
        </div>

        <div className="homepage-sidebar">
          <ReviewSpotlightWidget report={report} fallbackEmployeesByStore={fallbackEmployeesByStore} reviews={reviews} bitmojiImg={bitmojiImg} bitmojiActive={bitmojiKey === 'spotlight'} />
          {maintenance && LEADERS.includes(rankRole) && <MaintenanceRequestWidget {...maintenance} />}
          {maintenance && <FriendsWithScissorsWidget token={maintenance.token} userName={rankRole === 'owner' ? '' : userName} storeCodes={maintenance.storeCodes} disabledNote={maintenance.disabledNote} />}
          <CoreValuesWidget bitmojiImg={bitmojiImg} bitmojiActive={bitmojiKey === 'corevalues'} />
          <SiteTipsWidget role={rankRole} />
        </div>
      </div>

      {lightboxImage && <ImageLightbox src={lightboxImage} onClose={() => setLightboxImage(null)} />}
    </div>
  );
}

// Full-post overlay opened from a News tile tap (or a Homepage card deep
// link) — the tiles themselves are compact, so this is where the full
// header image, body text, and PDF actually get read.
function NewsPostModal({ post, onClose, hasSignedOff, onSignOff }) {
  useEffect(() => {
    if (!post) return;
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [post, onClose]);
  if (!post) return null;
  return (
    <div className="news-modal-overlay" onClick={onClose}>
      <div className="news-modal-panel" onClick={e => e.stopPropagation()}>
        <button type="button" className="news-modal-close" onClick={onClose} aria-label="Close">✕</button>
        {post.headerImage && <img className="news-post-image" src={post.headerImage} alt="" />}
        <p className="news-post-date">{fmtDateLong(post.date)}{post.group ? ` · 🏷 ${post.group}` : ''}</p>
        <p className="news-post-title">{post.title}</p>
        {post.body && <p className="news-post-text">{post.body}</p>}
        {post.link && (
          <a className="news-post-pdf-link" href={post.link} target="_blank" rel="noopener noreferrer">🔗 Visit link</a>
        )}
        {getNewsPdfs(post).map((pdf, i) => (
          <div key={`${pdf.name}-${i}`} className="news-post-pdf">
            <NewsPdfView pdf={pdf} />
          </div>
        ))}
        {post.requireSignoff && (
          <label className={`news-signoff-check news-signoff-confirm ${hasSignedOff ? 'news-signoff-confirm--done' : ''}`}>
            <input type="checkbox" checked={!!hasSignedOff} disabled={hasSignedOff} onChange={() => onSignOff && onSignOff(post.id)} />
            <span>{hasSignedOff ? '✅ You confirmed you read this' : 'Check to confirm you’ve read this'}</span>
          </label>
        )}
      </div>
    </div>
  );
}

// ─── HSA tab ────────────────────────────────────────────────────────────────
// Hair Stylist Academy — the class schedule uploaded via Setup > HSA (merged
// into the same `events`/homepage_events the Homepage calendar reads, tagged
// `source: 'hsa'`) shown here as a sign-up-able list. Anyone can sign up;
// everyone sees the full roster for every class, live off the same
// `hsaSignups` state everyone else's page loads. The owner can remove a
// mis-entered sign-up.
function HsaSignUpForm({ onSubmit, initial, submitLabel = 'Confirm', onCancel }) {
  const [name, setName] = useState(initial?.name || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [store, setStore] = useState(initial?.store || '');
  const storeNames = useMemo(() => [...new Set(Object.values(STORE_CODE_TO_NAME))].sort(), []);
  // DL is derived from the store, not a fifth thing to type — the app
  // already has an authoritative store → DL mapping (leaderSections())
  // used everywhere else, so letting someone free-type their own DL name
  // would just invite typos/mismatches against the store they picked.
  const dl = useMemo(() => {
    if (!store) return '';
    const code = getCodeForStoreName(store);
    const info = code ? getLeaderForStoreCode(code) : null;
    return info ? info.leaderName : 'Unassigned';
  }, [store]);
  const valid = name.trim() && phone.trim() && store;
  const submit = e => {
    e.preventDefault();
    if (!valid) return;
    onSubmit(name, phone, store, dl);
  };
  return (
    <form className="hsa-signup-form" onSubmit={submit}>
      <input className="text-input" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} autoFocus />
      <input className="text-input" type="tel" placeholder="Phone number" value={phone} onChange={e => setPhone(e.target.value)} />
      <select className="sort-select" value={store} onChange={e => setStore(e.target.value)} required>
        <option value="">Store…</option>
        {storeNames.map(n => <option key={n} value={n}>{n}</option>)}
      </select>
      <span className="hsa-dl-preview">{store ? `DL: ${dl}` : ''}</span>
      <button type="submit" className="btn-primary" disabled={!valid}>{submitLabel}</button>
      {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      <p className="hsa-signup-privacy-note">Your phone number is kept private — only the owner can see it.</p>
    </form>
  );
}

// Add/edit form for a class — shared by "+ Add Class" (blank) and each
// card's "✎ Edit" (pre-filled). `existingEventTypes` feeds a datalist so an
// owner grouping/re-grouping classes by type tends to reuse an existing
// label instead of a near-duplicate ("Fade Class" vs "Fade class").
function HsaClassForm({ initial, existingEventTypes, submitLabel, onSubmit, onCancel }) {
  const [date, setDate] = useState(initial?.date || '');
  const [eventType, setEventType] = useState(initial?.eventType || '');
  const [location, setLocation] = useState(initial?.location || '');
  const [time, setTime] = useState(initial?.time || '');
  // Optional — only a class that actually runs more than one day (e.g. a
  // week-long HSA session) needs this; leave it blank for a normal one-day
  // class, same as before this field existed.
  const [endDate, setEndDate] = useState(initial?.endDate || '');
  const valid = date && eventType.trim() && (!endDate || endDate >= date);
  const submit = e => {
    e.preventDefault();
    if (!valid) return;
    onSubmit(date, eventType.trim(), location.trim(), time.trim(), endDate || null);
  };
  return (
    <form className="hsa-class-form" onSubmit={submit}>
      <input className="text-input" type="date" value={date} onChange={e => setDate(e.target.value)} required />
      <input className="text-input" list="hsa-event-type-options" placeholder="Class type (e.g. HSA, Fade Class)" value={eventType} onChange={e => setEventType(e.target.value)} required />
      <datalist id="hsa-event-type-options">
        {existingEventTypes.map(t => <option key={t} value={t} />)}
      </datalist>
      <input className="text-input" placeholder="Location (optional)" value={location} onChange={e => setLocation(e.target.value)} />
      <input className="text-input" placeholder="Time (optional)" value={time} onChange={e => setTime(e.target.value)} />
      <label className="hsa-class-form-enddate-label">
        End date (optional — only for a class spanning multiple days)
        <input className="text-input" type="date" min={date || undefined} value={endDate} onChange={e => setEndDate(e.target.value)} />
      </label>
      <div className="hsa-class-form-actions">
        <button type="submit" className="btn-primary" disabled={!valid}>{submitLabel}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function HsaClassCard({ cls, signups, isOwner, canEditAny, currentUserName, onSignUp, onRemoveSignup, onEditSignup, onEditClass, onDeleteClass, existingEventTypes }) {
  const [signingUp, setSigningUp] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingSignupId, setEditingSignupId] = useState(null);
  const alreadyIn = currentUserName && signups.some(s => normalizeName(s.name) === normalizeName(currentUserName));
  // Deleting only removes the class card — it never touches the sign-up
  // rows themselves (those live in a separate table, matched by classId).
  // If people are already signed up, warn loudly before removing the only
  // card that shows their names, since after this they'd have no card to
  // appear under (recoverable only by re-adding/re-uploading a class with
  // this exact id).
  const handleDelete = () => {
    const warning = signups.length
      ? `Delete this class? ${signups.length} sign-up${signups.length === 1 ? '' : 's'} recorded against it will no longer show under any class (the sign-up entries themselves aren't deleted — they'll reattach automatically if a class with this same id ever comes back).`
      : 'Delete this class from the schedule?';
    if (window.confirm(warning)) onDeleteClass(cls.id);
  };
  // Editing only ever changes this class's own date/type/location/time —
  // its `id` is passed through untouched by the caller (onEditClass), so
  // every sign-up already recorded against this class (matched by classId)
  // stays attached no matter what the visible details change to.
  if (editing) {
    return (
      <div className="hsa-class-card hsa-class-card--editing">
        <p className="hsa-class-title">Editing class{signups.length ? ` (${signups.length} already signed up — kept)` : ''}</p>
        <HsaClassForm
          initial={cls} existingEventTypes={existingEventTypes} submitLabel="Save changes"
          onSubmit={(date, eventType, location, time, endDate) => { onEditClass(cls.id, date, eventType, location, time, endDate); setEditing(false); }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }
  return (
    <div className="hsa-class-card">
      <div className="hsa-class-head">
        <div>
          <p className="hsa-class-title">{cls.eventType}</p>
          <p className="hsa-class-meta">{cls.endDate && cls.endDate !== cls.date ? `${fmtDateLong(cls.date)} – ${fmtDateLong(cls.endDate)}` : fmtDateLong(cls.date)}{cls.location ? ` · ${cls.location}` : ''}{cls.time ? ` · ${cls.time}` : ''}</p>
        </div>
        <div className="hsa-class-actions">
          {isOwner && !signingUp && <button className="hsa-class-edit" onClick={() => setEditing(true)}>✎ Edit Class</button>}
          {isOwner && !signingUp && <button className="hsa-class-delete" onClick={handleDelete}>✕ Delete Class</button>}
          {!signingUp && (
            <button className="btn-primary btn-secondary" onClick={() => setSigningUp(true)}>
              {alreadyIn ? "✋ Sign up someone else" : '✋ Sign Up'}
            </button>
          )}
        </div>
      </div>
      {signingUp && (
        <HsaSignUpForm
          initial={{ name: currentUserName }}
          onSubmit={(name, phone, store, dl) => { onSignUp(cls, name, phone, store, dl); setSigningUp(false); }}
        />
      )}
      <div className="hsa-roster">
        <p className="hsa-roster-label">{signups.length ? `Signed up (${signups.length})` : 'No one signed up yet'}</p>
        {signups.length > 0 && (
          <ul className="hsa-roster-list">
            {signups.map(s => {
              // Whoever submitted the entry can edit it later — matched
              // against `enteredBy` (the logged-in user who filled out the
              // form, which can differ from `name` if they signed someone
              // else up). Entries from before this field existed fall back
              // to matching on `name` itself. Owner and District Leaders can
              // always edit any entry, not just their own.
              const submitter = s.enteredBy || s.name;
              const ownEntry = currentUserName && normalizeName(submitter) === normalizeName(currentUserName);
              const canEdit = canEditAny || ownEntry;
              // Deletion is narrower than editing: owner and District Leaders
              // can edit any entry (canEditAny), but deleting someone else's
              // entry stays owner-only — a DL (or anyone) can only delete an
              // entry they personally submitted.
              const canDelete = isOwner || ownEntry;
              if (editingSignupId === s.id) {
                return (
                  <li key={s.id} className="hsa-roster-editing">
                    <HsaSignUpForm
                      initial={{ name: s.name, phone: s.phone, store: s.store }}
                      submitLabel="Save changes"
                      onCancel={() => setEditingSignupId(null)}
                      onSubmit={(name, phone, store, dl) => { onEditSignup(s.id, name, phone, store, dl); setEditingSignupId(null); }}
                    />
                  </li>
                );
              }
              return (
                <li key={s.id}>
                  <strong>{s.name}</strong><FocusTag name={s.name} />{s.store ? ` — ${s.store}` : ''}{s.dl ? ` (DL: ${s.dl})` : ''}{isOwner && s.phone ? ` · 📞 ${s.phone}` : ''}
                  {canEdit && <button className="hsa-roster-edit" onClick={() => setEditingSignupId(s.id)}>✎</button>}
                  {canDelete && <button className="btn-ghost btn-danger hsa-roster-remove" onClick={() => onRemoveSignup(s.id)}>✕</button>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function HsaTab({ events, hsaSignups, currentUser, onSignUp, onRemoveSignup, onEditSignup, onAddClass, onEditClass, onDeleteClass }) {
  const [query, setQuery] = useState('');
  const [showPast, setShowPast] = useState(false);
  const [groupByType, setGroupByType] = useState(false);
  const [addingClass, setAddingClass] = useState(false);
  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isOwner = currentUser.role === 'owner';
  // District Leaders can edit any sign-up entry too, not just ones they
  // personally submitted — same privilege as owner for this one action.
  const canEditAny = isOwner || currentUser.role === 'district_leader';

  const allHsaEvents = useMemo(() => events.filter(ev => ev.source === 'hsa'), [events]);
  const existingEventTypes = useMemo(() => [...new Set(allHsaEvents.map(ev => ev.eventType))].sort(), [allHsaEvents]);

  const classes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allHsaEvents
      .filter(ev => showPast || (ev.endDate || ev.date) >= todayISO)
      .filter(ev => !q || ev.eventType.toLowerCase().includes(q) || (ev.location || '').toLowerCase().includes(q))
      .sort((a, b) => a.date.localeCompare(b.date) || a.eventType.localeCompare(b.eventType));
  }, [allHsaEvents, query, showPast, todayISO]);

  // Grouped by class type (the "Event" column — HSA, HSA Cert, Manager
  // Training, Fade Class, etc.), groups in alphabetical order, classes
  // within a group staying date-sorted from the `classes` memo above.
  const groups = useMemo(() => {
    if (!groupByType) return null;
    const byType = new Map();
    classes.forEach(cls => {
      if (!byType.has(cls.eventType)) byType.set(cls.eventType, []);
      byType.get(cls.eventType).push(cls);
    });
    return [...byType.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [classes, groupByType]);

  const renderCard = cls => (
    <HsaClassCard
      key={cls.id} cls={cls}
      signups={hsaSignups.filter(s => s.classId === cls.id)}
      isOwner={isOwner} canEditAny={canEditAny} currentUserName={currentUser.name}
      onSignUp={onSignUp} onRemoveSignup={onRemoveSignup} onEditSignup={onEditSignup}
      onEditClass={onEditClass} onDeleteClass={onDeleteClass} existingEventTypes={existingEventTypes}
    />
  );

  return (
    <div className="tab-content">
      <p className="section-hint">Hair Stylist Academy — sign up for a class below. Everyone can see who's already signed up. Classes are uploaded by the owner in Setup &gt; HSA, or added directly below.</p>
      {isOwner && (
        <div className="hsa-owner-tools">
          {!addingClass ? (
            <button className="btn-primary" onClick={() => setAddingClass(true)}>+ Add Class</button>
          ) : (
            <div className="hsa-class-card hsa-class-card--editing">
              <p className="hsa-class-title">New class</p>
              <HsaClassForm
                existingEventTypes={existingEventTypes} submitLabel="Add class"
                onSubmit={(date, eventType, location, time, endDate) => { onAddClass(date, eventType, location, time, endDate); setAddingClass(false); }}
                onCancel={() => setAddingClass(false)}
              />
            </div>
          )}
        </div>
      )}
      <SearchBox value={query} onChange={setQuery} placeholder="Search classes or locations…" />
      <div className="view-toggle">
        <button className={`view-toggle-btn ${!showPast ? 'active' : ''}`} onClick={() => setShowPast(false)}>Upcoming</button>
        <button className={`view-toggle-btn ${showPast ? 'active' : ''}`} onClick={() => setShowPast(true)}>All (incl. past)</button>
      </div>
      <div className="view-toggle">
        <button className={`view-toggle-btn ${!groupByType ? 'active' : ''}`} onClick={() => setGroupByType(false)}>By Date</button>
        <button className={`view-toggle-btn ${groupByType ? 'active' : ''}`} onClick={() => setGroupByType(true)}>By Class Type</button>
      </div>
      {!classes.length ? (
        <p className="empty-note">{showPast ? 'No classes match your search.' : 'No upcoming classes on file — check back once a new schedule is uploaded.'}</p>
      ) : groupByType ? (
        groups.map(([eventType, groupClasses]) => (
          <div key={eventType} className="hsa-type-group">
            <p className="section-label">{eventType} <span className="hsa-type-group-count">({groupClasses.length})</span></p>
            <div className="hsa-class-list">{groupClasses.map(renderCard)}</div>
          </div>
        ))
      ) : (
        <div className="hsa-class-list">{classes.map(renderCard)}</div>
      )}
    </div>
  );
}

// ─── Leases tab (owner-only) ────────────────────────────────────────────────
// Flattens every store's lease into one list of upcoming critical dates —
// term end ("Lease Expires"), each renewal option's notice deadline, and any
// ad hoc criticalDates row — shared by LeasesTab's own calendar view and
// Tilly's context (buildAIContext, above) so the two never drift into
// different orderings/labels for the same underlying data.
function flattenLeaseCriticalDates(leases) {
  const rows = [];
  Object.entries(leases || {}).forEach(([code, record]) => {
    const storeName = leaseStoreName(code);
    if (record.termEnd) rows.push({ id: `${code}-term-end`, code, storeName, label: 'Lease Expires', date: record.termEnd, notes: '' });
    (record.renewalOptions || []).forEach(ro => {
      if (ro.noticeByDate) rows.push({ id: ro.id, code, storeName, label: `Renewal Notice Deadline${ro.years ? ` (${ro.years}-yr option)` : ''}`, date: ro.noticeByDate, notes: ro.notes || '' });
    });
    (record.criticalDates || []).forEach(cd => {
      if (cd.date) rows.push({ id: cd.id, code, storeName, label: cd.label || 'Critical Date', date: cd.date, notes: cd.notes || '' });
    });
  });
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

// The headline list the owner actually wants at the top of this tab: leases
// (term end specifically, not renewal deadlines/ad hoc dates too) expiring
// within a fixed 180-day window — distinct from flattenLeaseCriticalDates
// above, which has no time cutoff and covers every kind of critical date.
const LEASE_EXPIRING_WINDOW_DAYS = 180;
function getExpiringLeases(leases, todayISO) {
  const cutoff = new Date(todayISO);
  cutoff.setDate(cutoff.getDate() + LEASE_EXPIRING_WINDOW_DAYS);
  const cutoffISO = cutoff.toISOString().slice(0, 10);
  return Object.entries(leases || {})
    .filter(([, record]) => record.termEnd && record.termEnd >= todayISO && record.termEnd <= cutoffISO)
    .map(([code, record]) => ({ code, storeName: leaseStoreName(code), termEnd: record.termEnd, landlordName: record.landlordName }))
    .sort((a, b) => a.termEnd.localeCompare(b.termEnd));
}

// Shared by the per-store "+ Add documents" control and the bulk-upload
// modal below. Gets a one-time signed upload URL from api/lease-files.js
// (owner-only, service-role-gated) then uploads the actual file bytes
// straight from the browser to Supabase Storage — the file never passes
// through our own serverless function, so Vercel's request-body size limit
// never applies here.
async function uploadLeaseFile(token, storeCode, file) {
  const urlRes = await leaseUploadUrl(token, storeCode, file.name);
  if (!urlRes.ok) throw new Error(urlRes.error || 'Could not get an upload URL.');
  const { error } = await supabase.storage.from('lease-documents').uploadToSignedUrl(urlRes.path, urlRes.uploadToken, file);
  if (error) throw new Error(error.message);
  return { id: genId(), name: file.name, path: urlRes.path, size: file.size, uploadedAt: new Date().toISOString() };
}

// Add/edit form for one store's whole lease record — shared by the "+ Add
// Lease" flow (blank) and each card's "✎ Edit" (pre-filled). Always submits
// the complete record (including the renewalOptions/criticalDates arrays in
// full, not a diff) since the server-side patch merge shallow-merges this
// object into whatever's stored — see handleSaveLease.
function LeaseForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [address, setAddress] = useState(initial?.address || '');
  const [landlordName, setLandlordName] = useState(initial?.landlordName || '');
  const [landlordContact, setLandlordContact] = useState(initial?.landlordContact || '');
  const [baseRent, setBaseRent] = useState(initial?.baseRent ?? '');
  const [rentEscalation, setRentEscalation] = useState(initial?.rentEscalation || '');
  const [termStart, setTermStart] = useState(initial?.termStart || '');
  const [termEnd, setTermEnd] = useState(initial?.termEnd || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [renewalOptions, setRenewalOptions] = useState(initial?.renewalOptions || []);
  const [criticalDates, setCriticalDates] = useState(initial?.criticalDates || []);

  const addRenewalOption = () => setRenewalOptions(prev => [...prev, { id: genId(), years: '', noticeByDate: '', notes: '' }]);
  const updateRenewalOption = (id, field, value) => setRenewalOptions(prev => prev.map(ro => ro.id === id ? { ...ro, [field]: value } : ro));
  const removeRenewalOption = id => setRenewalOptions(prev => prev.filter(ro => ro.id !== id));

  const addCriticalDate = () => setCriticalDates(prev => [...prev, { id: genId(), label: '', date: '', notes: '' }]);
  const updateCriticalDate = (id, field, value) => setCriticalDates(prev => prev.map(cd => cd.id === id ? { ...cd, [field]: value } : cd));
  const removeCriticalDate = id => setCriticalDates(prev => prev.filter(cd => cd.id !== id));

  const submit = e => {
    e.preventDefault();
    onSubmit({
      address: address.trim(),
      landlordName: landlordName.trim(),
      landlordContact: landlordContact.trim(),
      baseRent: baseRent === '' ? 0 : Number(baseRent),
      rentEscalation: rentEscalation.trim(),
      termStart, termEnd,
      notes: notes.trim(),
      // Drop a renewal-option/critical-date row the owner started but never
      // finished (no date/label entered) rather than saving an empty entry.
      renewalOptions: renewalOptions.filter(ro => ro.noticeByDate).map(ro => ({ ...ro, years: ro.years === '' ? null : Number(ro.years) })),
      criticalDates: criticalDates.filter(cd => cd.date && cd.label.trim()).map(cd => ({ ...cd, label: cd.label.trim(), notes: cd.notes.trim() })),
    });
  };

  return (
    <form className="lease-form" onSubmit={submit}>
      <input className="text-input" placeholder="Store address" value={address} onChange={e => setAddress(e.target.value)} />
      <input className="text-input" placeholder="Landlord name" value={landlordName} onChange={e => setLandlordName(e.target.value)} />
      <input className="text-input" placeholder="Landlord contact (phone/email)" value={landlordContact} onChange={e => setLandlordContact(e.target.value)} />
      <input className="text-input" type="number" min="0" placeholder="Base rent ($/mo)" value={baseRent} onChange={e => setBaseRent(e.target.value)} />
      <input className="text-input" placeholder="Rent escalation (e.g. 3%/yr each Jan 1)" value={rentEscalation} onChange={e => setRentEscalation(e.target.value)} />
      <label className="lease-form-label">Term start
        <input className="text-input" type="date" value={termStart} onChange={e => setTermStart(e.target.value)} />
      </label>
      <label className="lease-form-label">Term end (lease expiration)
        <input className="text-input" type="date" value={termEnd} onChange={e => setTermEnd(e.target.value)} />
      </label>
      <textarea className="text-input lease-form-notes" placeholder="Notes" value={notes} onChange={e => setNotes(e.target.value)} />

      <div className="lease-form-subsection">
        <p className="lease-form-subsection-title">Renewal options</p>
        {renewalOptions.map(ro => (
          <div key={ro.id} className="lease-form-row">
            <input className="text-input" type="number" min="0" placeholder="Years" value={ro.years} onChange={e => updateRenewalOption(ro.id, 'years', e.target.value)} />
            <input className="text-input" type="date" value={ro.noticeByDate} onChange={e => updateRenewalOption(ro.id, 'noticeByDate', e.target.value)} />
            <input className="text-input" placeholder="Notes" value={ro.notes} onChange={e => updateRenewalOption(ro.id, 'notes', e.target.value)} />
            <button type="button" className="btn-ghost btn-danger lease-form-remove" onClick={() => removeRenewalOption(ro.id)}>✕</button>
          </div>
        ))}
        <button type="button" className="link-btn" onClick={addRenewalOption}>+ Add renewal option</button>
      </div>

      <div className="lease-form-subsection">
        <p className="lease-form-subsection-title">Other critical dates (CAM reconciliation, insurance renewal, etc.)</p>
        {criticalDates.map(cd => (
          <div key={cd.id} className="lease-form-row">
            <input className="text-input" placeholder="Label" value={cd.label} onChange={e => updateCriticalDate(cd.id, 'label', e.target.value)} />
            <input className="text-input" type="date" value={cd.date} onChange={e => updateCriticalDate(cd.id, 'date', e.target.value)} />
            <input className="text-input" placeholder="Notes" value={cd.notes} onChange={e => updateCriticalDate(cd.id, 'notes', e.target.value)} />
            <button type="button" className="btn-ghost btn-danger lease-form-remove" onClick={() => removeCriticalDate(cd.id)}>✕</button>
          </div>
        ))}
        <button type="button" className="link-btn" onClick={addCriticalDate}>+ Add critical date</button>
      </div>

      <div className="lease-form-actions">
        <button type="submit" className="btn-primary">{submitLabel}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function LeaseFileRow({ file, onView, onDelete }) {
  const kb = file.size ? Math.round(file.size / 1024) : null;
  const sizeLabel = kb == null ? '' : kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
  return (
    <li className="lease-file-row">
      <span className="lease-file-name">{file.name}</span>
      {sizeLabel && <span className="lease-file-size">{sizeLabel}</span>}
      <span className="lease-file-actions">
        <button type="button" className="link-btn" onClick={() => onView(file.path)}>View</button>
        <button type="button" className="link-btn lease-file-remove" onClick={() => onDelete(file)}>Remove</button>
      </span>
    </li>
  );
}

// Per-store document list + uploader — used inside LeaseDetailModal. Kept
// separate from the bulk-upload flow (BulkLeaseUploadModal below) since this
// one always has exactly one destination store, so it can upload and save
// immediately with no store-matching/review step.
function LeaseFilesPanel({ storeCode, files, token, onFilesChange, onView, onDelete, showToast }) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);

  const handlePick = async e => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    setUploading(true);
    const uploaded = [];
    const failed = [];
    for (const file of picked) {
      try {
        uploaded.push(await uploadLeaseFile(token, storeCode, file));
      } catch (err) {
        failed.push(`${file.name} (${err.message})`);
      }
    }
    setUploading(false);
    if (uploaded.length) onFilesChange([...(files || []), ...uploaded]);
    if (failed.length) showToast(`${failed.length} file(s) failed to upload: ${failed.join(', ')}`, 'error');
  };

  return (
    <div className="lease-files-panel">
      <p className="lease-form-subsection-title">Documents ({(files || []).length})</p>
      {!files?.length ? (
        <p className="empty-note">No documents on file for this store yet.</p>
      ) : (
        <ul className="lease-file-list">
          {files.map(f => <LeaseFileRow key={f.id} file={f} onView={onView} onDelete={onDelete} />)}
        </ul>
      )}
      <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={handlePick} />
      <button type="button" className="btn-secondary" disabled={uploading} onClick={() => inputRef.current?.click()}>
        {uploading ? 'Uploading…' : '+ Add documents'}
      </button>
    </div>
  );
}

// One store's full detail — term info (editable) plus its document list.
// Opened by clicking any cell in the LeaseCake-style store grid below,
// including a store with no lease/files on file yet (record is undefined),
// so this doubles as the "add a lease" flow the old picker used to be.
function LeaseDetailModal({ storeCode, record, token, onClose, onSaveLease, onSaveFiles, onViewFile, onDeleteFile, showToast }) {
  const [editing, setEditing] = useState(!record);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const storeName = leaseStoreName(storeCode);
  const dates = useMemo(() => flattenLeaseCriticalDates({ [storeCode]: record || {} }), [storeCode, record]);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleScan = async () => {
    if (!record?.files?.length) return;
    setScanning(true);
    const result = await scanLeaseDates(token, storeCode, storeName, record.files);
    setScanning(false);
    if (!result.ok) { showToast(`Couldn't scan documents: ${result.error}`, 'error'); return; }
    if (result.message && !result.result) { showToast(result.message, 'error'); return; }
    const parsed = result.result;
    if (!parsed || (!parsed.termStart && !parsed.termEnd)) {
      showToast(parsed?.reasoning ? `No reliable lease term found: ${parsed.reasoning}` : 'No reliable lease term found in these documents.', 'error');
      return;
    }
    setScanResult(parsed);
    setEditing(true);
  };

  const formInitial = scanResult
    ? { ...(record || {}), termStart: scanResult.termStart || record?.termStart || '', termEnd: scanResult.termEnd || record?.termEnd || '' }
    : record;

  return (
    <div className="news-modal-overlay" onClick={onClose}>
      <div className="news-modal-panel lease-modal-panel" onClick={e => e.stopPropagation()}>
        <button type="button" className="news-modal-close" onClick={onClose} aria-label="Close">✕</button>
        <p className="lease-card-title">{storeName} <span className="lease-modal-code">#{storeCode}</span></p>

        {editing ? (
          <>
            {scanResult && (
              <div className="lease-scan-banner">
                <p>🔍 Scanned from documents (confidence: {scanResult.confidence}){scanResult.sourceDocument ? ` — source: ${scanResult.sourceDocument}` : ''}. {scanResult.reasoning}</p>
                <button type="button" className="link-btn" onClick={() => setScanResult(null)}>Discard scan, keep dates as typed</button>
              </div>
            )}
            <LeaseForm
              key={scanResult ? 'scanned' : 'plain'}
              initial={formInitial}
              submitLabel={record ? 'Save changes' : 'Add lease'}
              onSubmit={rec => { onSaveLease(storeCode, rec); setEditing(false); setScanResult(null); }}
              onCancel={() => { setEditing(false); setScanResult(null); }}
            />
          </>
        ) : (
          <>
            <div className="lease-card-terms">
              <p><strong>Address:</strong> {record.address || '—'}</p>
              <p><strong>Landlord:</strong> {record.landlordName || '—'}{record.landlordContact ? ` (${record.landlordContact})` : ''}</p>
              <p><strong>Base rent:</strong> {record.baseRent ? `${fmt$(record.baseRent)}/mo` : '—'}{record.rentEscalation ? ` · ${record.rentEscalation}` : ''}</p>
              <p><strong>Term:</strong> {record.termStart ? fmtDateLong(record.termStart) : '—'} to {record.termEnd ? fmtDateLong(record.termEnd) : '—'}</p>
              {record.notes && <p className="lease-card-notes">{record.notes}</p>}
            </div>
            <div className="lease-card-actions">
              <button type="button" className="lease-edit" onClick={() => setEditing(true)}>✎ Edit Terms</button>
              {record?.files?.length > 0 && (
                <button type="button" className="btn-secondary" disabled={scanning} onClick={handleScan}>
                  {scanning ? 'Scanning…' : '🔍 Scan documents for dates'}
                </button>
              )}
            </div>
            <div className="lease-card-dates">
              <p className="lease-card-dates-label">Renewal options remaining</p>
              {!(record.renewalOptions || []).length ? (
                <p className="empty-note">No renewal options on file for this store.</p>
              ) : (
                <ul className="lease-card-dates-list">
                  {[...record.renewalOptions].sort((a, b) => (a.noticeByDate || '').localeCompare(b.noticeByDate || '')).map(ro => (
                    <li key={ro.id}>{ro.years ? `${ro.years}-year option` : 'Renewal option'} — notice by {ro.noticeByDate ? fmtDateLong(ro.noticeByDate) : '—'}{ro.notes ? ` (${ro.notes})` : ''}</li>
                  ))}
                </ul>
              )}
            </div>
            {dates.length > 0 && (
              <div className="lease-card-dates">
                <p className="lease-card-dates-label">Critical dates</p>
                <ul className="lease-card-dates-list">
                  {dates.map(d => <li key={d.id}>{fmtDateLong(d.date)} — {d.label}{d.notes ? ` (${d.notes})` : ''}</li>)}
                </ul>
              </div>
            )}
          </>
        )}

        <LeaseFilesPanel
          storeCode={storeCode} files={record?.files} token={token}
          onFilesChange={files => onSaveFiles(storeCode, files)}
          onView={onViewFile}
          onDelete={file => onDeleteFile(storeCode, file)}
          showToast={showToast}
        />
      </div>
    </div>
  );
}

function LeaseStoreCell({ code, record, onClick }) {
  const name = leaseStoreName(code);
  const inactive = LEASE_INACTIVE_CODES.has(code);
  const fileCount = record?.files?.length || 0;
  return (
    <button type="button" className={`lease-store-cell ${inactive ? 'lease-store-cell--inactive' : ''}`} onClick={onClick}>
      <span className="lease-store-cell-name">{name}</span>
      <span className="lease-store-cell-code">#{code}{inactive ? ' · closed' : ''}</span>
      <span className="lease-store-cell-meta">{record?.termEnd ? `Expires ${fmtDateLong(record.termEnd)}` : 'No lease on file'}</span>
      {fileCount > 0 && <span className="lease-store-cell-files">📄 {fileCount}</span>}
    </button>
  );
}

// ─── Bulk lease document upload (owner-only) ───────────────────────────────
// Lets the owner point at a whole exported folder (or a loose batch of
// files) and have every file matched to its store automatically via
// matchStoreCodeFromPath (leaseStoreDirectory.js) — real Leasecake exports
// always carry the numeric store code somewhere in the file/folder name, in
// every format actually seen (see that file's header comment). Always shows
// a review step before anything uploads, since auto-matching ~300+ files at
// once is exactly the kind of bulk operation that deserves a confirm step
// rather than trusting it silently.
const LEASE_UPLOAD_CONCURRENCY = 4;

function BulkLeaseUploadModal({ leases, token, onClose, onApply, showToast }) {
  const [rows, setRows] = useState([]);
  const [phase, setPhase] = useState('pick'); // pick | review | uploading | done
  const [progress, setProgress] = useState({ done: 0, total: 0, failed: [] });
  const [fillDates, setFillDates] = useState(true);
  const folderInputRef = useRef(null);
  const filesInputRef = useRef(null);

  const storeOptions = useMemo(
    () => Object.keys(LEASE_STORE_CODE_TO_NAME).sort((a, b) => LEASE_STORE_CODE_TO_NAME[a].localeCompare(LEASE_STORE_CODE_TO_NAME[b])),
    []
  );

  const handlePicked = fileList => {
    const picked = Array.from(fileList || []);
    if (!picked.length) return;
    const built = picked.map((file, i) => {
      const relPath = file.webkitRelativePath || file.name;
      const storeCode = matchStoreCodeFromPath(relPath) || '';
      const dates = extractTermDatesFromFilename(file.name);
      return { key: `${i}-${file.name}-${file.size}`, file, relPath, storeCode, dates };
    });
    setRows(built);
    setPhase('review');
  };

  const setRowStore = (key, code) => setRows(prev => prev.map(r => r.key === key ? { ...r, storeCode: code } : r));
  const removeRow = key => setRows(prev => prev.filter(r => r.key !== key));

  const assignedRows = rows.filter(r => r.storeCode);
  const unassignedCount = rows.length - assignedRows.length;
  const dateHitCount = rows.filter(r => r.dates).length;

  const startUpload = async () => {
    setPhase('uploading');
    setProgress({ done: 0, total: assignedRows.length, failed: [] });
    const results = [];
    const failed = [];
    let idx = 0;
    async function worker() {
      while (idx < assignedRows.length) {
        const row = assignedRows[idx++];
        try {
          const uploaded = await uploadLeaseFile(token, row.storeCode, row.file);
          results.push({ storeCode: row.storeCode, uploadedFile: uploaded, dates: row.dates });
        } catch (err) {
          failed.push(`${row.relPath} (${err.message})`);
        }
        setProgress(p => ({ done: p.done + 1, total: p.total, failed: [...failed] }));
      }
    }
    await Promise.all(Array.from({ length: Math.min(LEASE_UPLOAD_CONCURRENCY, assignedRows.length) }, worker));

    // One patch per store: existing files (from the `leases` snapshot this
    // modal was opened with) plus every newly uploaded file, plus a
    // term-date fill-in — but ONLY when that store currently has no dates on
    // file at all, and never overwriting something the owner already
    // entered. A store whose batch contains more than one detected range
    // (multiple lease-history documents) takes the one with the furthest-out
    // end date, on the theory that's the most recent amendment/renewal.
    const patch = {};
    const bestDatesByStore = {};
    results.forEach(({ storeCode, uploadedFile, dates }) => {
      if (!patch[storeCode]) patch[storeCode] = { files: [...((leases[storeCode] || {}).files || [])] };
      patch[storeCode].files.push(uploadedFile);
      if (fillDates && dates) {
        const current = bestDatesByStore[storeCode];
        if (!current || dates.termEnd > current.termEnd) bestDatesByStore[storeCode] = dates;
      }
    });
    let datesApplied = 0;
    Object.entries(bestDatesByStore).forEach(([code, dates]) => {
      const existing = leases[code] || {};
      if (!existing.termStart && !existing.termEnd) {
        patch[code].termStart = dates.termStart;
        patch[code].termEnd = dates.termEnd;
        datesApplied++;
      }
    });

    const result = await onApply(patch);
    setProgress(p => ({ ...p, failed }));
    setPhase('done');
    const okCount = results.length;
    if (result?.ok !== false) {
      showToast(`Uploaded ${okCount} file(s) to ${Object.keys(patch).length} store(s)${datesApplied ? `, filled in lease dates for ${datesApplied} of them` : ''}.`);
    }
  };

  return (
    <div className="news-modal-overlay" onClick={phase === 'uploading' ? undefined : onClose}>
      <div className="news-modal-panel lease-modal-panel" onClick={e => e.stopPropagation()}>
        {phase !== 'uploading' && <button type="button" className="news-modal-close" onClick={onClose} aria-label="Close">✕</button>}
        <p className="lease-card-title">Bulk Upload Lease Documents</p>

        {phase === 'pick' && (
          <div className="lease-bulk-pick">
            <p className="section-hint">
              Pick a whole folder (e.g. an extracted Leasecake export, one subfolder per store) or select loose files directly.
              Each file is matched to a store automatically from the store code already in its name or folder — you'll get to fix anything that doesn't match before anything actually uploads.
            </p>
            <div className="lease-bulk-pick-buttons">
              <button type="button" className="btn-primary" onClick={() => folderInputRef.current?.click()}>Choose a folder…</button>
              <button type="button" className="btn-secondary" onClick={() => filesInputRef.current?.click()}>Choose files…</button>
            </div>
            <input ref={folderInputRef} type="file" webkitdirectory="" directory="" multiple style={{ display: 'none' }} onChange={e => handlePicked(e.target.files)} />
            <input ref={filesInputRef} type="file" multiple style={{ display: 'none' }} onChange={e => handlePicked(e.target.files)} />
          </div>
        )}

        {phase === 'review' && (
          <div className="lease-bulk-review">
            <p className="section-hint">
              {rows.length} file(s) picked — {assignedRows.length} matched to a store{unassignedCount ? `, ${unassignedCount} need a store picked below` : ''}.
              {dateHitCount > 0 ? ` ${dateHitCount} file(s) have a lease term date range in their name.` : ''}
            </p>
            {dateHitCount > 0 && (
              <label className="lease-bulk-fill-toggle">
                <input type="checkbox" checked={fillDates} onChange={e => setFillDates(e.target.checked)} />
                Fill in blank lease start/end dates detected from filenames (never overwrites a date already on file)
              </label>
            )}
            <div className="lease-bulk-table">
              {rows.map(r => (
                <div key={r.key} className={`lease-bulk-row ${!r.storeCode ? 'lease-bulk-row--unmatched' : ''}`}>
                  <span className="lease-bulk-row-name" title={r.relPath}>{r.file.name}</span>
                  <select className="text-input" value={r.storeCode} onChange={e => setRowStore(r.key, e.target.value)}>
                    <option value="">— no store —</option>
                    {storeOptions.map(c => <option key={c} value={c}>{LEASE_STORE_CODE_TO_NAME[c]} (#{c})</option>)}
                  </select>
                  {r.dates && <span className="lease-bulk-row-dates">{r.dates.termStart} → {r.dates.termEnd}</span>}
                  <button type="button" className="btn-ghost btn-danger lease-form-remove" onClick={() => removeRow(r.key)}>✕</button>
                </div>
              ))}
            </div>
            <div className="lease-form-actions">
              <button type="button" className="btn-primary" disabled={!assignedRows.length} onClick={startUpload}>
                Upload {assignedRows.length} file(s){unassignedCount ? ` (skip ${unassignedCount} unmatched)` : ''}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setPhase('pick')}>Start over</button>
            </div>
          </div>
        )}

        {phase === 'uploading' && (
          <div className="lease-bulk-progress">
            <p>Uploading {progress.done} / {progress.total}…</p>
            <div className="lease-bulk-progress-bar"><div className="lease-bulk-progress-fill" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></div>
          </div>
        )}

        {phase === 'done' && (
          <div className="lease-bulk-done">
            <p>Done — {progress.done - progress.failed.length} of {progress.total} file(s) uploaded successfully.</p>
            {progress.failed.length > 0 && (
              <div className="lease-bulk-failed">
                <p className="section-label">Failed ({progress.failed.length})</p>
                <ul>{progress.failed.map(f => <li key={f}>{f}</li>)}</ul>
              </div>
            )}
            <button type="button" className="btn-primary" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}

// Owner-triggered "read every store's already-uploaded documents and fill
// in whatever dates are missing" flow — the answer to bulk-upload's filename
// dates not being available for real Leasecake "Export" folder documents
// (see api/scan-lease-dates.js). Scans sequentially (bounded concurrency)
// since each scan is its own Claude call reading a store's whole PDF set;
// always shows a review step before writing anything, same as bulk upload.
const LEASE_SCAN_CONCURRENCY = 2;

function BulkLeaseScanModal({ leases, token, onClose, onApply, showToast }) {
  const candidates = useMemo(
    () => Object.entries(leases || {})
      .filter(([, rec]) => rec?.files?.length && (!rec.termStart || !rec.termEnd))
      .map(([code]) => code)
      .sort((a, b) => leaseStoreName(a).localeCompare(leaseStoreName(b))),
    [leases]
  );

  const [phase, setPhase] = useState('pick'); // pick | scanning | review | done
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [rows, setRows] = useState([]);

  const startScan = async () => {
    setPhase('scanning');
    setProgress({ done: 0, total: candidates.length });
    const built = [];
    let idx = 0;
    async function worker() {
      while (idx < candidates.length) {
        const code = candidates[idx++];
        const rec = leases[code];
        const storeName = leaseStoreName(code);
        try {
          const res = await scanLeaseDates(token, code, storeName, rec.files);
          if (res.ok && res.result && (res.result.termStart || res.result.termEnd)) {
            built.push({ code, storeName, current: { termStart: rec.termStart, termEnd: rec.termEnd }, scanned: res.result, include: true });
          } else {
            built.push({ code, storeName, current: { termStart: rec.termStart, termEnd: rec.termEnd }, scanned: null, error: res.error || res.message || 'No reliable term found', include: false });
          }
        } catch (err) {
          built.push({ code, storeName, current: { termStart: rec.termStart, termEnd: rec.termEnd }, scanned: null, error: err.message, include: false });
        }
        setProgress(p => ({ done: p.done + 1, total: p.total }));
      }
    }
    await Promise.all(Array.from({ length: Math.min(LEASE_SCAN_CONCURRENCY, candidates.length) }, worker));
    setRows(built.sort((a, b) => a.storeName.localeCompare(b.storeName)));
    setPhase('review');
  };

  const toggleRow = code => setRows(prev => prev.map(r => r.code === code ? { ...r, include: !r.include } : r));
  const includedRows = rows.filter(r => r.scanned && r.include);

  const applyResults = async () => {
    const patch = {};
    includedRows.forEach(r => {
      patch[r.code] = {
        termStart: r.scanned.termStart || r.current.termStart,
        termEnd: r.scanned.termEnd || r.current.termEnd,
      };
    });
    const result = await onApply(patch);
    setPhase('done');
    if (result?.ok !== false) showToast(`Applied scanned lease dates to ${includedRows.length} store(s).`);
  };

  return (
    <div className="news-modal-overlay" onClick={phase === 'scanning' ? undefined : onClose}>
      <div className="news-modal-panel lease-modal-panel" onClick={e => e.stopPropagation()}>
        {phase !== 'scanning' && <button type="button" className="news-modal-close" onClick={onClose} aria-label="Close">✕</button>}
        <p className="lease-card-title">Scan Documents for Lease Dates</p>

        {phase === 'pick' && (
          <div className="lease-bulk-pick">
            <p className="section-hint">
              Scans each store's already-uploaded lease documents for a commencement/expiration date near the term end that's blank — free, local text matching, no AI involved. Picks the furthest-out expiration date found (the most recent renewal/amendment) and the earliest commencement date. Documents that are scanned images with no text layer can't be read this way. Never overwrites a date already on file — only fills in what's blank, and always leaves you a review step before saving.
            </p>
            {!candidates.length ? (
              <p className="empty-note">No stores currently have documents on file with a missing term start or end date.</p>
            ) : (
              <button type="button" className="btn-primary" onClick={startScan}>Scan {candidates.length} store(s)</button>
            )}
          </div>
        )}

        {phase === 'scanning' && (
          <div className="lease-bulk-progress">
            <p>Scanning {progress.done} / {progress.total}…</p>
            <div className="lease-bulk-progress-bar"><div className="lease-bulk-progress-fill" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></div>
          </div>
        )}

        {phase === 'review' && (
          <div className="lease-bulk-review">
            <p className="section-hint">
              {rows.filter(r => r.scanned).length} of {rows.length} store(s) yielded a term — review before applying. Unchecked rows won't be saved.
            </p>
            <div className="lease-bulk-table">
              {rows.map(r => (
                <div key={r.code} className={`lease-bulk-row ${!r.scanned ? 'lease-bulk-row--unmatched' : ''}`}>
                  {r.scanned ? (
                    <label className="lease-scan-row-check">
                      <input type="checkbox" checked={r.include} onChange={() => toggleRow(r.code)} />
                    </label>
                  ) : <span className="lease-scan-row-check" />}
                  <span className="lease-bulk-row-name">{r.storeName} <span className="lease-modal-code">#{r.code}</span></span>
                  {r.scanned ? (
                    <span className="lease-bulk-row-dates" title={r.scanned.reasoning}>
                      {r.scanned.termStart || r.current.termStart || '—'} → {r.scanned.termEnd || r.current.termEnd || '—'} ({r.scanned.confidence})
                    </span>
                  ) : (
                    <span className="lease-bulk-row-dates lease-scan-row-error">{r.error}</span>
                  )}
                </div>
              ))}
            </div>
            <div className="lease-form-actions">
              <button type="button" className="btn-primary" disabled={!includedRows.length} onClick={applyResults}>
                Apply {includedRows.length} store(s)
              </button>
              <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            </div>
          </div>
        )}

        {phase === 'done' && (
          <div className="lease-bulk-done">
            <p>Done — applied scanned dates to {includedRows.length} store(s).</p>
            <button type="button" className="btn-primary" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}

function LeasesTab({ leases, token, onSaveLease, onBulkSaveLeaseUpdates, onDeleteLeaseFile, onViewFile, showToast }) {
  const [query, setQuery] = useState('');
  const [openStoreCode, setOpenStoreCode] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const allCodes = useMemo(
    () => Object.keys(LEASE_STORE_CODE_TO_NAME).sort((a, b) => LEASE_STORE_CODE_TO_NAME[a].localeCompare(LEASE_STORE_CODE_TO_NAME[b])),
    []
  );
  const filteredCodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allCodes;
    return allCodes.filter(c => LEASE_STORE_CODE_TO_NAME[c].toLowerCase().includes(q) || c.includes(q));
  }, [allCodes, query]);

  const expiring = useMemo(() => getExpiringLeases(leases, todayISO), [leases, todayISO]);
  const upcoming = useMemo(() => flattenLeaseCriticalDates(leases).filter(d => d.date >= todayISO), [leases, todayISO]);

  const daysUntil = date => Math.round((new Date(date) - new Date(todayISO)) / 86400000);
  const urgencyClass = days => (days <= 30 ? 'lease-date-badge--urgent' : days <= 90 ? 'lease-date-badge--soon' : 'lease-date-badge--ok');

  return (
    <div className="tab-content">
      <p className="section-hint">Owner-only lease tracker — key terms, critical dates, and documents per store. This data is never sent to any non-owner login.</p>

      <div>
        <p className="section-label">Leases Expiring in the Next 180 Days</p>
        {!expiring.length ? (
          <p className="empty-note">No leases on file are expiring in the next 180 days.</p>
        ) : (
          <div className="lease-upcoming-list">
            {expiring.map(e => {
              const days = daysUntil(e.termEnd);
              return (
                <button key={e.code} type="button" className="lease-upcoming-row lease-upcoming-row--clickable" onClick={() => setOpenStoreCode(e.code)}>
                  <span className={`lease-date-badge ${urgencyClass(days)}`}>{days <= 0 ? 'Due' : `${days}d`}</span>
                  <span className="lease-upcoming-date">{fmtDateLong(e.termEnd)}</span>
                  <span className="lease-upcoming-store">{e.storeName}</span>
                  <span className="lease-upcoming-label">{e.landlordName ? `Landlord: ${e.landlordName}` : 'Lease expires'}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <p className="section-label">Other Upcoming Critical Dates</p>
        {!upcoming.length ? (
          <p className="empty-note">No other upcoming critical dates on file.</p>
        ) : (
          <div className="lease-upcoming-list">
            {upcoming.map(d => {
              const days = daysUntil(d.date);
              return (
                <div key={d.id} className="lease-upcoming-row">
                  <span className={`lease-date-badge ${urgencyClass(days)}`}>{days <= 0 ? 'Due' : `${days}d`}</span>
                  <span className="lease-upcoming-date">{fmtDateLong(d.date)}</span>
                  <span className="lease-upcoming-store">{d.storeName}</span>
                  <span className="lease-upcoming-label">{d.label}{d.notes ? ` — ${d.notes}` : ''}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <div className="lease-stores-head">
          <p className="section-label">Stores</p>
          <button type="button" className="btn-secondary" onClick={() => setScanOpen(true)}>🔍 Scan Documents for Dates</button>
          <button type="button" className="btn-primary" onClick={() => setBulkOpen(true)}>⬆ Bulk Upload Documents</button>
        </div>
        <SearchBox value={query} onChange={setQuery} placeholder="Search stores…" />
        <div className="lease-store-grid">
          {filteredCodes.map(code => (
            <LeaseStoreCell key={code} code={code} record={leases[code]} onClick={() => setOpenStoreCode(code)} />
          ))}
        </div>
        {!filteredCodes.length && <p className="empty-note">No stores match your search.</p>}
      </div>

      {openStoreCode && (
        <LeaseDetailModal
          storeCode={openStoreCode} record={leases[openStoreCode]} token={token}
          onClose={() => setOpenStoreCode(null)}
          onSaveLease={onSaveLease}
          onSaveFiles={(code, files) => onBulkSaveLeaseUpdates({ [code]: { files } })}
          onViewFile={onViewFile}
          onDeleteFile={onDeleteLeaseFile}
          showToast={showToast}
        />
      )}

      {bulkOpen && (
        <BulkLeaseUploadModal
          leases={leases} token={token}
          onClose={() => setBulkOpen(false)}
          onApply={onBulkSaveLeaseUpdates}
          showToast={showToast}
        />
      )}

      {scanOpen && (
        <BulkLeaseScanModal
          leases={leases} token={token}
          onClose={() => setScanOpen(false)}
          onApply={onBulkSaveLeaseUpdates}
          showToast={showToast}
        />
      )}
    </div>
  );
}

// ─── News tab ───────────────────────────────────────────────────────────────
// A grid of small tiles (reusing HomepageMediaCard in its `compact` form)
// grouped under big, colorful headers driven by the manager-curated
// `newsGroups` list — tapping any tile opens the full post in NewsPostModal.
// `openNews` (an object, so a fresh reference on every click re-triggers the
// effect even for the same id) comes from a Homepage card tap and opens that
// post's modal directly — immediately consumed via `onConsumeOpenNews` so
// leaving and returning to this tab (which remounts it) doesn't see a
// still-set `openNews` and reopen the same post uninvited.
function NewsTab({ news, newsGroups, openNews, onConsumeOpenNews, currentUser, newsReads, onSignOff }) {
  const [selectedPost, setSelectedPost] = useState(null);
  const hasSignedOff = selectedPost && (newsReads || []).some(r => r.newsId === selectedPost.id && normalizeName(r.userName) === normalizeName(currentUser?.name || ''));

  useEffect(() => {
    if (!openNews?.id) return;
    const post = news.find(n => n.id === openNews.id);
    if (post) setSelectedPost(post);
    onConsumeOpenNews();
  }, [openNews, news, onConsumeOpenNews]);

  // Ungrouped posts (or posts whose group was since deleted from the
  // manager) form a header-less bucket shown first; named groups follow in
  // the manager's curated order, each cycling a fun emoji by position.
  const buckets = useMemo(() => {
    const registeredNames = new Set(newsGroups.map(g => g.name));
    const byGroup = new Map();
    const ungrouped = [];
    news.forEach(n => {
      if (n.group && registeredNames.has(n.group)) {
        if (!byGroup.has(n.group)) byGroup.set(n.group, []);
        byGroup.get(n.group).push(n);
      } else {
        ungrouped.push(n);
      }
    });
    const byRecency = arr => [...arr].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
    const result = [];
    newsGroups.forEach((g, i) => {
      const posts = byGroup.get(g.name);
      if (posts?.length) result.push({ name: g.name, color: g.color, emoji: NEWS_GROUP_EMOJI[i % NEWS_GROUP_EMOJI.length], posts: byRecency(posts) });
    });
    // Posts with no (or an unregistered) group go last under their own
    // heading. They used to sit first with no label, which read as an
    // unsorted pile above the real groups. `ungrouped: true` keeps their
    // cards on the default news color/icon, not the label's.
    if (ungrouped.length) result.push({ name: NEWS_UNGROUPED_LABEL, ungrouped: true, color: null, emoji: '📰', posts: byRecency(ungrouped) });
    return result;
  }, [news, newsGroups]);

  return (
    <div className="tab-content">
      <p className="section-hint">Company updates and longer-format posts — post new ones, and manage groups, from Setup → Homepage.</p>
      {buckets.length ? buckets.map(b => (
        <div key={b.ungrouped ? '__ungrouped__' : b.name} className="news-group">
          {b.name && (
            <p className="news-group-label" style={b.color ? { '--group-color': b.color } : undefined}>
              <span className="news-group-emoji">{b.emoji}</span>{b.name}
            </p>
          )}
          <div className="news-tile-grid">
            {b.posts.map(n => (
              <HomepageMediaCard
                key={n.id} compact image={n.headerImage} badge={newsPdfBadge(n)}
                isNew={isWithinDays(n.createdAt || n.date, 10)}
                title={n.title} date={fmtDateLong(n.date)} onClick={() => setSelectedPost(n)}
                accent={b.color || NEWS_CARD_COLOR} icon={b.ungrouped ? NEWS_CARD_ICON : b.emoji}
              />
            ))}
          </div>
        </div>
      )) : <p className="empty-note">No news posted yet — post one from Setup → Homepage.</p>}
      <NewsPostModal post={selectedPost} onClose={() => setSelectedPost(null)} hasSignedOff={hasSignedOff} onSignOff={onSignOff} />
    </div>
  );
}

// ─── Overview tab ───────────────────────────────────────────────────────────
// ─── Overview tab (top-10/bottom-10 leaderboards, plus the full store list) ─
// ─── Overview store snapshot ────────────────────────────────────────────────
// Opening a store on Overview shows what the other tabs know about it, under
// its numbers: goal progress, who's bonusing (Team TSTH), reviews, last year,
// coaching and budget. Same dates as the rest of Overview. Each card links to
// its own tab for the full detail. `show` says which cards this login gets.
function SnapGoalBar({ label, actual, goal, fmt, pace, note, pct = false }) {
  const ratio = goal ? actual / goal : 0;
  const heat = goalHeat(actual, goal, pct ? null : pace);
  const p = Math.round(ratio * 100);
  const showPace = !pct && pace != null && pace < 1;
  const shouldBe = showPace ? goal * pace : null;
  return (
    <div className="snap-goal">
      <div className="snap-goal-head">
        <span className="snap-goal-label">{label}</span>
        <span className="snap-goal-pct">{p}%</span>
      </div>
      <div className={`thermo-bar snap-goal-track thermo-bar--${heat.status}`} role="img" aria-label={`${label}: ${fmt(actual)} of ${fmt(goal)}, ${p} percent${heat.text ? `, ${heat.text}` : ''}`}>
        <div className="thermo-fill" style={{ width: `${Math.min(100, ratio * 100)}%` }} />
        {showPace && <div className="thermo-goal-tick" style={{ left: `${pace * 100}%` }} title={`Pace: ${Math.round(pace * 100)}%`} />}
      </div>
      <div className="snap-goal-foot">
        <span><b>{fmt(actual)}</b> of {fmt(goal)}</span>
        {!pct && <span>{actual < goal ? `${fmt(goal - actual)} to go` : `${fmt(actual - goal)} over`}</span>}
        {shouldBe != null && <span>Pace: {fmt(shouldBe)} by now ({actual >= shouldBe ? `${fmt(actual - shouldBe)} ahead` : `${fmt(shouldBe - actual)} behind`})</span>}
        {heat.text && <strong className={`collective-heat collective-heat--${heat.status}`}>{heat.text}</strong>}
      </div>
      {note && <p className="snap-goal-note">{note}</p>}
    </div>
  );
}

function SnapCard({ title, sub, tab, onGoTab, children }) {
  return (
    <section className="snap-card">
      <div className="snap-card-head">
        <div>
          <p className="snap-card-title">{title}</p>
          {sub && <p className="snap-card-sub">{sub}</p>}
        </div>
        {tab && onGoTab && <button type="button" className="snap-link" onClick={() => onGoTab(tab)}>Open {tab} ›</button>}
      </div>
      {children}
    </section>
  );
}

// Change vs last year for a number yoyChange has no format for (SS count).
function snapChange(cur, ly, fmt) {
  if (cur == null || ly == null || !ly) return null;
  const diff = cur - ly;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  return { dir: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat', pct: `${sign}${Math.abs((diff / ly) * 100).toFixed(1)}%`, diff: `${sign}${fmt(Math.abs(diff))}` };
}
const SNAP_STATUS_LABEL = { bonus: 'Bonusing', close: 'Close', under: 'Under' };
const snapQuote = (text, max = 400) => { const t = String(text || '').trim(); return t ? (t.length > max ? `${t.slice(0, max)}…` : t) : '(no written review)'; };

function StoreSnapshot({ onStartVisit = null, s, start, end, ly, history, weeklyHistory, goals, giftCardHistory, reviews, focusStylists, salonChecks, managers, show, onGoTab }) {
  const code = s.code;
  const go = tab => (show.tabs.includes(tab) ? tab : null);
  const pace = goalPace(start, end);

  const goalRows = useMemo(() => {
    const rows = [];
    const g = field => goalForRange(goals, code, field, start, end).value;
    const add = (label, actual, goal, fmt, extra = {}) => { if (goal != null && Number(goal) > 0) rows.push({ label, actual: actual || 0, goal: Number(goal), fmt, pace, ...extra }); };
    add('Sales $', s.sales, g('salesGoal'), fmt$);
    add('Retail $', s.retail, g('retailGoal'), fmt$);
    add('Bottles', s.bottles, g('bottleGoal'), fmtInt);
    add('Color $', s.colorSales, g('colorGoal'), fmt$);
    add('Signature Services', s.signatureSCount, g('signatureSGoal'), fmtInt);
    const attachGoal = goalForRange(goals, code, 'retailAttachGoal', start, end, { rate: true }).value;
    if (attachGoal != null && s.retailAttachPct != null) add('Retail Attach % (color tickets with retail)', s.retailAttachPct * 100, attachGoal, v => `${fmtNum(v, 0)}%`, { pct: true, note: `${s.colorTicketsWithRetail || 0} of ${s.colorTicketCount || 0} color tickets had retail.` });
    if (show.giftCards) {
      const period = giftCardPeriodFor(start, end);
      const gStart = period ? period.start : start;
      const gEnd = period ? periodThrough(period) : end;
      const gc = getGiftCardRangeTotals(giftCardHistory, gStart, gEnd)[code];
      const goal = period ? giftCardPeriodGoal(goals, code, period) : g('giftCardGoal');
      add('Gift Cards $', gc?.giftCards || 0, goal, fmt$, {
        ...(period ? { pace: periodPace(period, gEnd) } : {}),
        note: `${fmtInt(gc?.giftCardCount || 0)} sold${period ? `. This goal runs ${period.label}, so it counts every sale since ${fmtDateLong(period.start)}.` : '.'}`,
      });
    }
    return rows;
  }, [goals, code, start, end, s, pace, show.giftCards, giftCardHistory]);

  const team = useMemo(() => {
    if (!show.team) return null;
    const goal = haircutPriceFor(code) * 2;
    const payRows = buildPayRows({ history, weeklyHistory, tipsHistory: {}, start, end });
    const byName = Object.fromEntries(payRows.map(r => [normalizePersonName(r.name), r]));
    const people = (s.employees || []).filter(e => (e.totalHours || 0) > 0).map(e => {
      const row = byName[normalizePersonName(e.name)];
      const p = { name: e.name, tsth: e.tsth || 0, hours: e.totalHours, sales: e.sales || 0, goal, row };
      const payTsth = row ? row.tsth : p.tsth;
      const payGoal = row ? row.goal : goal;
      return { ...p, status: bonusStatus(p), payTsth, payGoal, gap: payGoal - payTsth, bonusPerHour: row ? row.bonusPerHour : 0, bonus: row ? row.bonus : 0 };
    }).sort((a, b) => b.tsth - a.tsth);
    return { goal, split: bonusSplit(people), people, bonusTotal: people.reduce((a, p) => a + (p.bonus || 0), 0) };
  }, [show.team, code, history, weeklyHistory, start, end, s.employees]);

  const rev = useMemo(() => {
    const list = (reviews?.reviews || []).filter(r => r.code === code).map(r => ({ ...r, day: (r.postedAt || '').slice(0, 10) })).sort((a, b) => b.day.localeCompare(a.day));
    if (!list.length) return null;
    let label = 'on these dates';
    let shown = list.filter(r => r.day >= start && r.day <= end);
    if (!shown.length) { const from = addDaysISO(end, -89); shown = list.filter(r => r.day >= from && r.day <= end); label = 'in the last 90 days (none on these dates)'; }
    const avg = arr => (arr.length ? arr.reduce((a, r) => a + (r.rating || 0), 0) / arr.length : null);
    const negs = shown.filter(isNegativeReview);
    const stars = [5, 4, 3, 2, 1].map(n => ({ n, count: shown.filter(r => r.rating === n).length }));
    const cats = topBuckets(negs, 4).map(b => ({ label: b.label, count: b.count }));
    const mentions = {};
    shown.forEach(r => { const m = detectEmployeeMention(r.message, s.employees); if (m) { mentions[m] = mentions[m] || { pos: 0, neg: 0 }; mentions[m][isNegativeReview(r) ? 'neg' : 'pos'] += 1; } });
    return {
      label, count: shown.length, avg: avg(shown), neg: negs.length, allAvg: avg(list), allCount: list.length, stars, cats,
      mentions: Object.entries(mentions).sort((a, b) => (b[1].pos + b[1].neg) - (a[1].pos + a[1].neg)),
      latest: shown.slice(0, 6).map(r => ({ ...r, mention: detectEmployeeMention(r.message, s.employees) })),
    };
  }, [reviews, code, start, end, s.employees]);

  const lyShape = ly ? historyTotalsToReportShape(ly) : null;
  const lyRows = lyShape ? [
    ['Net Sales', 'sales', fmt$], ['Avg Ticket', 'avgTicket', fmtRate], ['TSTH', 'tsth', fmtRate], ['Hours', 'totalHours', n => fmtInt(Math.round(n))],
    ['Cuts', 'haircuts', fmtInt], ['CPH', 'cph', n => fmtNum(n, 2)], ['Color Sales', 'colorSales', fmt$], ['CPC', 'cpc', n => fmtNum(n)],
    ['Retail', 'retail', fmt$], ['RPC', 'rpc', n => fmtNum(n)], ['Other Svcs', 'otherServices', fmt$], ['OPC', 'opc', n => fmtNum(n)],
    ['Signature Service $', 'signatureS', fmt$], ['Signature Service count', 'signatureSCount', fmtInt],
  ].map(([label, key, fmt]) => ({ label, cur: s[key], ly: lyShape[key], fmt, ch: yoyChange(key, s[key], lyShape[key]) || snapChange(s[key], lyShape[key], fmt) })) : null;

  const coaching = useMemo(() => {
    if (!show.coaching) return null;
    const month = focusMonthKey();
    const byName = Object.fromEntries((s.employees || []).map(e => [normalizePersonName(e.name), e]));
    const focus = focusEntriesList({ [code]: focusStylists?.[code] }).filter(e => e.month === month)
      .map(e => ({ ...e, now: byName[normalizePersonName(e.name)] || null }));
    const visits = salonCheckList({ [code]: salonChecks?.[code] }).slice(0, 3);
    return { focus, visits };
  }, [show.coaching, code, focusStylists, salonChecks, s.employees]);

  const budget = useMemo(() => {
    if (!show.budgets) return null;
    const bp = getCurrentBudgetPeriodRange();
    const t = getRangeTotals(history, weeklyHistory, bp.start, bp.end)[code];
    if (!t) return { empty: true, start: bp.start, end: bp.end };
    const shape = historyTotalsToReportShape(t);
    return { ...computeStoreBudget({ ...shape, code }), shape, start: bp.start, end: bp.end };
  }, [show.budgets, history, weeklyHistory, code]);

  // What sold at this store in the 90 days up to the end of the dates shown
  // (user, 2026-11-16): top products, top color services, every shampoo.
  const sold90 = useMemo(() => {
    const from = addDaysISO(end, -89);
    const t = getRangeTotals(history, weeklyHistory, from, end)[code] || {};
    const top = (m, n) => Object.entries(m || {}).filter(([, v]) => v.qty > 0)
      .sort((a, b) => b[1].qty - a[1].qty || b[1].amount - a[1].amount).slice(0, n)
      .map(([name, v]) => ({ name, qty: Math.round(v.qty), amount: v.amount }));
    const shampoos = top(Object.fromEntries(Object.entries(t.extras || {}).filter(([n]) => /shampoo/i.test(n))), 50);
    return { from, products: top(t.products, 10), color: top(t.colorItems, 10), shampoos, shampooTotal: shampoos.reduce((a, x) => a + x.qty, 0), hasExtras: Object.keys(t.extras || {}).length > 0 };
  }, [history, weeklyHistory, code, end]);

  const manager = managers?.[code];
  return (
    <div className="snap">
      <p className="snap-intro"><b>{s.name}</b> at a glance, {fmtDateLong(start)} – {fmtDateLong(end)}{manager ? <> · Manager: <b>{manager}</b></> : null}. Each section links to its own tab for the full detail.</p>
      {onStartVisit && (
        <div className="snap-visit">
          <span className="snap-visit-label">Start a visit for {s.name}:</span>
          <button type="button" className="snap-visit-btn" onClick={() => onStartVisit('shear-check', code)}>✂️ Shear Check</button>
          <button type="button" className="snap-visit-btn" onClick={() => onStartVisit('salon-visit-report-v2', code)}>📝 Salon Visit Report</button>
          <button type="button" className="snap-visit-btn" onClick={() => onStartVisit('salon-leader-worksheet-v2', code)}>📝 Manager Follow Up</button>
        </div>
      )}

      <SnapCard title="🎯 Goals & progress" sub={pace != null && pace < 1 ? `The tick on each bar is where the store should be by now: ${Math.round(pace * 100)}% of the month.` : 'Full monthly goals for the dates shown.'} tab={go('Goals')} onGoTab={onGoTab}>
        {goalRows.length ? <div className="snap-goal-list">{goalRows.map(r => <SnapGoalBar key={r.label} {...r} />)}</div> : <p className="empty-note">No goals set for this store for these dates.</p>}
      </SnapCard>

      {team && (
        <SnapCard title="💵 Team TSTH" sub={`Store TSTH ${fmtRate(s.tsth)} against a bonus goal of ${fmtRate(team.goal)} (2 × the haircut price).`} tab={go('Team TSTH')} onGoTab={onGoTab}>
          {team.split.total ? <BonusHeatBar split={team.split} title="Who's bonusing" big /> : null}
          {team.people.length ? (
            <div className="ledger-scroll">
              <table className="snap-table snap-table--wide">
                <thead><tr><th>Stylist</th><th>Hours</th><th>Sales</th><th>TSTH here</th><th>To bonus / bonus per hr</th><th>Bonus so far</th><th>Status</th></tr></thead>
                <tbody>{team.people.map(p => (
                  <tr key={p.name}>
                    <td>{p.name}<FocusTag name={p.name} /></td>
                    <td>{fmtNum(p.hours, 1)}</td>
                    <td>{fmt$(p.sales)}</td>
                    <td className={tsthClass(p.tsth)}>{fmtRate(p.tsth)}</td>
                    <td>{p.bonusPerHour > 0 ? `+${fmtRate(p.bonusPerHour)}/hr` : p.gap > 0 ? `${fmtRate(p.gap)}/hr to go` : '—'}</td>
                    <td>{p.bonus > 0 ? fmt$(p.bonus) : '—'}</td>
                    <td><span className={`snap-chip snap-chip--${p.status}`}>{SNAP_STATUS_LABEL[p.status]}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="empty-note">No one with hours on these dates.</p>}
          <p className="snap-small">Bonus is figured the way pay is: on each person's TSTH across every store they worked these dates, so a few can differ from "TSTH here". Bonus so far at this store's people: <b>{fmt$(team.bonusTotal)}</b>.</p>
        </SnapCard>
      )}

      <SnapCard title="⭐ Reviews" sub={rev ? `${rev.count} review${rev.count === 1 ? '' : 's'} ${rev.label}.` : null} tab={go('Reviews')} onGoTab={onGoTab}>
        {rev ? (
          <>
            <div className="snap-stats">
              <div className="snap-stat"><span className="snap-stat-label">Average</span><span className={`snap-stat-value ${rev.avg != null ? ratingClass(rev.avg) : ''}`}>{rev.avg != null ? `${rev.avg.toFixed(2)}★` : '—'}</span></div>
              <div className="snap-stat"><span className="snap-stat-label">Reviews</span><span className="snap-stat-value">{rev.count}</span></div>
              <div className="snap-stat"><span className="snap-stat-label">3★ or below</span><span className="snap-stat-value">{rev.neg}</span></div>
              <div className="snap-stat"><span className="snap-stat-label">All on file</span><span className="snap-stat-value">{rev.allAvg.toFixed(2)}★ <small>({rev.allCount})</small></span></div>
            </div>
            {rev.count > 0 && (
              <div className="snap-stars">
                {rev.stars.map(st => (
                  <div key={st.n} className="snap-star-row">
                    <span>{st.n}★</span>
                    <span className="snap-star-track"><span className="snap-star-fill" style={{ width: `${(st.count / rev.count) * 100}%` }} /></span>
                    <span>{st.count}</span>
                  </div>
                ))}
              </div>
            )}
            {rev.cats.length > 0 && <p className="snap-line">Low reviews mention: {rev.cats.map((c, i) => <span key={c.label}>{i ? ' · ' : ''}<b>{c.label}</b> {c.count}</span>)}</p>}
            {rev.mentions.length > 0 && <p className="snap-line">Stylists named: {rev.mentions.map(([n, c], i) => <span key={n}>{i ? ' · ' : ''}<b>{n}</b> {c.pos ? `${c.pos} good` : ''}{c.pos && c.neg ? ', ' : ''}{c.neg ? `${c.neg} low` : ''}</span>)}</p>}
            <div className="snap-quotes">
              {rev.latest.map((r, i) => (
                <blockquote key={`${r.day}-${i}`} className={`snap-quote ${isNegativeReview(r) ? 'snap-quote--neg' : 'snap-quote--pos'}`}>
                  <b>{'★'.repeat(r.rating || 0)}{'☆'.repeat(Math.max(0, 5 - (r.rating || 0)))} · {fmtDateLong(r.day)}{r.mention ? ` · mentions ${r.mention}` : ''}</b>
                  {snapQuote(r.message)}
                </blockquote>
              ))}
            </div>
          </>
        ) : <p className="empty-note">No reviews on file for this store.</p>}
      </SnapCard>

      <SnapCard title="🛍️ What sold, last 90 days" sub={`${fmtDateLong(sold90.from)} – ${fmtDateLong(end)}, counted by how many were sold.`} tab={go('Retail')} onGoTab={onGoTab}>
        <div className="snap-sold-grid">
          {[
            { title: 'Top products', items: sold90.products, empty: 'No product sales on file for these 90 days.' },
            { title: 'Top color services', items: sold90.color, empty: 'Color services by name start with Sales-Accrual files uploaded from Nov 16, 2026. Upload the last 90 days again to fill this in.' },
          ].map(col => (
            <div key={col.title}>
              <p className="snap-subhead">{col.title}</p>
              {col.items.length ? (
                <table className="snap-table"><tbody>
                  {col.items.map((it, i) => <tr key={it.name}><td>{i + 1}. {it.name}</td><td>{fmtInt(it.qty)}</td><td>{fmt$(it.amount)}</td></tr>)}
                </tbody></table>
              ) : <p className="empty-note">{col.empty}</p>}
            </div>
          ))}
          <div>
            <p className="snap-subhead">Shampoo services{sold90.shampooTotal ? ` · ${fmtInt(sold90.shampooTotal)} total` : ''}</p>
            {sold90.shampoos.length ? (
              <table className="snap-table"><tbody>
                {sold90.shampoos.map(it => <tr key={it.name}><td>{it.name}</td><td>{fmtInt(it.qty)}</td><td>{fmt$(it.amount)}</td></tr>)}
              </tbody></table>
            ) : <p className="empty-note">{sold90.hasExtras ? 'No shampoo services in these 90 days.' : 'Shampoo services by name start with Sales-Accrual files from Oct 1, 2026.'}</p>}
          </div>
        </div>
      </SnapCard>

      <SnapCard title="📅 vs last year" sub={lyShape ? `Same dates last year: ${fmtDateLong(shiftYearISO(start, -1))} – ${fmtDateLong(shiftYearISO(end, -1))}.` : null} tab={go('Weekly')} onGoTab={onGoTab}>
        {lyRows ? (
          <div className="ledger-scroll">
            <table className="snap-table snap-table--wide">
              <thead><tr><th></th><th>Now</th><th>Last year</th><th>Change</th><th>%</th></tr></thead>
              <tbody>
                {lyRows.map(r => (
                  <tr key={r.label}><td>{r.label}</td><td>{r.cur == null ? '—' : r.fmt(r.cur)}</td><td>{r.ly == null ? '—' : r.fmt(r.ly)}</td>
                    <td className={r.ch ? `yoy-${r.ch.dir}` : ''}>{r.ch ? r.ch.diff : '—'}</td><td className={r.ch ? `yoy-${r.ch.dir}` : ''}>{r.ch ? r.ch.pct : '—'}</td></tr>
                ))}
                <tr><td>Cuts per day</td><td>{s.cpd == null ? '—' : fmtNum(s.cpd, 1)}</td><td>{s.cpdLY == null ? '—' : fmtNum(s.cpdLY, 1)}</td>
                  {(() => { const ch = yoyChange('cpd', s.cpd, s.cpdLY); return <><td className={ch ? `yoy-${ch.dir}` : ''}>{ch ? ch.diff : '—'}</td><td className={ch ? `yoy-${ch.dir}` : ''}>{ch ? ch.pct : '—'}</td></>; })()}</tr>
              </tbody>
            </table>
          </div>
        ) : <p className="empty-note">No data for this store on the same dates last year.</p>}
      </SnapCard>

      {coaching && (
        <SnapCard title="🧭 Coaching" sub="This month's Focus Stylists and the latest Shear Checks." tab={go('Focus Stylist')} onGoTab={onGoTab}>
          <p className="snap-subhead">Focus stylists</p>
          {coaching.focus.length ? (
            <div className="ledger-scroll">
              <table className="snap-table snap-table--wide">
                <thead><tr><th>Stylist</th><th>TSTH goal</th><th>TSTH now</th><th>CPH goal</th><th>CPH now</th><th>Picked by</th></tr></thead>
                <tbody>{coaching.focus.map(f => (
                  <tr key={f.entryKey}>
                    <td>{f.name}</td>
                    <td>{f.tsthGoal != null ? fmtRate(f.tsthGoal) : '—'}</td>
                    <td className={f.now && f.tsthGoal != null ? (f.now.tsth >= f.tsthGoal ? 'yoy-up' : 'yoy-down') : ''}>{f.now ? fmtRate(f.now.tsth) : '—'}</td>
                    <td>{f.cphGoal != null ? fmtNum(f.cphGoal, 2) : '—'}</td>
                    <td className={f.now && f.cphGoal != null ? (f.now.cph >= f.cphGoal ? 'yoy-up' : 'yoy-down') : ''}>{f.now && f.now.cph != null ? fmtNum(f.now.cph, 2) : '—'}</td>
                    <td>{f.addedBy || '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="empty-note">No focus stylists picked for this month.</p>}
          <div className="snap-subhead-row">
            <p className="snap-subhead">Shear Checks</p>
            {go('Shear Check') && <button type="button" className="snap-link" onClick={() => onGoTab('Shear Check')}>Open Shear Check ›</button>}
          </div>
          {coaching.visits.length ? (
            <div className="ledger-scroll"><table className="snap-table snap-table--wide">
              <thead><tr><th>Date</th><th>Score</th><th>Yes / No</th><th>By</th></tr></thead>
              <tbody>{coaching.visits.map(v => (
                <tr key={v.id || v.date}><td>{fmtDateLong(v.date)}</td><td><b>{v.score != null ? `${Math.round(v.score * 100)}%` : '—'}</b></td><td>{v.yes != null ? `${v.yes} / ${v.no}` : '—'}</td><td>{v.by || '—'}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <p className="empty-note">No Shear Checks on file for this store.</p>}
        </SnapCard>
      )}

      {budget && (
        <SnapCard title="🧾 Budget (this half-month)" sub={`Set from ${fmtDateLong(budget.start)} – ${fmtDateLong(budget.end)} sales, same as the Budgets tab.`} tab={go('Budgets')} onGoTab={onGoTab}>
          {budget.empty ? <p className="empty-note">No sales on file for those dates yet.</p> : (
            <div className="ledger-scroll"><table className="snap-table snap-table--wide">
              <thead><tr><th>Budget</th><th>Based on</th><th>Amount</th></tr></thead>
              <tbody>
                <tr><td>Retail (40% of retail sales)</td><td>{fmt$(budget.shape.retail)}</td><td>{fmt$(budget.retailBudget)}</td></tr>
                <tr><td>Supply (10% of color sales)</td><td>{fmt$(budget.shape.colorSales)}</td><td>{fmt$(budget.supplyBudget)}</td></tr>
                <tr><td>Signature Service (10% of SS sales)</td><td>{fmt$(budget.shape.signatureS)}</td><td>{fmt$(budget.ssBudget)}</td></tr>
                <tr className="snap-total"><td>Total</td><td></td><td>{fmt$(budget.totalBudget)}</td></tr>
              </tbody>
            </table></div>
          )}
        </SnapCard>
      )}
    </div>
  );
}

function OverviewTab({ onStartVisit = null, report, history, weeklyHistory, dateRange, onDateRangeChange, selected, onSelect, query, onQuery, managers, isOwner, goals, giftCardHistory, rankToken, focusStylists = {}, onSaveFocus = null, reviews = null, salonChecks = {}, goalGiftCards = null, snapshotShow = null, onGoTab = null }) {
  const [sortBy, setSortBy] = useState('tsth');
  // Top charts: stores (default) or employees.
  const [boardMode, setBoardMode] = useState('stores');
  const { focusProps, focusModal } = useFocusPicker(focusStylists, onSaveFocus);
  const [expanded, setExpanded] = useState({});
  const [focused, setFocused] = useState(null);
  // No live weekly Stylist Report and no explicit date range picked — fall
  // back to month-to-date from Sales-Accrual/Attendance history instead of
  // requiring a live report to exist at all.
  const usingDefaultRange = isReportStale(report) && !(dateRange.start && dateRange.end);
  const effectiveRange = usingDefaultRange ? getCurrentMonthRange() : dateRange;
  const isHistorical = !!(effectiveRange.start && effectiveRange.end);
  // The full Monthly Sales goal for the month(s) shown (goalForRange).
  const goalStart = isHistorical ? effectiveRange.start : report?.startDateISO;
  const goalEnd = isHistorical ? effectiveRange.end : report?.endDateISO;
  const getSalesGoal = code => goalForRange(goals, code, 'salesGoal', goalStart, goalEnd).value;
  const salesGoalNote = goalSourceNote(goalStart, goalEnd, Object.keys(goals || {}).some(code => goalForRange(goals, code, 'salesGoal', goalStart, goalEnd).monthly));
  const showGiftCards = !!(isOwner && giftCardHistory);
  const metrics = showGiftCards ? [...OVERVIEW_METRICS, GIFT_CARD_METRIC] : OVERVIEW_METRICS;
  const metric = metrics.find(m => m.key === selected) || metrics[0];

  const storeRows = useMemo(() => {
    if (isHistorical) {
      const totals = getRangeTotals(history, weeklyHistory, effectiveRange.start, effectiveRange.end);
      return Object.entries(totals).map(([code, t]) => {
        const shape = historyTotalsToReportShape(t);
        return { name: STORE_CODE_TO_NAME[code] || `Store ${code}`, code, ...shape, employees: shape.employees };
      });
    }
    return report.stores.map(s => ({ name: s.name, code: s.code, employees: s.employees, ...s.totals }));
  }, [isHistorical, history, weeklyHistory, effectiveRange.start, effectiveRange.end, report]);

  // CPD always comes from Sales-Accrual/Attendance history (it needs a
  // per-day count), for the same range the rest of the tab is showing —
  // the live report's own range when one is current — plus that same range
  // shifted back one year for the "|last year" half.
  const cpdStart = isHistorical ? effectiveRange.start : report?.startDateISO;
  const cpdEnd = isHistorical ? effectiveRange.end : report?.endDateISO;
  const cpdData = useMemo(() => {
    if (!cpdStart || !cpdEnd) return null;
    return {
      cur: getStoreCutsPerDay(history, weeklyHistory, cpdStart, cpdEnd),
      ly: getStoreCutsPerDay(history, weeklyHistory, shiftYearISO(cpdStart, -1), shiftYearISO(cpdEnd, -1)),
    };
  }, [history, weeklyHistory, cpdStart, cpdEnd]);
  // Gift cards come from their own history (never daily_history, whose
  // giftCards field is always 0 — Sales-Accrual doesn't carry them), over the
  // same range CPD uses.
  const giftData = useMemo(
    () => (showGiftCards && cpdStart && cpdEnd ? getGiftCardRangeTotals(giftCardHistory, cpdStart, cpdEnd) : null),
    [showGiftCards, giftCardHistory, cpdStart, cpdEnd]
  );
  // Managers: company-wide rank window from the server, over the same range
  // as CPD. `rank` holds the response for one range at a time.
  const [rank, setRank] = useState({ key: null, data: null, error: null });
  const rankKey = rankToken && cpdStart && cpdEnd ? `${cpdStart}|${cpdEnd}` : null;
  useEffect(() => {
    if (!rankKey) return;
    let cancelled = false;
    setRank({ key: rankKey, data: null, error: null });
    storeRank(rankToken, cpdStart, cpdEnd).then(res => {
      if (cancelled) return;
      setRank({ key: rankKey, data: res.ok ? res : null, error: res.ok ? null : res.error });
    });
    return () => { cancelled = true; };
  }, [rankKey, rankToken, cpdStart, cpdEnd]);
  const rankWindows = rank.key === rankKey ? rank.data?.windows?.[metric.key] : null;

  const rowsWithCpd = useMemo(
    () => storeRows.map(r => ({
      ...r, cpd: cpdOf(cpdData?.cur?.[r.code]), cpdLY: cpdOf(cpdData?.ly?.[r.code]),
      giftCards: giftData?.[r.code]?.giftCards || 0, giftCardCount: giftData?.[r.code]?.giftCardCount || 0,
    })),
    [storeRows, cpdData, giftData]
  );

  const isSearching = !!query.trim();
  const filtered = useMemo(() => {
    if (!isSearching) return rowsWithCpd;
    const q = query.trim().toLowerCase();
    return rowsWithCpd
      .map(s => {
        const storeMatches = s.name.toLowerCase().includes(q);
        const employees = storeMatches ? s.employees : s.employees.filter(e => e.name.toLowerCase().includes(q));
        return { ...s, employees, _matched: storeMatches || employees.length > 0 };
      })
      .filter(s => s._matched);
  }, [rowsWithCpd, query, isSearching]);
  const sorted = useMemo(() => sortByMetric(filtered, sortBy, 'desc'), [filtered, sortBy]);

  const baseTotals = isHistorical ? rollupRows(storeRows) : report.companyTotals;
  const storeCodes = storeRows.map(r => r.code);
  const t = {
    ...baseTotals, cpd: companyCpd(cpdData?.cur, storeCodes), cpdLY: companyCpd(cpdData?.ly, storeCodes),
    giftCards: rowsWithCpd.reduce((sum, r) => sum + r.giftCards, 0), giftCardCount: rowsWithCpd.reduce((sum, r) => sum + r.giftCardCount, 0),
  };
  // Year-over-year on each tile: same range as CPD shifted back a year, from
  // Sales-Accrual/Attendance history. Like-for-like stores only — a store
  // with no data last year (new, or not imported) is left out of both sides,
  // so it can't inflate the change. Hidden entirely until last year exists.
  const lyTotals = useMemo(
    () => (cpdStart && cpdEnd ? getRangeTotals(history, weeklyHistory, shiftYearISO(cpdStart, -1), shiftYearISO(cpdEnd, -1)) : null),
    [history, weeklyHistory, cpdStart, cpdEnd]
  );
  const yoy = useMemo(() => {
    const comp = rowsWithCpd.filter(r => lyTotals?.[r.code]);
    if (!comp.length) return null;
    const codes = comp.map(r => r.code);
    return {
      cur: { ...rollupRows(comp), cpd: companyCpd(cpdData?.cur, codes) },
      ly: { ...rollupRows(codes.map(c => historyTotalsToReportShape(lyTotals[c]))), cpd: companyCpd(cpdData?.ly, codes) },
      storeCount: codes.length,
    };
  }, [rowsWithCpd, lyTotals, cpdData]);
  const toggle = name => setExpanded(prev => ({ ...prev, [name]: !prev[name] }));

  // Employee top charts: everyone at the stores shown with at least
  // MIN_HOURS_FOR_TOP hours (so a 1-hour shift can't top TSTH or sit at the
  // bottom of sales). CPD and gift cards are store-only metrics.
  const employeeMetricKeys = useMemo(() => new Set(EMPLOYEE_METRICS.map(m => m.key)), []);
  const employeeBoardOk = employeeMetricKeys.has(metric.key);
  const employeeBoardRows = useMemo(
    () => (boardMode === 'employees'
      ? filtered.flatMap(st => (st.employees || []).filter(e => (e.totalHours || 0) >= MIN_HOURS_FOR_TOP).map(e => ({ ...e, name: `${e.name} · ${st.name}` })))
      : []),
    [boardMode, filtered]
  );

  return (
    <div className="tab-content">
      <DateRangeBar start={dateRange.start} end={dateRange.end} onChange={onDateRangeChange} />
      {usingDefaultRange && <p className="section-hint">No current weekly report on file — showing month-to-date ({fmtDateLong(effectiveRange.start)}–{fmtDateLong(effectiveRange.end)}) from Sales-Accrual/Attendance imports. Pick a different range above if you want something else.</p>}
      <SearchBox value={query} onChange={onQuery} placeholder="Search stores or employees…" />

      <p className="section-hint">{rankToken ? 'Tap any metric to see where your store ranks company-wide, with the 5 stores above and below you.' : 'Tap any metric to see the top 10 and bottom 10 stores for it.'}</p>
      {salesGoalNote && <p className="section-hint">Sales Goal / vs Goal on each store: {salesGoalNote}</p>}
      {yoy && <p className="section-hint">Green/red under each tile: change vs the same dates last year ({fmtDateLong(shiftYearISO(cpdStart, -1))}–{fmtDateLong(shiftYearISO(cpdEnd, -1))}), comparing only the {yoy.storeCount} store{yoy.storeCount === 1 ? '' : 's'} with data in both years.</p>}
      <div className="summary-grid">
        {metrics.map(m => {
          const ch = yoy ? yoyChange(m.key, yoy.cur[m.key], yoy.ly[m.key]) : null;
          return (
            <button
              key={m.key}
              className={`summary-tile ${selected === m.key ? 'summary-tile--active' : ''}`}
              onClick={() => onSelect(m.key)}
            >
              <p className="summary-tile-label">{m.label}</p>
              <p className="summary-tile-value">{m.fmt(t[m.key], t)}</p>
              {ch && <p className={`summary-tile-yoy yoy-${ch.dir}`} title="vs same dates last year">{ch.dir === 'up' ? '▲' : ch.dir === 'down' ? '▼' : '•'} {ch.pct} · {ch.diff}</p>}
              {m.key === 'haircuts' && (() => { const v = cutsValueChange(yoy); return v ? <p className={`summary-tile-yoy yoy-${v.dir}`} title={v.title}>{v.text}</p> : null; })()}
            </button>
          );
        })}
      </div>

      <div className="view-toggle overview-board-toggle" role="group" aria-label="Top charts by">
        <button className={`view-toggle-btn ${boardMode === 'stores' ? 'active' : ''}`} onClick={() => setBoardMode('stores')}>Stores</button>
        <button className={`view-toggle-btn ${boardMode === 'employees' ? 'active' : ''}`} onClick={() => setBoardMode('employees')}>Employees</button>
      </div>
      {boardMode === 'employees' ? (
        employeeBoardOk ? (
          <>
            <p className="section-hint">Employees at {filtered.length === storeRows.length ? (filtered.length === 1 ? 'this store' : `all ${filtered.length} stores shown`) : `the ${filtered.length} stores matching your search`} with at least {MIN_HOURS_FOR_TOP} hours on these dates.</p>
            <div className="leaderboard-grid">
              <Leaderboard rows={employeeBoardRows} metric={metric.key} formatter={metric.fmt} title={`Top 10 Employees — ${metric.label}`} count={10} order="desc" />
              <Leaderboard rows={employeeBoardRows} metric={metric.key} formatter={metric.fmt} title={`Bottom 10 Employees — ${metric.label}`} count={10} order="asc" />
            </div>
          </>
        ) : <p className="empty-note">{metric.label} is a store-only number. Pick another tile above to see employees, or switch back to Stores.</p>
      ) : rankToken ? (
        rankWindows && Object.keys(rankWindows).length ? (
          <div className="leaderboard-grid">
            {Object.entries(rankWindows).map(([code, rows]) => (
              <RankWindow key={code} rows={rows} storeCount={rank.data.storeCount} formatter={metric.fmt} title={`Your Company Rank — ${metric.label}`} />
            ))}
          </div>
        ) : (
          <p className="empty-note">
            {rank.key !== rankKey || (!rank.data && !rank.error) ? 'Loading your company ranking…'
              : rank.error ? `Couldn't load your company ranking: ${rank.error}`
              : 'No ranking data for your store in this date range.'}
          </p>
        )
      ) : (
        <div className="leaderboard-grid">
          <Leaderboard rows={filtered} metric={metric.key} formatter={metric.fmt} title={`Top 10 — ${metric.label}`} count={10} order="desc" />
          <Leaderboard rows={filtered} metric={metric.key} formatter={metric.fmt} title={`Bottom 10 — ${metric.label}`} count={10} order="asc" />
        </div>
      )}

      <div className="ledger-head-row">
        <p className="section-label">{filtered.length} of {storeRows.length} stores{isHistorical ? ' (historical)' : ''}</p>
        <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          {metrics.map(o => <option key={o.key} value={o.key}>Sort: {o.label}</option>)}
        </select>
      </div>

      {focused && (
        <p className="section-hint">
          Focused on <strong>{focused}</strong> — everyone else is blurred. <button className="btn-ghost" onClick={() => setFocused(null)}>Clear focus</button>
        </p>
      )}

      <div className="dl-list">
        {sorted.map(s => {
          const hasEmployeeData = s.employees.length > 0;
          const isOpen = isSearching || !!expanded[s.name];
          // The snapshot shows only for a store opened on purpose, not for
          // every store a search opens.
          const showSnapshot = !!expanded[s.name] && !!snapshotShow;
          return (
            <div key={s.name} className="dl-card">
              <button className="dl-card-head" onClick={() => toggle(s.name)} disabled={!hasEmployeeData && !snapshotShow}>
                <div className="dl-card-name-wrap">
                  {(hasEmployeeData || snapshotShow) && <span className={`dl-chevron ${isOpen ? 'dl-chevron--open' : ''}`}>▸</span>}
                  <span className="dl-card-name">{s.name}</span>
                  <span className="dl-card-count">
                    {hasEmployeeData ? `${s.employees.length} employee${s.employees.length !== 1 ? 's' : ''}` : (isHistorical ? 'no employee data for this range' : '')}
                  </span>
                </div>
                <div className="dl-card-stats">
                  <div className="dl-stat"><span className="dl-stat-label">Sales</span><span className="dl-stat-value">{fmt$(s.sales)}</span></div>
                  {s.avgTicket != null && <div className="dl-stat"><span className="dl-stat-label">Avg Ticket</span><span className="dl-stat-value">{fmt$(s.avgTicket)}</span></div>}
                  {getSalesGoal(s.code) != null && (
                    <>
                      <div className="dl-stat"><span className="dl-stat-label">Sales Goal</span><span className="dl-stat-value">{fmt$(getSalesGoal(s.code))}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">vs Goal</span><span className={`dl-stat-value ${vsGoalClass(s.sales - getSalesGoal(s.code))}`}>{s.sales - getSalesGoal(s.code) >= 0 ? '+' : ''}{fmt$(s.sales - getSalesGoal(s.code))}</span></div>
                    </>
                  )}
                  <div className="dl-stat"><span className="dl-stat-label">TSTH</span><span className={`dl-stat-value ${tsthClass(s.tsth)}`}>{fmtRate(s.tsth)}</span></div>
                  <div className="dl-stat"><span className="dl-stat-label">Hours</span><span className="dl-stat-value">{fmtNum(s.totalHours, 0)}</span></div>
                  <div className="dl-stat"><span className="dl-stat-label">Color</span><span className="dl-stat-value">{fmt$(s.colorSales)}</span></div>
                  {s.cpc != null && <div className="dl-stat"><span className="dl-stat-label">CPC</span><span className="dl-stat-value">{fmtNum(s.cpc)}</span></div>}
                  <div className="dl-stat"><span className="dl-stat-label">Retail</span><span className="dl-stat-value">{fmt$(s.retail)}</span></div>
                  {s.rpc != null && <div className="dl-stat"><span className="dl-stat-label">RPC</span><span className="dl-stat-value">{fmtNum(s.rpc)}</span></div>}
                  <div className="dl-stat"><span className="dl-stat-label">Other Svcs</span><span className="dl-stat-value">{fmt$(s.otherServices)}</span></div>
                  {s.opc != null && <div className="dl-stat"><span className="dl-stat-label">OPC</span><span className="dl-stat-value">{fmtNum(s.opc)}</span></div>}
                  <div className="dl-stat"><span className="dl-stat-label">Cuts</span><span className="dl-stat-value">{fmtInt(s.haircuts)}</span></div>
                  {s.cph != null && <div className="dl-stat"><span className="dl-stat-label">CPH</span><span className="dl-stat-value">{fmtNum(s.cph)}</span></div>}
                  <div className="dl-stat"><span className="dl-stat-label">SS</span><span className="dl-stat-value">{fmtSS(s.signatureSCount, s.signatureS)}</span></div>
                  <div className="dl-stat"><span className="dl-stat-label">CPD</span><span className="dl-stat-value">{fmtCPD(s.cpd, s.cpdLY)}</span></div>
                  {showGiftCards && <div className="dl-stat"><span className="dl-stat-label">Gift Cards</span><span className="dl-stat-value">{fmtSS(s.giftCardCount, s.giftCards)}</span></div>}
                </div>
              </button>
              {isOpen && hasEmployeeData && (
                <div className="dl-store-table">
                  <EmployeeTable
                    rows={sortByMetric(withManagerFlag(s.employees, managers, s.code), 'sales', 'desc')}
                    showStoreCol={false}
                    footer={{ sales: s.sales, avgTicket: s.avgTicket, colorSales: s.colorSales, retail: s.retail, cpc: s.cpc, rpc: s.rpc, otherServices: s.otherServices, opc: s.opc, tsth: s.tsth, totalHours: s.totalHours, haircuts: s.haircuts, cph: s.cph, signatureS: s.signatureS, signatureSCount: s.signatureSCount }}
                    footerLabel="Store total / weighted avg"
                    focused={focused} onFocus={setFocused}
                    {...focusProps(s)}
                  />
                </div>
              )}
              {showSnapshot && (
                <StoreSnapshot
                  s={s} start={cpdStart} end={cpdEnd} ly={lyTotals?.[s.code]}
                  history={history} weeklyHistory={weeklyHistory} goals={goals} giftCardHistory={goalGiftCards}
                  reviews={reviews} focusStylists={focusStylists} salonChecks={salonChecks} managers={managers}
                  show={snapshotShow} onGoTab={onGoTab} onStartVisit={onStartVisit}
                />
              )}
            </div>
          );
        })}
      </div>

      {!sorted.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}

      {focusModal}

      {isOwner && (
        <>
          <div className="ledger-scroll">
            <table className="ledger-table">
              <tfoot>
                <tr className="ledger-avg-row">
                  <td className="ledger-name-col">Company (weighted)</td>
                  <td>{fmt$(t.sales)}</td>
                  <td className={`ledger-rate ${tsthClass(t.tsth)}`}>{fmtRate(t.tsth)}</td>
                  <td>{fmtNum(t.totalHours, 0)}</td>
                  <td>{fmt$(t.colorSales)}</td>
                  <td>{fmtNum(t.cpc)}</td>
                  <td>{fmt$(t.retail)}</td>
                  <td>{fmtNum(t.rpc)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="ledger-footnote">Company row is a true weighted total (e.g. TSTH = total sales ÷ total hours) — ratio metrics are never simply summed or averaged.</p>
        </>
      )}
    </div>
  );
}

// ─── Focus Stylist ──────────────────────────────────────────────────────────
// DLs and leadership pick stylists to focus on from the Overview or DL tab (FOCUS
// button next to the name), each with a TSTH and CPH goal. Saved through
// saveScoped as `focus_stylists` → { [storeCode]: { [focusKey(name)]: entry } },
// so a DL only ever reads/writes their own stores (api/scoped-data.js) and
// the owner sees everyone. Stylists are matched to their numbers by store +
// name, the same way the Employees tables list them.
//
// A focus lasts one calendar month: the FOCUS button always adds to the
// current month, and the tab shows one month at a time. Entries are stored
// per store as `${YYYY-MM}:${focusKey(name)}` (a flat key, because the
// scoped patch merge is only one level deep per store). Entries saved
// before months existed have a bare focusKey and count as their addedAt month.
const focusKey = name => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
const focusMonthKey = () => getCurrentMonthRange().start.slice(0, 7);
const focusEntryKey = (month, name) => `${month}:${focusKey(name)}`;
const focusMonthOf = entry => entry?.month || String(entry?.addedAt || '').slice(0, 7);
// [{ code, entryKey, month, ...entry }] across every store.
const focusEntriesList = focusStylists => Object.entries(focusStylists || {}).flatMap(([code, entries]) =>
  Object.entries(entries || {}).filter(([, e]) => e).map(([entryKey, e]) => ({ ...e, code, entryKey, month: focusMonthOf(e) })));
// The current month's focus keys (focusKey(name)) at one store, for Overview's ★ FOCUS state.
const currentFocusKeys = (focusStylists, code) => new Set(
  focusEntriesList({ [code]: focusStylists?.[code] }).filter(e => e.month === focusMonthKey()).map(e => focusKey(e.name)));

// Names on this month's focus list, for the FOCUS STYLIST tag. Matched by
// person, not store, so the tag follows them to any store and any list. A
// login only gets its own stores' entries (api/scoped-data.js), and
// managers/employees get names only, never the goals.
const FocusNamesContext = React.createContext(new Set());
const currentFocusNames = focusStylists => new Set(
  focusEntriesList(focusStylists).filter(e => e.month === focusMonthKey()).map(e => normalizePersonName(e.name)));
const useIsFocusStylist = () => {
  const names = React.useContext(FocusNamesContext);
  return name => names.has(normalizePersonName(name));
};
// "60 DAY STYLIST" (was 100 days, 2026-11-20; 60 since 2026-12-10, user):
// anyone who started with us in the last 60 days (day 1–60), from the
// employee start-date list (employee_start_dates). Matched by name like the
// focus tag. The Employees tab's "60 Day Stylists" view uses the same window.
// NEW_STYLIST_DAYS / stylistStage live in src/sixtyDay.js (2026-12-17).
// HSA / Day 6 status per person: trainingStatusByName in src/sixtyDay.js
// (Day 6 counts too since 2026-12-17). classKeyOf feeds it classCategory's key.
const classKeyOf = ev => classCategory(ev)?.key || null;
// Start times by normalized name, minus anyone leadership took off the 60 Day
// list (sixty_day_removed: no 60 or 90 tag for them anywhere).
const HundredDayContext = React.createContext(new Map());
const hundredDayStarts = (roster, removed = {}) => {
  const m = new Map();
  (roster?.employees || []).forEach(e => { const t = Date.parse(e.startDate); const k = normalizePersonName(e.name); if (Number.isFinite(t) && !removed[k]) m.set(k, t); });
  return m;
};
// Green "60 DAY STYLIST" for day 1–60, blue "90 DAY STYLIST" for day 61–90
// (2026-12-17, user). Only one of the two ever shows.
function HundredDayTag({ name }) {
  const starts = React.useContext(HundredDayContext);
  const t = starts.get(normalizePersonName(name));
  if (t == null) return null;
  const days = Math.floor((Date.now() - t) / DAY_MS);
  const stage = stylistStage(days);
  if (!stage) return null;
  const started = new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return stage === 'sixty'
    ? <span className="hundred-tag" title={`Started ${started}: day ${days + 1} of ${NEW_STYLIST_DAYS}`}>60 DAY STYLIST</span>
    : <span className="hundred-tag ninety-tag" title={`Started ${started}: day ${days + 1} of ${NINETY_DAY_STYLIST_DAYS}`}>90 DAY STYLIST</span>;
}
// The tag itself, the Focus Stylist version of MANAGER. Also carries the
// 60 Day Stylist tag, so it shows everywhere the focus tag can.
function FocusTag({ name }) {
  const isFocus = useIsFocusStylist();
  return <>{isFocus(name) ? <span className="focus-tag"> FOCUS STYLIST</span> : null}<HundredDayTag name={name} /></>;
}

// The FOCUS button + goal popup, shared by Overview and the DL tab. Spread
// focusProps(store) onto EmployeeTable and render focusModal once.
function useFocusPicker(focusStylists, onSaveFocus) {
  const [target, setTarget] = useState(null);
  const focusProps = store => ({
    focusKeys: currentFocusKeys(focusStylists, store.code),
    onFocusStylist: onSaveFocus ? e => {
      // Reuse this month's entry if there is one (an older entry may use a bare key).
      const month = focusMonthKey();
      const found = focusEntriesList({ [store.code]: focusStylists?.[store.code] }).find(x => x.month === month && focusKey(x.name) === focusKey(e.name));
      setTarget({ code: store.code, storeName: store.name, name: e.name, tsth: e.tsth, cph: e.cph, month, entryKey: found ? found.entryKey : focusEntryKey(month, e.name) });
    } : null,
  });
  const focusModal = target ? (
    <FocusGoalModal
      target={target}
      existing={focusStylists?.[target.code]?.[target.entryKey] || null}
      onSubmit={goalsIn => { onSaveFocus(target, goalsIn); setTarget(null); }}
      onRemove={() => { onSaveFocus(target, null); setTarget(null); }}
      onClose={() => setTarget(null)}
    />
  ) : null;
  return { focusProps, focusModal };
}

function FocusGoalModal({ target, existing, onSubmit, onRemove, onClose }) {
  const [tsthGoal, setTsthGoal] = useState(existing?.tsthGoal ?? '');
  const [cphGoal, setCphGoal] = useState(existing?.cphGoal ?? '');
  const tsth = parseFloat(tsthGoal);
  const cph = parseFloat(cphGoal);
  const valid = tsth > 0 && cph > 0;
  const submit = ev => {
    ev.preventDefault();
    if (valid) onSubmit({ tsthGoal: tsth, cphGoal: cph });
  };
  return (
    <div className="news-modal-overlay" onClick={onClose}>
      <div className="news-modal-panel focus-modal-panel" onClick={e => e.stopPropagation()}>
        <button type="button" className="news-modal-close" onClick={onClose} aria-label="Close">✕</button>
        <p className="lease-card-title">{existing ? 'Edit Focus Goals' : 'Focus Stylist'}</p>
        <p className="focus-modal-who"><strong>{target.name}</strong> · {target.storeName}</p>
        <p className="section-hint">Right now: TSTH {fmtRate(target.tsth)} · CPH {fmtNum(target.cph, 2)}</p>
        <form onSubmit={submit}>
          <label className="focus-modal-field">
            <span>TSTH goal ($ per hour)</span>
            <input className="text-input" type="number" inputMode="decimal" min="0" step="0.01" autoFocus value={tsthGoal} onChange={e => setTsthGoal(e.target.value)} placeholder="e.g. 32.00" />
          </label>
          <label className="focus-modal-field">
            <span>CPH goal (cuts per hour)</span>
            <input className="text-input" type="number" inputMode="decimal" min="0" step="0.01" value={cphGoal} onChange={e => setCphGoal(e.target.value)} placeholder="e.g. 1.50" />
          </label>
          <button type="submit" className="btn-primary" disabled={!valid}>{existing ? 'Save goals' : 'Add to Focus Stylist'}</button>
          {existing && (
            <button type="button" className="btn-primary btn-secondary" onClick={() => { if (window.confirm(`Take ${target.name} off the focus list?`)) onRemove(); }}>
              Remove from focus list
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

function FocusStylistTab({ focusStylists, history, weeklyHistory, onSaveFocus, isOwner, readOnly = false }) {
  const [editTarget, setEditTarget] = useState(null);
  const thisMonth = focusMonthKey();
  const [month, setMonth] = useState(thisMonth);
  const entries = useMemo(() => focusEntriesList(focusStylists), [focusStylists]);
  // The current month is always offered (even before anyone is picked), plus every month that has a list.
  const monthOptions = useMemo(() => [...new Set([thisMonth, ...entries.map(e => e.month).filter(Boolean)])].sort().reverse(), [entries, thisMonth]);
  // Actuals for the whole selected month (month-to-date for the current
  // one), plus the whole month before it for the comparison columns.
  const prevMonth = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  }, [month]);
  const monthRange = mk => {
    const [y, m] = mk.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    return { start: `${mk}-01`, end: mk === thisMonth ? getCurrentMonthRange().end : `${mk}-${String(lastDay).padStart(2, '0')}` };
  };
  // { [storeCode]: Map(focusKey → employee row) } for one month's TSTH/CPH.
  const employeesFor = mk => {
    const { start, end } = monthRange(mk);
    const out = {};
    Object.entries(getRangeTotals(history, weeklyHistory, start, end)).forEach(([code, t]) => {
      out[code] = new Map((historyTotalsToReportShape(t).employees || []).map(e => [focusKey(e.name), e]));
    });
    return out;
  };
  const employeesByStore = useMemo(() => employeesFor(month), [history, weeklyHistory, month, thisMonth]);
  const prevEmployeesByStore = useMemo(() => employeesFor(prevMonth), [history, weeklyHistory, prevMonth, thisMonth]);

  const groups = useMemo(() => {
    const leaderOrder = leaderSections().flatMap(sec => sec.leaders.map(l => l.name));
    const byLeader = {};
    entries.filter(e => e.month === month).forEach(entry => {
      const leader = getLeaderForStoreCode(entry.code);
      const groupName = leader?.leaderName || 'No DL assigned';
      if (!byLeader[groupName]) byLeader[groupName] = { name: groupName, role: leader?.role || '', rows: [] };
      const actual = employeesByStore[entry.code]?.get(focusKey(entry.name)) || null;
      const prev = prevEmployeesByStore[entry.code]?.get(focusKey(entry.name)) || null;
      byLeader[groupName].rows.push({ ...entry, storeName: STORE_CODE_TO_NAME[entry.code] || `Store ${entry.code}`, actual, prev });
    });
    const rank = name => { const i = leaderOrder.indexOf(name); return i === -1 ? leaderOrder.length : i; };
    return Object.values(byLeader)
      .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
      .map(g => ({ ...g, rows: g.rows.sort((a, b) => a.storeName.localeCompare(b.storeName) || a.name.localeCompare(b.name)) }));
  }, [entries, month, employeesByStore, prevEmployeesByStore]);

  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const shortMonth = mk => MONTH_NAMES[Number(mk.split('-')[1]) - 1].slice(0, 3);
  // This month's number, green/red vs goal, with the change from last month under it.
  const vsGoal = (actual, goal, prev, fmt) => {
    if (actual == null) return <span className="focus-none">no data</span>;
    const diff = prev != null ? actual - prev : null;
    return (
      <>
        <span className={actual >= goal ? 'focus-hit' : 'focus-miss'}>{fmt(actual)}</span>
        {diff != null && (
          <span className={`focus-change ${diff > 0 ? 'focus-change--up' : diff < 0 ? 'focus-change--down' : ''}`}>
            {diff > 0 ? '▲ +' : diff < 0 ? '▼ −' : ''}{fmt(Math.abs(diff))} vs {shortMonth(prevMonth)}
          </span>
        )}
      </>
    );
  };
  const prevCell = (value, fmt) => (value == null ? <span className="focus-none">no data</span> : <span className="focus-prev">{fmt(value)}</span>);

  return (
    <div className="tab-content">
      <div className="focus-month-bar">
        <label htmlFor="focus-month">Month</label>
        <select id="focus-month" className="text-input focus-month-select" value={month} onChange={e => setMonth(e.target.value)}>
          {monthOptions.map(m => <option key={m} value={m}>{fmtMonthLong(m)}{m === thisMonth ? ' (this month)' : ''}</option>)}
        </select>
      </div>
      <p className="section-hint">
        {isOwner ? 'Every focus stylist, grouped by DL.' : readOnly ? "Your store's focus stylists, picked by your District Leader." : 'Your focus stylists.'} A focus lasts for the month. {fmtMonthLong(month)} TSTH and CPH are {month === thisMonth ? 'month-to-date' : 'for the whole month'}: green means at or above goal, red means below, and the line under it is the change from {fmtMonthLong(prevMonth)}.{month === thisMonth && !readOnly ? ' Add stylists with the FOCUS button next to their name on the Overview tab.' : ''}
      </p>
      {!total && (
        <div className="empty-state">
          <p className="empty-title">No focus stylists for {fmtMonthLong(month)}</p>
          {month === thisMonth && !readOnly && <p>Open a store on the Overview or DL tab and click FOCUS next to a stylist's name.</p>}
        </div>
      )}
      <div className="dl-list">
        {groups.map(g => (
          <div key={g.name} className="dl-card">
            <div className="dl-card-head focus-group-head">
              <div className="dl-card-name-wrap">
                <span className="dl-card-name">{g.name}</span>
                {g.role && <span className="focus-group-role">{g.role.replace(/s$/, '')}</span>}
                <span className="dl-card-count">{g.rows.length} stylist{g.rows.length === 1 ? '' : 's'}</span>
              </div>
            </div>
            <div className="dl-store-table ledger-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th className="ledger-name-col">Stylist</th>
                    <th className="ledger-text-col">Store</th>
                    <th>TSTH Goal</th>
                    <th>TSTH {shortMonth(prevMonth)}</th>
                    <th>TSTH {shortMonth(month)}</th>
                    <th>CPH Goal</th>
                    <th>CPH {shortMonth(prevMonth)}</th>
                    <th>CPH {shortMonth(month)}</th>
                    <th className="ledger-text-col">Added</th>
                    {!readOnly && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map(r => (
                    <tr key={`${r.code}-${r.entryKey}`}>
                      <td className="ledger-name-col">{r.name}<HundredDayTag name={r.name} /></td>
                      <td className="ledger-text-col">{r.storeName}</td>
                      <td>{fmtRate(r.tsthGoal)}</td>
                      <td>{prevCell(r.prev?.tsth, fmtRate)}</td>
                      <td>{vsGoal(r.actual?.tsth, r.tsthGoal, r.prev?.tsth, fmtRate)}</td>
                      <td>{fmtNum(r.cphGoal, 2)}</td>
                      <td>{prevCell(r.prev?.cph, n => fmtNum(n, 2))}</td>
                      <td>{vsGoal(r.actual?.cph, r.cphGoal, r.prev?.cph, n => fmtNum(n, 2))}</td>
                      <td className="ledger-text-col focus-added">{r.addedAt ? `${shortMonth(r.addedAt.slice(0, 7))} ${Number(r.addedAt.slice(8, 10))}` : ''}{r.addedBy ? ` · ${r.addedBy}` : ''}</td>
                      {!readOnly && <td><button type="button" className="focus-btn focus-btn--on" onClick={() => setEditTarget({ code: r.code, storeName: r.storeName, name: r.name, tsth: r.actual?.tsth, cph: r.actual?.cph, entryKey: r.entryKey, month: r.month })}>Edit</button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
      {editTarget && !readOnly && (
        <FocusGoalModal
          target={editTarget}
          existing={focusStylists?.[editTarget.code]?.[editTarget.entryKey] || null}
          onSubmit={goalsIn => { onSaveFocus(editTarget, goalsIn); setEditTarget(null); }}
          onRemove={() => { onSaveFocus(editTarget, null); setEditTarget(null); }}
          onClose={() => setEditTarget(null)}
        />
      )}
    </div>
  );
}

// ─── Employees tab ──────────────────────────────────────────────────────────
// focusKeys/onFocusStylist: the Focus Stylist button (Overview and DL tabs, DLs and
// leadership only). focusKeys is the set of focusKey()s already on this
// store's focus list, so those stylists show as ★ FOCUS.
function EmployeeTable({ rows, showStoreCol = true, footer = null, footerLabel = 'Total / Avg (weighted)', focused = null, onFocus = null, focusKeys = null, onFocusStylist = null }) {
  return (
    <div className="ledger-scroll">
      <table className={`ledger-table ${focused ? 'ledger-table--focus-mode' : ''}`}>
        <thead>
          <tr>
            <th className="ledger-name-col">Employee</th>
            {showStoreCol && <th className="ledger-store-col">Store</th>}
            {EMPLOYEE_METRICS.map(m => <th key={m.key}>{m.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((e, i) => (
            <tr
              key={`${e.name}-${e.store}-${i}`}
              className={onFocus ? `ledger-row-clickable ${focused === e.name ? 'ledger-row-focused' : ''}` : ''}
              onClick={onFocus ? () => onFocus(focused === e.name ? null : e.name) : undefined}
            >
              <td className="ledger-name-col">
                {e.name}
                {e.isManager && <span className="manager-tag"> MANAGER</span>}
                {!focusKeys?.has(focusKey(e.name)) ? <FocusTag name={e.name} /> : <HundredDayTag name={e.name} />}
                {onFocusStylist && (
                  <button
                    type="button"
                    className={`focus-btn ${focusKeys?.has(focusKey(e.name)) ? 'focus-btn--on' : ''}`}
                    onClick={ev => { ev.stopPropagation(); onFocusStylist(e); }}
                  >
                    {focusKeys?.has(focusKey(e.name)) ? '★ FOCUS' : 'FOCUS'}
                  </button>
                )}
              </td>
              {showStoreCol && <td className="ledger-store-col">{e.store}</td>}
              {EMPLOYEE_METRICS.map(m => (
                <td key={m.key} className={m.key === 'tsth' ? `ledger-rate ${tsthClass(e[m.key])}` : ''}>{m.fmt(e[m.key], e)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="ledger-avg-row">
              <td className="ledger-name-col">{footerLabel}</td>
              {showStoreCol && <td className="ledger-store-col"></td>}
              {EMPLOYEE_METRICS.map(m => (
                <td key={m.key} className={m.key === 'tsth' ? `ledger-rate ${tsthClass(footer[m.key])}` : ''}>{m.fmt(footer[m.key], footer)}</td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
      {!rows.length && <p className="empty-note" style={{ textAlign: 'center', padding: '16px' }}>No employees match your search.</p>}
    </div>
  );
}

// sixty: { count, noClass } for the 60 Day Stylists button (the list moved
// to its own tab on 2026-12-17; onGoSixty opens it).
function EmployeesTab({ report, history, weeklyHistory, dateRange, onDateRangeChange, query, onQuery, managers, employeeRoster, sixty = null, onGoSixty = null }) {
  const [sortBy, setSortBy] = useState('sales');
  const [focused, setFocused] = useState(null);
  const usingDefaultRange = isReportStale(report) && !(dateRange?.start && dateRange?.end);
  const effectiveRange = usingDefaultRange ? getCurrentMonthRange() : dateRange;
  const isHistorical = !!(effectiveRange?.start && effectiveRange?.end);

  // No live report — flatten every store's historical per-employee rows into
  // the same shape report.allEmployees already has (name/store + metrics).
  const allEmployees = useMemo(() => {
    if (isHistorical) {
      const totals = getRangeTotals(history, weeklyHistory, effectiveRange.start, effectiveRange.end);
      return Object.entries(totals).flatMap(([code, t]) => {
        const shape = historyTotalsToReportShape(t);
        const storeName = STORE_CODE_TO_NAME[code] || `Store ${code}`;
        return shape.employees.map(e => ({ ...e, store: storeName }));
      });
    }
    return report.allEmployees;
  }, [isHistorical, history, weeklyHistory, effectiveRange?.start, effectiveRange?.end, report]);

  // Store code isn't on the flat allEmployees rows (only the store NAME is),
  // so resolve it via the same name->code lookup goals/reviews already use.
  const allEmployeesWithManagerFlag = useMemo(() => {
    return allEmployees.map(e => {
      const code = getCodeForStoreName(e.store);
      const managerName = code ? managers?.[code] : null;
      return { ...e, isManager: !!managerName && normalizeName(managerName) === normalizeName(e.name) };
    });
  }, [allEmployees, managers]);
  const filtered = useMemo(() => {
    if (!query.trim()) return allEmployeesWithManagerFlag;
    const q = query.trim().toLowerCase();
    return allEmployeesWithManagerFlag.filter(e => e.name.toLowerCase().includes(q) || e.store.toLowerCase().includes(q));
  }, [allEmployeesWithManagerFlag, query]);
  const sorted = useMemo(() => sortByMetric(filtered, sortBy, 'desc'), [filtered, sortBy]);
  const activeMetric = EMPLOYEE_METRICS.find(m => m.key === sortBy);
  // Employee averages (2026-12-10, user): over everyone shown with hours.
  // Totals (Sales, Cuts, Hours…) = total ÷ people; rates (TSTH, CPC, Avg
  // Ticket…) = weighted from the totals (rollupRows), so a few low-hour
  // people can't swing them.
  const employeeAvg = useMemo(() => {
    const people = filtered.filter(e => (e.totalHours || 0) > 0);
    if (!people.length) return null;
    const n = people.length;
    const t = rollupRows(people);
    const per = k => (t[k] || 0) / n;
    return { n, row: { ...t, totalHours: per('totalHours'), sales: per('sales'), colorSales: per('colorSales'), retail: per('retail'), otherServices: per('otherServices'), haircuts: per('haircuts'), signatureS: per('signatureS'), signatureSCount: per('signatureSCount') } };
  }, [filtered]);
  const avgFmt = (m, row) => m.key === 'haircuts' ? fmtNum(row.haircuts, 1) : m.key === 'signatureS' ? `${fmtNum(row.signatureSCount, 1)}|${fmt$(row.signatureS)}` : m.fmt(row[m.key], row);

  return (
    <div className="tab-content">
      {onDateRangeChange && <DateRangeBar start={dateRange.start} end={dateRange.end} onChange={onDateRangeChange} />}
      {usingDefaultRange && <p className="section-hint">No current weekly report on file — showing month-to-date ({fmtDateLong(effectiveRange.start)}–{fmtDateLong(effectiveRange.end)}) from Sales-Accrual/Attendance imports. Pick a different range above if you want something else.</p>}
      {onGoSixty && (
        <button type="button" className="sixty-cta" onClick={onGoSixty}>
          <span className="sixty-cta-icon">🌱</span>
          <span className="sixty-cta-body">
            <span className="sixty-cta-title">{`60 Day Stylists${employeeRoster && sixty ? ` (${sixty.count})` : ''}`} ›</span>
            <span className="sixty-cta-sub">{!employeeRoster ? 'Upload Employee Start Dates to see who is new.' : sixty?.noClass ? `${sixty.noClass} not signed up for an HSA or Day 6 class yet · tap to open the tab` : 'Everyone who started in the last 60 days · tap to open the tab'}</span>
          </span>
          {sixty?.noClass > 0 && <span className="sixty-cta-badge">{sixty.noClass} need HSA</span>}
        </button>
      )}
      {employeeAvg && (
        <div className="emp-avg">
          <p className="emp-avg-title">Average per employee <span>{employeeAvg.n} employees with hours{query.trim() ? ' (matching the search)' : ''} · rates like TSTH and CPC are weighted by hours/cuts · tap a tile to sort by it</span></p>
          <div className="emp-avg-grid">
            {EMPLOYEE_METRICS.map(m => (
              <button type="button" key={m.key} className={`emp-avg-tile ${sortBy === m.key ? 'emp-avg-tile--on' : ''}`} aria-pressed={sortBy === m.key} title={`Sort by ${m.label}`} onClick={() => setSortBy(m.key)}>
                <span className="emp-avg-label">{m.label}{sortBy === m.key ? ' ▼' : ''}</span>
                <span className={`emp-avg-value ${m.key === 'tsth' ? tsthClass(employeeAvg.row.tsth) : ''}`}>{avgFmt(m, employeeAvg.row)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <SearchBox value={query} onChange={onQuery} placeholder="Search employees or stores…" />
      <div className="ledger-head-row">
        <p className="section-label">{`${filtered.length} of ${allEmployees.length} employees`}</p>
        <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          {[...EMPLOYEE_METRICS, { key: 'name', label: 'Name (A–Z)' }, { key: 'store', label: 'Store (A–Z)' }]
            .map(o => <option key={o.key} value={o.key}>Sort: {o.label}</option>)}
        </select>
      </div>

      {(
        <>
          {activeMetric && (
            <div className="leaderboard-grid">
              <Leaderboard rows={filtered} metric={activeMetric.key} formatter={activeMetric.fmt} title={`Top 10 — ${activeMetric.label}`} count={10} order="desc" />
              <Leaderboard rows={filtered} metric={activeMetric.key} formatter={activeMetric.fmt} title={`Bottom 10 — ${activeMetric.label}`} count={10} order="asc" />
            </div>
          )}

          {focused && (
            <p className="section-hint">
              Focused on <strong>{focused}</strong> — everyone else is blurred. <button className="btn-ghost" onClick={() => setFocused(null)}>Clear focus</button>
            </p>
          )}
          <EmployeeTable rows={sorted} showStoreCol focused={focused} onFocus={setFocused} />
        </>
      )}
    </div>
  );
}

function getPrevMonthRange() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const last = new Date(now.getFullYear(), now.getMonth(), 0);
  const toISO = d => d.toISOString().slice(0, 10);
  return { start: toISO(first), end: toISO(last) };
}

// ─── Single-focus store tabs (Retail, Color Sales) — grouped by DL ─────────
// goalLabel: names the goal columns ("Retail Goal") when a tab has two.
// extraGoal ({ type, metricKey, label, fmt }): a second goal shown as its
// own actual | goal | vs goal columns (Retail: Bottles next to Retail $).
// Both goals go through goalForRange, so Monthly Goals apply when set.
function StoreMetricTab({ report, query, onQuery, title, metricA, metricB, goalType, goals, history, weeklyHistory, dateRange, onDateRangeChange, showPrevMonthColor, managers, isOwner, showProducts, goalMetricKey, goalMetricLabel, goalFmt, attachMetric, refMetric, goalLabel, extraGoal }) {
  const [sortBy, setSortBy] = useState(metricA.key);
  const [viewMode, setViewMode] = useState('dl'); // 'dl' | 'flat' | 'products'
  const [expanded, setExpanded] = useState({});
  const [expandedLeader, setExpandedLeader] = useState({});
  const [focused, setFocused] = useState(null);
  const usingDefaultRange = isReportStale(report) && !(dateRange?.start && dateRange?.end);
  const effectiveRange = usingDefaultRange ? getCurrentMonthRange() : dateRange;
  const isHistorical = !!(effectiveRange?.start && effectiveRange?.end);
  // The goal is usually tracked against metricA itself (Color/SS goals vs
  // $ Color/SS sold) — but Retail's goal is a bottle COUNT, a different unit
  // than the $ retail figure metricA still shows, so the two can be decoupled.
  const goalKey = goalMetricKey || metricA.key;
  const goalFormatter = goalFmt || fmt$;
  const goalStart = isHistorical ? effectiveRange.start : report?.startDateISO;
  const goalEnd = isHistorical ? effectiveRange.end : report?.endDateISO;
  const getGoal = code => (goalType ? goalForRange(goals, code, goalType, goalStart, goalEnd).value : null);
  const getExtraGoal = code => (extraGoal ? goalForRange(goals, code, extraGoal.type, goalStart, goalEnd).value : null);
  const goalNote = goalSourceNote(goalStart, goalEnd, Object.keys(goals || {}).some(code =>
    (goalType && goalForRange(goals, code, goalType, goalStart, goalEnd).monthly) || (extraGoal && goalForRange(goals, code, extraGoal.type, goalStart, goalEnd).monthly)));
  const goalHead = goalLabel ? `${goalLabel} Goal` : 'Goal';
  // Group/company vs Goal counts every store's sales, including stores with no
  // goal (the user, 2026-11-04: trackers show the full amount sold).
  const actualAllStores = (storesArr, key) => storesArr.reduce((sum, st) => sum + (st[key] || 0), 0);
  const sumExtraGoal = storesArr => storesArr.reduce((sum, st) => sum + (getExtraGoal(st.code) ?? 0), 0);
  // actual | goal | vs goal cells for extraGoal (goal null/0 shows "—").
  const extraGoalCells = (actual, goal, compareActual = actual) => {
    if (!extraGoal) return null;
    const f = extraGoal.fmt || fmt$;
    const has = goal != null && goal > 0;
    const diff = has ? (compareActual || 0) - goal : null;
    return (
      <>
        <td>{f(actual)}</td>
        <td>{has ? f(goal) : '—'}</td>
        <td className={vsGoalClass(diff)}>{diff != null ? `${diff >= 0 ? '+' : ''}${f(diff)}` : '—'}</td>
      </>
    );
  };
  const showGoals = !!goalType;
  const showGoalMetricCol = showGoals && goalKey !== metricA.key && goalKey !== metricB.key;
  // attachMetric ({ rowKey, actualField, goalField, label }). The actual
  // side prefers a REAL computed value when this range's Sales-Accrual data
  // has per-invoice ticket linkage (`rowKey`, e.g. `retailAttachPct` — see
  // parser.js's Invoice No handling and metrics.js's
  // historyTotalsToReportShape/rollupRows, which recompute it from raw
  // colorTicketCount/colorTicketsWithRetail sums, never averaging per-store
  // percentages directly). With no ticket-linked data (older Sales-Accrual
  // with no Invoice No column, or the live weekly Stylist Report) it shows
  // "—"; the old imported attach % snapshot is no longer used (2026-11-02).
  // The goal is the Monthly Retail Attach % goal (`goalField`, typed as a
  // whole percent), averaged over the days shown.
  const showAttach = !!attachMetric;
  const attachFmt = (attachMetric && attachMetric.fmt) || fmtPct;
  const attachActualForRow = s => {
    if (!showAttach || !attachMetric.rowKey) return null;
    return s[attachMetric.rowKey] ?? null;
  };
  const getAttachGoal = code => {
    if (!showAttach) return null;
    const v = goalForRange(goals, code, attachMetric.goalField, goalStart, goalEnd, { rate: true }).value;
    return v == null ? null : v / 100;
  };
  // A group's attach goal is the plain average of its stores' goals.
  const avgAttachGoal = storesArr => {
    if (!showAttach) return null;
    const vals = storesArr.map(st => getAttachGoal(st.code)).filter(v => v != null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const groupAttachActual = (storesArr, computedTotals) => {
    if (!showAttach || !attachMetric.rowKey || !computedTotals) return null;
    return computedTotals[attachMetric.rowKey] ?? null;
  };
  const showRef = !!refMetric;
  const refFmt = (refMetric && refMetric.fmt) || fmt$;
  const getRef = code => (showRef && goals?.[code]?.[refMetric.field] != null ? goals[code][refMetric.field] : null);
  // Unlike attach %, a ref metric is a $ figure (e.g. last year's Color $ for
  // the same month) — additive, so a group/company total is a real sum, not
  // an average like avgAttach above.
  const sumRef = storesArr => storesArr.reduce((sum, st) => sum + (getRef(st.code) || 0), 0);
  const colCount = 3 + (showGoals ? 2 : 0) + (extraGoal && showGoals ? 3 : 0) + (showPrevMonthColor ? 1 : 0) + (showGoalMetricCol ? 1 : 0) + (showAttach ? 3 : 0) + (showRef ? 1 : 0);

  const prevMonthColorByCode = useMemo(() => {
    if (!showPrevMonthColor) return {};
    const { start, end } = getPrevMonthRange();
    const totals = getRangeTotals(history, weeklyHistory, start, end);
    const map = {};
    Object.entries(totals).forEach(([code, t]) => { map[code] = t.color; });
    return map;
  }, [showPrevMonthColor, history, weeklyHistory]);

  const rows = useMemo(() => {
    if (isHistorical) {
      const totals = getRangeTotals(history, weeklyHistory, effectiveRange.start, effectiveRange.end);
      return Object.entries(totals).map(([code, t]) => {
        const shape = historyTotalsToReportShape(t);
        const goal = getGoal(code);
        return {
          name: STORE_CODE_TO_NAME[code] || `Store ${code}`, code, ...shape, employees: shape.employees,
          vsGoal: goal != null ? (shape[goalKey] || 0) - goal : null,
          prevMonthColor: showPrevMonthColor ? prevMonthColorByCode[code] : undefined,
        };
      });
    }
    return report.stores.map(s => {
      const goal = getGoal(s.code);
      return {
        name: s.name, code: s.code, employees: s.employees, ...s.totals,
        vsGoal: goal != null ? (s.totals[goalKey] || 0) - goal : null,
        prevMonthColor: showPrevMonthColor ? prevMonthColorByCode[s.code] : undefined,
      };
    });
  }, [isHistorical, history, weeklyHistory, effectiveRange.start, effectiveRange.end, report, goals, goalType, showPrevMonthColor, prevMonthColorByCode, goalStart, goalEnd]);
  const groups = useMemo(() => groupStoresByLeader(rows), [rows]);
  const toggleStore = code => setExpanded(prev => ({ ...prev, [code]: !prev[code] }));
  const toggleLeader = name => setExpandedLeader(prev => ({ ...prev, [name]: !prev[name] }));

  // Products view (Retail only, gated by `showProducts`) always derives from
  // Sales-Accrual historical data directly, regardless of whether a live
  // Stylist Report is currently active for the rest of this tab — same
  // reasoning as Signature S elsewhere: the weekly report never carries
  // item-level detail, so there's nothing else to prefer here.
  const productRows = useMemo(() => {
    if (!showProducts) return [];
    const totals = getRangeTotals(history, weeklyHistory, effectiveRange.start, effectiveRange.end);
    return Object.entries(totals).map(([code, t]) => ({ code, name: STORE_CODE_TO_NAME[code] || `Store ${code}`, products: t.products || {} }));
  }, [showProducts, history, weeklyHistory, effectiveRange.start, effectiveRange.end]);
  const productGroups = useMemo(() => (showProducts ? groupStoresByLeader(productRows) : []), [showProducts, productRows]);
  const filteredProductGroups = useMemo(() => {
    if (!query.trim()) return productGroups;
    const q = query.trim().toLowerCase();
    return productGroups
      .map(g => {
        const leaderMatches = g.leaderName.toLowerCase().includes(q);
        const stores = leaderMatches ? g.stores : g.stores.filter(s => s.name.toLowerCase().includes(q));
        return { ...g, stores };
      })
      .filter(g => g.stores.length > 0);
  }, [productGroups, query]);
  const mergeProducts = storesArr => {
    const merged = {};
    storesArr.forEach(s => {
      Object.entries(s.products || {}).forEach(([name, v]) => {
        if (!merged[name]) merged[name] = { qty: 0, amount: 0 };
        merged[name].qty += v.qty || 0;
        merged[name].amount += v.amount || 0;
      });
    });
    return merged;
  };
  const productLeaderboardRows = productsMap => Object.entries(productsMap).map(([name, v]) => ({ name, amount: v.amount, qty: v.qty }));
  const productFmt = (amount, row) => `${fmt$(amount)}${row?.qty ? ` · ${fmtInt(Math.round(row.qty))} sold` : ''}`;
  const companyProducts = useMemo(() => mergeProducts(productRows), [productRows]);

  const filteredGroups = useMemo(() => {
    if (!query.trim()) return groups;
    const q = query.trim().toLowerCase();
    return groups
      .map(g => {
        const leaderMatches = g.leaderName.toLowerCase().includes(q);
        const stores = leaderMatches ? g.stores : g.stores.filter(s => s.name.toLowerCase().includes(q));
        return { ...g, stores };
      })
      .filter(g => g.stores.length > 0);
  }, [groups, query]);

  const filteredFlat = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.trim().toLowerCase();
    return rows.filter(r => r.name.toLowerCase().includes(q));
  }, [rows, query]);
  const sortedFlat = useMemo(() => sortByMetric(filteredFlat, sortBy, 'desc'), [filteredFlat, sortBy]);

  const t = isHistorical ? rollupRows(rows) : report.companyTotals;
  const totalStoresShown = viewMode === 'dl'
    ? filteredGroups.reduce((n, g) => n + g.stores.length, 0)
    : filteredFlat.length;

  const groupGoalTotal = storesArr => storesArr.reduce((s, st) => s + (getGoal(st.code) ?? 0), 0);
  const companyGoalTotal = rows.reduce((s, st) => s + (getGoal(st.code) ?? 0), 0);
  const companyGoalActual = actualAllStores(rows, goalKey);
  const prevMonthColSum = arr => arr.reduce((s, st) => s + (st.prevMonthColor || 0), 0);

  // Leadership's all-stores bars. Every store counts: one with a goal and no
  // sales in these dates (not in `rows`) and one with sales and no goal.
  const goalCodes = [...Object.keys(goals || {}), ...rows.map(r => r.code)];
  const rowByCode = Object.fromEntries(rows.map(r => [r.code, r]));
  const collectiveBars = isOwner && showGoals ? [
    { label: goalMetricLabel || title, fmt: goalFormatter, ...collectiveGoal(goalCodes, getGoal, c => rowByCode[c]?.[goalKey]) },
    ...(extraGoal ? [{ label: extraGoal.label, fmt: extraGoal.fmt || fmt$, ...collectiveGoal(goalCodes, getExtraGoal, c => rowByCode[c]?.[extraGoal.metricKey]) }] : []),
  ] : [];

  return (
    <div className="tab-content">
      <CollectiveGoalBars bars={collectiveBars} start={goalStart} end={goalEnd} />
      {onDateRangeChange && <DateRangeBar start={dateRange.start} end={dateRange.end} onChange={onDateRangeChange} />}
      {usingDefaultRange && <p className="section-hint">No current weekly report on file — showing month-to-date ({fmtDateLong(effectiveRange.start)}–{fmtDateLong(effectiveRange.end)}) from Sales-Accrual/Attendance imports. Pick a different range above if you want something else.</p>}
      {goalNote && <p className="section-hint">{goalNote}</p>}
      <SearchBox value={query} onChange={onQuery} placeholder={viewMode === 'dl' ? 'Search stores or DL…' : 'Search stores…'} />

      <div className="view-toggle">
        <button className={`view-toggle-btn ${viewMode === 'dl' ? 'active' : ''}`} onClick={() => setViewMode('dl')}>Grouped by DL</button>
        <button className={`view-toggle-btn ${viewMode === 'flat' ? 'active' : ''}`} onClick={() => setViewMode('flat')}>All Stores</button>
        {showProducts && <button className={`view-toggle-btn ${viewMode === 'products' ? 'active' : ''}`} onClick={() => setViewMode('products')}>Products</button>}
      </div>

      <div className="ledger-head-row">
        <p className="section-label">{title} — {totalStoresShown} stores{viewMode === 'dl' ? ', grouped by DL' : ''}{isHistorical ? ' (historical)' : ''}</p>
        <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value={metricA.key}>Sort: {metricA.label}</option>
          <option value={metricB.key}>Sort: {metricB.label}</option>
          {showGoalMetricCol && <option value={goalKey}>Sort: {goalMetricLabel}</option>}
          {showGoals && <option value="vsGoal">Sort: vs Goal</option>}
          <option value="name">Sort: Name (A–Z)</option>
        </select>
      </div>

      {focused && (
        <p className="section-hint">
          Focused on <strong>{focused}</strong> — everyone else is blurred. <button className="btn-ghost" onClick={() => setFocused(null)}>Clear focus</button>
        </p>
      )}

      {viewMode === 'dl' && (
        <div className="dl-list">
          {filteredGroups.map(g => {
            const groupTotals = rollupRows(g.stores);
            const sortedStores = sortByMetric(g.stores, sortBy, 'desc');
            const goalTotal = groupGoalTotal(g.stores);
            const groupDiff = goalTotal > 0 ? actualAllStores(g.stores, goalKey) - goalTotal : null;
            const isLeaderOpen = !!expandedLeader[g.leaderName];
            return (
              <div key={g.leaderName} className="dl-card">
                <button className="dl-card-head" onClick={() => toggleLeader(g.leaderName)}>
                  <div className="dl-card-name-wrap">
                    <span className={`dl-chevron ${isLeaderOpen ? 'dl-chevron--open' : ''}`}>▸</span>
                    <span className="dl-card-name">{g.leaderName}</span>
                    <span className="dl-card-count">{g.role} · {g.stores.length} store{g.stores.length !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="dl-card-stats">
                    <div className="dl-stat"><span className="dl-stat-label">{metricA.label}</span><span className="dl-stat-value">{metricA.fmt(groupTotals[metricA.key])}</span></div>
                    <div className="dl-stat"><span className="dl-stat-label">{metricB.label}</span><span className="dl-stat-value">{metricB.fmt(groupTotals[metricB.key])}</span></div>
                    {showPrevMonthColor && <div className="dl-stat"><span className="dl-stat-label">Prev Month Color</span><span className="dl-stat-value">{fmt$(prevMonthColSum(g.stores))}</span></div>}
                    {showGoalMetricCol && <div className="dl-stat"><span className="dl-stat-label">{goalMetricLabel}</span><span className="dl-stat-value">{goalFormatter(groupTotals[goalKey])}</span></div>}
                    {showGoals && <div className="dl-stat"><span className="dl-stat-label">Goal</span><span className="dl-stat-value">{goalTotal > 0 ? goalFormatter(goalTotal) : '—'}</span></div>}
                    {showGoals && (
                      <div className="dl-stat"><span className="dl-stat-label">Progress</span><MilestoneThermometer actual={actualAllStores(g.stores, goalKey)} milestone={goalTotal} fmt={goalFmt && goalFormatter} compactFmt={goalFmt && goalFormatter} /></div>
                    )}
                    {showGoals && extraGoal && sumExtraGoal(g.stores) > 0 && (
                      <div className="dl-stat"><span className="dl-stat-label">{extraGoal.label} Progress</span><MilestoneThermometer actual={actualAllStores(g.stores, extraGoal.metricKey)} milestone={sumExtraGoal(g.stores)} fmt={extraGoal.fmt} compactFmt={extraGoal.fmt} /></div>
                    )}
                    {showRef && <div className="dl-stat"><span className="dl-stat-label">{refMetric.label}</span><span className="dl-stat-value">{refFmt(sumRef(g.stores))}</span></div>}
                    {showAttach && <div className="dl-stat"><span className="dl-stat-label">{attachMetric.label}</span><span className="dl-stat-value">{attachFmt(groupAttachActual(g.stores, groupTotals))}</span></div>}
                    {showAttach && <div className="dl-stat"><span className="dl-stat-label">{attachMetric.label} Goal</span><span className="dl-stat-value">{attachFmt(avgAttachGoal(g.stores))}</span></div>}
                  </div>
                </button>
                {isLeaderOpen && (
                  <div className="ledger-scroll dl-store-table">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th className="ledger-name-col">Store</th><th>{metricA.label}</th><th>{metricB.label}</th>
                          {showPrevMonthColor && <th>Prev Month Color</th>}
                          {showGoalMetricCol && <th>{goalMetricLabel}</th>}
                          {showGoals && <><th>{goalHead}</th><th>vs Goal</th>{extraGoal && <><th>{extraGoal.label}</th><th>{extraGoal.label} Goal</th><th>{extraGoal.label} vs Goal</th></>}</>}
                          {showRef && <th>{refMetric.label}</th>}
                          {showAttach && <><th>{attachMetric.label}</th><th>{attachMetric.label} Goal</th><th>Attach vs Goal</th></>}
                        </tr>
                      </thead>
                      <tbody>
                        {sortedStores.map(s => {
                          const goal = getGoal(s.code);
                          const diff = s.vsGoal;
                          const isOpen = !!expanded[s.code];
                          const hasEmployeeData = s.employees.length > 0;
                          const attachActual = attachActualForRow(s);
                          const attachGoal = getAttachGoal(s.code);
                          const attachDiff = (attachActual != null && attachGoal != null) ? attachActual - attachGoal : null;
                          return (
                            <React.Fragment key={s.name}>
                              <tr className={hasEmployeeData ? 'store-row-clickable' : ''} onClick={hasEmployeeData ? () => toggleStore(s.code) : undefined}>
                                <td className="ledger-name-col">
                                  {hasEmployeeData && <span className={`mini-chevron ${isOpen ? 'mini-chevron--open' : ''}`}>▸</span>} {s.name}
                                </td>
                                <td>{metricA.fmt(s[metricA.key])}</td>
                                <td>{metricB.fmt(s[metricB.key])}</td>
                                {showPrevMonthColor && <td>{s.prevMonthColor != null ? fmt$(s.prevMonthColor) : '—'}</td>}
                                {showGoalMetricCol && <td>{goalFormatter(s[goalKey])}</td>}
                                {showGoals && (
                                  <>
                                    <td>{goal != null ? goalFormatter(goal) : '—'}</td>
                                    <td className={vsGoalClass(diff)}>{diff != null ? `${diff >= 0 ? '+' : ''}${goalFormatter(diff)}` : '—'}</td>{extraGoal && extraGoalCells(s[extraGoal.metricKey], getExtraGoal(s.code))}
                                  </>
                                )}
                                {showRef && <td>{getRef(s.code) != null ? refFmt(getRef(s.code)) : '—'}</td>}
                                {showAttach && (
                                  <>
                                    <td>{attachActual != null ? attachFmt(attachActual) : '—'}</td>
                                    <td>{attachGoal != null ? attachFmt(attachGoal) : '—'}</td>
                                    <td className={vsGoalClass(attachDiff)}>{attachDiff != null ? `${attachDiff >= 0 ? '+' : ''}${attachFmt(attachDiff)}` : '—'}</td>
                                  </>
                                )}
                              </tr>
                              {isOpen && s.employees.length > 0 && (
                                <tr className="store-expand-row">
                                  <td colSpan={colCount}>
                                    <EmployeeTable
                                      rows={sortByMetric(withManagerFlag(s.employees, managers, s.code), 'sales', 'desc')}
                                      showStoreCol={false}
                                      footer={{ sales: s.sales, avgTicket: s.avgTicket, colorSales: s.colorSales, retail: s.retail, cpc: s.cpc, rpc: s.rpc, otherServices: s.otherServices, opc: s.opc, tsth: s.tsth, totalHours: s.totalHours, haircuts: s.haircuts, cph: s.cph, signatureS: s.signatureS, signatureSCount: s.signatureSCount }}
                                      footerLabel="Store total / weighted avg"
                                      focused={focused} onFocus={setFocused}
                                    />
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="ledger-avg-row">
                          <td className="ledger-name-col">{g.leaderName} total / weighted avg</td>
                          <td>{metricA.fmt(groupTotals[metricA.key])}</td>
                          <td>{metricB.fmt(groupTotals[metricB.key])}</td>
                          {showPrevMonthColor && <td>{fmt$(prevMonthColSum(g.stores))}</td>}
                          {showGoalMetricCol && <td>{goalFormatter(groupTotals[goalKey])}</td>}
                          {showGoals && (
                            <>
                              <td>{goalTotal > 0 ? goalFormatter(goalTotal) : '—'}</td>
                              <td className={vsGoalClass(groupDiff)}>
                                {groupDiff != null ? `${groupDiff >= 0 ? '+' : ''}${goalFormatter(groupDiff)}` : '—'}
                              </td>
                              {extraGoal && extraGoalCells(groupTotals[extraGoal.metricKey], sumExtraGoal(g.stores), actualAllStores(g.stores, extraGoal.metricKey))}
                            </>
                          )}
                          {showRef && <td>{refFmt(sumRef(g.stores))}</td>}
                          {showAttach && (() => {
                            const gAvgActual = groupAttachActual(g.stores, groupTotals);
                            const gAvgGoal = avgAttachGoal(g.stores);
                            const gDiff = (gAvgActual != null && gAvgGoal != null) ? gAvgActual - gAvgGoal : null;
                            return (
                              <>
                                <td>{gAvgActual != null ? attachFmt(gAvgActual) : '—'}</td>
                                <td>{gAvgGoal != null ? attachFmt(gAvgGoal) : '—'}</td>
                                <td className={vsGoalClass(gDiff)}>{gDiff != null ? `${gDiff >= 0 ? '+' : ''}${attachFmt(gDiff)}` : '—'}</td>
                              </>
                            );
                          })()}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'flat' && (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <thead>
              <tr>
                <th className="ledger-name-col">Store</th><th>{metricA.label}</th><th>{metricB.label}</th>
                {showPrevMonthColor && <th>Prev Month Color</th>}
                {showGoalMetricCol && <th>{goalMetricLabel}</th>}
                {showGoals && <><th>{goalHead}</th><th>vs Goal</th>{extraGoal && <><th>{extraGoal.label}</th><th>{extraGoal.label} Goal</th><th>{extraGoal.label} vs Goal</th></>}</>}
                {showRef && <th>{refMetric.label}</th>}
                {showAttach && <><th>{attachMetric.label}</th><th>{attachMetric.label} Goal</th><th>Attach vs Goal</th></>}
              </tr>
            </thead>
            <tbody>
              {sortedFlat.map(s => {
                const goal = getGoal(s.code);
                const diff = s.vsGoal;
                const isOpen = !!expanded[s.code];
                const hasEmployeeData = s.employees.length > 0;
                const attachActual = attachActualForRow(s);
                const attachGoal = getAttachGoal(s.code);
                const attachDiff = (attachActual != null && attachGoal != null) ? attachActual - attachGoal : null;
                return (
                  <React.Fragment key={s.name}>
                    <tr className={hasEmployeeData ? 'store-row-clickable' : ''} onClick={hasEmployeeData ? () => toggleStore(s.code) : undefined}>
                      <td className="ledger-name-col">
                        {hasEmployeeData && <span className={`mini-chevron ${isOpen ? 'mini-chevron--open' : ''}`}>▸</span>} {s.name}
                      </td>
                      <td>{metricA.fmt(s[metricA.key])}</td>
                      <td>{metricB.fmt(s[metricB.key])}</td>
                      {showPrevMonthColor && <td>{s.prevMonthColor != null ? fmt$(s.prevMonthColor) : '—'}</td>}
                      {showGoalMetricCol && <td>{goalFormatter(s[goalKey])}</td>}
                      {showGoals && (
                        <>
                          <td>{goal != null ? goalFormatter(goal) : '—'}</td>
                          <td className={vsGoalClass(diff)}>{diff != null ? `${diff >= 0 ? '+' : ''}${goalFormatter(diff)}` : '—'}</td>{extraGoal && extraGoalCells(s[extraGoal.metricKey], getExtraGoal(s.code))}
                        </>
                      )}
                      {showRef && <td>{getRef(s.code) != null ? refFmt(getRef(s.code)) : '—'}</td>}
                      {showAttach && (
                        <>
                          <td>{attachActual != null ? attachFmt(attachActual) : '—'}</td>
                          <td>{attachGoal != null ? attachFmt(attachGoal) : '—'}</td>
                          <td className={vsGoalClass(attachDiff)}>{attachDiff != null ? `${attachDiff >= 0 ? '+' : ''}${attachFmt(attachDiff)}` : '—'}</td>
                        </>
                      )}
                    </tr>
                    {isOpen && s.employees.length > 0 && (
                      <tr className="store-expand-row">
                        <td colSpan={colCount}>
                          <EmployeeTable
                            rows={sortByMetric(withManagerFlag(s.employees, managers, s.code), 'sales', 'desc')}
                            showStoreCol={false}
                            footer={{ sales: s.sales, avgTicket: s.avgTicket, colorSales: s.colorSales, retail: s.retail, cpc: s.cpc, rpc: s.rpc, otherServices: s.otherServices, opc: s.opc, tsth: s.tsth, totalHours: s.totalHours, haircuts: s.haircuts, cph: s.cph, signatureS: s.signatureS, signatureSCount: s.signatureSCount }}
                            footerLabel="Store total / weighted avg"
                            focused={focused} onFocus={setFocused}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
            {isOwner && (
              <tfoot>
                <tr className="ledger-avg-row">
                  <td className="ledger-name-col">Company (weighted)</td>
                  <td>{metricA.fmt(t[metricA.key])}</td>
                  <td>{metricB.fmt(t[metricB.key])}</td>
                  {showPrevMonthColor && <td>{fmt$(prevMonthColSum(sortedFlat))}</td>}
                  {showGoalMetricCol && <td>{goalFormatter(t[goalKey])}</td>}
                  {showGoals && (
                    <>
                      <td>{companyGoalTotal > 0 ? goalFormatter(companyGoalTotal) : '—'}</td>
                      <td className={companyGoalTotal > 0 ? vsGoalClass(companyGoalActual - companyGoalTotal) : ''}>
                        {companyGoalTotal > 0 ? `${companyGoalActual - companyGoalTotal >= 0 ? '+' : ''}${goalFormatter(companyGoalActual - companyGoalTotal)}` : '—'}
                      </td>
                      {extraGoal && extraGoalCells(t[extraGoal.metricKey], sumExtraGoal(rows), actualAllStores(rows, extraGoal.metricKey))}
                    </>
                  )}
                  {showRef && <td>{refFmt(sumRef(sortedFlat))}</td>}
                  {showAttach && (() => {
                    const cAvgActual = groupAttachActual(rows, t);
                    const cAvgGoal = avgAttachGoal(rows);
                    const cDiff = (cAvgActual != null && cAvgGoal != null) ? cAvgActual - cAvgGoal : null;
                    return (
                      <>
                        <td>{cAvgActual != null ? attachFmt(cAvgActual) : '—'}</td>
                        <td>{cAvgGoal != null ? attachFmt(cAvgGoal) : '—'}</td>
                        <td className={vsGoalClass(cDiff)}>{cDiff != null ? `${cDiff >= 0 ? '+' : ''}${attachFmt(cDiff)}` : '—'}</td>
                      </>
                    );
                  })()}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {viewMode === 'products' && (
        <div className="product-view">
          <Leaderboard rows={productLeaderboardRows(companyProducts)} metric="amount" formatter={productFmt} title="🏆 Top 10 Products — Company-Wide" count={10} order="desc" />
          {!filteredProductGroups.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}
          {filteredProductGroups.map(g => {
            const isLeaderOpen = !!expandedLeader[g.leaderName];
            const groupProducts = mergeProducts(g.stores);
            return (
              <div key={g.leaderName} className="dl-card">
                <button className="dl-card-head" onClick={() => toggleLeader(g.leaderName)}>
                  <div className="dl-card-name-wrap">
                    <span className={`dl-chevron ${isLeaderOpen ? 'dl-chevron--open' : ''}`}>▸</span>
                    <span className="dl-card-name">{g.leaderName}</span>
                    <span className="dl-card-count">{g.role} · {g.stores.length} store{g.stores.length !== 1 ? 's' : ''}</span>
                  </div>
                </button>
                {isLeaderOpen && (
                  <div className="product-group-body">
                    <Leaderboard rows={productLeaderboardRows(groupProducts)} metric="amount" formatter={productFmt} title={`Top 10 — ${g.leaderName}'s Group`} count={10} order="desc" />
                    {g.stores.map(s => {
                      const isStoreOpen = !!expanded[s.code];
                      return (
                        <div key={s.code} className="product-store-block">
                          <button className="btn-ghost product-store-toggle" onClick={() => toggleStore(s.code)}>
                            <span className={`mini-chevron ${isStoreOpen ? 'mini-chevron--open' : ''}`}>▸</span> {s.name}
                          </button>
                          {isStoreOpen && (
                            <Leaderboard rows={productLeaderboardRows(s.products)} metric="amount" formatter={productFmt} title={`Top 10 — ${s.name}`} count={10} order="desc" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'dl' && !filteredGroups.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}
      {viewMode === 'flat' && !sortedFlat.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}

      {viewMode === 'dl' && isOwner && (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <tfoot>
              <tr className="ledger-avg-row">
                <td className="ledger-name-col">Company (weighted)</td>
                <td>{metricA.fmt(t[metricA.key])}</td>
                <td>{metricB.fmt(t[metricB.key])}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Budgets tab ────────────────────────────────────────────────────────────
// Unlike Goals, a store's Budget isn't a separately-entered target — it's
// computed from that store's Retail/Color/Signature Service sales over the
// semi-monthly period getCurrentBudgetPeriodRange() defines, so there's
// nothing to import or save here, just the formula applied to whatever
// getRangeTotals returns for that period. Deliberately NOT tied to whatever
// live weekly Stylist Report happens to be current (unlike every other main
// tab's default) — a budget period is a fixed calendar half-month, not
// "whichever week was last uploaded", so this always sources from history
// via getRangeTotals rather than ever reading report.stores directly.
// computeStoreBudget lives in metrics.js (2026-11-30) so Loss Prevention's
// Product Orders check (src/productOrders.js) holds orders to the same budgets.

function BudgetsTab({ query, onQuery, history, weeklyHistory, isOwner, storeOnly = false }) {
  // Managers (storeOnly) see their store by name only, no DL grouping (user, 2026-11-16).
  const [viewModeRaw, setViewMode] = useState('dl'); // 'dl' | 'flat'
  const viewMode = storeOnly ? 'flat' : viewModeRaw;
  const [sortBy, setSortBy] = useState('totalBudget');
  const [expandedLeader, setExpandedLeader] = useState({});
  // No manual date-range override here, unlike every other main tab — the
  // budget period is fixed by the calendar (see getCurrentBudgetPeriodRange)
  // and stays exactly the same from the 1st to the 15th, and again from the
  // 16th to month-end, only ever changing on those two rollover days.
  const effectiveRange = getCurrentBudgetPeriodRange();

  const rows = useMemo(() => {
    const totals = getRangeTotals(history, weeklyHistory, effectiveRange.start, effectiveRange.end);
    const base = Object.entries(totals).map(([code, t]) => ({ name: STORE_CODE_TO_NAME[code] || `Store ${code}`, code, ...historyTotalsToReportShape(t) }));
    return base.map(r => ({ ...r, ...computeStoreBudget(r) }));
  }, [history, weeklyHistory, effectiveRange.start, effectiveRange.end]);

  const groups = useMemo(() => groupStoresByLeader(rows), [rows]);
  const toggleLeader = name => setExpandedLeader(prev => ({ ...prev, [name]: !prev[name] }));

  const filteredGroups = useMemo(() => {
    if (!query.trim()) return groups;
    const q = query.trim().toLowerCase();
    return groups
      .map(g => {
        const leaderMatches = g.leaderName.toLowerCase().includes(q);
        const stores = leaderMatches ? g.stores : g.stores.filter(s => s.name.toLowerCase().includes(q));
        return { ...g, stores };
      })
      .filter(g => g.stores.length > 0);
  }, [groups, query]);

  const filteredFlat = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.trim().toLowerCase();
    return rows.filter(r => r.name.toLowerCase().includes(q));
  }, [rows, query]);
  const sortedFlat = useMemo(() => sortByMetric(filteredFlat, sortBy, 'desc'), [filteredFlat, sortBy]);

  const sumBudgets = arr => arr.reduce((acc, r) => ({
    retailBudget: acc.retailBudget + r.retailBudget,
    supplyBudget: acc.supplyBudget + r.supplyBudget,
    ssBudget: acc.ssBudget + r.ssBudget,
    totalBudget: acc.totalBudget + r.totalBudget,
  }), { retailBudget: 0, supplyBudget: 0, ssBudget: 0, totalBudget: 0 });

  const companyTotals = useMemo(() => sumBudgets(rows), [rows]);
  const totalStoresShown = viewMode === 'dl'
    ? filteredGroups.reduce((n, g) => n + g.stores.length, 0)
    : filteredFlat.length;

  return (
    <div className="tab-content">
      <p className="section-hint">Current budget period: {fmtDateLong(effectiveRange.start)}–{fmtDateLong(effectiveRange.end)}. Budgets reset automatically on the 1st (using the 16th–end of last month) and the 16th (using the 1st–15th of this month) — they don't change in between.</p>
      {!storeOnly && <SearchBox value={query} onChange={onQuery} placeholder={viewMode === 'dl' ? 'Search stores or DL…' : 'Search stores…'} />}

      {!storeOnly && (
        <div className="view-toggle">
          <button className={`view-toggle-btn ${viewMode === 'dl' ? 'active' : ''}`} onClick={() => setViewMode('dl')}>Grouped by DL</button>
          <button className={`view-toggle-btn ${viewMode === 'flat' ? 'active' : ''}`} onClick={() => setViewMode('flat')}>All Stores</button>
        </div>
      )}

      <div className="ledger-head-row">
        <p className="section-label">Budgets — {totalStoresShown} store{totalStoresShown === 1 ? '' : 's'}{viewMode === 'dl' ? ', grouped by DL' : ''} ({fmtDateLong(effectiveRange.start)}–{fmtDateLong(effectiveRange.end)})</p>
        <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="retailBudget">Sort: Retail Budget</option>
          <option value="supplyBudget">Sort: Supply</option>
          <option value="ssBudget">Sort: SS</option>
          <option value="totalBudget">Sort: Total</option>
          <option value="name">Sort: Name (A–Z)</option>
        </select>
      </div>

      {viewMode === 'dl' && (
        <div className="dl-list">
          {filteredGroups.map(g => {
            const groupTotals = sumBudgets(g.stores);
            const sortedStores = sortByMetric(g.stores, sortBy, 'desc');
            const isLeaderOpen = !!expandedLeader[g.leaderName];
            return (
              <div key={g.leaderName} className="dl-card">
                <button className="dl-card-head" onClick={() => toggleLeader(g.leaderName)}>
                  <div className="dl-card-name-wrap">
                    <span className={`dl-chevron ${isLeaderOpen ? 'dl-chevron--open' : ''}`}>▸</span>
                    <span className="dl-card-name">{g.leaderName}</span>
                    <span className="dl-card-count">{g.role} · {g.stores.length} store{g.stores.length !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="dl-card-stats">
                    <div className="dl-stat"><span className="dl-stat-label">Retail Budget</span><span className="dl-stat-value">{fmt$(groupTotals.retailBudget)}</span></div>
                    <div className="dl-stat"><span className="dl-stat-label">Supply</span><span className="dl-stat-value">{fmt$(groupTotals.supplyBudget)}</span></div>
                    <div className="dl-stat"><span className="dl-stat-label">SS</span><span className="dl-stat-value">{fmt$(groupTotals.ssBudget)}</span></div>
                    <div className="dl-stat"><span className="dl-stat-label">Total</span><span className="dl-stat-value">{fmt$(groupTotals.totalBudget)}</span></div>
                  </div>
                </button>
                {isLeaderOpen && (
                  <div className="ledger-scroll dl-store-table">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th className="ledger-name-col">Store</th><th>Retail Budget</th><th>Supply</th><th>SS</th><th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedStores.map(s => (
                          <tr key={s.code}>
                            <td className="ledger-name-col">{s.name}</td>
                            <td>{fmt$(s.retailBudget)}</td>
                            <td>{fmt$(s.supplyBudget)}</td>
                            <td>{fmt$(s.ssBudget)}</td>
                            <td>{fmt$(s.totalBudget)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="ledger-avg-row">
                          <td className="ledger-name-col">{g.leaderName} total</td>
                          <td>{fmt$(groupTotals.retailBudget)}</td>
                          <td>{fmt$(groupTotals.supplyBudget)}</td>
                          <td>{fmt$(groupTotals.ssBudget)}</td>
                          <td>{fmt$(groupTotals.totalBudget)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'flat' && (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <thead>
              <tr>
                <th className="ledger-name-col">Store</th><th>Retail Budget</th><th>Supply</th><th>SS</th><th>Total</th>
              </tr>
            </thead>
            <tbody>
              {sortedFlat.map(s => (
                <tr key={s.code}>
                  <td className="ledger-name-col">{s.name}</td>
                  <td>{fmt$(s.retailBudget)}</td>
                  <td>{fmt$(s.supplyBudget)}</td>
                  <td>{fmt$(s.ssBudget)}</td>
                  <td>{fmt$(s.totalBudget)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewMode === 'dl' && !filteredGroups.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}
      {viewMode === 'flat' && !sortedFlat.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}

      {viewMode === 'dl' && isOwner && (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <tfoot>
              <tr className="ledger-avg-row">
                <td className="ledger-name-col">Company total</td>
                <td>{fmt$(companyTotals.retailBudget)}</td>
                <td>{fmt$(companyTotals.supplyBudget)}</td>
                <td>{fmt$(companyTotals.ssBudget)}</td>
                <td>{fmt$(companyTotals.totalBudget)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── DL tab ─────────────────────────────────────────────────────────────────
function DLTab({ report, query, onQuery, history, weeklyHistory, dateRange, onDateRangeChange, managers, milestoneGoals, focusStylists, onSaveFocus }) {
  const { focusProps, focusModal } = useFocusPicker(focusStylists, onSaveFocus);
  const [expanded, setExpanded] = useState({});
  const [expandedStore, setExpandedStore] = useState({});
  const [showManagers, setShowManagers] = useState(false);
  const [focused, setFocused] = useState(null);
  const usingDefaultRange = isReportStale(report) && !(dateRange.start && dateRange.end);
  const effectiveRange = usingDefaultRange ? getCurrentMonthRange() : dateRange;
  const isHistorical = !!(effectiveRange.start && effectiveRange.end);

  // Milestone goals are monthly, so "actual" for the thermometer is always
  // month-to-date sales — independent of whatever the DL tab's own date
  // range filter is set to (same reasoning as Retail/Color's Prev Month
  // Color stat).
  const monthToDateSalesByCode = useMemo(() => {
    const { start, end } = getCurrentMonthRange();
    const totals = getRangeTotals(history, weeklyHistory, start, end);
    const map = {};
    Object.entries(totals).forEach(([code, t]) => { map[code] = historyTotalsToReportShape(t).sales; });
    return map;
  }, [history, weeklyHistory]);
  const rows = useMemo(() => {
    if (isHistorical) {
      const totals = getRangeTotals(history, weeklyHistory, effectiveRange.start, effectiveRange.end);
      return Object.entries(totals).map(([code, t]) => {
        const shape = historyTotalsToReportShape(t);
        return { name: STORE_CODE_TO_NAME[code] || `Store ${code}`, code, ...shape, employees: shape.employees };
      });
    }
    return report.stores.map(s => ({ name: s.name, code: s.code, employees: s.employees, ...s.totals }));
  }, [isHistorical, history, weeklyHistory, effectiveRange.start, effectiveRange.end, report]);
  const groups = useMemo(() => groupStoresByLeader(rows), [rows]);

  const filteredGroups = useMemo(() => {
    if (!query.trim()) return groups;
    const q = query.trim().toLowerCase();
    return groups
      .map(g => {
        const leaderMatches = g.leaderName.toLowerCase().includes(q);
        const stores = leaderMatches ? g.stores : g.stores.filter(s => s.name.toLowerCase().includes(q));
        return { ...g, stores };
      })
      .filter(g => g.stores.length > 0);
  }, [groups, query]);

  const grouped = useMemo(() => {
    const byRole = new Map();
    filteredGroups.forEach(g => {
      if (!byRole.has(g.role)) byRole.set(g.role, []);
      byRole.get(g.role).push(g);
    });
    return Array.from(byRole.entries());
  }, [filteredGroups]);

  const toggle = name => setExpanded(prev => ({ ...prev, [name]: !prev[name] }));
  const toggleStoreRow = code => setExpandedStore(prev => ({ ...prev, [code]: !prev[code] }));

  return (
    <div className="tab-content">
      <DateRangeBar start={dateRange.start} end={dateRange.end} onChange={onDateRangeChange} />
      {usingDefaultRange && <p className="section-hint">No current weekly report on file — showing month-to-date ({fmtDateLong(effectiveRange.start)}–{fmtDateLong(effectiveRange.end)}) from Sales-Accrual/Attendance imports. Pick a different range above if you want something else.</p>}
      <SearchBox value={query} onChange={onQuery} placeholder="Search DLs or stores…" />

      <div className="view-toggle">
        <button className={`view-toggle-btn ${!showManagers ? 'active' : ''}`} onClick={() => setShowManagers(false)}>Full Stats</button>
        <button className={`view-toggle-btn ${showManagers ? 'active' : ''}`} onClick={() => setShowManagers(true)}>👔 Managers</button>
      </div>

      {!showManagers && focused && (
        <p className="section-hint">
          Focused on <strong>{focused}</strong> — everyone else is blurred. <button className="btn-ghost" onClick={() => setFocused(null)}>Clear focus</button>
        </p>
      )}

      {!filteredGroups.length && <p className="empty-note" style={{ textAlign: 'center' }}>No matches for "{query}".</p>}

      {showManagers && grouped.map(([role, roleGroups]) => (
        <div key={role}>
          <p className="section-label" style={{ marginBottom: 4 }}>{role}</p>
          <div className="dl-list">
            {roleGroups.map(g => {
              const t = rollupRows(g.stores);
              const groupGoal = g.stores.reduce((s, st) => s + (milestoneGoals?.[st.code]?.goal ?? 0), 0);
              const groupMilestone = g.stores.reduce((s, st) => s + (milestoneGoals?.[st.code]?.milestone ?? 0), 0);
              const groupActual = g.stores.reduce((s, st) => s + (monthToDateSalesByCode[st.code] ?? 0), 0);
              return (
                <div key={g.leaderName} className="dl-card">
                  <div className="dl-card-head" style={{ cursor: 'default' }}>
                    <div className="dl-card-name-wrap">
                      <span className="dl-card-name">{g.leaderName}</span>
                      <span className="dl-card-count">{g.stores.length} store{g.stores.length !== 1 ? 's' : ''}</span>
                    </div>
                    <div className="dl-card-stats">
                      <div className="dl-stat"><span className="dl-stat-label">Sales</span><span className="dl-stat-value">{fmt$(t.sales)}</span></div>
                      {t.avgTicket != null && <div className="dl-stat"><span className="dl-stat-label">Avg Ticket</span><span className="dl-stat-value">{fmt$(t.avgTicket)}</span></div>}
                      <div className="dl-stat"><span className="dl-stat-label">TSTH</span><span className={`dl-stat-value ${tsthClass(t.tsth)}`}>{fmtRate(t.tsth)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Hours</span><span className="dl-stat-value">{fmtNum(t.totalHours, 0)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Color</span><span className="dl-stat-value">{fmt$(t.colorSales)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">CPC</span><span className="dl-stat-value">{fmtNum(t.cpc)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Retail</span><span className="dl-stat-value">{fmt$(t.retail)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">RPC</span><span className="dl-stat-value">{fmtNum(t.rpc)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Other Svcs</span><span className="dl-stat-value">{fmt$(t.otherServices)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">OPC</span><span className="dl-stat-value">{fmtNum(t.opc)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Cuts</span><span className="dl-stat-value">{fmtInt(t.haircuts)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">CPH</span><span className="dl-stat-value">{fmtNum(t.cph)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">SS</span><span className="dl-stat-value">{fmtSS(t.signatureSCount, t.signatureS)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Goal</span><span className="dl-stat-value">{groupGoal > 0 ? fmt$(groupGoal) : '—'}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Progress</span><MilestoneThermometer actual={groupActual} goal={groupGoal} milestone={groupMilestone} /></div>
                    </div>
                  </div>
                  <div className="ledger-scroll dl-store-table">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th className="ledger-name-col">Store</th><th className="ledger-name-col">Manager</th>
                          <th>Sales</th><th>Avg Ticket</th><th>TSTH</th><th>Total Hours</th><th>Color Sales</th>
                          <th>CPC</th><th>Retail</th><th>RPC</th><th>Other Svcs</th><th>OPC</th><th>Cuts</th><th>CPH</th><th>SS</th>
                          <th>Goal</th><th>Milestone</th><th>Progress</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Each row shows the MANAGER's own individual numbers (looked
                            up by name within that store's employees), not the whole
                            store's rollup — this view exists specifically to see how
                            the manager personally is doing, distinct from Full Stats'
                            store-level rows. */}
                        {sortByMetric(g.stores, 'sales', 'desc').map(s => {
                          const managerName = managers?.[s.code];
                          const managerEmp = managerName
                            ? s.employees.find(e => normalizeName(e.name) === normalizeName(managerName))
                            : null;
                          if (!managerEmp) {
                            return (
                              <tr key={s.code}>
                                <td className="ledger-name-col">{s.name}</td>
                                <td className="ledger-name-col">{managerName ? <>{managerName}<FocusTag name={managerName} /></> : <span className="empty-note">not set</span>}</td>
                                <td colSpan={16} className="empty-note">
                                  {managerName ? `No individual data found for ${managerName} in this period` : '—'}
                                </td>
                              </tr>
                            );
                          }
                          return (
                            <tr key={s.code}>
                              <td className="ledger-name-col">{s.name}</td>
                              <td className="ledger-name-col">{managerName}<FocusTag name={managerName} /></td>
                              <td>{fmt$(managerEmp.sales)}</td>
                              <td>{fmt$(managerEmp.avgTicket)}</td>
                              <td className={`ledger-rate ${tsthClass(managerEmp.tsth)}`}>{fmtRate(managerEmp.tsth)}</td>
                              <td>{fmtNum(managerEmp.totalHours, 0)}</td>
                              <td>{fmt$(managerEmp.colorSales)}</td>
                              <td>{fmtNum(managerEmp.cpc)}</td>
                              <td>{fmt$(managerEmp.retail)}</td>
                              <td>{fmtNum(managerEmp.rpc)}</td>
                              <td>{fmt$(managerEmp.otherServices)}</td>
                              <td>{fmtNum(managerEmp.opc)}</td>
                              <td>{fmtInt(managerEmp.haircuts)}</td>
                              <td>{fmtNum(managerEmp.cph)}</td>
                              <td>{fmtSS(managerEmp.signatureSCount, managerEmp.signatureS)}</td>
                              <td>{milestoneGoals?.[s.code]?.goal != null ? fmt$(milestoneGoals[s.code].goal) : '—'}</td>
                              <td>{milestoneGoals?.[s.code]?.milestone != null ? fmt$(milestoneGoals[s.code].milestone) : '—'}</td>
                              <td><MilestoneThermometer actual={monthToDateSalesByCode[s.code]} goal={milestoneGoals?.[s.code]?.goal} milestone={milestoneGoals?.[s.code]?.milestone} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="ledger-avg-row">
                          <td className="ledger-name-col">{g.leaderName} total / weighted avg (whole stores)</td>
                          <td className="ledger-name-col"></td>
                          <td>{fmt$(t.sales)}</td>
                          <td>{fmt$(t.avgTicket)}</td>
                          <td className={`ledger-rate ${tsthClass(t.tsth)}`}>{fmtRate(t.tsth)}</td>
                          <td>{fmtNum(t.totalHours, 0)}</td>
                          <td>{fmt$(t.colorSales)}</td>
                          <td>{fmtNum(t.cpc)}</td>
                          <td>{fmt$(t.retail)}</td>
                          <td>{fmtNum(t.rpc)}</td>
                          <td>{fmt$(t.otherServices)}</td>
                          <td>{fmtNum(t.opc)}</td>
                          <td>{fmtInt(t.haircuts)}</td>
                          <td>{fmtNum(t.cph)}</td>
                          <td>{fmtSS(t.signatureSCount, t.signatureS)}</td>
                          <td>{groupGoal > 0 ? fmt$(groupGoal) : '—'}</td>
                          <td>{groupMilestone > 0 ? fmt$(groupMilestone) : '—'}</td>
                          <td><MilestoneThermometer actual={groupActual} goal={groupGoal} milestone={groupMilestone} /></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {!showManagers && grouped.map(([role, roleGroups]) => (
        <div key={role}>
          <p className="section-label" style={{ marginBottom: 4 }}>{role}</p>
          <div className="dl-list">
            {roleGroups.map(g => {
              const t = rollupRows(g.stores);
              const isOpen = !!expanded[g.leaderName];
              const groupGoal = g.stores.reduce((s, st) => s + (milestoneGoals?.[st.code]?.goal ?? 0), 0);
              const groupMilestone = g.stores.reduce((s, st) => s + (milestoneGoals?.[st.code]?.milestone ?? 0), 0);
              const groupActual = g.stores.reduce((s, st) => s + (monthToDateSalesByCode[st.code] ?? 0), 0);
              return (
                <div key={g.leaderName} className="dl-card">
                  <button className="dl-card-head" onClick={() => toggle(g.leaderName)}>
                    <div className="dl-card-name-wrap">
                      <span className={`dl-chevron ${isOpen ? 'dl-chevron--open' : ''}`}>▸</span>
                      <span className="dl-card-name">{g.leaderName}</span>
                      <span className="dl-card-count">{g.stores.length} store{g.stores.length !== 1 ? 's' : ''}</span>
                    </div>
                    <div className="dl-card-stats">
                      <div className="dl-stat"><span className="dl-stat-label">Sales</span><span className="dl-stat-value">{fmt$(t.sales)}</span></div>
                      {t.avgTicket != null && <div className="dl-stat"><span className="dl-stat-label">Avg Ticket</span><span className="dl-stat-value">{fmt$(t.avgTicket)}</span></div>}
                      <div className="dl-stat"><span className="dl-stat-label">TSTH</span><span className={`dl-stat-value ${tsthClass(t.tsth)}`}>{fmtRate(t.tsth)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Hours</span><span className="dl-stat-value">{fmtNum(t.totalHours, 0)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Color</span><span className="dl-stat-value">{fmt$(t.colorSales)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">CPC</span><span className="dl-stat-value">{fmtNum(t.cpc)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Retail</span><span className="dl-stat-value">{fmt$(t.retail)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">RPC</span><span className="dl-stat-value">{fmtNum(t.rpc)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Other Svcs</span><span className="dl-stat-value">{fmt$(t.otherServices)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">OPC</span><span className="dl-stat-value">{fmtNum(t.opc)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Cuts</span><span className="dl-stat-value">{fmtInt(t.haircuts)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">CPH</span><span className="dl-stat-value">{fmtNum(t.cph)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">SS</span><span className="dl-stat-value">{fmtSS(t.signatureSCount, t.signatureS)}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Goal</span><span className="dl-stat-value">{groupGoal > 0 ? fmt$(groupGoal) : '—'}</span></div>
                      <div className="dl-stat"><span className="dl-stat-label">Progress</span><MilestoneThermometer actual={groupActual} goal={groupGoal} milestone={groupMilestone} /></div>
                    </div>
                  </button>
                  {isOpen && (
                    <div className="ledger-scroll dl-store-table">
                      <table className="ledger-table">
                        <thead>
                          <tr>
                            <th className="ledger-name-col">Store</th>
                            <th>Sales</th><th>Avg Ticket</th><th>TSTH</th><th>Total Hours</th><th>Color Sales</th>
                            <th>CPC</th>
                            <th>Retail</th>
                            <th>RPC</th>
                            <th>Other Svcs</th>
                            <th>OPC</th>
                            <th>Cuts</th>
                            <th>CPH</th>
                            <th>SS</th>
                            <th>Goal</th>
                            <th>Milestone</th>
                            <th>Progress</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortByMetric(g.stores, 'sales', 'desc').map(s => {
                            const isStoreOpen = !!expandedStore[s.code];
                            const hasEmployeeData = s.employees.length > 0;
                            return (
                              <React.Fragment key={s.name}>
                                <tr className={hasEmployeeData ? 'store-row-clickable' : ''} onClick={hasEmployeeData ? () => toggleStoreRow(s.code) : undefined}>
                                  <td className="ledger-name-col">
                                    {hasEmployeeData && <span className={`mini-chevron ${isStoreOpen ? 'mini-chevron--open' : ''}`}>▸</span>} {s.name}
                                  </td>
                                  <td>{fmt$(s.sales)}</td>
                                  <td>{fmt$(s.avgTicket)}</td>
                                  <td className={`ledger-rate ${tsthClass(s.tsth)}`}>{fmtRate(s.tsth)}</td>
                                  <td>{fmtNum(s.totalHours, 0)}</td>
                                  <td>{fmt$(s.colorSales)}</td>
                                  <td>{fmtNum(s.cpc)}</td>
                                  <td>{fmt$(s.retail)}</td>
                                  <td>{fmtNum(s.rpc)}</td>
                                  <td>{fmt$(s.otherServices)}</td>
                                  <td>{fmtNum(s.opc)}</td>
                                  <td>{fmtInt(s.haircuts)}</td>
                                  <td>{fmtNum(s.cph)}</td>
                                  <td>{fmtSS(s.signatureSCount, s.signatureS)}</td>
                                  <td>{milestoneGoals?.[s.code]?.goal != null ? fmt$(milestoneGoals[s.code].goal) : '—'}</td>
                                  <td>{milestoneGoals?.[s.code]?.milestone != null ? fmt$(milestoneGoals[s.code].milestone) : '—'}</td>
                                  <td><MilestoneThermometer actual={monthToDateSalesByCode[s.code]} goal={milestoneGoals?.[s.code]?.goal} milestone={milestoneGoals?.[s.code]?.milestone} /></td>
                                </tr>
                                {isStoreOpen && hasEmployeeData && (
                                  <tr className="store-expand-row">
                                    <td colSpan={17}>
                                      <EmployeeTable
                                        rows={sortByMetric(withManagerFlag(s.employees, managers, s.code), 'sales', 'desc')}
                                        showStoreCol={false}
                                        footer={{ sales: s.sales, avgTicket: s.avgTicket, colorSales: s.colorSales, retail: s.retail, cpc: s.cpc, rpc: s.rpc, otherServices: s.otherServices, opc: s.opc, tsth: s.tsth, totalHours: s.totalHours, haircuts: s.haircuts, cph: s.cph, signatureS: s.signatureS, signatureSCount: s.signatureSCount }}
                                        footerLabel="Store total / weighted avg"
                                        focused={focused} onFocus={setFocused}
                                        {...focusProps(s)}
                                      />
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {focusModal}
    </div>
  );
}

// ─── Day length (start-date tags, Tilly) ───────────────────────────────────
const DAY_MS = 24 * 60 * 60 * 1000;

// ─── Goals tab ──────────────────────────────────────────────────────────────
// ─── Gift Cards tab (owner-only) ────────────────────────────────────────────
// Same look as the Retail/Signature Service tabs (StoreMetricTab), but fed
// from the separate gift card history (Setup > Historical Import > Gift Cards
// Files) instead of daily_history, and broken out by "Sold By" rather than
// the stylist sales columns EmployeeTable shows. Sales only — redemptions
// are never counted (see parseGiftCardFile).
function getGiftCardRangeTotals(giftCardHistory, startISO, endISO) {
  const byStore = {};
  Object.values(giftCardHistory || {}).forEach(r => {
    if (r.date < startISO || r.date > endISO) return;
    if (!byStore[r.code]) byStore[r.code] = { giftCards: 0, giftCardCount: 0, sellers: {} };
    const t = byStore[r.code];
    t.giftCards += r.giftCards || 0;
    t.giftCardCount += r.giftCardCount || 0;
    Object.entries(r.employees || {}).forEach(([name, v]) => {
      if (!t.sellers[name]) t.sellers[name] = { name, giftCards: 0, giftCardCount: 0 };
      t.sellers[name].giftCards += v.giftCards || 0;
      t.sellers[name].giftCardCount += v.giftCardCount || 0;
    });
  });
  return byStore;
}

function GiftCardsTab({ giftCardHistory, goals, isOwner = false, query, onQuery, dateRange, onDateRangeChange, onGoToUpload }) {
  const [sortBy, setSortBy] = useState('giftCards');
  const [viewMode, setViewMode] = useState('dl'); // 'dl' | 'flat'
  const [expanded, setExpanded] = useState({});
  const [expandedLeader, setExpandedLeader] = useState({});
  const usingDefaultRange = !(dateRange?.start && dateRange?.end);
  const effectiveRange = usingDefaultRange ? getCurrentMonthRange() : dateRange;
  const hasAnyData = Object.keys(giftCardHistory || {}).length > 0;
  // Monthly Gift Cards $ goal (Goals tab, owner only), the full month (goalForRange).
  // DLs see the goal and progress too (read-only; only the owner can set it
  // on the Goals tab).
  // A goal with its own dates (goalProgress.js) replaces the monthly one, and
  // its progress counts every sale since it started, whatever dates are picked.
  const goalPeriod = giftCardPeriodFor(effectiveRange.start, effectiveRange.end);
  const getGoal = code => (goalPeriod ? giftCardPeriodGoal(goals, code, goalPeriod) : goalForRange(goals, code, 'giftCardGoal', effectiveRange.start, effectiveRange.end).value);
  const goalThrough = goalPeriod ? periodThrough(goalPeriod) : null;

  // Every store with a sale in range, a sale counting toward the goal, or a
  // goal set, so a store with a goal and no sales yet still shows up (as behind
  // goal) and the totals include every sale whether or not the store has a goal.
  const rows = useMemo(() => {
    const totals = getGiftCardRangeTotals(giftCardHistory, effectiveRange.start, effectiveRange.end);
    const goalTotals = goalPeriod ? getGiftCardRangeTotals(giftCardHistory, goalPeriod.start, goalThrough) : totals;
    const codes = new Set([...Object.keys(totals), ...Object.keys(goalTotals), ...Object.keys(goals || {}).filter(c => getGoal(c) != null)]);
    return [...codes].map(code => {
      const t = totals[code] || { giftCards: 0, giftCardCount: 0, sellers: {} };
      const goal = getGoal(code);
      const goalSales = goalTotals[code]?.giftCards || 0;
      return {
        code, name: STORE_CODE_TO_NAME[code] || `Store ${code}`,
        giftCards: t.giftCards, giftCardCount: t.giftCardCount, goalSales,
        sellers: sortByMetric(Object.values(t.sellers), 'giftCards', 'desc'),
        goal, vsGoal: goal != null ? goalSales - goal : null,
      };
    });
  }, [giftCardHistory, goals, effectiveRange.start, effectiveRange.end, goalPeriod, goalThrough]);

  const filterByQuery = (list, includeLeader) => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return includeLeader
      ? list.map(g => ({ ...g, stores: g.leaderName.toLowerCase().includes(q) ? g.stores : g.stores.filter(s => s.name.toLowerCase().includes(q)) })).filter(g => g.stores.length > 0)
      : list.filter(r => r.name.toLowerCase().includes(q));
  };
  const groups = useMemo(() => filterByQuery(groupStoresByLeader(rows), true), [rows, query]);
  const sortedFlat = useMemo(() => sortByMetric(filterByQuery(rows, false), sortBy, 'desc'), [rows, query, sortBy]);
  const sumOf = (list, key) => list.reduce((s, r) => s + (r[key] || 0), 0);
  const goalSum = list => list.reduce((s, r) => s + (r.goal ?? 0), 0);
  const diffCell = diff => <td className={vsGoalClass(diff)}>{diff != null ? `${diff >= 0 ? '+' : ''}${fmt$(diff)}` : '—'}</td>;
  const totalStoresShown = viewMode === 'dl' ? groups.reduce((n, g) => n + g.stores.length, 0) : sortedFlat.length;
  const colCount = 5;

  const storeRow = s => {
    const isOpen = !!expanded[s.code];
    const hasSellers = s.sellers.length > 0;
    return (
      <React.Fragment key={s.code}>
        <tr className={hasSellers ? 'store-row-clickable' : ''} onClick={hasSellers ? () => setExpanded(prev => ({ ...prev, [s.code]: !prev[s.code] })) : undefined}>
          <td className="ledger-name-col">{hasSellers && <span className={`mini-chevron ${isOpen ? 'mini-chevron--open' : ''}`}>▸</span>} {s.name}</td>
          <td>{fmt$(s.giftCards)}</td>
          <td>{fmtInt(s.giftCardCount)}</td>
          <td>{s.goal != null ? fmt$(s.goal) : '—'}</td>
          {diffCell(s.vsGoal)}
        </tr>
        {isOpen && hasSellers && (
          <tr className="store-expand-row">
            <td colSpan={colCount}>
              <div className="ledger-scroll">
                <table className="ledger-table">
                  <thead><tr><th className="ledger-name-col">Sold By</th><th>Gift Card $</th><th># Sold</th></tr></thead>
                  <tbody>
                    {s.sellers.map(e => (
                      <tr key={e.name}><td className="ledger-name-col">{e.name}<FocusTag name={e.name} /></td><td>{fmt$(e.giftCards)}</td><td>{fmtInt(e.giftCardCount)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </td>
          </tr>
        )}
      </React.Fragment>
    );
  };
  const tableHead = <thead><tr><th className="ledger-name-col">Store</th><th>Gift Card $</th><th># Sold</th><th>Goal</th><th>vs Goal</th></tr></thead>;
  const totalsRow = (label, list) => {
    const goalTotal = goalSum(list);
    return (
      <tr className="ledger-avg-row">
        <td className="ledger-name-col">{label}</td>
        <td>{fmt$(sumOf(list, 'giftCards'))}</td>
        <td>{fmtInt(sumOf(list, 'giftCardCount'))}</td>
        <td>{goalTotal > 0 ? fmt$(goalTotal) : '—'}</td>
        {diffCell(goalTotal > 0 ? sumOf(list, 'goalSales') - goalTotal : null)}
      </tr>
    );
  };

  if (!hasAnyData) {
    return (
      <div className="empty-state">
        <p className="empty-title">No gift card sales yet</p>
        {isOwner ? (
          <>
            <p>Run the "Gift Cards" report with Sale Date included, then upload it under Setup → Historical Import → Gift Cards Files.</p>
            <button className="btn-primary" onClick={onGoToUpload}>Go to upload</button>
          </>
        ) : (
          <p>None of your stores have gift card sales uploaded yet.</p>
        )}
      </div>
    );
  }

  const collectiveBars = isOwner ? [
    {
      label: goalPeriod ? `Gift Cards (${goalPeriod.label})` : 'Gift Cards', fmt: fmt$,
      ...(goalPeriod ? { pace: periodPace(goalPeriod, goalThrough) } : {}),
      ...collectiveGoal(rows.map(r => r.code), code => rows.find(r => r.code === code)?.goal, code => rows.find(r => r.code === code)?.goalSales),
    },
  ] : [];

  return (
    <div className="tab-content">
      <CollectiveGoalBars bars={collectiveBars} start={effectiveRange.start} end={effectiveRange.end} />
      <DateRangeBar start={dateRange.start} end={dateRange.end} onChange={onDateRangeChange} />
      {goalPeriod && <p className="section-hint">The Gift Card goal runs {goalPeriod.label}. Goal, vs Goal and Progress count every sale since {fmtDateLong(goalPeriod.start)}, even when the dates above are narrower. Gift Card $ and # Sold follow the dates above.</p>}
      {usingDefaultRange && <p className="section-hint">Showing month-to-date ({fmtDateLong(effectiveRange.start)}–{fmtDateLong(effectiveRange.end)}). Gift card sales only, not redemptions. {isOwner ? 'Only you and the DLs (their own stores) can see this tab.' : 'Your stores only.'}</p>}
      <SearchBox value={query} onChange={onQuery} placeholder={viewMode === 'dl' ? 'Search stores or DL…' : 'Search stores…'} />

      <div className="view-toggle">
        <button className={`view-toggle-btn ${viewMode === 'dl' ? 'active' : ''}`} onClick={() => setViewMode('dl')}>Grouped by DL</button>
        <button className={`view-toggle-btn ${viewMode === 'flat' ? 'active' : ''}`} onClick={() => setViewMode('flat')}>All Stores</button>
      </div>

      <div className="ledger-head-row">
        <p className="section-label">Gift Cards — {totalStoresShown} stores{viewMode === 'dl' ? ', grouped by DL' : ''}</p>
        <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="giftCards">Sort: Gift Card $</option>
          <option value="giftCardCount">Sort: # Sold</option>
          <option value="vsGoal">Sort: vs Goal</option>
          <option value="name">Sort: Name (A–Z)</option>
        </select>
      </div>

      {viewMode === 'dl' && (
        <div className="dl-list">
          {groups.map(g => {
            const isLeaderOpen = !!expandedLeader[g.leaderName];
            const amount = sumOf(g.stores, 'giftCards');
            const goalTotal = goalSum(g.stores);
            return (
              <div key={g.leaderName} className="dl-card">
                <button className="dl-card-head" onClick={() => setExpandedLeader(prev => ({ ...prev, [g.leaderName]: !prev[g.leaderName] }))}>
                  <div className="dl-card-name-wrap">
                    <span className={`dl-chevron ${isLeaderOpen ? 'dl-chevron--open' : ''}`}>▸</span>
                    <span className="dl-card-name">{g.leaderName}</span>
                    <span className="dl-card-count">{g.role} · {g.stores.length} store{g.stores.length !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="dl-card-stats">
                    <div className="dl-stat"><span className="dl-stat-label">Gift Card $</span><span className="dl-stat-value">{fmt$(amount)}</span></div>
                    <div className="dl-stat"><span className="dl-stat-label"># Sold</span><span className="dl-stat-value">{fmtInt(sumOf(g.stores, 'giftCardCount'))}</span></div>
                    <div className="dl-stat"><span className="dl-stat-label">Goal</span><span className="dl-stat-value">{goalTotal > 0 ? fmt$(goalTotal) : '—'}</span></div>
                    <div className="dl-stat"><span className="dl-stat-label">Progress</span><MilestoneThermometer actual={sumOf(g.stores, 'goalSales')} milestone={goalTotal} /></div>
                  </div>
                </button>
                {isLeaderOpen && (
                  <div className="ledger-scroll dl-store-table">
                    <table className="ledger-table">
                      {tableHead}
                      <tbody>{sortByMetric(g.stores, sortBy, 'desc').map(storeRow)}</tbody>
                      <tfoot>{totalsRow(`${g.leaderName} total`, g.stores)}</tfoot>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'flat' && (
        <div className="ledger-scroll">
          <table className="ledger-table">
            {tableHead}
            <tbody>{sortedFlat.map(storeRow)}</tbody>
            <tfoot>{totalsRow('Company total', sortedFlat)}</tfoot>
          </table>
        </div>
      )}
      {totalStoresShown === 0 && <p className="empty-note" style={{ textAlign: 'center' }}>{query.trim() ? `No stores match "${query}".` : 'No gift card sales in this date range.'}</p>}
    </div>
  );
}


// ─── Monthly goals (top of the Goals tab) ───────────────────────────────────
// Retail $ and Color $ goals set for one month at a time, next to each
// store's same-month-last-year and previous-month Cuts, CPD, Sales, daily
// and weekly sales average. Saved into store_goals as flat per-month
// fields (`retailGoal:2026-11`), because the scoped patch merge is one
// level deep per store; so DL scoping works exactly like the other goals.
// These are the only goals on the site (2026-11-02): the old standing
// goals (`goals[code].salesGoal` etc., no month) are no longer read
// anywhere, though the old values are still in store_goals.
// ownerOnly: leadership sets it (also enforced in api/scoped-data.js); DLs see it read-only.
// giftCards: shown only to the owner and DLs (the server strips it for
//   managers, see OWNER_ONLY_GOAL_FIELDS).
// pct: typed as a whole percent ("15" = 15%), and a rate, so goalForRange
//   averages it over the days shown instead of scaling it.
const MONTHLY_GOAL_FIELDS = [
  { key: 'salesGoal', label: 'Sales $', money: true, ownerOnly: true },
  { key: 'retailGoal', label: 'Retail $', money: true },
  { key: 'colorGoal', label: 'Color $', money: true },
  { key: 'bottleGoal', label: 'Bottles' },
  { key: 'signatureSGoal', label: 'Signature Service' },
  { key: 'retailAttachGoal', label: 'Retail Attach %', pct: true },
  { key: 'bottleToColorGoal', label: 'Bottle-to-Color %', pct: true },
  { key: 'bottleToSSGoal', label: 'Bottle-to-SS %', pct: true },
  { key: 'giftCardGoal', label: 'Gift Cards $', money: true, ownerOnly: true, giftCards: true },
];
// Gift Cards $ shows for the owner (editable) and DLs (read-only), not managers.
const monthlyGoalFieldsFor = (isOwner, canSeeGiftCards = isOwner) => MONTHLY_GOAL_FIELDS.filter(f => !f.giftCards || canSeeGiftCards);
const fmtGoalValue = (f, v) => (v === '' || v == null ? '—' : f.money ? fmt$(v) : f.pct ? `${fmtNum(v, 0)}%` : fmtInt(v));
const monthlyGoalKey = (field, month) => `${field}:${month}`;
const isoDayDiff = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
// A store's goal for the dates being viewed. When every month the range
// touches has a Monthly Goal for `field`, it's the FULL monthly goal of
// each month touched, never scaled down to the days shown (the user's rule,
// 2026-11-03: a week of November shows November's whole goal; a range
// across Oct–Nov shows both months' goals added). With { rate: true } (a %
// goal) it's the day-weighted average of those months' goals. If any month
// in the range has no Monthly Goal, there's no goal (null), never the old
// standing goal. Returns { value, monthly }.
function goalForRange(goals, code, field, start, end, { rate = false } = {}) {
  const g = goals?.[code];
  if (!g || !start || !end || start > end) return { value: null, monthly: false };
  let total = 0;
  let days = 0;
  for (let mk = start.slice(0, 7); mk <= end.slice(0, 7); mk = shiftMonthKey(mk, 1)) {
    const v = g[monthlyGoalKey(field, mk)];
    if (v == null || v === '') return { value: null, monthly: false };
    const [y, m] = mk.split('-').map(Number);
    const dim = new Date(y, m, 0).getDate();
    const monthEnd = `${mk}-${String(dim).padStart(2, '0')}`;
    const s = start > `${mk}-01` ? start : `${mk}-01`;
    const e = end < monthEnd ? end : monthEnd;
    const n = isoDayDiff(s, e) + 1;
    total += rate ? Number(v) * n : Number(v);
    days += n;
  }
  return { value: rate ? total / days : total, monthly: true };
}
// One-line note for a tab: which goals it's comparing against.
function goalSourceNote(start, end, usesMonthly) {
  if (!start || !end) return null;
  const days = isoDayDiff(start, end) + 1;
  const months = [];
  for (let mk = start.slice(0, 7); mk <= end.slice(0, 7); mk = shiftMonthKey(mk, 1)) months.push(fmtMonthLong(mk));
  if (!usesMonthly) return `No Monthly Goals are set for ${months.join(' / ')} yet (Goals tab), so goal columns show —.`;
  const partial = start.slice(8) !== '01' || end !== `${end.slice(0, 7)}-${String(new Date(Number(end.slice(0, 4)), Number(end.slice(5, 7)), 0).getDate()).padStart(2, '0')}`;
  return `Goals are the full ${months.join(' + ')} Monthly Goal${months.length === 1 ? '' : 's'} (Goals tab), not scaled to the ${days} day${days === 1 ? '' : 's'} shown${partial ? ', so vs Goal is progress toward the whole month' : ''}. A store with no goal for every month shown has no goal here.`;
}
const MONTHLY_REF_METRICS = [
  { key: 'cuts', label: 'Cuts', fmt: fmtInt },
  { key: 'cpd', label: 'CPD', fmt: n => fmtNum(n, 1) },
  { key: 'sales', label: 'Sales', fmt: fmt$ },
  { key: 'daily', label: 'Daily Avg', fmt: fmt$ },
  { key: 'weekly', label: 'Weekly Avg', fmt: fmt$ },
];
// Cuts/CPD/Sales/Daily/Weekly for one month, through today. The math lives
// in metrics.js so the DL goals email (api/_finalize-goals.js) matches.
const monthlyReference = (history, weeklyHistory, mk) => sharedMonthlyReference(history, weeklyHistory, mk, getCurrentMonthRange().end);
const SALES_GOAL_BUMPS = [1000, 2000, 3000];
// Button-set Sales goals land on the nearest $500 (e.g. $40,501 → $40,500,
// $40,750 → $41,000). A goal leadership types by hand is kept as typed.
const roundToNearest500 = n => Math.round(n / 500) * 500;
// Money inputs that show "$40,500" as you type but keep a plain number
// string ("40500") underneath, so what gets saved is unchanged.
const moneyDigits = v => {
  let t = String(v ?? '').replace(/[^0-9.]/g, '');
  const dot = t.indexOf('.');
  if (dot >= 0) t = t.slice(0, dot + 1) + t.slice(dot + 1).replace(/\./g, '').slice(0, 2);
  return t;
};
const moneyDisplay = v => {
  const t = moneyDigits(v);
  if (t === '') return '';
  const [whole, cents] = t.split('.');
  return `$${whole ? Number(whole).toLocaleString('en-US') : '0'}${cents !== undefined ? `.${cents}` : ''}`;
};

function MonthlyGoalsSection({ stores, allStores, goals, onSaveGoal, onApplySalesGoals, milestoneGoals, onSaveMilestoneGoal, onFinalize, history, weeklyHistory, isOwner, canSeeGiftCards = isOwner, readOnly = false }) {
  const thisMonth = getCurrentMonthRange().start.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [finalizing, setFinalizing] = useState(false);
  const [drafts, setDrafts] = useState({});
  // Milestone is the standing stretch goal from milestone_goals (the same
  // value as Setup > Milestone Goals and the DL/Homepage thermometers). It
  // doesn't change with the month; only leadership can edit it.
  const [milestoneDrafts, setMilestoneDrafts] = useState({});
  const milestoneVal = code => (milestoneDrafts[code] !== undefined ? milestoneDrafts[code] : (milestoneGoals?.[code]?.milestone ?? ''));
  const saveMilestone = code => {
    const raw = milestoneDrafts[code];
    if (raw === undefined) return;
    const num = raw === '' ? null : Number(raw);
    onSaveMilestoneGoal(code, 'milestone', isNaN(num) ? null : num);
  };
  const milestoneCell = code => (
    <td className="mg-milestone-col">
      {isOwner ? (
        <input type="text" inputMode="decimal" className="goal-input" placeholder="$0" value={moneyDisplay(milestoneVal(code))}
          onChange={e => { const v = moneyDigits(e.target.value); setMilestoneDrafts(prev => ({ ...prev, [code]: v })); }}
          onBlur={() => saveMilestone(code)} />
      ) : (
        <span className="mg-readonly">{milestoneVal(code) === '' ? '—' : fmt$(milestoneVal(code))}</span>
      )}
    </td>
  );
  const lyMonth = shiftMonthKey(month, -12);
  const prevMonth = shiftMonthKey(month, -1);
  const lyRef = useMemo(() => monthlyReference(history, weeklyHistory, lyMonth), [history, weeklyHistory, lyMonth]);
  const prevRef = useMemo(() => monthlyReference(history, weeklyHistory, prevMonth), [history, weeklyHistory, prevMonth]);
  const prevIsPartial = prevMonth === thisMonth;
  const groups = groupStoresByLeader(stores);
  const fields = monthlyGoalFieldsFor(isOwner, canSeeGiftCards);

  const getVal = (code, field) => {
    const k = monthlyGoalKey(field, month);
    if (drafts[code]?.[k] !== undefined) return drafts[code][k];
    return goals?.[code]?.[k] ?? '';
  };
  const handleBlur = (code, field) => {
    const k = monthlyGoalKey(field, month);
    const raw = drafts[code]?.[k];
    if (raw === undefined) return;
    const num = raw === '' ? null : Number(raw);
    onSaveGoal(code, k, isNaN(num) ? null : num);
  };
  const refCells = (ref, code) => MONTHLY_REF_METRICS.map((m, i) => {
    const v = ref[code]?.[m.key];
    return <td key={m.key} className={`mg-ref${i === 0 ? ' mg-first' : ''}`}>{v == null ? '—' : m.fmt(v)}</td>;
  });

  // Leadership's +$ buttons: every store's Sales goal for the picked month
  // = last month's sales + the amount. Recomputed from last month each
  // click, so clicking again replaces rather than stacks. Stores with no
  // sales last month are skipped.
  const applyBump = amount => {
    const patch = {};
    let skipped = 0;
    allStores.forEach(s => {
      const base = prevRef[s.code]?.sales;
      if (!base) { skipped++; return; }
      patch[s.code] = { [monthlyGoalKey('salesGoal', month)]: roundToNearest500(base + amount) };
    });
    const count = Object.keys(patch).length;
    if (!count) return;
    const msg = `Set the ${fmtMonthLong(month)} Sales goal for ${count} store${count === 1 ? '' : 's'} to ${fmtMonthLong(prevMonth)} sales + ${fmt$(amount)}?`
      + `${skipped ? `\n\n${skipped} store${skipped === 1 ? ' has' : 's have'} no ${fmtMonthLong(prevMonth)} sales and will be left as is.` : ''}`
      + '\n\nThis replaces any Sales goal already set for this month. You can still edit any store by hand afterward.';
    if (!window.confirm(msg)) return;
    setDrafts(prev => {
      const next = { ...prev };
      Object.keys(patch).forEach(code => { if (next[code]) { next[code] = { ...next[code] }; delete next[code][monthlyGoalKey('salesGoal', month)]; } });
      return next;
    });
    onApplySalesGoals(patch, `${fmtMonthLong(month)} Sales goals set to ${fmtMonthLong(prevMonth)} + ${fmt$(amount)} for ${count} store${count === 1 ? '' : 's'}.`);
  };

  // A DL's total for one goal: money and counts add up across their stores;
  // a % goal is the average of the stores that have one. null = none set.
  const groupTotal = (storeList, field) => {
    const vals = storeList.map(s => (field === 'milestone' ? milestoneVal(s.code) : getVal(s.code, field))).filter(v => v !== '' && v != null && !isNaN(Number(v))).map(Number);
    if (!vals.length) return null;
    const sum = vals.reduce((a, v) => a + v, 0);
    return MONTHLY_GOAL_FIELDS.find(f => f.key === field)?.pct ? sum / vals.length : sum;
  };
  const fmtTotal = (f, v) => (v == null ? '—' : f.pct ? `${fmtNum(v, 1)}% avg` : fmtGoalValue(f, v));

  // Whole tab out to Excel: one sheet with each DL's total per goal (plus
  // the company), one with every store as shown, a DL total under each group.
  // Always every store, whatever the search box says.
  const exportGoals = () => {
    const allGroups = groupStoresByLeader(allStores);
    const goalHead = fields.map(f => (f.pct ? `${f.label} (avg)` : f.label));
    const nums = list => [...fields.map(f => groupTotal(list, f.key)), groupTotal(list, 'milestone')].map(v => (v == null ? '' : Math.round(v * 100) / 100));
    const byDl = [
      [`${fmtMonthLong(month)} Goals by DL`],
      [],
      ['DL', 'Role', 'Stores', ...goalHead, 'Milestone'],
      ...allGroups.map(g => [g.leaderName, g.role === 'Area Supervisors' ? 'Area Supervisor' : g.role === 'District Leaders' ? 'District Leader' : g.role, g.stores.length, ...nums(g.stores)]),
      ['Company total', '', allStores.length, ...nums(allStores)],
      [],
      ['Money and count goals are added up across the DL\'s stores. % goals are the average of the stores that have one. Blank = no store has that goal set.'],
    ];
    const refHead = month => MONTHLY_REF_METRICS.map(m => `${fmtMonthLong(month)} ${m.label}`);
    const refNums = (ref, code) => MONTHLY_REF_METRICS.map(m => { const v = ref[code]?.[m.key]; return v == null ? '' : Math.round(v * 100) / 100; });
    const storeGoalNums = code => [...fields.map(f => getVal(code, f.key)), milestoneVal(code)].map(v => (v === '' || v == null ? '' : Number(v)));
    const blankRef = MONTHLY_REF_METRICS.map(() => '');
    const byStore = [
      ['DL', 'Store', ...refHead(lyMonth), ...refHead(prevMonth).map(h => (prevIsPartial ? `${h} (so far)` : h)), ...goalHead.map(h => `${fmtMonthLong(month)} ${h}`), 'Milestone'],
      ...allGroups.flatMap(g => [
        ...g.stores.map(s => [g.leaderName, s.name, ...refNums(lyRef, s.code), ...refNums(prevRef, s.code), ...storeGoalNums(s.code)]),
        [`${g.leaderName} total`, `${g.stores.length} stores`, ...blankRef, ...blankRef, ...nums(g.stores)],
        [],
      ]),
      ['Company total', `${allStores.length} stores`, ...blankRef, ...blankRef, ...nums(allStores)],
    ];
    downloadWorkbook(`goals-${month}.xlsx`, [
      { name: 'By DL', rows: byDl, widths: [24, 16, 8, ...fields.map(() => 14), 12] },
      { name: 'By Store', rows: byStore, widths: [22, 22, ...MONTHLY_REF_METRICS.map(() => 12), ...MONTHLY_REF_METRICS.map(() => 12), ...fields.map(() => 14), 12] },
    ]);
  };

  const goalCell = (code, f, i) => {
    const cls = `mg-goal-col ${i === 0 ? 'mg-first' : ''}`;
    const value = getVal(code, f.key);
    // Managers see goals but can't change them; DLs set them (user, 2026-11-16).
    const editable = !readOnly && (!f.ownerOnly || isOwner);
    const breakdown = f.key === 'salesGoal' ? salesGoalBreakdown(value, month) : null;
    return (
      <td key={f.key} className={cls}>
        {editable ? (
          // Money goals show "$40,500" as you type (same as Milestone); the
          // draft and saved value stay a plain number, so storage is unchanged.
          <input
            type={f.money ? 'text' : 'number'} inputMode={f.money ? 'decimal' : undefined}
            className="goal-input" placeholder={f.money ? '$0' : f.pct ? '0%' : '0'}
            value={f.money ? moneyDisplay(value) : value}
            onChange={e => { const k = monthlyGoalKey(f.key, month); const v = f.money ? moneyDigits(e.target.value) : e.target.value; setDrafts(prev => ({ ...prev, [code]: { ...prev[code], [k]: v } })); }}
            onBlur={() => handleBlur(code, f.key)}
          />
        ) : (
          <span className="mg-readonly">{fmtGoalValue(f, value)}</span>
        )}
        {breakdown && <span className="mg-breakdown">{fmt$(breakdown.daily)}/day · {fmt$(breakdown.weekly)}/wk</span>}
      </td>
    );
  };

  return (
    <div className="monthly-goals">
      <div className="monthly-goals-head">
        <p className="lease-card-title">Monthly Goals</p>
        <select className="text-input focus-month-select" value={month} onChange={e => { setMonth(e.target.value); setDrafts({}); }}>
          {[shiftMonthKey(thisMonth, -1), thisMonth, shiftMonthKey(thisMonth, 1)].map(m => (
            <option key={m} value={m}>{fmtMonthLong(m)}{m === thisMonth ? ' (this month)' : ''}</option>
          ))}
        </select>
        <button type="button" className="mg-bump-btn mg-export-btn" onClick={exportGoals}>⬇ Export to Excel</button>
      </div>
      {isOwner && (
        <div className="mg-bump-row">
          <span className="mg-bump-label">Set every store's {fmtMonthLong(month)} Sales goal to {fmtMonthLong(prevMonth)} sales</span>
          {SALES_GOAL_BUMPS.map(a => (
            <button key={a} type="button" className="mg-bump-btn" disabled={prevIsPartial} onClick={() => applyBump(a)}>+{fmt$(a)}</button>
          ))}
          {prevIsPartial && <span className="mg-bump-note">{fmtMonthLong(prevMonth)} isn't finished yet, so these work once it is. You can still type goals by hand.</span>}
        </div>
      )}
      {isOwner && (
        <div className="mg-bump-row mg-finalize-row">
          <button type="button" className="mg-finalize-btn" disabled={finalizing}
            onClick={async () => {
              if (!window.confirm(`Finalize ${fmtMonthLong(month)} Sales goals and email each DL?\n\nEach DL gets their stores' Sales goals (per day and per week), ${fmtMonthLong(lyMonth)} and ${fmtMonthLong(prevMonth)} for comparison, and a reminder of which other goals they still need to set. Leadership (every ALL address in the Apps Script) gets one roll-up of all DLs.`)) return;
              setFinalizing(true);
              await onFinalize(month, false);
              setFinalizing(false);
            }}>
            {finalizing ? 'Sending…' : `✉ Finalize & email DLs`}
          </button>
          <button type="button" className="link-btn" disabled={finalizing}
            onClick={async () => { setFinalizing(true); await onFinalize(month, true); setFinalizing(false); }}>
            Send me a test first
          </button>
        </div>
      )}
      {canSeeGiftCards && <p className="section-hint">{GIFT_CARD_GOAL_PERIODS.map(p => `The ${fmtMonthLong(p.goalMonth)} Gift Cards $ goal covers ${p.label}, so leave the later month blank.`).join(' ')}</p>}
      <p className="section-hint">
        Goals for {fmtMonthLong(month)}, next to the same month last year ({fmtMonthLong(lyMonth)}) and last month ({fmtMonthLong(prevMonth)}{prevIsPartial ? ', so far' : ''}). {isOwner ? 'Sales goals are set by leadership: the buttons above round to the nearest $500, or type any store by hand.' : 'Sales goals are set by leadership.'} Milestone stays the same every month until leadership changes it (same as Setup › Milestone Goals). Each Sales goal shows what it works out to per day and per week. Both use the {openDaysInRange(`${month}-01`, `${month}-${String(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()).padStart(2, '0')}`)} days stores are open in {fmtMonthLong(month)}{closedDaysInMonth(month).length ? ` (closed ${closedDaysInMonth(month).map(h => h.name).join(' and ')})` : ''}. Daily Avg is sales ÷ days the store was open. The weekly goal is the daily goal × 7, and Weekly Avg is sales ÷ open weeks (open days ÷ 7) the same way. The % goals are whole percents (type 15 for 15%). Goals save when you click out of the box.
      </p>
      {/* Scrolls inside its own box (both ways) so the two header rows can
          stay pinned at the top while you scroll down through the stores. */}
      <div className="ledger-scroll mg-scroll">
        <table className="ledger-table monthly-goals-table">
          <thead>
            <tr>
              <th rowSpan={2} className="ledger-name-col">Store</th>
              <th colSpan={MONTHLY_REF_METRICS.length} className="mg-group">{fmtMonthLong(lyMonth)}</th>
              <th colSpan={MONTHLY_REF_METRICS.length} className="mg-group">{fmtMonthLong(prevMonth)}{prevIsPartial ? ' (so far)' : ''}</th>
              <th colSpan={fields.length} className="mg-group mg-goal-group">{fmtMonthLong(month)} Goals</th>
              <th rowSpan={2} className="mg-group mg-milestone-group">Milestone<span className="mg-milestone-sub">every month</span></th>
            </tr>
            <tr>
              {MONTHLY_REF_METRICS.map((m, i) => <th key={`ly-${m.key}`} className={`mg-ref${i === 0 ? ' mg-first' : ''}`}>{m.label}</th>)}
              {MONTHLY_REF_METRICS.map((m, i) => <th key={`pm-${m.key}`} className={`mg-ref${i === 0 ? ' mg-first' : ''}`}>{m.label}</th>)}
              {fields.map((f, i) => <th key={f.key} className={`mg-goal-col ${i === 0 ? 'mg-first' : ''}`}>{f.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {groups.map(g => (
              <React.Fragment key={g.leaderName}>
                <tr className="mg-dl-row">
                  <td className="ledger-name-col">{g.leaderName}<span className="mg-dl-count">{g.stores.length} store{g.stores.length === 1 ? '' : 's'}</span></td>
                  <td colSpan={MONTHLY_REF_METRICS.length * 2} className="mg-dl-label">{g.leaderName.split(' ')[0]}'s total →</td>
                  {fields.map((f, i) => <td key={f.key} className={`mg-dl-total ${i === 0 ? 'mg-first' : ''}`}>{fmtTotal(f, groupTotal(g.stores, f.key))}</td>)}
                  <td className="mg-dl-total">{fmtTotal({ money: true }, groupTotal(g.stores, 'milestone'))}</td>
                </tr>
                {g.stores.map(s => (
                  <tr key={s.code}>
                    <td className="ledger-name-col">{s.name}</td>
                    {refCells(lyRef, s.code)}
                    {refCells(prevRef, s.code)}
                    {fields.map((f, i) => goalCell(s.code, f, i))}
                    {milestoneCell(s.code)}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GoalsTab({ report, goals, onSaveGoal, onApplySalesGoals, milestoneGoals, onSaveMilestoneGoal, onFinalize, fallbackEmployeesByStore, isOwner, canSeeGiftCards = isOwner, history, weeklyHistory, readOnly = false }) {
  const [query, setQuery] = useState('');

  // A live weekly Stylist Report isn't always on file (see the rest of the
  // app's month-to-date fallback) — goals are forward-looking and shouldn't
  // be blocked just because there's no live upload right now, so fall back
  // to whatever stores show up in the Sales-Accrual/Attendance history.
  const allStores = pickerStores(report, fallbackEmployeesByStore);

  if (!allStores.length) {
    return <div className="empty-state"><p className="empty-title">No stores yet</p><p>Upload a stylist report or run a Sales-Accrual historical import first, so there's a store list to set goals for.</p></div>;
  }

  const stores = allStores
    .filter(s => !query.trim() || s.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Monthly Goals are the only goals on the site; the old standing-goal
  // table and its file imports were removed 2026-11-02.
  return (
    <div className="tab-content">
      <SearchBox value={query} onChange={setQuery} placeholder="Search stores…" />
      {readOnly && <p className="section-hint">Your District Leader sets these goals. You can see them here but not change them.</p>}
      <MonthlyGoalsSection stores={stores} allStores={allStores} goals={goals} onSaveGoal={onSaveGoal} onApplySalesGoals={onApplySalesGoals} milestoneGoals={milestoneGoals} onSaveMilestoneGoal={onSaveMilestoneGoal} onFinalize={onFinalize} history={history} weeklyHistory={weeklyHistory} isOwner={isOwner} canSeeGiftCards={canSeeGiftCards} readOnly={readOnly} />
      {!stores.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}
    </div>
  );
}

// ─── Shear Check (salon visit checklist) ───────────────────────────────────
// The printed Salon Checklist as a tab: pick a store, mark each item Yes /
// No / N/A with notes, save, and email it to that store's DL. Visits live in
// `salon_checks` ({ [code]: { [visitId]: visit } }) through saveScoped; the
// server re-checks and re-scores every save (api/_salon-check.js). Items and
// score math: src/salonCheck.js. Owner + District Leaders fill it out;
// managers see their own store's results.
const SC_DRAFT_KEY = 'shearCheckDraft';
const scLocalToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const scNewId = () => `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const scPct = s => (s == null ? '—' : `${Math.round(s * 100)}%`);
// Color only: 90%+ green, 75–89% gold, under 75% red.
const scClass = s => (s == null ? '' : s >= 0.9 ? 'sc-good' : s >= 0.75 ? 'sc-ok' : 'sc-bad');
const scAvg = visits => { const v = visits.filter(x => x.score != null); return v.length ? v.reduce((a, x) => a + x.score, 0) / v.length : null; };
const SC_RANGES = [
  { key: 'month', label: 'This Month' },
  { key: '90', label: 'Last 90 Days' },
  { key: 'year', label: 'This Year' },
  { key: 'all', label: 'All Time' },
];
function scRangeStart(key) {
  const today = scLocalToday();
  if (key === 'month') return `${today.slice(0, 7)}-01`;
  if (key === 'year') return `${today.slice(0, 4)}-01-01`;
  if (key === '90') { const d = new Date(); d.setDate(d.getDate() - 89); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  return '';
}
// savedId/savedKey/sent: set once the form has been saved by a Send button
// (2026-12-03), so the other Send buttons reuse the same visit.
const scEmptyForm = () => ({ code: '', date: scLocalToday(), manager: '', team: '', answers: {}, notes: {}, photos: {}, followUp: '', shoutouts: '', savedId: null, savedKey: null, sent: {} });
const scFormKey = f => JSON.stringify([f.code, f.date, f.manager, f.team, f.answers, f.notes, f.photos, f.followUp, f.shoutouts]);
// The three Shear Check send buttons (api/_salon-check.js handleSalonCheckEmail).
const SC_SEND = [
  { to: 'exec', label: () => 'Executive Team', sub: 'Leadership' },
  { to: 'dl', label: (leader) => leader ? leader.leaderName : 'DL', sub: 'District Leader' },
  { to: 'manager', label: (leader, manager) => manager || 'Manager', sub: 'Store Manager' },
];
// The in-progress checklist is kept in this browser so a refresh or a
// dropped phone signal mid-visit doesn't lose it. Cleared once saved.
const scLoadDraft = () => { try { const d = JSON.parse(window.localStorage.getItem(SC_DRAFT_KEY) || 'null'); return d && typeof d === 'object' ? { ...scEmptyForm(), ...d } : null; } catch { return null; } };
const scSaveDraft = f => { try { window.localStorage.setItem(SC_DRAFT_KEY, JSON.stringify(f)); } catch { /* storage off: the draft just isn't kept */ } };
const scClearDraft = () => { try { window.localStorage.removeItem(SC_DRAFT_KEY); } catch { /* ignore */ } };

// startCode: a store picked from the Overview snapshot's "Shear Check" button.
// canFill: false for managers (user, 2026-12-31): their own store's full
// results (answers, notes, photos), with nothing to fill out, send or delete.
// embedded: shown inside the Worksheets tab rather than as its own tab.
// The tab (2026-12-17, user): a big "Start a new Shear Check" button at the
// top opens the form; the rest of the tab is the summary (ShearCheckSummaryView:
// "No" answers in buckets + shout-outs), with the Scoreboard and Past Visits
// one tap away. Embedded in Worksheets it still opens straight on the form.
function ShearCheckTab({ stores, salonChecks, questions, managers, onSave, onEmail, onDelete, onChangeQuestion, canEditQuestions, canPhotos, token, notify, isOwner, userName, startCode = null, embedded = false, canFill = true }) {
  const [view, setView] = useState(!canFill ? 'visits' : embedded || startCode || scLoadDraft()?.code ? 'new' : 'summary'); // 'summary' | 'new' | 'scores' | 'visits'
  const visits = useMemo(() => salonCheckList(salonChecks), [salonChecks]);
  const sections = useMemo(() => activeChecklist(questions), [questions]);
  const draft = view !== 'new' ? scLoadDraft() : null;
  if (!canFill) {
    const avg = scAvg(visits);
    return (
      <div className={embedded ? 'sc-embedded' : 'tab-content'}>
        <div className="sc-head">
          <div>
            <p className="lease-card-title sc-title">✂️ Shear Check Results</p>
            <p className="section-hint sc-sub">Your store's Shear Checks, filled out by your District Leader. Tap a visit to see every answer, note and photo. Score = Yes ÷ (Yes + No).</p>
          </div>
          {visits.length > 0 && (
            <div className="view-toggle">
              <button type="button" className={`view-toggle-btn ${view === 'visits' ? 'active' : ''}`} onClick={() => setView('visits')}>Visits ({visits.length})</button>
              <button type="button" className={`view-toggle-btn ${view === 'summary' ? 'active' : ''}`} onClick={() => setView('summary')}>Summary</button>
            </div>
          )}
        </div>
        {!visits.length && <div className="empty-state"><p className="empty-title">No visits yet</p><p>Your store's results show here after its first Shear Check.</p></div>}
        {visits.length > 0 && view === 'visits' && (
          <>
            <div className="sc-company">
              <span className="sc-footer-label">Average</span>
              <span className={`sc-footer-pct ${scClass(avg)}`}>{scPct(avg)}</span>
              <span className="sc-footer-counts">{visits.length} visit{visits.length === 1 ? '' : 's'}</span>
            </div>
            <ShearCheckVisits readOnly stores={stores} visits={visits} canPhotos={canPhotos} token={token} />
          </>
        )}
        {visits.length > 0 && view === 'summary' && <ShearCheckSummaryView readOnly visits={visits} stores={stores} dlFor={scDlName} />}
      </div>
    );
  }
  return (
    <div className={embedded ? 'sc-embedded' : 'tab-content'}>
      <div className="sc-head">
        <div>
          <p className="lease-card-title sc-title">✂️ Shear Check</p>
          <p className="section-hint sc-sub">Salon visit checklist. Score = Yes ÷ (Yes + No); N/A doesn't count.</p>
        </div>
        {embedded && (
          <div className="view-toggle">
            <button type="button" className={`view-toggle-btn ${view === 'new' ? 'active' : ''}`} onClick={() => setView('new')}>New Visit</button>
            <button type="button" className={`view-toggle-btn ${view === 'scores' ? 'active' : ''}`} onClick={() => setView('scores')}>Scoreboard</button>
            <button type="button" className={`view-toggle-btn ${view === 'visits' ? 'active' : ''}`} onClick={() => setView('visits')}>Past Visits ({visits.length})</button>
          </div>
        )}
      </div>
      {!embedded && view !== 'new' && (
        <button type="button" className="sc-start-big" onClick={() => { setView('new'); window.scrollTo(0, 0); }}>
          <span className="sc-start-icon">✂️</span>
          <span className="sc-start-body">
            <span className="sc-start-title">{draft?.code ? 'Finish your Shear Check' : 'Start a new Shear Check'}</span>
            <span className="sc-start-sub">{draft?.code ? `Unfinished: ${STORE_CODE_TO_NAME[draft.code] || draft.code}, ${fmtDateLong(draft.date)}` : 'Walk the salon and mark each item Yes / No / N/A'}</span>
          </span>
          <span className="sc-start-go">›</span>
        </button>
      )}
      {!embedded && (
        <div className="view-toggle sc-sub-toggle">
          {view === 'new' && <button type="button" className="view-toggle-btn active">New Visit</button>}
          <button type="button" className={`view-toggle-btn ${view === 'summary' ? 'active' : ''}`} onClick={() => setView('summary')}>Summary</button>
          <button type="button" className={`view-toggle-btn ${view === 'scores' ? 'active' : ''}`} onClick={() => setView('scores')}>Scoreboard</button>
          <button type="button" className={`view-toggle-btn ${view === 'visits' ? 'active' : ''}`} onClick={() => setView('visits')}>Past Visits ({visits.length})</button>
        </div>
      )}
      {view === 'new' && <ShearCheckForm startCode={startCode} stores={stores} visits={visits} sections={sections} managers={managers} onSave={onSave} onEmail={onEmail} onChangeQuestion={onChangeQuestion} canEditQuestions={canEditQuestions} canPhotos={canPhotos} token={token} notify={notify} userName={userName} onSaved={() => setView(embedded ? 'visits' : 'summary')} />}
      {view === 'summary' && <ShearCheckSummaryView visits={visits} stores={stores} dlFor={scDlName} />}
      {view === 'scores' && <ShearCheckScores stores={stores} visits={visits} />}
      {view === 'visits' && <ShearCheckVisits stores={stores} visits={visits} onEmail={onEmail} onDelete={onDelete} isOwner={isOwner} canPhotos={canPhotos} token={token} />}
    </div>
  );
}

function ShearCheckForm({ startCode, stores, visits, sections, managers, onSave, onEmail, onChangeQuestion, canEditQuestions, canPhotos, token, notify, userName, onSaved }) {
  const [form, setForm] = useState(() => {
    const draft = scLoadDraft();
    // From the Overview snapshot: keep the draft only if it's for that store
    // (startVisit in App already asked before clearing one for another store).
    if (startCode) return draft && draft.code === startCode ? draft : { ...scEmptyForm(), code: startCode, manager: managers?.[startCode] || '' };
    return draft || scEmptyForm();
  });
  const [busy, setBusy] = useState(null); // 'save' | 'exec' | 'dl' | 'manager' | null
  const [openNotes, setOpenNotes] = useState({}); // phone only: note boxes opened with ✎
  const [addingTo, setAddingTo] = useState(null); // section id with the Add question box open
  const [newQuestion, setNewQuestion] = useState('');
  const [deletingIn, setDeletingIn] = useState(null); // section id showing delete buttons
  const [questionBusy, setQuestionBusy] = useState(false);
  const [uploading, setUploading] = useState(0); // photos still on their way up
  useEffect(() => { scSaveDraft(form); }, [form]);
  const formPhotos = form.photos;
  const photoPaths = useMemo(() => salonCheckPhotoPaths({ photos: formPhotos }), [formPhotos]);
  const [photoUrls, setPhotoUrls] = useScPhotoUrls(token, form.code, photoPaths, canPhotos);
  const groups = useMemo(() => groupStoresByLeader(stores), [stores]);
  const leader = form.code ? getLeaderForStoreCode(form.code) : null;
  // Always the questions in use now, so a draft's answers to a deleted
  // question don't count and a newly added one has to be answered.
  const score = scoreSalonCheck(form.answers, sections);
  const left = score.total - score.answered;
  const lastVisit = form.code ? visits.find(v => v.code === form.code) : null;

  const set = patch => setForm(prev => ({ ...prev, ...patch }));
  // Photos are filed under their store, so they can't follow a store change.
  const dropAllPhotos = () => photoPaths.forEach(p => salonCheckPhotoDelete(token, form.code, p));
  const pickStore = code => {
    if (photoPaths.length) {
      if (!window.confirm('Changing the salon removes the photos added so far. Continue?')) return;
      dropAllPhotos();
    }
    setForm(prev => ({ ...prev, code, photos: {}, manager: prev.manager || managers?.[code] || '', savedId: null, savedKey: null, sent: {} }));
  };
  const addPhotos = async (sectionId, fileList) => {
    const room = SALON_CHECK_MAX_PHOTOS - (form.photos[sectionId] || []).length;
    const files = Array.from(fileList).slice(0, Math.max(room, 0));
    if (files.length < fileList.length) notify(`Each section holds ${SALON_CHECK_MAX_PHOTOS} photos, so ${fileList.length - files.length} ${fileList.length - files.length === 1 ? 'was' : 'were'} left out.`, 'error');
    setUploading(n => n + files.length);
    for (const file of files) {
      try {
        const { path, preview } = await scUploadPhoto(token, form.code, file);
        setPhotoUrls(prev => ({ ...prev, [path]: preview }));
        setForm(prev => ({ ...prev, photos: { ...prev.photos, [sectionId]: [...(prev.photos[sectionId] || []), path] } }));
      } catch (err) {
        notify(`Photo not added: ${err.message}`, 'error');
      }
      setUploading(n => n - 1);
    }
  };
  const removePhoto = (sectionId, path) => {
    salonCheckPhotoDelete(token, form.code, path);
    setForm(prev => ({ ...prev, photos: { ...prev.photos, [sectionId]: (prev.photos[sectionId] || []).filter(p => p !== path) } }));
  };
  const answer = (id, a) => setForm(prev => ({ ...prev, answers: { ...prev.answers, [id]: prev.answers[id] === a ? undefined : a } }));
  const note = (id, text) => setForm(prev => ({ ...prev, notes: { ...prev.notes, [id]: text } }));
  const markSection = (sec, a) => setForm(prev => {
    const answers = { ...prev.answers };
    sec.items.forEach(i => { if (!answers[i.id]) answers[i.id] = a; });
    return { ...prev, answers };
  });

  // Saves the form as one visit (the same id every time once saved, and only
  // when something changed since), returning its id.
  const saveVisit = async () => {
    const key = scFormKey(form);
    if (form.savedId && form.savedKey === key) return form.savedId;
    const id = form.savedId || scNewId();
    const prior = visits.find(v => v.id === id);
    const answers = Object.fromEntries(Object.entries(form.answers).filter(([, a]) => a));
    const visit = {
      id, code: form.code, date: form.date, manager: form.manager, team: form.team, answers, notes: form.notes, photos: form.photos, followUp: form.followUp, shoutouts: form.shoutouts || '', by: userName,
      savedAt: prior?.savedAt || new Date().toISOString(),
      ...(prior?.emails ? { emails: prior.emails } : {}),
      ...(prior?.emailedAt ? { emailedAt: prior.emailedAt, emailedTo: prior.emailedTo } : {}),
    };
    const saved = await onSave(visit);
    if (!saved?.ok) return null;
    setForm(prev => ({ ...prev, savedId: id, savedKey: key }));
    return id;
  };
  const finish = () => { scClearDraft(); setForm(scEmptyForm()); onSaved(); };
  // Submit = save, then email Leadership + DL + manager (submitToAll in
  // WorksheetsTab.js). Any failure keeps the form open for a retry.
  const submit = async () => {
    if (!form.code || left > 0 || busy || uploading > 0) return;
    setBusy('submit');
    const key = scFormKey(form);
    const id = await saveVisit();
    if (!id) { setBusy(null); return; }
    const res = await submitToAll({ id, code: form.code, hasDl: !!leader, sentBefore: form.sent, skipSent: form.sentKey === key, onEmail, notify });
    setForm(prev => ({ ...prev, sent: res.sent, sentKey: key }));
    setBusy(null);
    if (!res.failed.length) finish();
  };
  const startOver = () => { if (window.confirm('Clear this checklist and start over?')) { dropAllPhotos(); scClearDraft(); setForm(scEmptyForm()); } };
  const openAdd = id => { setAddingTo(addingTo === id ? null : id); setNewQuestion(''); setDeletingIn(null); };
  const saveQuestion = async sectionId => {
    if (!newQuestion.trim() || questionBusy) return;
    setQuestionBusy(true);
    const r = await onChangeQuestion({ op: 'add', sectionId, label: newQuestion });
    setQuestionBusy(false);
    if (r?.ok) { setAddingTo(null); setNewQuestion(''); }
  };
  const removeQuestion = async item => {
    if (questionBusy || !window.confirm(`Delete "${item.label}" from the checklist?\n\nFuture visits won't ask it, and scores will be out of the remaining questions. Saved reports stay exactly as they are.`)) return;
    setQuestionBusy(true);
    await onChangeQuestion({ op: 'remove', itemId: item.id });
    setQuestionBusy(false);
  };

  return (
    <div className="sc-form">
      <div className="sc-card sc-info">
        <label className="sc-field sc-field-store">
          <span>Salon</span>
          <select className="text-input" value={form.code} disabled={uploading > 0} onChange={e => pickStore(e.target.value)}>
            <option value="">Pick a store…</option>
            {groups.map(g => (
              <optgroup key={g.leaderName} label={g.leaderName}>
                {g.stores.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="sc-field"><span>Date</span><input type="date" className="text-input" value={form.date} onChange={e => set({ date: e.target.value })} /></label>
        <label className="sc-field"><span>Manager</span><input type="text" className="text-input" value={form.manager} onChange={e => set({ manager: e.target.value })} placeholder="Manager name" /></label>
        <label className="sc-field sc-field-wide"><span>Team Members on Shift</span><input type="text" className="text-input" value={form.team} onChange={e => set({ team: e.target.value })} placeholder="Names, comma separated" /></label>
        {form.code && (
          <p className="sc-dl-line">
            {leader ? <>Report goes to <strong>{leader.leaderName}</strong> ({leader.role === 'Area Supervisors' ? 'Area Supervisor' : 'District Leader'}).</> : 'This store has no DL in the roster, so it can be saved but not emailed.'}
            {lastVisit && <> Last visit {fmtDateLong(lastVisit.date)}: <span className={`sc-score-chip ${scClass(lastVisit.score)}`}>{scPct(lastVisit.score)}</span></>}
          </p>
        )}
        {lastVisit?.followUp && <div className="sc-last-follow"><strong>Follow-up from last visit:</strong> {lastVisit.followUp}</div>}
      </div>

      {/* One compact card: slim section bars, and on each row the Yes / No /
          N/A buttons sit right before the question (lined up down the page),
          with the note on the same line. On a phone the note box stays
          hidden until the item is marked No, has text, or ✎ is tapped. */}
      <div className="sc-card sc-checklist">
        {sections.filter(sec => sec.items.length || canEditQuestions).map((sec, si) => (
          <React.Fragment key={sec.id}>
            <div className="sc-sec-bar">
              <span>{si + 1}. {sec.title}</span>
              <div className="sc-sec-btns">
                {canEditQuestions && <button type="button" className="sc-sec-yes" onClick={() => openAdd(sec.id)}>Add question</button>}
                {canEditQuestions && <button type="button" className="sc-sec-yes" onClick={() => { setDeletingIn(deletingIn === sec.id ? null : sec.id); setAddingTo(null); }}>{deletingIn === sec.id ? 'Done deleting' : 'Delete question'}</button>}
                {canPhotos && (
                  <label className="sc-sec-yes sc-sec-photo" onClick={e => { if (!form.code) { e.preventDefault(); notify('Pick a salon first, then add photos.', 'error'); } }}>
                    <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => { if (e.target.files.length) addPhotos(sec.id, e.target.files); e.target.value = ''; }} />
                    📷 Add photos
                  </label>
                )}
                <button type="button" className="sc-sec-yes" onClick={() => markSection(sec, 'yes')}>Mark rest Yes</button>
              </div>
            </div>
            {sec.items.map(item => {
              const a = form.answers[item.id];
              const noteText = form.notes[item.id] || '';
              const showNote = a === 'no' || !!noteText || openNotes[item.id];
              return (
                <div key={item.id} className={`sc-row ${a === 'no' ? 'sc-row-no' : ''} ${showNote ? 'sc-row-note-open' : ''}`}>
                  <div className="sc-answers">
                    {[['yes', 'Yes'], ['no', 'No'], ['na', 'N/A']].map(([k, label]) => (
                      <button key={k} type="button" className={`sc-ans sc-ans-${k} ${a === k ? 'on' : ''}`} onClick={() => answer(item.id, k)}>{label}</button>
                    ))}
                  </div>
                  <span className="sc-item-label">
                    {deletingIn === sec.id && <button type="button" className="sc-q-delete" aria-label={`Delete ${item.label}`} disabled={questionBusy} onClick={() => removeQuestion(item)}>✕</button>}
                    {item.label}
                  </span>
                  <button type="button" className="sc-note-toggle" aria-label="Add a note" onClick={() => setOpenNotes(prev => ({ ...prev, [item.id]: !prev[item.id] }))}>✎</button>
                  <input type="text" className="sc-note" placeholder={a === 'no' ? 'What needs fixing?' : 'Note'} value={noteText} onChange={e => note(item.id, e.target.value)} />
                </div>
              );
            })}
            {canPhotos && <ScPhotoStrip paths={form.photos[sec.id] || []} urls={photoUrls} onRemove={p => removePhoto(sec.id, p)} />}
            {addingTo === sec.id && (
              <div className="sc-q-add">
                <input type="text" className="text-input" autoFocus maxLength={200} placeholder={`New question for ${sec.title}`} value={newQuestion}
                  onChange={e => setNewQuestion(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); saveQuestion(sec.id); } else if (e.key === 'Escape') setAddingTo(null); }} />
                <button type="button" className="sc-btn-save" disabled={!newQuestion.trim() || questionBusy} onClick={() => saveQuestion(sec.id)}>{questionBusy ? 'Saving…' : 'Save question'}</button>
                <button type="button" className="link-btn" onClick={() => setAddingTo(null)}>Cancel</button>
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      <div className="sc-card sc-shoutouts">
        <p className="sc-section-title">🎉 Shout-outs</p>
        <textarea className="text-input sc-follow" rows={3} value={form.shoutouts || ''} onChange={e => set({ shoutouts: e.target.value })} placeholder="What did the team do well? Who deserves a shout-out?" />
      </div>
      <div className="sc-card">
        <p className="sc-section-title">Follow Up for Next Visit</p>
        <textarea className="text-input sc-follow" rows={4} value={form.followUp} onChange={e => set({ followUp: e.target.value })} placeholder="What should be checked on next time?" />
      </div>

      <div className="sc-card sc-footer">
        <div className="sc-footer-score">
          <span className="sc-footer-label">Salon Score</span>
          <span className={`sc-footer-pct ${scClass(score.score)}`}>{scPct(score.score)}</span>
          <span className="sc-footer-counts">{score.yes} Yes · {score.no} No · {score.na} N/A{left > 0 ? ` · ${left} left` : ''}</span>
        </div>
        <div className="sc-footer-btns">
          <button type="button" className="link-btn" onClick={startOver} disabled={!!busy || uploading > 0}>Start over</button>
          <button type="button" className="sc-btn-save sc-btn-submit" disabled={!form.code || left > 0 || !!busy || uploading > 0} onClick={submit}>{busy === 'submit' ? 'Submitting…' : 'Submit'}</button>
        </div>
        <p className="sc-footer-hint">{!form.code ? 'Pick a salon at the top.' : left > 0 ? `Answer every item to submit (${left} left).` : uploading > 0 ? `Uploading ${uploading} photo${uploading === 1 ? '' : 's'}…` : `Submit saves this report and emails it to the Executive Team, ${leader ? leader.leaderName : 'the DL (none on file)'} and ${form.manager || managers?.[form.code] || 'the store manager'}.`}</p>
      </div>
    </div>
  );
}

const scDlKicker = role => (role === 'Unassigned' ? 'No DL' : role === 'Area Supervisors' ? 'Area Supervisor' : 'DL');
const scDlName = code => getLeaderForStoreCode(code)?.leaderName || 'Unassigned';

function ShearCheckScores({ stores, visits }) {
  const [range, setRange] = useState('90');
  const start = scRangeStart(range);
  const inRange = visits.filter(v => !start || v.date >= start);
  const byCode = {};
  inRange.forEach(v => { (byCode[v.code] = byCode[v.code] || []).push(v); });
  const rows = stores.map(s => {
    const list = byCode[s.code] || [];
    return { ...s, visits: list, avg: scAvg(list), last: list[0] || null };
  });
  const groups = groupStoresByLeader(rows);
  const company = scAvg(inRange);
  return (
    <div className="sc-scores">
      <div className="sc-scores-top">
        <select className="text-input sc-range" value={range} onChange={e => setRange(e.target.value)}>
          {SC_RANGES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
        <div className="sc-company">
          <span className="sc-footer-label">{groups.length > 1 ? 'Company Average' : 'Average'}</span>
          <span className={`sc-footer-pct ${scClass(company)}`}>{scPct(company)}</span>
          <span className="sc-footer-counts">{inRange.length} visit{inRange.length === 1 ? '' : 's'} · {Object.keys(byCode).length} of {stores.length} stores visited</span>
        </div>
      </div>
      <div className="ledger-scroll">
        <table className="ledger-table sc-table">
          <thead><tr><th className="ledger-name-col">Store</th><th>Visits</th><th>Average</th><th>Last Score</th><th>Last Visit</th></tr></thead>
          <tbody>
            {groups.map(g => {
              const gVisits = g.stores.flatMap(s => s.visits);
              const gAvg = scAvg(gVisits);
              return (
                <React.Fragment key={g.leaderName}>
                  <tr className="sc-dl-row">
                    <td className="ledger-name-col"><span className="scs-dl-kicker">{scDlKicker(g.role)}</span>{g.leaderName}</td>
                    <td>{gVisits.length}</td>
                    <td><span className={`sc-score-chip ${scClass(gAvg)}`}>{scPct(gAvg)}</span></td>
                    <td colSpan={2} className="scs-dl-visited">{g.stores.filter(s => s.visits.length).length} of {g.stores.length} stores visited</td>
                  </tr>
                  {g.stores.map(s => (
                    <tr key={s.code}>
                      <td className="ledger-name-col">{s.name}</td>
                      <td>{s.visits.length || '—'}</td>
                      <td><span className={`sc-score-chip ${scClass(s.avg)}`}>{scPct(s.avg)}</span></td>
                      <td>{s.last ? scPct(s.last.score) : '—'}</td>
                      <td>{s.last ? fmtDateLong(s.last.date) : <span className="sc-never">Not visited</span>}</td>
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="section-hint">DL and company averages count every visit equally. Colors: 90%+ green, 75–89% gold, under 75% red.</p>
    </div>
  );
}

// " · sent to Exec, Jane DL, Bob Manager" for a visit's summary line.
function scSentText(v) {
  const names = [];
  if (v.emails?.exec) names.push('Executive Team');
  const dl = v.emails?.dl?.to || (v.emailedAt ? v.emailedTo : null);
  if (dl) names.push(dl);
  if (v.emails?.manager) names.push(v.emails.manager.to);
  return names.length ? ` · sent to ${names.join(', ')}` : '';
}
function ShearCheckVisits({ stores, visits, onEmail, onDelete, isOwner, canPhotos, token, readOnly = false }) {
  const [code, setCode] = useState('');
  const [open, setOpen] = useState(readOnly ? visits[0]?.id || null : null); // managers land on their latest visit
  const [sending, setSending] = useState(null);
  const groups = useMemo(() => groupStoresByLeader(stores), [stores]);
  const list = visits.filter(v => !code || (code.startsWith('dl:') ? scDlName(v.code) === code.slice(3) : v.code === code));
  const send = async (v, to) => { setSending(`${v.id}|${to}`); await onEmail(v.code, v.id, to); setSending(null); };
  const openVisit = visits.find(v => v.id === open);
  const openPhotos = useMemo(() => salonCheckPhotoPaths(openVisit), [openVisit]);
  const [photoUrls] = useScPhotoUrls(token, openVisit?.code, openPhotos, canPhotos);
  return (
    <div className="sc-visits">
      {(!readOnly || stores.length > 1) && <select className="text-input sc-range" value={code} onChange={e => setCode(e.target.value)}>
        <option value="">All DLs and stores</option>
        {groups.length > 1 && <optgroup label="A DL's stores">{groups.map(g => <option key={g.leaderName} value={`dl:${g.leaderName}`}>{g.leaderName}: all stores</option>)}</optgroup>}
        {groups.map(g => <optgroup key={g.leaderName} label={g.leaderName}>{g.stores.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}</optgroup>)}
      </select>}
      {!list.length && <p className="empty-note">No salon checks saved yet.</p>}
      {list.map(v => {
        const leader = getLeaderForStoreCode(v.code);
        const isOpen = open === v.id;
        return (
          <div key={v.id} className="sc-card sc-visit">
            <button type="button" className="sc-visit-head" onClick={() => setOpen(isOpen ? null : v.id)}>
              <span className={`sc-score-chip big ${scClass(v.score)}`}>{scPct(v.score)}</span>
              <span className="sc-visit-main">
                <span className="scs-store-line"><strong>{STORE_CODE_TO_NAME[v.code] || `Store ${v.code}`}</strong><span className="scs-dl-tag">{leader ? `DL ${leader.leaderName}` : 'No DL'}</span></span>
                <span className="sc-visit-meta">{fmtDateLong(v.date)} · by {v.by || 'unknown'} · {v.no} No{scSentText(v)}</span>
              </span>
              <span className="sc-visit-caret">{isOpen ? '▾' : '▸'}</span>
            </button>
            {isOpen && (
              <div className="sc-visit-body">
                <p className="sc-visit-meta">Manager: {v.manager || '—'} · Team: {v.team || '—'}</p>
                {visitChecklist(v).map(sec => (
                  <div key={sec.id} className="sc-visit-sec">
                    <p className="sc-visit-sec-title">{sec.title}</p>
                    {sec.items.map(i => {
                      const a = v.answers?.[i.id];
                      return (
                        <div key={i.id} className={`sc-visit-item ${a === 'no' ? 'sc-item-no' : ''}`}>
                          <span className={`sc-mark sc-ans-${a || 'none'}`}>{a === 'yes' ? 'Yes' : a === 'no' ? 'No' : a === 'na' ? 'N/A' : '—'}</span>
                          <span>{i.label}{v.notes?.[i.id] && <em className="sc-visit-note"> — {v.notes[i.id]}</em>}</span>
                        </div>
                      );
                    })}
                    {canPhotos && <ScPhotoStrip paths={v.photos?.[sec.id] || []} urls={photoUrls} />}
                  </div>
                ))}
                {v.shoutouts && <div className="sc-last-follow sc-shout-line"><strong>🎉 Shout-outs:</strong> {v.shoutouts}</div>}
                {v.followUp && <div className="sc-last-follow"><strong>Follow up for next visit:</strong> {v.followUp}</div>}
                {!readOnly && <div className="sc-send sc-send--visit">
                  <p className="sc-send-title">Send this report</p>
                  <div className="sc-send-btns">
                    {SC_SEND.map(b => {
                      const sent = v.emails?.[b.to] || (b.to === 'dl' && v.emailedAt ? { to: v.emailedTo } : null);
                      const key = `${v.id}|${b.to}`;
                      return (
                        <button key={b.to} type="button" className={`sc-send-btn ${sent ? 'is-sent' : ''}`} disabled={!!sending || (b.to === 'dl' && !leader)} onClick={() => send(v, b.to)}>
                          <span className="sc-send-sub">{sending === key ? 'Sending…' : sent ? '✓ Sent · send again to' : 'Send to'} {b.sub}</span>
                          <span className="sc-send-name">{b.label(leader, v.manager)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>}
                <div className="sc-footer-btns">
                  {isOwner && !readOnly && <button type="button" className="link-btn sc-delete" onClick={() => { if (window.confirm(`Delete the ${fmtDateLong(v.date)} salon check for ${STORE_CODE_TO_NAME[v.code] || v.code}? This can't be undone.`)) onDelete(v.code, v.id); }}>Delete</button>}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Managers tab (store → manager assignment, powers the MANAGER tag) ─────
// Manager emails for Shear Check "Send to Manager" (2026-12-03): the owner-only
// manager_emails row, { [storeCode]: { name, email } }, read by
// api/_salon-check.js. Filled from the Master Salon List's "DLs and Managers"
// tab; uploading it here only saves the emails (it doesn't touch the roster).
function ManagerEmailsCard({ stores }) {
  const [emails, setEmails] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { loadData('manager_emails').then(r => setEmails(r.data || {})); }, []);
  const upload = async file => {
    setBusy(true); setMsg(null);
    try {
      const parsed = await parseMasterManagerEmailsFile(file);
      const r = await saveData('manager_emails', parsed);
      if (!r.ok) throw new Error(r.error);
      setEmails(parsed);
      setMsg({ type: 'ok', text: `Saved ${Object.keys(parsed).length} manager emails.` });
    } catch (err) { setMsg({ type: 'error', text: err.message }); }
    setBusy(false);
  };
  const missing = emails ? stores.filter(s => !emails[s.code]) : [];
  return (
    <div className="setup-sql-card" style={{ marginBottom: 14 }}>
      <p className="chart-title">📧 Manager emails (Shear Check "Send to Manager")</p>
      <p className="step-body">
        Upload the Master Salon List to save each store manager's email from its "DLs and Managers" tab. This only saves emails; it doesn't change anyone's login.
        {emails && ` ${Object.keys(emails).length} stores have an email on file.`}
        {emails && missing.length > 0 && ` Missing: ${missing.slice(0, 12).map(s => s.name).join(', ')}${missing.length > 12 ? `, +${missing.length - 12} more` : ''}.`}
      </p>
      <label className="goal-import-btn">
        <input type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={e => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ''; }} />
        {busy ? <span className="spinner small" /> : '📥'} Upload Master Salon List
      </label>
      {msg && <p className={msg.type === 'error' ? 'password-error' : 'section-hint'} style={{ marginTop: 8 }}>{msg.text}</p>}
    </div>
  );
}

function ManagersTab({ report, employeesByStore, managers, onSaveManager, onImportManagers }) {
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState({}); // { code: name } — in-progress edits
  const [importing, setImporting] = useState(false);

  const allStores = pickerStores(report, employeesByStore);
  if (!allStores.length) {
    return <div className="empty-state"><p className="empty-title">No stores yet</p><p>Upload a stylist report or run a Sales-Accrual import first, so there's a store list to assign managers to.</p></div>;
  }

  const stores = allStores
    .filter(s => !query.trim() || s.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const getVal = code => (drafts[code] !== undefined ? drafts[code] : (managers?.[code] || ''));
  const handleChange = (code, value) => setDrafts(prev => ({ ...prev, [code]: value }));
  const handleBlur = code => {
    const raw = drafts[code];
    if (raw === undefined) return;
    onSaveManager(code, raw.trim() || null);
  };
  const handleImportFile = async file => {
    setImporting(true);
    await onImportManagers(file);
    setImporting(false);
  };

  return (
    <div className="tab-content">
      <ManagerEmailsCard stores={allStores} />
      <SearchBox value={query} onChange={setQuery} placeholder="Search stores…" />
      <p className="section-hint">Assign who manages each store — type their name exactly as it appears in the stylist report so it gets a MANAGER tag wherever employees are listed (Overview, Employees, DL, Retail, Color Sales). The DL tab's "Managers" view rolls this up by DL, and this always saves even if the name doesn't match yet. Usually you won't need this tab at all — setting someone's Role to Manager with a Store Code in Setup &gt; Employee Access does this automatically. Use this tab directly only for a manager who isn't a login-roster row (or to override the auto-assigned name).</p>

      {onImportManagers && (
        <div className="goal-import-row">
          <label className="goal-import-btn">
            <input
              type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
              onChange={e => { if (e.target.files[0]) handleImportFile(e.target.files[0]); e.target.value = ''; }}
            />
            {importing ? <span className="spinner small" /> : '📥'} Import Managers from file (Store | Manager columns)
          </label>
        </div>
      )}

      <div className="ledger-scroll">
        <table className="ledger-table">
          <thead>
            <tr>
              <th className="ledger-name-col">Store</th>
              <th className="ledger-name-col">Manager</th>
            </tr>
          </thead>
          <tbody>
            {stores.map(s => (
              <tr key={s.code}>
                <td className="ledger-name-col">{s.name}</td>
                <td className="ledger-name-col">
                  <input
                    type="text" className="goal-input" placeholder="Manager name"
                    value={getVal(s.code)}
                    onChange={e => handleChange(s.code, e.target.value)}
                    onBlur={() => handleBlur(s.code)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!stores.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}
    </div>
  );
}

// Rename/reorder/recolor/ungroup — the group itself is just an entry in
// `newsGroups` (name + color); deleting one here only clears the `group`
// field on its posts, it never touches the posts.
function NewsGroupManager({ groups, news, onRename, onDelete, onReorder, onSetColor }) {
  const [drafts, setDrafts] = useState({});
  const countFor = name => news.filter(n => n.group === name).length;
  const commitRename = g => {
    const val = (drafts[g.name] ?? g.name).trim();
    if (val && val !== g.name) onRename(g.name, val);
    setDrafts(d => { const next = { ...d }; delete next[g.name]; return next; });
  };
  return (
    <div className="homepage-section">
      <p className="section-label">🏷 News Groups</p>
      <p className="section-hint">Rename, recolor, reorder, or remove a group — posts stay put; removing a group just ungroups its posts. Order here controls order on the News tab. New groups typed into the News composer show up here automatically.</p>
      {groups.length ? (
        <div className="news-group-manager-list">
          {groups.map((g, i) => (
            <div className="news-group-manager-row" key={g.name}>
              <input type="color" className="homepage-color-input" value={g.color} onChange={e => onSetColor(g.name, e.target.value)} title="Header color" />
              <input
                className="homepage-input news-group-manager-name"
                value={drafts[g.name] ?? g.name}
                onChange={e => setDrafts(d => ({ ...d, [g.name]: e.target.value }))}
                onBlur={() => commitRename(g)}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              />
              <span className="news-group-manager-count">{countFor(g.name)} post{countFor(g.name) === 1 ? '' : 's'}</span>
              <div className="news-group-manager-actions">
                <button type="button" className="homepage-cal-nav" disabled={i === 0} onClick={() => onReorder(g.name, -1)} title="Move up">↑</button>
                <button type="button" className="homepage-cal-nav" disabled={i === groups.length - 1} onClick={() => onReorder(g.name, 1)} title="Move down">↓</button>
                <button type="button" className="homepage-delete-btn" onClick={() => onDelete(g.name)} title="Delete group (posts stay, just ungrouped)">✕</button>
              </div>
            </div>
          ))}
        </div>
      ) : <p className="empty-note">No groups yet — type one into the News composer's "Group" field to create one.</p>}
    </div>
  );
}

// ─── Homepage admin (Setup > Homepage) — compose/manage News & Events ──────
// Posting lives here, not on the Homepage tab itself, so the public-facing
// landing page stays read-only and can't be edited by accident — same split
// as Goals/Managers (edit in Setup, display everywhere else).
function HomepageAdminTab({
  news, events, newsGroups, newsReads, onAddNews, onUpdateNews, onDeleteNews, onAddEvent, onUpdateEvent, onDeleteEvent,
  onRenameNewsGroup, onDeleteNewsGroup, onReorderNewsGroup, onSetNewsGroupColor, onImageError,
}) {
  const sortedNews = useMemo(() => [...news].sort((a, b) => (b.date || '').localeCompare(a.date || '')), [news]);
  const sortedEvents = useMemo(() => [...events].sort((a, b) => (a.date || '').localeCompare(b.date || '')), [events]);
  const existingGroups = useMemo(() => newsGroups.map(g => g.name), [newsGroups]);

  // Editing is "which id is loaded into the composer" — null means the
  // composer is in create mode. The composer is remounted (via `key`) on
  // every target change so its internal useState fields reset for free.
  const [editingNewsId, setEditingNewsId] = useState(null);
  const [editingEventId, setEditingEventId] = useState(null);
  const editingNews = news.find(n => n.id === editingNewsId) || null;
  const editingEvent = events.find(ev => ev.id === editingEventId) || null;

  const submitNews = fields => {
    if (editingNewsId) { onUpdateNews(editingNewsId, fields); setEditingNewsId(null); }
    else onAddNews(fields);
  };
  const submitEvent = fields => {
    if (editingEventId) { onUpdateEvent(editingEventId, fields); setEditingEventId(null); }
    else onAddEvent(fields);
  };

  return (
    <div className="tab-content">
      <p className="section-hint">Post News &amp; Updates and log Events here — both support an optional header image, and News can also attach one or more PDFs and a group. News shows a teaser card on the Homepage that opens the full post (and PDF) on the News tab; events also appear on the Homepage calendar (in their chosen color), with the 3 soonest featured above it. Use ✎ to edit a post or event in place.</p>

      <NewsGroupManager
        groups={newsGroups} news={news} onRename={onRenameNewsGroup} onDelete={onDeleteNewsGroup}
        onReorder={onReorderNewsGroup} onSetColor={onSetNewsGroupColor}
      />

      <div className="homepage-admin-columns">
        <div className="homepage-section">
          <p className="section-label">📣 News &amp; Updates</p>
          <NewsComposer
            key={editingNewsId || 'new-news'}
            initial={editingNews} onSubmit={submitNews} onCancel={() => setEditingNewsId(null)}
            onImageError={onImageError} existingGroups={existingGroups}
          />
          <div className="homepage-admin-list">
            {sortedNews.map(n => (
              <div className="homepage-admin-row" key={n.id}>
                {n.headerImage && <img className="homepage-admin-thumb" src={n.headerImage} alt="" />}
                <div className="homepage-admin-row-body">
                  <p className="homepage-admin-row-title">{n.title}</p>
                  <p className="homepage-admin-row-date">{fmtDateLong(n.date)}{n.group ? ` · 🏷 ${n.group}` : ''}{getNewsPdfs(n).length ? ` · 📄 ${getNewsPdfs(n).length} PDF${getNewsPdfs(n).length !== 1 ? 's' : ''} attached` : ''}{n.link ? ' · 🔗 Link' : ''}{n.requireSignoff ? ' · ✅ Sign-off required' : ''}</p>
                </div>
                <button className="homepage-edit-btn" onClick={() => setEditingNewsId(n.id)} title="Edit">✎</button>
                <button className="homepage-delete-btn" onClick={() => onDeleteNews(n.id)} title="Delete">✕</button>
              </div>
            ))}
            {!sortedNews.length && <p className="empty-note">Nothing posted yet.</p>}
          </div>
        </div>

        <div className="homepage-section">
          <p className="section-label">📅 Events</p>
          <EventComposer
            key={editingEventId || 'new-event'}
            initial={editingEvent} onSubmit={submitEvent} onCancel={() => setEditingEventId(null)}
            onImageError={onImageError}
          />
          <div className="homepage-admin-list">
            {sortedEvents.map(ev => (
              <div className="homepage-admin-row" key={ev.id}>
                {ev.headerImage && <img className="homepage-admin-thumb" src={ev.headerImage} alt="" />}
                <span className="homepage-admin-color-dot" style={{ background: ev.color || DEFAULT_EVENT_COLOR }} title="Calendar color" />
                <div className="homepage-admin-row-body">
                  <p className="homepage-admin-row-title">{ev.title}</p>
                  <p className="homepage-admin-row-date">{fmtDateLong(ev.date)}{ev.endDate ? ` – ${fmtDateLong(ev.endDate)}` : ''}</p>
                </div>
                <button className="homepage-edit-btn" onClick={() => setEditingEventId(ev.id)} title="Edit">✎</button>
                <button className="homepage-delete-btn" onClick={() => onDeleteEvent(ev.id)} title="Delete">✕</button>
              </div>
            ))}
            {!sortedEvents.length && <p className="empty-note">No events logged yet.</p>}
          </div>
        </div>
      </div>

      <NewsSignoffTracker news={news} newsReads={newsReads} />
    </div>
  );
}

// Owner-facing readout, for posts marked "Require District Leader sign-off"
// on the News composer — who's confirmed reading it (any role, since anyone
// can check the box) plus, specifically, which of the current District
// Leaders (leaderSections(), the curated DL list — not the login
// roster, which can include people who've left) haven't yet.
function NewsSignoffTracker({ news, newsReads }) {
  const trackedPosts = useMemo(
    () => [...(news || [])].filter(n => n.requireSignoff).sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [news]
  );
  const dlNames = useMemo(
    () => leaderSections().find(sec => sec.role === 'District Leaders')?.leaders.map(l => l.name) || [],
    []
  );
  if (!trackedPosts.length) return null;
  return (
    <div className="homepage-section">
      <p className="section-label">✅ Sign-off Tracking</p>
      <p className="section-hint">Posts marked "Require District Leader sign-off" — who has checked the box confirming they read it.</p>
      <div className="signoff-tracker-list">
        {trackedPosts.map(n => {
          const reads = (newsReads || []).filter(r => r.newsId === n.id).sort((a, b) => (a.readAt || '').localeCompare(b.readAt || ''));
          const confirmedNames = new Set(reads.map(r => normalizeName(r.userName)));
          const pendingDLs = dlNames.filter(name => !confirmedNames.has(normalizeName(name)));
          return (
            <div className="signoff-post-row" key={n.id}>
              <p className="signoff-post-title">{n.title} <span className="section-hint">({fmtDateLong(n.date)})</span></p>
              <p className="signoff-confirmed">
                ✅ Confirmed ({reads.length}): {reads.length ? reads.map(r => `${r.userName}${ROLE_LABELS[r.role] ? ` (${ROLE_LABELS[r.role]})` : ''}`).join(', ') : '—'}
              </p>
              <p className="signoff-pending">
                {pendingDLs.length ? `⏳ Still waiting on: ${pendingDLs.join(', ')}` : '🎉 Every District Leader has confirmed.'}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Milestone Goals tab (Goal | Milestone per store, powers the DL tab thermometer) ─
function MilestoneGoalsTab({ report, employeesByStore, milestoneGoals, onSaveMilestoneGoal, onImportMilestoneGoals }) {
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState({}); // { code: { goal, milestone } } — in-progress edits
  const [importing, setImporting] = useState(false);

  const allStores = pickerStores(report, employeesByStore);
  if (!allStores.length) {
    return <div className="empty-state"><p className="empty-title">No stores yet</p><p>Upload a stylist report or run a Sales-Accrual import first, so there's a store list to set milestone goals for.</p></div>;
  }

  const stores = allStores
    .filter(s => !query.trim() || s.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const getVal = (code, field) => {
    if (drafts[code]?.[field] !== undefined) return drafts[code][field];
    return milestoneGoals?.[code]?.[field] ?? '';
  };
  const handleChange = (code, field, value) => setDrafts(prev => ({ ...prev, [code]: { ...prev[code], [field]: value } }));
  const handleBlur = (code, field) => {
    const raw = drafts[code]?.[field];
    if (raw === undefined) return;
    const num = raw === '' ? null : Number(raw);
    onSaveMilestoneGoal(code, field, isNaN(num) ? null : num);
  };
  const handleImportFile = async file => {
    setImporting(true);
    await onImportMilestoneGoals(file);
    setImporting(false);
  };

  return (
    <div className="tab-content">
      <SearchBox value={query} onChange={setQuery} placeholder="Search stores…" />
      <p className="section-hint">Goal is the number a store HAS to hit this month; Milestone is a stretch target above it. These power the "Progress" thermometer on the DL tab, compared against each store's month-to-date sales. Updated monthly.</p>

      {onImportMilestoneGoals && (
        <div className="goal-import-row">
          <label className="goal-import-btn">
            <input
              type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
              onChange={e => { if (e.target.files[0]) handleImportFile(e.target.files[0]); e.target.value = ''; }}
            />
            {importing ? <span className="spinner small" /> : '📥'} Import Milestone Goals from file (Salon | Goal | Milestone columns)
          </label>
        </div>
      )}

      <div className="ledger-scroll">
        <table className="ledger-table">
          <thead>
            <tr>
              <th className="ledger-name-col">Store</th>
              <th>Goal</th>
              <th>Milestone</th>
            </tr>
          </thead>
          <tbody>
            {stores.map(s => (
              <tr key={s.code}>
                <td className="ledger-name-col">{s.name}</td>
                <td>
                  <input
                    type="text" inputMode="decimal" className="goal-input" placeholder="$0"
                    value={moneyDisplay(getVal(s.code, 'goal'))}
                    onChange={e => handleChange(s.code, 'goal', moneyDigits(e.target.value))}
                    onBlur={() => handleBlur(s.code, 'goal')}
                  />
                </td>
                <td>
                  <input
                    type="text" inputMode="decimal" className="goal-input" placeholder="$0"
                    value={moneyDisplay(getVal(s.code, 'milestone'))}
                    onChange={e => handleChange(s.code, 'milestone', moneyDigits(e.target.value))}
                    onBlur={() => handleBlur(s.code, 'milestone')}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!stores.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match "{query}".</p>}
    </div>
  );
}

// ─── Reviews tab ────────────────────────────────────────────────────────────
// Negative-review buckets live in src/reviewBuckets.js (groups → detailed
// buckets, 2026-12-09; they replace the old four keyword categories).
// `category` keys in this tab are any reviewBuckets filter key: a group, a
// bucket, UNSORTED_KEY or NO_TEXT_KEY.
function reviewMatchesCategory(message, key) {
  return reviewMatchesBucket(message, key);
}

// The review file's own "location" text is a verbose listing name that
// doesn't match our store naming, so we resolve by code instead — falling
// back to whatever's in the raw location text if a code isn't recognized,
// rather than hiding the review.
function resolveStoreName(code, rawLocation) {
  if (STORE_CODE_TO_NAME[code]) return { name: STORE_CODE_TO_NAME[code], matched: true };
  const m = String(rawLocation || '').match(/\(([^)]+)\)/);
  return { name: m ? m[1] : `Store ${code}`, matched: false };
}

// Only checks employees who actually work at that specific store, to avoid
// false positives from common first names matching unrelated people.
function detectEmployeeMention(message, employees) {
  if (!employees || !message) return null;
  const text = message.toLowerCase();
  for (const emp of employees) {
    const firstName = emp.name.trim().split(/\s+/)[0].replace(/[^a-zA-Z]/g, '');
    if (firstName.length < 3) continue;
    const re = new RegExp(`\\b${firstName.toLowerCase()}\\b`);
    if (re.test(text)) return emp.name;
  }
  return null;
}

function StarRating({ value }) {
  return <span className="star-rating">{'★'.repeat(value)}{'☆'.repeat(Math.max(0, 5 - value))}</span>;
}

// Reviews have no id from the source export — this composite is stable
// across reloads/re-uploads (unlike an array index) so notes can survive
// a fresh reviews-file upload without being tied to array position.
function reviewKey(r) { return `${r.code}|${r.postedAt}|${r.userName}|${r.rating}`; }

function ReviewNotes({ notes, onAdd }) {
  const [draft, setDraft] = useState('');
  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft('');
  };
  return (
    <div className="review-notes">
      {notes.length > 0 && (
        <div className="review-notes-list">
          {[...notes].reverse().map((n, i) => (
            <div key={i} className="review-notes-entry">
              <span className="review-notes-entry-date">{new Date(n.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
              <span className="review-notes-entry-text">{n.text}</span>
            </div>
          ))}
        </div>
      )}
      <div className="review-notes-input-row">
        <input
          className="review-notes-input" value={draft} placeholder='Add a note (e.g. "Called 7/22 - resolved - EJ")…'
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit(); }}
        />
        <button className="review-notes-add" onClick={submit} disabled={!draft.trim()}>Add</button>
      </div>
    </div>
  );
}

function ReviewCard({ review, employeeMatch, notes, onAddNote, goldComb, onToggleGoldComb }) {
  const tone = review.rating <= 2 ? 'neg' : review.rating >= 4 ? 'pos' : 'neu';
  return (
    <div className={`review-card review-card--${tone}${goldComb ? ' review-card--gold' : ''}`}>
      <div className="review-card-head">
        <StarRating value={review.rating} />
        <span className="review-user">{review.userName || 'Anonymous'}</span>
        <span className="review-date">{review.postedAt ? fmtDateLong(review.postedAt) : ''}</span>
        {onToggleGoldComb && (
          <button
            className={`gold-comb-btn${goldComb ? ' gold-comb-btn--active' : ''}`}
            onClick={onToggleGoldComb}
            title={goldComb ? 'Remove Gold Comb acknowledgment' : 'Award this review a Gold Comb'}
          >
            🏆 {goldComb ? 'Gold Comb' : 'Give Gold Comb'}
          </button>
        )}
      </div>
      {review.message && <p className="review-message">{review.message}</p>}
      {tone !== 'pos' && reviewBucketKeys(review.message).length > 0 && (
        <div className="rv-tags">
          {reviewBucketKeys(review.message).map(k => (
            <span key={k} className="rv-tag" style={{ '--tag': bucketColor(k) }}>{bucketShortLabel(k)}</span>
          ))}
        </div>
      )}
      {employeeMatch && (
        <p className="review-employee-tag">
          👤 Mentions: {employeeMatch}
        </p>
      )}
      {onAddNote && <ReviewNotes notes={notes || []} onAdd={text => onAddNote(reviewKey(review), text)} />}
    </div>
  );
}

const GOLD_CELEBRATION_STARS = ['⭐', '🌟', '⭐', '🌟', '⭐'];
// Round "back to top" button, shown once the page is scrolled well down
// (Overview/Employees run 15+ phone screens). Styles: .back-to-top.
// Footer on every page once logged in: privacy policy link, plus "Delete my
// login" (App Store guideline 5.1.1(v)). Hidden for the owner (their login
// can't be deleted; api/auth.js refuses it too) and while viewing as someone
// else or presenting, so the owner never deletes the wrong account by mistake.
function AccountFooter({ token, canDelete, onDeleted }) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const close = () => { setOpen(false); setPin(''); setErr(''); };
  const submit = async () => {
    setErr('');
    setBusy(true);
    const result = await deleteAccount(token, pin);
    setBusy(false);
    if (!result.ok) { setErr(result.error); return; }
    close();
    onDeleted();
  };
  return (
    <footer className="account-footer">
      <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
      {canDelete && <>
        <span aria-hidden="true">·</span>
        <button type="button" className="link-btn" onClick={() => setOpen(true)}>Delete my login</button>
      </>}
      {open && (
        <div className="account-delete-overlay" role="dialog" aria-modal="true" aria-labelledby="account-delete-title">
          <div className="account-delete-card">
            <p id="account-delete-title" className="account-delete-title">Delete your login?</p>
            <p className="account-delete-text">This removes your PIN and turns off your access to this app on every device. You'll be logged out now. To get access again later, ask your manager or the owner.</p>
            <input type="password" inputMode="text" autoComplete="current-password" placeholder="Enter your PIN to confirm" value={pin}
              onChange={e => setPin(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && pin && !busy) submit(); }} />
            {err && <p className="account-delete-err">{err}</p>}
            <div className="account-delete-actions">
              <button type="button" className="btn-ghost" onClick={close} disabled={busy}>Cancel</button>
              <button type="button" className="btn-primary account-delete-confirm" onClick={submit} disabled={!pin || busy}>{busy ? 'Deleting…' : 'Delete my login'}</button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}

function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 1.5);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  if (!show) return null;
  return <button type="button" className="back-to-top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>;
}

function GoldCombCelebration() {
  return (
    <div className="gold-celebration" role="status">
      <div className="gold-celebration-card">
        <div className="gold-celebration-stars">
          {GOLD_CELEBRATION_STARS.map((star, i) => (
            <span key={i} className="gold-celebration-star" style={{ animationDelay: `${i * 0.12}s` }}>{star}</span>
          ))}
        </div>
        <p className="gold-celebration-text">Great Job! 🏆</p>
      </div>
    </div>
  );
}

function isNegativeReview(r) { return r.rating <= 3; }
function isPositiveReview(r) { return r.rating >= 4; }
function ratingClass(avg) { return avg >= 4.8 ? 'rating-good' : 'rating-bad'; }

const REVIEW_SORT_OPTIONS = [
  { key: 'reviews', label: 'Total Reviews' },
  { key: 'negative', label: 'Most Negative' },
  { key: 'positive', label: 'Most Positive' },
  { key: 'noNotes', label: 'No Notes' },
];

// Restricts which reviews count toward every total/card/list in the tab to
// those posted within [start, end] (inclusive) — separate from the sales-side
// DateRangeBar/dateRange used elsewhere, since reviews are their own dataset
// with their own postedAt dates, not tied to the Sales-Accrual/Attendance
// history those tabs filter against.
function ReviewDateRangeBar({ start, end, onChange }) {
  const applyCurrentMonth = () => { const r = getCurrentMonthRange(); onChange(r.start, r.end); };
  const applyCurrentWeek = () => { const r = getCurrentWeekRange(); onChange(r.start, r.end); };
  return (
    <div className="date-range-bar">
      <span className="date-range-label">Date range:</span>
      <input type="date" className="date-range-input" value={start || ''} onChange={e => onChange(e.target.value || null, end)} />
      <span className="date-range-to">to</span>
      <input type="date" className="date-range-input" value={end || ''} onChange={e => onChange(start, e.target.value || null)} />
      <button className="date-range-quick-btn" onClick={applyCurrentWeek}>Current Week</button>
      <button className="date-range-quick-btn" onClick={applyCurrentMonth}>Current Month</button>
      <button className="btn-ghost date-range-clear" onClick={() => onChange(null, null)}>Show All Reviews</button>
      {(start && end) && <span className="date-range-note">Showing only reviews posted between these dates.</span>}
    </div>
  );
}

function ReviewsTab({ report, fallbackEmployeesByStore, reviews, query, onQuery, reviewNotes, onAddReviewNote, goldCombs, onToggleGoldComb, currentUser, contactForms = [] }) {
  // Contact Us forms have no stars: listed with each store's reviews, never counted in them.
  const [contactOnly, setContactOnly] = useState(false);
  // Export is for DL/leadership looking at a store's reviews, not rank-and-file.
  const canExportReviews = !!currentUser && currentUser.role !== 'employee';
  const [viewMode, setViewMode] = useState('flat'); // 'flat' | 'dl'
  const [category, setCategory] = useState(null);
  const [sentiment, setSentiment] = useState(null); // null | 'pos' | 'neg'
  const [expandedStore, setExpandedStore] = useState({});
  const [expandedLeader, setExpandedLeader] = useState({});
  const [sortBy, setSortBy] = useState('reviews');
  const [mentionedOnly, setMentionedOnly] = useState(false);
  const [pinListView, setPinListView] = useState(false);
  const [reviewDateRange, setReviewDateRange] = useState({ start: null, end: null });

  const selectCategory = key => { setCategory(prev => prev === key ? null : key); setSentiment(null); };
  const selectSentiment = key => { setSentiment(prev => prev === key ? null : key); setCategory(null); };
  // Prefer the live report's roster while it's still fresh (it has more than
  // just names — sales figures, manager flags, etc. downstream); once it's
  // stale, fall back to the name-only roster built from Sales-Accrual/
  // Attendance history instead of matching against an ever-aging employee list.
  const employeesForCode = code => {
    if (report && !isReportStale(report)) return report.stores.find(st => st.code === code)?.employees || null;
    return fallbackEmployeesByStore?.[code] || null;
  };
  const reviewHasMention = r => !!detectEmployeeMention(r.message, employeesForCode(r.code));

  if (!reviews) {
    return <div className="empty-state"><p className="empty-title">No reviews uploaded yet</p><p>Go to the Setup tab's Upload section and add the reviews export.</p></div>;
  }

  const allReviews = useMemo(() => {
    const list = reviews.reviews;
    if (!reviewDateRange.start && !reviewDateRange.end) return list;
    return list.filter(r => {
      const d = (r.postedAt || '').slice(0, 10);
      if (!d) return false;
      if (reviewDateRange.start && d < reviewDateRange.start) return false;
      if (reviewDateRange.end && d > reviewDateRange.end) return false;
      return true;
    });
  }, [reviews, reviewDateRange]);
  const shownForms = contactForms.filter(f => (!reviewDateRange.start || contactDay(f) >= reviewDateRange.start) && (!reviewDateRange.end || contactDay(f) <= reviewDateRange.end));
  const totalCount = allReviews.length;
  const overallAvg = totalCount ? allReviews.reduce((s, r) => s + r.rating, 0) / totalCount : 0;
  const positive = allReviews.filter(isPositiveReview);
  const negative = allReviews.filter(isNegativeReview);
  const posAvg = positive.length ? positive.reduce((s, r) => s + r.rating, 0) / positive.length : 0;
  const negAvg = negative.length ? negative.reduce((s, r) => s + r.rating, 0) / negative.length : 0;

  const storeMap = useMemo(() => {
    const map = new Map();
    allReviews.forEach(r => {
      if (!map.has(r.code)) {
        const { name, matched } = resolveStoreName(r.code, r.rawLocation);
        map.set(r.code, { code: r.code, name, matched, reviews: [] });
      }
      map.get(r.code).reviews.push(r);
    });
    return map;
  }, [allReviews]);

  const bucketCounts = useMemo(() => countBuckets(negative), [negative]);
  const starCounts = useMemo(() => [5, 4, 3, 2, 1].map(n => ({ n, count: allReviews.filter(r => r.rating === n).length })), [allReviews]);
  const negNoNotes = negative.filter(r => !(reviewNotes?.[reviewKey(r)]?.length)).length;

  const storeRows = useMemo(() => {
    const sentimentMatcher = category
      ? r => isNegativeReview(r) && reviewMatchesCategory(r.message, category)
      : sentiment === 'pos' ? isPositiveReview
      : sentiment === 'neg' ? isNegativeReview
      : null;
    const matcher = (sentimentMatcher || mentionedOnly)
      ? r => (!sentimentMatcher || sentimentMatcher(r)) && (!mentionedOnly || reviewHasMention(r))
      : null;
    return Array.from(storeMap.values())
      .map(s => {
        const matching = matcher ? s.reviews.filter(matcher) : null;
        const avg = s.reviews.length ? s.reviews.reduce((a, r) => a + r.rating, 0) / s.reviews.length : 0;
        return {
          ...s, avg,
          negCount: s.reviews.filter(isNegativeReview).length,
          posCount: s.reviews.filter(isPositiveReview).length,
          noNotesCount: s.reviews.filter(r => !(reviewNotes?.[reviewKey(r)]?.length)).length,
          matchCount: matching ? matching.length : null,
          topIssues: topBuckets(s.reviews.filter(isNegativeReview), 3),
        };
      })
      .filter(s => !matcher || s.matchCount > 0);
  }, [storeMap, category, sentiment, mentionedOnly, reviewNotes, report]);

  const filteredStores = useMemo(() => {
    if (!query.trim()) return storeRows;
    const q = query.trim().toLowerCase();
    return storeRows.filter(s => s.name.toLowerCase().includes(q));
  }, [storeRows, query]);

  // Quick-reference "who got mentioned, how many times" — built for handing
  // out pins (one per mention), so it needs a per-employee count, not just
  // the per-store mention count `storeRows.matchCount` already tracks.
  // Respects the same category/sentiment narrowing as everywhere else in
  // this tab, so "pin list for negative reviews mentioning Cleanliness" works
  // too, not just the unfiltered "mentioned only" case.
  const pinListRows = useMemo(() => {
    const sentimentMatcher = category
      ? r => isNegativeReview(r) && reviewMatchesCategory(r.message, category)
      : sentiment === 'pos' ? isPositiveReview
      : sentiment === 'neg' ? isNegativeReview
      : null;
    return filteredStores
      .map(s => {
        const employeesForStore = employeesForCode(s.code);
        const counts = new Map();
        s.reviews
          .filter(r => !sentimentMatcher || sentimentMatcher(r))
          .forEach(r => {
            const name = detectEmployeeMention(r.message, employeesForStore);
            if (name) counts.set(name, (counts.get(name) || 0) + 1);
          });
        const employees = Array.from(counts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
        return { code: s.code, name: s.name, employees };
      })
      .filter(s => s.employees.length > 0);
  }, [filteredStores, category, sentiment, report]);

  const sortStores = arr => {
    const a2 = [...arr];
    if (sortBy === 'negative') a2.sort((a, b) => b.negCount - a.negCount);
    else if (sortBy === 'positive') a2.sort((a, b) => b.posCount - a.posCount);
    else if (sortBy === 'noNotes') a2.sort((a, b) => b.noNotesCount - a.noNotesCount);
    else a2.sort((a, b) => b.reviews.length - a.reviews.length);
    return a2;
  };

  const groups = useMemo(() => {
    if (viewMode !== 'dl') return null;
    return groupStoresByLeader(filteredStores).map(g => {
      const totalReviews = g.stores.reduce((s, st) => s + st.reviews.length, 0);
      const totalRating = g.stores.reduce((s, st) => s + st.reviews.reduce((a, r) => a + r.rating, 0), 0);
      return {
        ...g,
        totalReviews,
        avg: totalReviews ? totalRating / totalReviews : 0,
        neg: g.stores.reduce((s, st) => s + st.negCount, 0),
        pos: g.stores.reduce((s, st) => s + st.posCount, 0),
        noNotes: g.stores.reduce((s, st) => s + st.noNotesCount, 0),
      };
    });
  }, [filteredStores, viewMode]);

  const sortedGroups = useMemo(() => {
    if (!groups) return null;
    const g2 = [...groups];
    if (sortBy === 'negative') g2.sort((a, b) => b.neg - a.neg);
    else if (sortBy === 'positive') g2.sort((a, b) => b.pos - a.pos);
    else if (sortBy === 'noNotes') g2.sort((a, b) => b.noNotes - a.noNotes);
    else g2.sort((a, b) => b.totalReviews - a.totalReviews);
    return g2;
  }, [groups, sortBy]);

  const toggleStore = code => setExpandedStore(prev => ({ ...prev, [code]: !prev[code] }));
  const toggleLeader = name => setExpandedLeader(prev => ({ ...prev, [name]: !prev[name] }));
  const activeCat = category ? { label: bucketLabel(category), short: bucketShortLabel(category) } : null;

  // Same narrowing both the review list AND the export button use, so
  // whichever one the button appears next to (the collapsed store name or
  // the expanded list itself), the PDF always matches what's on screen.
  const getStoreReviewData = s => {
    const employeesForStore = employeesForCode(s.code);
    let reviewList = [...s.reviews].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
    if (category) reviewList = reviewList.filter(r => isNegativeReview(r) && reviewMatchesCategory(r.message, category));
    else if (sentiment === 'pos') reviewList = reviewList.filter(isPositiveReview);
    else if (sentiment === 'neg') reviewList = reviewList.filter(isNegativeReview);
    if (mentionedOnly) reviewList = reviewList.filter(r => !!detectEmployeeMention(r.message, employeesForStore));
    return { reviewList, employeesForStore };
  };

  const activeFilterLabels = () => {
    const filterLabels = [];
    if (category) filterLabels.push(`Category: ${activeCat.label} (negative only)`);
    else if (sentiment === 'pos') filterLabels.push('Positive (4–5★) only');
    else if (sentiment === 'neg') filterLabels.push('Negative (1–3★) only');
    if (mentionedOnly) filterLabels.push('Mentions an employee by name');
    return filterLabels;
  };

  // Prints exactly the Pin List on screen (same stores, search, and filters),
  // grouped by DL with each DL on their own pages.
  const exportPinListPDF = () => {
    const filterLabels = activeFilterLabels().filter(l => l !== 'Mentions an employee by name');
    if (query.trim()) filterLabels.push(`Store search: "${query.trim()}"`);
    exportPinListToPDF({ groups: groupStoresByLeader(pinListRows), dateRange: reviewDateRange, filterLabels }).catch(err => {
      console.error('Pin List PDF export failed', err);
      alert('Could not generate the PDF. Please try again.');
    });
  };

  const exportStoreReviewsPDF = s => {
    const { reviewList, employeesForStore } = getStoreReviewData(s);
    const filterLabels = activeFilterLabels();
    exportReviewsToPDF({
      storeName: s.name,
      dateRange: reviewDateRange,
      filterLabels,
      reviews: reviewList.map(r => ({
        ...r,
        employeeMatch: detectEmployeeMention(r.message, employeesForStore),
        notes: reviewNotes?.[reviewKey(r)] || [],
      })),
    }).catch(err => {
      console.error('PDF export failed', err);
      alert('Could not generate the PDF. Please try again.');
    });
  };

  // Sits right next to a store's name (card header or table row) so it's
  // reachable without expanding that store's review list first — the user
  // asked for it "next to the store names," not tucked inside the list.
  // `stopPropagation` keeps a click here from also toggling the
  // expand/collapse the name sits inside.
  const ExportReviewsButton = ({ s }) => {
    if (!canExportReviews) return null;
    const count = getStoreReviewData(s).reviewList.length;
    return (
      <button
        type="button" className="review-export-btn"
        onClick={e => { e.stopPropagation(); exportStoreReviewsPDF(s); }}
        disabled={!count}
        title={`Export ${count} review${count !== 1 ? 's' : ''} for ${s.name} to a PDF`}
      >
        ⬇ Export PDF
      </button>
    );
  };

  const renderReviewList = s => {
    const { reviewList, employeesForStore } = getStoreReviewData(s);
    const forms = category || sentiment || mentionedOnly ? [] : shownForms.filter(f => f.code === s.code);
    const items = [...reviewList.map(r => ({ r, day: (r.postedAt || '').slice(0, 10) })), ...forms.map(f => ({ f, day: contactDay(f) }))];
    if (forms.length) items.sort((a, b) => b.day.localeCompare(a.day));
    return (
      <div className="dl-store-table review-list">
        {items.map(({ r, f }, i) => f ? <ContactUsCard key={f.id} form={f} /> : (
          <ReviewCard
            key={i} review={r} employeeMatch={detectEmployeeMention(r.message, employeesForStore)}
            notes={reviewNotes?.[reviewKey(r)]} onAddNote={onAddReviewNote}
            goldComb={!!goldCombs?.[reviewKey(r)]} onToggleGoldComb={onToggleGoldComb ? () => onToggleGoldComb(reviewKey(r)) : undefined}
          />
        ))}
        {!items.length && <p className="empty-note" style={{ padding: '12px' }}>No reviews to show here.</p>}
      </div>
    );
  };

  // Flat "List Stores" view — one card per store
  const renderStoreCard = s => {
    const isOpen = !!expandedStore[s.code];
    return (
      <div key={s.code} className="dl-card">
        {/* A real <button> here (not this outer div) can't nest the export
            button below without invalid button-in-button HTML, so this head
            is a div acting as a button (role/tabIndex/onKeyDown) instead. */}
        <div className="dl-card-head" role="button" tabIndex={0} onClick={() => toggleStore(s.code)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleStore(s.code); } }}>
          <div className="dl-card-name-wrap">
            <span className={`dl-chevron ${isOpen ? 'dl-chevron--open' : ''}`}>▸</span>
            <span className="dl-card-name">{s.name}</span>
            <ExportReviewsButton s={s} />
            {!s.matched && <span className="store-unmatched-flag">⚠ unrecognized code {s.code}</span>}
            <span className="dl-card-count">{s.reviews.length} review{s.reviews.length !== 1 ? 's' : ''} ({s.negCount} neg · {s.posCount} pos)</span>
          </div>
          <div className="dl-card-stats">
            <div className="dl-stat"><span className="dl-stat-label">Avg Rating</span><span className={`dl-stat-value ${ratingClass(s.avg)}`}>{s.avg.toFixed(2)}★</span></div>
            <div className="dl-stat"><span className="dl-stat-label">Negative (1–3★)</span><span className="dl-stat-value">{s.negCount}</span></div>
            <div className="dl-stat"><span className="dl-stat-label">Positive (4–5★)</span><span className="dl-stat-value">{s.posCount}</span></div>
            <div className="dl-stat"><span className="dl-stat-label">No Notes</span><span className="dl-stat-value">{s.noNotesCount}</span></div>
            {category && <div className="dl-stat"><span className="dl-stat-label">{activeCat.short}</span><span className="dl-stat-value">{s.matchCount}</span></div>}
          </div>
          {s.topIssues.length > 0 && (
            <div className="rv-store-issues">
              <span className="rv-store-issues-label">Top issues</span>
              {s.topIssues.map(t => <span key={t.key} className="rv-tag" style={{ '--tag': t.color }}>{t.label} · {t.count}</span>)}
            </div>
          )}
        </div>
        {isOpen && renderReviewList(s)}
      </div>
    );
  };

  // "By DL" view — leader card (rolled-up totals) expands to a table of
  // stores, and each store row expands further into its review list —
  // same two-level pattern as the DL tab.
  const renderLeaderCard = g => {
    const isOpen = !!expandedLeader[g.leaderName];
    const sortedStores = sortStores(g.stores);
    return (
      <div key={g.leaderName} className="dl-card">
        <button className="dl-card-head" onClick={() => toggleLeader(g.leaderName)}>
          <div className="dl-card-name-wrap">
            <span className={`dl-chevron ${isOpen ? 'dl-chevron--open' : ''}`}>▸</span>
            <span className="dl-card-name">{g.leaderName}</span>
            <span className="dl-card-count">{g.role} · {g.stores.length} store{g.stores.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="dl-card-stats">
            <div className="dl-stat"><span className="dl-stat-label">Avg Rating</span><span className={`dl-stat-value ${ratingClass(g.avg)}`}>{g.avg.toFixed(2)}★</span></div>
            <div className="dl-stat"><span className="dl-stat-label">Negative (1–3★)</span><span className="dl-stat-value">{g.neg}</span></div>
            <div className="dl-stat"><span className="dl-stat-label">Positive (4–5★)</span><span className="dl-stat-value">{g.pos}</span></div>
            <div className="dl-stat"><span className="dl-stat-label">No Notes</span><span className="dl-stat-value">{g.noNotes}</span></div>
          </div>
        </button>
        {isOpen && (
          <div className="ledger-scroll dl-store-table">
            <table className="ledger-table">
              <thead>
                <tr><th className="ledger-name-col">Store</th><th>Reviews</th><th>Negative</th><th>Positive</th><th>No Notes</th><th>Avg Rating</th></tr>
              </thead>
              <tbody>
                {sortedStores.map(s => {
                  const isStoreOpen = !!expandedStore[s.code];
                  return (
                    <React.Fragment key={s.code}>
                      <tr className="store-row-clickable" onClick={() => toggleStore(s.code)}>
                        <td className="ledger-name-col">
                          <span className={`mini-chevron ${isStoreOpen ? 'mini-chevron--open' : ''}`}>▸</span> {s.name}
                          <ExportReviewsButton s={s} />
                          {!s.matched && <span className="store-unmatched-flag"> ⚠</span>}
                        </td>
                        <td>{s.reviews.length}</td>
                        <td>{s.negCount}</td>
                        <td>{s.posCount}</td>
                        <td>{s.noNotesCount}</td>
                        <td className={ratingClass(s.avg)}>{s.avg.toFixed(2)}★</td>
                      </tr>
                      {isStoreOpen && (
                        <tr className="store-expand-row">
                          <td colSpan={6}>{renderReviewList(s)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="tab-content reviews-tab">
      <ReviewDateRangeBar
        start={reviewDateRange.start} end={reviewDateRange.end}
        onChange={(s, e) => setReviewDateRange({ start: s, end: e })}
      />

      <div className="view-toggle" style={{ alignSelf: 'flex-start' }} role="group" aria-label="What to show">
        <button type="button" className={`view-toggle-btn ${contactOnly ? '' : 'active'}`} aria-pressed={!contactOnly} onClick={() => setContactOnly(false)}>Reviews</button>
        <button type="button" className={`view-toggle-btn cu-filter ${contactOnly ? 'active' : ''}`} aria-pressed={contactOnly} onClick={() => setContactOnly(true)}>✉ Contact Us ({shownForms.length})</button>
      </div>

      {contactOnly ? (() => {
        const q = query.trim().toLowerCase();
        const forms = shownForms.filter(f => !q || resolveStoreName(f.code).name.toLowerCase().includes(q));
        return (
          <>
            <p className="section-hint">Messages guests sent through the Contact Us form on supercuts.com. They have no star rating, so they don’t count in the ratings or review totals.</p>
            <SearchBox value={query} onChange={onQuery} placeholder="Search stores…" />
            <div className="review-list">
              {forms.map(f => <ContactUsCard key={f.id} form={f} showStore />)}
              {!forms.length && <p className="empty-note">No Contact Us messages here.</p>}
            </div>
          </>
        );
      })() : (<>
      <div className="rv-top">
        <div className="rv-score">
          <p className="rv-score-label">Overall rating</p>
          <p className={`rv-score-value ${ratingClass(overallAvg)}`}>{overallAvg.toFixed(2)}<span>★</span></p>
          <p className="rv-score-sub">{totalCount.toLocaleString()} review{totalCount !== 1 ? 's' : ''}</p>
          <div className="rv-stars">
            {starCounts.map(s => (
              <div key={s.n} className="rv-star-row">
                <span className="rv-star-n">{s.n}★</span>
                <span className="rv-star-track"><span className={`rv-star-fill rv-star-fill--${s.n >= 4 ? 'pos' : s.n === 3 ? 'neu' : 'neg'}`} style={{ width: `${totalCount ? (s.count / totalCount) * 100 : 0}%` }} /></span>
                <span className="rv-star-count">{s.count.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rv-kpis">
          <button className={`rv-kpi rv-kpi--pos ${sentiment === 'pos' ? 'rv-kpi--active' : ''}`} onClick={() => selectSentiment('pos')}>
            <span className="rv-kpi-label">Positive (4–5★)</span>
            <span className="rv-kpi-value">{positive.length.toLocaleString()}</span>
            <span className="rv-kpi-sub">{totalCount ? Math.round((positive.length / totalCount) * 100) : 0}% of reviews · {posAvg.toFixed(2)}★ avg</span>
          </button>
          <button className={`rv-kpi rv-kpi--neg ${sentiment === 'neg' ? 'rv-kpi--active' : ''}`} onClick={() => selectSentiment('neg')}>
            <span className="rv-kpi-label">Negative (1–3★)</span>
            <span className="rv-kpi-value">{negative.length.toLocaleString()}</span>
            <span className="rv-kpi-sub">{totalCount ? Math.round((negative.length / totalCount) * 100) : 0}% of reviews · {negAvg.toFixed(2)}★ avg</span>
          </button>
          <div className="rv-kpi rv-kpi--plain">
            <span className="rv-kpi-label">Negative, no follow-up note</span>
            <span className="rv-kpi-value">{negNoNotes.toLocaleString()}</span>
            <span className="rv-kpi-sub">of {negative.length.toLocaleString()} negative</span>
          </div>
          <div className="rv-kpi rv-kpi--plain">
            <span className="rv-kpi-label">Stores with reviews</span>
            <span className="rv-kpi-value">{storeMap.size}</span>
            <span className="rv-kpi-sub">in this date range</span>
          </div>
        </div>
      </div>

      <section className="rv-breakdown">
        <div className="rv-breakdown-head">
          <div>
            <h3 className="rv-breakdown-title">What negative reviews are about</h3>
            <p className="rv-breakdown-sub">{negative.length.toLocaleString()} negative (1–3★) reviews. Tap a group or a bucket to see those reviews by store. A review can land in more than one bucket.</p>
          </div>
        </div>
        <div className="rv-groups">
          {REVIEW_GROUPS.map(g => {
            const gCount = bucketCounts.groups[g.key] || 0;
            if (g.key === 'other' && !gCount) return null;
            const maxB = Math.max(1, ...g.buckets.map(b => bucketCounts.buckets[b.key] || 0));
            return (
              <div key={g.key} className={`rv-group ${category === g.key ? 'rv-group--active' : ''}`} style={{ '--grp': g.color }}>
                <button type="button" className="rv-group-head" onClick={() => selectCategory(g.key)} disabled={!gCount}>
                  <span className="rv-group-name">{g.label}</span>
                  <span className="rv-group-count">{gCount}</span>
                  <span className="rv-group-pct">{negative.length ? Math.round((gCount / negative.length) * 100) : 0}%</span>
                </button>
                <div className="rv-buckets">
                  {g.buckets.map(b => {
                    const n = bucketCounts.buckets[b.key] || 0;
                    return (
                      <button type="button" key={b.key} className={`rv-bucket ${category === b.key ? 'rv-bucket--active' : ''}`} onClick={() => selectCategory(b.key)} disabled={!n}>
                        <span className="rv-bucket-label">{b.label}</span>
                        <span className="rv-bucket-bar"><span style={{ width: `${(n / maxB) * 100}%` }} /></span>
                        <span className="rv-bucket-count">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {(bucketCounts.unsorted > 0 || bucketCounts.noText > 0) && (
          <div className="rv-extra">
            {bucketCounts.unsorted > 0 && (
              <button type="button" className={`rv-extra-btn ${category === UNSORTED_KEY ? 'rv-extra-btn--active' : ''}`} onClick={() => selectCategory(UNSORTED_KEY)}>
                Didn't fit a bucket <b>{bucketCounts.unsorted}</b>
              </button>
            )}
            {bucketCounts.noText > 0 && (
              <button type="button" className={`rv-extra-btn ${category === NO_TEXT_KEY ? 'rv-extra-btn--active' : ''}`} onClick={() => selectCategory(NO_TEXT_KEY)}>
                Stars only, no written review <b>{bucketCounts.noText}</b>
              </button>
            )}
          </div>
        )}
      </section>

      {(category || sentiment) && (
        <div className="rv-filter-bar">
          <span>Showing: <b>{category ? `${activeCat.label} (negative only)` : sentiment === 'pos' ? 'Positive (4–5★) reviews' : 'Negative (1–3★) reviews'}</b></span>
          <button type="button" className="rv-filter-clear" onClick={() => { setCategory(null); setSentiment(null); }}>✕ Clear</button>
        </div>
      )}

      <div className="view-toggle" style={{ alignSelf: 'flex-start' }}>
        <button
          className={`view-toggle-btn ${mentionedOnly ? 'active' : ''}`}
          onClick={() => setMentionedOnly(v => {
            const next = !v;
            if (!next) setPinListView(false); // no reason to stay in Pin List once mentions aren't filtered
            return next;
          })}
        >
          {mentionedOnly ? '✓ ' : ''}Only reviews mentioning an employee by name
        </button>
        {mentionedOnly && (
          <button className={`view-toggle-btn ${pinListView ? 'active' : ''}`} onClick={() => setPinListView(v => !v)}>
            📌 {pinListView ? '✓ ' : ''}Pin List (store → employee → mention count)
          </button>
        )}
      </div>

      {mentionedOnly && pinListView ? (
        <>
          <p className="section-hint">Quick reference for handing out pins — one mention, one pin. Respects the sentiment/category filters above.</p>
          <SearchBox value={query} onChange={onQuery} placeholder="Search stores…" />
          {canExportReviews && (
            <button type="button" className="review-export-btn" style={{ alignSelf: 'flex-start' }} onClick={exportPinListPDF} disabled={!pinListRows.length}>
              ⬇ Export Pin List PDF (to print)
            </button>
          )}
          <div className="dl-list">
            {pinListRows.map(s => (
              <div key={s.code} className="dl-card">
                <div className="dl-card-head" style={{ cursor: 'default' }}>
                  <div className="dl-card-name-wrap">
                    <span className="dl-card-name">{s.name}</span>
                    <span className="dl-card-count">{s.employees.reduce((sum, e) => sum + e.count, 0)} mention{s.employees.reduce((sum, e) => sum + e.count, 0) !== 1 ? 's' : ''}</span>
                  </div>
                </div>
                <div className="ledger-scroll dl-store-table">
                  <table className="ledger-table">
                    <thead><tr><th className="ledger-name-col">Employee</th><th>Mentions</th></tr></thead>
                    <tbody>
                      {s.employees.map(e => (
                        <tr key={e.name}>
                          <td className="ledger-name-col">{e.name}<FocusTag name={e.name} /></td>
                          <td>{e.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
            {!pinListRows.length && <p className="empty-note" style={{ textAlign: 'center' }}>No mentions match.</p>}
          </div>
        </>
      ) : (
        <>
          <SearchBox value={query} onChange={onQuery} placeholder="Search stores…" />
          <div className="ledger-head-row">
            <div className="view-toggle">
              <button className={`view-toggle-btn ${viewMode === 'flat' ? 'active' : ''}`} onClick={() => setViewMode('flat')}>List Stores</button>
              <button className={`view-toggle-btn ${viewMode === 'dl' ? 'active' : ''}`} onClick={() => setViewMode('dl')}>By DL</button>
            </div>
            <select className="sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
              {REVIEW_SORT_OPTIONS.map(o => <option key={o.key} value={o.key}>Sort: {o.label}</option>)}
            </select>
          </div>

          {viewMode === 'flat' && (
            <div className="dl-list">
              {sortStores(filteredStores).map(renderStoreCard)}
              {!filteredStores.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match.</p>}
            </div>
          )}
          {viewMode === 'dl' && (
            <div className="dl-list">
              {sortedGroups.map(renderLeaderCard)}
              {!sortedGroups.length && <p className="empty-note" style={{ textAlign: 'center' }}>No stores match.</p>}
            </div>
          )}
        </>
      )}
      </>)}
    </div>
  );
}

// ─── Historical Import tab ──────────────────────────────────────────────────
function historySummary(history) {
  const records = Object.values(history || {});
  if (!records.length) return null;
  const stores = new Set(records.map(r => r.code));
  const dates = records.map(r => r.date).sort();
  const sum = key => records.reduce((s, r) => s + (r[key] || 0), 0);
  return {
    dayCount: records.length,
    storeCount: stores.size,
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
    totalService: sum('service'),
    totalRetail: sum('retail'),
    totalColor: sum('color'),
    totalHours: sum('hours'),
    missingHours: records.filter(r => r.hours == null).length,
    missingSales: records.filter(r => r.service == null).length,
  };
}

function historyByStore(history) {
  const records = Object.values(history || {});
  const byCode = new Map();
  records.forEach(r => {
    if (!byCode.has(r.code)) byCode.set(r.code, { code: r.code, service: 0, retail: 0, color: 0, hours: 0, days: 0 });
    const s = byCode.get(r.code);
    s.service += r.service || 0;
    s.retail += r.retail || 0;
    s.color += r.color || 0;
    s.hours += r.hours || 0;
    s.days += 1;
  });
  return Array.from(byCode.values())
    .map(s => ({ ...s, name: STORE_CODE_TO_NAME[s.code] || null }))
    .sort((a, b) => b.retail - a.retail);
}

// For every calendar day in the covered range, is there ANY record at all
// (any store)? Grouped by month, so a partially-missed file jumps out
// immediately as "24/28 days" instead of just a mysteriously low total.
function historyMonthCoverage(history) {
  const records = Object.values(history || {});
  if (!records.length) return [];
  const dateSet = new Set(records.map(r => r.date));
  const dates = Array.from(dateSet).sort();
  const start = new Date(dates[0] + 'T00:00:00');
  const end = new Date(dates[dates.length - 1] + 'T00:00:00');

  const monthMap = new Map();
  const cur = new Date(start);
  while (cur <= end) {
    const monthKey = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`;
    const iso = cur.toISOString().slice(0, 10);
    if (!monthMap.has(monthKey)) monthMap.set(monthKey, { expected: 0, present: 0 });
    const rec = monthMap.get(monthKey);
    rec.expected += 1;
    if (dateSet.has(iso)) rec.present += 1;
    cur.setDate(cur.getDate() + 1);
  }
  return Array.from(monthMap.entries())
    .map(([month, v]) => ({ month, ...v, missing: v.expected - v.present }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

// ─── Loss Prevention tab (owner only) ──────────────────────────────────────
// Items to review, not conclusions. Data and rules live in
// src/lossPrevention.js; Sales-Accrual/Attendance detail is captured from
// Setup → Historical Import, Register Closure is uploaded here.
const lpStoreName = code => STORE_CODE_TO_NAME[code] || `Store ${code}`;
const lpPct = r => `${Math.round(r * 100)}%`;

function LpSection({ title, hint, count, children }) {
  return (
    <details className="lp-section">
      <summary><span className="lp-section-title">{title}</span><span className="lp-section-count">{count}</span></summary>
      {hint && <p className="section-hint">{hint}</p>}
      <div className="ledger-scroll">{children}</div>
    </details>
  );
}

function LpEventTable({ groups, columns }) {
  if (!groups.length) return <p className="empty-note">Nothing in this date range.</p>;
  return (
    <table className="ledger-table lp-table">
      <thead><tr><th>Person</th><th>Store</th>{columns.map(c => <th key={c.label}>{c.label}</th>)}</tr></thead>
      <tbody>
        {groups.flatMap(g => g.items.map((e, i) => (
          <tr key={`${g.key}-${i}`} className={i === 0 ? 'lp-group-start' : ''}>
            <td>{i === 0 ? `${g.name} (${g.items.length})` : ''}</td>
            <td>{i === 0 ? lpStoreName(g.code) : ''}</td>
            {columns.map(c => <td key={c.label}>{c.render(e)}</td>)}
          </tr>
        )))}
      </tbody>
    </table>
  );
}

function LpPeopleView({ lpData, lpStatus, onImportRegister, onGoToHistoryImport }) {
  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const fallback = useMemo(() => lpDefaultRange(lpData, todayISO), [lpData, todayISO]);
  const [range, setRange] = useState({ start: null, end: null });
  const start = range.start || fallback?.start;
  const end = range.end || fallback?.end;
  const a = useMemo(() => (start && end ? analyzeLp(lpData, start, end, todayISO) : null), [lpData, start, end, todayISO]);
  const [uploading, setUploading] = useState(false);
  const [log, setLog] = useState([]);
  const handleRegisterFiles = async files => {
    setUploading(true);
    try { setLog(await onImportRegister(files)); } catch (err) { setLog([`✗ Unexpected error: ${err.message}`]); } finally { setUploading(false); }
  };
  const d = iso => fmtDateShortLp(iso);

  return (
    <div className="lp-people">
      <p className="section-hint">
        Only you can see this tab. Everything here is an <strong>item to review</strong>, found by comparing people to
        their peers and to the rules in <code>src/lossPrevention.js</code>. A flag is a reason to look closer, not proof.
      </p>
      {lpStatus.error && <p className="empty-note lp-error">Couldn't load loss prevention data: {lpStatus.error}</p>}

      <div className="history-upload-row">
        <label className={`upload-slot history-upload-slot ${uploading ? 'upload-slot--filled' : ''}`}>
          <input type="file" accept=".xlsx,.xls,.csv" multiple style={{ display: 'none' }}
            onChange={e => { const files = Array.from(e.target.files); if (files.length) handleRegisterFiles(files); e.target.value = ''; }} />
          <div className="upload-slot-icon">{uploading ? <span className="spinner small" /> : '💵'}</div>
          <div className="upload-slot-body">
            <p className="upload-slot-title">Register Closure Files</p>
            <p className="upload-slot-hint">The "Register Closure" report. Re-uploading a range replaces those days.</p>
          </div>
        </label>
        <button type="button" className="upload-slot history-upload-slot lp-howto" onClick={onGoToHistoryImport}>
          <div className="upload-slot-icon">📥</div>
          <div className="upload-slot-body">
            <p className="upload-slot-title">Sales-Accrual &amp; Attendance</p>
            <p className="upload-slot-hint">Upload in Setup → Historical Import as usual. Files with the newer columns (Payment Type, Guest Name, Closed By, Serviced Hours…) feed this tab automatically.</p>
          </div>
        </button>
      </div>
      {log.length > 0 && (
        <div className="history-log">
          {log.map((line, i) => <p key={i} className={`history-log-line ${line.startsWith('✗') ? 'history-log-line--error' : ''}`}>{line}</p>)}
        </div>
      )}

      {!a ? (
        <p className="empty-note">{lpStatus.loaded ? 'No loss prevention data yet. Upload a Register Closure file above, or Sales-Accrual/Attendance files with the newer columns in Historical Import.' : 'Loading…'}</p>
      ) : (
        <>
          <DateRangeBar start={start} end={end} onChange={(s, e) => setRange({ start: s, end: e })} />
          <p className="section-hint">
            Data in this range: {a.coverage.salesDays} day{a.coverage.salesDays === 1 ? '' : 's'} of sales detail,
            {' '}{a.coverage.attDays} of attendance, {a.coverage.regDays} of register closures.
            {a.coverage.salesDays < 28 && ' Cash share and loyalty rates mean more over a month or longer.'}
          </p>

          <div className="lp-review">
            <p className="section-label">🔎 Review list ({a.review.length})</p>
            <p className="section-hint">Everyone who tripped at least one check, most checks first.</p>
            {a.review.length ? (
              <div className="ledger-scroll">
                <table className="ledger-table lp-table">
                  <thead><tr><th>Person</th><th>Store</th><th>Checks</th><th>What to look at</th></tr></thead>
                  <tbody>
                    {a.review.map(p => (
                      <tr key={p.key} className={p.flags.length > 1 ? 'lp-multi' : ''}>
                        <td>{p.name}<FocusTag name={p.name} /></td><td>{lpStoreName(p.code)}</td><td>{p.flags.length}</td>
                        <td className="lp-flags">{p.flags.map(f => <span key={f} className="lp-chip">{f}</span>)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="empty-note">Nobody tripped a check in this date range.</p>}
          </div>

          <LpSection title="$0 services" count={a.zero.reduce((s, g) => s + g.items.length, 0)}
            hint={`Services rung at $0. Blank "Discount" means no reason was recorded. Flags at ${LP_RULES.zeroMin}+ per person.`}>
            <LpEventTable groups={a.zero} columns={[
              { label: 'Date', render: e => d(e.date) }, { label: 'Invoice', render: e => e.inv },
              { label: 'Service', render: e => e.i }, { label: 'Discount', render: e => e.dn || '—' },
            ]} />
          </LpSection>

          <LpSection title="Rung under list price" count={a.below.reduce((s, g) => s + g.items.length, 0)}
            hint={`Lines rung for less than list price minus any discount. Flags at $${LP_RULES.priceBelowAmt}+ per person. Needs the Price column.`}>
            <LpEventTable groups={a.below} columns={[
              { label: 'Date', render: e => d(e.date) }, { label: 'Invoice', render: e => e.inv }, { label: 'Item', render: e => e.i },
              { label: 'List', render: e => fmtRate(e.l) }, { label: 'Rung', render: e => fmtRate(e.a) }, { label: 'Discount', render: e => e.dn || '—' },
            ]} />
          </LpSection>

          <LpSection title="Employee discount on non-staff" count={a.empDisc.reduce((s, g) => s + g.items.length, 0)}
            hint={`The employee discount used on a guest whose name doesn't match anyone on staff. Some may be family. Flags at ${LP_RULES.empDiscNonStaffMin}+ per person.`}>
            <LpEventTable groups={a.empDisc} columns={[
              { label: 'Date', render: e => d(e.date) }, { label: 'Invoice', render: e => e.inv },
              { label: 'Guest', render: e => e.g }, { label: 'Discount', render: e => fmtRate(e.a) },
            ]} />
          </LpSection>

          <LpSection title="Refunds" count={a.refunds.reduce((s, g) => s + g.items.length, 0)}
            hint={`Flags at ${LP_RULES.refundMin}+ refunds per person, or any cash refund.`}>
            <LpEventTable groups={a.refunds} columns={[
              { label: 'Date', render: e => d(e.date) }, { label: 'Invoice', render: e => e.inv }, { label: 'Item', render: e => e.i },
              { label: 'Amount', render: e => fmtRate(e.a) }, { label: 'Paid by', render: e => e.pay || '—' }, { label: 'Reason', render: e => e.why || '—' },
            ]} />
          </LpSection>

          <LpSection title="Loyalty point redemptions" count={a.loyalty.filter(x => x.flagged).length}
            hint={`Share of each person's closed tickets that redeemed loyalty points. Company: ${lpPct(a.coLoyalRate)}. Flags at ${LP_RULES.loyaltyRateX}× that, for people who closed ${LP_RULES.loyaltyMinClosed}+ tickets.`}>
            <table className="ledger-table lp-table">
              <thead><tr><th>Person</th><th>Store</th><th>Tickets closed</th><th>With loyalty</th><th>Rate</th></tr></thead>
              <tbody>{a.loyalty.slice(0, 25).map(x => (
                <tr key={`${x.name}|${x.code}`} className={x.flagged ? 'lp-multi' : ''}><td>{x.name}<FocusTag name={x.name} /></td><td>{lpStoreName(x.code)}</td><td>{x.t}</td><td>{x.l}</td><td>{lpPct(x.rate)}</td></tr>
              ))}</tbody>
            </table>
          </LpSection>

          <LpSection title="Cash share vs store" count={a.cash.filter(x => x.flagged).length}
            hint={`Share of each stylist's tickets paid fully in cash, next to their own store's share. Company: ${lpPct(a.coCashRate)}. Flags at ${LP_RULES.cashShareX}× the store, for stylists with ${LP_RULES.cashMinTickets}+ tickets.`}>
            <table className="ledger-table lp-table">
              <thead><tr><th>Stylist</th><th>Store</th><th>Tickets</th><th>Cash</th><th>Their share</th><th>Store share</th></tr></thead>
              <tbody>{a.cash.slice(0, 25).map(x => (
                <tr key={`${x.name}|${x.code}`} className={x.flagged ? 'lp-multi' : ''}><td>{x.name}<FocusTag name={x.name} /></td><td>{lpStoreName(x.code)}</td><td>{x.t}</td><td>{x.c}</td><td>{lpPct(x.rate)}</td><td>{lpPct(x.storeRate)}</td></tr>
              ))}</tbody>
            </table>
          </LpSection>

          <LpSection title="Register closures" count={a.register.filter(x => x.short >= LP_RULES.regShortMin || x.vague >= LP_RULES.regVagueMin).length}
            hint={`By who submitted the closure. "Short" counts closures off by $${LP_RULES.regShortAmt}+. "No real reason" is an adjustment explained as ".", "?", "idk", "na" or blank. Flags at ${LP_RULES.regShortMin}+ short or ${LP_RULES.regVagueMin}+ no-reason.`}>
            <table className="ledger-table lp-table">
              <thead><tr><th>Submitted by</th><th>Store</th><th>Closures</th><th>Short</th><th>Short $</th><th>No real reason</th><th>Cash paid out</th></tr></thead>
              <tbody>{a.register.filter(x => x.short || x.vague).slice(0, 40).map(x => (
                <tr key={x.key} className={x.short >= LP_RULES.regShortMin || x.vague >= LP_RULES.regVagueMin ? 'lp-multi' : ''}>
                  <td>{x.name}<FocusTag name={x.name} /></td><td>{lpStoreName(x.code)}</td><td>{x.closures}</td><td>{x.short}</td><td>{fmtRate(Math.abs(x.shortAmt))}</td><td>{x.vague}</td><td>{fmtRate(x.paid)}</td>
                </tr>
              ))}</tbody>
            </table>
            {a.bigAdj.length > 0 && (
              <>
                <p className="section-hint">Single adjustments of ${LP_RULES.regBigAdj}+ (either way):</p>
                <table className="ledger-table lp-table">
                  <thead><tr><th>Date</th><th>Store</th><th>Submitted by</th><th>Adjustment</th><th>Reason given</th></tr></thead>
                  <tbody>{a.bigAdj.slice(0, 40).map((x, i) => (
                    <tr key={i}><td>{d(x.date)}</td><td>{lpStoreName(x.code)}</td><td>{x.by}</td><td>{fmtRate(x.adj)}</td><td className="lp-reason">{x.reason || '—'}</td></tr>
                  ))}</tbody>
                </table>
              </>
            )}
          </LpSection>

          <LpSection title="Services started, then deleted, no sale" count={(a.startedDeleted || []).filter(x => x.real >= LP_RULES.startedDeletedMin).length}
            hint={`From the Appointments report: a service was started (it has an actual start time), then the appointment was deleted, and that guest has no sale at that store that day. Listed under who deleted it. 0-minute ones are often a mis-tap; flags at ${LP_RULES.startedDeletedMin}+ that ran ${LP_RULES.startedDeletedMins}+ minutes.${a.coverage.apptDays ? '' : ' Upload the Appointments report on the Scheduling tab to fill this in.'}`}>
            <LpEventTable groups={a.startedDeleted || []} columns={[
              { label: 'Date', render: e => d(e.date) }, { label: 'Stylist', render: e => e.sty || '—' }, { label: 'Service', render: e => e.svc || '—' },
              { label: 'Started', render: e => (e.startAt != null ? `${(Math.floor(e.startAt / 60) % 12) || 12}:${String(e.startAt % 60).padStart(2, '0')} ${e.startAt < 720 ? 'AM' : 'PM'}` : '—') },
              { label: 'Minutes', render: e => e.mins },
            ]} />
          </LpSection>

          <LpSection title="Clocked in with no tickets" count={a.idle.filter(x => x.days.length >= LP_RULES.idleDaysMin).length}
            hint={`Stylist-days clocked ${LP_RULES.idleHours}+ hours with zero tickets and zero serviced hours (today is skipped). Training or front-desk days are legitimate reasons. Flags at ${LP_RULES.idleDaysMin}+ days.`}>
            <LpEventTable groups={a.idle.map(x => ({ ...x, items: x.days }))} columns={[
              { label: 'Date', render: e => d(e.date) }, { label: 'Hours clocked', render: e => fmtNum(e.hrs, 2) },
            ]} />
          </LpSection>

          <LpSection title="Missed punches" count={a.missed.filter(x => x.count >= LP_RULES.missedPunchMin).length}
            hint={`Missed check-ins plus missed checkouts. Each one gets hand-entered later. Flags at ${LP_RULES.missedPunchMin}+.`}>
            <table className="ledger-table lp-table">
              <thead><tr><th>Person</th><th>Store</th><th>Missed punches</th></tr></thead>
              <tbody>{a.missed.slice(0, 40).map(x => (
                <tr key={x.key} className={x.count >= LP_RULES.missedPunchMin ? 'lp-multi' : ''}><td>{x.name}<FocusTag name={x.name} /></td><td>{lpStoreName(x.code)}</td><td>{x.count}</td></tr>
              ))}</tbody>
            </table>
          </LpSection>
        </>
      )}
    </div>
  );
}

// ─── Loss Prevention → Product Orders (src/productOrders.js) ──────────────
// Vendor order emails (CosmoProf, Gmail label SC-ProductOrders) held to each
// store's Budgets-tab budget for the half-month the order was placed in.
// Layout redone 2026-12-01 (user: "so much red, numbers spread apart"): red
// is kept for over budget and the 🚨 tools superflag only; flags are short
// grey tags (full sentences when the row is tapped).
const ORDER_KIND_LABEL = { product: 'Product', color: 'Color', other: 'Not product/color' };
function OrderBudgetCell({ spent, budget }) {
  if (budget == null || !(budget > 0)) {
    return <div className="po-cell"><span className="po-amt">{fmt$(spent)}</span><span className="po-of">{budget == null ? 'no budget' : '$0 budget'}</span></div>;
  }
  const pct = spent / budget;
  const cls = pct > ORDER_RULES.overPct ? 'over' : pct < ORDER_RULES.underPct ? 'under' : 'ok';
  return (
    <div className="po-cell">
      <span className="po-amt">{fmt$(spent)}</span>
      <span className="po-of">of {fmt$(budget)}</span>
      <span className={`po-pct po-${cls}`}>{lpPct(pct)}</span>
      <span className="po-bar"><i className={`po-${cls}`} style={{ width: `${Math.min(100, pct * 100)}%` }} /></span>
    </div>
  );
}
// Short tags for a store/half-month row (row.flags has the full sentences).
function orderTags(r) {
  const t = [];
  if (r.toolLines.length) t.push({ cls: 'super', text: `🚨 Tools ${fmt$(r.tools)}` });
  const chk = (spent, budget, label) => {
    if (!(budget > 0)) return;
    if (spent > budget * ORDER_RULES.overPct) t.push({ cls: 'over', text: `${label} over` });
    else if (r.periodOver && spent < budget * ORDER_RULES.underPct) t.push({ cls: '', text: `${label} under` });
  };
  chk(r.product, r.retailBudget, 'Product');
  chk(r.color, r.supplyBudget, 'Color');
  const mix = r.flags.find(f => f.startsWith('Too much'));
  if (mix) t.push({ cls: '', text: mix.split(':')[0] });
  if (r.notSoldLines.length) t.push({ cls: '', text: `${r.notSoldLines.length} not usually sold` });
  if (r.otherLines.length) t.push({ cls: '', text: `${r.otherLines.length} other item${r.otherLines.length === 1 ? '' : 's'}` });
  if (r.retailBudget == null) t.push({ cls: '', text: 'No budget' });
  return t;
}
function OrderLinesTable({ lines }) {
  if (!lines.length) return <p className="empty-note">Nothing in this date range.</p>;
  return (
    <table className="ledger-table lp-table po-lines">
      <thead><tr><th>Date</th><th>Store</th><th>Item</th><th className="po-r">Qty</th><th className="po-r">Amount</th></tr></thead>
      <tbody>{lines.map((l, i) => (
        <tr key={i}>
          <td>{fmtDateShortLp(l.date)}</td><td>{lpStoreName(l.code)}</td>
          <td>{l.brand && <span className="lp-muted">{l.brand} · </span>}{l.name}{l.size ? <span className="lp-muted"> ({l.size})</span> : ''}</td>
          <td className="po-r">{l.qty}</td><td className="po-r">{fmt$(l.amount)}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}
// Search (2026-12-03): store name/code, DL, order #, or any item/brand/shade.
const poNorm = s => String(s || '').toLowerCase();
function poLineMatches(l, q) {
  return !!q && [l.brand, l.name, l.color, l.size].some(v => poNorm(v).includes(q));
}
function poRowMatches(r, q) {
  if (!q) return true;
  const leader = getLeaderForStoreCode(r.code)?.leaderName;
  if ([lpStoreName(r.code), r.code, leader].some(v => poNorm(v).includes(q))) return true;
  return r.orders.some(o => poNorm(o.orderNo).includes(q) || (o.lines || []).some(l => poLineMatches(l, q)));
}
const poLineKey = l => `${l.orderNo}|${l.idx}`;
const poItemText = l => `${l.qty} × ${l.brand ? `${l.brand} ` : ''}${l.name}`;

// What looks off for one store/half-month, worst first. Same rules as
// analyzeOrders' flags, laid out as cards for the store detail.
function orderSuspicions(r) {
  const s = [];
  const sum = lines => lines.reduce((t, l) => t + (l.amount || 0), 0);
  if (r.toolLines.length) {
    s.push({ level: 'critical', icon: '🚨', title: `Tools ordered: ${fmt$(r.tools)}`, detail: 'Clippers, trimmers, shears, razors, blades, dryers or irons. Check who asked for these and why.', items: r.toolLines });
  }
  [['product', 'Product', r.retailBudget, 'retail'], ['color', 'Color', r.supplyBudget, 'supply']].forEach(([k, label, budget, bName]) => {
    const spent = r[k];
    if (budget == null) return;
    if (budget > 0 && spent > budget * ORDER_RULES.overPct) {
      s.push({ level: 'high', icon: '▲', title: `${label} over budget`, detail: `${fmt$(spent)} ordered vs a ${fmt$(budget)} ${bName} budget (${lpPct(spent / budget)}).` });
    } else if (!(budget > 0) && spent > 0) {
      s.push({ level: 'high', icon: '▲', title: `${label} ordered with a $0 budget`, detail: `${fmt$(spent)} ordered, but the ${bName} budget for this half-month is $0.` });
    } else if (budget > 0 && r.periodOver && spent < budget * ORDER_RULES.underPct) {
      s.push({ level: 'low', icon: '▼', title: `${label} under budget`, detail: `${fmt$(spent)} ordered vs a ${fmt$(budget)} ${bName} budget (${lpPct(spent / budget)}).` });
    }
  });
  const mix = r.flags.find(f => f.startsWith('Too much'));
  if (mix) {
    const [title, rest] = mix.split(': ');
    s.push({ level: 'medium', icon: '⇄', title, detail: rest ? `${rest[0].toUpperCase()}${rest.slice(1)}.` : '' });
  }
  if (r.notSoldLines.length) {
    s.push({ level: 'medium', icon: '?', title: `${r.notSoldLines.length} product${r.notSoldLines.length === 1 ? '' : 's'} this store doesn't usually sell`, detail: `${fmt$(sum(r.notSoldLines))} of product with no register sale in the ${NOT_SOLD_DAYS} days before. Name matching isn't perfect, so check before asking.`, items: r.notSoldLines });
  }
  if (r.otherLines.length) {
    s.push({ level: 'medium', icon: '•', title: `${r.otherLines.length} item${r.otherLines.length === 1 ? '' : 's'} that ${r.otherLines.length === 1 ? "isn't" : "aren't"} product or color`, detail: `${fmt$(sum(r.otherLines))}: cleaning, paper, waxing and anything the name doesn't identify.`, items: r.otherLines });
  }
  if (r.retailBudget == null) {
    s.push({ level: 'info', icon: 'i', title: 'No budget to compare to', detail: `No sales on file for ${fmtDateShortLp(r.period.salesStart)} – ${fmtDateShortLp(r.period.salesEnd)}.` });
  }
  return s;
}

const PO_GROUPS = [
  { key: 'tool', label: '🚨 Tools' },
  { key: 'product', label: 'Product' },
  { key: 'color', label: 'Color' },
  { key: 'other', label: 'Not product or color' },
];
function OrderCard({ order, marks, query }) {
  const groups = {};
  (order.lines || []).forEach((l, idx) => {
    const key = isToolItem(l) ? 'tool' : (l.kind || 'other');
    (groups[key] = groups[key] || []).push({ ...l, idx });
  });
  return (
    <div className="po-order">
      <div className="po-order-head">
        <span className="po-order-no">Order #{order.orderNo}</span>
        <span className="po-order-date">{fmtDateShortLp(order.date)}</span>
        <span className="po-order-total">{fmt$(order.subtotal)}</span>
      </div>
      <table className="po-order-table">
        <thead><tr><th>Item</th><th className="po-r">Qty</th><th className="po-r po-col-price">Price</th><th className="po-r">Amount</th></tr></thead>
        {PO_GROUPS.filter(g => groups[g.key]).map(g => {
          const lines = groups[g.key];
          const sub = lines.reduce((t, l) => t + (l.amount || 0), 0);
          return (
            <tbody key={g.key} className={`po-group po-group--${g.key}`}>
              <tr className="po-group-head"><td colSpan={3}>{g.label} <span className="lp-muted">· {lines.length}</span></td><td className="po-r">{fmt$(sub)}</td></tr>
              {lines.map(l => {
                const k = `${order.orderNo}|${l.idx}`;
                const notSold = marks.notSold.has(k);
                return (
                  <tr key={l.idx} className={`po-line ${g.key === 'tool' ? 'po-line--tool' : ''} ${notSold ? 'po-line--flag' : ''} ${poLineMatches(l, query) ? 'po-line--match' : ''}`}>
                    <td>
                      {l.brand && <span className="po-line-brand">{l.brand}</span>}
                      <span className="po-line-name">{l.name}</span>
                      {(l.size || (l.color && l.color !== l.name)) && <span className="po-line-meta">{[l.size, l.color && l.color !== l.name ? `Shade ${l.color}` : null].filter(Boolean).join(' · ')}</span>}
                      {notSold && <span className="po-line-badge">Not usually sold</span>}
                    </td>
                    <td className="po-r">{l.qty}</td>
                    <td className="po-r po-col-price">{fmtRate(l.price)}</td>
                    <td className="po-r po-amt">{fmt$(l.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
      <div className="po-order-foot">
        <span>Subtotal <b>{fmtRate(order.subtotal)}</b></span>
        {order.shipping != null && <span>Shipping <b>{fmtRate(order.shipping)}</b></span>}
        {order.tax != null && <span>Tax <b>{fmtRate(order.tax)}</b></span>}
        {order.total != null && <span>Total <b>{fmtRate(order.total)}</b></span>}
      </div>
    </div>
  );
}

function OrderStoreDetail({ row: r, query, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  const sus = orderSuspicions(r);
  const marks = { notSold: new Set(r.notSoldLines.map(poLineKey)) };
  const orders = [...r.orders].sort((a, b) => b.date.localeCompare(a.date));
  const total = orders.reduce((t, o) => t + (o.subtotal || 0), 0);
  const leader = getLeaderForStoreCode(r.code)?.leaderName;
  const worst = sus[0]?.level;
  return (
    <div className="po-modal-overlay" onClick={onClose}>
      <div className="po-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="po-modal-head">
          <div>
            <p className="po-modal-title">{lpStoreName(r.code)}</p>
            <p className="po-modal-sub">
              #{r.code}{leader ? ` · ${leader}` : ''} · {fmtDateShortLp(r.period.start)} – {fmtDateShortLp(r.period.end)}{!r.periodOver && ' (so far)'}
            </p>
          </div>
          <button type="button" className="po-modal-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="po-modal-body">
          <div className="po-sum">
            <div className="po-sum-card"><span className="po-sum-label">Product vs retail budget</span><OrderBudgetCell spent={r.product} budget={r.retailBudget} /></div>
            <div className="po-sum-card"><span className="po-sum-label">Color vs supply budget</span><OrderBudgetCell spent={r.color} budget={r.supplyBudget} /></div>
            <div className="po-sum-card"><span className="po-sum-label">Not product/color{r.toolLines.length && r.toolLines.some(l => l.kind === 'other') ? ' (incl. tools)' : ''}</span><span className="po-sum-val">{r.other ? fmt$(r.other) : '—'}</span></div>
            <div className="po-sum-card"><span className="po-sum-label">{orders.length} order{orders.length === 1 ? '' : 's'}</span><span className="po-sum-val">{fmt$(total)}</span></div>
          </div>

          <p className="po-modal-h">What looks off</p>
          {sus.length ? (
            <div className={`po-sus-list ${worst === 'critical' ? 'po-sus-list--critical' : ''}`}>
              {sus.map(x => (
                <div key={x.title} className={`po-sus po-sus--${x.level}`}>
                  <span className="po-sus-icon">{x.icon}</span>
                  <div className="po-sus-text">
                    <p className="po-sus-title">{x.title}</p>
                    {x.detail && <p className="po-sus-detail">{x.detail}</p>}
                    {x.items && (
                      <ul className="po-sus-items">
                        {x.items.slice(0, 8).map(l => <li key={poLineKey(l)}>{poItemText(l)} <span className="lp-muted">{fmt$(l.amount)} · #{l.orderNo}</span></li>)}
                        {x.items.length > 8 && <li className="lp-muted">+ {x.items.length - 8} more, marked in the orders below</li>}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : <div className="po-sus po-sus--ok"><span className="po-sus-icon">✓</span><div className="po-sus-text"><p className="po-sus-title">Nothing looks off</p><p className="po-sus-detail">Within budget, a normal product/color mix, and no tools or unusual items.</p></div></div>}
          {!r.salesKnown && <p className="po-note">No product sales on file for the {NOT_SOLD_DAYS} days before this half-month, so "not usually sold" wasn't checked.</p>}

          <p className="po-modal-h">Full order{orders.length === 1 ? '' : 's'}</p>
          {orders.map(o => <OrderCard key={o.orderNo} order={o} marks={marks} query={query} />)}
          <p className="po-note">Budget = 40% of retail sales / 10% of color sales from {fmtDateShortLp(r.period.salesStart)} – {fmtDateShortLp(r.period.salesEnd)}.</p>
        </div>
      </div>
    </div>
  );
}

// Every store, spent vs its total Budgets-tab budget for one half-month,
// including stores with no orders yet (user, 2026-12-04).
function SpendVsBudget({ orders, history, weeklyHistory, todayISO }) {
  const periods = useMemo(() => halfMonthsBack(todayISO, 6), [todayISO]);
  const [pKey, setPKey] = useState(periods[0].key);
  const period = periods.find(p => p.key === pKey) || periods[0];
  const data = useMemo(() => storeSpendVsBudget(orders, history, weeklyHistory, period, todayISO), [orders, history, weeklyHistory, period, todayISO]);
  const detailRows = useMemo(() => analyzeOrders(orders, history, weeklyHistory, period.start, period.end, todayISO), [orders, history, weeklyHistory, period, todayISO]);
  const [open, setOpen] = useState(null);
  const closeOpen = useCallback(() => setOpen(null), []);
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const rows = data.rows.filter(r => !query || [lpStoreName(r.code), r.code, getLeaderForStoreCode(r.code)?.leaderName].some(v => poNorm(v).includes(query)));
  const openRow = open ? detailRows.find(r => r.code === open) : null;
  const d = iso => fmtDateShortLp(iso);
  const withOrders = data.rows.filter(r => r.orders > 0).length;
  const over = data.rows.filter(r => r.pct != null && r.pct > 1).length;
  return (
    <div className="lp-review po-svb">
      <div className="po-head">
        <p className="section-label">Spent vs budget, every store</p>
        <select className="po-svb-select" value={period.key} onChange={e => setPKey(e.target.value)}>
          {periods.map((p, i) => <option key={p.key} value={p.key}>{d(p.start)} – {d(p.end)}{i === 0 ? ' (this half-month)' : ''}</option>)}
        </select>
      </div>
      <p className="section-hint">
        Everything ordered from {d(period.start)} – {d(period.end)}{!data.periodOver && ' so far'} vs the store's total budget on the Budgets tab
        (40% of retail + 10% of color + 10% of Signature Service sales from {d(period.salesStart)} – {d(period.salesEnd)}). Tap a store with orders to see them.
      </p>
      <div className="po-tiles">
        <div className="po-tile"><span className="po-tile-label">Spent</span><span className="po-tile-val">{fmt$(data.totals.spent)}</span></div>
        <div className="po-tile"><span className="po-tile-label">Total budget</span><span className="po-tile-val">{fmt$(data.totals.totalBudget)}</span></div>
        <div className="po-tile"><span className="po-tile-label">Used</span><span className="po-tile-val">{data.totals.totalBudget > 0 ? lpPct(data.totals.spent / data.totals.totalBudget) : '—'}</span></div>
        <div className="po-tile"><span className="po-tile-label">Stores ordered</span><span className="po-tile-val">{withOrders} of {data.rows.length}</span></div>
        <div className="po-tile"><span className="po-tile-label">Over budget</span><span className="po-tile-val">{over}</span></div>
      </div>
      <div className="po-search">
        <SearchBox value={q} onChange={setQ} placeholder="Search store or DL" />
        {query && <span className="po-search-note">{rows.length} of {data.rows.length} match</span>}
      </div>
      {rows.length ? (
        <div className="ledger-scroll">
          <table className="ledger-table lp-table po-table">
            <thead><tr><th>Store</th><th>Spent vs total budget</th><th>Product vs retail</th><th>Color vs supply</th><th className="po-r">Other</th><th className="po-r">Orders</th><th></th></tr></thead>
            <tbody>
              {rows.map(r => {
                const clickable = r.orders > 0;
                return (
                  <tr key={r.code} className={`po-row ${clickable ? '' : 'po-row--none'}`} onClick={clickable ? () => setOpen(r.code) : undefined}>
                    <td><span className="po-store">{lpStoreName(r.code)}</span><span className="po-period">{getLeaderForStoreCode(r.code)?.leaderName || 'Unassigned'}</span></td>
                    <td>{r.orders || r.totalBudget != null ? <OrderBudgetCell spent={r.spent} budget={r.totalBudget} /> : <span className="lp-muted">—</span>}</td>
                    <td>{r.orders ? <OrderBudgetCell spent={r.product} budget={r.retailBudget} /> : <span className="lp-muted">{r.retailBudget != null ? `${fmt$(r.retailBudget)} budget` : '—'}</span>}</td>
                    <td>{r.orders ? <OrderBudgetCell spent={r.color} budget={r.supplyBudget} /> : <span className="lp-muted">{r.supplyBudget != null ? `${fmt$(r.supplyBudget)} budget` : '—'}</span>}</td>
                    <td className="po-r po-amt">{r.other ? fmt$(r.other) : <span className="lp-muted">—</span>}</td>
                    <td className="po-r">{r.orders || <span className="lp-muted">None yet</span>}</td>
                    <td className="po-chev" aria-hidden="true">{clickable ? '›' : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-note">{query ? `Nothing matches "${q.trim()}".` : `No sales on file for ${d(period.salesStart)} – ${d(period.salesEnd)} and no orders, so there's nothing to show.`}</p>}
      {openRow && <OrderStoreDetail row={openRow} query="" onClose={closeOpen} />}
    </div>
  );
}

function ProductOrdersView({ orders, history, weeklyHistory }) {
  const todayISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const fallback = useMemo(() => {
    const dates = Object.values(orders || {}).map(o => o.date).filter(Boolean).sort();
    const end = dates.length && dates[dates.length - 1] > todayISO ? dates[dates.length - 1] : todayISO;
    const [y, m] = end.split('-').map(Number);
    const start = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
    return { start, end };
  }, [orders, todayISO]);
  const [range, setRange] = useState({ start: null, end: null });
  const start = range.start || fallback.start;
  const end = range.end || fallback.end;
  const allRows = useMemo(() => analyzeOrders(orders, history, weeklyHistory, start, end, todayISO), [orders, history, weeklyHistory, start, end, todayISO]);
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const rows = useMemo(() => allRows.filter(r => poRowMatches(r, query)), [allRows, query]);
  const [openOrder, setOpenOrder] = useState(null);
  const [openRow, setOpenRow] = useState(null);
  const closeRow = useCallback(() => setOpenRow(null), []);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const d = iso => fmtDateShortLp(iso);
  const withCode = key => rows.flatMap(r => r[key].map(l => ({ ...l, code: r.code }))).sort((a, b) => b.date.localeCompare(a.date));
  const allOrders = rows.flatMap(r => r.orders).sort((a, b) => b.date.localeCompare(a.date) || lpStoreName(a.code).localeCompare(lpStoreName(b.code)));
  const toolLines = withCode('toolLines');
  const notSoldLines = withCode('notSoldLines');
  const otherLines = withCode('otherLines');
  const flagged = rows.filter(r => r.flags.length);
  const openRowData = openRow ? allRows.find(r => `${r.code}|${r.period.key}` === openRow) : null;
  const shown = flaggedOnly ? flagged : rows;
  const totalOrdered = allOrders.reduce((s, o) => s + (o.subtotal || 0), 0);
  const overCount = rows.filter(r => (r.retailBudget > 0 && r.product > r.retailBudget) || (r.supplyBudget > 0 && r.color > r.supplyBudget)).length;
  const noSales = rows.filter(r => !r.salesKnown).length;
  const hasAny = Object.keys(orders || {}).length > 0;

  const svb = <SpendVsBudget orders={orders} history={history} weeklyHistory={weeklyHistory} todayISO={todayISO} />;
  if (!hasAny) {
    return (
      <>
      {svb}
      <p className="empty-note">
        No orders yet. In the supercutsdataai Gmail, add a filter that labels CosmoProf order confirmations
        <code> SC-ProductOrders</code>, and update the Apps Script from Setup → Email Reports (it now reads order emails).
        Orders show up here after the next run.
      </p>
      </>
    );
  }
  return (
    <>
      {svb}
      <p className="section-label" style={{ marginTop: 24 }}>Order details</p>
      <p className="section-hint">CosmoProf orders vs each store's Budgets-tab budget for that half-month: product vs Retail, color vs Supply.</p>
      <DateRangeBar start={start} end={end} onChange={(s, e) => setRange({ start: s, end: e })} />

      <div className="po-tiles">
        <div className="po-tile"><span className="po-tile-label">Orders</span><span className="po-tile-val">{allOrders.length}</span></div>
        <div className="po-tile"><span className="po-tile-label">Ordered</span><span className="po-tile-val">{fmt$(totalOrdered)}</span></div>
        <div className={`po-tile ${toolLines.length ? 'po-tile--super' : ''}`}><span className="po-tile-label">🚨 Tools</span><span className="po-tile-val">{toolLines.length}</span></div>
        <div className="po-tile"><span className="po-tile-label">Over budget</span><span className="po-tile-val">{overCount}</span></div>
        <div className="po-tile"><span className="po-tile-label">Not usually sold</span><span className="po-tile-val">{notSoldLines.length}</span></div>
      </div>

      {toolLines.length > 0 && (
        <div className="po-super">
          <p className="po-super-title">🚨 Tools ordered ({toolLines.length})</p>
          <p className="po-super-hint">Clippers, trimmers, shears, razors, blades, dryers and irons. Check who asked for these and why.</p>
          <div className="ledger-scroll"><OrderLinesTable lines={toolLines} /></div>
        </div>
      )}

      <div className="lp-review">
        <div className="po-head">
          <p className="section-label">Stores by half-month ({shown.length})</p>
          <label className="po-toggle"><input type="checkbox" checked={flaggedOnly} onChange={e => setFlaggedOnly(e.target.checked)} /> Flagged only ({flagged.length})</label>
        </div>
        <div className="po-search">
          <SearchBox value={search} onChange={setSearch} placeholder="Search store, DL, order #, or item (e.g. clipper, Redken)" />
          {query && <span className="po-search-note">{rows.length} of {allRows.length} match</span>}
        </div>
        <p className="section-hint">Tap a store to see its full order and what looks off. Budget = 40% of retail sales / 10% of color sales from the half-month before.</p>
        {shown.length ? (
          <div className="ledger-scroll">
            <table className="ledger-table lp-table po-table">
              <thead><tr><th>Store</th><th>Product</th><th>Color</th><th className="po-r">Other</th><th>Flags</th><th></th></tr></thead>
              <tbody>
                {shown.map(r => {
                  const id = `${r.code}|${r.period.key}`;
                  const tags = orderTags(r);
                  return (
                    <tr key={id} className={`po-row ${r.toolLines.length ? 'po-row--super' : ''}`} onClick={() => setOpenRow(id)}>
                      <td><span className="po-store">{lpStoreName(r.code)}</span><span className="po-period">{d(r.period.start)} – {d(r.period.end)}{!r.periodOver && ' · so far'}</span></td>
                      <td><OrderBudgetCell spent={r.product} budget={r.retailBudget} /></td>
                      <td><OrderBudgetCell spent={r.color} budget={r.supplyBudget} /></td>
                      <td className="po-r po-amt">{r.other ? fmt$(r.other) : <span className="lp-muted">—</span>}</td>
                      <td>{tags.length ? tags.map(t => <span key={t.text} className={`po-tag ${t.cls ? `po-tag--${t.cls}` : ''}`}>{t.text}</span>) : <span className="po-ok">✓ Fine</span>}</td>
                      <td className="po-chev" aria-hidden="true">›</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="empty-note">{query ? `Nothing matches "${search.trim()}" in this date range.` : flaggedOnly ? 'Nothing flagged in this date range.' : 'No orders in this date range.'}</p>}
      </div>
      {openRowData && <OrderStoreDetail row={openRowData} query={query} onClose={closeRow} />}

      <LpSection title="Products the store doesn't usually sell" count={notSoldLines.length}
        hint={`Ordered as product, but the store's register shows no sale of it in the ${NOT_SOLD_DAYS} days before. Back-bar sizes (liters, 16 oz+) are skipped.${noSales ? ` ${noSales} store half-month${noSales === 1 ? '' : 's'} had no sales on file, so weren't checked.` : ''}`}>
        <OrderLinesTable lines={notSoldLines} />
      </LpSection>

      <LpSection title="Other items (not product, color or tools)" count={otherLines.length}
        hint="Cleaning and paper goods, capes, combs, waxing supplies, and anything the name doesn't identify as hair care or color.">
        <OrderLinesTable lines={otherLines} />
      </LpSection>

      <LpSection title="All orders" count={allOrders.length} hint="Tap an order to see its lines.">
        <table className="ledger-table lp-table po-lines">
          <thead><tr><th>Date</th><th>Store</th><th>Order</th><th className="po-r">Product</th><th className="po-r">Color</th><th className="po-r">Other</th><th className="po-r">Subtotal</th></tr></thead>
          <tbody>{allOrders.flatMap(o => {
            const sum = k => o.lines.filter(l => l.kind === k).reduce((s, l) => s + l.amount, 0);
            const id = `${o.code}|${o.orderNo}`;
            const open = openOrder === id;
            const row = (
              <tr key={id} onClick={() => setOpenOrder(open ? null : id)} style={{ cursor: 'pointer' }}>
                <td>{open ? '▾' : '▸'} {d(o.date)}</td><td>{lpStoreName(o.code)}</td><td>{o.orderNo}</td>
                <td className="po-r">{fmt$(sum('product'))}</td><td className="po-r">{fmt$(sum('color'))}</td><td className="po-r">{sum('other') ? fmt$(sum('other')) : '—'}</td><td className="po-r"><strong>{fmt$(o.subtotal)}</strong></td>
              </tr>
            );
            if (!open) return [row];
            return [row, ...o.lines.map((l, i) => (
              <tr key={`${id}-${i}`} className="po-subline">
                <td></td><td colSpan={2}>{l.brand ? <span className="lp-muted">{l.brand} · </span> : ''}{l.name}{l.size ? <span className="lp-muted"> ({l.size})</span> : ''}{l.color && l.color !== l.name ? <span className="lp-muted"> · {l.color}</span> : ''}</td>
                <td colSpan={2} className="lp-muted">{isToolItem(l) ? '🚨 Tool' : ORDER_KIND_LABEL[l.kind]}</td>
                <td className="po-r">{l.qty} × {fmtRate(l.price)}</td><td className="po-r">{fmt$(l.amount)}</td>
              </tr>
            ))];
          })}</tbody>
        </table>
      </LpSection>
    </>
  );
}

function LossPreventionTab({ lpData, lpStatus, onImportRegister, onGoToHistoryImport, history, weeklyHistory }) {
  const [view, setView] = useState('people');
  const orderCount = Object.keys(lpData?.orders || {}).length;
  return (
    <div className="tab-content">
      <div className="view-toggle" style={{ marginBottom: 12 }}>
        <button type="button" className={`view-toggle-btn ${view === 'people' ? 'active' : ''}`} onClick={() => setView('people')}>People</button>
        <button type="button" className={`view-toggle-btn ${view === 'orders' ? 'active' : ''}`} onClick={() => setView('orders')}>Product Orders{orderCount ? ` (${orderCount})` : ''}</button>
      </div>
      {view === 'orders'
        ? <ProductOrdersView orders={lpData?.orders} history={history} weeklyHistory={weeklyHistory} />
        : <LpPeopleView lpData={lpData} lpStatus={lpStatus} onImportRegister={onImportRegister} onGoToHistoryImport={onGoToHistoryImport} />}
    </div>
  );
}
const fmtDateShortLp = iso => { const [, m, dd] = iso.split('-').map(Number); return `${MONTH_NAMES[m - 1].slice(0, 3)} ${dd}`; };

function HistoricalImportTab({ employeeRoster = null, uploadingRoster = false, onRosterFile = null, history, onImportSalesBatch, onImportAttendanceBatch, onClearHistory, reviews, onImportReviewsBatch, giftCardHistory, onImportGiftCardBatch, tipsHistory, onImportTipsBatch, onImportPayRates, payRatesInfo, onImportAppointmentsBatch = null }) {
  const [processingSales, setProcessingSales] = useState(false);
  const [processingAppts, setProcessingAppts] = useState(false);
  const [processingRates, setProcessingRates] = useState(false);
  const [processingTips, setProcessingTips] = useState(false);
  const [processingGiftCards, setProcessingGiftCards] = useState(false);
  const [processingAttendance, setProcessingAttendance] = useState(false);
  const [processingReviews, setProcessingReviews] = useState(false);
  const [log, setLog] = useState([]);

  // try/catch here is defense-in-depth: onImportSalesBatch/onImportAttendanceBatch/
  // onImportReviewsBatch already catch their own errors, but if anything unexpected
  // still throws, this guarantees the spinner clears and something is shown instead
  // of the UI silently hanging with no feedback at all.
  const handleSalesFiles = async fileList => {
    setProcessingSales(true);
    try {
      const lines = await onImportSalesBatch(fileList);
      setLog(prev => [...lines, ...prev]);
    } catch (err) {
      setLog(prev => [`✗ Unexpected error: ${err.message}`, ...prev]);
    } finally {
      setProcessingSales(false);
    }
  };

  const handleAttendanceFiles = async fileList => {
    setProcessingAttendance(true);
    try {
      const lines = await onImportAttendanceBatch(fileList);
      setLog(prev => [...lines, ...prev]);
    } catch (err) {
      setLog(prev => [`✗ Unexpected error: ${err.message}`, ...prev]);
    } finally {
      setProcessingAttendance(false);
    }
  };

  const handleReviewsFiles = async fileList => {
    setProcessingReviews(true);
    try {
      const lines = await onImportReviewsBatch(fileList);
      setLog(prev => [...lines, ...prev]);
    } catch (err) {
      setLog(prev => [`✗ Unexpected error: ${err.message}`, ...prev]);
    } finally {
      setProcessingReviews(false);
    }
  };

  const handleGiftCardFiles = async fileList => {
    setProcessingGiftCards(true);
    try {
      const lines = await onImportGiftCardBatch(fileList);
      setLog(prev => [...lines, ...prev]);
    } catch (err) {
      setLog(prev => [`✗ Unexpected error: ${err.message}`, ...prev]);
    } finally {
      setProcessingGiftCards(false);
    }
  };
  const giftCardDates = Object.values(giftCardHistory || {}).map(r => r.date).sort();
  const handleTipsFiles = async fileList => {
    setProcessingTips(true);
    try {
      const lines = await onImportTipsBatch(fileList);
      setLog(prev => [...lines, ...prev]);
    } catch (err) {
      setLog(prev => [`✗ Unexpected error: ${err.message}`, ...prev]);
    } finally {
      setProcessingTips(false);
    }
  };
  const tipsDates = Object.values(tipsHistory || {}).map(r => r.date).sort();
  // Same upload as the Scheduling tab's "Upload appointments" button.
  const handleApptFiles = async fileList => {
    setProcessingAppts(true);
    try {
      const lines = await onImportAppointmentsBatch(fileList);
      setLog(prev => [...lines, ...prev]);
    } catch (err) {
      setLog(prev => [`✗ Unexpected error: ${err.message}`, ...prev]);
    } finally {
      setProcessingAppts(false);
    }
  };
  const handlePayRateFile = async file => {
    setProcessingRates(true);
    try {
      const lines = await onImportPayRates(file);
      setLog(prev => [...lines, ...prev]);
    } catch (err) {
      setLog(prev => [`✗ Unexpected error: ${err.message}`, ...prev]);
    } finally {
      setProcessingRates(false);
    }
  };

  const reviewDates = reviews?.reviews?.length ? reviews.reviews.map(r => r.postedAt).filter(Boolean).sort() : [];

  const summary = historySummary(history);
  const storeBreakdown = summary ? historyByStore(history) : [];
  const unrecognized = storeBreakdown.filter(s => !s.name);
  const monthCoverage = summary ? historyMonthCoverage(history) : [];
  const incompleteMonths = monthCoverage.filter(m => m.missing > 0);

  return (
    <div className="tab-content">
      <p className="section-hint">
        One-time historical backfill. Upload as many Sales-Accrual, Attendance, and Reviews files as you have —
        each gets boiled down (Sales-Accrual/Attendance to daily totals per store, Reviews to individual review
        rows) and added permanently to your history. Re-uploading a file you've already done is safe; Sales-Accrual/
        Attendance just overwrite those exact days with the same numbers, and Reviews skips any row it's already seen
        (same store, posted date, reviewer name, and rating) so re-uploading an overlapping month never double-counts.
      </p>

      <div className="history-upload-row">
        <label className={`upload-slot history-upload-slot ${processingSales ? 'upload-slot--filled' : ''}`}>
          <input
            type="file" accept=".xlsx,.xls,.csv" multiple style={{ display: 'none' }}
            onChange={e => { const files = Array.from(e.target.files); if (files.length) handleSalesFiles(files); e.target.value = ''; }}
          />
          <div className="upload-slot-icon">{processingSales ? <span className="spinner small" /> : '📥'}</div>
          <div className="upload-slot-body">
            <p className="upload-slot-title">Sales-Accrual Files</p>
            <p className="upload-slot-hint">Select all your Sales-Accrual exports at once (Sales, Retail, Color)</p>
          </div>
        </label>

        <label className={`upload-slot history-upload-slot ${processingAttendance ? 'upload-slot--filled' : ''}`}>
          <input
            type="file" accept=".xlsx,.xls,.csv" multiple style={{ display: 'none' }}
            onChange={e => { const files = Array.from(e.target.files); if (files.length) handleAttendanceFiles(files); e.target.value = ''; }}
          />
          <div className="upload-slot-icon">{processingAttendance ? <span className="spinner small" /> : '📥'}</div>
          <div className="upload-slot-body">
            <p className="upload-slot-title">Attendance Files</p>
            <p className="upload-slot-hint">Select all your Attendance exports at once (Hours)</p>
          </div>
        </label>

        <label className={`upload-slot history-upload-slot ${processingReviews ? 'upload-slot--filled' : ''}`}>
          <input
            type="file" accept=".xlsx,.xls,.csv" multiple style={{ display: 'none' }}
            onChange={e => { const files = Array.from(e.target.files); if (files.length) handleReviewsFiles(files); e.target.value = ''; }}
          />
          <div className="upload-slot-icon">{processingReviews ? <span className="spinner small" /> : '📥'}</div>
          <div className="upload-slot-body">
            <p className="upload-slot-title">Reviews Files</p>
            <p className="upload-slot-hint">Select all your Reviews exports at once — one per month is fine, overlapping rows are skipped</p>
          </div>
        </label>

        {onRosterFile && (
          <label className={`upload-slot history-upload-slot ${uploadingRoster || employeeRoster ? 'upload-slot--filled' : ''}`}>
            <input
              type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files[0]; if (f) onRosterFile(f); e.target.value = ''; }}
            />
            <div className="upload-slot-icon">{uploadingRoster ? <span className="spinner small" /> : '🗓️'}</div>
            <div className="upload-slot-body">
              <p className="upload-slot-title">Employee Start Dates</p>
              <p className="upload-slot-hint">The employee name + start date export. Replaces the list on file. Powers the 60 Day Stylist tags.{employeeRoster ? ` On file: ${employeeRoster.fileName} (${employeeRoster.employees.length} employees).` : ''}</p>
            </div>
          </label>
        )}

        {onImportGiftCardBatch && (
          <label className={`upload-slot history-upload-slot ${processingGiftCards ? 'upload-slot--filled' : ''}`}>
            <input
              type="file" accept=".xlsx,.xls,.csv" multiple style={{ display: 'none' }}
              onChange={e => { const files = Array.from(e.target.files); if (files.length) handleGiftCardFiles(files); e.target.value = ''; }}
            />
            <div className="upload-slot-icon">{processingGiftCards ? <span className="spinner small" /> : '🎁'}</div>
            <div className="upload-slot-body">
              <p className="upload-slot-title">Gift Cards Files</p>
              <p className="upload-slot-hint">The "Gift Cards" report, run with Sale Date included. Counts gift card sales only, not redemptions. Re-uploading a range replaces those days.</p>
            </div>
          </label>
        )}

        {onImportTipsBatch && (
          <label className={`upload-slot history-upload-slot ${processingTips ? 'upload-slot--filled' : ''}`}>
            <input
              type="file" accept=".xlsx,.xls,.csv" multiple style={{ display: 'none' }}
              onChange={e => { const files = Array.from(e.target.files); if (files.length) handleTipsFiles(files); e.target.value = ''; }}
            />
            <div className="upload-slot-icon">{processingTips ? <span className="spinner small" /> : '💵'}</div>
            <div className="upload-slot-body">
              <p className="upload-slot-title">Tips Files</p>
              <p className="upload-slot-hint">The "Tips" report. Feeds the Homepage pay tracker. Re-uploading a range replaces those days.</p>
            </div>
          </label>
        )}

        {onImportAppointmentsBatch && (
          <label className={`upload-slot history-upload-slot ${processingAppts ? 'upload-slot--filled' : ''}`}>
            <input
              type="file" accept=".xlsx,.xls,.csv" multiple style={{ display: 'none' }}
              onChange={e => { const files = Array.from(e.target.files); if (files.length) handleApptFiles(files); e.target.value = ''; }}
            />
            <div className="upload-slot-icon">{processingAppts ? <span className="spinner small" /> : '📅'}</div>
            <div className="upload-slot-body">
              <p className="upload-slot-title">Appointments Files</p>
              <p className="upload-slot-hint">The "Appointments" report. Cancelled, no-show and deleted ones are checked against Sales-Accrual, so upload the Sales-Accrual for the same days first. Feeds lost guests on the Scheduling tab. Re-uploading a range replaces it.</p>
            </div>
          </label>
        )}

        {onImportPayRates && (
          <label className={`upload-slot history-upload-slot ${processingRates ? 'upload-slot--filled' : ''}`}>
            <input
              type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files[0]; if (f) handlePayRateFile(f); e.target.value = ''; }}
            />
            <div className="upload-slot-icon">{processingRates ? <span className="spinner small" /> : '🔒'}</div>
            <div className="upload-slot-body">
              <p className="upload-slot-title">Pay Rates File</p>
              <p className="upload-slot-hint">The "Employee Pay Rate Report". Saved in a locked table only you can read. Each upload replaces the whole list.</p>
            </div>
          </label>
        )}
      </div>

      {payRatesInfo && (payRatesInfo.error ? (
        <p className="password-error">Pay rates: {payRatesInfo.error}</p>
      ) : payRatesInfo.count > 0 && (
        <div className="section-hint">
          Pay rates on file: {payRatesInfo.count} employees.
          {payRatesInfo.noRate?.length > 0 && (
            <details><summary>{payRatesInfo.noRate.length} people with hours this pay period have no rate matched (their name in sales differs from the pay rate report). Link their sales name in Setup › Employee Access › "Also in sales as".</summary><p>{payRatesInfo.noRate.join(', ')}</p></details>
          )}
        </div>
      ))}
      {onImportTipsBatch && tipsDates.length > 0 && (
        <p className="section-hint">Tips on file: {fmtDateLong(tipsDates[0])} → {fmtDateLong(tipsDates[tipsDates.length - 1])}.</p>
      )}
      {onImportGiftCardBatch && giftCardDates.length > 0 && (
        <p className="section-hint">Gift card sales on file: {fmtDateLong(giftCardDates[0])} → {fmtDateLong(giftCardDates[giftCardDates.length - 1])}.</p>
      )}

      {reviews && (
        <div className="summary-grid">
          <div className="summary-tile"><p className="summary-tile-label">Reviews on File</p><p className="summary-tile-value">{reviews.reviews.length}</p></div>
          {reviewDates.length > 0 && (
            <div className="summary-tile"><p className="summary-tile-label">Review Date Range</p><p className="summary-tile-value" style={{ fontSize: 15 }}>{fmtDateLong(reviewDates[0])} → {fmtDateLong(reviewDates[reviewDates.length - 1])}</p></div>
          )}
        </div>
      )}

      {summary && (
        <div className="summary-grid">
          <div className="summary-tile"><p className="summary-tile-label">Days of History</p><p className="summary-tile-value">{summary.dayCount}</p></div>
          <div className="summary-tile"><p className="summary-tile-label">Stores Covered</p><p className="summary-tile-value">{summary.storeCount}</p></div>
          <div className="summary-tile"><p className="summary-tile-label">Date Range</p><p className="summary-tile-value" style={{ fontSize: 15 }}>{fmtDateLong(summary.firstDate)} → {fmtDateLong(summary.lastDate)}</p></div>
          <div className="summary-tile"><p className="summary-tile-label">Total Hours</p><p className="summary-tile-value">{fmtNum(summary.totalHours, 0)}</p></div>
          <div className="summary-tile"><p className="summary-tile-label">Total Service Sales</p><p className="summary-tile-value">{fmt$(summary.totalService)}</p></div>
          <div className="summary-tile"><p className="summary-tile-label">Total Retail</p><p className="summary-tile-value">{fmt$(summary.totalRetail)}</p></div>
          <div className="summary-tile"><p className="summary-tile-label">Total Color</p><p className="summary-tile-value">{fmt$(summary.totalColor)}</p></div>
          {(summary.missingHours > 0 || summary.missingSales > 0) && (
            <div className="summary-tile">
              <p className="summary-tile-label">Incomplete Days</p>
              <p className="summary-tile-value" style={{ fontSize: 13 }}>{summary.missingHours} missing hours, {summary.missingSales} missing sales</p>
            </div>
          )}
        </div>
      )}
      {!summary && <p className="empty-note">No historical data stored yet — upload files above to get started.</p>}

      {unrecognized.length > 0 && (
        <div className="unmatched-box">
          <p className="unmatched-title">⚠ {unrecognized.length} store code{unrecognized.length > 1 ? 's' : ''} in your history don't match any known store</p>
          <p className="unmatched-hint">These are likely bad rows (a total/summary line picked up as a store, a typo in a store code, etc.) inflating your totals:</p>
          <ul>
            {unrecognized.map(s => (
              <li key={s.code}>Code {s.code} — {s.days} day{s.days !== 1 ? 's' : ''}, {fmt$(s.service)} service, {fmt$(s.retail)} retail, {fmt$(s.color)} color, {fmtNum(s.hours, 0)} hours</li>
            ))}
          </ul>
        </div>
      )}

      {summary && (
        <>
          <p className="section-label">Calendar coverage by month (any store present that day)</p>
          <div className="ledger-scroll">
            <table className="ledger-table">
              <thead><tr><th className="ledger-name-col">Month</th><th>Days Present</th><th>Days Expected</th><th>Missing</th></tr></thead>
              <tbody>
                {monthCoverage.map(m => (
                  <tr key={m.month}>
                    <td className="ledger-name-col">{fmtMonthLong(m.month)}</td>
                    <td>{m.present}</td>
                    <td>{m.expected}</td>
                    <td className={m.missing > 0 ? 'ledger-margin-neg' : ''}>{m.missing}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {incompleteMonths.length === 0 && <p className="empty-note">Every month in your range has full calendar coverage — no whole days missing.</p>}
        </>
      )}

      {summary && (
        <>
          <p className="section-label">All stores in history (sorted by retail)</p>
          <div className="ledger-scroll">
            <table className="ledger-table">
              <thead>
                <tr><th className="ledger-name-col">Store</th><th>Days</th><th>Service</th><th>Retail</th><th>Color</th><th>Hours</th></tr>
              </thead>
              <tbody>
                {storeBreakdown.map(s => (
                  <tr key={s.code}>
                    <td className="ledger-name-col">{s.name || `⚠ Code ${s.code} (unrecognized)`}</td>
                    <td>{s.days}</td>
                    <td>{fmt$(s.service)}</td>
                    <td>{fmt$(s.retail)}</td>
                    <td>{fmt$(s.color)}</td>
                    <td>{fmtNum(s.hours, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {summary && <button className="btn-ghost btn-danger" onClick={onClearHistory}>Clear all historical data</button>}

      {log.length > 0 && (
        <div className="history-log">
          <p className="chart-title">Import log</p>
          {log.map((line, i) => <p key={i} className={`history-log-line ${line.startsWith('✗') ? 'history-log-line--error' : ''}`}>{line}</p>)}
        </div>
      )}
    </div>
  );
}

// ─── Weekly tab ─────────────────────────────────────────────────────────────
function expandDateRange(start, end) {
  const dates = [];
  let cur = start;
  let guard = 0;
  while (cur <= end && guard < 400) {
    dates.push(cur);
    cur = addDaysISO(cur, 1);
    guard++;
  }
  return dates;
}
const EMPTY_TOTALS = { service: 0, retail: 0, color: 0, hours: 0, giftCards: 0, haircuts: 0, signatureS: 0, signatureSCount: 0, bottles: 0 };
function addInto(target, src) {
  target.service += src.service || 0;
  target.retail += src.retail || 0;
  target.color += src.color || 0;
  target.hours += src.hours || 0;
  target.giftCards += src.giftCards || 0;
  target.haircuts += src.haircuts || 0;
  target.signatureS += src.signatureS || 0;
  target.signatureSCount += src.signatureSCount || 0;
  target.bottles += src.bottles || 0;
}

// Builds one row per week — a real uploaded Stylist Report week where one
// exists, otherwise a Mon–Sun bucket of the daily historical-import data.
// Days already covered by an uploaded weekly report are excluded from the
// daily bucketing, so the two sources can never double-count each other.
function buildWeeklySnapshots(dailyHistory, weeklyHistory) {
  // Shallow-cloned so the Signature S patch-in below never mutates the
  // original weeklyHistory state object (these `stores` sub-objects are
  // otherwise the exact same references React holds in state).
  const weeklyEntries = Object.values(weeklyHistory || {}).map(w => ({
    startDate: w.startDate, endDate: w.endDate, source: 'weekly',
    stores: Object.fromEntries(Object.entries(w.stores).map(([code, v]) => [code, { ...v }])),
  }));
  const covered = new Set();
  weeklyEntries.forEach(w => expandDateRange(w.startDate, w.endDate).forEach(d => covered.add(d)));

  const dailyWeeks = new Map();
  Object.values(dailyHistory || {}).forEach(r => {
    if (covered.has(r.date)) {
      // Same reasoning as getRangeTotals: a weekly Stylist Report upload
      // never carries Signature S or bottle counts (no item-level detail),
      // so a day that's "covered" by one still needs its daily Sales-Accrual
      // signatureS/bottles patched into that week's entry — otherwise they'd
      // silently read 0 for any week that also had a routine Stylist Report
      // uploaded, which is the normal case every week.
      if (r.signatureS || r.bottles) {
        const w = weeklyEntries.find(w => r.date >= w.startDate && r.date <= w.endDate);
        if (w) {
          if (!w.stores[r.code]) w.stores[r.code] = { ...EMPTY_TOTALS };
          w.stores[r.code].signatureS = (w.stores[r.code].signatureS || 0) + r.signatureS;
          w.stores[r.code].signatureSCount = (w.stores[r.code].signatureSCount || 0) + (r.signatureSCount || 0);
          w.stores[r.code].bottles = (w.stores[r.code].bottles || 0) + (r.bottles || 0);
        }
      }
      return;
    }
    const ws = isoWeekStart(r.date);
    if (!dailyWeeks.has(ws)) dailyWeeks.set(ws, { startDate: ws, endDate: addDaysISO(ws, 6), source: 'daily', stores: {} });
    const wk = dailyWeeks.get(ws);
    if (!wk.stores[r.code]) wk.stores[r.code] = { ...EMPTY_TOTALS };
    addInto(wk.stores[r.code], r);
  });

  const weeks = [...weeklyEntries, ...Array.from(dailyWeeks.values())];
  weeks.sort((a, b) => a.startDate.localeCompare(b.startDate));
  return weeks;
}

// Attributes each week to the calendar month its start date falls in.
function buildMonthlySnapshots(weeks) {
  const months = new Map();
  weeks.forEach(w => {
    const monthKey = w.startDate.slice(0, 7);
    if (!months.has(monthKey)) months.set(monthKey, { month: monthKey, stores: {} });
    const m = months.get(monthKey);
    Object.entries(w.stores).forEach(([code, v]) => {
      if (!m.stores[code]) m.stores[code] = { ...EMPTY_TOTALS };
      addInto(m.stores[code], v);
    });
  });
  return Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month));
}

function periodTotals(stores) {
  const t = { ...EMPTY_TOTALS };
  Object.values(stores).forEach(v => addInto(t, v));
  return t;
}

// ISO week number + ISO week-year (Monday-start weeks, matching isoWeekStart
// above), so "week 12" of one year lines up with "week 12" of another for a
// fair side-by-side comparison instead of drifting with where Jan 1 falls.
function isoWeekInfo(dateISO) {
  const d = new Date(dateISO + 'T00:00:00');
  const day = (d.getDay() + 6) % 7; // Mon=0..Sun=6
  d.setDate(d.getDate() - day + 3); // Thursday of this week
  const isoYear = d.getFullYear();
  const yearStart = new Date(isoYear, 0, 1);
  const week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return { isoYear, week };
}
// Inverse of isoWeekInfo — the Monday (ISO date) that starts week N of a
// given ISO week-year. Jan 4th always falls in week 1, so week 1's Monday
// is the Monday of the week containing Jan 4th.
function isoWeekToMonday(isoYear, week) {
  const jan4 = new Date(isoYear, 0, 4);
  const jan4Day = (jan4.getDay() + 6) % 7; // Mon=0..Sun=6
  const week1Monday = addDaysISO(jan4.toISOString().slice(0, 10), -jan4Day);
  return addDaysISO(week1Monday, (week - 1) * 7);
}

const WEEKLY_METRICS = [
  { key: 'service', label: 'Service Sales', fmt: fmt$ },
  { key: 'color', label: 'Color Sales', fmt: fmt$ },
  { key: 'retail', label: 'Retail', fmt: fmt$ },
  { key: 'giftCards', label: 'Gift Cards', fmt: fmt$ },
  { key: 'signatureS', label: 'SS', fmt: (v, row) => fmtSS(row?.signatureSCount, v) },
  { key: 'hours', label: 'Total Hours', fmt: n => fmtNum(n, 0) },
  { key: 'haircuts', label: 'Cuts', fmt: fmtInt },
  { key: 'cph', label: 'CPH (Cuts per Hour)', fmt: n => fmtNum(n, 2) },
];
function weeklyMetricValue(t, key) {
  if (key === 'cph') return t.hours > 0 ? t.haircuts / t.hours : null;
  return t[key];
}

// One row per week-of-year (1–53) or month-of-year (1–12), with the current
// and previous calendar year's totals for the chosen metric side by side —
// only rows where at least one of the two years has data are included, and
// multiple periods landing in the same bucket (e.g. a week split between an
// uploaded partial week and a backfilled remainder) are summed together.
function buildYoYRows(periods, granularity, metricKey, currentYear, previousYear) {
  const byYear = new Map();
  periods.forEach(p => {
    let year, bucket;
    if (granularity === 'week') {
      const info = isoWeekInfo(p.startDate);
      year = info.isoYear; bucket = info.week;
    } else {
      year = Number(p.month.slice(0, 4));
      bucket = Number(p.month.slice(5, 7));
    }
    if (year !== currentYear && year !== previousYear) return;
    if (!byYear.has(year)) byYear.set(year, new Map());
    const yearMap = byYear.get(year);
    const existing = yearMap.get(bucket) || { ...EMPTY_TOTALS };
    addInto(existing, periodTotals(p.stores));
    yearMap.set(bucket, existing);
  });

  const curMap = byYear.get(currentYear) || new Map();
  const prevMap = byYear.get(previousYear) || new Map();
  const buckets = Array.from(new Set([...curMap.keys(), ...prevMap.keys()])).sort((a, b) => a - b);
  // Week labels always show the CURRENT year's actual dates for that week
  // number — the previous year's matching week falls a few days off (that's
  // the point of aligning by week-of-year), so one anchor date avoids
  // showing two different, confusing date ranges on the same row.
  const labelFor = b => {
    if (granularity !== 'week') return MONTH_NAMES[b - 1];
    const monday = isoWeekToMonday(currentYear, b);
    return fmtDateRangeLong(monday, addDaysISO(monday, 6));
  };
  // currentSignatureSCount/previousSignatureSCount ride along on every row
  // regardless of which metric is selected (cheap — the totals object is
  // already in hand) so the SS metric's formatter can combine them with the
  // $ value the same way fmtSS does everywhere else in the app, instead of
  // this tab being the one place SS shows up as a bare dollar figure.
  return buckets.map(b => ({
    bucket: b,
    label: labelFor(b),
    current: curMap.has(b) ? weeklyMetricValue(curMap.get(b), metricKey) : null,
    previous: prevMap.has(b) ? weeklyMetricValue(prevMap.get(b), metricKey) : null,
    currentSignatureSCount: curMap.has(b) ? curMap.get(b).signatureSCount : null,
    previousSignatureSCount: prevMap.has(b) ? prevMap.get(b).signatureSCount : null,
  }));
}

function WeeklyTab({ dailyHistory, weeklyHistory }) {
  const [granularity, setGranularity] = useState('week'); // 'week' | 'month'
  const [grouping, setGrouping] = useState('total'); // 'total' | 'dl'
  const [metric, setMetric] = useState('service');
  const [expandedLeader, setExpandedLeader] = useState({});

  const weeks = useMemo(() => buildWeeklySnapshots(dailyHistory, weeklyHistory), [dailyHistory, weeklyHistory]);
  const months = useMemo(() => buildMonthlySnapshots(weeks), [weeks]);
  const periods = granularity === 'week' ? weeks : months;

  if (!periods.length) {
    return <div className="empty-state"><p className="empty-title">No data yet</p><p>Upload a stylist report or run a historical import to see weekly/monthly snapshots.</p></div>;
  }

  const toggleLeader = name => setExpandedLeader(prev => ({ ...prev, [name]: !prev[name] }));
  const currentYear = new Date().getFullYear();
  const previousYear = currentYear - 1;
  const activeMetric = WEEKLY_METRICS.find(m => m.key === metric);

  // For "By DL": every store that appears in ANY period, grouped by leader once.
  const dlGroups = useMemo(() => {
    if (grouping !== 'dl') return [];
    const allCodes = new Set();
    periods.forEach(p => Object.keys(p.stores).forEach(c => allCodes.add(c)));
    const rows = Array.from(allCodes).map(code => ({ code }));
    const groups = groupStoresByLeader(rows);
    return groups.map(g => ({ leaderName: g.leaderName, role: g.role, codes: g.stores.map(s => s.code) }));
  }, [periods, grouping]);

  const totalRows = useMemo(
    () => buildYoYRows(periods, granularity, metric, currentYear, previousYear),
    [periods, granularity, metric, currentYear, previousYear]
  );

  const renderYoYTable = rows => (
    <div className="ledger-scroll">
      <table className="ledger-table">
        <thead>
          <tr>
            <th className="ledger-name-col">{granularity === 'week' ? 'Week' : 'Month'}</th>
            <th>{currentYear}</th>
            <th>{previousYear}</th>
            <th>Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const diff = (r.current != null && r.previous != null) ? r.current - r.previous : null;
            const countDiff = (r.currentSignatureSCount != null && r.previousSignatureSCount != null)
              ? r.currentSignatureSCount - r.previousSignatureSCount : null;
            return (
              <tr key={r.bucket}>
                <td className="ledger-name-col">{r.label}</td>
                <td>{r.current != null ? activeMetric.fmt(r.current, { signatureSCount: r.currentSignatureSCount }) : '—'}</td>
                <td>{r.previous != null ? activeMetric.fmt(r.previous, { signatureSCount: r.previousSignatureSCount }) : '—'}</td>
                <td className={vsGoalClass(diff)}>{diff != null ? `${diff >= 0 ? '+' : ''}${activeMetric.fmt(diff, { signatureSCount: countDiff })}` : '—'}</td>
              </tr>
            );
          })}
          {!rows.length && <tr><td colSpan={4} className="empty-note" style={{ textAlign: 'center', padding: 16 }}>No {currentYear}/{previousYear} data yet for this view.</td></tr>}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="tab-content">
      <p className="section-hint">
        Year-over-year comparison — {currentYear} on the left, {previousYear} on the right, aligned by {granularity === 'week' ? 'week of the year' : 'calendar month'}.
      </p>
      <p className="section-hint">Tap a metric to switch what the table below compares.</p>
      <div className="summary-grid">
        {WEEKLY_METRICS.map(m => (
          <button
            key={m.key}
            className={`summary-tile ${metric === m.key ? 'summary-tile--active' : ''}`}
            onClick={() => setMetric(m.key)}
          >
            <p className="summary-tile-label">{m.label}</p>
          </button>
        ))}
      </div>

      <div className="ledger-head-row">
        <div className="view-toggle">
          <button className={`view-toggle-btn ${granularity === 'week' ? 'active' : ''}`} onClick={() => setGranularity('week')}>By Week</button>
          <button className={`view-toggle-btn ${granularity === 'month' ? 'active' : ''}`} onClick={() => setGranularity('month')}>By Month</button>
        </div>
        <div className="view-toggle">
          <button className={`view-toggle-btn ${grouping === 'total' ? 'active' : ''}`} onClick={() => setGrouping('total')}>Company Total</button>
          <button className={`view-toggle-btn ${grouping === 'dl' ? 'active' : ''}`} onClick={() => setGrouping('dl')}>By DL</button>
        </div>
      </div>

      {grouping === 'total' && renderYoYTable(totalRows)}

      {grouping === 'dl' && (
        <div className="dl-list">
          {dlGroups.map(g => {
            const isOpen = !!expandedLeader[g.leaderName];
            const rows = isOpen ? buildYoYRows(
              periods.map(p => {
                const subset = {};
                g.codes.forEach(c => { if (p.stores[c]) subset[c] = p.stores[c]; });
                return { ...p, stores: subset };
              }),
              granularity, metric, currentYear, previousYear
            ) : [];
            return (
              <div key={g.leaderName} className="dl-card">
                <button className="dl-card-head" onClick={() => toggleLeader(g.leaderName)}>
                  <div className="dl-card-name-wrap">
                    <span className={`dl-chevron ${isOpen ? 'dl-chevron--open' : ''}`}>▸</span>
                    <span className="dl-card-name">{g.leaderName}</span>
                    <span className="dl-card-count">{g.role} · {g.codes.length} store{g.codes.length !== 1 ? 's' : ''}</span>
                  </div>
                </button>
                {isOpen && <div className="dl-store-table">{renderYoYTable(rows)}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── AI Chat widget ("Tilly") ───────────────────────────────────────────────
// Summarizes what's currently loaded into a compact text blob sent alongside
// each question, so the AI answers from your real numbers instead of guessing.
// Covers the live report AND the full permanent history (every Historical
// Import + every weekly upload, ever), rolled up by month so it stays compact.
function monthRange(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const start = `${monthKey}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const end = `${monthKey}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}
// Compact "who sold the most X" lookup: top N names by Sales/Retail/Color,
// one line per month (or per store per month), built from the same
// per-employee data the date-range tabs use (getRangeTotals +
// mergeEmployeesInto/finalizeEmployee) — without this, Tilly has zero
// visibility into any employee, historical or current.
function topEmployeeLine(employees, n = 5) {
  if (!employees.length) return null;
  const topBy = key => [...employees].sort((a, b) => (b[key] || 0) - (a[key] || 0)).slice(0, n)
    .map(e => `${e.name} $${Math.round(e[key] || 0)}`).join(', ');
  return `Sales: ${topBy('sales')} | Retail: ${topBy('retail')} | Color: ${topBy('colorSales')}`;
}
function buildAIContext(report, fallbackEmployeesByStore, history, weeklyHistory, goals, reviews, employeeRoster, reviewNotes, goldCombs, managers, milestoneGoals, news, events, points, hsaSignups, leases, newsReads, giftCardHistory, lpData, focusStylists, salonChecks, payTracker = null, myNumbersSummary = null, salonQuestions = null, worksheets = null) {
  const employeesForCodeCtx = code => {
    if (report && !isReportStale(report)) return report.stores.find(st => st.code === code)?.employees || null;
    return fallbackEmployeesByStore?.[code] || null;
  };
  const lines = [];

  // Static reference info, independent of any report/date — who manages
  // which stores, so a question naming a leader ("Amber's stores", "how did
  // Lisa Hair's group do") can be resolved instead of coming back empty.
  lines.push('DL / AREA SUPERVISOR STORE GROUPINGS (who manages which stores — use this whenever a question references a leader by name; every store below belongs to exactly one of these leaders):');
  leaderSections().forEach(sec => {
    sec.leaders.forEach(l => {
      const storeNames = l.storeCodes.map(c => STORE_CODE_TO_NAME[c] || `Store ${c}`).join(', ');
      const reports = isPresenting() ? null : DIRECT_REPORTS[l.name];
      lines.push(`${l.name} (${sec.role}): ${storeNames}${reports ? ` — also oversees ${reports.join(', ')} and everyone below them` : ''}`);
    });
  });
  lines.push('');

  // Store managers — user-maintained (Setup > Managers), independent of any
  // report/date, so "who's the manager at X" resolves without needing the
  // current period loaded.
  if (managers && Object.keys(managers).length) {
    lines.push('STORE MANAGERS (who manages each individual store day-to-day, as distinct from the DL/Area Supervisor above):');
    Object.entries(managers).forEach(([code, name]) => {
      if (name) lines.push(`${STORE_CODE_TO_NAME[code] || `Store ${code}`}: ${name}`);
    });
    lines.push('');
  }

  // Homepage news & events — user-posted, independent of any report/date, so
  // "what's new" or "what's coming up" resolves without needing a period loaded.
  if (news && news.length) {
    lines.push('NEWS & UPDATES posted on the Homepage/News tab (most recent first):');
    [...news].sort((a, b) => (b.date || '').localeCompare(a.date || '')).forEach(n => {
      let signoffNote = '';
      if (n.requireSignoff) {
        const dlNames = leaderSections().find(sec => sec.role === 'District Leaders')?.leaders.map(l => l.name) || [];
        const confirmed = new Set((newsReads || []).filter(r => r.newsId === n.id).map(r => normalizeName(r.userName)));
        const pending = dlNames.filter(name => !confirmed.has(normalizeName(name)));
        signoffNote = ` [requires DL sign-off — ${pending.length ? `still waiting on ${pending.join(', ')}` : 'all DLs confirmed'}]`;
      }
      lines.push(`${n.date}: ${n.title}${n.group ? ` [group: ${n.group}]` : ''}${n.body ? ` — ${n.body}` : ''}${getNewsPdfs(n).length ? ` [PDF attachments: ${getNewsPdfs(n).map(p => p.name).join(', ')}]` : ''}${n.link ? ` [link: ${n.link}]` : ''}${signoffNote}`);
    });
    lines.push('');
  }
  if (events && events.length) {
    lines.push('UPCOMING/RECENT EVENTS on the Homepage calendar (sorted by date):');
    [...events].sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(ev => {
      const dateLabel = ev.endDate ? `${ev.date} to ${ev.endDate}` : ev.date;
      lines.push(`${dateLabel}: ${ev.title}${ev.description ? ` — ${ev.description}` : ''}`);
    });
    lines.push('');
  }

  // HSA (Hair Stylist Academy) class schedule + who's signed up — the
  // classes themselves are already in the events list above (tagged
  // `source: 'hsa'`); this adds the roster so a question like "who signed
  // up for the fade class" or "how many people are in HSA on the 5th" can
  // be answered without re-deriving it from the raw sign-up list.
  const hsaClasses = (events || []).filter(ev => ev.source === 'hsa');
  if (hsaClasses.length) {
    const todayISO = new Date().toISOString().slice(0, 10);
    lines.push('HSA CLASS SIGN-UPS (upcoming or still in progress, sorted by date):');
    hsaClasses.filter(c => (c.endDate || c.date) >= todayISO).sort((a, b) => a.date.localeCompare(b.date)).forEach(c => {
      const names = (hsaSignups || []).filter(s => s.classId === c.id).map(s => `${s.name}${s.store ? ` (${s.store}${s.dl ? `, DL: ${s.dl}` : ''})` : ''}`);
      const dateLabel = c.endDate && c.endDate !== c.date ? `${c.date} to ${c.endDate}` : c.date;
      lines.push(`${dateLabel} — ${c.eventType}${c.location ? ` @ ${c.location}` : ''}${c.time ? ` (${c.time})` : ''}: ${names.length ? names.join(', ') : 'no one signed up yet'}`);
    });
    lines.push('');
  }

  // Tillie's Nest points — the logged-in user's own balance always; a
  // company-wide summary only for the owner (everyone's balances are only
  // ever fetched for that role, matching how Tillie's other data is already
  // naturally role-scoped).
  if (points) {
    lines.push(`TILLIE'S NEST POINTS: you (${points.selfName}) have ${points.selfBalance} point(s).`);
    lines.push(`1 point = $1. ${NEST_OPEN ? '' : 'The shop is a preview only leadership can see; nobody can redeem yet. Ideas with made-up sample prices: ' + REWARD_IDEAS.map(r => `${r.name} $${r.cost}`).join(', ') + '. '}${points.rewards?.length ? `Rewards: ${points.rewards.join(', ')}.` : ''}`);
    if (points.companyWide) {
      const { totalOutstanding, topBalances, pendingRedemptions } = points.companyWide;
      lines.push(`Company-wide: ${totalOutstanding} point(s) currently outstanding across everyone, ${pendingRedemptions} redemption(s) awaiting fulfillment.`);
      if (topBalances.length) lines.push(`Top balances: ${topBalances.map(b => `${b.employeeName} (${b.balance})`).join(', ')}`);
    }
    lines.push('');
  }

  // CPD (Cuts Per Day) — same figures the Overview tab's CPD tile shows by
  // default: month-to-date vs the same dates last year.
  if (history && Object.keys(history).length) {
    const { start, end } = getCurrentMonthRange();
    const cur = getStoreCutsPerDay(history, weeklyHistory, start, end);
    const ly = getStoreCutsPerDay(history, weeklyHistory, shiftYearISO(start, -1), shiftYearISO(end, -1));
    const codes = Object.keys(cur);
    if (codes.length) {
      const f = v => (v == null ? 'n/a' : v.toFixed(1));
      lines.push(`CUTS PER DAY (CPD), month-to-date ${start} through ${end} vs the same dates last year — average haircuts per day a store was open (days with 0 cuts, e.g. closures, don't count). Company figure is the average per store per day. Shown on the Overview tab as "this year|last year":`);
      lines.push(`Company: ${f(companyCpd(cur, codes))} this year vs ${f(companyCpd(ly, codes))} last year`);
      codes.forEach(code => lines.push(`${STORE_CODE_TO_NAME[code] || `Store ${code}`}: ${f(cpdOf(cur[code]))} vs ${f(cpdOf(ly[code]))} last year`));
      lines.push('');
    }
  }

  // Year-over-year — the green/red change under each Overview tile, here
  // month-to-date vs the same dates last year, like-for-like stores only.
  if (history && Object.keys(history).length) {
    const { start, end } = getCurrentMonthRange();
    const curT = getRangeTotals(history, weeklyHistory, start, end);
    const lyT = getRangeTotals(history, weeklyHistory, shiftYearISO(start, -1), shiftYearISO(end, -1));
    const codes = Object.keys(curT).filter(c => lyT[c]);
    if (codes.length) {
      const keys = [['sales', 'Net Sales'], ['haircuts', 'Cuts'], ['colorSales', 'Color Sales'], ['retail', 'Retail'], ['signatureS', 'SS $'], ['otherServices', 'Other Svcs'], ['tsth', 'TSTH'], ['avgTicket', 'Avg Ticket'], ['totalHours', 'Total Hours']];
      const line = (cur, ly) => keys.map(([k, label]) => {
        const ch = yoyChange(k, cur[k], ly[k]);
        return ch ? `${label} ${YOY_DIFF_FMT[k](cur[k])} vs ${YOY_DIFF_FMT[k](ly[k])} (${ch.pct}, ${ch.diff})` : null;
      }).filter(Boolean).join('; ');
      lines.push(`YEAR-OVER-YEAR, month-to-date ${start} through ${end} vs the same dates last year, only the ${codes.length} store(s) with data in both years (shown in green/red under each Overview tile):`);
      lines.push(`Company: ${line(rollupRows(codes.map(c => historyTotalsToReportShape(curT[c]))), rollupRows(codes.map(c => historyTotalsToReportShape(lyT[c]))))}`);
      codes.forEach(c => lines.push(`${STORE_CODE_TO_NAME[c] || `Store ${c}`}: ${line(historyTotalsToReportShape(curT[c]), historyTotalsToReportShape(lyT[c]))}`));
      lines.push('');
    }
  }

  // Milestone goals — Goal is the number a store HAS to hit this month,
  // Milestone is a stretch target above it; both compared against
  // month-to-date sales (not the current report period, which may only be
  // a single week) since these are updated/reset monthly.
  if (milestoneGoals && Object.keys(milestoneGoals).length) {
    const { start, end } = getCurrentMonthRange();
    const mtdTotals = getRangeTotals(history, weeklyHistory, start, end);
    lines.push(`MILESTONE GOALS, month-to-date (${start} through ${end} — Store: month-to-date Sales vs Goal (have to hit) vs Milestone (stretch)):`);
    Object.entries(milestoneGoals).forEach(([code, g]) => {
      if (g.goal == null && g.milestone == null) return;
      const actual = historyTotalsToReportShape(mtdTotals[code] || {}).sales || 0;
      const pctStr = g.milestone ? ` (${Math.round((actual / g.milestone) * 100)}% of milestone)` : '';
      lines.push(`${STORE_CODE_TO_NAME[code] || `Store ${code}`}: MTD Sales $${Math.round(actual)}, Goal ${g.goal != null ? `$${Math.round(g.goal)}` : 'n/a'}, Milestone ${g.milestone != null ? `$${Math.round(g.milestone)}` : 'n/a'}${pctStr}`);
    });
    lines.push('');
  }

  // Focus stylists (DL/leadership picks with TSTH/CPH goals) vs their
  // month-to-date actuals. Already scoped server-side: a DL's list only has
  // their own stores, managers/employees get names only (no goals).
  // A focus lasts one month, so only this month's list is current.
  const focusThisMonth = focusEntriesList(focusStylists).filter(e => e.month === focusMonthKey());
  const focusEntries = focusThisMonth.filter(e => e.tsthGoal != null);
  if (focusThisMonth.length && !focusEntries.length) {
    lines.push(`FOCUS STYLISTS this month (they show a FOCUS STYLIST tag in the app): ${focusThisMonth.map(e => `${e.name} (${STORE_CODE_TO_NAME[e.code] || `Store ${e.code}`})`).join(', ')}`, '');
  }
  if (focusEntries.length) {
    const { start, end } = getCurrentMonthRange();
    const mtdTotals = getRangeTotals(history, weeklyHistory, start, end);
    lines.push(`FOCUS STYLISTS this month (picked by DLs/leadership on the Focus Stylist tab, with goals; each focus lasts one month), month-to-date ${start} through ${end}:`);
    focusEntries.forEach(e => {
      const emp = (historyTotalsToReportShape(mtdTotals[e.code] || {}).employees || []).find(x => focusKey(x.name) === focusKey(e.name));
      const dl = getLeaderForStoreCode(e.code)?.leaderName || 'no DL';
      lines.push(`${e.name} (${STORE_CODE_TO_NAME[e.code] || `Store ${e.code}`}, DL ${dl}): TSTH goal $${Number(e.tsthGoal).toFixed(2)}, MTD TSTH ${emp?.tsth != null ? `$${emp.tsth.toFixed(2)}` : 'no data'}; CPH goal ${Number(e.cphGoal).toFixed(2)}, MTD CPH ${emp?.cph != null ? emp.cph.toFixed(2) : 'no data'}. Added ${e.addedAt || '?'} by ${e.addedBy || '?'}.`);
    });
    lines.push('');
  }

  // Shear Check salon visits (owner, DLs, and managers for their own store;
  // already scoped by the server).
  const scVisits = salonCheckList(salonChecks);
  if (scVisits.length) {
    const pctStr = x => (x == null ? 'n/a' : `${Math.round(x * 100)}%`);
    const avgOf = list => { const v = list.filter(x => x.score != null); return v.length ? v.reduce((a, x) => a + x.score, 0) / v.length : null; };
    lines.push(`SHEAR CHECK SALON VISITS (the Shear Check tab: an in-person salon checklist, currently ${checklistItems(activeChecklist(salonQuestions)).length} items across ${activeChecklist(salonQuestions).filter(s => s.items.length).length} areas, each marked Yes/No/N/A; leadership can add or delete questions, and each saved visit keeps the questions and score it was filled out with, so older visits may have a different number of questions; score = Yes ÷ (Yes + No), N/A not counted; a DL or leadership can send each saved visit to the executive team, the store's DL, and/or the store's manager with three separate buttons). ${scVisits.length} visit(s) on file, all-time average ${pctStr(avgOf(scVisits))}.`);
    const byCode = {};
    scVisits.forEach(v => { (byCode[v.code] = byCode[v.code] || []).push(v); });
    Object.entries(byCode).forEach(([code, list]) => {
      const last = list[0];
      const noItems = checklistItems(visitChecklist(last)).filter(i => last.answers?.[i.id] === 'no').map(i => `${i.label}${last.notes?.[i.id] ? ` (${last.notes[i.id]})` : ''}`);
      lines.push(`${STORE_CODE_TO_NAME[code] || `Store ${code}`} (DL ${getLeaderForStoreCode(code)?.leaderName || 'none'}): ${list.length} visit(s), average ${pctStr(avgOf(list))}; last visit ${last.date} by ${last.by || '?'} scored ${pctStr(last.score)}${noItems.length ? `; marked No: ${noItems.join('; ')}` : ''}${salonCheckPhotoPaths(last).length ? `; ${salonCheckPhotoPaths(last).length} photo(s) attached, in ${visitChecklist(last).filter(s => last.photos?.[s.id]?.length).map(s => s.title).join(', ')} (you can't see the pictures, only that they exist; they're in Past Visits and the DL email)` : ''}${last.followUp ? `; follow-up for next visit: ${last.followUp}` : ''}${scSentText(last) ? `; last visit${scSentText(last).replace(' · ', ' ')}` : '; last visit not emailed to anyone yet'}. Earlier scores: ${list.slice(1, 6).map(v => `${v.date} ${pctStr(v.score)}`).join(', ') || 'none'}.`);
    });
    lines.push('');
  }

  // Worksheets tab (owner, DLs, managers; a DL's or manager's copy is already scoped by the server).
  const wsText = worksheetsContext(worksheets, code => STORE_CODE_TO_NAME[code] || `Store ${code}`, code => getLeaderForStoreCode(code)?.leaderName);
  if (wsText) lines.push(wsText);

  // Leases — owner-only, so `leases` only arrives non-null when the caller
  // is the owner (see AIChatWidget's call site); a non-owner's context
  // never includes this section at all, matching the tab's own visibility.
  if (leases && Object.keys(leases).length) {
    const todayISO = new Date().toISOString().slice(0, 10);
    const upcoming = flattenLeaseCriticalDates(leases).filter(d => d.date >= todayISO).slice(0, 8);
    const expiringSoon = getExpiringLeases(leases, todayISO);
    const fileCount = Object.values(leases).reduce((sum, r) => sum + (r.files?.length || 0), 0);
    lines.push(`LEASES (${Object.keys(leases).length} store(s) on file, ${fileCount} document(s) uploaded): next upcoming critical dates —`);
    if (upcoming.length) upcoming.forEach(d => lines.push(`${d.date} — ${d.storeName}: ${d.label}${d.notes ? ` (${d.notes})` : ''}`));
    else lines.push('none upcoming.');
    if (expiringSoon.length) lines.push(`Leases expiring within 180 days: ${expiringSoon.map(e => `${e.storeName} (${e.termEnd})`).join(', ')}.`);
    lines.push('');
  }

  // `currentStoreRows`/`currentAllEmployees` are reused below by the
  // Employee Start Dates cross-reference, whichever source fed them here.
  lines.push('METRIC NOTE: Other Services $ and OPC (Other Services per cut) INCLUDE Signature Service $ (the POS definition, used everywhere on the site since 2026-12-05). Signature Service (SS) $ and count are still their own stat too, so SS dollars appear both in SS and inside Other Services; never add them together.');
  let currentStoreRows = [];
  let currentAllEmployees = [];
  if (report && !isReportStale(report)) {
    const t = report.companyTotals;
    lines.push(`CURRENT REPORT PERIOD: ${report.dateRangeLabel || 'unknown'}`);
    lines.push(`Company totals — Sales: $${Math.round(t.sales)}, Avg Ticket: $${t.avgTicket != null ? t.avgTicket.toFixed(2) : 'n/a'}, TSTH: $${t.tsth != null ? t.tsth.toFixed(2) : 'n/a'}, Total Hours: ${Math.round(t.totalHours)}, Color Sales: $${Math.round(t.colorSales)}, Retail: $${Math.round(t.retail)}, CPC: ${t.cpc != null ? t.cpc.toFixed(2) : 'n/a'}, RPC: ${t.rpc != null ? t.rpc.toFixed(2) : 'n/a'}, Other Services: $${Math.round(t.otherServices || 0)}, OPC: ${t.opc != null ? t.opc.toFixed(2) : 'n/a'}, Cuts: ${Math.round(t.haircuts || 0)}, CPH: ${t.cph != null ? t.cph.toFixed(2) : 'n/a'}`);
    lines.push('');
    lines.push('Per-store totals for the CURRENT period (Store: Sales, Avg Ticket, TSTH, Hours, Color, Retail, CPC, RPC, Other Services, OPC, Cuts, CPH; goals are in MONTHLY GOALS below):');
    report.stores.forEach(s => {
      const st = s.totals;
      lines.push(`${s.name}: Sales $${Math.round(st.sales)}, Avg Ticket $${st.avgTicket != null ? st.avgTicket.toFixed(2) : 'n/a'}, TSTH $${st.tsth != null ? st.tsth.toFixed(2) : 'n/a'}, Hours ${Math.round(st.totalHours)}, Color $${Math.round(st.colorSales)}, Retail $${Math.round(st.retail)}, CPC ${st.cpc != null ? st.cpc.toFixed(2) : 'n/a'}, RPC ${st.rpc != null ? st.rpc.toFixed(2) : 'n/a'}, Other Services $${Math.round(st.otherServices || 0)}, OPC ${st.opc != null ? st.opc.toFixed(2) : 'n/a'}, Cuts ${Math.round(st.haircuts || 0)}, CPH ${st.cph != null ? st.cph.toFixed(2) : 'n/a'}`);
    });
    currentStoreRows = report.stores.map(s => ({ name: s.name, code: s.code, ...s.totals }));
    currentAllEmployees = report.allEmployees || [];
  } else {
    // No live report, or it's aged past REPORT_STALE_AFTER_DAYS — same
    // month-to-date historical fallback the six main tabs use.
    const { start, end } = getCurrentMonthRange();
    const totals = getRangeTotals(history, weeklyHistory, start, end);
    currentStoreRows = Object.entries(totals).map(([code, tt]) => ({ name: STORE_CODE_TO_NAME[code] || `Store ${code}`, code, ...historyTotalsToReportShape(tt) }));
    currentAllEmployees = currentStoreRows.flatMap(s => (s.employees || []).map(e => ({ ...e, store: s.name })));
    const t = rollupRows(currentStoreRows);
    lines.push(`CURRENT REPORT PERIOD: ${fmtDateLong(start)} – ${fmtDateLong(end)} (month-to-date — no current Stylist Report on file, sourced from Sales-Accrual/Attendance instead)`);
    lines.push(`Company totals — Sales: $${Math.round(t.sales)}, Avg Ticket: $${t.avgTicket != null ? t.avgTicket.toFixed(2) : 'n/a'}, TSTH: $${t.tsth != null ? t.tsth.toFixed(2) : 'n/a'}, Total Hours: ${Math.round(t.totalHours)}, Color Sales: $${Math.round(t.colorSales)}, Retail: $${Math.round(t.retail)}, CPC: ${t.cpc != null ? t.cpc.toFixed(2) : 'n/a'}, RPC: ${t.rpc != null ? t.rpc.toFixed(2) : 'n/a'}, Other Services: $${Math.round(t.otherServices || 0)}, OPC: ${t.opc != null ? t.opc.toFixed(2) : 'n/a'}, Cuts: ${Math.round(t.haircuts || 0)}, CPH: ${t.cph != null ? t.cph.toFixed(2) : 'n/a'}, SS: ${Math.round(t.signatureSCount || 0)}|$${Math.round(t.signatureS || 0)}, Retail Attach % (Color): ${t.retailAttachPct != null ? `${(t.retailAttachPct * 100).toFixed(0)}% (${t.colorTicketsWithRetail}/${t.colorTicketCount} color tickets)` : 'n/a (no Invoice No-linked Sales-Accrual data for this range)'}, Retail Attach % (Signature Service): ${t.signatureAttachPct != null ? `${(t.signatureAttachPct * 100).toFixed(0)}% (${t.signatureTicketsWithRetail}/${t.signatureTicketCount} SS tickets)` : 'n/a (no Invoice No-linked Sales-Accrual data for this range)'}`);
    lines.push('');
    lines.push(`Guests (distinct Sales-Accrual invoices) this period: ${Math.round(t.guests || 0)}. Avg Ticket = sales ÷ guests (not ÷ cuts); it falls back to sales ÷ cuts only where there's no invoice data.`);
    lines.push('Per-store totals for the CURRENT period (Store: Sales, Avg Ticket, TSTH, Hours, Color, Retail, CPC, RPC, Other Services, OPC, Cuts, CPH, Retail Attach % for Color and Signature Service (real, computed from Sales-Accrual ticket linkage — n/a if this range has no Invoice No data); goals are in MONTHLY GOALS below):');
    currentStoreRows.forEach(s => {
      const attachStr = s.retailAttachPct != null ? `${(s.retailAttachPct * 100).toFixed(0)}% (${s.colorTicketsWithRetail}/${s.colorTicketCount})` : 'n/a';
      const sigAttachStr = s.signatureAttachPct != null ? `${(s.signatureAttachPct * 100).toFixed(0)}% (${s.signatureTicketsWithRetail}/${s.signatureTicketCount})` : 'n/a';
      lines.push(`${s.name}: Sales $${Math.round(s.sales)}, Avg Ticket $${s.avgTicket != null ? s.avgTicket.toFixed(2) : 'n/a'}, TSTH $${s.tsth != null ? s.tsth.toFixed(2) : 'n/a'}, Hours ${Math.round(s.totalHours)}, Color $${Math.round(s.colorSales)}, Retail $${Math.round(s.retail)}, CPC ${s.cpc != null ? s.cpc.toFixed(2) : 'n/a'}, RPC ${s.rpc != null ? s.rpc.toFixed(2) : 'n/a'}, Other Services $${Math.round(s.otherServices || 0)}, OPC ${s.opc != null ? s.opc.toFixed(2) : 'n/a'}, Cuts ${Math.round(s.haircuts || 0)}, CPH ${s.cph != null ? s.cph.toFixed(2) : 'n/a'}, Retail Attach % (Color) ${attachStr}, Retail Attach % (Signature Service) ${sigAttachStr}`);
    });
  }
  if (currentAllEmployees.length) {
    const line = topEmployeeLine(currentAllEmployees);
    if (line) { lines.push(''); lines.push(`TOP EMPLOYEES THIS PERIOD (top 5 each, quick reference) — ${line}`); }
    lines.push('');
    lines.push('EVERY EMPLOYEE THIS PERIOD (Name @ Store: Sales, Color, Retail, Cuts, Hours, CPH):');
    currentAllEmployees.forEach(e => {
      lines.push(`${e.name} @ ${e.store}: Sales $${Math.round(e.sales)}, Color $${Math.round(e.colorSales)}, Retail $${Math.round(e.retail)}, Cuts ${Math.round(e.haircuts || 0)}, Hours ${Math.round(e.totalHours)}, CPH ${e.cph != null ? e.cph.toFixed(2) : 'n/a'}`);
    });
  }

  // The collective heat bars at the top of the Retail/Color/SS/Gift Cards tabs.
  if (goals && Object.keys(goals).length) {
    const { start, end } = getCurrentMonthRange();
    const totals = getRangeTotals(history, weeklyHistory, start, end);
    const shapes = Object.fromEntries(Object.entries(totals).map(([code, t]) => [code, historyTotalsToReportShape(t)]));
    const giftPeriod = giftCardPeriodFor(start, end);
    const gifts = getGiftCardRangeTotals(giftCardHistory || {}, giftPeriod ? giftPeriod.start : start, end);
    const pace = goalPace(start, end);
    const progress = [
      ['Retail $', 'retailGoal', c => shapes[c]?.retail, fmt$],
      ['Bottles', 'bottleGoal', c => shapes[c]?.bottles, fmtInt],
      ['Color $', 'colorGoal', c => shapes[c]?.colorSales, fmt$],
      ['Signature Services (count)', 'signatureSGoal', c => shapes[c]?.signatureSCount, fmtInt],
      [giftPeriod ? `Gift Cards $ (this goal runs ${giftPeriod.label}, so this counts sales since ${giftPeriod.start}; pace mark ${Math.round((periodPace(giftPeriod, end) || 0) * 100)}% of that period)` : 'Gift Cards $', 'giftCardGoal', c => gifts[c]?.giftCards, fmt$],
    ].map(([label, field, actualOf, f]) => {
      const c = collectiveGoal([...Object.keys(goals), ...Object.keys(shapes), ...Object.keys(gifts)], code => (giftPeriod && field === 'giftCardGoal' ? giftCardPeriodGoal(goals, code, giftPeriod) : goalForRange(goals, code, field, start, end).value), actualOf);
      return c.goal > 0 ? `${label} ${f(c.actual)} of ${f(c.goal)} (${Math.round((c.actual / c.goal) * 100)}%, ${c.stores} stores with a goal${c.noGoalStores ? `; the ${f(c.actual)} includes ${f(c.noGoalActual)} from ${c.noGoalStores} stores with no goal` : ''})` : null;
    }).filter(Boolean);
    if (progress.length) {
      lines.push(`COLLECTIVE GOAL PROGRESS, month-to-date ${start} through ${end}, the stores this login can see added together. Sales count every store, with or without a goal; the goal adds up the stores that have one${pace != null ? `; pace mark ${Math.round(pace * 100)}% of the month (days finished ÷ days in the month): at or ahead of it is green, within 10% of it is gold, further behind is red` : ''}: ${progress.join('; ')}.`, '');
    }
  }

  // Monthly Goals (Goals tab), stored as `<field>:YYYY-MM` on store_goals.
  // These are the only goals on the site. Listed for this month and next,
  // alongside the reference figures DLs saw. A DL's goals never include
  // giftCardGoal (the server strips it).
  if (goals && Object.keys(goals).length) {
    const thisMonth = getCurrentMonthRange().start.slice(0, 7);
    [thisMonth, shiftMonthKey(thisMonth, 1)].forEach(mk => {
      const rows = Object.entries(goals).filter(([, g]) => g && MONTHLY_GOAL_FIELDS.some(f => g[monthlyGoalKey(f.key, mk)] != null));
      if (!rows.length) return;
      const ly = monthlyReference(history, weeklyHistory, shiftMonthKey(mk, -12));
      const pm = monthlyReference(history, weeklyHistory, shiftMonthKey(mk, -1));
      const refStr = r => (r ? `Cuts ${r.cuts}, CPD ${r.cpd != null ? r.cpd.toFixed(1) : 'n/a'}, Sales $${Math.round(r.sales)}, Daily Avg ${r.daily != null ? `$${Math.round(r.daily)}` : 'n/a'}, Weekly Avg ${r.weekly != null ? `$${Math.round(r.weekly)}` : 'n/a'}` : 'no data');
      lines.push(`MONTHLY GOALS for ${fmtMonthLong(mk)} (for this month only, set on the Goals tab: Sales $ by leadership, broken into per-day (over the days stores are open; every store closes New Year's Day, Easter, Thanksgiving and Christmas) and per-week (the daily goal × 7); the reference Weekly Avg is sales ÷ (open days ÷ 7); Retail $, Color $, Bottles (unit count), Signature Service (count of services, NOT dollars), Retail Attach % (share of color tickets that also have a retail item), Bottle-to-Color % and Bottle-to-SS % (bottles per color service / per Signature Service; goal-only, no actual is computed) by DLs; Gift Cards $ by the owner only. The app's tabs show the FULL monthly goal for the month(s) being viewed, not scaled to the dates (so a week view compares a week of sales against the whole month's goal; vs Goal there is progress toward the month). A store with no goal for a month has no goal at all; there are no standing goals any more; reference = same month last year (${fmtMonthLong(shiftMonthKey(mk, -12))}) and the month before (${fmtMonthLong(shiftMonthKey(mk, -1))})):`);
      rows.forEach(([code, g]) => {
        const v = f => g[monthlyGoalKey(f, mk)];
        const money = n => `$${Math.round(n)}`;
        const sb = salesGoalBreakdown(v('salesGoal'), mk);
        const goalStr = MONTHLY_GOAL_FIELDS.filter(f => f.key !== 'salesGoal' && (!f.giftCards || v(f.key) != null)).map(f => {
          const val = v(f.key);
          return `${f.label} Goal ${val == null ? 'none' : f.money ? money(val) : f.pct ? `${val}%` : val}`;
        }).join(', ');
        lines.push(`${STORE_CODE_TO_NAME[code] || `Store ${code}`}: Sales Goal ${money(v('salesGoal'))}${sb ? ` ($${Math.round(sb.daily)}/day, $${Math.round(sb.weekly)}/week)` : ''}, ${goalStr} | ${fmtMonthLong(shiftMonthKey(mk, -12))}: ${refStr(ly[code])} | ${fmtMonthLong(shiftMonthKey(mk, -1))}: ${refStr(pm[code])}`);
      });
      lines.push('');
    });
  }

  // Store Budgets — NOT the CURRENT REPORT PERIOD above; budgets run on
  // their own semi-monthly cycle (getCurrentBudgetPeriodRange), same as the
  // Budgets tab, so this always recomputes its own range independently
  // rather than reusing currentStoreRows.
  {
    const budgetRange = getCurrentBudgetPeriodRange();
    const budgetTotals = getRangeTotals(history, weeklyHistory, budgetRange.start, budgetRange.end);
    const budgetRows = Object.entries(budgetTotals).map(([code, t]) => ({ name: STORE_CODE_TO_NAME[code] || `Store ${code}`, code, ...historyTotalsToReportShape(t) }));
    if (budgetRows.length) {
      lines.push('');
      lines.push(`STORE BUDGETS for the current budget period, ${fmtDateLong(budgetRange.start)}–${fmtDateLong(budgetRange.end)} (budgets reset on the 1st, using the 16th–end of the previous month, and on the 16th, using the 1st–15th of the current month; Retail Budget = 40% of Retail sales, Supply = 10% of Color Sales, SS = 10% of Signature Service sales, Total = those three added together; Exeter's SS budget always includes a standing extra $35):`);
      const companyBudget = { retailBudget: 0, supplyBudget: 0, ssBudget: 0, totalBudget: 0 };
      budgetRows.forEach(s => {
        const b = computeStoreBudget(s);
        companyBudget.retailBudget += b.retailBudget; companyBudget.supplyBudget += b.supplyBudget; companyBudget.ssBudget += b.ssBudget; companyBudget.totalBudget += b.totalBudget;
        lines.push(`${s.name}: Retail Budget $${Math.round(b.retailBudget)}, Supply $${Math.round(b.supplyBudget)}, SS $${Math.round(b.ssBudget)}, Total $${Math.round(b.totalBudget)}`);
      });
      lines.push(`Company totals — Retail Budget $${Math.round(companyBudget.retailBudget)}, Supply $${Math.round(companyBudget.supplyBudget)}, SS $${Math.round(companyBudget.ssBudget)}, Total $${Math.round(companyBudget.totalBudget)}`);
    }
  }

  // Employee roster (start dates) — company-wide, not just recent hires, so
  // "when did X start" works for anyone, not only people hired in the last
  // 60 days (that's just what the Employees tab's New Hires sort narrows to).
  // Enriched with Store/DL whenever the name matches someone in the current
  // period (whichever source fed currentStoreRows/currentAllEmployees above),
  // same matching the New Hires sort itself does.
  if (employeeRoster?.employees?.length) {
    lines.push('');
    lines.push('EMPLOYEE START DATES (from the Employee Start Dates roster — "60 DAY STYLIST" = started in the last 60 days, shown with their HSA class status; the site highlights 60 Day Stylists with no HSA class done or signed up for; Store/DL shown when the name matches someone in the CURRENT period):');
    const now = Date.now();
    const byName = new Map();
    currentAllEmployees.forEach(e => byName.set(normalizeName(e.name), e));
    const hsaByName = trainingStatusByName(events, hsaSignups, classKeyOf);
    employeeRoster.employees.forEach(e => {
      const daysAgo = Math.floor((now - new Date(e.startDate).getTime()) / DAY_MS);
      const hsa = hsaByName.get(normalizePersonName(e.name));
      const stage = stylistStage(daysAgo);
      const tag = stage === 'sixty' ? ` (60 DAY STYLIST, day ${daysAgo + 1}; HSA / Day 6: ${hsa ? `${hsa.status === 'done' ? 'took' : 'signed up for'} ${hsa.kind} ${hsa.date}` : 'NOT signed up for an HSA or Day 6 class'})` : stage === 'ninety' ? ` (90 DAY STYLIST, day ${daysAgo + 1})` : '';
      const match = byName.get(normalizeName(e.name));
      let storeInfo = '';
      if (match) {
        const storeObj = currentStoreRows.find(s => s.name === match.store);
        const leaderInfo = storeObj ? getLeaderForStoreCode(storeObj.code) : null;
        storeInfo = ` — ${match.store}${leaderInfo ? `, DL: ${leaderInfo.leaderName}` : ''}`;
      }
      lines.push(`${e.name}: started ${fmtDateLong(e.startDate)}${tag}${storeInfo}`);
    });
  }

  // Full permanent history — every Sales-Accrual/Attendance historical import
  // plus every regular weekly upload, ever — rolled up by calendar month so
  // it covers everything without sending years of daily rows.
  const weeks = buildWeeklySnapshots(history, weeklyHistory);
  const months = buildMonthlySnapshots(weeks);
  if (months.length) {
    lines.push('');
    lines.push('NOTE: everything below this point is rolled up to the CALENDAR MONTH — no daily or weekly breakdown is included in this context. If asked about a specific week or day, say so rather than estimating from the monthly figures.');
    lines.push('');
    lines.push('COMPANY-WIDE HISTORY BY MONTH (covers every report ever uploaded — Historical Import backfill and every weekly upload):');
    months.forEach(m => {
      const t = periodTotals(m.stores);
      const cph = t.hours > 0 ? t.haircuts / t.hours : null;
      lines.push(`${m.month}: Sales $${Math.round(t.service + t.retail)}, Color $${Math.round(t.color)}, Retail $${Math.round(t.retail)}, Bottles ${Math.round(t.bottles || 0)}, Gift Cards $${Math.round(t.giftCards)}, SS ${Math.round(t.signatureSCount || 0)}|$${Math.round(t.signatureS || 0)}, Hours ${Math.round(t.hours)}, Cuts ${Math.round(t.haircuts || 0)}, CPH ${cph != null ? cph.toFixed(2) : 'n/a'}`);
    });

    // Per-store breakdown + top employees, computed once per month from the
    // same getRangeTotals() the date-range tabs use — every month, not just
    // a recent window, so "how did Store X do in retail" works for any
    // month that's ever been uploaded, not only the last few.
    lines.push('');
    lines.push('PER-STORE HISTORY BY MONTH (every store, every month on file):');
    const monthlyTotals = new Map();
    months.forEach(m => {
      const { start, end } = monthRange(m.month);
      monthlyTotals.set(m.month, getRangeTotals(history, weeklyHistory, start, end));
    });
    months.forEach(m => {
      lines.push(`${m.month}:`);
      Object.entries(monthlyTotals.get(m.month)).forEach(([code, t]) => {
        const name = STORE_CODE_TO_NAME[code] || `Store ${code}`;
        lines.push(`  ${name}: Sales $${Math.round(t.service + t.retail)}, Color $${Math.round(t.color)}, Retail $${Math.round(t.retail)}, Bottles ${Math.round(t.bottles || 0)}, SS ${Math.round(t.signatureSCount || 0)}|$${Math.round(t.signatureS || 0)}, Hours ${Math.round(t.hours)}, Cuts ${Math.round(t.haircuts || 0)}`);
      });
    });

    lines.push('');
    lines.push('TOP EMPLOYEES BY MONTH, COMPANY-WIDE (top 5 each for Sales, Retail, Color Sales — quick reference only; a name/month missing here means no per-employee data exists for that period):');
    months.forEach(m => {
      const totals = monthlyTotals.get(m.month);
      const companyEmployees = {};
      Object.values(totals).forEach(t => { if (t.employees?.length) mergeEmployeesInto(companyEmployees, t.employees); });
      const line = topEmployeeLine(Object.values(companyEmployees).map(finalizeEmployee));
      if (line) lines.push(`${m.month} — ${line}`);
    });

    // Retail's own item-level breakdown (Item Type "Product" rows from the
    // Sales-Accrual export) — company-wide top 5 by $ per month. Only ever
    // populated by Sales-Accrual imports (the weekly Stylist Report has no
    // item-level detail at all), same source/limitation as Signature S.
    lines.push('');
    lines.push('TOP PRODUCTS BY MONTH, COMPANY-WIDE (top 5 by $ sold — retail products only, from Sales-Accrual imports; a month missing here means no product-level data exists for that period):');
    months.forEach(m => {
      const totals = monthlyTotals.get(m.month);
      const companyProducts = {};
      Object.values(totals).forEach(t => {
        Object.entries(t.products || {}).forEach(([name, v]) => {
          if (!companyProducts[name]) companyProducts[name] = { qty: 0, amount: 0 };
          companyProducts[name].qty += v.qty || 0;
          companyProducts[name].amount += v.amount || 0;
        });
      });
      const top5 = Object.entries(companyProducts).sort((a, b) => b[1].amount - a[1].amount).slice(0, 5);
      if (top5.length) {
        const line = top5.map(([name, v]) => `${name} ($${Math.round(v.amount)}, ${Math.round(v.qty)} sold)`).join('; ');
        lines.push(`${m.month} — ${line}`);
      }
    });

    // Per-store, not just company-wide — needed for anything scoped to a
    // specific leader's stores ("who sold the most retail in Amber's
    // stores in November"): resolve the leader's stores from the DL roster
    // above, then compare just those stores' lines for that month.
    lines.push('');
    lines.push('TOP EMPLOYEES BY MONTH BY STORE (top 3 each for Sales, Retail, Color Sales, per store — cross-reference against the DL/Area Supervisor groupings above to scope to a specific leader):');
    months.forEach(m => {
      const totals = monthlyTotals.get(m.month);
      const storeLines = [];
      Object.entries(totals).forEach(([code, t]) => {
        if (!t.employees?.length) return;
        const name = STORE_CODE_TO_NAME[code] || `Store ${code}`;
        const line = topEmployeeLine(t.employees, 3);
        if (line) storeLines.push(`  ${name} — ${line}`);
      });
      if (storeLines.length) { lines.push(`${m.month}:`); storeLines.forEach(l => lines.push(l)); }
    });

    // Precomputed so a "how did Amber's group do in November" question
    // doesn't depend on correctly adding up several stores' lines by hand —
    // same store-code grouping as the DL roster above.
    lines.push('');
    lines.push('DL / AREA SUPERVISOR ROLLUP BY MONTH (each leader\'s stores summed together):');
    months.forEach(m => {
      const totals = monthlyTotals.get(m.month);
      const leaderLines = [];
      leaderSections().forEach(sec => {
        sec.leaders.forEach(l => {
          const rolled = { service: 0, retail: 0, color: 0, hours: 0, haircuts: 0, otherServices: 0, guests: 0, guestSales: 0 };
          let any = false;
          l.storeCodes.forEach(code => {
            const t = totals[code];
            if (!t) return;
            any = true;
            rolled.service += t.service || 0;
            rolled.retail += t.retail || 0;
            rolled.color += t.color || 0;
            rolled.hours += t.hours || 0;
            rolled.haircuts += t.haircuts || 0;
            rolled.otherServices += t.otherServices || 0;
            rolled.guests += t.guests || 0;
            rolled.guestSales += t.guestSales || 0;
          });
          const rolledSales = rolled.service + rolled.retail;
          const avgTicket = avgTicketOf({ sales: rolledSales, haircuts: rolled.haircuts, guests: rolled.guests, guestSales: rolled.guestSales });
          const opc = rolled.haircuts > 0 ? rolled.otherServices / rolled.haircuts : null;
          if (any) leaderLines.push(`  ${l.name} — Sales $${Math.round(rolledSales)}, Avg Ticket ${avgTicket != null ? `$${avgTicket.toFixed(2)}` : 'n/a'}, Color $${Math.round(rolled.color)}, Retail $${Math.round(rolled.retail)}, Other Services $${Math.round(rolled.otherServices)}, OPC ${opc != null ? opc.toFixed(2) : 'n/a'}, Hours ${Math.round(rolled.hours)}, Cuts ${Math.round(rolled.haircuts)}`);
        });
      });
      if (leaderLines.length) { lines.push(`${m.month}:`); leaderLines.forEach(l => lines.push(l)); }
    });
  }

  if (reviews?.reviews?.length) {
    const all = reviews.reviews;
    const avg = all.reduce((s, r) => s + r.rating, 0) / all.length;
    const neg = all.filter(isNegativeReview);
    const pos = all.filter(isPositiveReview);
    lines.push('');
    lines.push(`REVIEWS: ${all.length} total, average rating ${avg.toFixed(2)}★, ${pos.length} positive (4-5★), ${neg.length} negative (1-3★).`);

    lines.push('');
    lines.push('NEGATIVE REVIEW BUCKETS (keyword-matched from the review text, company-wide, same as the Reviews tab; a review can be in more than one bucket; group count = reviews in any of its buckets):');
    const negBuckets = countBuckets(neg);
    REVIEW_GROUPS.forEach(g => {
      const gCount = negBuckets.groups[g.key] || 0;
      if (!gCount) return;
      lines.push(`${g.label}: ${gCount} — ${g.buckets.map(b => `${b.label} ${negBuckets.buckets[b.key] || 0}`).join(', ')}`);
    });
    lines.push(`Didn't fit a bucket: ${negBuckets.unsorted}. Stars only, no written review: ${negBuckets.noText}.`);
    lines.push('BUCKET TRIGGER LANGUAGE (what each bucket looks for in the review text; use the same language when you read or quote a review yourself. "Not Served / Walked Out" is kept separate on purpose: not served, cancelled, walked out, left):');
    bucketLegendLines().forEach(l => lines.push(`- ${l}`));

    const byStore = new Map();
    all.forEach(r => {
      if (!byStore.has(r.code)) {
        const { name } = resolveStoreName(r.code, r.rawLocation);
        byStore.set(r.code, { name, reviews: [] });
      }
      byStore.get(r.code).reviews.push(r);
    });
    lines.push('');
    lines.push('REVIEWS BY STORE (Store: total, avg rating, negative, positive, without a staff follow-up note):');
    Array.from(byStore.values()).forEach(s => {
      const storeAvg = s.reviews.reduce((a, r) => a + r.rating, 0) / s.reviews.length;
      const storeNeg = s.reviews.filter(isNegativeReview).length;
      const storePos = s.reviews.filter(isPositiveReview).length;
      const noNotes = s.reviews.filter(r => !(reviewNotes?.[reviewKey(r)]?.length)).length;
      const issues = topBuckets(s.reviews.filter(isNegativeReview), 3);
      lines.push(`${s.name}: ${s.reviews.length} total, ${storeAvg.toFixed(2)}★ avg, ${storeNeg} negative, ${storePos} positive, ${noNotes} without a note${issues.length ? `; top negative buckets: ${issues.map(t => `${t.label} ${t.count}`).join(', ')}` : ''}`);
    });

    // Full text is the one place worth capping — hundreds/thousands of
    // reviews accumulated over years would otherwise dominate the whole
    // context. Aggregates above are complete; this is just qualitative
    // color from the most recent negative reviews, so "what are people
    // complaining about" has real quotes to draw on.
    const RECENT_NEGATIVE_LIMIT = 40;
    const recentNegative = [...neg].sort((a, b) => b.postedAt.localeCompare(a.postedAt)).slice(0, RECENT_NEGATIVE_LIMIT);
    if (recentNegative.length) {
      lines.push('');
      lines.push(`MOST RECENT NEGATIVE REVIEWS, up to ${RECENT_NEGATIVE_LIMIT} (full text — older/other negative reviews are only reflected in the counts above, not quoted here):`);
      recentNegative.forEach(r => {
        const { name } = resolveStoreName(r.code, r.rawLocation);
        const notes = reviewNotes?.[reviewKey(r)];
        const noteStr = notes?.length ? ` [followed up: ${notes[notes.length - 1].text}]` : ' [no staff follow-up note]';
        const bks = reviewBucketKeys(r.message);
        const bucketStr = bks.length ? ` [buckets: ${bks.map(bucketShortLabel).join(', ')}]` : '';
        lines.push(`${fmtDateLong(r.postedAt)} — ${name}, ${r.rating}★, ${r.userName || 'Anonymous'}: "${r.message}"${bucketStr}${noteStr}`);
      });
    }

    const RECENT_POSITIVE_LIMIT = 15;
    const recentPositive = [...pos].sort((a, b) => b.postedAt.localeCompare(a.postedAt)).slice(0, RECENT_POSITIVE_LIMIT);
    if (recentPositive.length) {
      lines.push('');
      lines.push(`MOST RECENT POSITIVE REVIEWS, up to ${RECENT_POSITIVE_LIMIT} (full text, for "what are people loving" type questions — older/other positive reviews are only reflected in the counts above):`);
      recentPositive.forEach(r => {
        const { name } = resolveStoreName(r.code, r.rawLocation);
        lines.push(`${fmtDateLong(r.postedAt)} — ${name}, ${r.rating}★, ${r.userName || 'Anonymous'}: "${r.message}"`);
      });
    }

    const combedKeys = new Set(Object.keys(goldCombs || {}));
    if (combedKeys.size) {
      const combed = all.filter(r => combedKeys.has(reviewKey(r)));
      lines.push('');
      lines.push(`GOLD COMB REVIEWS — staff have specifically acknowledged these ${combed.length} review(s) as awesome/worth celebrating:`);
      combed.forEach(r => {
        const { name } = resolveStoreName(r.code, r.rawLocation);
        const mention = detectEmployeeMention(r.message, employeesForCodeCtx(r.code));
        lines.push(`${fmtDateLong(r.postedAt)} — ${name}, ${r.rating}★, ${r.userName || 'Anonymous'}${mention ? ` (mentions ${mention})` : ''}: "${r.message}"`);
      });
    }
  }

  // Gift card SALES (never redemptions) — owner-only, so this is only ever
  // passed in on the owner's login (App passes null otherwise).
  const giftRecords = Object.values(giftCardHistory || {});
  if (giftRecords.length) {
    lines.push('');
    lines.push('GIFT CARD SALES (owner-only data — from the separate Gift Cards report; sales only, not redemptions; "goal" is that month\'s Gift Cards $ Monthly Goal from the Goals tab):');
    const months = [...new Set(giftRecords.map(r => r.date.slice(0, 7)))].sort();
    months.forEach(month => {
      const [y, m] = month.split('-').map(Number);
      const end = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
      const totals = getGiftCardRangeTotals(giftCardHistory, `${month}-01`, end);
      const all = Object.values(totals);
      lines.push(`${month}: company ${fmt$(all.reduce((s, t) => s + t.giftCards, 0))}, ${all.reduce((s, t) => s + t.giftCardCount, 0)} sold`);
      Object.entries(totals).sort((a, b) => b[1].giftCards - a[1].giftCards).forEach(([code, t]) => {
        const goal = goals?.[code]?.[monthlyGoalKey('giftCardGoal', month)];
        const sellers = Object.values(t.sellers).sort((a, b) => b.giftCards - a.giftCards).map(e => `${e.name} ${fmt$(e.giftCards)} (${e.giftCardCount})`).join(', ');
        lines.push(`  ${STORE_CODE_TO_NAME[code] || `Store ${code}`}: ${fmt$(t.giftCards)}, ${t.giftCardCount} sold${goal != null ? `, goal ${fmt$(goal)}${GIFT_CARD_GOAL_PERIODS.find(p => p.goalMonth === month) ? ` (covers ${GIFT_CARD_GOAL_PERIODS.find(p => p.goalMonth === month).label}, not just this month)` : ''}` : ''}${sellers ? ` — sold by ${sellers}` : ''}`);
      });
    });
  }

  // Loss Prevention (owner only — App passes lpData only on the owner's
  // login; in presenter mode, the faked copy from presenter.js). Same
  // default range as the tab.
  const lpToday = new Date().toISOString().slice(0, 10);
  const lpRange = lpData ? lpDefaultRange(lpData, lpToday) : null;
  if (lpRange) {
    const a = analyzeLp(lpData, lpRange.start, lpRange.end, lpToday);
    lines.push('');
    lines.push(`LOSS PREVENTION (owner-only "Loss Prevention" tab), ${lpRange.start} through ${lpRange.end}. These are ITEMS TO REVIEW from comparing people to peers, never proof of theft — always say so if asked about a person. ${a.review.length} people tripped at least one check:`);
    a.review.slice(0, 25).forEach(p => lines.push(`  ${p.name} @ ${STORE_CODE_TO_NAME[p.code] || p.code}: ${p.flags.join('; ')}`));
    lines.push(`Totals in range: ${a.zero.reduce((s, g) => s + g.items.length, 0)} $0 services, ${a.refunds.reduce((s, g) => s + g.items.length, 0)} refunds, company loyalty-redemption rate ${Math.round(a.coLoyalRate * 100)}%, company cash-only ticket share ${Math.round(a.coCashRate * 100)}%, ${a.regCount} register closures, ${(a.startedDeleted || []).reduce((s, g) => s + g.items.length, 0)} services started then deleted with no sale.`);
  }

  // Loss Prevention → Product Orders (src/productOrders.js): vendor orders vs
  // each store's half-month budget, last month through today.
  if (lpData?.orders && Object.keys(lpData.orders).length) {
    const [oy, om] = lpToday.split('-').map(Number);
    const oStart = om === 1 ? `${oy - 1}-12-01` : `${oy}-${String(om - 1).padStart(2, '0')}-01`;
    const oRows = analyzeOrders(lpData.orders, history, weeklyHistory, oStart, lpToday, lpToday);
    lines.push('');
    lines.push(`PRODUCT ORDERS (owner-only Loss Prevention → Product Orders), ${oStart} through ${lpToday}: vendor (CosmoProf) orders per store per half-month, product held to the Budgets tab's Retail budget and color to its Supply budget (budget set from the half-month before). Flags: over budget, under ${Math.round(ORDER_RULES.underPct * 100)}% once the half-month is over, a lopsided product/color mix, and items that aren't product or color. Items to review, not proof of anything:`);
    const svb = storeSpendVsBudget(lpData.orders, history, weeklyHistory, orderBudgetPeriod(lpToday), lpToday);
    lines.push(`  Every store, this half-month (${svb.period.start} to ${svb.period.end}, so far): everything ordered vs the Budgets tab's TOTAL budget (retail + supply + Signature Service). Company: $${Math.round(svb.totals.spent)} of $${Math.round(svb.totals.totalBudget)}. Per store: ${svb.rows.map(r => `${STORE_CODE_TO_NAME[r.code] || r.code} $${Math.round(r.spent)} of ${r.totalBudget != null ? `$${Math.round(r.totalBudget)}` : 'no budget'}${r.orders ? '' : ' (no orders yet)'}`).join('; ')}.`);
    oRows.forEach(r => lines.push(`  ${STORE_CODE_TO_NAME[r.code] || r.code}, ${r.period.start} to ${r.period.end}${r.periodOver ? '' : ' (so far)'}: product $${Math.round(r.product)} vs retail budget ${r.retailBudget != null ? `$${Math.round(r.retailBudget)}` : 'n/a'}, color $${Math.round(r.color)} vs supply budget ${r.supplyBudget != null ? `$${Math.round(r.supplyBudget)}` : 'n/a'}, other $${Math.round(r.other)}${r.otherLines.length ? ` (${r.otherLines.map(l => l.name).slice(0, 8).join(', ')})` : ''}${r.flags.length ? `. FLAGS: ${r.flags.join('; ')}` : '. No flags.'}`));
  }

  // My Numbers: the logged-in person's own numbers this pay period, by store.
  if (myNumbersSummary) {
    const m = myNumbersSummary;
    const line = (label, r) => `  ${label}: ${r.hours.toFixed(1)} hrs, ${r.haircuts} haircuts, service $${Math.round(r.service)} (color $${Math.round(r.colorSales)}), retail $${Math.round(r.retail)}, total sales $${Math.round(r.sales)}, TSTH ${r.tsth != null ? `$${r.tsth.toFixed(2)}` : 'n/a'}, tips $${Math.round(r.tips)}`;
    lines.push('');
    lines.push(`YOUR OWN NUMBERS (the person you're talking to, ${m.name}), pay period ${m.period.start} to ${m.end}, by the store where the POS recorded the work (the "My Numbers" tab):`);
    if (m.stores.length) {
      m.stores.forEach(s => lines.push(line(s.name, s)));
      if (m.stores.length > 1) lines.push(line('All stores combined', m.total));
    } else lines.push('  None found under their name yet. If the POS spells their name differently, leadership can link it in Setup › Employee Access ("Also in sales as").');
    m.stores.forEach(s => {
      const ps = m.peers?.stores?.[s.code];
      const fmtList = items => (items || []).map(it => `${it.name} (${it.qty} sold${it.avg != null ? `, ~$${it.avg.toFixed(2)}` : ''})`).join('; ');
      if (ps?.topProducts?.length) lines.push(`  Best-selling products at ${s.name} in the last 90 days (everyone there combined): ${fmtList(ps.topProducts)}`);
      if (ps?.topExtras?.length) lines.push(`  Most popular extra services at ${s.name} in the last 90 days: ${fmtList(ps.topExtras)}`);
    });
    if (m.reputation) lines.push(reputationContext(m.reputation, m.name).trim());
  }

  // Pay tracker (owner only, src/payTracker.js): this pay period's TSTH,
  // bonus and tips per employee.
  if (payTracker && payTracker.rows?.length) {
    const { period, through, rows } = payTracker;
    lines.push('');
    lines.push(`PAY TRACKER${payTracker.team ? ' (the Team TSTH tab: only the people at this person’s own stores; they are allowed to see these people’s pay, tips and TSTH)' : ''}, pay period ${period.start} to ${period.end} (data through ${through || 'n/a'}). Rules: TSTH = (net service + retail incl. color) ÷ hours; TSTH goal = 2 × haircut price (PA $28, NJ/DE $30); bonus/hr = (TSTH − goal) × 25% stylists / 30% managers when above goal, paid on every hour; no other commission; made so far = base (hourly rate × hours, from the Employee Pay Rate Report) + bonus + tips${payTracker.ratesLoaded ? '' : '; pay rates are NOT uploaded yet, so base is unknown'}. Top 25 by TSTH (min ${MIN_HOURS_FOR_TOP} hours):`);
    rows.filter(r => r.hours >= MIN_HOURS_FOR_TOP).sort((x, y) => y.tsth - x.tsth).slice(0, 25).forEach(r => lines.push(`  ${r.name} @ ${r.store} (${r.state}${r.manager ? ', manager' : ''}): ${r.hours.toFixed(1)} hrs, TSTH $${r.tsth.toFixed(2)} vs goal $${r.goal}, bonus/hr $${r.bonusPerHour.toFixed(2)}, bonus $${Math.round(r.bonus)}, tips $${Math.round(r.tips)}, ${r.basePay != null ? `base $${Math.round(r.basePay)} ($${r.hourly.toFixed(2)}/hr), made so far $${Math.round(r.madeSoFar)}, guaranteed pay (base + tips) $${Math.round(r.basePay + r.tips)} = $${((r.basePay + r.tips) / r.hours).toFixed(2)}/hr, potential pay (adds the bonus, paid only if they finish the pay period) $${Math.round(r.madeSoFar)} = $${(r.madeSoFar / r.hours).toFixed(2)}/hr` : `no pay rate matched, made so far excl. base $${Math.round(r.madeSoFar)}`}`));
    if (payTracker.noRate?.length) lines.push(`  ${payTracker.noRate.length} people with hours this pay period have no pay rate matched (name differs from the pay rate report; leadership can link it in Setup › Employee Access "Also in sales as"): ${payTracker.noRate.slice(0, 40).join(', ')}`);
  }

  return lines.join('\n');
}

// Manager logins: month-to-date company-wide rank for their store(s) on
// every Overview metric, plus the 5 stores above and below. DL logins: the
// company-wide Top 10 stores (both from api/store-rank.js).
// Fetched at question time since the manager's own data can't produce it.
async function buildRankContext(rankToken) {
  if (!rankToken) return '';
  const range = getCurrentMonthRange();
  const res = await storeRank(rankToken, range.start, range.end);
  if (!res.ok) return '';
  if (res.top10) {
    // District Leader: company-wide Top 10 stores (no other DLs' employees).
    const out = ['', `COMPANY-WIDE TOP 10 STORES (month to date ${range.start} to ${range.end}, all ${res.storeCount} stores — this DL's other data only covers their own stores and employees):`];
    STORE_METRICS.forEach(m => {
      const stores = res.top10.stores?.[m.key] || [];
      if (stores.length) out.push(`Top 10 stores by ${m.label}: ${stores.map((r, i) => `${i + 1}. ${r.name} ${m.fmt(r[m.key], r)}`).join('; ')}`);
    });
    return out.join('\n');
  }
  const lines = ['', `COMPANY-WIDE STORE RANKINGS (month to date ${range.start} to ${range.end}, out of ${res.storeCount} stores; this manager only sees their own store plus the 5 stores ranked directly above and below — rank 1 = highest value):`];
  OVERVIEW_METRICS.forEach(m => {
    Object.values(res.windows?.[m.key] || {}).forEach(rows => {
      const mine = rows.find(r => r.isMine);
      if (!mine) return;
      lines.push(`${m.label}: ${mine.name} is #${mine.rank} (${m.fmt(mine.value, mine)}). Nearby: ${rows.map(r => `#${r.rank} ${r.name} ${m.fmt(r.value, r)}`).join('; ')}`);
    });
  });
  return lines.join('\n');
}

function AIChatWidget({ report, fallbackEmployeesByStore, history, weeklyHistory, goals, reviews, employeeRoster, reviewNotes, goldCombs, managers, milestoneGoals, news, events, points, hsaSignups, leases, newsReads, giftCardHistory, lpData, focusStylists, salonChecks, salonQuestions, worksheets = null, rankToken, payTracker = null, myNumbersSummary = null, extraContext = null }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const send = async () => {
    const question = input.trim();
    if (!question || loading) return;
    setMessages(prev => [...prev, { role: 'user', text: question }]);
    setInput('');
    setLoading(true);
    try {
      const context = buildAIContext(report, fallbackEmployeesByStore, history, weeklyHistory, goals, reviews, employeeRoster, reviewNotes, goldCombs, managers, milestoneGoals, news, events, points, hsaSignups, leases, newsReads, giftCardHistory, lpData, focusStylists, salonChecks, payTracker, myNumbersSummary, salonQuestions, worksheets)
        + (extraContext ? extraContext() : '')
        + await buildRankContext(rankToken);
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: question, context }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: 'assistant', text: res.ok ? data.answer : `Error: ${data.error || 'something went wrong'}` }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', text: `Error: couldn't reach Tilly (${err.message})` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button className="ai-chat-fab" onClick={() => setOpen(o => !o)} aria-label="Chat with Tilly">
        {open ? <span className="ai-chat-fab-close">✕</span> : <img src={gcRobinBadge} alt="" className="ai-chat-fab-robin" />}
      </button>
      {open && (
        <div className="ai-chat-panel">
          <p className="ai-chat-header">🪺 Tilly — ask about your metrics</p>
          <div className="ai-chat-messages">
            {!messages.length && <p className="ai-chat-empty">Try: "which store has the lowest TSTH right now?" or "how did color sales trend over the last few months?"</p>}
            {messages.map((m, i) => <div key={i} className={`ai-chat-msg ai-chat-msg--${m.role}`}>{m.text}</div>)}
            {loading && <div className="ai-chat-msg ai-chat-msg--assistant">Tilly is thinking…</div>}
          </div>
          <div className="ai-chat-input-row">
            <input
              className="ai-chat-input" value={input} placeholder="Ask Tilly a question…"
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') send(); }}
            />
            <button className="ai-chat-send" onClick={send} disabled={loading}>Send</button>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Setup tab ──────────────────────────────────────────────────────────────
// Grouped so the owner can find things: data in, people, what staff see, tools.
// Keys are unchanged (other code jumps straight to 'upload' / 'history').
const SETUP_GROUPS = [
  { label: 'Data', icon: '📥', sections: [
    { key: 'upload', label: 'Upload', desc: 'This week’s Stylist Report, employee roster and reviews.' },
    { key: 'history', label: 'Historical Import', desc: 'Sales-Accrual, Attendance, Reviews, Gift Cards, Tips, Appointments and pay rates, month by month.' },
    { key: 'emailReports', label: 'Email Reports', desc: 'The Apps Script that sends emailed reports and product orders in on its own.' },
  ] },
  { label: 'People', icon: '👥', sections: [
    { key: 'employeeAccess', label: 'Employee Access', desc: 'Logins, roles, stores and PINs; roster upload; make managers from a list.' },
    { key: 'managers', label: 'Managers', desc: 'Store manager tags and manager emails (Master Salon List).' },
    { key: 'milestoneGoals', label: 'Milestone Goals', desc: 'Goal and milestone per store for the DL thermometer.' },
    { key: 'rewards', label: 'Rewards', desc: 'Tillie’s Nest shop items, orders to fill, and everyone’s points.' },
    { key: 'hsa', label: 'HSA', desc: 'HSA class list and the sign-up Google Sheet.' },
  ] },
  { label: 'Stores & Staff Screens', icon: '🏪', sections: [
    { key: 'homepage', label: 'Homepage', desc: 'Post News and Events to the Homepage.' },
    { key: 'screens', label: 'TV Screens', desc: "What every store's Menu TV and Ads TV shows (Raspberry Pi): store groups, playlists, setup." },
    { key: 'maintenance', label: 'Maintenance', desc: 'Connect maintenance requests to the Google Sheet.' },
    { key: 'leases', label: 'Leases', desc: 'Clear lease data (needs its own password).' },
  ] },
  { label: 'App & Tools', icon: '🛠', sections: [
    { key: 'iphone', label: 'iPhone App', desc: 'Push notifications to the app, and setup steps.' },
    { key: 'presenter', label: 'Presenter & View As', desc: 'Presenter Mode, and see the site as a DL or a manager.' },
  ] },
];
const SETUP_SECTIONS = [{ key: 'guide', label: 'Start here' }, ...SETUP_GROUPS.flatMap(g => g.sections)];

// Owner-only (Setup is already owner-only + password gated). Flips this
// browser into presenter mode — see presenter.js for what it does/doesn't do.
// "View as DL": pick one of the District Leaders from Employee Access and see
// the site the way their login does (their stores only, their tabs only).
function ViewAsDlPicker({ token, onViewAs, role = 'district_leader' }) {
  const isMgr = role === 'manager';
  const title = isMgr ? 'Manager' : 'District Leader';
  const [people, setPeople] = useState(null);
  const [error, setError] = useState(null);
  const [pick, setPick] = useState('');
  useEffect(() => {
    let cancelled = false;
    rosterList(token).then(r => {
      if (cancelled) return;
      if (!r.ok) { setError(r.error); setPeople([]); return; }
      setPeople((r.employees || []).filter(e => e.role === role && e.active !== false && (e.storeCodes || []).length).sort((a, b) => a.name.localeCompare(b.name)));
    });
    return () => { cancelled = true; };
  }, [token, role]);
  const chosen = (people || []).find(e => String(e.id) === pick);
  const storeLabel = e => isMgr ? e.storeCodes.map(c => STORE_CODE_TO_NAME[c] || c).join(', ') : `${e.storeCodes.length} store${e.storeCodes.length === 1 ? '' : 's'}`;
  return (
    <div className="setup-section">
      <p className="chart-title">👁 View as a {title}</p>
      <p className="step-body">See the site exactly as one {isMgr ? 'store manager' : 'DL'} sees it when they log in: only {isMgr ? 'their store' : 'their stores'}, only the tabs a {isMgr ? 'manager' : 'DL'} gets, and their own My Numbers. The data goes through the same filter the server uses for a real {isMgr ? 'manager' : 'DL'} login.</p>
      <ul className="step-body">
        <li><strong>Read-only.</strong> Nothing is saved while you're viewing as a {isMgr ? 'manager' : 'DL'}. Anything you type is thrown away when you exit.</li>
        <li><strong>Only you, only this browser.</strong> {isMgr ? 'The manager' : 'The DL'} isn't affected and doesn't know. It stays on across reloads until you exit with the 👁 button at the top.</li>
        <li><strong>Small differences:</strong> the store-rank card isn't shown, and Team TSTH coaching compares against {isMgr ? 'their store' : "the DL's stores"} instead of the whole company.</li>
      </ul>
      {people === null ? <span className="spinner small" /> : error ? (
        <p className="password-error">Couldn't load the {title} list: {error}</p>
      ) : people.length === 0 ? (
        <p className="empty-note">No active {title}s with {isMgr ? 'a store' : 'stores'} in Employee Access yet.</p>
      ) : (
        <div className="view-as-row">
          <select value={pick} onChange={e => setPick(e.target.value)} aria-label={`${title} to view as`}>
            <option value="">Pick a {title}…</option>
            {people.map(e => <option key={e.id} value={String(e.id)}>{e.name} ({storeLabel(e)})</option>)}
          </select>
          <button className="btn-primary" disabled={!chosen} onClick={() => chosen && onViewAs({ name: chosen.name, employeeCode: chosen.employeeCode, storeCodes: chosen.storeCodes, role })}>View as this {isMgr ? 'Manager' : 'DL'}</button>
        </div>
      )}
    </div>
  );
}

// Header "View as" dropdown (owner only, 2026-12-17, user): pick any DL or
// manager by name (no stores listed) and see the site as their login does.
// Same View As as Setup → Presenter & View As; "My own view" exits.
function HeaderViewAs({ token, viewing, onViewAs }) {
  const [people, setPeople] = useState(null);
  const load = () => {
    if (people) return;
    setPeople([]);
    rosterList(token).then(r => {
      const list = (r.ok ? r.employees || [] : []).filter(e => (e.role === 'district_leader' || e.role === 'manager') && e.active !== false && (e.storeCodes || []).length);
      setPeople(list.sort((a, b) => a.name.localeCompare(b.name)));
    });
  };
  useEffect(() => { if (viewing) load(); }, [viewing]);
  const value = viewing ? `${viewing.role}|${viewing.name}` : '';
  const pick = v => {
    if (!v) { onViewAs(null); return; }
    const p = (people || []).find(e => `${e.role}|${e.name}` === v);
    if (p) onViewAs({ name: p.name, employeeCode: p.employeeCode, storeCodes: p.storeCodes, role: p.role });
  };
  const dls = (people || []).filter(e => e.role === 'district_leader');
  const mgrs = (people || []).filter(e => e.role === 'manager');
  return (
    <label className="header-viewas" title="See the site the way one DL or manager sees it">
      <span className="header-viewas-label">👁 View as</span>
      <select value={value} onFocus={load} onMouseDown={load} onTouchStart={load} onChange={e => pick(e.target.value)} aria-label="View the site as">
        <option value="">{viewing ? '← My own view' : 'Myself'}</option>
        {people === null || (!people.length && !viewing) ? <option value="" disabled>{people === null ? 'Tap to load names…' : 'Loading…'}</option> : null}
        {viewing && !people?.some(e => `${e.role}|${e.name}` === value) && <option value={value}>{viewing.name}</option>}
        {dls.length > 0 && <optgroup label="District Leaders">{dls.map(e => <option key={e.id} value={`${e.role}|${e.name}`}>{e.name}</option>)}</optgroup>}
        {mgrs.length > 0 && <optgroup label="Managers">{mgrs.map(e => <option key={e.id} value={`${e.role}|${e.name}`}>{e.name}</option>)}</optgroup>}
      </select>
    </label>
  );
}

function PresenterSetupTab({ presenting, onToggle, token, onViewAs }) {
  return (
    <>
    <div className="setup-section">
      <p className="chart-title">🎭 Presenter Mode</p>
      <p className="step-body">Shows made-up numbers and names everywhere in the app so you can demo it without showing real data. Store names stay real; every sales figure, count, goal, tip, pay rate, score, star rating, rent amount, point balance, and person's name (stylists, managers, DLs, reviewers, HSA sign-ups) is swapped for a fake one. Review text is swapped for sample reviews.</p>
      <ul className="step-body">
        <li><strong>Nothing is changed or saved.</strong> The fake numbers are generated in this browser from your real data on the fly. While presenter mode is on, every save, upload, import, delete, and redemption is blocked. Anything you type is thrown away when you turn it off.</li>
        <li><strong>Only you, only this browser.</strong> Nobody else who logs in sees fake data or has this option, even on this same computer. It stays on across page reloads for you until you turn it off.</li>
        <li><strong>Every tab works, including My Numbers and the pay card.</strong> News posts show without their PDFs, since a real document can't be faked. Dates, store names, and company rules like the bonus formula stay real.</li>
        <li>Turning it off reloads the page with your real data.</li>
      </ul>
      <button className={presenting ? 'btn-ghost' : 'btn-primary'} onClick={() => onToggle(!presenting)}>
        {presenting ? 'Turn off presenter mode (show real data)' : 'Turn on presenter mode'}
      </button>
    </div>
    {onViewAs && <ViewAsDlPicker token={token} onViewAs={onViewAs} />}
    {onViewAs && <ViewAsDlPicker token={token} onViewAs={onViewAs} role="manager" />}
    </>
  );
}

// "Make managers from a list" — see src/managerList.js. Preview first, then
// one rosterUpdate per person. DLs and the owner are never changed.
function ManagerListImport({ token, employees, onDone }) {
  const [plan, setPlan] = useState(null); // { rows, errors, fileName }
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { ok, failed: [] }
  const [error, setError] = useState(null);
  const handleFile = async file => {
    setError(null); setResult(null);
    try {
      const grid = await readWorkbookGrid(file);
      const { people, errors } = parseManagerListGrid(grid);
      setPlan({ rows: planManagerPromotions(people, employees), errors, fileName: file.name });
    } catch (err) { setError(err.message); setPlan(null); }
  };
  const toApply = (plan?.rows || []).filter(r => r.status === 'promote' || r.status === 'update');
  const apply = async () => {
    if (!toApply.length) return;
    if (!window.confirm(`Make ${toApply.length} ${toApply.length === 1 ? 'person a Manager' : 'people Managers'}? District Leaders on the list are not changed.`)) return;
    setBusy(true);
    const failed = [];
    for (const r of toApply) {
      // Last guard: never touch a DL or the owner, whatever the plan says.
      if (r.employee.role === 'district_leader' || r.employee.role === 'owner') continue;
      const res = await rosterUpdate(token, r.employee.id, { role: 'manager', storeCodes: r.codes });
      if (!res.ok) failed.push(`${r.employee.name}: ${res.error}`);
    }
    setBusy(false);
    setResult({ done: toApply.length - failed.length, failed });
    setPlan(null);
    onDone?.();
  };
  const order = ['promote', 'update', 'keep', 'unclear', 'missing', 'inactive', 'same'];
  const counts = {};
  (plan?.rows || []).forEach(r => { counts[r.status] = (counts[r.status] || 0) + 1; });
  const rows = (plan?.rows || []).slice().sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.person.name.localeCompare(b.person.name));
  return (
    <div className="setup-section">
      <p className="chart-title">👔 Make managers from a list</p>
      <p className="step-body">
        Upload a sheet with <b>Manager | Store | Phone</b> columns. Each person is matched to their login below (by name, then phone), and you see every change before anything is saved.
        Anyone who is already a <b>District Leader stays a District Leader</b>, even if they're on the list. Someone listed at two stores gets both.
      </p>
      <label className="goal-import-btn">
        <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={e => { if (e.target.files[0]) handleFile(e.target.files[0]); e.target.value = ''; }} />
        📥 Upload manager list
      </label>
      {error && <p className="password-error">{error}</p>}
      {result && (
        <div className="section-hint">
          ✅ {result.done} set to Manager.
          {result.failed.length > 0 && <><br /><span className="password-error">Not saved:</span><ul>{result.failed.map((f, i) => <li key={i}>{f}</li>)}</ul></>}
        </div>
      )}
      {plan && (
        <>
          <p className="section-hint">
            {plan.fileName}: {order.filter(s => counts[s]).map(s => `${counts[s]} ${PLAN_STATUS_LABELS[s].toLowerCase()}`).join(' · ')}
          </p>
          {plan.errors.length > 0 && <ul className="password-error">{plan.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
          <div className="ledger-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th className="ledger-name-col">On the list</th>
                  <th className="ledger-text-col">Store</th>
                  <th className="ledger-text-col">Login</th>
                  <th className="ledger-text-col">What happens</th>
                  <th className="ledger-text-col">Note</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={r.status === 'keep' ? 'mgr-plan-keep' : r.status === 'missing' || r.status === 'unclear' ? 'mgr-plan-warn' : ''}>
                    <td className="ledger-name-col">{r.person.name}</td>
                    <td className="ledger-text-col">{r.person.stores.map(s => `${s.name} (${s.code})`).join(', ')}</td>
                    <td className="ledger-text-col">{r.employee ? `${r.employee.name} · ${ROLE_LABELS[r.employee.role] || r.employee.role}` : '—'}</td>
                    <td className="ledger-text-col"><b>{PLAN_STATUS_LABELS[r.status]}</b></td>
                    <td className="ledger-text-col">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="view-as-row">
            <button className="btn-primary" disabled={busy || !toApply.length} onClick={apply}>
              {busy ? <span className="spinner small" /> : null} Make {toApply.length} {toApply.length === 1 ? 'person a Manager' : 'people Managers'}
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => setPlan(null)}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}

// Owner-only roster of who can log in — Employee Name | Employee Code |
// Phone Number | Role | Store Codes (see parseEmployeeAccessFromGrid in
// parser.js). Every upload replaces the full current list; api/roster.js
// deactivates anyone whose employee code isn't in the new file, which is
// what actually revokes access for someone who quit/was let go.
function EmployeeAccessSetupTab({ token, onRosterChanged }) {
  const [employees, setEmployees] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState(null); // { type: 'ok'|'error', text, rowErrors? }
  const [drafts, setDrafts] = useState({}); // { id: { name?, phone?, employeeCode?, storeCodes? } } — in-progress edits
  const [savingId, setSavingId] = useState(null);
  const [query, setQuery] = useState('');
  const [loginCounts, setLoginCounts] = useState(null); // null = not loaded yet
  const [loadingLoginCounts, setLoadingLoginCounts] = useState(false);
  const [loginCountsError, setLoginCountsError] = useState(null);
  // Other spellings of a person's name in the POS ("Sammy Allen" for
  // Samantha Allen), keyed by employee code, so My Numbers finds their lines.
  // A separate row (employee_name_aliases), so roster uploads never wipe it.
  const [aliases, setAliases] = useState({});
  const [aliasDrafts, setAliasDrafts] = useState({});
  useEffect(() => { loadScoped('employee_name_aliases', token).then(r => { if (!r.error) setAliases(r.data || {}); }); }, [token]);
  const saveAliases = async code => {
    const raw = aliasDrafts[code];
    if (raw === undefined || !code) return;
    const list = raw.split(/[;,]/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const r = await saveScoped(token, 'employee_name_aliases', { [code]: list.length ? list : null });
    if (r.ok) { setAliases(r.data || {}); setAliasDrafts(prev => { const n = { ...prev }; delete n[code]; return n; }); }
    else setMsg({ type: 'error', text: `Couldn't save the POS name: ${r.error}` });
  };

  // Tracks the roster as of the last load so refresh() can hand
  // onRosterChanged a before/after pair — a plain ref instead of reading
  // `employees` state directly, since refresh() (a useCallback) would
  // otherwise close over a stale list from whenever it was created.
  const employeesRef = useRef([]);
  useEffect(() => { employeesRef.current = employees; }, [employees]);

  const refresh = useCallback(() => {
    setLoadingList(true);
    rosterList(token).then(res => {
      setLoadingList(false);
      if (res.ok) {
        onRosterChanged?.(employeesRef.current, res.employees);
        setEmployees(res.employees);
      } else setMsg({ type: 'error', text: res.error });
    });
  }, [token, onRosterChanged]);

  useEffect(() => { refresh(); }, [refresh]);

  const handleFile = async (file, parseFn) => {
    setUploading(true);
    setMsg(null);
    try {
      const parsed = await parseFn(file);
      const res = await rosterUpload(token, parsed.employees);
      // The Master Salon List also carries manager emails (Shear Check
      // "Send to Manager"); keep them current whenever it's uploaded here.
      if (res.ok && parsed.managerEmails && Object.keys(parsed.managerEmails).length) await saveData('manager_emails', parsed.managerEmails);
      if (!res.ok) {
        setMsg({ type: 'error', text: res.error });
      } else {
        const warn = parsed.errors.length ? ` (${parsed.errors.length} row(s) skipped — see below)` : '';
        const pendingNote = res.pending
          ? ` ${res.pending} were added without a code/phone yet — look for "PENDING-" codes below and fill them in directly in this table once you know them. Once you do, re-uploading this same file again will wipe that fix out unless you've also updated the file with their real info.`
          : '';
        setMsg({ type: 'ok', text: `Uploaded ${res.count} employee(s), ${res.deactivated} lost access.${pendingNote}${warn}`, rowErrors: parsed.errors });
        refresh();
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
    setUploading(false);
  };

  const handleReset = async id => {
    const res = await rosterResetPin(token, id);
    if (!res.ok) setMsg({ type: 'error', text: res.error });
    else { setMsg({ type: 'ok', text: 'PIN cleared — they can create a new one.' }); refresh(); }
  };

  // Sets someone's PIN directly to a value the owner chooses, instead of
  // just clearing it and waiting for them to pick their own via "Create a
  // Login" (that's still what Reset PIN does). PINs stay one-way hashed —
  // this can't show an existing PIN back, only overwrite it with a new one.
  const handleSetPin = async (id, name) => {
    const pin = window.prompt(`Set a new PIN for ${name} (at least 5 letters and/or numbers):`);
    if (pin === null) return;
    if (!PIN_PATTERN.test(pin)) { setMsg({ type: 'error', text: 'PIN must be at least 5 letters and/or numbers.' }); return; }
    setSavingId(id);
    const res = await rosterSetPin(token, id, pin);
    setSavingId(null);
    if (!res.ok) setMsg({ type: 'error', text: res.error });
    else { setMsg({ type: 'ok', text: `PIN set for ${name}.` }); refresh(); }
  };

  const loadLoginCounts = async () => {
    setLoadingLoginCounts(true);
    setLoginCountsError(null);
    const res = await rosterLoginCounts(token);
    setLoadingLoginCounts(false);
    if (!res.ok) setLoginCountsError(res.error);
    else setLoginCounts(res.counts);
  };

  const getVal = (id, field, fallback) => (drafts[id]?.[field] !== undefined ? drafts[id][field] : fallback);
  const handleChange = (id, field, value) => setDrafts(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));

  const handleSave = async (id, field, value) => {
    setSavingId(id);
    const patch = field === 'storeCodes'
      ? { storeCodes: value.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean) }
      : { [field]: value };
    const res = await rosterUpdate(token, id, patch);
    setSavingId(null);
    if (!res.ok) setMsg({ type: 'error', text: res.error });
    else refresh();
  };

  const handleBlurSave = (id, field) => {
    if (drafts[id]?.[field] === undefined) return;
    handleSave(id, field, drafts[id][field]);
  };

  const q = query.trim().toLowerCase();
  const filteredEmployees = q
    ? employees.filter(e => (
        e.name.toLowerCase().includes(q) ||
        (e.phone || '').includes(q) ||
        (e.employeeCode || '').toLowerCase().includes(q) ||
        (e.storeCodes || []).some(c => c.toLowerCase().includes(q))
      ))
    : employees;

  return (
    <div className="tab-content">
      <p className="section-hint">
        Upload the employee access list — one row per person: <b>Employee Name | Employee Code | Phone Number | Role | Store Codes</b>.
        Role is Owner, District Leader, Manager, or Employee. Store Codes only matters for District Leader (multiple codes, separated by commas or spaces) and Manager (one code) — leave it blank for Owner/Employee. Setting someone's Role to Manager with a Store Code here also gives them the MANAGER tag on that store (Overview/Employees/DL/Retail/Color Sales) — no need to also enter them in Setup &gt; Managers.
        Employee Code and Phone Number can be left blank if you don't have them yet — that person still gets added to the table below (with a placeholder code) so you can fill them in directly, right in this table, once you find out.
        Every upload replaces the current list — anyone whose Employee Code isn't in the new file loses access immediately, even if they're already logged in.
      </p>
      <p className="section-hint">
        "Create a Login" only asks for a phone number now — not the employee code — so it has to match exactly one active, not-yet-registered person here. If a phone is shared by more than one person, they'll be told to check with you; use <b>Set PIN</b>/<b>Change PIN</b> below to give that person a PIN directly instead.
      </p>
      <p className="section-hint">
        Or upload the Master Salon List workbook directly — it pulls every stylist (Emp ID + phone), District Leader/Area Supervisor (with their store group), and store Manager straight out of that file's own "Emplopyee List", "Exec Team, DL & Salons", and "DLs and Managers" tabs. Admin Team and Education Team rows are skipped on purpose (they aren't stylists, DLs, or managers). This also replaces the current list, same as above.
      </p>
      <div className="goal-import-row">
        <label className="goal-import-btn">
          <input
            type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
            onChange={e => { if (e.target.files[0]) handleFile(e.target.files[0], parseEmployeeAccessFile); e.target.value = ''; }}
          />
          {uploading ? <span className="spinner small" /> : '📥'} Upload Employee Access List
        </label>
        <label className="goal-import-btn">
          <input
            type="file" accept=".xlsx,.xls" style={{ display: 'none' }}
            onChange={e => { if (e.target.files[0]) handleFile(e.target.files[0], parseMasterSalonListFile); e.target.value = ''; }}
          />
          {uploading ? <span className="spinner small" /> : '📥'} Upload Master Salon List
        </label>
      </div>
      {msg && (
        <div className={msg.type === 'error' ? 'password-error' : 'section-hint'}>
          {msg.text}
          {msg.rowErrors && msg.rowErrors.length > 0 && (
            <ul>{msg.rowErrors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          )}
        </div>
      )}
      {!loadingList && !!employees.length && <ManagerListImport token={token} employees={employees} onDone={refresh} />}
      {!loadingList && !!employees.length && (
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, phone, employee code, or store code…" />
      )}
      {loadingList ? <span className="spinner small" /> : (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <thead>
              <tr>
                <th className="ledger-name-col">Name</th>
                <th className="ledger-text-col">Phone</th>
                <th className="ledger-text-col">Employee Code</th>
                <th className="ledger-text-col">Role</th>
                <th className="ledger-text-col">Store Codes</th>
                <th className="ledger-text-col" title="Other spellings of this name in the POS, separated by commas. My Numbers uses these to find their sales.">Also in sales as</th>
                <th className="ledger-text-col">Status</th>
                <th className="ledger-text-col"></th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map(e => {
                const needsInfo = !e.phone || (e.employeeCode || '').startsWith('PENDING-');
                return (
                  <tr key={e.id}>
                    <td className="ledger-name-col">
                      <input
                        className="goal-input" style={{ width: '100%', minWidth: 220 }} value={getVal(e.id, 'name', e.name)}
                        onChange={ev => handleChange(e.id, 'name', ev.target.value)}
                        onBlur={() => handleBlurSave(e.id, 'name')}
                      />
                    </td>
                    <td className="ledger-text-col">
                      <input
                        className="goal-input" placeholder="Phone" value={getVal(e.id, 'phone', e.phone || '')}
                        onChange={ev => handleChange(e.id, 'phone', ev.target.value)}
                        onBlur={() => handleBlurSave(e.id, 'phone')}
                      />
                    </td>
                    <td className="ledger-text-col">
                      <input
                        className="goal-input" placeholder="Employee Code" value={getVal(e.id, 'employeeCode', e.employeeCode || '')}
                        onChange={ev => handleChange(e.id, 'employeeCode', ev.target.value)}
                        onBlur={() => handleBlurSave(e.id, 'employeeCode')}
                      />
                    </td>
                    <td className="ledger-text-col">
                      <select value={e.role} onChange={ev => handleSave(e.id, 'role', ev.target.value)}>
                        {Object.entries(ROLE_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                      </select>
                    </td>
                    <td className="ledger-text-col">
                      <input
                        className="goal-input" placeholder="Store Codes" value={getVal(e.id, 'storeCodes', (e.storeCodes || []).join(', '))}
                        onChange={ev => handleChange(e.id, 'storeCodes', ev.target.value)}
                        onBlur={() => handleBlurSave(e.id, 'storeCodes')}
                      />
                    </td>
                    <td className="ledger-text-col">
                      <input
                        className="goal-input" placeholder="e.g. Sammy Allen"
                        value={aliasDrafts[e.employeeCode] !== undefined ? aliasDrafts[e.employeeCode] : (aliases[e.employeeCode] || []).join(', ')}
                        onChange={ev => { const v = ev.target.value; setAliasDrafts(prev => ({ ...prev, [e.employeeCode]: v })); }}
                        onBlur={() => saveAliases(e.employeeCode)}
                      />
                    </td>
                    <td className="ledger-text-col">
                      {e.active ? (e.registered ? 'Active' : 'Active · not signed up yet') : 'No access'}
                      {needsInfo && <><br /><span className="password-error">⚠ needs code/phone</span></>}
                    </td>
                    <td className="ledger-text-col">
                      {savingId === e.id && <span className="spinner small" />}
                      <button className="btn-ghost" onClick={() => handleSetPin(e.id, e.name)}>{e.registered ? 'Change PIN' : 'Set PIN'}</button>
                      {e.registered && <button className="btn-ghost btn-danger" onClick={() => handleReset(e.id)}>Reset PIN</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!loadingList && !employees.length && <p className="empty-note">No one uploaded yet.</p>}
      {!loadingList && !!employees.length && !filteredEmployees.length && <p className="empty-note">No one matches your search.</p>}

      <p className="section-label">🔐 Login Activity</p>
      <p className="section-hint">
        How many times each person has actually logged in, owner-only. Counts every "Create a Login" and Sign In from an append-only log —
        unlike the roster above, this can't be edited or reset from here. Someone who's never logged in won't have a row.
      </p>
      {loginCounts === null ? (
        <button className="btn-ghost" onClick={loadLoginCounts} disabled={loadingLoginCounts}>
          {loadingLoginCounts ? <span className="spinner small" /> : '📊'} Show Login Activity
        </button>
      ) : (
        <>
          <button className="btn-ghost" onClick={loadLoginCounts} disabled={loadingLoginCounts}>
            {loadingLoginCounts ? <span className="spinner small" /> : '↻'} Refresh
          </button>
          <div className="ledger-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th className="ledger-name-col">Name</th>
                  <th className="ledger-text-col">Times Logged In</th>
                  <th className="ledger-text-col">Last Login</th>
                </tr>
              </thead>
              <tbody>
                {loginCounts.map(c => (
                  <tr key={c.employeeId}>
                    <td className="ledger-name-col">{c.employeeName}<FocusTag name={c.employeeName} /></td>
                    <td className="ledger-text-col">{fmtInt(c.count)}</td>
                    <td className="ledger-text-col">{c.lastLogin ? new Date(c.lastLogin).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!loginCounts.length && <p className="empty-note">No logins recorded yet.</p>}
        </>
      )}
      {loginCountsError && <p className="password-error">{loginCountsError}</p>}
    </div>
  );
}

// Auto-upload a report straight from Gmail — a Google Apps Script (run on a
// timer inside the user's own Google account, no new hosting) forwards a
// labeled email's attachment to api/email-report.js, which parses and saves
// it exactly like a manual Upload. This card is the only place the setup
// script is shown; it deliberately never embeds a real secret since the
// Setup tab has no password gate (see HANDOFF.md) — the placeholder is safe
// to ship in the public bundle, the real EMAIL_INGEST_SECRET only ever lives
// in Vercel's env vars and the user's private Apps Script project.
function EmailReportsSetupTab() {
  const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/email-report` : 'https://YOUR-SITE.vercel.app/api/email-report';
  const leaderboardUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/leaderboard-email` : 'https://YOUR-SITE.vercel.app/api/leaderboard-email';
  const leaderboardScript = `// Google Apps Script — every Monday, fetches last week's Top 10/Bottom 10
// stores for Retail, Color Sales, and Signature Service and emails them to
// a recipient list. Paste this whole file in at script.google.com as a new
// project (or add to the one from the report-upload automation above),
// fill in SHARED_SECRET and RECIPIENTS below, then follow the numbered
// steps in Setup > Email Reports.

const ENDPOINT_URL = '${leaderboardUrl}';
const SHARED_SECRET = 'PASTE_YOUR_SECRET_HERE'; // must exactly match LEADERBOARD_EMAIL_SECRET in Vercel
// Everyone who gets this email, and which version of the "This Week vs Last
// Year" section they see:
//   ''              company totals only
//   'ALL'           company totals plus every DL/AS's stores, store by store
//   'Lisa Hair'     only that leader's stores (spelled exactly as on the DL tab)
const RECIPIENTS = {
  'owner@example.com': 'ALL',
  'lisa@example.com': 'Lisa Hair',
};

function sendWeeklyLeaderboard() {
  const response = UrlFetchApp.fetch(ENDPOINT_URL, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ secret: SHARED_SECRET }),
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    MailApp.sendEmail(Session.getActiveUser().getEmail(), 'Weekly Leaderboard email failed', \`HTTP \${status}: \${response.getContentText()}\`);
    return;
  }
  const data = JSON.parse(response.getContentText());
  // An older script's plain list of addresses still works: everyone gets the company version.
  const list = Array.isArray(RECIPIENTS) ? RECIPIENTS.map(email => [email, '']) : Object.entries(RECIPIENTS);
  const skipped = [];
  list.forEach(([email, who]) => {
    const html = !who ? data.html : who === 'ALL' ? data.allHtml : (data.byLeader || {})[who];
    if (!html) { skipped.push(email + ' (no leader named "' + who + '")'); return; }
    GmailApp.sendEmail(email, data.subject, 'This email requires HTML support to view.', { htmlBody: html });
  });
  if (skipped.length) {
    MailApp.sendEmail(Session.getActiveUser().getEmail(), 'Weekly Leaderboard: some recipients were skipped',
      skipped.join('\\n') + '\\n\\nLeader names it knows: ' + Object.keys(data.byLeader || {}).join(', '));
  }
  sendGoalProgress();
}

// The separate Goal Progress email, sent right after the Weekly Recap. Each
// leader gets their own group, 'ALL' gets the company totals and every group,
// and '' addresses don't get it.
function fetchGoalProgress_() {
  const response = UrlFetchApp.fetch(ENDPOINT_URL, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ secret: SHARED_SECRET, report: 'goal-progress' }),
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    MailApp.sendEmail(Session.getActiveUser().getEmail(), 'Goal Progress email failed', 'HTTP ' + status + ': ' + response.getContentText());
    return null;
  }
  return JSON.parse(response.getContentText());
}
function sendGoalProgress() {
  const data = fetchGoalProgress_();
  if (!data || Array.isArray(RECIPIENTS)) return;
  Object.entries(RECIPIENTS).forEach(([email, who]) => {
    const html = !who ? null : who === 'ALL' ? data.allHtml : data.byLeader[who];
    if (html) GmailApp.sendEmail(email, data.subject, 'This email requires HTML support to view.', { htmlBody: html });
  });
}
// Run this by hand to preview: sends the leadership copy and one DL's copy to
// you only.
function sendGoalProgressTest() {
  const data = fetchGoalProgress_();
  if (!data) return;
  const me = Session.getActiveUser().getEmail();
  const first = Object.keys(data.byLeader)[0];
  GmailApp.sendEmail(me, '[TEST] ' + data.subject, 'This email requires HTML support to view.', { htmlBody: data.allHtml });
  GmailApp.sendEmail(me, '[TEST, ' + first + '] ' + data.subject, 'This email requires HTML support to view.', { htmlBody: data.byLeader[first] });
}

// Goals tab → "Finalize & email DLs". The site posts one ready-made email
// per leader here; this sends each to that leader's address in RECIPIENTS.
// Needs this script deployed as a web app (Deploy → New deployment → Web
// app, Execute as: Me, Who has access: Anyone) and that URL saved in Vercel
// as GOALS_EMAIL_WEBAPP_URL. Every 'ALL' address (leadership) also gets one
// roll-up email with all DLs' goals. A test goes only to the first 'ALL'
// address: one DL's email plus the roll-up.
function doPost(e) {
  const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  if (body.secret !== SHARED_SECRET) return jsonOut({ ok: false, error: 'Invalid secret.' });
  if (body.action !== 'goals') return jsonOut({ ok: false, error: 'Unknown action.' });
  const emails = body.emails || {};
  const leadership = body.leadership;
  const list = Array.isArray(RECIPIENTS) ? [] : Object.entries(RECIPIENTS);
  const isReal = email => email.indexOf('EMAIL_HERE') !== 0 && email.indexOf('@') > 0;
  const sent = [];
  const skipped = [];
  const leadershipSent = [];
  if (body.test) {
    const me = (list.find(([, who]) => who === 'ALL') || [])[0];
    const first = Object.keys(emails)[0];
    if (!me || !first) return jsonOut({ ok: false, error: 'Nothing to test with (needs an ALL recipient and at least one leader email).' });
    GmailApp.sendEmail(me, '[TEST] ' + emails[first].subject, 'This email requires HTML support to view.', { htmlBody: emails[first].html });
    if (leadership) {
      GmailApp.sendEmail(me, '[TEST] ' + leadership.subject, 'This email requires HTML support to view.', { htmlBody: leadership.html });
      leadershipSent.push(me);
    }
    return jsonOut({ ok: true, sent: [me + ' (copy of ' + first + "'s email)"], skipped: [], leadershipSent: leadershipSent });
  }
  const covered = {};
  list.forEach(([email, who]) => {
    if (!who || !isReal(email)) return;
    if (who === 'ALL') {
      if (!leadership) return;
      GmailApp.sendEmail(email, leadership.subject, 'This email requires HTML support to view.', { htmlBody: leadership.html });
      leadershipSent.push(email);
      return;
    }
    if (!emails[who]) return;
    GmailApp.sendEmail(email, emails[who].subject, 'This email requires HTML support to view.', { htmlBody: emails[who].html });
    sent.push(who + ' (' + email + ')');
    covered[who] = true;
  });
  Object.keys(emails).forEach(who => { if (!covered[who]) skipped.push(who); });
  // Shear Check "Send to Manager": the site names the address itself.
  const directSent = [];
  (Array.isArray(body.direct) ? body.direct : []).forEach(d => {
    if (!d || !d.to || !isReal(String(d.to))) return;
    GmailApp.sendEmail(d.to, d.subject, 'This email requires HTML support to view.', { htmlBody: d.html });
    directSent.push(d.to);
  });
  return jsonOut({ ok: true, sent: sent, skipped: skipped, leadershipSent: leadershipSent, directSent: directSent });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}`;
  const script = `// Google Apps Script — forwards labeled Gmail reports to the site so
// weekly reports upload themselves. Paste this whole file in at
// script.google.com as a new project, fill in SHARED_SECRET below, then
// follow the numbered steps in Setup > Email Reports.
//
// Handles two shapes of report email: a real file attachment (e.g. the
// Stylist Report export), or a "click here to download" link with no
// attachment at all (e.g. a Rallio review export) — the link's file is
// fetched directly instead, as long as it's a plain unauthenticated URL.

const WEBHOOK_URL = '${webhookUrl}';
const SHARED_SECRET = 'PASTE_YOUR_SECRET_HERE'; // must exactly match EMAIL_INGEST_SECRET in Vercel

// Add a { label, type } pair here (and a matching case in api/email-report.js)
// to ingest another emailed report type in the future.
const REPORT_LABELS = [
  { label: 'SC-StylistReport', type: 'stylist_report' },
  { label: 'SC-Reviews', type: 'reviews' },
  { label: 'SC-EmployeeStartDates', type: 'employee_start_dates' },
  // Read from the email body, not an attachment (vendor order confirmations).
  { label: 'SC-ProductOrders', type: 'product_order', body: true },
  // Utility bills: the email plus any PDF attached to it.
  { label: 'SC-Utilities', type: 'utility_bill', body: true, pdfs: true },
  // Regis "Contact Us" forms from supercuts.com (Reviews tab).
  { label: 'SC-ContactUs', type: 'contact_us', body: true },
];

function checkForReports() {
  REPORT_LABELS.forEach(({ label, type, body, pdfs }) => {
    try { processLabel(label, type, body, pdfs); } catch (err) { notifyFailure(label, '(whole label)', err.message); }
  });
  sendFailureSummary();
}

function processLabel(labelName, type, body, pdfs) {
  const label = GmailApp.getUserLabelByName(labelName);
  if (!label) return; // label doesn't exist in this Gmail account — skip it
  // Unread only: reading every old thread hits Gmail's daily limit.
  GmailApp.search('label:' + labelName + ' is:unread').forEach(thread => {
    thread.getMessages().forEach(message => {
      if (!message.isUnread()) return;
      if (body) { processBody(message, type, labelName, pdfs); return; }
      const attachments = message.getAttachments();
      if (attachments.length > 0) {
        processAttachment(message, attachments, type, labelName);
      } else {
        processLinkedFile(message, type, labelName);
      }
    });
  });
}

// The normal case — a real file attached to the email.
function processAttachment(message, attachments, type, labelName) {
  const attachment = attachments.find(a => /\\.(xlsx|xls|csv)$/i.test(a.getName())) || attachments[0];
  try {
    const contentBase64 = Utilities.base64Encode(attachment.getBytes());
    sendToWebhook(message, type, labelName, attachment.getName(), contentBase64);
  } catch (err) {
    notifyFailure(labelName, attachment.getName(), err.message);
  }
}

// Some report emails don't attach a file at all — they link to one hosted
// elsewhere. Pull the first csv/xlsx/xls link out of the email's HTML body
// and fetch it directly. Prefers an amazonaws.com (S3) link since that's
// the known-good pattern for a Rallio review export, but falls back to any
// matching link so a differently-hosted export still has a chance to work.
const FILE_LINK_PATTERNS = [
  /href="([^"]*amazonaws\\.com[^"]+\\.(?:csv|xlsx|xls)(?:\\?[^"]*)?)"/i,
  /href="([^"]+\\.(?:csv|xlsx|xls)(?:\\?[^"]*)?)"/i,
  // Rallio's review email is plain text: a bare link, no href.
  /(https?:\\/\\/[^\\s"'<>]+\\.(?:csv|xlsx|xls)(?:\\?[^\\s"'<>]*)?)/i,
];
function findFileLink(body) {
  for (const re of FILE_LINK_PATTERNS) {
    const m = body.match(re);
    if (m) return m[1].replace(/&amp;/g, '&');
  }
  return null;
}
function processLinkedFile(message, type, labelName) {
  const url = findFileLink(message.getBody());
  if (!url) return; // no attachment and no recognizable link — nothing to grab, will retry next run
  const fileName = (url.split('/').pop() || 'email-download').split('?')[0];
  try {
    const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (response.getResponseCode() >= 300) {
      notifyFailure(labelName, fileName, \`Could not download the linked file (HTTP \${response.getResponseCode()}). It may require a login the script can't provide.\`);
      return;
    }
    const contentBase64 = Utilities.base64Encode(response.getBlob().getBytes());
    sendToWebhook(message, type, labelName, fileName, contentBase64);
  } catch (err) {
    notifyFailure(labelName, fileName, err.message);
  }
}

// Order confirmations: the order is the email itself. Sends the text and
// HTML plus who it was sent to (the store's own address names the store).
// With pdfs on, attached PDFs go along too, up to about 2.8 MB (the site
// refuses anything over 4.5 MB once encoded); bigger ones are only named.
function processBody(message, type, labelName, pdfs) {
  const fileName = message.getSubject() || 'email';
  try {
    const files = [];
    const skippedFiles = [];
    let bytes = 0;
    (pdfs ? message.getAttachments() : []).forEach(a => {
      if (!/\\.pdf$/i.test(a.getName()) && a.getContentType() !== 'application/pdf') return;
      if (bytes + a.getSize() > 2800000) { skippedFiles.push(a.getName()); return; }
      bytes += a.getSize();
      files.push({ name: a.getName(), contentBase64: Utilities.base64Encode(a.getBytes()) });
    });
    sendToWebhook(message, type, labelName, fileName, null, {
      from: message.getFrom(), pdfs: files, skippedFiles: skippedFiles,
      text: message.getPlainBody(), html: message.getBody(),
      to: [message.getTo(), message.getCc()].join(', '), subject: message.getSubject(),
      receivedISO: message.getDate().toISOString(),
    });
  } catch (err) {
    notifyFailure(labelName, fileName, err.message);
  }
}

function sendToWebhook(message, type, labelName, fileName, contentBase64, extra) {
  const response = UrlFetchApp.fetch(WEBHOOK_URL, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(Object.assign({ secret: SHARED_SECRET, type, fileName, contentBase64 }, extra || {})),
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  if (status >= 200 && status < 300) {
    message.markRead();
  } else {
    notifyFailure(labelName, fileName, \`HTTP \${status}: \${response.getContentText()}\`);
  }
}

// Failures are collected and sent as ONE email at the end of the run (Gmail
// lets a script send only ~100 emails a day; one email per failed order used
// that up and then stopped the whole run). Each failure is also logged, so
// it shows in the Executions log even if the email can't be sent.
const FAILURES = [];
function notifyFailure(labelName, fileName, detail) {
  console.log(\`FAILED [\${labelName}] \${fileName}: \${detail}\`);
  FAILURES.push(\`• [\${labelName}] "\${fileName}"\\n  \${detail}\`);
}

function sendFailureSummary() {
  if (!FAILURES.length) return;
  try {
    MailApp.sendEmail(
      Session.getActiveUser().getEmail(),
      \`Supercuts report upload: \${FAILURES.length} failed\`,
      \`These emails could not be uploaded. They are left unread, so they retry automatically next run; check them if this keeps happening.\\n\\n\${FAILURES.join('\\n\\n')}\`
    );
  } catch (err) {
    console.log('Could not send the failure email: ' + err.message);
  }
}`;

  return (
    <div className="setup-section">
      <div className="setup-sql-card">
        <p className="chart-title">Auto-upload reports from a Gmail email</p>
        <p className="step-body">Wires a Gmail label to this site: when a labeled email arrives, a small script — running on a timer inside your own Google account, nothing new to host — uploads it automatically, the same way the Upload tab does it by hand. Works whether the report comes as a real file attachment, or as a "click here to download" link with no attachment (like a Rallio review export) — the script fetches the linked file directly as long as the link doesn't require logging in first.</p>
      </div>
      <div className="setup-step">
        <div className="step-num">1</div>
        <div><p className="step-title">Create Gmail labels + filters</p><p className="step-body">In Gmail, open one of the automated report emails → the ⋮ menu → "Filter messages like these" → set the From (and/or Subject) → "Create filter" → check "Apply the label" and create a label. Do this once per report type you actually get by email: <code>SC-StylistReport</code>, <code>SC-Reviews</code>, <code>SC-EmployeeStartDates</code>, <code>SC-ProductOrders</code> (CosmoProf order confirmations: From <code>noreply@em.cosmoprofbeauty.com</code>, Subject <code>Confirmation of Your Order</code>; they feed Loss Prevention → Product Orders), <code>SC-Utilities</code> (utility bills: To = the utility inbox's address; they feed the Utilities tab). Don't check "Mark as read" — the script uses "unread" to know what's new.</p></div>
      </div>
      <div className="setup-step">
        <div className="step-num">2</div>
        <div><p className="step-title">Add the script</p><p className="step-body">Go to <code>script.google.com</code> → New project → paste in the code below (replacing everything) → paste your secret into <code>SHARED_SECRET</code>.</p></div>
      </div>
      <pre className="setup-sql">{script}</pre>
      <div className="setup-step">
        <div className="step-num">3</div>
        <div><p className="step-title">Authorize it</p><p className="step-body">Pick <code>checkForReports</code> from the function dropdown at the top of the editor and click Run once. Google will show an "unverified app" warning since this is your own private script — click "Advanced" → "Go to (project name) (unsafe)" → Allow. It's only asking to read your Gmail and make a web request; nothing leaves your Google account except that one request.</p></div>
      </div>
      <div className="setup-step">
        <div className="step-num">4</div>
        <div><p className="step-title">Set it to run automatically</p><p className="step-body">Click the clock icon ("Triggers") in the left sidebar → "+ Add Trigger" → function: <code>checkForReports</code> → Time-driven → Minutes timer → Every 30 minutes → Save.</p></div>
      </div>
      <div className="setup-step">
        <div className="step-num">5</div>
        <div><p className="step-title">Add the matching secret in Vercel</p><p className="step-body">Vercel project → Settings → Environment Variables → add <code>EMAIL_INGEST_SECRET</code> set to the exact same value you pasted into the script → redeploy. If the two don't match, uploads fail (safely) and you'll get an email explaining why.</p></div>
      </div>
      <p className="step-body">If a report ever fails to parse or upload, you get an email at your own address explaining why — the source email stays unread so it's retried automatically the next time the script runs.</p>

      <div className="setup-sql-card">
        <p className="chart-title">Weekly Leaderboard email (Mondays)</p>
        <p className="step-body">A second, independent automation — every Monday, emails the previous week's Top 10 and Bottom 10 stores for Retail, Color Sales, and Signature Service to whoever you list. Uses its own script and its own secret, separate from the report-upload automation above, so the two can't interfere with each other.</p>
      </div>
      <div className="setup-step">
        <div className="step-num">1</div>
        <div><p className="step-title">Add the script</p><p className="step-body">Go to <code>script.google.com</code> → New project (or reuse the one above) → paste in the code below, replacing everything if it's a new project → fill in <code>SHARED_SECRET</code> and <code>RECIPIENTS</code>.</p></div>
      </div>
      <pre className="setup-sql">{leaderboardScript}</pre>
      <div className="setup-step">
        <div className="step-num">2</div>
        <div><p className="step-title">Authorize it</p><p className="step-body">Pick <code>sendWeeklyLeaderboard</code> from the function dropdown and click Run once — same "unverified app" warning as above, click through it (Advanced → Go to (project name) (unsafe) → Allow). Check the recipients' inboxes to confirm the test email arrived and looks right.</p></div>
      </div>
      <div className="setup-step">
        <div className="step-num">3</div>
        <div><p className="step-title">Set it to run every Monday</p><p className="step-body">Triggers (clock icon) → "+ Add Trigger" → function: <code>sendWeeklyLeaderboard</code> → Time-driven → Week timer → Every Monday → pick a morning hour → Save.</p></div>
      </div>
      <div className="setup-step">
        <div className="step-num">4</div>
        <div><p className="step-title">Add the matching secret in Vercel</p><p className="step-body">Vercel project → Settings → Environment Variables → add <code>LEADERBOARD_EMAIL_SECRET</code> set to the exact same value you pasted into the script → redeploy.</p></div>
      </div>
      <p className="step-body">If the fetch fails (wrong/missing secret, deployment not redeployed yet, etc.), you get a failure email at your own address instead of a broken send — no email goes out to the full recipient list in that case.</p>
      <p className="step-body"><strong>Goal Progress email:</strong> the same run also sends a separate email of month-to-date goal progress with last year's same dates. DLs get their own group, <code>'ALL'</code> addresses get the company totals and every DL group, and <code>''</code> addresses don't get it. Run <code>sendGoalProgressTest</code> to preview it in your own inbox only.</p>
    </div>
  );
}

// Owner-only: upload the class/training schedule (Date | Event | location |
// Time columns) that powers the HSA tab, plus the walkthrough for the
// optional Google Sheets export of sign-ups. Uploading merges straight into
// the Homepage events calendar (App.js tags each row `source: 'hsa'`) —
// see parseHsaScheduleFromGrid in parser.js for the column matching and the
// deterministic-id reasoning that keeps re-uploads from orphaning sign-ups.
function HsaSetupTab({ classCount, uploading, onFile, onClear }) {
  const rosterUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/hsa-roster` : 'https://YOUR-SITE.vercel.app/api/hsa-roster';
  const script = `// Google Apps Script - bound to a Google Sheet. Copies the full HSA
// sign-up list from the site into the Sheet, rewriting it from scratch each
// time so it always matches the app. Makes one tab per class type (each
// session is a colored block with its people underneath) plus an
// "All Sign-ups" tab. Tabs you add yourself are never touched.

const ENDPOINT_URL = '${rosterUrl}';
const SHARED_SECRET = 'PASTE_YOUR_SECRET_HERE'; // must exactly match HSA_SHEET_SECRET in Vercel

const ALL_TAB = 'All Sign-ups';
const NAVY = '#1F3A5F';
const DASH = '  ' + String.fromCharCode(8212) + '  '; // em dash
const DOT = '   ' + String.fromCharCode(183) + '   '; // middle dot
const EN_DASH = ' ' + String.fromCharCode(8211) + ' ';
// [session header color, sign-up row color] - each session gets the next pair.
const SESSION_COLORS = [
  ['#c9daf8', '#e8f0fe'], // blue
  ['#d9ead3', '#eef7ea'], // green
  ['#fce5cd', '#fef4ea'], // orange
  ['#d9d2e9', '#f1edf8'], // purple
  ['#fff2cc', '#fffaeb'], // yellow
  ['#d0e0e3', '#ecf4f5'], // teal
  ['#ead1dc', '#f8edf2'], // pink
];
const TAB_COLORS = ['#3c78d8', '#6aa84f', '#e69138', '#8e7cc3', '#f1c232', '#45818e', '#c27ba0'];

// Adds an "HSA > Sync sign-ups now" menu to the Sheet.
function onOpen() {
  SpreadsheetApp.getUi().createMenu('HSA').addItem('Sync sign-ups now', 'syncRoster').addToUi();
}

function syncRoster() {
  const response = UrlFetchApp.fetch(ENDPOINT_URL, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ secret: SHARED_SECRET }),
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    throw new Error('HSA sync failed (HTTP ' + status + '): ' + response.getContentText());
  }
  const rows = JSON.parse(response.getContentText()).rows;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const synced = 'Last synced ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'EEE, MMM d, h:mm a');

  // Group sign-ups into sessions (same class, dates, time, and location),
  // in date order. Each session keeps one color on every tab.
  const sessions = [];
  const byKey = {};
  rows.forEach(function (r) {
    const key = r.slice(0, 5).join('|');
    if (!byKey[key]) {
      byKey[key] = { type: r[0], start: r[1], end: r[2], time: r[3], location: r[4], people: [] };
      sessions.push(byKey[key]);
    }
    byKey[key].people.push(r);
  });
  sessions.forEach(function (s, i) { s.color = SESSION_COLORS[i % SESSION_COLORS.length]; });

  const types = [];
  sessions.forEach(function (s) { if (types.indexOf(s.type) < 0) types.push(s.type); });
  types.sort(function (a, b) {
    if (a === '(class removed)') return 1;
    if (b === '(class removed)') return -1;
    return a.localeCompare(b);
  });

  writeAllTab(ss, sessions, rows.length, synced);
  const tabNames = types.map(function (t, i) {
    const name = tabName(t);
    writeTypeTab(ss, name, t, sessions.filter(function (s) { return s.type === t; }), synced, TAB_COLORS[i % TAB_COLORS.length]);
    return name;
  });
  removeStaleTabs(ss, tabNames);
}

// One tab per class type: a colored header bar per session, its people below.
function writeTypeTab(ss, name, type, sessions, synced, tabColor) {
  const cols = ['Name', 'Phone', 'Store', 'DL', 'Entered By', 'Signed Up'];
  const W = cols.length;
  const total = sessions.reduce(function (n, s) { return n + s.people.length; }, 0);
  const values = [], bgs = [], weights = [];
  function push(row, bg, weight) {
    while (row.length < W) row.push('');
    values.push(row);
    bgs.push(row.map(function () { return bg; }));
    weights.push(row.map(function () { return weight; }));
  }
  push([type + DASH + total + ' signed up across ' + sessions.length + ' class' + (sessions.length === 1 ? '' : 'es')], '#ffffff', 'bold');
  push([synced], '#ffffff', 'normal');
  push(cols.slice(), NAVY, 'bold');
  sessions.forEach(function (s) {
    push([], '#ffffff', 'normal'); // spacer
    const label = [fmtRange(s), s.location, s.time, s.people.length + ' signed up'].filter(String).join(DOT);
    push([label], s.color[0], 'bold');
    s.people.forEach(function (p) {
      push([fmtName(p[5]), fmtPhone(p[6]), p[7], p[8], p[9], fmtShort(p[10])], s.color[1], 'normal');
    });
  });

  const sheet = resetSheet(ss, name, values.length, W);
  const range = sheet.getRange(1, 1, values.length, W);
  range.setNumberFormat('@').setWrap(false).setValues(values).setBackgrounds(bgs).setFontWeights(weights).setVerticalAlignment('middle');
  styleTop(sheet, W);
  [180, 120, 150, 150, 150, 90].forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  sheet.setTabColor(tabColor);
}

// Everyone on one tab, rows shaded by session.
function writeAllTab(ss, sessions, total, synced) {
  const cols = ['Class', 'Dates', 'Time', 'Location', 'Name', 'Phone', 'Store', 'DL', 'Entered By', 'Signed Up'];
  const W = cols.length;
  const values = [['All sign-ups' + DASH + total + ' people across ' + sessions.length + ' classes'], [synced], cols.slice()];
  const bgs = [null, null, cols.map(function () { return NAVY; })];
  sessions.forEach(function (s) {
    s.people.forEach(function (p) {
      values.push([s.type, fmtRange(s), s.time, s.location, fmtName(p[5]), fmtPhone(p[6]), p[7], p[8], p[9], fmtShort(p[10])]);
      bgs.push(cols.map(function () { return s.color[1]; }));
    });
  });
  values.forEach(function (row) { while (row.length < W) row.push(''); });
  bgs[0] = bgs[1] = cols.map(function () { return '#ffffff'; });

  const sheet = resetSheet(ss, ALL_TAB, values.length, W, 0);
  sheet.getRange(1, 1, values.length, W).setNumberFormat('@').setValues(values).setBackgrounds(bgs).setVerticalAlignment('middle');
  sheet.getRange(1, 1, 1, W).setFontWeight('bold');
  sheet.getRange(3, 1, 1, W).setFontWeight('bold');
  styleTop(sheet, W);
  [110, 190, 120, 110, 170, 115, 130, 140, 140, 85].forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  sheet.setTabColor(NAVY);
}

function styleTop(sheet, W) {
  sheet.getRange(1, 1).setFontSize(14);
  sheet.getRange(2, 1).setFontColor('#777777').setFontStyle('italic');
  sheet.getRange(3, 1, 1, W).setFontColor('#ffffff');
  sheet.setFrozenRows(3);
}

// Gets (or creates) a tab and wipes its contents, formatting, and merges.
function resetSheet(ss, name, rowsNeeded, colsNeeded, index) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = index === undefined ? ss.insertSheet(name) : ss.insertSheet(name, index);
  } else {
    sheet.setFrozenRows(0);
    sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).breakApart();
    sheet.clear();
  }
  if (sheet.getMaxRows() < rowsNeeded) sheet.insertRowsAfter(sheet.getMaxRows(), rowsNeeded - sheet.getMaxRows());
  if (sheet.getMaxColumns() < colsNeeded) sheet.insertColumnsAfter(sheet.getMaxColumns(), colsNeeded - sheet.getMaxColumns());
  return sheet;
}

// Deletes class-type tabs this script made earlier that no longer have any
// sign-ups (plus the old single "Sign-ups" tab from the first version).
function removeStaleTabs(ss, currentNames) {
  const props = PropertiesService.getDocumentProperties();
  const previous = JSON.parse(props.getProperty('managedTabs') || '[]').concat(['Sign-ups']);
  previous.forEach(function (name) {
    if (currentNames.indexOf(name) >= 0 || name === ALL_TAB) return;
    const sheet = ss.getSheetByName(name);
    if (sheet && ss.getSheets().length > 1) ss.deleteSheet(sheet);
  });
  props.setProperty('managedTabs', JSON.stringify(currentNames));
}

function tabName(type) {
  const name = String(type || 'Other').replace(/[^A-Za-z0-9 &()+'.,-]/g, ' ').trim().slice(0, 90);
  return name === ALL_TAB ? name + ' (class)' : (name || 'Other');
}

function toDate(iso) {
  const p = String(iso).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}
function fmtDay(iso, withYear) {
  return Utilities.formatDate(toDate(iso), Session.getScriptTimeZone(), withYear ? 'EEE, MMM d, yyyy' : 'EEE, MMM d');
}
function fmtRange(s) {
  if (!s.start) return 'No date';
  return s.end && s.end !== s.start ? fmtDay(s.start, false) + EN_DASH + fmtDay(s.end, true) : fmtDay(s.start, true);
}
function fmtShort(iso) {
  return iso ? Utilities.formatDate(toDate(iso), Session.getScriptTimeZone(), 'MMM d') : '';
}

// (610) 555-1234 for any 10-digit US number (a leading +1/1 is dropped);
// anything else is left exactly as typed.
function fmtPhone(phone) {
  let d = String(phone || '').replace(/[^0-9]/g, '');
  if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
  if (d.length !== 10) return phone;
  return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
}

// Capitalizes names typed in all lowercase or ALL CAPS; mixed case is left alone.
function fmtName(name) {
  const n = String(name || '');
  if (n !== n.toLowerCase() && n !== n.toUpperCase()) return n;
  return n.toLowerCase().replace(/(^|[ '-])([a-z])/g, function (m, pre, c) { return pre + c.toUpperCase(); });
}`;

  return (
    <div className="setup-section">
      <div className="setup-sql-card">
        <p className="chart-title">HSA class schedule</p>
        <p className="step-body">Upload the class/training schedule (Date, Event, Location, Time columns) — every row is merged into the Homepage events calendar and becomes something people can sign up for on the HSA tab. Uploading again replaces the file-sourced classes; rows that are unchanged keep their existing sign-ups, since a class's identity is its date + event + location + time, not its position in the file. Any class added or edited by hand on the HSA tab itself is kept as-is by a re-upload, even if it's missing from the new file.</p>
      </div>
      <UploadSlot
        id="hsa-schedule-file" title="Class Schedule" hint="Upload the Date / Event / Location / Time export"
        fileInfo={classCount ? { fileName: `${classCount} classes on the calendar`, sub: 'Re-upload anytime to add or update classes' } : null}
        uploading={uploading}
        onFile={onFile}
      />
      {classCount > 0 && <button className="btn-ghost btn-danger" onClick={onClear}>Clear class schedule</button>}

      <div className="setup-sql-card">
        <p className="chart-title">Optional: keep a Google Sheet copy of every sign-up</p>
        <p className="step-body">Every sign-up on the HSA tab is already visible in the app itself — this is only if you also want a copy in a spreadsheet. A small script inside your own Google Sheet pulls the full list from this site every 15 minutes (and whenever you click HSA → Sync sign-ups now). It makes one tab per class type, with each session as its own colored block, plus an "All Sign-ups" tab with everyone. Those tabs are rewritten each time, so edits and removals made in the app show up too — but anything typed into them by hand gets overwritten; keep your own notes on a tab you make yourself (the script never touches those). The list includes phone numbers, so share the Sheet carefully.</p>
      </div>
      <div className="setup-step">
        <div className="step-num">1</div>
        <div><p className="step-title">Create the Sheet + add the script</p><p className="step-body">Make a new Google Sheet → Extensions → Apps Script → paste in the code below (replacing everything) → make up a long password and paste it into <code>SHARED_SECRET</code> → Save.</p></div>
      </div>
      <pre className="setup-sql">{script}</pre>
      <div className="setup-step">
        <div className="step-num">2</div>
        <div><p className="step-title">Add the matching secret in Vercel</p><p className="step-body">Vercel project → Settings → Environment Variables → add <code>HSA_SHEET_SECRET</code> set to the exact same password → redeploy.</p></div>
      </div>
      <div className="setup-step">
        <div className="step-num">3</div>
        <div><p className="step-title">Run it once</p><p className="step-body">Back in the script editor, pick <code>syncRoster</code> from the function dropdown and click Run. Click through the "unverified app" warning the same way as the Gmail script (Advanced → Go to (project name) (unsafe) → Allow). The Sheet should now have an "All Sign-ups" tab plus one tab per class type.</p></div>
      </div>
      <div className="setup-step">
        <div className="step-num">4</div>
        <div><p className="step-title">Set it to run automatically</p><p className="step-body">Click the clock icon ("Triggers") → "+ Add Trigger" → function: <code>syncRoster</code> → Time-driven → Minutes timer → Every 15 minutes → Save.</p></div>
      </div>
      <p className="step-body">If a sync fails (wrong secret, site down), the Sheet just keeps its last copy and Google emails you about the failed run. Sign-ups in the app are never affected.</p>
    </div>
  );
}

const SETUP_PASSWORD = 'sc4310';
const LEASE_CLEAR_PASSWORD = '102Ironstone!';

// Owner-only "clear all leases" tool — a second, dedicated password gate
// layered on top of the whole-Setup-tab password, since wiping every
// store's lease record (rent, landlord, term dates, renewal options, and
// other critical dates) is destructive enough to want a deliberate extra
// step, not just "already inside Setup." Uploaded documents are NOT deleted
// from Supabase Storage by this — only unlinked from each store's record,
// since a bulk file-delete isn't what "clear the leases" was asked for and
// adds real risk if this button is ever hit by mistake.
function LeaseAdminSetupTab({ leaseCount, onClearAll }) {
  const [unlocked, setUnlocked] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState(false);
  const [clearing, setClearing] = useState(false);

  const tryUnlock = () => {
    if (pwInput === LEASE_CLEAR_PASSWORD) { setUnlocked(true); setPwError(false); }
    else { setPwError(true); }
  };

  if (!unlocked) {
    return (
      <div className="setup-section">
        <div className="password-gate">
          <p className="password-gate-title">🔒 Leases</p>
          <p className="password-gate-hint">Clearing lease data needs its own password. Enter it to continue.</p>
          <input
            type="password" className="password-input" placeholder="Password" value={pwInput}
            onChange={e => { setPwInput(e.target.value); setPwError(false); }}
            onKeyDown={e => { if (e.key === 'Enter') tryUnlock(); }}
            autoFocus
          />
          <button className="btn-primary" onClick={tryUnlock}>Unlock</button>
          {pwError && <p className="password-error">Incorrect password.</p>}
        </div>
      </div>
    );
  }

  const handleClear = async () => {
    if (!window.confirm(`Clear ALL ${leaseCount} store lease record(s) — rent, landlord, term dates, renewal options, and critical dates? Uploaded documents stay in storage but will show as unlinked. This cannot be undone.`)) return;
    setClearing(true);
    await onClearAll();
    setClearing(false);
  };

  return (
    <div className="setup-section">
      <div className="setup-sql-card">
        <p className="chart-title">Clear all lease data</p>
        <p className="step-body">Wipes every store's lease record — rent, landlord, term dates, renewal options, and other critical dates — for all {leaseCount} store(s) currently on file. Uploaded documents are not deleted from storage, just unlinked from each store's record.</p>
      </div>
      <button type="button" className="btn-ghost btn-danger" disabled={clearing || !leaseCount} onClick={handleClear}>
        {clearing ? 'Clearing…' : `Clear all leases (${leaseCount})`}
      </button>
      {!leaseCount && <p className="empty-note">No lease records on file to clear.</p>}
    </div>
  );
}

function SetupTab({ pushToken, configured, section, onSection, managersProps, milestoneGoalsProps, homepageAdminProps, historyProps, uploadProps, employeeAccessProps, rewardsProps, hsaProps, leaseAdminProps, presenterProps }) {
  const [unlocked, setUnlocked] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState(false);

  const tryUnlock = () => {
    if (pwInput === SETUP_PASSWORD) { setUnlocked(true); setPwError(false); }
    else { setPwError(true); }
  };

  if (!unlocked) {
    return (
      <div className="tab-content">
        <div className="password-gate">
          <p className="password-gate-title">🔒 Setup</p>
          <p className="password-gate-hint">This section is password protected. Enter the password to continue.</p>
          <input
            type="password" className="password-input" placeholder="Password" value={pwInput}
            onChange={e => { setPwInput(e.target.value); setPwError(false); }}
            onKeyDown={e => { if (e.key === 'Enter') tryUnlock(); }}
            autoFocus
          />
          <button className="btn-primary" onClick={tryUnlock}>Unlock</button>
          {pwError && <p className="password-error">Incorrect password.</p>}
        </div>
      </div>
    );
  }

  const current = SETUP_SECTIONS.find(s => s.key === section) || SETUP_SECTIONS[0];
  return (
    <div className={`tab-content setup-tab ${section === 'guide' ? 'setup-tab--home' : ''}`}>
      <div className={`setup-status ${configured ? 'setup-status--ok' : 'setup-status--warn'}`}>
        {configured
          ? '✓ Connected to Supabase — your data syncs across devices.'
          : '⚠ Supabase not connected — data is only saved on this device.'}
      </div>

      {section !== 'guide' && <nav className="setup-nav" aria-label="Setup sections">
        <button className="setup-nav-btn setup-nav-home" onClick={() => onSection('guide')}>🏠 All of Setup</button>
        {SETUP_GROUPS.map(g => (
          <div key={g.label} className="setup-nav-group">
            <span className="setup-nav-label">{g.icon} {g.label}</span>
            <div className="setup-nav-btns">
              {g.sections.map(s => (
                <button key={s.key} className={`setup-nav-btn ${section === s.key ? 'active' : ''}`} onClick={() => onSection(s.key)}>{s.label}</button>
              ))}
            </div>
          </div>
        ))}
      </nav>}

      {section !== 'guide' && <h2 className="setup-current">{current.label}</h2>}

      {section === 'managers' && <ManagersTab {...managersProps} />}
      {section === 'milestoneGoals' && <MilestoneGoalsTab {...milestoneGoalsProps} />}
      {section === 'homepage' && <HomepageAdminTab {...homepageAdminProps} />}
      {section === 'history' && <HistoricalImportTab {...historyProps} />}
      {section === 'upload' && <UploadTab {...uploadProps} />}
      {section === 'emailReports' && <EmailReportsSetupTab />}
      {section === 'employeeAccess' && <EmployeeAccessSetupTab {...employeeAccessProps} />}
      {section === 'rewards' && <RewardsSetupTab {...rewardsProps} />}
      {section === 'hsa' && <HsaSetupTab {...hsaProps} />}
      {section === 'maintenance' && <MaintenanceSetupTab />}
      {section === 'iphone' && <PushSetupTab token={pushToken} />}
      {section === 'screens' && <ScreensSetupTab token={pushToken} />}
      {section === 'leases' && <LeaseAdminSetupTab {...leaseAdminProps} />}
      {section === 'presenter' && <PresenterSetupTab {...presenterProps} />}

      {section === 'guide' && <>
      <p className="setup-home-intro">Pick what you want to do. Everything in Setup is owner-only.</p>
      {SETUP_GROUPS.map(g => (
        <div key={g.label} className="setup-home-group">
          <p className="setup-home-title">{g.icon} {g.label}</p>
          <div className="setup-home-grid">
            {g.sections.map(s => (
              <button key={s.key} className="setup-home-card" onClick={() => onSection(s.key)}>
                <span className="setup-home-card-name">{s.label}</span>
                <span className="setup-home-card-desc">{s.desc}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      {!configured && (
        <div className="setup-sql-card">
          <p className="chart-title">One-time Supabase setup</p>
          <p className="step-body">Create a table called <code>weekly_report</code> by running this in the Supabase SQL Editor:</p>
          <pre className="setup-sql">{`create table weekly_report (
  report_id text primary key,
  payload jsonb not null,
  updated_at timestamp with time zone default now()
);

alter table weekly_report enable row level security;

create policy "Allow all access"
  on weekly_report for all
  using (true)
  with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on weekly_report to anon, authenticated;`}</pre>
          <p className="step-body">Then add <code>REACT_APP_SUPABASE_URL</code> and <code>REACT_APP_SUPABASE_ANON_KEY</code> as environment variables in Vercel, using the values from Supabase → Settings → API.</p>
        </div>
      )}
      </>}
    </div>
  );
}

// Owner-only, in Setup: manage the reward catalog, work the redemption
// fulfillment queue, and see/correct everyone's point balances. Split out
// of Tillie's Nest (src/TilliesNest.js, which is just the shop) so
// the admin side lives with the rest of the owner-only Setup sections.
function RewardsSetupTab({ token, showToast }) {
  const [rewards, setRewards] = useState([]);
  const [allBalances, setAllBalances] = useState([]);
  const [queue, setQueue] = useState([]);
  const [expandedPerson, setExpandedPerson] = useState(null);
  const [personTxns, setPersonTxns] = useState([]);
  const blankDraft = { name: '', description: '', cost: '', stock: '', active: true };
  const [rewardDraft, setRewardDraft] = useState(blankDraft);
  const [editingRewardId, setEditingRewardId] = useState(null);

  const refreshRewards = useCallback(() => {
    pointsListRewards(token).then(res => { if (res.ok) setRewards(res.rewards); });
  }, [token]);

  const refreshAdmin = useCallback(() => {
    pointsAllBalances(token).then(res => { if (res.ok) setAllBalances(res.balances); });
    pointsTransactions(token).then(res => { if (res.ok) setQueue(res.transactions.filter(t => t.type === 'redeem' && !t.fulfilled)); });
  }, [token]);

  useEffect(() => { refreshRewards(); refreshAdmin(); }, [refreshRewards, refreshAdmin]);

  const handleSaveReward = async () => {
    const costNum = Number(rewardDraft.cost);
    if (!rewardDraft.name.trim() || !Number.isFinite(costNum) || costNum <= 0) {
      showToast('Reward needs a name and a positive point cost.', 'error');
      return;
    }
    const res = await pointsSaveReward(token, {
      id: editingRewardId || undefined,
      name: rewardDraft.name.trim(), description: rewardDraft.description.trim(),
      cost: costNum, stock: rewardDraft.stock === '' ? null : Number(rewardDraft.stock), active: rewardDraft.active,
    });
    if (!res.ok) { showToast(res.error, 'error'); return; }
    showToast(editingRewardId ? 'Reward updated.' : 'Reward added.');
    setRewardDraft(blankDraft);
    setEditingRewardId(null);
    refreshRewards();
  };

  // Copies the preview's starter rewards into the real list, to edit from there.
  const [addingStarters, setAddingStarters] = useState(false);
  const addStarters = async () => {
    setAddingStarters(true);
    for (const r of STARTER_REWARDS) {
      const res = await pointsSaveReward(token, { name: r.name, description: '', cost: r.cost, stock: null, active: true });
      if (!res.ok) { showToast(res.error, 'error'); break; }
    }
    setAddingStarters(false);
    refreshRewards();
  };

  const handleEditReward = r => {
    setEditingRewardId(r.id);
    setRewardDraft({ name: r.name, description: r.description || '', cost: String(r.cost), stock: r.stock == null ? '' : String(r.stock), active: r.active });
  };

  const handleDeleteReward = async r => {
    if (!window.confirm(`Delete "${r.name}"? This can't be undone (past redemptions keep their own record).`)) return;
    const res = await pointsDeleteReward(token, r.id);
    if (!res.ok) { showToast(res.error, 'error'); return; }
    showToast('Reward deleted.');
    if (editingRewardId === r.id) { setEditingRewardId(null); setRewardDraft(blankDraft); }
    refreshRewards();
  };

  const handleMarkFulfilled = async t => {
    const res = await pointsMarkFulfilled(token, t.id, true);
    if (!res.ok) { showToast(res.error, 'error'); return; }
    refreshAdmin();
  };

  const togglePerson = name => {
    if (expandedPerson === name) { setExpandedPerson(null); return; }
    setExpandedPerson(name);
    pointsTransactions(token, name).then(res => { if (res.ok) setPersonTxns(res.transactions); });
  };

  const handleDeleteTxn = async t => {
    if (!window.confirm(`Remove this ${t.delta > 0 ? 'award' : 'redemption'} of ${Math.abs(t.delta)} points for ${t.employeeName}?`)) return;
    const res = await pointsDeleteTransaction(token, t.id);
    if (!res.ok) { showToast(res.error, 'error'); return; }
    showToast('Transaction removed, balance adjusted.');
    refreshAdmin();
    if (expandedPerson) pointsTransactions(token, expandedPerson).then(r => { if (r.ok) setPersonTxns(r.transactions); });
  };

  return (
    <div className="tab-content">
      <p className="section-label">Manage Rewards</p>
      <p className="section-hint">1 point = $1. To offer several amounts of the same reward, add it once per amount with exactly the same name (for example "Amazon gift card" at 10, 25 and 50). They show as one card in Tillie’s Nest.</p>
      <div className="goal-import-row" style={{ flexWrap: 'wrap' }}>
        <input className="goal-input" placeholder="Name" value={rewardDraft.name} onChange={e => setRewardDraft(d => ({ ...d, name: e.target.value }))} />
        <input className="goal-input" placeholder="Description (optional)" value={rewardDraft.description} onChange={e => setRewardDraft(d => ({ ...d, description: e.target.value }))} />
        <input className="goal-input" placeholder="Points (1 = $1)" type="number" value={rewardDraft.cost} onChange={e => setRewardDraft(d => ({ ...d, cost: e.target.value }))} style={{ width: 130 }} />
        <input className="goal-input" placeholder="Stock (blank = unlimited)" type="number" value={rewardDraft.stock} onChange={e => setRewardDraft(d => ({ ...d, stock: e.target.value }))} style={{ width: 170 }} />
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
          <input type="checkbox" checked={rewardDraft.active} onChange={e => setRewardDraft(d => ({ ...d, active: e.target.checked }))} /> Active
        </label>
        <button className="btn-primary" onClick={handleSaveReward}>{editingRewardId ? 'Save changes' : 'Add reward'}</button>
        {editingRewardId && <button className="btn-ghost" onClick={() => { setEditingRewardId(null); setRewardDraft(blankDraft); }}>Cancel</button>}
      </div>
      {!rewards.length ? (
        <div>
          <p className="empty-note">No rewards saved yet. Tillie’s Nest shows a starter list for now: cash and gift cards at $10, $25 and $50. Add it here to change it. Merch and tools are only ideas with made-up prices until you add them above.</p>
          <button type="button" className="btn-primary" disabled={addingStarters} onClick={addStarters}>{addingStarters ? 'Adding…' : 'Add the starter rewards'}</button>
        </div>
      ) : (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <thead><tr><th className="ledger-name-col">Name</th><th>Cost</th><th>Stock</th><th>Active</th><th></th></tr></thead>
            <tbody>
              {rewards.map(r => (
                <tr key={r.id}>
                  <td className="ledger-name-col">{r.name}</td>
                  <td>{r.cost}</td>
                  <td>{r.stock == null ? 'Unlimited' : r.stock}</td>
                  <td>{r.active ? 'Yes' : 'No'}</td>
                  <td>
                    <button className="btn-ghost" onClick={() => handleEditReward(r)}>Edit</button>
                    <button className="btn-ghost btn-danger" onClick={() => handleDeleteReward(r)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="section-label">Redemption Queue{queue.length > 0 ? ` (${queue.length})` : ''}</p>
      {!queue.length ? <p className="empty-note">Nothing pending.</p> : (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <thead><tr><th className="ledger-name-col">Employee</th><th>Reward</th><th>Cost</th><th>When</th><th></th></tr></thead>
            <tbody>
              {queue.map(t => (
                <tr key={t.id}>
                  <td className="ledger-name-col">{t.employeeName}<FocusTag name={t.employeeName} /></td>
                  <td>{t.rewardName}</td>
                  <td>{Math.abs(t.delta)}</td>
                  <td>{fmtDateLong(t.createdAt)}</td>
                  <td><button className="btn-primary" onClick={() => handleMarkFulfilled(t)}>Mark fulfilled ✓</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="section-label">Everyone's Balances</p>
      {!allBalances.length ? <p className="empty-note">No one has points yet.</p> : (
        <div className="ledger-scroll">
          <table className="ledger-table">
            <thead><tr><th className="ledger-name-col">Employee</th><th>Balance</th><th></th></tr></thead>
            <tbody>
              {allBalances.map(b => (
                <React.Fragment key={b.employeeName}>
                  <tr className="store-row-clickable" onClick={() => togglePerson(b.employeeName)}>
                    <td className="ledger-name-col">
                      <span className={`mini-chevron ${expandedPerson === b.employeeName ? 'mini-chevron--open' : ''}`}>▸</span> {b.employeeName}<FocusTag name={b.employeeName} />\n                    </td>
                    <td>{b.balance}</td>
                    <td></td>
                  </tr>
                  {expandedPerson === b.employeeName && (
                    <tr className="store-expand-row">
                      <td colSpan={3}>
                        {!personTxns.length ? <p className="empty-note">No transactions yet.</p> : (
                          <ul className="points-activity-list">
                            {personTxns.map(t => (
                              <li key={t.id}>
                                <span className={t.delta > 0 ? 'points-delta-pos' : 'points-delta-neg'}>{t.delta > 0 ? '+' : ''}{t.delta}</span>
                                {' '}{t.type === 'award' ? `award (${t.awardedBy || 'owner'})` : `redeemed: ${t.rewardName || 'reward'}`}
                                {' · '}{fmtDateLong(t.createdAt)}
                                {' '}<button className="btn-ghost btn-danger" onClick={() => handleDeleteTxn(t)}>✕ remove</button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── App ────────────────────────────────────────────────────────────────────
const TABS = ['Homepage', 'My Numbers', 'News', 'HSA', 'Overview', 'Focus Stores', 'Focus Stylist', 'Shear Check', 'Worksheets', 'Comb Coaching', 'DL', 'Team TSTH', 'Scheduling', 'Retail', 'Color Sales', 'Signature Service', 'Gift Cards', 'Coupons', 'Budgets', 'Reviews', 'Employees', '60 Day Stylists', 'Weekly', "Tillie's Nest", 'Goals', 'Leases', 'Utilities', 'Loss Prevention', 'Setup'];

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => getSession());
  // db.js loads/saves go through the server with this login's token (the
  // weekly_report table is locked to the server). Set during render so it's
  // in place before any effect below loads data.
  setDbToken(currentUser?.token || null);
  // iPhone app only (src/push.js): ask for notification permission and
  // register this phone for the logged-in person. No-op in a browser.
  const pushLoginToken = currentUser?.token || null;
  useEffect(() => { if (pushLoginToken) startPush(pushLoginToken); }, [pushLoginToken]);
  // Presenter mode (owner-only, this browser only) — see presenter.js.
  // initPresenterMode also arms the module-level write block in db.js/auth.js.
  const [presenting, setPresenting] = useState(() => initPresenterMode(getSession()));
  // "View as DL" (owner-only, this browser only, read-only) — see presenter.js.
  const [viewAs, setViewAs] = useState(() => initViewAsDl(getSession()));
  const [report, setReport] = useState(null);
  const [employeeRoster, setEmployeeRoster] = useState(null);
  const [goals, setGoals] = useState({});
  const [managers, setManagers] = useState({});
  const [milestoneGoals, setMilestoneGoals] = useState({});
  const [focusStylists, setFocusStylists] = useState({});
  const [salonChecks, setSalonChecks] = useState({});
  const [salonQuestions, setSalonQuestions] = useState({}); // leadership's added/deleted Shear Check questions
  const [worksheets, setWorksheets] = useState({}); // Worksheets tab: { [code]: { [id]: worksheet } } (src/worksheets.js)
  // A visit started from a store's Overview snapshot: { tab, template, code }.
  // Only read when its tab mounts; cleared once you leave that tab.
  const [visitStart, setVisitStart] = useState(null);
  const [leases, setLeases] = useState({}); // owner-only: { [storeCode]: LeaseRecord }, see LeasesTab
  const [focusStores, setFocusStores] = useState({}); // owner-only: leadership's 90-day plan, see src/focusStores.js
  const [reviews, setReviews] = useState(null);
  const [reviewNotes, setReviewNotes] = useState({});
  const [goldCombs, setGoldCombs] = useState({});
  // People leadership took off the 60 Day list: { [normalized name]: { name, by, at } }.
  const [sixtyRemoved, setSixtyRemoved] = useState({});
  const [contactForms, setContactForms] = useState([]); // Contact Us forms from supercuts.com, loaded when Reviews opens
  const [combRequests, setCombRequests] = useState([]); // reviews that asked a DL for a comb form
  const [tutorialAgain, setTutorialAgain] = useState(false); // "Show this page's tutorial" tapped
  const [feedbackOpen, setFeedbackOpen] = useState(false); // the header's "errors with the data?" box
  const [news, setNews] = useState([]);
  const [newsGroups, setNewsGroups] = useState([]); // [{name, color}], manager-curated order
  const [newsReads, setNewsReads] = useState([]); // [{id, newsId, userName, role, readAt}] — sign-off confirmations for posts with requireSignoff
  const [events, setEvents] = useState([]);
  const [hsaSignups, setHsaSignups] = useState([]); // [{id, classId, name, store, signedUpAt}]
  const [uploadingHsaSchedule, setUploadingHsaSchedule] = useState(false);
  const [history, setHistory] = useState({});
  // Sales-Accrual and Attendance historical imports are two independent
  // upload slots that can be fired off close together — both handlers would
  // otherwise read the same `history` snapshot, merge their own file in, and
  // whichever's setHistory/save landed last would silently overwrite the
  // other's data (both in memory and in what gets persisted). historyRef
  // always holds the latest value so a handler starting mid-import reads
  // fresh data instead of a stale closure, and importChainRef serializes the
  // two handlers so they never merge+save concurrently off the same base.
  const historyRef = useRef(history);
  // Background loading (see the startup effect): 'idle' | 'loading' (recent
  // months not in yet) | 'recent' (older months still loading) | 'done' | 'error'.
  const [historyStatus, setHistoryStatus] = useState('idle');
  const [reviewsLoaded, setReviewsLoaded] = useState(true);
  // Resolve to { ok } once history / reviews have fully loaded; imports that
  // merge into them wait on these first.
  const historyReadyRef = useRef(Promise.resolve({ ok: true }));
  const reviewsReadyRef = useRef(Promise.resolve({ ok: true }));
  useEffect(() => { historyRef.current = history; }, [history]);
  const reviewsRef = useRef(reviews);
  useEffect(() => { reviewsRef.current = reviews; }, [reviews]);
  // Gift card sales (owner-only) live in their own gift_card_history_YYYY-MM
  // rows, never in daily_history — Sales-Accrual doesn't carry gift card
  // sales, and mergeSalesIntoHistory would overwrite them with 0 on every
  // re-import if they shared a record. Same `code|date` keying as history.
  const [giftCardHistory, setGiftCardHistory] = useState({});
  // Tips (Tips report, owner only for now): tips_history_YYYY-MM rows, same
  // { "code|date": record } shape as gift cards. Feeds the Homepage pay tracker.
  // Shift times for the Scheduling tab (src/scheduling.js): shift_history_YYYY-MM
  // rows, loaded a month at a time. Login loads this month and last; the tab
  // asks for more when a longer range is picked.
  const [shiftHistory, setShiftHistory] = useState({});
  // Appointments report (lost guests + check-ins, src/appointments.js):
  // appt_history_YYYY-MM rows, loaded alongside the same months as shifts.
  const [apptHistory, setApptHistory] = useState({});
  const [shiftMonths, setShiftMonths] = useState(() => new Set());
  const [shiftLoading, setShiftLoading] = useState(false);
  const shiftMonthsRef = useRef(new Set());
  const loadShiftMonths = useCallback(async (months, token) => {
    const todo = months.filter(m => !shiftMonthsRef.current.has(m));
    if (!todo.length || !token) return;
    todo.forEach(m => shiftMonthsRef.current.add(m));
    setShiftLoading(true);
    const [results, appts] = await Promise.all([
      Promise.all(todo.map(m => loadScoped(`shift_history_${m}`, token))),
      Promise.all(todo.map(m => loadScoped(`appt_history_${m}`, token))),
    ]);
    setShiftLoading(false);
    setApptHistory(prev => {
      const next = { ...prev };
      appts.forEach(r => { if (r.data) Object.assign(next, r.data); });
      return next;
    });
    const failed = results.filter(r => r.error);
    if (failed.length) {
      todo.forEach((m, i) => { if (results[i].error) shiftMonthsRef.current.delete(m); });
      showToast(`Couldn't load shift times (${failed[0].error}). Try refreshing the page.`, 'error');
    }
    setShiftHistory(prev => {
      const next = { ...prev };
      results.forEach(r => { if (r.data) Object.assign(next, r.data); });
      return next;
    });
    setShiftMonths(new Set(shiftMonthsRef.current));
  }, []);
  const [tipsHistory, setTipsHistory] = useState({});
  const tipsHistoryRef = useRef(tipsHistory);
  useEffect(() => { tipsHistoryRef.current = tipsHistory; }, [tipsHistory]);
  const giftCardHistoryRef = useRef(giftCardHistory);
  useEffect(() => { giftCardHistoryRef.current = giftCardHistory; }, [giftCardHistory]);
  // Loss Prevention (owner-only, src/lossPrevention.js): { sales, att, reg },
  // each a days map. Stored via api/loss-prevention.js, never weekly_report.
  // lpTokenRef is the owner's token (null for anyone else) so the import
  // handlers below, which are memoized once, know whether to capture it.
  const [lpData, setLpData] = useState({ sales: {}, att: {}, reg: {}, appt: {}, apptstaff: {}, orders: {} });
  const [couponTilly, setCouponTilly] = useState(null); // owner-only: last 30 days of ad coupon numbers for Tilly (src/coupons.js)
  const [screensTilly, setScreensTilly] = useState(null); // owner-only: TV screens config + check-ins for Tilly (src/signage.js)
  const [lpStatus, setLpStatus] = useState({ loaded: false, error: null });
  const [utilData, setUtilData] = useState({ bills: {}, settings: {} }); // owner-only utility bills (src/utilityBills.js), same table as lpData
  const lpRef = useRef(lpData);
  useEffect(() => { lpRef.current = lpData; }, [lpData]);
  const lpTokenRef = useRef(null);
  // Same reasoning as historyRef above — the Goals tab shows four import
  // buttons (Sales/Color/Bottle/Signature Service) side by side, and firing
  // more than one in quick succession used to let them all read the same
  // stale `goals` snapshot and race to save, silently dropping whichever
  // import's save resolved first.
  const goalsRef = useRef(goals);
  useEffect(() => { goalsRef.current = goals; }, [goals]);
  const managersRef = useRef(managers);
  useEffect(() => { managersRef.current = managers; }, [managers]);
  const milestoneGoalsRef = useRef(milestoneGoals);
  useEffect(() => { milestoneGoalsRef.current = milestoneGoals; }, [milestoneGoals]);
  // Read by handleDeleteLeaseFile to compute a store's remaining files
  // without a stale closure over `leases`.
  const leasesRef = useRef(leases);
  useEffect(() => { leasesRef.current = leases; }, [leases]);
  const importChainRef = useRef(Promise.resolve());
  const [weeklyHistory, setWeeklyHistory] = useState({});
  const [dateRange, setDateRangeState] = useState({ start: null, end: null });
  const setDateRange = (start, end) => setDateRangeState({ start, end });
  // Before any tab renders: month-to-date ends on the last day with data
  // (see getCurrentMonthRange), so last-year comparisons stop on that date too.
  useMemo(() => setLatestDataDate(history, weeklyHistory), [history, weeklyHistory]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Homepage');
  const [setupSection, setSetupSection] = useState('guide');
  const [openNews, setOpenNews] = useState(null); // {id} — set on a Homepage News card tap, consumed by NewsTab to scroll/highlight
  const [toast, setToast] = useState(null);
  const [celebrate, setCelebrate] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingRoster, setUploadingRoster] = useState(false);
  const [uploadingReviews, setUploadingReviews] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState('tsth');
  const [queries, setQueries] = useState({ Overview: '', Employees: '', Retail: '', 'Color Sales': '', 'Signature Service': '', 'Gift Cards': '', Budgets: '', Goals: '', DL: '', Reviews: '' });
  const [pointsSummary, setPointsSummary] = useState(null);

  useEffect(() => {
    if (!currentUser) return;
    // Sensitive, store-scoped datasets go through the server-enforced
    // scoped-data endpoint (loadScoped/loadScopedByPrefix from ./auth) so a
    // District Leader/Manager session only ever receives their own stores'
    // data — an Owner session gets everything back unfiltered on the same
    // call. Everything else (homepage content, the company-wide employee
    // start-date list, review notes/gold combs) is lower-stakes and stays
    // on the direct loadData/loadDataByPrefix path, unchanged.
    const token = currentUser.token;
    let cancelled = false;
    // Fast startup (2026-11-23): the dashboard shows as soon as the small
    // items below arrive. Daily history (~34 MB for the owner) and reviews
    // (~5 MB) load after, in the background (src/historyLoader.js) — recent
    // months first, months already on this device skipped. Imports that
    // merge into history/reviews wait on historyReadyRef/reviewsReadyRef so
    // they can never save a month over rows that haven't loaded yet.
    let resolveHistory;
    let resolveReviews;
    historyReadyRef.current = new Promise(r => { resolveHistory = r; });
    reviewsReadyRef.current = new Promise(r => { resolveReviews = r; });
    setHistoryStatus('loading');
    setReviewsLoaded(false);

    Promise.all([
      loadScoped('stylist_report', token), loadData('employee_start_dates'), loadScoped('store_goals', token), loadScoped('store_managers', token), loadScoped('milestone_goals', token), loadData('review_notes'), loadData('review_gold_combs'),
      loadData('homepage_news'), loadData('homepage_events'), loadData('homepage_news_groups'), loadData('homepage_news_reads'), loadData('hsa_signups'), loadScoped('store_leases', token),
      loadScopedByPrefix('weekly_history_', token), loadScoped('weekly_history', token), // weekly is small; legacy single row, if anything was saved before chunking
      loadScoped('focus_stylists', token),
      loadScoped('salon_checks', token),
      loadScoped('salon_check_questions', token),
      loadScoped('focus_stores', token),
      loadScoped('worksheets', token),
      loadData('sixty_day_removed'),
    ]).then(([reportRes, rosterRes, goalsRes, managersRes, milestoneGoalsRes, reviewNotesRes, goldCombsRes, newsRes, eventsRes, newsGroupsRes, newsReadsRes, hsaSignupsRes, leasesRes, weeklyChunksRes, legacyWeeklyRes, focusStylistsRes, salonChecksRes, salonQuestionsRes, focusStoresRes, worksheetsRes, sixtyRemovedRes]) => {
      if (cancelled) return;
      if (sixtyRemovedRes?.data && typeof sixtyRemovedRes.data === 'object') setSixtyRemoved(sixtyRemovedRes.data);
      if (worksheetsRes?.data) setWorksheets(worksheetsRes.data);
      if (focusStoresRes.data) setFocusStores(focusStoresRes.data);
      if (focusStylistsRes.data) setFocusStylists(focusStylistsRes.data);
      if (salonChecksRes.data) setSalonChecks(salonChecksRes.data);
      if (salonQuestionsRes.data) setSalonQuestions(salonQuestionsRes.data);
      if (reportRes.data) setReport(ensureReportDerivedFields(reportRes.data)); else if (currentUser.role === 'owner' && !viewAs) { setTab('Setup'); setSetupSection('upload'); }
      if (rosterRes.data) setEmployeeRoster(rosterRes.data);
      if (goalsRes.data) setGoals(goalsRes.data);
      if (managersRes.data) setManagers(managersRes.data);
      if (milestoneGoalsRes.data) setMilestoneGoals(milestoneGoalsRes.data);
      if (reviewNotesRes.data) setReviewNotes(reviewNotesRes.data);
      if (goldCombsRes.data) setGoldCombs(goldCombsRes.data);
      const loadedNews = newsRes.data || [];
      // PDFs are no longer downloaded at startup; each one loads when it's
      // opened (NewsPdfLink / loadNewsPdf).
      if (newsRes.data) { setNews(withNewsPdfIds(loadedNews)); rememberNewsPdfs(loadedNews); }
      if (newsReadsRes.data) setNewsReads(newsReadsRes.data);
      if (eventsRes.data) setEvents(eventsRes.data);
      if (hsaSignupsRes.data) setHsaSignups(hsaSignupsRes.data);
      if (leasesRes.data) setLeases(leasesRes.data);

      // Groups are managed separately from the posts that reference them
      // (name/order/color), but a group name can be typed straight into a
      // post before it's ever been through the manager — self-heal here so
      // nothing typed on a post silently fails to show up as a manageable
      // group later.
      const loadedGroups = newsGroupsRes.data || [];
      const knownGroupNames = new Set(loadedGroups.map(g => g.name));
      const missingGroupNames = [...new Set(loadedNews.map(n => n.group).filter(Boolean))].filter(n => !knownGroupNames.has(n));
      const reconciledGroups = missingGroupNames.length
        ? [...loadedGroups, ...missingGroupNames.map((name, i) => ({ name, color: NEWS_GROUP_PALETTE[(loadedGroups.length + i) % NEWS_GROUP_PALETTE.length] }))]
        : loadedGroups;
      setNewsGroups(reconciledGroups);
      if (missingGroupNames.length) saveData('homepage_news_groups', reconciledGroups);

      const mergedWeekly = {};
      if (legacyWeeklyRes.data) Object.assign(mergedWeekly, legacyWeeklyRes.data);
      (weeklyChunksRes.data || []).forEach(chunk => Object.assign(mergedWeekly, chunk.payload));
      setWeeklyHistory(mergedWeekly);

      setLoading(false);
      if (isConfigured() && (rosterRes.source === 'local' || newsRes.source === 'local' || eventsRes.source === 'local')) {
        const err = rosterRes.error || newsRes.error || eventsRes.error;
        showToast(`Couldn't reach Supabase (${err || 'unknown error'}) — showing this device's local data only`, 'error');
      } else {
        const scopedError = reportRes.error || goalsRes.error || managersRes.error || milestoneGoalsRes.error || leasesRes.error || weeklyChunksRes.error;
        if (scopedError) showToast(`Couldn't load some data (${scopedError}) — try refreshing the page.`, 'error');
      }
    }).catch(() => { if (!cancelled) setLoading(false); });

    // Reviews, in the background. reviewsRef is set right here (not only via
    // its useEffect) so a queued reviews import that was waiting on
    // reviewsReadyRef sees the loaded list, not null.
    loadScoped('reviews', token).then(res => {
      if (cancelled) return;
      if (res.data) { reviewsRef.current = res.data; setReviews(res.data); }
      setReviewsLoaded(true);
      if (res.error) showToast(`Couldn't load reviews (${res.error}) — try refreshing the page.`, 'error');
      resolveReviews(res.error ? { ok: false, error: res.error } : { ok: true });
    });

    // Daily history, in the background. Rows collect in `chunks`; the merged
    // history is published once from this device's copy, once when the
    // recent months are in, and once at the end (not per batch, so the
    // heavy tabs don't recompute 20+ times while it loads).
    const chunks = new Map();
    // Postgres gives NO ordering guarantee, and a month can (rarely) exist
    // both as one whole-month row and as per-store split rows. The split
    // format is only written when a month outgrows one row, so it is always
    // the newer one: apply whole-month rows first, split rows second.
    const daySplitPriority = key => (key.includes('__') ? 1 : 0);
    const publish = () => {
      if (cancelled) return;
      const merged = {};
      [...chunks.keys()].sort((a, b) => daySplitPriority(a) - daySplitPriority(b)).forEach(k => Object.assign(merged, chunks.get(k) || {}));
      historyRef.current = merged;
      setHistory(merged);
    };
    loadHistoryFast({
      prefix: 'daily_history_', token,
      onRows: (rows, phase) => { rows.forEach(r => chunks.set(r.key, r.payload || {})); if (phase === 'cache') publish(); },
      onRecentDone: () => { publish(); if (!cancelled) setHistoryStatus(s => (s === 'loading' ? 'recent' : s)); },
    }).then(async res => {
      // Older server without `list`: load everything the old way.
      if (!res.fallback) return res;
      const old = await loadScopedByPrefix('daily_history_', token);
      if (old.error) return { ok: false, error: old.error };
      (old.data || []).forEach(c => chunks.set(c.key, c.payload || {}));
      return { ok: true, keys: (old.data || []).map(c => c.key) };
    }).then(res => {
      if (cancelled) return;
      publish();
      setHistoryStatus(res.ok ? 'done' : 'error');
      resolveHistory(res.ok ? { ok: true } : { ok: false, error: res.error });
      if (!res.ok) { showToast(`Couldn't load all sales history (${res.error}) — try refreshing the page.`, 'error'); return; }
      // A whole-month row left next to that month's split rows (a prior
      // cleanup delete failed): the merge above already resolved it, so
      // clear the superseded row.
      const keys = res.keys || [];
      const monthsWithSplit = new Set(keys.filter(k => k.includes('__')).map(k => k.replace('daily_history_', '').split('__')[0]));
      const staleSingleKeys = keys.filter(k => !k.includes('__') && monthsWithSplit.has(k.replace('daily_history_', '')));
      if (staleSingleKeys.length && currentUser.role === 'owner') {
        console.warn(`[history load] clearing ${staleSingleKeys.length} stale single-chunk row(s): ${staleSingleKeys.join(', ')}`);
        Promise.all(staleSingleKeys.map(k => clearData(k)));
      }
      console.log(`[history load] ${chunks.size} chunk(s), ${Object.keys(historyRef.current || {}).length} store-day record(s).`);
    }).catch(err => {
      if (cancelled) return;
      setHistoryStatus('error');
      resolveHistory({ ok: false, error: err.message });
    });

    return () => {
      cancelled = true;
      resolveHistory({ ok: false, error: 'Logged out' });
      resolveReviews({ ok: false, error: 'Logged out' });
    };
  }, [currentUser]);

  useEffect(() => {
    shiftMonthsRef.current = new Set();
    setShiftMonths(new Set());
    setShiftHistory({});
    setApptHistory({});
    if (!currentUser || !['owner', 'district_leader', 'manager'].includes(currentUser.role)) return;
    const today = localTodayISO();
    // Next month too: a schedule uploaded ahead can run into it.
    loadShiftMonths([shiftMonthKey(today.slice(0, 7), -1), today.slice(0, 7), shiftMonthKey(today.slice(0, 7), 1)], currentUser.token);
  }, [currentUser, loadShiftMonths]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'owner') { setTipsHistory({}); return; }
    loadScopedByPrefix('tips_history_', currentUser.token).then(res => {
      const merged = {};
      (res.data || []).forEach(chunk => Object.assign(merged, chunk.payload));
      setTipsHistory(merged);
      if (res.error) showToast(`Couldn't load tips (${res.error}). Try refreshing the page.`, 'error');
    });
  }, [currentUser]);

  // Owner gets every store; a DL gets only their own stores (filtered
  // server-side). Other roles get nothing from the server, so don't ask.
  useEffect(() => {
    if (!currentUser || (currentUser.role !== 'owner' && currentUser.role !== 'district_leader')) { setGiftCardHistory({}); return; }
    loadScopedByPrefix('gift_card_history_', currentUser.token).then(res => {
      const merged = {};
      (res.data || []).forEach(chunk => Object.assign(merged, chunk.payload));
      setGiftCardHistory(merged);
      if (res.error) showToast(`Couldn't load gift card sales (${res.error}) — try refreshing the page.`, 'error');
    });
  }, [currentUser]);

  useEffect(() => {
    lpTokenRef.current = currentUser?.role === 'owner' ? currentUser.token : null;
    if (!lpTokenRef.current) { setLpData({ sales: {}, att: {}, reg: {} }); setUtilData({ bills: {}, settings: {} }); setLpStatus({ loaded: false, error: null }); return; }
    lpLoad(currentUser.token).then(res => {
      if (!res.ok) { setLpStatus({ loaded: true, error: res.error }); return; }
      const next = { sales: {}, att: {}, reg: {}, appt: {}, apptstaff: {}, orders: {} };
      const util = { bills: {}, settings: {} };
      (res.rows || []).forEach(({ key, payload }) => {
        const kind = key.split('_')[1];
        if (key === UTIL_SETTINGS_KEY) { util.settings = payload || {}; return; }
        if (kind === 'util') { Object.assign(util.bills, payload?.bills || {}); return; }
        // lp_orders_ rows hold { orders: { [orderNo]: order } } (src/productOrders.js).
        // Lines are re-sorted with today's rules, so a classifier change also
        // applies to orders saved before it.
        if (kind === 'orders') Object.entries(payload?.orders || {}).forEach(([id, o]) => {
          next.orders[id] = { ...o, lines: (o.lines || []).map(l => ({ ...l, kind: classifyOrderItem(l) })) };
        });
        else if (next[kind]) Object.assign(next[kind], payload?.days || {});
      });
      lpRef.current = next;
      setLpData(next);
      setUtilData(util);
      setLpStatus({ loaded: true, error: null });
    });
  }, [currentUser]);

  // Ad coupon numbers (owner only, src/coupons.js) for Tilly: the last 30
  // days, fetched once per login. The Coupons tab fetches its own ranges.
  useEffect(() => {
    if (currentUser?.role !== 'owner') { setCouponTilly(null); return; }
    const last30 = couponPresets()[2];
    couponStats(currentUser.token, last30.start, last30.end).then(res => setCouponTilly(res.ok ? res : null));
  }, [currentUser]);

  // TV screens (owner only, src/signage.js) for Tilly: playlists, rules and
  // which TVs are online, fetched once per login. Edits in Setup → TV Screens
  // aren't reflected until the next login.
  useEffect(() => {
    if (currentUser?.role !== 'owner') { setScreensTilly(null); return; }
    loadScreens(currentUser.token).then(res => setScreensTilly(res.ok ? res : null));
  }, [currentUser]);

  const wantContactForms = tab === 'Reviews' || SHOW_TILLY;
  useEffect(() => {
    setContactForms([]);
    if (!currentUser || !wantContactForms) return undefined;
    let live = true;
    loadContactUs(currentUser.token).then(r => {
      if (!live) return;
      if (r.ok) setContactForms(r.forms); else showToast(`Couldn't load Contact Us messages (${r.error})`, 'error');
    });
    return () => { live = false; };
  }, [currentUser, wantContactForms]);

  // Tillie's Nest points summary for the AI assistant's context — own
  // balance always; a company-wide rollup only for the owner, matching how
  // the rest of Tilly's data is already naturally scoped by role.
  useEffect(() => {
    if (!currentUser) return;
    if (!nestVisible(currentUser.role)) { setPointsSummary(null); return; }
    const token = currentUser.token;
    pointsBalance(token).then(balRes => {
      if (!balRes.ok) return;
      const summary = { selfName: currentUser.name, selfBalance: balRes.balance };
      if (currentUser.role !== 'owner') { setPointsSummary(summary); return; }
      Promise.all([pointsAllBalances(token), pointsTransactions(token), pointsListRewards(token)]).then(([balancesRes, txnsRes, rewardsRes]) => {
        if (rewardsRes.ok) summary.rewards = (rewardsRes.rewards.length || NEST_OPEN ? rewardsRes.rewards : STARTER_REWARDS).filter(r => r.active).map(r => `${r.name} $${r.cost}`);
        if (balancesRes.ok) {
          summary.companyWide = {
            totalOutstanding: balancesRes.balances.reduce((s, b) => s + b.balance, 0),
            topBalances: balancesRes.balances.slice(0, 3),
            pendingRedemptions: txnsRes.ok ? txnsRes.transactions.filter(t => t.type === 'redeem' && !t.fulfilled).length : 0,
          };
        }
        setPointsSummary(summary);
      });
    });
  }, [currentUser]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // `persisted` is false when setSession() couldn't write to localStorage
  // (e.g. quota exceeded) — the current page still works fine either way
  // (loadScoped/loadScopedByPrefix use currentUser.token directly, not a
  // localStorage re-read), but the session won't survive a refresh, so say
  // so instead of leaving that a silent surprise.
  const handleLoggedIn = (session, persisted) => {
    setPresenting(initPresenterMode(session));
    setCurrentUser(session);
    if (!persisted) showToast("Signed in, but this browser's storage is full so it couldn't remember your login — you'll need to sign in again next time you visit. Nothing else is affected.", 'error');
  };

  // useCallback so useIdleLogout's effect below doesn't tear down and
  // rebuild its event listeners/interval on every unrelated re-render —
  // only reacts when currentUser itself actually changes.
  const handleLogout = useCallback(() => {
    setCurrentUser(current => {
      if (current) { stopPush(current.token); logOut(current.token); }
      return null;
    });
    clearSession();
    // Remove the sales history saved on this device, so the next person on a
    // shared computer never has it (src/historyLoader.js).
    clearHistoryCache();
    // Disarm presenter mode for whoever logs in next on this device (the
    // owner's own stored preference is kept and re-armed on their next login).
    setPresenting(initPresenterMode(null));
    setLoading(true);
    // Clear out the previous session's scoped data so a different person
    // logging in on this same device never sees a stale flash of it before
    // the next load effect finishes.
    setReport(null); setGoals({}); setManagers({}); setMilestoneGoals({});
    setReviews(null); setHistory({}); setWeeklyHistory({});
    setTab('Homepage'); setSetupSection('guide');
  }, []);

  const idleWarning = useIdleLogout(!!currentUser, handleLogout);

  const setQuery = (tabName, val) => setQueries(prev => ({ ...prev, [tabName]: val }));

  const handleFile = useCallback(async file => {
    setUploading(true);
    try {
      const parsed = await parseStylistReport(file);
      setReport(parsed);
      const result = await saveData('stylist_report', parsed);

      // Also feed this week into the permanent weekly history. Keyed by the
      // report's own start/end dates, so re-uploading the same week just
      // overwrites that one entry — it can never double-count. Saved as one
      // small chunk per month rather than the whole growing history at once,
      // so this never risks a Supabase statement timeout as it accumulates.
      const weekRecord = buildWeeklyRecord(parsed);
      let weeklyResult = { ok: true };
      if (weekRecord) {
        const nextWeekly = mergeWeeklyIntoHistory(weeklyHistory, weekRecord);
        setWeeklyHistory(nextWeekly);
        const month = weekRecord.startDate.slice(0, 7);
        const chunk = {};
        Object.entries(nextWeekly).forEach(([key, rec]) => { if (rec.startDate.slice(0, 7) === month) chunk[key] = rec; });
        weeklyResult = await saveData(`weekly_history_${month}`, chunk);
      }

      if (isConfigured() && (!result.ok || !weeklyResult.ok)) {
        showToast(`Loaded ${file.name}, but couldn't sync to Supabase (${result.error || weeklyResult.error}) — only visible on this device`, 'error');
      } else {
        showToast(`Loaded ${file.name} — ${parsed.storeCount} stores, ${parsed.employeeCount} employees`);
      }
      setTab('Overview');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  }, [weeklyHistory]);

  const handleRosterFile = useCallback(async file => {
    setUploadingRoster(true);
    try {
      const parsed = await parseEmployeeStartDates(file);
      setEmployeeRoster(parsed);
      const result = await saveData('employee_start_dates', parsed);
      if (isConfigured() && !result.ok) {
        showToast(`Loaded ${file.name}, but couldn't sync to Supabase (${result.error}) — only visible on this device`, 'error');
      } else {
        showToast(`Loaded ${file.name} — ${parsed.employees.length} employees on file`);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingRoster(false);
    }
  }, []);

  const handleClearAll = async () => {
    if (!window.confirm('Clear the uploaded stylist report and start over? This cannot be undone.')) return;
    await clearData('stylist_report');
    setReport(null);
    setTab('Setup');
    setSetupSection('upload');
    showToast('Stylist report cleared');
  };

  const handleClearRoster = async () => {
    if (!window.confirm('Clear the employee start-date list? This cannot be undone.')) return;
    await clearData('employee_start_dates');
    setEmployeeRoster(null);
    showToast('Start-date list cleared');
  };

  const handleReviewsFile = useCallback(async file => {
    setUploadingReviews(true);
    try {
      const parsed = await parseReviews(file);
      // Let the background reviews load finish first, so it can't land after
      // this and put the old list back on screen.
      await reviewsReadyRef.current;
      reviewsRef.current = parsed;
      setReviews(parsed);
      const result = await saveData('reviews', parsed);
      if (isConfigured() && !result.ok) {
        showToast(`Loaded ${file.name}, but couldn't sync to Supabase (${result.error}) — only visible on this device`, 'error');
      } else {
        showToast(`Loaded ${file.name} — ${parsed.reviews.length} reviews on file`);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingReviews(false);
    }
  }, []);

  const handleClearReviews = async () => {
    if (!window.confirm('Clear the uploaded reviews? This cannot be undone.')) return;
    await clearData('reviews');
    setReviews(null);
    showToast('Reviews cleared');
  };

  // Notes live in their own db key (not inside reviews.reviews) so they
  // survive a fresh re-upload of the reviews export, which rebuilds that
  // array from scratch every time.
  const handleAddReviewNote = useCallback((key, text) => {
    setReviewNotes(prev => {
      const next = { ...prev, [key]: [...(prev[key] || []), { text, at: new Date().toISOString() }] };
      saveData('review_notes', next).then(result => {
        if (isConfigured() && !result.ok) {
          showToast(`Note saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
        }
      });
      return next;
    });
  }, []);

  // Gold Comb: staff-facing acknowledgment that a review was a great one —
  // lives in its own db key (like review_notes) so it survives a fresh
  // reviews-file re-upload, which rebuilds reviews.reviews from scratch.
  const handleToggleGoldComb = useCallback(key => {
    const isAdding = !goldCombs[key];
    setGoldCombs(prev => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = { at: new Date().toISOString() };
      saveData('review_gold_combs', next).then(result => {
        if (isConfigured() && !result.ok) {
          showToast(`Gold Comb saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
        }
      });
      return next;
    });
    if (isAdding) {
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 1700);
    }
  }, [goldCombs]);

  // Goes through saveScoped (a server-side read-merge-write, api/scoped-
  // data.js) instead of db.js's saveData, which used to overwrite the
  // ENTIRE store_goals row with whatever this browser's local `goals` state
  // held — for a non-owner (a DL), that state only ever contained their own
  // stores to begin with (reads are already role-filtered), so a single
  // goal edit could silently wipe out every other store's goals. See
  // HANDOFF.md's 2026-08-10 entry for the real incident this fixes.
  const handleSaveGoal = useCallback((storeCode, field, value) => {
    setGoals(prev => {
      const next = { ...prev, [storeCode]: { ...prev[storeCode], [field]: value } };
      goalsRef.current = next;
      return next;
    });
    saveScoped(currentUser.token, 'store_goals', { [storeCode]: { [field]: value } }).then(result => {
      if (result.ok) {
        setGoals(result.data || {});
        goalsRef.current = result.data || {};
      } else {
        showToast(`Goal saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      }
    });
  }, [currentUser]);

  // Focus Stylist add/edit (goals object) or remove (null). Patches only
  // this one stylist's entry through saveScoped, so it never touches other
  // stylists or other DLs' stores; on failure the local change is undone.
  // target: { code, name, month, entryKey } (entryKey is the stored key —
  // `${month}:${focusKey(name)}`, or a bare focusKey for an older entry).
  const handleSaveFocus = useCallback((target, goalsIn) => {
    const { code: storeCode, name } = target;
    const month = target.month || focusMonthKey();
    const key = target.entryKey || focusEntryKey(month, name);
    let before = null;
    let entry = null;
    setFocusStylists(prev => {
      before = prev;
      const prior = prev?.[storeCode]?.[key];
      entry = goalsIn ? {
        name,
        month,
        tsthGoal: goalsIn.tsthGoal,
        cphGoal: goalsIn.cphGoal,
        addedBy: prior?.addedBy || currentUser.name,
        addedAt: prior?.addedAt || new Date().toISOString().slice(0, 10),
        ...(prior ? { updatedAt: new Date().toISOString().slice(0, 10) } : {}),
      } : null;
      const store = { ...(prev?.[storeCode] || {}) };
      if (entry) store[key] = entry; else delete store[key];
      const next = { ...prev, [storeCode]: store };
      if (!Object.keys(store).length) delete next[storeCode];
      return next;
    });
    saveScoped(currentUser.token, 'focus_stylists', { [storeCode]: { [key]: entry } }).then(result => {
      if (result.ok) {
        setFocusStylists(result.data || {});
        showToast(goalsIn ? `${name} is on the Focus Stylist list.` : `${name} was taken off the Focus Stylist list.`);
      } else {
        if (before) setFocusStylists(before);
        showToast(`Couldn't save focus stylist (${result.error})`, 'error');
      }
    });
  }, [currentUser]);

  // Leadership's +$ buttons on the Goals tab: one saveScoped patch for every
  // store's monthly Sales goal ({ code: { 'salesGoal:YYYY-MM': n } }).
  const handleApplySalesGoals = useCallback((patch, successMsg) => {
    saveScoped(currentUser.token, 'store_goals', patch).then(result => {
      if (result.ok) {
        setGoals(result.data || {});
        goalsRef.current = result.data || {};
        showToast(successMsg);
      } else {
        showToast(`Couldn't save Sales goals (${result.error})`, 'error');
      }
    });
  }, [currentUser]);

  // "Finalize & email DLs" / "Send me a test first" (Goals tab, owner only).
  // Shear Check: save a visit, email one to its store's DL, or delete one
  // (owner only). Saves patch only that one visit (saveScoped), so nothing
  // else in salon_checks is touched.
  const handleSaveSalonCheck = useCallback(async visit => {
    const r = await saveScoped(currentUser.token, 'salon_checks', { [visit.code]: { [visit.id]: visit } });
    if (r.ok) {
      setSalonChecks(r.data || {});
      showToast(`Salon check saved for ${STORE_CODE_TO_NAME[visit.code] || visit.code}.`);
    } else {
      showToast(`Salon check not saved: ${r.error}`, 'error');
      // Leadership may have changed the questions since this page loaded:
      // refresh them so any new one appears on the form.
      const fresh = await loadScoped('salon_check_questions', currentUser.token);
      if (fresh.data) setSalonQuestions(fresh.data);
    }
    return r;
  }, [currentUser]);
  const handleChangeSalonQuestion = useCallback(async change => {
    const r = await changeSalonCheckQuestion(currentUser.token, change);
    if (r.ok) {
      setSalonQuestions(r.data || {});
      showToast(change.op === 'add' ? 'Question added. Future visits will include it.' : 'Question deleted. Saved reports keep it.');
    } else {
      showToast(`Question not changed: ${r.error}`, 'error');
    }
    return r;
  }, [currentUser]);
  const handleEmailSalonCheck = useCallback(async (code, id, to = 'dl', opts = {}) => {
    const r = await emailSalonCheck(currentUser.token, code, id, to);
    if (r.ok) {
      setSalonChecks(prev => {
        const v = prev?.[code]?.[id];
        if (!v) return prev;
        const next = { ...v, emails: { ...(v.emails || {}), [to]: { at: r.emailedAt, to: r.sentTo } }, ...(to === 'dl' ? { emailedAt: r.emailedAt, emailedTo: r.sentTo } : {}) };
        return { ...prev, [code]: { ...prev[code], [id]: next } };
      });
      if (!opts.quiet) showToast(`Emailed to ${to === 'exec' ? 'the executive team' : r.sentTo}.`);
    } else if (!opts.quiet) {
      showToast(`Email not sent: ${r.error}`, 'error');
    }
    return r;
  }, [currentUser]);
  const handleDeleteSalonCheck = useCallback(async (code, id) => {
    const r = await saveScoped(currentUser.token, 'salon_checks', { [code]: { [id]: null } });
    if (r.ok) { setSalonChecks(r.data || {}); showToast('Salon check deleted.'); } else showToast(`Could not delete: ${r.error}`, 'error');
  }, [currentUser]);

  // Worksheets tab: save one worksheet (scoped patch of just that one), email
  // it, or delete it (owner only). Server checks: api/_worksheets.js.
  const handleSaveWorksheet = useCallback(async ws => {
    const r = await saveScoped(currentUser.token, 'worksheets', { [ws.code]: { [ws.id]: ws } });
    if (r.ok) {
      setWorksheets(r.data || {});
      showToast(`Worksheet saved for ${STORE_CODE_TO_NAME[ws.code] || ws.code}.`);
    } else {
      showToast(`Worksheet not saved: ${r.error}`, 'error');
    }
    return r;
  }, [currentUser]);
  const handleEmailWorksheet = useCallback(async (code, id, to = 'dl', opts = {}) => {
    const r = await emailWorksheet(currentUser.token, code, id, to);
    if (r.ok) {
      setWorksheets(prev => {
        const w = prev?.[code]?.[id];
        if (!w) return prev;
        return { ...prev, [code]: { ...prev[code], [id]: { ...w, emails: { ...(w.emails || {}), [to]: { at: r.emailedAt, to: r.sentTo } } } } };
      });
      if (!opts.quiet) showToast(`Emailed to ${to === 'exec' ? 'Leadership' : r.sentTo}.`);
    } else if (!opts.quiet) {
      showToast(`Email not sent: ${r.error}`, 'error');
    }
    return r;
  }, [currentUser]);
  useEffect(() => { if (visitStart && tab !== visitStart.tab) setVisitStart(null); }, [tab, visitStart]);
  // Reviews waiting on a comb form (leadership and DLs), refreshed each time the
  // Comb Coaching tab opens.
  const combRole = ['owner', 'district_leader'].includes(currentUser?.role);
  const onCombTab = tab === 'Comb Coaching';
  useEffect(() => {
    if (!combRole || !currentUser?.token) { setCombRequests([]); return undefined; }
    let gone = false;
    loadCombRequests(currentUser.token).then(r => { if (!gone && r.ok) setCombRequests(r.requests || []); });
    return () => { gone = true; };
  }, [combRole, currentUser?.token, onCombTab]);
  // Overview store snapshot → "Shear Check" / a worksheet for that store. If an
  // unfinished one for a different store is in this browser, ask first.
  const startVisit = useCallback((kind, code) => {
    const name = STORE_CODE_TO_NAME[code] || code;
    if (kind === 'shear-check') {
      const draft = scLoadDraft();
      const progress = draft && draft.code && draft.code !== code && (Object.values(draft.answers || {}).some(Boolean) || salonCheckPhotoPaths(draft).length > 0 || !!draft.followUp);
      if (progress && !window.confirm(`You have an unfinished Shear Check for ${STORE_CODE_TO_NAME[draft.code] || draft.code}.\n\nOK = clear it and start one for ${name}.\nCancel = go back to the unfinished one.`)) {
        setVisitStart(null);
      } else {
        if (progress) { salonCheckPhotoPaths(draft).forEach(p => salonCheckPhotoDelete(currentUser.token, draft.code, p)); scClearDraft(); }
        setVisitStart({ tab: 'Shear Check', template: kind, code });
      }
      setTab('Shear Check');
    } else {
      const info = worksheetDraftInfo(kind);
      const keepOld = info?.hasProgress && info.code !== code && !window.confirm(`You have an unfinished ${getWorksheet(kind)?.title} for ${STORE_CODE_TO_NAME[info.code] || info.code}.\n\nOK = clear it and start one for ${name}.\nCancel = go back to the unfinished one.`);
      if (!keepOld && info && info.code !== code) info.photos.forEach(p => salonCheckPhotoDelete(currentUser.token, info.code, p));
      setVisitStart({ tab: 'Worksheets', template: kind, code: keepOld ? null : code });
      setTab('Worksheets');
    }
    window.scrollTo(0, 0);
  }, [currentUser]);
  // 60 Day Stylists tab → a Blue / Red Comb Form for one stylist (opens the
  // Comb Coaching tab on that form). Asks before replacing an unfinished one.
  const startComb = useCallback((templateId, row) => {
    const info = worksheetDraftInfo(templateId);
    if (info?.hasProgress && !window.confirm(`You have an unfinished ${getWorksheet(templateId)?.title} in this browser.\n\nOK = start a new one for ${row.name} (the unfinished one is cleared).\nCancel = stay here.`)) return;
    if (info) info.photos.forEach(p => salonCheckPhotoDelete(currentUser.token, info.code, p));
    setVisitStart({ tab: 'Comb Coaching', template: templateId, code: row.code || '', stylist: row.name });
    setTab('Comb Coaching');
    window.scrollTo(0, 0);
  }, [currentUser]);
  // Take someone off (or put back on) the 60 Day list. Owner only (kv-save
  // lets only the owner write this key); typed-name confirm is in SixtyDayTab.
  const saveSixtyRemoved = useCallback(async (next, okMsg) => {
    const prev = sixtyRemoved;
    setSixtyRemoved(next);
    const r = await saveData('sixty_day_removed', next);
    if (isConfigured() && !r.ok) { setSixtyRemoved(prev); showToast(`Not saved: ${r.error}`, 'error'); return; }
    showToast(okMsg);
  }, [sixtyRemoved]);
  const handleRemoveSixty = useCallback((key, name) => {
    saveSixtyRemoved({ ...sixtyRemoved, [key]: { name, by: currentUser?.name || '', at: new Date().toISOString() } }, `${name} was taken off the 60 Day list.`);
  }, [sixtyRemoved, saveSixtyRemoved, currentUser]);
  const handleRestoreSixty = useCallback((key, name) => {
    const next = { ...sixtyRemoved };
    delete next[key];
    saveSixtyRemoved(next, `${name} is back on the 60 Day list.`);
  }, [sixtyRemoved, saveSixtyRemoved]);
  const handleDeleteWorksheet = useCallback(async (code, id) => {
    const r = await saveScoped(currentUser.token, 'worksheets', { [code]: { [id]: null } });
    if (r.ok) { setWorksheets(r.data || {}); showToast('Worksheet deleted.'); } else showToast(`Could not delete: ${r.error}`, 'error');
  }, [currentUser]);

  const handleFinalizeGoals = useCallback(async (month, test) => {
    const r = await finalizeGoals(currentUser.token, month, test);
    if (!r.ok) {
      showToast(`Goal emails not sent: ${r.error}`, 'error');
      return;
    }
    const sent = r.sent?.length || 0;
    const notes = [
      r.skipped?.length ? `No email address for: ${r.skipped.join('; ')}` : '',
      !test && r.withoutGoals?.length ? `No Sales goals yet (not emailed): ${r.withoutGoals.join(', ')}` : '',
      r.leadershipMissing ? 'The leadership roll-up was not sent: update the Apps Script with the new code from Setup › Email Reports, then Deploy › Manage deployments › New version.' : '',
    ].filter(Boolean).join(' · ');
    const lead = r.leadershipSent?.length ? ` Leadership roll-up sent to ${r.leadershipSent.join(', ')}.` : '';
    showToast(test ? `Test email sent (${r.sent?.join(', ') || 'no recipient'}).${lead}${notes ? ` ${notes}` : ''}` : `Sent ${sent} DL goal email${sent === 1 ? '' : 's'}.${lead}${notes ? ` ${notes}` : ''}`, notes ? 'error' : undefined);
  }, [currentUser]);

  const handleSaveManager = useCallback((storeCode, name) => {
    setManagers(prev => {
      const next = { ...prev };
      if (name) next[storeCode] = name; else delete next[storeCode];
      managersRef.current = next;
      return next;
    });
    saveScoped(currentUser.token, 'store_managers', { [storeCode]: name || null }).then(result => {
      if (result.ok) {
        setManagers(result.data || {});
        managersRef.current = result.data || {};
      } else {
        showToast(`Manager saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      }
    });
  }, [currentUser]);

  // The form always submits the full lease record for a store, not a
  // per-field diff — the server's patch merge shallow-merges an object
  // value into whatever's already there, so sending the whole record here
  // correctly overwrites every field (including the renewalOptions/
  // criticalDates arrays) with what's now in the form. Owner-only both
  // client-side (Leases tab visibility) and server-side (api/scoped-data.js
  // rejects a non-owner patch to store_leases outright).
  const handleSaveLease = useCallback((storeCode, record) => {
    // Local optimistic update merges rather than replaces — `record` here
    // is only ever LeaseForm's fields (term/landlord/etc.), never `files`,
    // so a naive replace would flash "no documents" until the server's
    // merged response (below) corrects it a moment later.
    setLeases(prev => {
      const next = { ...prev, [storeCode]: { ...prev[storeCode], ...record } };
      leasesRef.current = next;
      return next;
    });
    saveScoped(currentUser.token, 'store_leases', { [storeCode]: record }).then(result => {
      if (result.ok) { setLeases(result.data || {}); leasesRef.current = result.data || {}; }
      else showToast(`Lease saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
    });
  }, [currentUser]);

  // Focus Stores (owner only): one scoped patch per change. `null` for a
  // store takes it off the list; a field set to `null` (an unchecked box, a
  // removed task) is dropped here and by the server.
  const handleSaveFocusStores = useCallback(patch => {
    setFocusStores(prev => {
      const next = { ...prev };
      Object.entries(patch).forEach(([code, val]) => {
        if (val === null) { delete next[code]; return; }
        const rec = { ...next[code], ...val };
        Object.keys(rec).forEach(k => { if (rec[k] == null) delete rec[k]; });
        next[code] = rec;
      });
      return next;
    });
    return saveScoped(currentUser.token, 'focus_stores', patch).then(result => {
      if (result.ok) setFocusStores(result.data || {});
      else showToast(`Focus Stores change didn't save (${result.error})`, 'error');
      return result;
    });
  }, [currentUser]);

  // Shared by per-store document add/remove (LeaseFilesPanel, one store at a
  // time) and the bulk-upload modal (many stores in one call) — `patch` is
  // `{ [storeCode]: { files: [...], termStart?, termEnd? } }`, merged
  // server-side the same shallow per-field way handleSaveLease's patch is.
  const handleBulkSaveLeaseUpdates = useCallback(patch => {
    setLeases(prev => {
      const next = { ...prev };
      Object.entries(patch).forEach(([code, val]) => { next[code] = { ...next[code], ...val }; });
      leasesRef.current = next;
      return next;
    });
    return saveScoped(currentUser.token, 'store_leases', patch).then(result => {
      if (result.ok) { setLeases(result.data || {}); leasesRef.current = result.data || {}; }
      else showToast(`Some lease changes saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      return result;
    });
  }, [currentUser]);

  // Full wipe — sends `null` for every store code currently on file, which
  // api/scoped-data.js's per-store patch handling treats as "delete this
  // store's entry entirely" (same mechanism handleSaveManager already uses
  // to clear a single store's manager). Optimistically clears local state
  // immediately rather than going through handleBulkSaveLeaseUpdates'
  // shallow-merge helper, since merging `null` into an existing record
  // wouldn't actually remove it from local state before the server's
  // authoritative response comes back.
  const handleClearAllLeases = useCallback(() => {
    const codes = Object.keys(leasesRef.current || {});
    if (!codes.length) return Promise.resolve({ ok: true });
    const patch = {};
    codes.forEach(code => { patch[code] = null; });
    setLeases({});
    leasesRef.current = {};
    return saveScoped(currentUser.token, 'store_leases', patch).then(result => {
      if (result.ok) { setLeases(result.data || {}); leasesRef.current = result.data || {}; }
      else showToast(`Couldn't clear leases in Supabase (${result.error}) — they may reappear next load.`, 'error');
      return result;
    });
  }, [currentUser]);

  const handleDeleteLeaseFile = useCallback((storeCode, file) => {
    leaseDeleteFile(currentUser.token, file.path).then(result => {
      if (!result.ok) { showToast(`Couldn't delete "${file.name}": ${result.error}`, 'error'); return; }
      const remaining = (leasesRef.current[storeCode]?.files || []).filter(f => f.id !== file.id);
      handleBulkSaveLeaseUpdates({ [storeCode]: { files: remaining } });
    });
  }, [currentUser, handleBulkSaveLeaseUpdates]);

  const handleViewLeaseFile = useCallback(path => {
    leaseViewUrl(currentUser.token, path).then(result => {
      if (result.ok) window.open(result.url, '_blank', 'noopener');
      else showToast(`Couldn't open file: ${result.error}`, 'error');
    });
  }, [currentUser]);

  // Keeps the MANAGER tag (Setup > Managers' `managers` map, matched by name
  // against report/history rows) in sync with Setup > Employee Access's
  // role/store-code assignment — those are two separate systems that used to
  // require the same person be set up twice. Called with the roster's
  // before/after employee lists (from EmployeeAccessSetupTab's refresh())
  // any time the roster is loaded, edited, or re-uploaded, so a role change
  // there is enough on its own; also self-heals any pre-existing mismatch
  // the first time Employee Access is opened in a session.
  const reconcileManagerTagsFromRoster = useCallback((prevEmployees, nextEmployees) => {
    const prevById = new Map((prevEmployees || []).map(e => [e.id, e]));
    let patch = null;
    setManagers(prevManagers => {
      let next = { ...prevManagers };
      const localPatch = {};
      let changed = false;
      (nextEmployees || []).forEach(emp => {
        const prev = prevById.get(emp.id);
        const prevCodes = (prev?.role === 'manager' && prev.active) ? (prev.storeCodes || []) : [];
        const nextCodes = (emp.role === 'manager' && emp.active) ? (emp.storeCodes || []) : [];
        prevCodes.forEach(code => {
          // Only clear a store's tag if this employee was the one who set it —
          // don't stomp a name someone else typed into Setup > Managers.
          if (!nextCodes.includes(code) && prev && normalizeName(next[code] || '') === normalizeName(prev.name)) {
            delete next[code];
            localPatch[code] = null;
            changed = true;
          }
        });
        nextCodes.forEach(code => {
          if (normalizeName(next[code] || '') !== normalizeName(emp.name)) {
            next[code] = emp.name;
            localPatch[code] = emp.name;
            changed = true;
          }
        });
      });
      if (!changed) return prevManagers;
      patch = localPatch;
      managersRef.current = next;
      return next;
    });
    if (patch) {
      saveScoped(currentUser.token, 'store_managers', patch).then(result => {
        if (result.ok) {
          setManagers(result.data || {});
          managersRef.current = result.data || {};
        } else {
          showToast(`Manager tag saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
        }
      });
    }
  }, [currentUser]);

  const handleOpenNews = useCallback(id => {
    setTab('News');
    setOpenNews({ id });
  }, []);

  // Consumed by NewsTab right after it opens the deep-linked post, so
  // leaving and coming back to the News tab (which remounts it) doesn't see
  // a still-set `openNews` and reopen the same post uninvited.
  const handleConsumeOpenNews = useCallback(() => setOpenNews(null), []);

  // Auto-registers a group the first time a post uses it — a group typed
  // into the composer's free-text field becomes manageable (rename/reorder/
  // recolor) without a separate "create group" step.
  const ensureNewsGroup = useCallback(name => {
    if (!name) return;
    setNewsGroups(prev => {
      if (prev.some(g => g.name === name)) return prev;
      const next = [...prev, { name, color: NEWS_GROUP_PALETTE[prev.length % NEWS_GROUP_PALETTE.length] }];
      saveData('homepage_news_groups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Group saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleAddNews = useCallback(fields => {
    ensureNewsGroup(fields.group);
    const item = { id: genId(), ...fields, date: new Date().toISOString().slice(0, 10), createdAt: new Date().toISOString() };
    setNews(prev => {
      const next = [item, ...prev];
      saveNews(next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Update saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
        // iPhone app: tell everyone with the app about the new post (src/push.js).
        // Only the owner can post; skipped in presenter mode / View as.
        else if (pushLoginToken && !isPresenting()) {
          const snippet = String(fields.body || '').replace(/s+/g, ' ').trim();
          sendPushNotification(pushLoginToken, { title: fields.title ? `News: ${fields.title}` : 'New News post', body: snippet.length > 140 ? snippet.slice(0, 137) + '…' : snippet, audience: { all: true } });
        }
      });
      return next;
    });
  }, [ensureNewsGroup, pushLoginToken]);

  const handleUpdateNews = useCallback((id, fields) => {
    ensureNewsGroup(fields.group);
    setNews(prev => {
      const next = prev.map(n => n.id === id ? { ...n, ...fields } : n);
      saveNews(next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Update saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, [ensureNewsGroup]);

  const handleRenameNewsGroup = useCallback((oldName, newName) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;
    setNewsGroups(prev => {
      const next = prev.map(g => g.name === oldName ? { ...g, name: trimmed } : g);
      saveData('homepage_news_groups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Group saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
    setNews(prev => {
      const next = prev.map(n => n.group === oldName ? { ...n, group: trimmed } : n);
      saveNews(next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Update saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleDeleteNewsGroup = useCallback(name => {
    setNewsGroups(prev => {
      const next = prev.filter(g => g.name !== name);
      saveData('homepage_news_groups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Group saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
    setNews(prev => {
      const next = prev.map(n => n.group === name ? { ...n, group: null } : n);
      saveNews(next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Update saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleReorderNewsGroup = useCallback((name, direction) => {
    setNewsGroups(prev => {
      const idx = prev.findIndex(g => g.name === name);
      const swapWith = idx + direction;
      if (idx < 0 || swapWith < 0 || swapWith >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swapWith]] = [next[swapWith], next[idx]];
      saveData('homepage_news_groups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Group saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleSetNewsGroupColor = useCallback((name, color) => {
    setNewsGroups(prev => {
      const next = prev.map(g => g.name === name ? { ...g, color } : g);
      saveData('homepage_news_groups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Group saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleDeleteNews = useCallback(id => {
    setNews(prev => {
      const next = prev.filter(n => n.id !== id);
      saveNews(next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Delete saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  // Records that the current user confirmed reading a requireSignoff post —
  // one entry per (newsId, user), idempotent (a second click is a no-op, the
  // checkbox is already disabled once checked anyway). Read by Setup →
  // Homepage's sign-off tracker to show the owner who has/hasn't confirmed.
  const handleSignOffNews = useCallback(newsId => {
    if (!currentUser) return;
    setNewsReads(prev => {
      if (prev.some(r => r.newsId === newsId && normalizeName(r.userName) === normalizeName(currentUser.name))) return prev;
      const next = [...prev, { id: genId(), newsId, userName: currentUser.name, role: currentUser.role, readAt: new Date().toISOString() }];
      saveData('homepage_news_reads', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, [currentUser]);

  const handleAddEvent = useCallback(fields => {
    const item = { id: genId(), ...fields, createdAt: new Date().toISOString() };
    setEvents(prev => {
      const next = [...prev, item];
      saveData('homepage_events', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Event saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleUpdateEvent = useCallback((id, fields) => {
    setEvents(prev => {
      const next = prev.map(ev => ev.id === id ? { ...ev, ...fields } : ev);
      saveData('homepage_events', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Event saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleDeleteEvent = useCallback(id => {
    setEvents(prev => {
      const next = prev.filter(ev => ev.id !== id);
      saveData('homepage_events', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Delete saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  // HSA/class schedule upload (Setup > HSA) — merged straight into the same
  // `events`/homepage_events the Homepage calendar already reads, tagged
  // `source: 'hsa'` so a re-upload only replaces these rows, never a
  // hand-authored Homepage event. Ids are deterministic (see
  // parseHsaScheduleFromGrid) so re-uploading the same schedule doesn't
  // orphan sign-ups already recorded against a class.
  const HSA_EVENT_COLOR = '#2E7D4F';
  const handleImportHsaSchedule = useCallback(file => {
    setUploadingHsaSchedule(true);
    parseHsaScheduleFile(file).then(({ classes, fileName }) => {
      const hsaEvents = classes.map(c => ({
        id: c.id, title: c.location ? `${c.event} — ${c.location}` : c.event, date: c.date, endDate: c.endDate || null,
        description: c.time, headerImage: null, color: HSA_EVENT_COLOR,
        source: 'hsa', eventType: c.event, location: c.location, time: c.time,
      }));
      let manualHsaCount = 0;
      setEvents(prev => {
        // Merge, don't blindly replace: any class an owner hand-added
        // (+ Add Class) or hand-edited (✎ Edit) on the HSA tab carries
        // `manual: true` and is protected here — kept as-is even if this
        // upload's file doesn't contain it at all, or contains a
        // different (stale) version of the same class under the same id,
        // since the spreadsheet can't know about a change made only in
        // the app. Every non-manual, purely file-sourced class is still
        // replaced wholesale by the fresh parse — same "re-upload
        // replaces the schedule" behavior as before for anything that was
        // never hand-touched.
        const manualHsa = prev.filter(ev => ev.source === 'hsa' && ev.manual);
        manualHsaCount = manualHsa.length;
        const manualIds = new Set(manualHsa.map(ev => ev.id));
        const freshHsaEvents = hsaEvents.filter(ev => !manualIds.has(ev.id));
        const next = [...prev.filter(ev => ev.source !== 'hsa'), ...manualHsa, ...freshHsaEvents];
        saveData('homepage_events', next).then(result => {
          if (isConfigured() && !result.ok) showToast(`Schedule saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
        });
        return next;
      });
      // A multi-day class (e.g. a week-long HSA session, one row per day in
      // the file) now merges into a single class keyed to its first day's
      // id — see parseHsaScheduleFromGrid. Any sign-up already recorded
      // against one of that class's *other* days (back when each day was
      // its own class) needs to move onto the merged class's id, or it'd
      // silently stop showing up under any card despite still being on file.
      const remap = new Map();
      classes.forEach(c => (c.continuationIds || []).forEach(oldId => remap.set(oldId, c.id)));
      let carriedOverCount = 0;
      if (remap.size) {
        setHsaSignups(prev => {
          const next = prev.map(s => {
            if (!remap.has(s.classId)) return s;
            carriedOverCount++;
            return { ...s, classId: remap.get(s.classId) };
          });
          saveData('hsa_signups', next).then(result => {
            if (isConfigured() && !result.ok) showToast(`Schedule saved, but couldn't sync sign-up updates to Supabase (${result.error})`, 'error');
          });
          return next;
        });
      }
      const notes = [
        manualHsaCount ? `${manualHsaCount} hand-added/edited class${manualHsaCount === 1 ? '' : 'es'} kept` : null,
        carriedOverCount ? `${carriedOverCount} existing sign-up${carriedOverCount === 1 ? '' : 's'} carried onto merged multi-day classes` : null,
      ].filter(Boolean).join(', ');
      showToast(`HSA schedule uploaded — ${classes.length} classes from ${fileName}${notes ? ` (${notes})` : ''}`);
    }).catch(err => showToast(err.message, 'error')).finally(() => setUploadingHsaSchedule(false));
  }, []);

  const handleClearHsaSchedule = useCallback(() => {
    if (!window.confirm("Clear the whole class schedule, including any hand-added/edited classes? Sign-ups already recorded stay on file, just without a class to show them under.")) return;
    setEvents(prev => {
      const next = prev.filter(ev => ev.source !== 'hsa');
      saveData('homepage_events', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Cleared locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  // Owner-added classes from the HSA tab itself (not the bulk Setup > HSA
  // upload). Uses a random `genId()`, not the bulk path's content-derived
  // id — a hand-added class has no source file row to stay in sync with.
  // `manual: true` protects it from being dropped by a later bulk
  // Setup > HSA re-upload (see handleImportHsaSchedule's merge above).
  const handleAddHsaClass = useCallback((date, eventType, location, time, endDate) => {
    const entry = {
      id: genId(), title: location ? `${eventType} — ${location}` : eventType, date, endDate: endDate || null,
      description: time, headerImage: null, color: HSA_EVENT_COLOR,
      source: 'hsa', eventType, location, time, manual: true,
    };
    setEvents(prev => {
      const next = [...prev, entry];
      saveData('homepage_events', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Class saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
    showToast(`Class added — ${eventType}`);
  }, []);

  // Editing a class deliberately keeps its `id` untouched — only the bulk
  // upload path (parseHsaScheduleFromGrid) derives an id from the class's
  // own date/type/location/time text. Sign-ups reference a class by
  // `classId`, so regenerating the id here on every text edit would
  // silently orphan every existing sign-up the moment an owner fixed a
  // typo in the location or time. Editing in place is what keeps them
  // attached no matter what changes. Also stamps `manual: true` so this
  // edit isn't reverted back to the file's original text by a later bulk
  // Setup > HSA re-upload — see handleImportHsaSchedule's merge above.
  const handleEditHsaClass = useCallback((id, date, eventType, location, time, endDate) => {
    setEvents(prev => {
      const next = prev.map(ev => ev.id === id ? {
        ...ev, date, endDate: endDate || null, title: location ? `${eventType} — ${location}` : eventType,
        description: time, eventType, location, time, manual: true,
      } : ev);
      saveData('homepage_events', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Class updated locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
    showToast('Class updated');
  }, []);

  // Sign-ups are saved straight to Supabase the same way homepage news/events
  // already are (non-sensitive, direct anon-key path). The optional Google
  // Sheet mirror pulls the whole roster on its own timer (api/hsa-roster.js),
  // so nothing here needs to notify it.
  const handleHsaSignUp = useCallback((classInfo, name, phone, store, dl) => {
    // `enteredBy` is whoever is actually logged in and filling out the form
    // (a DL signing up a stylist, say) — distinct from `name`, the person
    // being signed up. It's how a later edit is scoped to "your own entry".
    const entry = { id: genId(), classId: classInfo.id, name: name.trim(), phone: phone.trim(), store: store || '', dl: dl || '', enteredBy: currentUser?.name || '', signedUpAt: new Date().toISOString() };
    setHsaSignups(prev => {
      const next = [...prev, entry];
      saveData('hsa_signups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Signed up locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, [currentUser]);

  const handleRemoveHsaSignup = useCallback(id => {
    setHsaSignups(prev => {
      const next = prev.filter(s => s.id !== id);
      saveData('hsa_signups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Removed locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  // Lets whoever originally submitted a sign-up (or the owner) fix a typo'd
  // name/phone/store later, without needing the owner to remove and re-add
  // it. `id`/`classId`/`enteredBy`/`signedUpAt` are left untouched — only
  // the editable fields change. The Google Sheet mirror picks up the edit on
  // its next sync.
  const handleEditHsaSignup = useCallback((id, name, phone, store, dl) => {
    setHsaSignups(prev => {
      const next = prev.map(s => s.id === id ? { ...s, name: name.trim(), phone: phone.trim(), store: store || '', dl: dl || '' } : s);
      saveData('hsa_signups', next).then(result => {
        if (isConfigured() && !result.ok) showToast(`Updated locally, but couldn't sync to Supabase (${result.error})`, 'error');
      });
      return next;
    });
  }, []);

  const handleSaveMilestoneGoal = useCallback((storeCode, field, value) => {
    setMilestoneGoals(prev => {
      const next = { ...prev, [storeCode]: { ...prev[storeCode], [field]: value } };
      milestoneGoalsRef.current = next;
      return next;
    });
    saveScoped(currentUser.token, 'milestone_goals', { [storeCode]: { [field]: value } }).then(result => {
      if (result.ok) {
        setMilestoneGoals(result.data || {});
        milestoneGoalsRef.current = result.data || {};
      } else {
        showToast(`Milestone goal saved locally, but couldn't sync to Supabase (${result.error})`, 'error');
      }
    });
  }, [currentUser]);

  // Queued through importChainRef and saved via saveScoped (only the touched
  // store codes) for the same reason handleSaveGoal is above — a local
  // full-object overwrite from a non-owner's own (already scoped-down)
  // state would silently delete every other store's manager.
  const handleImportManagers = useCallback(file => {
    const task = async () => {
      try {
        const parsed = await parseManagerFile(file);
        const next = { ...managersRef.current };
        const patch = {};
        let matched = 0;
        const unmatched = [];
        parsed.entries.forEach(e => {
          const code = getCodeForStoreName(e.storeName);
          if (code) { next[code] = e.managerName; patch[code] = e.managerName; matched++; }
          else unmatched.push(e.storeName);
        });
        managersRef.current = next;
        setManagers(next);
        const result = matched ? await saveScoped(currentUser.token, 'store_managers', patch) : { ok: true };
        if (result.ok && result.data) { managersRef.current = result.data; setManagers(result.data); }
        if (!result.ok) {
          showToast(`Imported ${matched} managers, but couldn't sync to Supabase (${result.error})`, 'error');
        } else if (unmatched.length) {
          showToast(`Imported ${matched} managers from ${file.name} — ${unmatched.length} store name${unmatched.length > 1 ? 's' : ''} not recognized: ${unmatched.slice(0, 3).join(', ')}${unmatched.length > 3 ? '…' : ''}`, 'error');
        } else {
          showToast(`Imported ${matched} managers from ${file.name}`);
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, [currentUser]);

  const handleImportMilestoneGoals = useCallback(file => {
    const task = async () => {
      try {
        const parsed = await parseMilestoneGoalFile(file);
        const next = { ...milestoneGoalsRef.current };
        const patch = {};
        let matched = 0;
        const unmatched = [];
        parsed.entries.forEach(e => {
          const code = getCodeForStoreName(e.storeName);
          if (code) { next[code] = { goal: e.goal, milestone: e.milestone }; patch[code] = { goal: e.goal, milestone: e.milestone }; matched++; }
          else unmatched.push(e.storeName);
        });
        milestoneGoalsRef.current = next;
        setMilestoneGoals(next);
        const result = matched ? await saveScoped(currentUser.token, 'milestone_goals', patch) : { ok: true };
        if (result.ok && result.data) { milestoneGoalsRef.current = result.data; setMilestoneGoals(result.data); }
        if (!result.ok) {
          showToast(`Imported ${matched} milestone goals, but couldn't sync to Supabase (${result.error})`, 'error');
        } else if (unmatched.length) {
          showToast(`Imported ${matched} milestone goals from ${file.name} — ${unmatched.length} store name${unmatched.length > 1 ? 's' : ''} not recognized: ${unmatched.slice(0, 3).join(', ')}${unmatched.length > 3 ? '…' : ''}`, 'error');
        } else {
          showToast(`Imported ${matched} milestone goals from ${file.name}`);
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, [currentUser]);

  // A month's chunk for a large franchise (many stores, each with a full
  // per-employee sales/color/retail/haircuts breakdown) can be big enough
  // to risk a Supabase request-size or statement-timeout failure — and if
  // that failure throws instead of returning a clean {error}, it was being
  // silently swallowed (nothing caught it), so the import LOOKED successful
  // while nothing actually persisted. Split any oversized month by store so
  // no single request risks that, and always catch so a real failure is
  // never silent again.
  const HISTORY_CHUNK_SIZE_LIMIT = 350_000; // chars of JSON, conservative
  const saveHistoryMonthChunks = async (working, touchedMonths) => {
    let ok = true;
    let lastError = null;
    const failedMonths = [];
    for (const month of touchedMonths) {
      const chunk = {};
      Object.entries(working).forEach(([key, rec]) => { if (rec.date.slice(0, 7) === month) chunk[key] = rec; });
      try {
        const json = JSON.stringify(chunk);
        const useSplit = json.length > HISTORY_CHUNK_SIZE_LIMIT;
        const recordCount = Object.keys(chunk).length;
        const withEmployees = Object.values(chunk).filter(r => r.employees && Object.keys(r.employees).length).length;
        console.log(`[history save] ${month}: ${recordCount} record(s), ${withEmployees} with employee-level detail, ${json.length} chars — ${useSplit ? 'splitting per store' : 'single chunk'}`);
        let results;
        if (!useSplit) {
          results = [await saveData(`daily_history_${month}`, chunk)];
        } else {
          const byStore = new Map();
          Object.entries(chunk).forEach(([key, rec]) => {
            if (!byStore.has(rec.code)) byStore.set(rec.code, {});
            byStore.get(rec.code)[key] = rec;
          });
          results = [];
          for (const [code, sub] of byStore) {
            results.push(await saveData(`daily_history_${month}__${code}`, sub));
          }
        }
        const failed = results.filter(r => !r.ok);
        if (failed.length) { ok = false; lastError = failed[0].error; failedMonths.push(month); console.error(`[history save] ${month} FAILED:`, failed.map(r => r.error)); }
        else {
          console.log(`[history save] ${month}: saved OK (${useSplit ? `${results.length} per-store chunk(s)` : '1 chunk'})`);
          // `chunk` always holds the FULL current month's data, so whichever
          // format we just wrote is complete on its own — clean up the OTHER
          // format's leftover row(s) for this month so a stale copy can't
          // outlive it and get merged back in on the next load (Object.assign
          // order isn't guaranteed, so a stale single-chunk row full of old/
          // employee-less data could silently clobber fresh per-store chunks
          // on refresh — this is what caused freshly-imported employee names
          // to vanish after a reload). If THIS delete itself silently fails,
          // the load-side merge is now format-priority-based (not row-order-
          // based) so a stray leftover can't win the coin flip anymore — but
          // still surface the failure so it gets cleaned up instead of
          // lingering forever.
          const cleanup = useSplit ? await clearData(`daily_history_${month}`) : await clearDataByPrefix(`daily_history_${month}__`);
          if (!cleanup.ok) console.error(`[history save] ${month}: saved OK but failed to clean up the superseded format (${cleanup.error}) — a stale row may linger in Supabase.`);
        }
      } catch (err) {
        ok = false; lastError = err.message; failedMonths.push(month);
      }
    }
    return { ok, error: lastError, failedMonths };
  };

  // Both batch handlers below are queued through importChainRef instead of
  // running as soon as they're called — Sales-Accrual and Attendance are two
  // independent upload slots, and firing both close together used to let
  // them merge+save concurrently off the same stale `history` snapshot, so
  // whichever finished last silently discarded the other's data. Queuing
  // forces them to run one at a time, each starting from historyRef.current
  // (updated synchronously, not just via the setHistory/useEffect roundtrip)
  // so the second one always sees the first one's result.
  // Loss Prevention capture, owner only. Parses one file's LP detail into
  // lpRef (replacing that file's date range) and records which months need
  // saving. A file without the needed columns is skipped with a note, never
  // an error — the regular import above it still counts.
  const captureLpFile = async (kind, parse, file, months, lines) => {
    if (!lpTokenRef.current) return;
    try {
      const parsed = await parse(file);
      const merged = mergeLpDays(lpRef.current[kind], parsed);
      lpRef.current = { ...lpRef.current, [kind]: merged.days };
      merged.months.forEach(m => months.add(m));
      lines.push(`  ↳ Loss Prevention: captured ${Object.keys(parsed.days).length} day${Object.keys(parsed.days).length === 1 ? '' : 's'}`);
    } catch (err) {
      lines.push(`  ↳ Loss Prevention: skipped (${err.message})`);
    }
  };
  const saveLpMonths = async (kind, months, lines) => {
    if (!months.size || !lpTokenRef.current) return;
    setLpData(lpRef.current);
    const failed = [];
    let lastError = null;
    for (const month of months) {
      const res = await lpSave(lpTokenRef.current, `lp_${kind}_${month}`, lpMonthPayload(lpRef.current[kind], month));
      if (!res.ok) { failed.push(month); lastError = res.error; }
    }
    if (failed.length) lines.push(`✗ Loss Prevention: couldn't save ${failed.join(', ')} (${lastError})`);
  };

  const handleImportSalesBatch = useCallback(fileList => {
    const task = async () => {
      // Never merge into (and then save whole months over) history that is
      // still loading in the background.
      const ready = await historyReadyRef.current;
      if (!ready.ok) { const msg = `Sales history didn’t finish loading (${ready.error}), so nothing was imported. Reload the page and try again.`; showToast(msg, 'error'); return [`✗ ${msg}`]; }
      let working = historyRef.current;
      const touchedMonths = new Set();
      const lpMonths = new Set();
      const lines = [];
      for (const file of fileList) {
        try {
          const parsed = await parseSalesAccrualFile(file);
          working = mergeSalesIntoHistory(working, parsed.records);
          parsed.records.forEach(r => touchedMonths.add(r.date.slice(0, 7)));
          lines.push(`✓ ${file.name} — ${parsed.records.length} store-days`);
          await captureLpFile('sales', parseLpSalesFile, file, lpMonths, lines);
        } catch (err) {
          lines.push(`✗ ${file.name} — ${err.message}`);
        }
      }
      await saveLpMonths('sales', lpMonths, lines);
      historyRef.current = working;
      setHistory(working);
      const result = await saveHistoryMonthChunks(working, touchedMonths);
      if (isConfigured() && !result.ok) {
        lines.push(`✗ Couldn't sync ${result.failedMonths.join(', ')} to Supabase (${result.error}) — this data is safe on this device (it'll auto-retry syncing next time you load the app), but won't show up on other devices until it does. Try the import again or reload the page to trigger a retry.`);
        showToast(`Imported, but couldn't sync to Supabase (${result.error})`, 'error');
      } else {
        showToast(`Processed ${fileList.length} sales file${fileList.length !== 1 ? 's' : ''}`);
      }
      return lines;
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, []);

  // Scheduling tab: save each Attendance file's shift times into its
  // shift_history_YYYY-MM row(s). Reads the stored month fresh first, so
  // months not loaded on this page are merged, never overwritten.
  const captureShifts = async (file, lines) => {
    let parsed;
    try { parsed = await parseShiftFile(file); } catch (err) { lines.push(`  ✗ shift times: ${err.message}`); return; }
    if (!parsed || !parsed.shifts) { lines.push('  · no shift times in this file (older layout without Actual Check-Ins)'); return; }
    const months = [...new Set(Object.keys(parsed.days).map(d => d.slice(0, 7)))];
    const saved = {};
    for (const m of months) {
      const key = `shift_history_${m}`;
      const current = await loadData(key);
      if (current.error) { lines.push(`  ✗ shift times for ${m}: couldn't read what's saved (${current.error}), so nothing was changed`); continue; }
      const merged = mergeShiftMonth(current.data || {}, parsed, m);
      // Supabase only: ~300KB a month would fill this browser's local
      // storage (saveData mirrors every row there).
      if (isWriteBlocked()) { lines.push(`  ✗ shift times: ${PRESENTER_BLOCKED_ERROR}`); return; }
      if (!supabase) { lines.push('  ✗ shift times: Supabase is not configured, so they were not saved'); return; }
      const { error } = await saveRemote(key, merged);
      if (!error) saved[m] = merged;
      else lines.push(`  ✗ shift times for ${m}: couldn't save (${error})`);
    }
    if (Object.keys(saved).length) {
      lines.push(`  ✓ shift times: ${parsed.shifts} shifts (${Object.keys(saved).join(', ')})`);
      setShiftHistory(prev => {
        const next = { ...prev };
        Object.values(saved).forEach(v => Object.assign(next, v));
        return next;
      });
    }
  };

  // Historical Import (owner): the Appointments report. Saved straight to
  // Supabase (no localStorage mirror), merged into each month it touches.
  const handleUploadAppointments = fileList => {
    const task = async () => {
      const lines = [];
      for (const file of fileList) {
        let raw;
        try { raw = await parseAppointmentsFile(file); } catch (err) { lines.push(`✗ ${file.name} — ${err.message}`); continue; }
        if (!raw || !raw.start) { lines.push(`✗ ${file.name} — not an Appointments report (no Guest Name / Center Name / Status columns)`); continue; }
        // Check each cancelled/no-show/deleted row against that store-day's
        // sales (guest codes from the Loss Prevention capture of
        // Sales-Accrual). A guest serviced that day anyway isn't lost.
        const sets = new Map();
        const salesFor = (code, date) => {
          const k = `${code}|${date}`;
          if (!sets.has(k)) { const g = lpRef.current.sales?.[date]?.[code]?.g; sets.set(k, Array.isArray(g) && g.length ? new Set(g) : null); }
          return sets.get(k);
        };
        const parsed = classifyAppointments(raw, lpTokenRef.current ? salesFor : null);
        if (isWriteBlocked()) { lines.push(`✗ ${file.name} — ${PRESENTER_BLOCKED_ERROR}`); continue; }
        if (!supabase) { lines.push(`✗ ${file.name} — Supabase is not configured, so nothing was saved`); continue; }
        const saved = {};
        let failed = false;
        for (const m of apptMonths(parsed)) {
          const key = `appt_history_${m}`;
          const current = await loadData(key);
          if (current.error) { lines.push(`  ✗ ${m}: couldn't read what's saved (${current.error}), so nothing was changed`); failed = true; continue; }
          const merged = mergeApptMonth(current.data || {}, parsed, m);
          const { error } = await saveRemote(key, merged);
          if (error) { lines.push(`  ✗ ${m}: couldn't save (${error})`); failed = true; } else saved[m] = merged;
        }
        const t = Object.values(parsed.totals).reduce((a, x) => { Object.keys(a).forEach(k => { a[k] += x[k] || 0; }); return a; }, { C: 0, N: 0, W: 0, F: 0, S: 0, X: 0, U: 0, V: 0 });
        lines.push(`${failed ? '⚠' : '✓'} ${file.name} — ${parsed.start} to ${parsed.end}: ${t.C} cancelled, ${t.N} no-shows, ${t.W} walked out counted as lost; ${t.S} serviced the same day anyway and ${t.X} marked incorrect/duplicate/test (not counted); ${t.F} started then deleted with no sale (Loss Prevention)${t.V ? `; ${t.V} visits` : ''}.`);
        if (t.U) lines.push(`  ⚠ ${t.U} rows couldn't be checked: no Sales-Accrual guest names saved for those store-days, so they're left out. Sales-Accrual files uploaded before 2026-11-13 need uploading again in Historical Import (guest names start Oct 21), then upload this file again.`);
        if (!t.V) lines.push('  · No completed visits in this file, so the Guests heat map stays empty.');
        // Started-then-deleted rows (with names) go to Loss Prevention only.
        if (lpTokenRef.current) {
          const lpMonthsTouched = new Set();
          const merged = mergeLpDays(lpRef.current.appt || {}, { rangeStart: parsed.start, rangeEnd: parsed.end, days: parsed.lp });
          lpRef.current = { ...lpRef.current, appt: merged.days };
          merged.months.forEach(m => lpMonthsTouched.add(m));
          await saveLpMonths('appt', lpMonthsTouched, lines);
          // No-shows / cancels / walkouts per stylist, for My Reputation.
          const staffMerged = mergeLpDays(lpRef.current.apptstaff || {}, { rangeStart: parsed.start, rangeEnd: parsed.end, days: parsed.staff });
          lpRef.current = { ...lpRef.current, apptstaff: staffMerged.days };
          await saveLpMonths('apptstaff', staffMerged.months, lines);
        }
        if (Object.keys(saved).length) setApptHistory(prev => {
          const next = { ...prev };
          // Drop what the merge dropped (overlapping ranges, replaced dates), then add.
          Object.keys(next).forEach(k => {
            if (k.startsWith('_r:')) { const [a, b] = k.slice(3).split('_'); if (a <= parsed.end && b >= parsed.start) delete next[k]; } else if (k >= parsed.start && k <= parsed.end) delete next[k];
          });
          Object.values(saved).forEach(v => Object.assign(next, v));
          return next;
        });
      }
      return lines;
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  };

  const handleImportAttendanceBatch = useCallback(fileList => {
    const task = async () => {
      // Never merge into (and then save whole months over) history that is
      // still loading in the background.
      const ready = await historyReadyRef.current;
      if (!ready.ok) { const msg = `Sales history didn’t finish loading (${ready.error}), so nothing was imported. Reload the page and try again.`; showToast(msg, 'error'); return [`✗ ${msg}`]; }
      let working = historyRef.current;
      const touchedMonths = new Set();
      const lpMonths = new Set();
      const lines = [];
      for (const file of fileList) {
        try {
          const parsed = await parseAttendanceHistoryFile(file);
          // A file pulled for upcoming dates (the schedule ahead) has no hours
          // yet: save its shift times for the Scheduling tab only, so it
          // doesn't put empty days into the hours history or Loss Prevention.
          const today = localTodayISO();
          if (parsed.records.length && parsed.records.every(r => r.date > today)) {
            lines.push(`✓ ${file.name} — schedule ahead (${parsed.records.length} store-days, no hours yet): saved for the Scheduling tab only`);
            await captureShifts(file, lines);
            continue;
          }
          working = mergeAttendanceIntoHistory(working, parsed.records);
          parsed.records.forEach(r => touchedMonths.add(r.date.slice(0, 7)));
          lines.push(`✓ ${file.name} — ${parsed.records.length} store-days`);
          await captureLpFile('att', parseLpAttendanceFile, file, lpMonths, lines);
          await captureShifts(file, lines);
        } catch (err) {
          lines.push(`✗ ${file.name} — ${err.message}`);
        }
      }
      await saveLpMonths('att', lpMonths, lines);
      historyRef.current = working;
      setHistory(working);
      const result = await saveHistoryMonthChunks(working, touchedMonths);
      if (isConfigured() && !result.ok) {
        lines.push(`✗ Couldn't sync ${result.failedMonths.join(', ')} to Supabase (${result.error}) — this data is safe on this device (it'll auto-retry syncing next time you load the app), but won't show up on other devices until it does. Try the import again or reload the page to trigger a retry.`);
        showToast(`Imported, but couldn't sync to Supabase (${result.error})`, 'error');
      } else {
        showToast(`Processed ${fileList.length} attendance file${fileList.length !== 1 ? 's' : ''}`);
      }
      return lines;
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, []);

  // Register Closure report, uploaded from the Loss Prevention tab.
  const handleImportLpRegister = useCallback(fileList => {
    const task = async () => {
      const months = new Set();
      const lines = [];
      for (const file of fileList) {
        try {
          const parsed = await parseLpRegisterFile(file);
          const merged = mergeLpDays(lpRef.current.reg, parsed);
          lpRef.current = { ...lpRef.current, reg: merged.days };
          merged.months.forEach(m => months.add(m));
          const count = Object.values(parsed.days).reduce((s, d) => s + d.length, 0);
          lines.push(`✓ ${file.name} — ${count} register closures${parsed.rangeStart ? ` (${fmtDateLong(parsed.rangeStart)} – ${fmtDateLong(parsed.rangeEnd)})` : ''}`);
        } catch (err) {
          lines.push(`✗ ${file.name} — ${err.message}`);
        }
      }
      await saveLpMonths('reg', months, lines);
      showToast(lines.some(l => l.startsWith('✗')) ? 'Register Closure import had problems — see the notes below the upload' : 'Register closures imported', lines.some(l => l.startsWith('✗')) ? 'error' : undefined);
      return lines;
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, []);

  // Gift Cards report (owner-only). Each file replaces every day in its own
  // From/To range (see mergeGiftCardsIntoHistory), then each touched month is
  // rewritten whole as one gift_card_history_YYYY-MM row — these are tiny
  // (one record per store-day that sold a card), no per-store split needed.
  const handleImportGiftCardBatch = useCallback(fileList => {
    const task = async () => {
      let working = giftCardHistoryRef.current;
      const touchedMonths = new Set();
      const lines = [];
      for (const file of fileList) {
        try {
          const parsed = await parseGiftCardFile(file);
          working = mergeGiftCardsIntoHistory(working, parsed);
          parsed.records.forEach(r => touchedMonths.add(r.date.slice(0, 7)));
          if (parsed.rangeStart && parsed.rangeEnd) {
            expandDateRangeDays(parsed.rangeStart, parsed.rangeEnd).forEach(d => touchedMonths.add(d.slice(0, 7)));
          }
          const total = parsed.records.reduce((s, r) => s + r.giftCards, 0);
          lines.push(`✓ ${file.name} — ${parsed.saleCount} gift card sale${parsed.saleCount !== 1 ? 's' : ''}, ${fmt$(total)}${parsed.rangeStart ? ` (${fmtDateLong(parsed.rangeStart)} – ${fmtDateLong(parsed.rangeEnd)})` : ''}`);
        } catch (err) {
          lines.push(`✗ ${file.name} — ${err.message}`);
        }
      }
      giftCardHistoryRef.current = working;
      setGiftCardHistory(working);
      const failedMonths = [];
      let lastError = null;
      for (const month of touchedMonths) {
        const chunk = {};
        Object.entries(working).forEach(([key, rec]) => { if (rec.date.slice(0, 7) === month) chunk[key] = rec; });
        const result = await saveData(`gift_card_history_${month}`, chunk);
        if (!result.ok) { failedMonths.push(month); lastError = result.error; }
      }
      if (isConfigured() && failedMonths.length) {
        lines.push(`✗ Couldn't sync ${failedMonths.join(', ')} to Supabase (${lastError}) — try the import again.`);
        showToast(`Imported, but couldn't sync gift cards to Supabase (${lastError})`, 'error');
      } else {
        showToast(`Processed ${fileList.length} gift card file${fileList.length !== 1 ? 's' : ''}`);
      }
      return lines;
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, []);

  // Tips report (owner only). Same pattern as gift cards: each file replaces
  // every day in its own From/To range, then each touched month is rewritten
  // whole as one tips_history_YYYY-MM row.
  const handleImportTipsBatch = useCallback(fileList => {
    const task = async () => {
      let working = tipsHistoryRef.current;
      const touchedMonths = new Set();
      const lines = [];
      for (const file of fileList) {
        try {
          const parsed = await parseTipsFile(file);
          working = mergeTipsIntoHistory(working, parsed);
          parsed.records.forEach(r => touchedMonths.add(r.date.slice(0, 7)));
          if (parsed.rangeStart && parsed.rangeEnd) expandDateRangeDays(parsed.rangeStart, parsed.rangeEnd).forEach(d => touchedMonths.add(d.slice(0, 7)));
          const total = parsed.records.reduce((sum, r) => sum + r.tips, 0);
          lines.push(`✓ ${file.name}: ${parsed.tipCount} tip${parsed.tipCount !== 1 ? 's' : ''}, ${fmt$(total)}${parsed.rangeStart ? ` (${fmtDateLong(parsed.rangeStart)} – ${fmtDateLong(parsed.rangeEnd)})` : ''}`);
        } catch (err) {
          lines.push(`✗ ${file.name}: ${err.message}`);
        }
      }
      tipsHistoryRef.current = working;
      setTipsHistory(working);
      const failedMonths = [];
      let lastError = null;
      for (const month of touchedMonths) {
        const chunk = {};
        Object.entries(working).forEach(([key, rec]) => { if (rec.date.slice(0, 7) === month) chunk[key] = rec; });
        const result = await saveData(`tips_history_${month}`, chunk);
        if (!result.ok) { failedMonths.push(month); lastError = result.error; }
      }
      if (isConfigured() && failedMonths.length) {
        lines.push(`✗ Couldn't sync ${failedMonths.join(', ')} to Supabase (${lastError}). Try the import again.`);
        showToast(`Imported, but couldn't sync tips to Supabase (${lastError})`, 'error');
      } else {
        showToast(`Processed ${fileList.length} tips file${fileList.length !== 1 ? 's' : ''}`);
      }
      return lines;
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, []);

  // Unlike the ongoing single-file Setup > Upload reviews slot (which treats
  // each export as the full current list and replaces it outright), a
  // historical backfill is typically several month-limited exports that each
  // only cover part of the range — so this merges instead, deduping via the
  // same reviewKey() used everywhere else a review needs a stable identity.
  // Queued through the same importChainRef as the sales/attendance batches so
  // a reviews import started right after one of those can't read a stale
  // snapshot mid-save.
  const handleImportReviewsBatch = useCallback(fileList => {
    const task = async () => {
      const ready = await reviewsReadyRef.current;
      if (!ready.ok) { const msg = `Reviews didn’t finish loading (${ready.error}), so nothing was imported. Reload the page and try again.`; showToast(msg, 'error'); return [`✗ ${msg}`]; }
      let working = reviewsRef.current;
      const lines = [];
      for (const file of fileList) {
        try {
          const parsed = await parseReviews(file);
          const existingKeys = new Set((working?.reviews || []).map(reviewKey));
          const newOnes = parsed.reviews.filter(r => !existingKeys.has(reviewKey(r)));
          working = { reviews: [...(working?.reviews || []), ...newOnes], fileName: working?.fileName || parsed.fileName };
          lines.push(`✓ ${file.name} — ${parsed.reviews.length} reviews found, ${newOnes.length} new`);
        } catch (err) {
          lines.push(`✗ ${file.name} — ${err.message}`);
        }
      }
      reviewsRef.current = working;
      setReviews(working);
      const result = await saveData('reviews', working);
      if (isConfigured() && !result.ok) {
        lines.push(`✗ Couldn't sync to Supabase (${result.error}) — this data is safe on this device (it'll auto-retry syncing next time you load the app), but won't show up on other devices until it does. Try the import again or reload the page to trigger a retry.`);
        showToast(`Imported, but couldn't sync to Supabase (${result.error})`, 'error');
      } else {
        showToast(`Processed ${fileList.length} review file${fileList.length !== 1 ? 's' : ''} — ${working.reviews.length} reviews on file`);
      }
      return lines;
    };
    const queued = importChainRef.current.then(task, task);
    importChainRef.current = queued.then(() => {}, () => {});
    return queued;
  }, []);

  const handleClearHistory = async () => {
    if (!window.confirm('Clear all historical data? This cannot be undone.')) return;
    await clearDataByPrefix('daily_history_');
    await clearData('daily_history'); // legacy single-row format, if it exists
    setHistory({});
    showToast('Historical data cleared');
  };

  // Shared fallback roster (name-only, per store code) for anything that
  // still needs "who works here" once the live report goes stale — Reviews
  // mention-matching, Homepage shoutouts, and the Employees tab's New Hires
  // sort's store lookup. Computed once here rather than separately in each
  // component, since it's the same underlying history/weeklyHistory data.
  const fallbackEmployeesByStore = useMemo(
    () => getEmployeesByStoreFromHistory(history, weeklyHistory),
    [history, weeklyHistory]
  );

  // Presenter mode: every tab gets these made-up stand-ins instead of the
  // real state. The real state itself is never touched, and all writes are
  // blocked (presenter.js), so nothing here can reach stored data.
  // Hourly pay rates (owner only, locked pay_rates table) and the POS-name
  // links from Setup › Employee Access, for base pay in the pay tracker.
  const [payRates, setPayRates] = useState([]);
  const [nameAliases, setNameAliases] = useState({});
  const [payRatesError, setPayRatesError] = useState(null);
  const presenterData = useMemo(() => (presenting ? presenterView({
    news, tipsHistory, payRates, nameAliases, report, history, weeklyHistory, giftCardHistory, goals, milestoneGoals, managers, employeeRoster, reviews, reviewNotes, goldCombs, leases, hsaSignups, newsReads, pointsSummary, lpData, focusStylists, salonChecks, focusStores, shiftHistory,
  }, fallbackEmployeesByStore) : null), [presenting, shiftHistory, news, tipsHistory, payRates, nameAliases, report, history, weeklyHistory, giftCardHistory, goals, milestoneGoals, managers, employeeRoster, reviews, reviewNotes, goldCombs, leases, hsaSignups, newsReads, pointsSummary, lpData, focusStylists, salonChecks, focusStores, fallbackEmployeesByStore]);
  // Focus Stores: each store's Sales for one month (through the last data
  // day). The tab is owner-only and hidden in DL view, so this reads the
  // owner's data (faked in presenter mode).
  const focusMonthSales = useCallback(mk => {
    const src = presenterData || { history, weeklyHistory };
    return monthlyReference(src.history, src.weeklyHistory, mk);
  }, [presenterData, history, weeklyHistory]);
  const presenterFallbackEmployees = useMemo(
    () => (presenterData ? getEmployeesByStoreFromHistory(presenterData.history, presenterData.weeklyHistory) : null),
    [presenterData]
  );

  // Hourly pay rates: the state is declared above, with the presenter data.
  const refreshPayRates = useCallback(() => {
    if (!currentUser || currentUser.role !== 'owner') { setPayRates([]); setNameAliases({}); return; }
    payRatesLoad(currentUser.token).then(r => { if (r.ok) { setPayRates(r.rows || []); setPayRatesError(null); } else setPayRatesError(r.error); });
    loadScoped('employee_name_aliases', currentUser.token).then(r => { if (!r.error) setNameAliases(r.data || {}); });
  }, [currentUser]);
  useEffect(() => { refreshPayRates(); }, [refreshPayRates]);
  const handleImportPayRates = useCallback(async file => {
    try {
      const parsed = await parsePayRateFile(file);
      const r = await payRatesUpload(currentUser.token, parsed.rows);
      if (!r.ok) return [`✗ ${file.name}: ${r.error}`];
      refreshPayRates();
      const noRate = parsed.rows.filter(x => x.rate == null).length;
      return [`✓ ${file.name}: ${r.count} pay rates saved${r.removed ? `, ${r.removed} no longer on the list removed` : ''}${noRate ? ` (${noRate} with no rate)` : ''}.`];
    } catch (err) {
      return [`✗ ${file.name}: ${err.message}`];
    }
  }, [currentUser, refreshPayRates]);

  // My Numbers for the current pay period, loaded once per login so Tilly
  // can answer "how am I doing" (the tab itself fetches its own ranges).
  const [myNumbersSummary, setMyNumbersSummary] = useState(null);
  useEffect(() => {
    if (!currentUser?.token || presenting) { setMyNumbersSummary(null); return; }
    const today = localTodayISO();
    const period = payPeriodFor(today);
    const end = today < period.end ? today : period.end;
    myNumbers(currentUser.token, period.start, end).then(r => {
      if (!r.ok) return;
      setMyNumbersSummary({ period, end, name: r.name, peers: r.peers, reputation: r.reputation || null, ...buildMyNumbers({ history: r.history, weeklyHistory: r.weeklyHistory, tips: r.tips, start: period.start, end }) });
    });
  }, [currentUser, presenting]);

  // Who leadership is looking at on the Homepage card and My Numbers (null
  // = the top-TSTH person). Per-viewer convenience, kept in localStorage.
  const [payFocusName, setPayFocusNameState] = useState(() => { try { return window.localStorage.getItem('payFocusName') || null; } catch { return null; } });
  const setPayFocusName = useCallback(name => {
    setPayFocusNameState(name || null);
    if (isPresenting()) return; // a fake name must not replace the saved real pick
    try { if (name) window.localStorage.setItem('payFocusName', name); else window.localStorage.removeItem('payFocusName'); } catch { /* storage blocked */ }
  }, []);

  // Team TSTH for Tilly (DL/manager): this pay period's TSTH, bonus, tips
  // and pay for the people at their own stores, in the same shape as the
  // owner's pay tracker. Tips and rates come from api/_team-numbers.js.
  const [teamPayData, setTeamPayData] = useState(null);
  useEffect(() => {
    const role = currentUser?.role;
    if (!currentUser?.token || presenting || (role !== 'district_leader' && role !== 'manager')) { setTeamPayData(null); return; }
    const today = localTodayISO();
    const period = payPeriodFor(today);
    const end = today < period.end ? today : period.end;
    teamNumbers(currentUser.token, period.start, end).then(r => { if (r.ok) setTeamPayData({ period, end, tips: r.tips, rates: r.rates }); });
  }, [currentUser, presenting]);
  const teamPayTracker = useMemo(() => {
    if (!teamPayData) return null;
    const { period, end, tips, rates } = teamPayData;
    const rateFor = name => (rates[name] != null ? { rate: rates[name] } : null);
    const rows = buildPayRows({ history, weeklyHistory, tipsHistory: tips, start: period.start, end, rateFor });
    const days = Object.values(history || {}).filter(r => r.date >= period.start && r.date <= end && r.employees && Object.keys(r.employees).length).map(r => r.date).sort();
    return { period, through: days[days.length - 1] || null, rows, ratesLoaded: Object.keys(rates).length > 0, noRate: [], team: true };
  }, [teamPayData, history, weeklyHistory]);

  // Homepage pay tracker: leadership preview only (owner; made-up people and
  // pay while presenting). Current pay period
  // (1–15 / 16–end) through today; `through` is the last day with Sales-
  // Accrual or Attendance on file, so it's clear how fresh the numbers are.
  const payTracker = useMemo(() => {
    if (!currentUser || currentUser.role !== 'owner') return null;
    const src = presenterData || { history, weeklyHistory, tipsHistory, payRates, nameAliases };
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    // On the first day of a pay period (the 16th, or the 1st) nothing is on
    // file yet for it, so show the whole pay period that just ended (user,
    // 2026-11-16: "on the 16th show the 1st–15th").
    const current = payPeriodFor(today);
    const previous = today === current.start;
    const period = previous ? previousPayPeriod(today) : current;
    const end = previous ? period.end : (today < period.end ? today : period.end);
    const rateFor = src.payRates.length ? buildRateLookup(src.payRates, src.nameAliases) : null;
    const rows = buildPayRows({ history: src.history, weeklyHistory: src.weeklyHistory, tipsHistory: src.tipsHistory, start: period.start, end, rateFor });
    const days = Object.values(src.history || {}).filter(r => r.date >= period.start && r.date <= end && r.employees && Object.keys(r.employees).length).map(r => r.date).sort();
    const noRate = rateFor ? rows.filter(r => !r.rateMatched).map(r => `${r.name} (${r.store})`).sort() : [];
    // Leadership can pick anyone to show instead of the top TSTH person.
    const picked = payFocusName ? rows.find(r => normalizePersonName(r.name) === normalizePersonName(payFocusName)) : null;
    return { period, previous, through: days[days.length - 1] || null, top: picked || topTsthRow(rows), picked: !!picked, rows, ratesLoaded: !!rateFor, noRate };
  }, [currentUser, presenterData, history, weeklyHistory, tipsHistory, payRates, nameAliases, payFocusName]);

  // View as DL: the owner's data run through the same per-role filter the
  // server uses (src/scopeFilter.js), so every tab shows what that DL's own
  // login would get. Works on top of presenter mode's fakes when both are on.
  const viewScope = useMemo(() => {
    if (!viewAs || currentUser?.role !== 'owner') return null;
    const src = presenterData || { report, history, weeklyHistory, giftCardHistory, tipsHistory, payRates, nameAliases, goals, milestoneGoals, managers, reviews, focusStylists, salonChecks, worksheets, shiftHistory, apptHistory };
    const emp = { role: viewAs.role || 'district_leader', store_codes: viewAs.storeCodes };
    const f = (key, v) => filterPayload(key, v, emp);
    const hist = f('daily_history', src.history || {});
    const weekly = f('weekly_history', src.weeklyHistory || {});
    return {
      report: f('stylist_report', src.report), history: hist, weeklyHistory: weekly,
      giftCardHistory: f('gift_card_history_', src.giftCardHistory || {}),
      tipsHistory: {}, payRates: [], nameAliases: {}, leases: {}, lpData: null,
      goals: f('store_goals', src.goals), milestoneGoals: f('milestone_goals', src.milestoneGoals), managers: f('store_managers', src.managers),
      reviews: f('reviews', src.reviews), focusStylists: f('focus_stylists', src.focusStylists), salonChecks: f('salon_checks', src.salonChecks), worksheets: f('worksheets', src.worksheets || {}),
      shiftHistory: f('shift_history_', src.shiftHistory || {}),
      apptHistory: f('appt_history_', src.apptHistory || {}),
      fallbackEmployeesByStore: getEmployeesByStoreFromHistory(hist, weekly),
      // What a real DL gets from api/_team-numbers.js: tips for their stores
      // and pay rates (only their people are ever looked up).
      teamTips: filterDailyHistory(src.tipsHistory || {}, new Set(viewAs.storeCodes)),
      full: src,
    };
  }, [viewAs, currentUser, presenterData, report, history, weeklyHistory, giftCardHistory, tipsHistory, payRates, nameAliases, goals, milestoneGoals, managers, reviews, focusStylists, salonChecks, worksheets, shiftHistory, apptHistory]);
  // My Numbers in DL view: the DL's own lines, from every store (as the server does).
  const viewSelf = useMemo(() => {
    if (!viewScope) return null;
    const { full } = viewScope;
    const rate = (full.payRates || []).find(r => viewAs.employeeCode && String(r.emp_number ?? r.empNumber ?? '') === String(viewAs.employeeCode));
    return {
      names: [viewAs.name, ...(((full.nameAliases || {})[viewAs.employeeCode]) || [])],
      payRate: rate && rate.rate != null ? Number(rate.rate) : null,
      history: full.history || {}, weeklyHistory: full.weeklyHistory || {}, tipsHistory: full.tipsHistory || {},
    };
  }, [viewScope, viewAs]);
  // Tilly's PAY TRACKER line in DL view, same shape as teamPayTracker.
  const viewTeamPayTracker = useMemo(() => {
    if (!viewScope) return null;
    const today = localTodayISO();
    const period = payPeriodFor(today);
    const end = today < period.end ? today : period.end;
    const rateFor = (viewScope.full.payRates || []).length ? buildRateLookup(viewScope.full.payRates, viewScope.full.nameAliases) : null;
    const rows = buildPayRows({ history: viewScope.history, weeklyHistory: viewScope.weeklyHistory, tipsHistory: viewScope.teamTips, start: period.start, end, rateFor });
    const days = Object.values(viewScope.history || {}).filter(r => r.date >= period.start && r.date <= end && r.employees && Object.keys(r.employees).length).map(r => r.date).sort();
    return { period, through: days[days.length - 1] || null, rows, ratesLoaded: !!rateFor, noRate: [], team: true };
  }, [viewScope]);

  // 60 Day Stylists (src/sixtyDay.js): worked out only on the tabs that show
  // it; Tilly works it out on demand (sixtyForTilly).
  const sixtySource = () => {
    const base = viewScope || presenterData || { history, weeklyHistory, worksheets };
    const roster = presenterData ? presenterData.employeeRoster : employeeRoster;
    const signups = presenterData ? presenterData.hsaSignups : hsaSignups;
    if (!roster) return null;
    return buildSixtyDayData({ employeeRoster: roster, history: base.history, weeklyHistory: base.weeklyHistory, removed: sixtyRemoved, training: trainingStatusByName(events, signups, classKeyOf), combs: combFormsByName(base.worksheets) });
  };
  const needSixty = tab === '60 Day Stylists' || tab === 'Employees' || tab === 'Comb Coaching';
  const sixtyData = useMemo(() => (currentUser && needSixty ? sixtySource() : null),
    [currentUser, needSixty, viewScope, presenterData, history, weeklyHistory, worksheets, employeeRoster, hsaSignups, events, sixtyRemoved]);

  const handleViewAs = dl => {
    if (!currentUser || currentUser.role !== 'owner') return;
    if (dl) {
      setViewAs(setViewAsDl(currentUser, dl));
      setTab('Homepage');
      window.scrollTo(0, 0);
      showToast(`Viewing as ${dl.name} (${dl.role === 'manager' ? 'Manager' : 'District Leader'}). Nothing is saved while this is on.`);
    } else {
      setViewAsDl(currentUser, null);
      // Reload so anything typed while viewing (memory only, never saved) is discarded.
      window.location.reload();
    }
  };

  const handleTogglePresenter = on => {
    if (!currentUser || currentUser.role !== 'owner') return;
    if (on) {
      setPresenterMode(currentUser, true);
      setPresenting(true);
      setTab('Homepage');
      showToast('Presenter mode is on — every number and name is made up, and nothing is saved.');
    } else {
      if (!window.confirm('Turn off presenter mode and show your real data?')) return;
      setPresenterMode(currentUser, false);
      // Reload so anything typed/imported while presenting (kept in memory
      // only, never saved) is thrown away and real data comes straight
      // from Supabase again.
      window.location.reload();
    }
  };

  if (!currentUser) return <LoginScreen onLoggedIn={handleLoggedIn} />;
  if (loading) return <div className="app-loading"><div className="spinner large" /></div>;

  // View as DL: `u` is who the screen is for. Role checks below use it;
  // the real session (token, favorites) stays the owner's.
  const viewing = !!viewScope;
  const u = viewing ? { ...currentUser, role: viewAs.role || 'district_leader', name: viewAs.name, store_codes: viewAs.storeCodes } : currentUser;
  const viewRoleShort = viewing && viewAs.role === 'manager' ? 'Manager' : 'DL';
  // Focus Stylist: DLs pick and see their own; leadership (owner) sees everyone.
  const canFocus = u.role === 'owner' || u.role === 'district_leader';
  // Shear Check: same roles as Focus Stylist.
  const canSalonCheck = canFocus;
  // Managers can look at both tabs, read-only. Shear Check: their own store's
  // full results since 2026-12-31 (user; it was scores only), but only DLs
  // and leadership fill one out.
  const canSeeFocus = canFocus || u.role === 'manager';
  const canSeeSalonScores = canSalonCheck || u.role === 'manager';
  // Worksheets: managers fill out and read their own store's (user, 2026-12-28).
  const canWorksheets = canSalonCheck || u.role === 'manager';
  // The DL tab (every DL group side by side) is owner-only (user, 2026-11-10).
  // Focus Stores is leadership-only (owner role), like Leases.
  const visibleTabs = TABS.filter(t => (t !== "Tillie's Nest" || nestVisible(u.role)) && (t !== 'Focus Stores' || u.role === 'owner') && (t !== 'DL' || u.role === 'owner') && (t !== 'Setup' || u.role === 'owner') && (t !== 'Goals' || u.role !== 'employee') && (t !== 'Budgets' || u.role !== 'employee') && (t !== 'Leases' || u.role === 'owner') && (t !== 'Gift Cards' || u.role === 'owner' || u.role === 'district_leader') && (t !== 'Loss Prevention' || u.role === 'owner') && (t !== 'Utilities' || (u.role === 'owner' && !presenting)) && (t !== 'Coupons' || u.role === 'owner') && (t !== 'Focus Stylist' || canSeeFocus) && (t !== 'Shear Check' || canSeeSalonScores) && (t !== 'Worksheets' || canWorksheets) && (t !== 'Comb Coaching' || canSalonCheck) && (t !== 'Team TSTH' || u.role === 'owner' || u.role === 'district_leader' || u.role === 'manager') && (t !== 'Scheduling' || u.role === 'owner' || u.role === 'district_leader' || u.role === 'manager'));
  // A live weekly Stylist Report upload is no longer the only way to power
  // these tabs — Sales-Accrual + Attendance historical imports feed the
  // exact same tables via each tab's own current-month fallback (see
  // getCurrentMonthRange). Only actually block on "nothing at all yet".
  const hasHistoricalData = Object.keys(history || {}).length > 0 || Object.keys(weeklyHistory || {}).length > 0;
  const needsReport = !report && !hasHistoricalData && (historyStatus === 'done' || historyStatus === 'error') && tab !== 'Setup' && tab !== 'Reviews' && tab !== 'Weekly' && tab !== 'Homepage' && tab !== 'My Numbers' && tab !== 'News' && tab !== 'HSA' && tab !== 'Goals' && tab !== 'Leases' && tab !== 'Gift Cards' && tab !== 'Loss Prevention' && tab !== 'Utilities' && tab !== 'Coupons' && tab !== 'Focus Stylist' && tab !== 'Shear Check' && tab !== 'Worksheets' && tab !== 'Comb Coaching' && tab !== '60 Day Stylists' && tab !== 'Focus Stores' && tab !== 'Scheduling';

  const d = viewing ? { ...viewScope, news: presenterData ? presenterData.news : news, employeeRoster: presenterData ? presenterData.employeeRoster : employeeRoster, reviewNotes: presenterData ? presenterData.reviewNotes : reviewNotes, goldCombs: presenterData ? presenterData.goldCombs : goldCombs, hsaSignups: presenterData ? presenterData.hsaSignups : hsaSignups, newsReads: presenterData ? presenterData.newsReads : newsReads, pointsSummary: presenterData ? presenterData.pointsSummary : pointsSummary }
    : presenterData
    ? { ...presenterData, fallbackEmployeesByStore: presenterFallbackEmployees }
    : { news, tipsHistory, payRates, nameAliases, report, history, weeklyHistory, giftCardHistory, goals, milestoneGoals, managers, employeeRoster, reviews, reviewNotes, goldCombs, leases, hsaSignups, newsReads, pointsSummary, focusStylists, salonChecks, worksheets, focusStores, shiftHistory, apptHistory, fallbackEmployeesByStore };
  const shownUserName = presenting ? fakePersonName(u.name) : u.name;
  // Scheduling tab + Tilly: each store-day's sales (service + retail).
  const schedSalesFor = (() => {
    const m = new Map();
    Object.values(d.history || {}).forEach(r => { if (r && r.code && r.date) m.set(`${r.code}|${r.date}`, (r.service || 0) + (r.retail || 0)); });
    return (code, date) => m.get(`${code}|${date}`) || 0;
  })();
  // Haircuts per store-day, for lost guests per 100 cuts.
  const schedCutsFor = (() => {
    const m = new Map();
    Object.values(d.history || {}).forEach(r => { if (r && r.code && r.date) m.set(`${r.code}|${r.date}`, r.haircuts || 0); });
    return (code, date) => m.get(`${code}|${date}`) || 0;
  })();
  // Hours worked per store-day (Attendance, in the daily history), for
  // last year's staffing on the same day.
  const schedHoursFor = (() => {
    const m = new Map();
    Object.values(d.history || {}).forEach(r => { if (r && r.code && r.date) m.set(`${r.code}|${r.date}`, r.hours || 0); });
    return (code, date) => m.get(`${code}|${date}`) || 0;
  })();
  const schedStoreName = code => STORE_CODE_TO_NAME[code] || `Store ${code}`;
  const canSchedule = u.role === 'owner' || u.role === 'district_leader' || u.role === 'manager';
  const schedTilly = () => {
    if (!canSchedule) return '';
    // Latest day worked, not the last date stored (a schedule ahead adds
    // future dates with no hours).
    const latest = lastWorkedDate(d.shiftHistory);
    if (!latest) return '';
    const dt = new Date(`${latest}T12:00:00`); dt.setDate(dt.getDate() - 27);
    const start = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    // Lost guests (Appointments report) for any file overlapping the same 4
    // weeks: first by weekday so no cuts are suggested on days losing guests,
    // then again against the schedule result.
    const lost = d.apptHistory ? lostForSchedules(analyzeAppointments({ apptHistory: d.apptHistory, start, end: latest, cutsFor: schedCutsFor })) : null;
    const sched = analyzeSchedules({ shiftHistory: d.shiftHistory, start, end: latest, salesFor: schedSalesFor, lost });
    const appt = d.apptHistory ? analyzeAppointments({ apptHistory: d.apptHistory, start, end: latest, cutsFor: schedCutsFor, sched, shiftHistory: d.shiftHistory }) : null;
    // The Scheduling tab's two tips per store, for the next 2 weeks
    // (holiday-aware from last year's cuts).
    const now = new Date();
    const iso = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    const today = iso(now);
    const two = new Date(now); two.setDate(two.getDate() + 13);
    const lostFor = (s, e) => (d.apptHistory ? lostForSchedules(analyzeAppointments({ apptHistory: d.apptHistory, start: s, end: e, cutsFor: schedCutsFor })) : null);
    const plan = planSchedules({ shiftHistory: d.shiftHistory, rangeStart: today, rangeEnd: iso(two), salesFor: schedSalesFor, cutsFor: schedCutsFor, hoursFor: schedHoursFor, lostFor, today });
    return schedulingContext(sched, schedStoreName, plan) + appointmentsContext(appt, schedStoreName)
      + bookedContext({ shiftHistory: d.shiftHistory, apptHistory: d.apptHistory, start: today, end: iso(two), today, storeName: schedStoreName });
  };
  const focusNames = currentFocusNames(d.focusStylists);
  const hundredStarts = hundredDayStarts(d.employeeRoster, presenting ? {} : sixtyRemoved);
  const sixtyKeys = new Set((sixtyData?.rows || []).map(r => r.key));
  const sixtyForTilly = () => { const data = sixtyData || sixtySource(); return data ? sixtyDayContext(data) : ''; };
  // Presenter mode hides the real review text; View as shows that person's stores.
  // Real customers, so nothing in Presenter Mode; View as follows that person's rules.
  const shownContactForms = presenting ? [] : viewing ? contactUsFor(contactForms, u) : contactForms;
  const shownCombRequests = presenting ? [] : viewing ? combRequests.filter(r => u.role === 'owner' || (u.store_codes || []).map(String).includes(r.code)) : combRequests;
  const combTilly = () => { const data = sixtyData || sixtySource(); return combContext(d.worksheets, new Set((data?.rows || []).map(r => r.key))) + combRequestContext(shownCombRequests, d.worksheets) + contactUsContext(shownContactForms); };
  // Gold Combs from the Reviews tab, for the Comb Coaching tab's shout-outs.
  const goldCombList = tab === 'Comb Coaching' ? (d.reviews?.reviews || []).filter(r => d.goldCombs?.[reviewKey(r)]).map(r => {
    const name = STORE_CODE_TO_NAME[r.code] || `Store ${r.code}`;
    return { key: reviewKey(r), store: name, date: (r.postedAt || '').slice(0, 10), text: r.message || '', stylist: detectEmployeeMention(r.message, (d.fallbackEmployeesByStore || {})[r.code]) };
  }).sort((a, b) => b.date.localeCompare(a.date)) : [];

  return (
    <FocusNamesContext.Provider value={focusNames}>
    <HundredDayContext.Provider value={hundredStarts}>
    <div className="app">
      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
      {idleWarning && <div className="toast toast-error">You've been idle — you'll be signed out in under a minute. Move the mouse or tap anywhere to stay signed in.</div>}
      {celebrate && <GoldCombCelebration />}
      <BackToTop />

      <header className="app-header">
        <div className="header-center">
          <img src={supercutsWordmarkWhite} alt="Supercuts" className="header-logo-img" />
          <DataFeedbackButton open={feedbackOpen} onToggle={() => { setFeedbackOpen(v => !v); window.scrollTo(0, 0); }} />
        </div>
        <div className="header-right">
          {viewing && <button className="presenter-pill view-as-pill" onClick={() => handleViewAs(null)} title={`You're seeing the site as this ${viewRoleShort === 'Manager' ? 'Manager' : 'District Leader'} would. Click to go back to your own view.`}>👁 Viewing as {shownUserName} ({viewRoleShort}) · Exit</button>}
          {presenting && <button className="presenter-pill" onClick={() => handleTogglePresenter(false)} title="Presenter mode is on — made-up data. Click to turn off.">🎭 Presenter</button>}
          {currentUser.role === 'owner' && <HeaderViewAs token={currentUser.token} viewing={viewing ? viewAs : null} onViewAs={handleViewAs} />}
          <span className="header-user">{shownUserName} · {ROLE_LABELS[u.role] || u.role}</span>
          <button className="btn-ghost" onClick={handleLogout}>Log Out</button>
        </div>
      </header>

      <TutorialButton onClick={() => setTutorialAgain(true)} />
      <Popups tab={tab} role={u.role} name={shownUserName} token={currentUser.token} id={currentUser.id || currentUser.name}
        auto={currentUser.role !== 'owner' && !viewing && !presenting} reviews={myNumbersSummary?.reputation?.reviews || null}
        storeName={code => STORE_CODE_TO_NAME[code] || `Store ${code}`} again={tutorialAgain} onAgainDone={() => setTutorialAgain(false)} />

      <TabMenu key={currentUser.token} userKey={currentUser.name} token={currentUser.token} tabs={visibleTabs} tab={tab} onPick={setTab} onSaveError={msg => showToast(`Couldn't save your favorite tabs (${msg})`, 'error')}
        links={u.role === 'owner' || u.role === 'district_leader' ? [{ label: 'Recruitment Tracker', href: 'https://lauren4robins-crypto.github.io/sc-gc-recruit/' }] : []} />
      <main className="app-main" key={`${presenting ? 'main-presenting' : 'main-live'}-${viewing ? viewAs.name : ''}`}>
        {(historyStatus === 'loading' || historyStatus === 'recent' || !reviewsLoaded) && (
          <div className="bg-load-note" role="status">
            <span className="spinner small" />
            {historyStatus === 'loading' ? 'Loading sales history… numbers will fill in shortly.' : historyStatus === 'recent' ? 'Loading older sales history… recent weeks are ready; year-over-year and older dates are still filling in.' : 'Loading reviews…'}
          </div>
        )}
        <DataFeedbackBar open={feedbackOpen} setOpen={setFeedbackOpen} token={currentUser.token} tab={tab} viewingAs={viewing ? `${viewAs.name} (${viewRoleShort})` : ''}
          disabledNote={presenting ? 'Turned off in Presenter Mode.' : viewing ? 'Turned off while viewing as someone else (nothing is sent). Exit View as to send one.' : null} />
        {needsReport && <div className="empty-state"><p className="empty-title">No data yet</p><p>Go to the Setup tab and either upload this week's Stylist Report, or run a Sales-Accrual/Attendance historical import.</p></div>}
        {tab === 'Homepage' && (
          <HomepageTab report={d.report} history={d.history} weeklyHistory={d.weeklyHistory} fallbackEmployeesByStore={d.fallbackEmployeesByStore} news={d.news} events={events} reviews={d.reviews} onOpenNews={handleOpenNews}
            canPost={u.role === 'owner' && !presenting} onAddNews={handleAddNews} onAddEvent={handleAddEvent}
            newsGroups={newsGroups} onImageError={msg => showToast(msg, 'error')}
            rankToken={!viewing && (u.role === 'manager' || u.role === 'district_leader') ? currentUser.token : null} rankRole={u.role}
            payTracker={viewing ? null : payTracker} onPayPick={setPayFocusName} payFocusName={payFocusName}
            userName={shownUserName}
            maintenance={{
              token: currentUser.token, role: u.role, storeCodes: u.store_codes,
              disabledNote: presenting ? 'Turned off in Presenter Mode.' : viewing ? 'Turned off while viewing as someone else.' : null,
            }}
          />
        )}
        {tab === 'Scheduling' && canSchedule && <SchedulingTab shiftHistory={d.shiftHistory} loadedMonths={shiftMonths} onNeedMonths={months => loadShiftMonths(months, currentUser.token)} loading={shiftLoading} salesFor={schedSalesFor} cutsFor={schedCutsFor} hoursFor={schedHoursFor} apptHistory={d.apptHistory || null} storeName={schedStoreName} dlFor={u.role === 'owner' ? code => getLeaderForStoreCode(code)?.leaderName || null : null} />}
        {tab === 'Team TSTH' && <TeamTsthTab token={currentUser.token} role={u.role} history={d.history} weeklyHistory={d.weeklyHistory} tipsHistory={viewing ? viewScope.teamTips : d.tipsHistory} payRates={viewing ? viewScope.full.payRates : d.payRates} nameAliases={viewing ? viewScope.full.nameAliases : d.nameAliases} localData={viewing} />}
        {tab === 'My Numbers' && <MyNumbersTab token={currentUser.token} userName={shownUserName} userRole={u.role} presenting={presenting} isOwner={u.role === 'owner'} history={d.history} weeklyHistory={d.weeklyHistory} tipsHistory={d.tipsHistory} payRates={d.payRates} nameAliases={d.nameAliases} payFocusName={payFocusName} onPayPick={setPayFocusName} localSelf={viewSelf} reviews={presenting ? null : (d.reviews?.reviews || null)} apptStaff={presenting ? null : (lpData.apptstaff || null)} />}
        {tab === 'News' && (
          <NewsTab news={d.news} newsGroups={newsGroups} openNews={openNews} onConsumeOpenNews={handleConsumeOpenNews} currentUser={u} newsReads={d.newsReads} onSignOff={handleSignOffNews} />
        )}
        {tab === 'HSA' && (
          <HsaTab events={events} hsaSignups={d.hsaSignups} currentUser={u} onSignUp={handleHsaSignUp} onRemoveSignup={handleRemoveHsaSignup} onEditSignup={handleEditHsaSignup} onAddClass={handleAddHsaClass} onEditClass={handleEditHsaClass} onDeleteClass={handleDeleteEvent} />
        )}
        {!needsReport && tab === 'Overview' && (report || hasHistoricalData) && (
          <OverviewTab report={d.report} history={d.history} weeklyHistory={d.weeklyHistory} dateRange={dateRange} onDateRangeChange={setDateRange} selected={selectedMetric} onSelect={setSelectedMetric} query={queries.Overview} onQuery={v => setQuery('Overview', v)} managers={d.managers} isOwner={u.role === 'owner'} goals={d.goals} giftCardHistory={u.role === 'owner' ? d.giftCardHistory : null} rankToken={!viewing && u.role === 'manager' ? currentUser.token : null}
            focusStylists={d.focusStylists} onSaveFocus={canFocus ? handleSaveFocus : null}
            reviews={d.reviews} salonChecks={d.salonChecks}
            goalGiftCards={u.role === 'owner' || u.role === 'district_leader' ? d.giftCardHistory : null}
            snapshotShow={{
              tabs: visibleTabs,
              team: visibleTabs.includes('Team TSTH'),
              giftCards: u.role === 'owner' || u.role === 'district_leader',
              coaching: canFocus,
              budgets: visibleTabs.includes('Budgets'),
            }}
            onGoTab={t => { setTab(t); window.scrollTo(0, 0); }}
            onStartVisit={canSalonCheck ? startVisit : null} />
        )}
        {tab === 'Focus Stylist' && canSeeFocus && (
          <FocusStylistTab focusStylists={d.focusStylists} history={d.history} weeklyHistory={d.weeklyHistory} onSaveFocus={handleSaveFocus} isOwner={u.role === 'owner'} readOnly={!canFocus} />
        )}
        {tab === 'Shear Check' && !canSalonCheck && canSeeSalonScores && (
          <ShearCheckTab canFill={false}
            stores={pickerStores(d.report, d.fallbackEmployeesByStore).sort((a, b) => a.name.localeCompare(b.name))}
            salonChecks={d.salonChecks} canPhotos={!presenting} token={currentUser.token} />
        )}
        {tab === 'Shear Check' && canSalonCheck && (
          <ShearCheckTab startCode={visitStart?.tab === 'Shear Check' ? visitStart.code : null}
            stores={pickerStores(d.report, d.fallbackEmployeesByStore).sort((a, b) => a.name.localeCompare(b.name))}
            salonChecks={d.salonChecks} questions={salonQuestions} managers={d.managers}
            onSave={handleSaveSalonCheck} onEmail={handleEmailSalonCheck} onDelete={handleDeleteSalonCheck}
            onChangeQuestion={handleChangeSalonQuestion} canEditQuestions={u.role === 'owner' && !presenting}
            canPhotos={!presenting} token={currentUser.token} notify={showToast}
            isOwner={u.role === 'owner'} userName={u.name} />
        )}
        {tab === 'Worksheets' && canWorksheets && (
          <WorksheetsTab ownOnly={u.role === 'manager'}
            groups={groupStoresByLeader(pickerStores(d.report, d.fallbackEmployeesByStore).sort((a, b) => a.name.localeCompare(b.name)))}
            worksheets={d.worksheets || {}} history={d.history} weeklyHistory={d.weeklyHistory} goals={d.goals} managers={d.managers}
            reviews={d.reviews?.reviews || null} goalForRange={goalForRange}
            onSave={handleSaveWorksheet} onEmail={handleEmailWorksheet} onDelete={handleDeleteWorksheet}
            notify={showToast} isOwner={u.role === 'owner'} userName={u.name}
            start={visitStart?.tab === 'Worksheets' ? visitStart : null}
            salonChecks={d.salonChecks} canPhotos={!presenting} token={currentUser.token} shearResultsOnly={!canSalonCheck}
            renderShearCheck={() => (
              <ShearCheckTab embedded canFill={canSalonCheck}
                stores={pickerStores(d.report, d.fallbackEmployeesByStore).sort((a, b) => a.name.localeCompare(b.name))}
                salonChecks={d.salonChecks} questions={salonQuestions} managers={d.managers}
                onSave={handleSaveSalonCheck} onEmail={handleEmailSalonCheck} onDelete={handleDeleteSalonCheck}
                onChangeQuestion={handleChangeSalonQuestion} canEditQuestions={u.role === 'owner' && !presenting}
                canPhotos={!presenting} token={currentUser.token} notify={showToast}
                isOwner={u.role === 'owner'} userName={u.name} />
            )} />
        )}
        {tab === 'Comb Coaching' && canSalonCheck && (
          <CombTab
            groups={groupStoresByLeader(pickerStores(d.report, d.fallbackEmployeesByStore).sort((a, b) => a.name.localeCompare(b.name)))}
            worksheets={d.worksheets || {}} history={d.history} weeklyHistory={d.weeklyHistory} goals={d.goals} managers={d.managers}
            reviews={d.reviews?.reviews || null} goalForRange={goalForRange}
            onSave={handleSaveWorksheet} onEmail={handleEmailWorksheet} onDelete={handleDeleteWorksheet}
            notify={showToast} isOwner={u.role === 'owner'} userName={u.name}
            canPhotos={!presenting} token={currentUser.token}
            sixtyKeys={sixtyKeys} goldCombList={goldCombList} combRequests={shownCombRequests}
            start={visitStart?.tab === 'Comb Coaching' ? visitStart : null} onStartUsed={() => setVisitStart(null)} />
        )}
        {!needsReport && tab === 'Employees' && (report || hasHistoricalData) && (
          <EmployeesTab report={d.report} history={d.history} weeklyHistory={d.weeklyHistory} dateRange={dateRange} onDateRangeChange={setDateRange} query={queries.Employees} onQuery={v => setQuery('Employees', v)} managers={d.managers} employeeRoster={d.employeeRoster}
            sixty={sixtyData ? { count: sixtyData.rows.length, noClass: sixtyData.rows.filter(r => !r.training).length } : null} onGoSixty={() => { setTab('60 Day Stylists'); window.scrollTo(0, 0); }} />
        )}
        {tab === '60 Day Stylists' && (
          <SixtyDayTab data={sixtyData} hasRoster={!!d.employeeRoster} presenting={presenting || viewing}
            canRemove={u.role === 'owner'} onRemove={handleRemoveSixty} onRestore={handleRestoreSixty}
            canComb={canSalonCheck} onStartComb={startComb} />
        )}
        {!needsReport && tab === 'Retail' && (report || hasHistoricalData) && (
          <StoreMetricTab
            report={d.report} query={queries.Retail} onQuery={v => setQuery('Retail', v)}
            title="Retail" metricA={{ key: 'retail', label: 'Retail', fmt: fmt$ }} metricB={{ key: 'rpc', label: 'RPC', fmt: fmtNum }}
            goalType="retailGoal" goalLabel="Retail" goals={d.goals}
            extraGoal={{ type: 'bottleGoal', metricKey: 'bottles', label: 'Bottles', fmt: fmtInt }}
            history={d.history} weeklyHistory={d.weeklyHistory} dateRange={dateRange} onDateRangeChange={setDateRange}
            managers={d.managers} isOwner={u.role === 'owner'}
            showProducts
          />
        )}
        {!needsReport && tab === 'Color Sales' && (report || hasHistoricalData) && (
          <StoreMetricTab
            report={d.report} query={queries['Color Sales']} onQuery={v => setQuery('Color Sales', v)}
            title="Color Sales" metricA={{ key: 'colorSales', label: 'Color Sales', fmt: fmt$ }} metricB={{ key: 'cpc', label: 'CPC', fmt: fmtNum }}
            goalType="colorGoal" goals={d.goals}
            attachMetric={{ rowKey: 'retailAttachPct', actualField: 'retailAttach', goalField: 'retailAttachGoal', label: 'Retail Attach %' }}
            history={d.history} weeklyHistory={d.weeklyHistory} dateRange={dateRange} onDateRangeChange={setDateRange}
            isOwner={u.role === 'owner'}
            showPrevMonthColor
            managers={d.managers}
          />
        )}
        {!needsReport && tab === 'Signature Service' && (report || hasHistoricalData) && (
          <StoreMetricTab
            report={d.report} query={queries['Signature Service']} onQuery={v => setQuery('Signature Service', v)}
            title="Signature Service" metricA={{ key: 'signatureS', label: 'Signature Service', fmt: fmt$ }} metricB={{ key: 'signatureSCount', label: 'SS Count', fmt: fmtInt }}
            goalType="signatureSGoal" goals={d.goals} goalMetricKey="signatureSCount" goalFmt={fmtInt}
            attachMetric={{ rowKey: 'signatureAttachPct', label: 'Retail Attach %' }}
            history={d.history} weeklyHistory={d.weeklyHistory} dateRange={dateRange} onDateRangeChange={setDateRange}
            managers={d.managers} isOwner={u.role === 'owner'}
          />
        )}
        {tab === 'Gift Cards' && (u.role === 'owner' || u.role === 'district_leader') && (
          <GiftCardsTab
            giftCardHistory={d.giftCardHistory} goals={d.goals} isOwner={u.role === 'owner'}
            query={queries['Gift Cards']} onQuery={v => setQuery('Gift Cards', v)}
            dateRange={dateRange} onDateRangeChange={setDateRange}
            onGoToUpload={() => { setTab('Setup'); setSetupSection('history'); }}
          />
        )}
        {tab === 'Coupons' && u.role === 'owner' && <CouponsTab token={currentUser.token} />}
        {tab === 'Utilities' && u.role === 'owner' && !presenting && (
          <UtilitiesTab util={utilData} status={lpStatus} onSaveSettings={settings => {
            const before = utilData.settings;
            setUtilData(prev => ({ ...prev, settings }));
            lpSave(currentUser.token, UTIL_SETTINGS_KEY, settings).then(r => {
              if (r.ok) { showToast('Saved.'); return; }
              setUtilData(prev => ({ ...prev, settings: before }));
              showToast(`Couldn't save (${r.error}). Please try again.`, 'error');
            });
          }} />
        )}
        {tab === 'Loss Prevention' && u.role === 'owner' && (
          <LossPreventionTab
            lpData={d.lpData || lpData} lpStatus={lpStatus} onImportRegister={handleImportLpRegister}
            history={d.history} weeklyHistory={d.weeklyHistory}
            onGoToHistoryImport={() => { setTab('Setup'); setSetupSection('history'); }}
          />
        )}
        {!needsReport && tab === 'Budgets' && (report || hasHistoricalData) && (
          <BudgetsTab
            query={queries.Budgets} onQuery={v => setQuery('Budgets', v)}
            history={d.history} weeklyHistory={d.weeklyHistory}
            isOwner={u.role === 'owner'} storeOnly={u.role === 'manager'}
          />
        )}
        {tab === 'Goals' && (
          <GoalsTab report={d.report} goals={d.goals} isOwner={u.role === 'owner'} canSeeGiftCards={u.role === 'owner' || u.role === 'district_leader'} readOnly={u.role !== 'owner' && u.role !== 'district_leader'} onSaveGoal={handleSaveGoal} onApplySalesGoals={handleApplySalesGoals} milestoneGoals={d.milestoneGoals} onSaveMilestoneGoal={handleSaveMilestoneGoal} onFinalize={handleFinalizeGoals} fallbackEmployeesByStore={d.fallbackEmployeesByStore} history={d.history} weeklyHistory={d.weeklyHistory} />
        )}
        {tab === 'Focus Stores' && u.role === 'owner' && (
          <FocusStoresTab
            focusStores={d.focusStores} goals={d.goals} monthSales={focusMonthSales} throughISO={getCurrentMonthRange().end}
            storeNames={STORE_CODE_TO_NAME} dlFor={code => getLeaderForStoreCode(code)?.leaderName || null}
            userName={currentUser.name} readOnly={presenting} showName={presenting ? fakePersonName : (n => n)}
            onPatch={handleSaveFocusStores}
          />
        )}
        {tab === 'Leases' && (
          <LeasesTab
            leases={d.leases} token={currentUser.token} onSaveLease={handleSaveLease}
            onBulkSaveLeaseUpdates={handleBulkSaveLeaseUpdates} onDeleteLeaseFile={handleDeleteLeaseFile}
            onViewFile={handleViewLeaseFile} showToast={showToast}
          />
        )}
        {!needsReport && tab === 'DL' && (report || hasHistoricalData) && (
          <DLTab report={d.report} query={queries.DL} onQuery={v => setQuery('DL', v)} history={d.history} weeklyHistory={d.weeklyHistory} dateRange={dateRange} onDateRangeChange={setDateRange} managers={d.managers} milestoneGoals={d.milestoneGoals} focusStylists={d.focusStylists} onSaveFocus={canFocus ? handleSaveFocus : null} />
        )}
        {tab === 'Reviews' && (
          <ReviewsTab
            report={d.report} fallbackEmployeesByStore={d.fallbackEmployeesByStore} reviews={d.reviews} query={queries.Reviews} onQuery={v => setQuery('Reviews', v)}
            reviewNotes={d.reviewNotes} onAddReviewNote={handleAddReviewNote}
            goldCombs={d.goldCombs} onToggleGoldComb={handleToggleGoldComb}
            currentUser={u} contactForms={shownContactForms}
          />
        )}
        {tab === 'Weekly' && (
          <WeeklyTab dailyHistory={d.history} weeklyHistory={d.weeklyHistory} />
        )}
        {tab === "Tillie's Nest" && nestVisible(u.role) && (
          <TilliesNestTab token={currentUser.token} showToast={showToast} />
        )}
        {tab === 'Setup' && (
          <SetupTab
            pushToken={currentUser.token}
            configured={isConfigured()} section={setupSection} onSection={setSetupSection}
            managersProps={{ report: d.report, employeesByStore: d.fallbackEmployeesByStore, managers: d.managers, onSaveManager: handleSaveManager, onImportManagers: handleImportManagers }}
            milestoneGoalsProps={{ report: d.report, employeesByStore: d.fallbackEmployeesByStore, milestoneGoals: d.milestoneGoals, onSaveMilestoneGoal: handleSaveMilestoneGoal, onImportMilestoneGoals: handleImportMilestoneGoals }}
            homepageAdminProps={{
              news: d.news, events, newsGroups, newsReads: d.newsReads,
              onAddNews: handleAddNews, onUpdateNews: handleUpdateNews, onDeleteNews: handleDeleteNews,
              onAddEvent: handleAddEvent, onUpdateEvent: handleUpdateEvent, onDeleteEvent: handleDeleteEvent,
              onRenameNewsGroup: handleRenameNewsGroup, onDeleteNewsGroup: handleDeleteNewsGroup,
              onReorderNewsGroup: handleReorderNewsGroup, onSetNewsGroupColor: handleSetNewsGroupColor,
              onImageError: msg => showToast(msg, 'error'),
            }}
            historyProps={{ employeeRoster: d.employeeRoster, uploadingRoster, onRosterFile: u.role === 'owner' && !presenting ? handleRosterFile : null, history: d.history, onImportSalesBatch: handleImportSalesBatch, onImportAttendanceBatch: handleImportAttendanceBatch, onClearHistory: handleClearHistory, reviews: d.reviews, onImportReviewsBatch: handleImportReviewsBatch, giftCardHistory: d.giftCardHistory, onImportGiftCardBatch: handleImportGiftCardBatch, tipsHistory: d.tipsHistory, onImportTipsBatch: handleImportTipsBatch, onImportPayRates: handleImportPayRates, onImportAppointmentsBatch: u.role === 'owner' && !presenting ? handleUploadAppointments : null, payRatesInfo: { count: d.payRates.length, error: payRatesError, noRate: payTracker?.noRate || [] } }}
            uploadProps={{
              report: d.report, uploading, onFile: handleFile, onClear: handleClearAll,
              employeeRoster: d.employeeRoster, uploadingRoster, onRosterFile: handleRosterFile, onClearRoster: handleClearRoster,
              reviews: d.reviews, uploadingReviews, onReviewsFile: handleReviewsFile, onClearReviews: handleClearReviews,
            }}
            employeeAccessProps={{ token: currentUser.token, onRosterChanged: reconcileManagerTagsFromRoster }}
            rewardsProps={{ token: currentUser.token, showToast }}
            hsaProps={{
              classCount: events.filter(ev => ev.source === 'hsa').length,
              uploading: uploadingHsaSchedule, onFile: handleImportHsaSchedule, onClear: handleClearHsaSchedule,
            }}
            leaseAdminProps={{ leaseCount: Object.keys(d.leases).length, onClearAll: handleClearAllLeases }}
            presenterProps={{ presenting, onToggle: handleTogglePresenter, token: currentUser.token, onViewAs: handleViewAs }}
          />
        )}
      </main>
      <AccountFooter token={currentUser.token} canDelete={currentUser.role !== 'owner' && !viewing && !presenting}
        onDeleted={() => { showToast('Your login was deleted.'); handleLogout(); }} />
      {SHOW_TILLY &&<AIChatWidget key={`${presenting ? 'chat-presenting' : 'chat-live'}-${viewing ? viewAs.name : ''}`} report={d.report} fallbackEmployeesByStore={d.fallbackEmployeesByStore} history={d.history} weeklyHistory={d.weeklyHistory} goals={d.goals} reviews={d.reviews} employeeRoster={d.employeeRoster} reviewNotes={d.reviewNotes} goldCombs={d.goldCombs} managers={d.managers} milestoneGoals={d.milestoneGoals} news={d.news} events={events} points={d.pointsSummary} hsaSignups={d.hsaSignups} leases={u.role === 'owner' ? d.leases : null} newsReads={d.newsReads} giftCardHistory={u.role === 'owner' ? d.giftCardHistory : null} lpData={u.role === 'owner' ? (d.lpData || lpData) : null} focusStylists={d.focusStylists} salonChecks={d.salonChecks} salonQuestions={salonQuestions} worksheets={d.worksheets} payTracker={viewing ? viewTeamPayTracker : (payTracker || teamPayTracker)} myNumbersSummary={viewing ? null : myNumbersSummary} extraContext={u.role !== 'owner' ? () => [canSchedule ? schedTilly() : '', sixtyForTilly(), canSalonCheck ? combTilly() : '', canSalonCheck ? shearSummaryContext(salonCheckList(d.salonChecks), scDlName) : ''].filter(Boolean).join('\n\n') : () => [schedTilly(), sixtyForTilly(), combTilly(), shearSummaryContext(salonCheckList(d.salonChecks), scDlName), focusStoresContext(d.focusStores, d.goals, (code, mk) => focusMonthSales(mk)?.[code]?.sales || null, getCurrentMonthRange().end, code => STORE_CODE_TO_NAME[code] || `Store ${code}`), viewing ? '' : couponsContext(couponTilly), viewing ? '' : signageContext(screensTilly), viewing || presenting ? '' : utilitiesContext(utilData)].filter(Boolean).join('\n\n')} rankToken={!viewing && (u.role === 'manager' || u.role === 'district_leader') ? currentUser.token : null} />}
    </div>
    </HundredDayContext.Provider>
    </FocusNamesContext.Provider>
  );
}






