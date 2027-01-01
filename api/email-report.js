// Vercel serverless function — Node.js runtime.
// Receives a base64-encoded report attachment (forwarded by the Google Apps
// Script set up via Setup > Email Reports in the app, one JSON POST per
// email) and saves it exactly like a manual Setup > Upload would — same
// parsers, same Supabase table, same weekly-history merge for the stylist report.
//
// Auth is a single shared secret (EMAIL_INGEST_SECRET) since this has no user
// session to check — anyone with the URL + secret can overwrite live data, so
// treat the secret like a password.

import * as XLSX from 'xlsx';
import { createClient } from '@supabase/supabase-js';
import {
  sheetToGrid,
  parseStylistReportFromGrid,
  parseReviewsFromGrid,
  parseEmployeeStartDatesFromGrid,
  buildWeeklyRecord,
  mergeWeeklyIntoHistory,
} from '../src/parser.js';
import { parseCosmoProfOrder, ordersKeyFor, orderId, isIgnoredOrder } from '../src/productOrders.js';
import { saveUtilityBill } from './_utility-bills.js';
import { requestCombForms } from './_comb-requests.js';
import { saveContactUs } from './_contact-us.js';

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL || '';
// Service role (2026-11-20): weekly_report is locked to the server, so the
// public anon key can't read or write it any more.
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = SUPABASE_URL && SUPABASE_SERVICE_KEY ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY) : null;

async function loadRow(key) {
  const { data, error } = await supabase.from('weekly_report').select('*').eq('report_id', key).maybeSingle();
  if (error) throw new Error(`Supabase load failed: ${error.message}`);
  return data ? data.payload : null;
}
async function saveRow(key, payload) {
  const { error } = await supabase.from('weekly_report').upsert({ report_id: key, payload }, { onConflict: 'report_id' });
  if (error) throw new Error(`Supabase save failed: ${error.message}`);
}

