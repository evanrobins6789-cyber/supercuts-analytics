// Vercel serverless function — Node.js runtime.
// Server-enforced replacement for db.js's loadData/loadDataByPrefix, used
// only for the sensitive, store-scoped datasets (sales numbers, goals,
// reviews). Given a session token, it loads the employee's CURRENT role and
// store_codes fresh from the `employees` table (never trusts anything in
// the token itself) and filters the requested payload down to what that
// role is allowed to see before it ever leaves the server — unlike the rest
// of this app's data, which the client fetches directly from Supabase with
// the public anon key. An owner session gets everything, unfiltered.

import crypto from 'crypto';
import { createServiceClient, requireSession } from '../src/serverAuth.js';
import { filterPayload, isOwnerOnlyGoalField, FOCUS_ROLES, SALON_CHECK_ROLES, WORKSHEET_ROLES } from '../src/scopeFilter.js';
import { handleFinalizeGoals } from './_finalize-goals.js';
import { handleSalonCheckEmail, handleSalonCheckPhoto, handleSalonCheckQuestion, cleanSalonCheckPatch, removeDeletedVisitPhotos, removeDroppedWorksheetPhotos } from './_salon-check.js';
import { handleWorksheetEmail, cleanWorksheetPatch } from './_worksheets.js';
import { handleDataFeedback } from './_feedback.js';
import { handleMyNumbers } from './_my-numbers.js';
import { handleTeamNumbers } from './_team-numbers.js';
import { handlePayRates } from './_pay-rates.js';
import { handleTabFavorites } from './_tab-favorites.js';
import { handleReferral } from './_referrals.js';
import { handlePopups } from './_popups.js';
import { handleCombRequests } from './_comb-requests.js';
import { handleContactUs } from './_contact-us.js';
import { handleCouponStats } from './_coupon-stats.js';
import { handleMaintenanceRequest } from './_maintenance.js';
import { handleKv } from './_kv.js';
import { handlePush } from './_push.js';
import { handleScreens } from './_screens.js';

const SENSITIVE_KEYS = new Set(['stylist_report', 'reviews', 'store_goals', 'store_managers', 'milestone_goals', 'daily_history', 'weekly_history', 'store_leases', 'focus_stylists', 'salon_checks', 'salon_check_questions', 'employee_name_aliases', 'focus_stores', 'worksheets']);
const SENSITIVE_PREFIXES = ['daily_history_', 'weekly_history_', 'gift_card_history_', 'tips_history_', 'shift_history_', 'appt_history_'];

// Goal fields any role may read but only the owner may write.
const OWNER_ONLY_GOAL_WRITE_PREFIXES = ['salesGoal:'];

// Subset of SENSITIVE_KEYS that are a flat { [storeCode]: {...fields} }
// object and support scoped PATCH writes below — a merge-in for just the
// codes in the patch, never a full-object overwrite. store_goals/
// store_managers/milestone_goals/store_leases all share this shape.
const PATCHABLE_KEYS = new Set(['store_goals', 'store_managers', 'milestone_goals', 'store_leases', 'focus_stylists', 'salon_checks', 'employee_name_aliases', 'focus_stores', 'worksheets']);

function isAllowedKey(key) {
  return SENSITIVE_KEYS.has(key) || SENSITIVE_PREFIXES.some(p => key.startsWith(p));
}

