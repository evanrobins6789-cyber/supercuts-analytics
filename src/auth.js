// Client-side session storage + wrappers around the login/roster/scoped-data
// serverless endpoints. loadScoped/loadScopedByPrefix intentionally return
// the same { data, source, error } shape db.js's loadData/loadDataByPrefix
// already use, so App.js's existing load/error-handling code doesn't need a
// second pattern for the sensitive keys that go through this instead.

import { isWriteBlocked, isPresenting, PRESENTER_BLOCKED_ERROR, fakeServerResponse } from './presenter';

const SESSION_KEY = 'supercuts_session_v1';

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Returns true if the session was actually persisted. This can fail (quota
// exceeded — this app mirrors a lot of data into localStorage, including
// base64 images/PDFs from Homepage News, which can fill a browser's whole
// per-origin quota) without throwing, so a caller that ignores the return
// value would never know the session silently didn't survive a refresh.
export function setSession(session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); return true; } catch { return false; }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// Presenter mode: every write wrapper below goes through this instead of
// postJson, so nothing reaches the server while presenting.
function postWrite(url, body) {
  if (isWriteBlocked()) return Promise.resolve({ ok: false, error: PRESENTER_BLOCKED_ERROR });
  return postJson(url, body);
}

// Presenter mode: reads that components render directly get faked on the
// way back (names/phones/balances — see presenter.js fakeServerResponse).
async function postRead(kind, url, body) {
  const res = await postJson(url, body);
  // Only presenter mode fakes reads; DL view shows real data.
  return isPresenting() ? fakeServerResponse(kind, res) : res;
}

async function postJson(url, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch (err) {
    return { ok: false, error: 'Could not reach the server. Check your connection and try again.' };
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: json.error || `Request failed (${res.status})` };
  return { ok: true, ...json };
}

export function checkEligible({ phone }) {
  return postJson('/api/auth', { action: 'checkEligible', phone });
}

export function signUp({ phone, pin }) {
  return postJson('/api/auth', { action: 'signup', phone, pin });
}

export function logIn({ pin }) {
  return postJson('/api/auth', { action: 'login', pin });
}

export function deleteAccount(token, pin) {
  return postJson('/api/auth', { action: 'deleteAccount', token, pin });
}

export function logOut(token) {
  return postJson('/api/auth', { action: 'logout', token });
}

// Takes the token explicitly (from React state) instead of re-reading it via
// getSession() — the localStorage-backed session is a "remember me across a
// refresh" nicety, not the source of truth for the CURRENT page load. If
// that write silently failed (see setSession above), re-reading it here
// would wrongly treat an already-logged-in page as logged out and every
// scoped fetch would come back empty with no visible error.
export async function loadScoped(key, token) {
  if (!token) return { data: null, source: 'supabase', error: 'Not logged in' };
  const res = await postJson('/api/scoped-data', { token, key });
  if (!res.ok) return { data: null, source: 'supabase', error: res.error };
  return { data: res.data, source: 'supabase', error: null };
}

export async function loadScopedByPrefix(prefix, token) {
  if (!token) return { data: [], source: 'supabase', error: 'Not logged in' };
  const res = await postJson('/api/scoped-data', { token, prefix });
  if (!res.ok) return { data: [], source: 'supabase', error: res.error };
  return { data: res.data, source: 'supabase', error: null };
}

// Fast history loading: list the row keys (+ versions) the caller may see,
// then fetch just the ones needed (api/scoped-data.js `list` / `keys`).
export async function listScopedKeys(prefix, token) {
  if (!token) return { ok: false, error: 'Not logged in' };
  return postJson('/api/scoped-data', { token, prefix, list: true });
}
export async function loadScopedKeys(prefix, keys, token) {
  if (!token) return { ok: false, error: 'Not logged in' };
  return postJson('/api/scoped-data', { token, prefix, keys });
}

// Merge-in write for store_goals/store_managers/milestone_goals — `patch` is
// { [storeCode]: {...fields} } for just the store(s) being changed. The
// server reads the current full row, merges only these codes into it, and
// writes that back — never a full-row overwrite from the client's own
// (possibly role-scoped-down) local state. Returns the caller's own
// role-filtered view of the result, same shape as loadScoped.
export function saveScoped(token, key, patch) {
  return postWrite('/api/scoped-data', { token, key, patch });
}