function gridFromBase64(contentBase64) {
  const buf = Buffer.from(contentBase64, 'base64');
  const wb = XLSX.read(buf, { type: 'buffer' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const grid = sheetToGrid(ws);
  if (!grid.length) throw new Error('No data found in the attached file.');
  return grid;
}

// One entry per report type this endpoint knows how to ingest — add a new
// key here (plus a matching Gmail label + Apps Script entry) to support
// another emailed report in the future.
const HANDLERS = {
  stylist_report: async (grid, fileName) => {
    const parsed = parseStylistReportFromGrid(grid, fileName);
    await saveRow('stylist_report', parsed);

    // Mirrors handleFile's weekly-history merge in App.js, but only loads/saves
    // the one affected month's chunk instead of the whole in-memory history —
    // the browser has the full thing loaded already, this endpoint doesn't need to.
    const weekRecord = buildWeeklyRecord(parsed);
    if (weekRecord) {
      const month = weekRecord.startDate.slice(0, 7);
      const existingChunk = (await loadRow(`weekly_history_${month}`)) || {};
      const mergedChunk = mergeWeeklyIntoHistory(existingChunk, weekRecord);
      await saveRow(`weekly_history_${month}`, mergedChunk);
    }
    return `Stylist report saved — ${parsed.storeCount} stores, ${parsed.employeeCount} employees.`;
  },
  // Merges instead of replacing: each Rallio "New reviews this week" email
  // only covers ~30 hours, so replacing would wipe the months of history
  // already on file. Same identity as reviewKey() in App.js. A review that's
  // already stored is swapped for the incoming copy, so a reply/completed
  // status added later on Rallio's side still comes through.
  reviews: async (grid, fileName) => {
    const parsed = parseReviewsFromGrid(grid, fileName);
    const reviewKey = r => `${r.code}|${r.postedAt}|${r.userName}|${r.rating}`;
    const existing = (await loadRow('reviews'))?.reviews || [];
    const incoming = new Map(parsed.reviews.map(r => [reviewKey(r), r]));
    const kept = existing.map(r => incoming.get(reviewKey(r)) || r);
    const keptKeys = new Set(existing.map(reviewKey));
    const newOnes = parsed.reviews.filter(r => !keptKeys.has(reviewKey(r)));
    await saveRow('reviews', { ...parsed, reviews: [...kept, ...newOnes] });
    // New complaints about a haircut ask the DL for a Blue Comb Form.
    const combs = await requestCombForms(supabase, [...kept, ...newOnes]);
    return `Reviews saved — ${parsed.reviews.length} in file, ${newOnes.length} new, ${kept.length + newOnes.length} on file.${combs.created ? ` ${combs.created} comb forms requested.` : ''}`;
  },
  employee_start_dates: async (grid, fileName) => {
    const parsed = parseEmployeeStartDatesFromGrid(grid, fileName);
    await saveRow('employee_start_dates', parsed);
    return `Employee start dates saved — ${parsed.employees.length} employees.`;
  },
};

// Report types read from the email itself rather than an attached file. The
// Apps Script sends { text, html, to, subject, receivedISO } for these.
const BODY_HANDLERS = {
  // Utility bill → lp_util_YYYY-MM, plus an alert email if it's up too much.
  utility_bill: body => saveUtilityBill(supabase, body),
  // Regis "Contact Us" form from supercuts.com → its own contact_us_* row.
  contact_us: body => saveContactUs(supabase, body),
  // One CosmoProf order confirmation → lp_orders_YYYY-MM in the owner-only
  // loss_prevention table (never weekly_report). Keyed by order number, so a
  // re-sent email just replaces the same order.
  product_order: async ({ text, html, to, subject, receivedISO }) => {
    if (isIgnoredOrder(to)) return `Skipped: ${subject || 'order'} went to ${to}, which isn't tracked (trainer orders).`;
    const order = parseCosmoProfOrder({ text, html, to, subject, receivedISO });
    if (!order.date) throw new Error('Could not find the order date.');
    if (!order.code) throw new Error(`Could not tell which store this order is for (to: ${to || 'unknown'}).`);
    const key = ordersKeyFor(order);
    const { data, error } = await supabase.from('loss_prevention').select('payload').eq('key', key).maybeSingle();
    if (error) throw new Error(`Supabase load failed: ${error.message}`);
    const orders = { ...(data?.payload?.orders || {}), [orderId(order)]: { ...order, subject: subject || null, receivedISO: receivedISO || null } };
    const { error: saveError } = await supabase.from('loss_prevention')
      .upsert({ key, payload: { orders }, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (saveError) throw new Error(`Supabase save failed: ${saveError.message}`);
    return `Order ${order.orderNo} saved — store ${order.code}, ${order.lines.length} lines, $${order.subtotal}.`;
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const expectedSecret = process.env.EMAIL_INGEST_SECRET;
  if (!expectedSecret) {
    res.status(500).json({ error: 'EMAIL_INGEST_SECRET is not configured on this deployment.' });
    return;
  }
  const { secret, type, fileName, contentBase64 } = req.body || {};
  if (secret !== expectedSecret) {
    res.status(401).json({ error: 'Invalid or missing secret.' });
    return;
  }

  if (!supabase) {
    res.status(500).json({ error: 'Supabase is not configured on this deployment.' });
    return;
  }

  if (BODY_HANDLERS[type]) {
    try {
      const message = await BODY_HANDLERS[type](req.body);
      res.status(200).json({ ok: true, message });
    } catch (err) {
      res.status(422).json({ ok: false, error: err.message });
    }
    return;
  }

  const handlerFn = HANDLERS[type];
  if (!handlerFn) {
    res.status(400).json({ error: `Unknown report type "${type}". Expected one of: ${[...Object.keys(HANDLERS), ...Object.keys(BODY_HANDLERS)].join(', ')}` });
    return;
  }
  if (!contentBase64) {
    res.status(400).json({ error: 'No file content was provided.' });
    return;
  }

  try {
    const grid = gridFromBase64(contentBase64);
    const message = await handlerFn(grid, fileName || 'email-attachment');
    res.status(200).json({ ok: true, message });
  } catch (err) {
    res.status(422).json({ ok: false, error: err.message });
  }
}