async function loadRow(supabase, key) {
  const { data, error } = await supabase.from('weekly_report').select('*').eq('report_id', key).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? data.payload : null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  // Comb Coaching tab: reviews that asked for a form (api/_comb-requests.js).
  if (req.body?.action === 'contact-us') { await handleContactUs(req, res); return; }
  if (req.body?.action === 'comb-requests') { await handleCombRequests(req, res); return; }
  // Goals tab "Finalize & email DLs" rides on this function (it does its
  // own owner-session check); see api/_finalize-goals.js for why.
  if (req.body?.action === 'finalize-goals') {
    await handleFinalizeGoals(req, res);
    return;
  }
  // Pay rates (owner only, locked pay_rates table): api/_pay-rates.js.
  if (req.body?.action === 'pay-rates-load' || req.body?.action === 'pay-rates-upload') {
    await handlePayRates(req, res);
    return;
  }
  // "My Numbers": the caller's own lines only, any role (api/_my-numbers.js).
  if (req.body?.action === 'my-numbers') {
    await handleMyNumbers(req, res);
    return;
  }
  // "Team TSTH": tips + pay rates for a DL's/manager's own stores (api/_team-numbers.js).
  if (req.body?.action === 'team-numbers') {
    await handleTeamNumbers(req, res);
    return;
  }
  // Coupons tab (owner only): ad coupon numbers from the landing-page site (api/_coupon-stats.js).
  if (req.body?.action === 'coupon-stats') {
    await handleCouponStats(req, res);
    return;
  }
  // Starred tabs: the caller's own, any role (api/_tab-favorites.js).
  if (req.body?.action === 'tab-favorites-load' || req.body?.action === 'tab-favorites-save') {
    await handleTabFavorites(req, res);
    return;
  }
  // Which tutorials / review shout-outs the caller has seen (api/_popups.js).
  if (req.body?.action === 'popups-load' || req.body?.action === 'popups-seen') {
    await handlePopups(req, res);
    return;
  }
  // Shear Check "email the DL" rides here too (api/_salon-check.js).
  if (req.body?.action === 'salon-check-email') {
    await handleSalonCheckEmail(req, res);
    return;
  }
  // Worksheets tab "Email Leadership / DL / Manager" (api/_worksheets.js).
  if (req.body?.action === 'worksheet-email') {
    await handleWorksheetEmail(req, res);
    return;
  }
  // Shear Check add/delete a question (owner only, same file).
  if (req.body?.action === 'salon-check-question') {
    await handleSalonCheckQuestion(req, res);
    return;
  }
  // Shear Check section photos (same file).
  if (req.body?.action === 'salon-check-photo') {
    await handleSalonCheckPhoto(req, res);
    return;
  }
  // "See an error in the data?" box at the top of every page (api/_feedback.js).
  if (req.body?.action === 'data-feedback') {
    await handleDataFeedback(req, res);
    return;
  }
  // Homepage maintenance requests -> Google Sheet (api/_maintenance.js).
  if (req.body?.action === 'maintenance-request') {
    await handleMaintenanceRequest(req, res);
    return;
  }

  // Homepage "Friends with Scissors" referrals (api/_referrals.js).
  if (req.body?.action === 'friend-referral') {
    await handleReferral(req, res);
    return;
  }

  // iPhone app push notifications (api/_push.js).
  if (/^push-/.test(req.body?.action || '')) {
    await handlePush(req, res);
    return;
  }

  // TV screens / menu boards (api/_screens.js). screens-seen is the Raspberry
  // Pi checking in with no login; the rest are owner only.
  if (/^screens-/.test(req.body?.action || '')) {
    await handleScreens(req, res);
    return;
  }

  // Every other weekly_report load/save/clear from db.js (api/_kv.js); the
  // table is locked to the service role.
  if (/^kv-/.test(req.body?.action || '')) {
    await handleKv(req, res, { isSensitiveKey: isAllowedKey, sensitivePrefixes: SENSITIVE_PREFIXES });
    return;
  }

  const supabase = createServiceClient();
  if (!supabase) {
    res.status(500).json({ error: 'Login is not configured on this deployment.' });
    return;
  }

  const { token, key, prefix, patch } = req.body || {};
  const { employee, error: sessionError } = await requireSession(supabase, token);
  if (!employee) {
    res.status(401).json({ error: sessionError });
    return;
  }

  try {
    // Scoped write — a merge-in, not a read. Exists because store_goals/
    // store_managers/milestone_goals reads are already filtered down to a
    // non-owner's own stores (filterPayload below), but a plain client-side
    // overwrite of the whole row (the old db.js saveData path) would take
    // whatever's in that non-owner's browser — which, thanks to that same
    // filtering, NEVER included any other DL's stores in the first place —
    // and write it back as the entire row, silently deleting everyone
    // else's entries. This forces every write to go through a read-merge-
    // write against the CURRENT full row instead, and rejects a patch that
    // touches a store code the caller isn't scoped to.
    if (key && patch) {
      if (!PATCHABLE_KEYS.has(key)) {
        res.status(400).json({ error: `"${key}" does not support scoped patch writes.` });
        return;
      }
      // Milestone goals stay put until leadership changes them (Setup >
      // Milestone Goals, and the Milestone column on the Goals tab).
      if (key === 'milestone_goals' && employee.role !== 'owner') {
        res.status(403).json({ error: 'Only leadership can change milestone goals.' });
        return;
      }
      if (key === 'focus_stylists' && !FOCUS_ROLES.has(employee.role)) {
        res.status(403).json({ error: 'Only District Leaders and leadership can set focus stylists.' });
        return;
      }
      if (key === 'salon_checks') {
        if (!SALON_CHECK_ROLES.has(employee.role)) {
          res.status(403).json({ error: 'Only District Leaders and leadership can save salon checks.' });
          return;
        }
        // Validates every visit and recomputes its score server-side, so a
        // stored score always matches its answers.
        const checked = cleanSalonCheckPatch(patch, employee, await loadRow(supabase, 'salon_check_questions'));
        if (checked.error) {
          res.status(checked.status || 400).json({ error: checked.error });
          return;
        }
        Object.keys(patch).forEach(code => { patch[code] = checked.patch[code]; });
      }
      // Worksheets tab (api/_worksheets.js): owner, DLs, and managers for
      // their own store. A manager can't change a sheet someone else filled out.
      if (key === 'worksheets') {
        if (!WORKSHEET_ROLES.has(employee.role)) {
          res.status(403).json({ error: 'Only managers, District Leaders and leadership can save worksheets.' });
          return;
        }
        const checked = cleanWorksheetPatch(patch, employee, await loadRow(supabase, 'worksheets'));
        if (checked.error) {
          res.status(checked.status || 400).json({ error: checked.error });
          return;
        }
        Object.keys(patch).forEach(code => { patch[code] = checked.patch[code]; });
      }
      if (employee.role !== 'owner') {
        // Leases have no per-store carve-out like store_goals does — a
        // non-owner can't patch even their own store's lease entry.
        if (key === 'employee_name_aliases') {
          res.status(403).json({ error: 'Only the owner can link POS names to logins.' });
          return;
        }
        if (key === 'store_leases') {
          res.status(403).json({ error: 'Only the owner can modify lease data.' });
          return;
        }
        if (key === 'focus_stores') {
          res.status(403).json({ error: 'Only leadership can change focus stores.' });
          return;
        }
        // Goals are set by DLs and leadership; managers and employees only
        // read them (user, 2026-11-16).
        if (key === 'store_goals' && employee.role !== 'district_leader') {
          res.status(403).json({ error: 'Goals are set by your District Leader.' });
          return;
        }
        if (key === 'store_goals' && Object.values(patch).some(v => v && typeof v === 'object' && Object.keys(v).some(isOwnerOnlyGoalField))) {
          res.status(403).json({ error: 'Only the owner can set gift card goals.' });
          return;
        }
        // Monthly Sales goals (`salesGoal:YYYY-MM`, Goals tab) are set by
        // leadership only. DLs still read them; only writes are refused.
        if (key === 'store_goals' && Object.values(patch).some(v => v && typeof v === 'object' && Object.keys(v).some(f => OWNER_ONLY_GOAL_WRITE_PREFIXES.some(p => f.startsWith(p))))) {
          res.status(403).json({ error: 'Only leadership can set monthly Sales goals.' });
          return;
        }
        const allowed = new Set(employee.store_codes || []);
        const disallowed = Object.keys(patch).filter(code => !allowed.has(code));
        if (disallowed.length) {
          res.status(403).json({ error: `Not authorized to modify store(s): ${disallowed.join(', ')}` });
          return;
        }
      }
      const current = (await loadRow(supabase, key)) || {};
      const merged = { ...current };
      // Three shapes a per-store patch value can take: `null` deletes the
      // store's entry entirely (clearing a manager); an object merges into
      // whatever fields already exist there (store_goals/milestone_goals,
      // each store's value is itself `{ field: value, ... }`); anything else
      // (store_managers — a plain manager-name string) replaces the whole
      // per-store value outright, since there's nothing to merge into.
      Object.entries(patch).forEach(([code, value]) => {
        if (value === null) { delete merged[code]; return; }
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          merged[code] = { ...merged[code], ...value };
        } else {
          merged[code] = value;
        }
        // A focus stylist is removed by patching their entry to null —
        // drop it (and the store, once empty) rather than storing nulls.
        if ((key === 'focus_stylists' || key === 'salon_checks' || key === 'focus_stores' || key === 'worksheets') && merged[code]) {
          Object.keys(merged[code]).forEach(k => { if (merged[code][k] == null) delete merged[code][k]; });
          if (!Object.keys(merged[code]).length) delete merged[code];
        }
      });
      const { error: upsertError } = await supabase.from('weekly_report').upsert({ report_id: key, payload: merged }, { onConflict: 'report_id' });
      if (upsertError) throw new Error(upsertError.message);
      if (key === 'salon_checks') await removeDeletedVisitPhotos(supabase, current, patch);
      if (key === 'worksheets') await removeDroppedWorksheetPhotos(supabase, current, patch);
      res.status(200).json({ ok: true, data: filterPayload(key, merged, employee) });
      return;
    }

    if (key) {
      if (!isAllowedKey(key)) {
        res.status(400).json({ error: `"${key}" is not available through this endpoint.` });
        return;
      }
      const payload = await loadRow(supabase, key);
      res.status(200).json({ ok: true, data: filterPayload(key, payload, employee) });
      return;
    }

    if (prefix) {
      if (!SENSITIVE_PREFIXES.includes(prefix)) {
        res.status(400).json({ error: `"${prefix}" is not available through this endpoint.` });
        return;
      }
      // Fast history loading (2026-11-23): `list` returns just the row keys
      // (+ updated_at, when the column exists) the caller may see, without
      // reading any payloads; `keys` then fetches only those rows, in
      // batches the client chooses. Lets the browser load recent months
      // first, skip rows it already has cached, and keeps each response far
      // under Vercel's 4.5 MB limit. Split rows (`<prefix>YYYY-MM__CODE`) of
      // stores outside a non-owner's scope are skipped before any read.
      const { list, keys } = req.body || {};
      if (list || Array.isArray(keys)) {
        const allowedCodes = new Set(employee.store_codes || []);
        const inScope = k => {
          if (!k.startsWith(prefix)) return false;
          if (employee.role === 'owner') return true;
          const split = k.indexOf('__');
          return split === -1 || allowedCodes.has(k.slice(split + 2));
        };
        if (list) {
          let rows = [];
          let withVersion = true;
          for (let from = 0; ; from += 1000) {
            let q = await supabase.from('weekly_report').select(withVersion ? 'report_id, updated_at' : 'report_id').like('report_id', `${prefix}%`).order('report_id').range(from, from + 999);
            if (q.error && withVersion && from === 0) {
              // No updated_at column yet (see HANDOFF): list without versions,
              // so the client simply doesn't cache.
              withVersion = false;
              q = await supabase.from('weekly_report').select('report_id').like('report_id', `${prefix}%`).order('report_id').range(from, from + 999);
            }
            if (q.error) throw new Error(q.error.message);
            rows = rows.concat(q.data || []);
            if (!q.data || q.data.length < 1000) break;
          }
          const scope = crypto.createHash('sha256').update([employee.id, employee.role, [...allowedCodes].sort().join(',')].join('|')).digest('hex').slice(0, 16);
          res.status(200).json({ ok: true, scope, keys: rows.filter(r => inScope(r.report_id)).map(r => ({ k: r.report_id, v: r.updated_at || null })) });
          return;
        }
        const wanted = [...new Set(keys.map(String))].filter(inScope);
        if (wanted.length > 250) { res.status(400).json({ error: 'Too many keys in one request.' }); return; }
        if (!wanted.length) { res.status(200).json({ ok: true, data: [] }); return; }
        let q = await supabase.from('weekly_report').select('report_id, payload, updated_at').in('report_id', wanted);
        if (q.error) q = await supabase.from('weekly_report').select('report_id, payload').in('report_id', wanted);
        if (q.error) throw new Error(q.error.message);
        res.status(200).json({ ok: true, data: (q.data || []).map(row => ({ key: row.report_id, v: row.updated_at || null, payload: filterPayload(row.report_id, row.payload, employee) })) });
        return;
      }
      // Same pagination approach as db.js's loadDataByPrefix — PostgREST
      // caps a single select around 1000 rows.
      const PAGE_SIZE = 1000;
      let rows = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error: pageError } = await supabase.from('weekly_report').select('*').like('report_id', `${prefix}%`).range(from, from + PAGE_SIZE - 1);
        if (pageError) throw new Error(pageError.message);
        rows = rows.concat(data || []);
        if (!data || data.length < PAGE_SIZE) break;
      }
      const filtered = rows.map(row => ({ key: row.report_id, payload: filterPayload(row.report_id, row.payload, employee) }));
      res.status(200).json({ ok: true, data: filtered });
      return;
    }

    res.status(400).json({ error: 'Missing key or prefix.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