// Owner-only Loss Prevention storage (api/loss-prevention.js).
export async function lpLoad(token) {
  // The server pages by size; gather every page.
  let rows = [];
  for (let after = null; ;) {
    const r = await postJson('/api/loss-prevention', { token, action: 'load', after });
    if (!r.ok) return r;
    rows = rows.concat(r.rows || []);
    if (!r.next) return { ok: true, rows };
    after = r.next;
  }
}
export function lpSave(token, key, payload) {
  return postWrite('/api/loss-prevention', { token, action: 'save', key, payload });
}

// Manager-only: the manager's store(s) plus the 5 stores ranked directly
// above and below, company-wide, for every Overview metric (api/store-rank.js).
export function storeRank(token, start, end) {
  return postJson('/api/store-rank', { token, start, end });
}

// Owner-only Supabase Storage access for lease documents (api/lease-files.js).
// Returns a signed upload URL/token for one file — the actual bytes go
// straight from the browser to Supabase Storage (via supabase-js's
// uploadToSignedUrl), never through this endpoint's request body.
export function leaseUploadUrl(token, storeCode, fileName) {
  return postWrite('/api/lease-files', { token, action: 'uploadUrl', storeCode, fileName });
}

// Short-lived (10 min) signed read URL for a stored lease document, since
// the bucket itself is private.
export function leaseViewUrl(token, path) {
  return postWrite('/api/lease-files', { token, action: 'viewUrl', path });
}

export function leaseDeleteFile(token, path) {
  return postWrite('/api/lease-files', { token, action: 'delete', path });
}

// Pulls a store's already-uploaded lease documents' text (free, local
// pdf-parse + regex — no AI/API cost) and looks for a commencement/
// expiration date near the right keywords — for real Leasecake exports
// whose filenames carry no dates, this is the only automated way to fill
// term dates short of hand-entry (see api/scan-lease-dates.js). `files` is
// that store's `record.files` array ({ path, name }). `storeName` isn't
// used server-side anymore but is harmless to keep passing.
export function scanLeaseDates(token, storeCode, storeName, files) {
  return postWrite('/api/scan-lease-dates', { token, storeCode, storeName, files });
}

export function rosterList(token) {
  return postRead('rosterList', '/api/roster', { action: 'list', token });
}

export function rosterUpload(token, rows) {
  return postWrite('/api/roster', { action: 'upload', token, rows });
}

export function rosterResetPin(token, id) {
  return postWrite('/api/roster', { action: 'resetPin', token, id });
}

export function rosterSetPin(token, id, pin) {
  return postWrite('/api/roster', { action: 'setPin', token, id, pin });
}

export function rosterUpdate(token, id, patch) {
  return postWrite('/api/roster', { action: 'update', token, id, ...patch });
}

export function rosterLoginCounts(token) {
  return postRead('loginCounts', '/api/roster', { action: 'loginCounts', token });
}

// Employee points / "Tillie's Nest" shop — thin wrappers over api/points.js,
// same postJson shape as the roster wrappers above.
// Leadership's "Finalize & email DLs" (Goals tab → api/_finalize-goals.js,
// served through /api/scoped-data to stay under the Hobby plan's 12-function
// limit). A write as far as presenter mode is concerned: it sends real email.
// "My Numbers": the logged-in person's own lines only (any role), split by
// store, for [start, end] (api/_my-numbers.js via /api/scoped-data).
export function myNumbers(token, start, end) {
  return postJson('/api/scoped-data', { action: 'my-numbers', token, start, end });
}

// "Team TSTH": tips + pay rates for the caller's own stores (DL/manager).
export function teamNumbers(token, start, end) {
  return postJson('/api/scoped-data', { action: 'team-numbers', token, start, end });
}

// Coupons tab (owner only): ad coupon numbers from the landing-page site,
// fetched by the server (api/_coupon-stats.js). No names in it, so presenter
// mode shows it as is.
export function couponStats(token, start, end) {
  return postJson('/api/scoped-data', { action: 'coupon-stats', token, start, end });
}

// Starred tabs, saved to the logged-in person's account (api/_tab-favorites.js).
// Saving isn't a presenter-mode write: it's a personal menu preference, not
// company data, so it uses postJson.
export function loadTabFavorites(token) {
  return postJson('/api/scoped-data', { action: 'tab-favorites-load', token });
}
export function saveTabFavorites(token, tabs) {
  return postJson('/api/scoped-data', { action: 'tab-favorites-save', token, tabs });
}

// Page tutorials and review shout-outs already seen (api/_popups.js). `add`:
// { tutorials: [tab names], shoutouts: [review keys] }.
export function loadPopupsSeen(token) {
  return postJson('/api/scoped-data', { action: 'popups-load', token });
}
export function markPopupsSeen(token, add) {
  return postJson('/api/scoped-data', { action: 'popups-seen', token, ...add });
}

// Homepage "Friends with Scissors" referral -> saved + emailed to leadership
// (api/_referrals.js). Blocked in presenter mode / View as.
export function sendReferral(token, fields) {
  return postWrite('/api/scoped-data', { ...fields, action: 'friend-referral', token });
}

// Reviews about a haircut that asked a DL for a comb form (api/_comb-requests.js).
export function loadContactUs(token) {
  return postJson('/api/scoped-data', { action: 'contact-us', token });
}

export function loadCombRequests(token) {
  return postJson('/api/scoped-data', { action: 'comb-requests', token });
}

// Homepage maintenance request -> saved + sent to the Google Sheet
// (api/_maintenance.js). Blocked in presenter mode like any other write.
export function sendMaintenanceRequest(token, storeCode, issue) {
  return postWrite('/api/scoped-data', { action: 'maintenance-request', token, storeCode, issue });
}

// "See an error in the data?" box (api/_feedback.js): saved + emailed to the
// owner. postWrite blocks it in presenter mode, like every other write, so
// a demo can't send a real email.
export function sendDataFeedback(token, message, tab, viewingAs) {
  return postWrite('/api/scoped-data', { action: 'data-feedback', token, message, tab, viewingAs });
}

// Owner-only hourly pay rates (api/_pay-rates.js, locked pay_rates table).
export function payRatesLoad(token) {
  return postJson('/api/scoped-data', { action: 'pay-rates-load', token });
}
export function payRatesUpload(token, rows) {
  return postWrite('/api/scoped-data', { action: 'pay-rates-upload', token, rows });
}

export function finalizeGoals(token, month, test) {
  return postWrite('/api/scoped-data', { action: 'finalize-goals', token, month, test: !!test });
}

export function pointsBalance(token) {
  return postRead('pointsBalance', '/api/points', { action: 'balance', token });
}

export function pointsAllBalances(token) {
  return postRead('pointsAllBalances', '/api/points', { action: 'allBalances', token });
}

export function pointsTransactions(token, employeeName) {
  return postRead('pointsTransactions', '/api/points', { action: 'transactions', token, employeeName });
}

export function pointsDeleteTransaction(token, id) {
  return postWrite('/api/points', { action: 'deleteTransaction', token, id });
}

export function pointsRedeem(token, rewardId) {
  return postWrite('/api/points', { action: 'redeem', token, rewardId });
}

export function pointsListRewards(token) {
  return postJson('/api/points', { action: 'listRewards', token });
}

export function pointsSaveReward(token, patch) {
  return postWrite('/api/points', { action: 'saveReward', token, ...patch });
}

export function pointsDeleteReward(token, id) {
  return postWrite('/api/points', { action: 'deleteReward', token, id });
}

export function pointsMarkFulfilled(token, id, fulfilled) {
  return postWrite('/api/points', { action: 'markFulfilled', token, id, fulfilled });
}

// Shear Check: email one saved salon visit to that store's DL (api/_salon-check.js).
// Shear Check: add or delete a checklist question (owner only). `change` is
// { op: 'add', sectionId, label } or { op: 'remove', itemId }.
export function changeSalonCheckQuestion(token, change) {
  return postWrite('/api/scoped-data', { action: 'salon-check-question', token, ...change });
}
// Shear Check section photos (private bucket, see api/_salon-check.js). Like
// the lease files, the bytes go straight to Storage on the signed upload URL.
// All three use postWrite, so presenter mode can't reach real photos.
export function salonCheckPhotoUploadUrl(token, code) {
  return postWrite('/api/scoped-data', { action: 'salon-check-photo', op: 'upload', token, code });
}
export function salonCheckPhotoUrls(token, code, paths) {
  return postWrite('/api/scoped-data', { action: 'salon-check-photo', op: 'view', token, code, paths });
}
export function salonCheckPhotoDelete(token, code, path) {
  return postWrite('/api/scoped-data', { action: 'salon-check-photo', op: 'delete', token, code, path });
}
// Worksheets tab: email one saved worksheet. to: 'exec' (Leadership) | 'dl' | 'manager' (api/_worksheets.js).
export function emailWorksheet(token, code, id, to = 'dl') {
  return postWrite('/api/scoped-data', { action: 'worksheet-email', token, code, id, to });
}
// to: 'exec' | 'dl' | 'manager' (api/_salon-check.js).
export function emailSalonCheck(token, code, id, to = 'dl') {
  return postWrite('/api/scoped-data', { action: 'salon-check-email', token, code, id, to });
}
