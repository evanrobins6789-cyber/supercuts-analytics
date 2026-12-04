// ─── Product orders (Loss Prevention → Product Orders) ──────────────────────
// User (2026-11-30): read the vendor order emails that come into the
// supercutsdataai Gmail (CosmoProf CCs it on every store's order) and flag
// stores that order over or under their budget, order a lopsided mix of
// product vs color, or order anything that isn't product or color.
//
// Shared by the server (api/email-report.js parses each email and saves it
// to the owner-only loss_prevention table as lp_orders_YYYY-MM) and the
// client (LossPreventionTab's Product Orders view, Tilly).
//
// Budgets are the Budgets tab's (computeStoreBudget in metrics.js): product
// is held to the Retail budget (40% of retail sales), color to the Supply
// budget (10% of color sales), for the same half-month the Budgets tab uses:
// orders placed the 1st–15th are held to the budget set from the previous
// month's 16th–end sales; orders placed the 16th–end, to this month's 1st–15th.

import { getRangeTotals, historyTotalsToReportShape, computeStoreBudget } from './metrics.js';
import { getCodeForStoreName, STORE_CODE_TO_NAME } from './storeDirectory.js';

// The thresholds, in one place so they're easy to change.
export const ORDER_RULES = {
  overPct: 1.0,      // a category over 100% of its budget is flagged
  underPct: 0.75,    // under 75% of budget, once the half-month is over
  mixPoints: 0.15,   // color's share of the order $ vs its share of the budget $, 15+ points apart
  mixMinSpend: 100,  // ...only when product + color ordered is at least this much
};

// ─── Parsing ────────────────────────────────────────────────────────────────

const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", reg: '®', trade: '™', copy: '©' };
// The HTML body as plain lines: block tags become line breaks, tags dropped,
// entities decoded. Used when the email has no usable plain-text part.
export function htmlToText(html) {
  return String(html || '')
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|td|th|li|h\d|table|span)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCharCode(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return ENTITIES[e.toLowerCase()] ?? m;
    });
}

const money = s => Number(String(s).replace(/[$,]/g, '')) || 0;
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function dateISO(text) {
  const m = String(text || '').match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && MONTHS[m[1].toLowerCase()]) return `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  const n = String(text || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (n) return `${n[3]}-${n[1].padStart(2, '0')}-${n[2].padStart(2, '0')}`;
  return null;
}

// Store: the store's own Gmail the order was sent to carries its number
// (supercutavondale80793@gmail.com); otherwise the "HI Avondale Supercuts"
// greeting's name.
// 2026-12-01: addresses aren't all "supercut<name><code>@" (Trexlertown is
// super82831@gmail.com), so any address whose name ends in a known store
// code counts. The greeting can be cut short ("HI TREXLERTOWN SUPER").
export function storeFromOrder(text, to) {
  const codes = [];
  const re = /([a-z.]*?)(\d{4,5})@/gi;
  for (const src of [String(to || ''), String(text || '')]) {
    let m;
    while ((m = re.exec(src))) if (STORE_CODE_TO_NAME[m[2]]) codes.push(m[2]);
    if (codes.length) return codes[0];
  }
  const g = String(text || '').match(/^\s*hi\s+(.+?),?\s*$/im);
  if (g) {
    const name = g[1].replace(/\bsuper\w*/i, '').replace(/[^\w\s.'-]/g, '').trim();
    const code = name && getCodeForStoreName(name);
    if (code) return code;
  }
  return null;
}

// CosmoProf order confirmation → { orderNo, date, code, shipTo, lines, subtotal, tax, shipping, total }.
// Each item block reads: brand / name / [Size: …] / [Color: …] / SKU: … /
// "$9.94 1 item(s)" / "$9.94". Lines that are only links or images are skipped.
// Tries the plain-text part first, then the HTML. 2026-12-01: real emails'
// plain-text part has "item(s)" in its boilerplate ("To get your item(s) to
// you ASAP") but not the item lines in a shape we read, so every order was
// rejected; checking for "item(s)" alone wasn't enough to pick a source.
export function parseCosmoProfOrder({ text, html, to, subject, receivedISO }) {
  const sources = [];
  if (text && String(text).trim()) sources.push(['text', String(text)]);
  if (html && String(html).trim()) sources.push(['html', htmlToText(html)]);
  // Whichever part yields more item lines wins (text on a tie).
  let best = null;
  for (const [, body] of sources) {
    const order = parseOrderBody(body, { to, subject, receivedISO });
    if (order && (!best || order.lines.length > best.lines.length)) best = order;
  }
  if (best) return best;
  // Say what was received, so the failure email shows what to fix.
  const peek = sources.map(([name, body]) => {
    const flat = body.replace(/\s+/g, ' ').trim();
    const at = flat.search(/\$[\d,]+\.\d{2}/);
    return `${name} (${flat.length} chars): "${flat.slice(Math.max(0, at - 150), Math.max(0, at - 150) + 400)}"`;
  }).join(' | ') || 'empty email body';
  throw new Error(`No order lines found in this email (expected "$price N item(s)" lines). Received ${peek}`);
}

function parseOrderBody(body, { to, subject, receivedISO }) {
  // "$9.94 / 1 / item(s) / $9.94" in any mix of line breaks, tabs or spaces
  // → "$9.94 1 item(s)" on its own line, then the line total on the next.
  body = String(body || '').replace(/(\$[\d,]+\.\d{2})\s*(?:x\s*)?(\d+)\s*item\s*\(s\)[ \t ]*(\$[\d,]+\.\d{2})?/gi,
    (m, p, q, t) => `\n${p} ${q} item(s)\n${t || ''}\n`);
  const raw = body.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim())
    .filter(l => l && !/^<?https?:\/\//i.test(l) && !/^\[image:/i.test(l) && !/^<[^>]*>$/.test(l));
  // The HTML version splits "Size:" / "3.4 fl oz" and "$9.94" / "1" /
  // "item(s)" over separate lines; join them back into the plain-text shape.
  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const l = raw[i];
    if (/^(size|color|sku|order number|order date):$/i.test(l) && raw[i + 1]) { lines.push(`${l} ${raw[++i]}`); continue; }
    if (/^\$[\d,]+\.\d{2}$/.test(l) && /^\d+$/.test(raw[i + 1] || '') && /^items?\(s\)$|^item\(s\)$/i.test(raw[i + 2] || '')) { lines.push(`${l} ${raw[i + 1]} item(s)`); i += 2; continue; }
    if (/^\$[\d,]+\.\d{2}$/.test(l) && /^\d+\s*item\(s\)$/i.test(raw[i + 1] || '')) { lines.push(`${l} ${raw[++i]}`); continue; }
    lines.push(l);
  }
  body = lines.join('\n');

  const orderNo = (body.match(/Order Number:?\s*(\d{5,})/i) || String(subject || '').match(/Order\s*-?\s*#?\s*(\d{5,})/i) || [])[1] || null;
  const dateLine = (body.match(/Order Date:?\s*([^\n]+)/i) || [])[1];
  const date = dateISO(dateLine) || (receivedISO ? String(receivedISO).slice(0, 10) : null);
  const shipIdx = lines.findIndex(l => /^shipping address$/i.test(l));
  const shipTo = shipIdx >= 0 ? lines[shipIdx + 1] || null : null;
  const after = label => { const m = body.match(new RegExp(`(?<![A-Za-z])${label}:?\\s*\\$?([\\d,]+\\.\\d{2})`, 'i')); return m ? money(m[1]) : null; };

  const items = [];
  const start = Math.max(0, lines.findIndex(l => /^\d+\s+items?$/i.test(l)));
  let blockStart = start + 1;
  for (let i = start; i < lines.length; i++) {
    const p = lines[i].match(/^\$([\d,]+\.\d{2})\s+(\d+)\s*item\(s\)$/i);
    if (!p) continue;
    const block = lines.slice(blockStart, i);
    const attr = key => { const l = block.find(b => new RegExp(`^${key}:`, 'i').test(b)); return l ? l.replace(/^[^:]+:\s*/, '') : null; };
    const plain = block.filter(b => !/^(size|color|sku|qty|quantity):/i.test(b));
    const price = money(p[1]);
    const qty = Number(p[2]) || 1;
    const totalLine = lines[i + 1] && /^\$[\d,]+\.\d{2}$/.test(lines[i + 1]) ? money(lines[i + 1]) : null;
    const item = {
      brand: plain.length > 1 ? plain[0] : null,
      name: plain.length > 1 ? plain[1] : plain[0] || '(unnamed item)',
      size: attr('size'), color: attr('color'), sku: attr('sku'),
      qty, price, amount: totalLine != null ? totalLine : Math.round(price * qty * 100) / 100,
    };
    item.kind = classifyOrderItem(item);
    items.push(item);
    blockStart = totalLine != null ? i + 2 : i + 1;
  }
  if (!items.length) return null;
  return {
    vendor: 'CosmoProf', orderNo, date, code: storeFromOrder(body, to), shipTo,
    lines: items,
    subtotal: after('Subtotal') ?? Math.round(items.reduce((s, x) => s + x.amount, 0) * 100) / 100,
    shipping: after('Shipping & Handling') ?? after('Shipping'), tax: after('Tax'), total: after('Total'),
  };
}

// ─── Product / color / other ────────────────────────────────────────────────
// Color: anything with a "Color:" shade line, or developer/lightener/toner/
// demi etc. (not "color protect shampoo"). Other: tools, cleaning, waxing,
// paper goods and anything else that isn't hair care, by keyword or brand.
// Product: hair care (shampoo, styling, …) or a known hair care brand.
// Anything not recognized is "other", so it gets looked at.
const COLOR_RE = /\b(developer|lightener|bleach|toner|demi|demi-permanent|permanent (hair)?colou?r|hair ?colou?r|colou?r cream|high ?lift|gloss|cover ?up|blonding|decolorizing|tint)\b/i;
const NOT_COLOR_RE = /\b(shampoo|conditioner|mask|protect|care|spray|treatment)\b/i;
const OTHER_RE = /\b(barbicide|disinfect\w*|sanitiz\w*|cleaner|cleaning|wipes?|wax(ing)? strips?|strips?|waxing|wax (warmer|beads?|pots?|kit)|hard wax|soft wax|glove|foils?|capes?|towels?|neck ?(strip|duster)|duster|clipper|trimmer|blade|razor|shaver|combs?|brush(es)?|scissors?|shears?|dryer|flat ?iron|curling|spray bottle|bottle|apron|bowl|cotton|paper|tissue|cups?|trash|bags?|batter(y|ies)|light ?bulb|mirror|chair|broom|mop|soap|hand ?sanitizer|clip(s)?|pins?|elastics?|rubber band|spatula|applicator|tape|label|receipt|first aid|bandage)\b/i;
const OTHER_BRANDS_RE = /^(king research|clean\s*\+\s*easy|scalpmaster|marianna|burmax|andis|wahl|babyliss|conair|oster|graham|dukal|soft n style|diane|denman|olivia garden|spornette)/i;
const PRODUCT_RE = /\b(shampoo|conditioner|co-?wash|mask|treatment|leave-?in|serum|oil|spray|hairspray|mist|gel|pomade|paste|clay|cream|wax stick|mousse|foam|balm|tonic|lotion|taffy|texture|styling|styler|putty|fiber|gum|shine|primer|detangler|dry shampoo|volumizer|thickening|scalp|wax|powder|custard|jelly|curl|coil|grooming|edge control)\b/i;
const PRODUCT_BRANDS_RE = /^(kenra|john paul mitchell|paul mitchell|redken|matrix|biolage|joico|pureology|american crew|tigi|bed head|nioxin|sexy hair|tea tree|awapuhi|amika|moroccanoil|olaplex|aveda|rusk|chi\b|sebastian|kms|goldwell|davines|bumble|living proof|it'?s a 10|r\+co|verb|k18|loreal|l'or[eé]al)/i;

// Color supplies count toward color (user, 2026-12-01): foils, stain guards /
// barrier creams, tint brushes, and Framar (a color-tools brand).
const COLOR_SUPPLY_RE = /\b(foils?|dye defender|stain (guard|remover|protector)|barrier cream|tint brush(es)?|colou?r(ing)? brush(es)?|tint bowls?|colou?r bowls?)\b/i;

export function classifyOrderItem({ brand, name, color }) {
  const text = `${name || ''}`;
  if (COLOR_SUPPLY_RE.test(text) || /^framar/i.test(brand || '')) return 'color';
  if (color || (COLOR_RE.test(text) && !NOT_COLOR_RE.test(text))) return 'color';
  if (OTHER_BRANDS_RE.test(brand || '')) return 'other';
  // A hair care brand's styling item ("American Crew Fiber", "… Wax") is product.
  if (PRODUCT_BRANDS_RE.test(brand || '') && PRODUCT_RE.test(text)) return 'product';
  // "Spray Bottle", "Comb & Brush Cleaner": the tool word wins over "spray".
  if (OTHER_RE.test(text) && !PRODUCT_RE.test(text.replace(OTHER_RE, ''))) return 'other';
  if (PRODUCT_RE.test(text) || PRODUCT_BRANDS_RE.test(brand || '')) return 'product';
  return 'other';
}

// ─── Tools (superflag) ──────────────────────────────────────────────────────
// User (2026-12-01): any tool ordered is a superflag. Tools = equipment:
// clippers, trimmers, shavers, shears, razors, blades, dryers, irons. A tool
// brand's sprays/oils/cleaners (Andis Cool Care) aren't tools.
const TOOL_RE = /\b(clippers?|trimmers?|shavers?|shears?|scissors?|thinners?|thinning|razors?|blades?|dryers?|blow ?dryer|diffuser|flat ?irons?|curling (irons?|wands?)|straighten\w*|hot comb|outliner|detailer|t-?outliner|foil shaver)\b/i;
const TOOL_BRAND_RE = /^(andis|wahl|babyliss|oster|jrl|stylecraft|gamma|panasonic|remington)/i;
const NOT_TOOL_RE = /\b(spray|oil|lube|lubricant|cleaner|clean|disinfect\w*|wash|cool care|cleanse|guards?|comb attachment)\b/i;
export function isToolItem({ brand, name, kind }) {
  if (kind === 'color' || kind === 'product') return false;
  const text = `${name || ''}`;
  if (NOT_TOOL_RE.test(text)) return false;
  return TOOL_RE.test(text) || TOOL_BRAND_RE.test(brand || '');
}

// ─── Not usually sold ───────────────────────────────────────────────────────
// User (2026-12-01): track products a store ordered that it doesn't usually
// sell. "Usually sold" = the store's own register (Sales-Accrual item names)
// sold it in the NOT_SOLD_DAYS before the order. CosmoProf and the POS name
// things differently ("Tea Tree Special Shampoo" vs "Tea Tree Special
// Shampoo (10.14_fl_oz)"), so names are compared as word sets. Back-bar sizes
// (a liter, 16 oz+) are for use in the salon, not for sale, so they're skipped.
export const NOT_SOLD_DAYS = 90;
const STOP = new Set(['the', 'and', 'for', 'with', 'hair', 'of', 'a', 'oz', 'fl', 'ml', 'professional', 'systems', 'by']);
export function nameWords(s) {
  return String(s || '').toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\d+(\.\d+)?\s*_?(fl\.?|oz\.?|ml|l|liter|litre|g)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w));
}
export function isBackbar({ size, name }) {
  const t = `${size || ''} ${name || ''}`.toLowerCase();
  if (/\b(liter|litre|gallon|backbar|back bar)\b/.test(t)) return true;
  const oz = t.match(/(\d+(?:\.\d+)?)\s*(?:fl\.?\s*)?oz/);
  return !!oz && Number(oz[1]) >= 16;
}
// Does one of the store's sold item names match this ordered line?
export function matchesSold(line, soldWordSets) {
  const nw = nameWords(line.name);
  if (!nw.length) return true; // nothing to compare: don't flag
  const nSet = new Set(nw);
  const bSet = new Set([...nw, ...nameWords(line.brand)]);
  return soldWordSets.some(sw => {
    if (!sw.length) return false;
    if (sw.every(w => bSet.has(w))) return true;          // POS name inside the order's brand + name
    if (nw.every(w => sw.includes(w))) return true;       // order name inside the POS name
    const inter = sw.filter(w => nSet.has(w)).length;
    return inter / new Set([...sw, ...nw]).size >= 0.6;
  });
}
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// ─── Budget periods + flags ─────────────────────────────────────────────────
const pad = n => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(y, m, 0).getDate(); // m 1-12
// The half-month an order date falls in, and the half-month of sales its
// budget is set from (the one before it), same as getCurrentBudgetPeriodRange.
export function orderBudgetPeriod(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const mk = `${y}-${pad(m)}`;
  if (d <= 15) {
    const py = m === 1 ? y - 1 : y; const pm = m === 1 ? 12 : m - 1;
    return { key: `${mk}-a`, start: `${mk}-01`, end: `${mk}-15`, salesStart: `${py}-${pad(pm)}-16`, salesEnd: `${py}-${pad(pm)}-${pad(lastDay(py, pm))}` };
  }
  return { key: `${mk}-b`, start: `${mk}-16`, end: `${mk}-${pad(lastDay(y, m))}`, salesStart: `${mk}-01`, salesEnd: `${mk}-15` };
}

const r2 = n => Math.round(n * 100) / 100;
const pctText = n => `${Math.round(n * 100)}%`;
const $ = n => `$${Math.round(n).toLocaleString()}`;

// orders: { [orderNo]: order } (lp_orders_ rows merged). Returns one row per
// store per half-month with orders in [start, end], newest first:
// { code, period, orders, product, color, other, retailBudget, supplyBudget, flags, otherLines }.
export function analyzeOrders(orders, history, weeklyHistory, start, end, todayISO) {
  const groups = {};
  Object.values(orders || {}).forEach(o => {
    if (!o?.date || !o.code || o.date < start || o.date > end) return;
    const p = orderBudgetPeriod(o.date);
    const k = `${o.code}|${p.key}`;
    if (!groups[k]) groups[k] = { code: o.code, period: p, orders: [], product: 0, color: 0, other: 0, otherLines: [], toolLines: [], productLines: [] };
    const g = groups[k];
    g.orders.push(o);
    (o.lines || []).forEach((l, idx) => {
      g[l.kind] = (g[l.kind] || 0) + (l.amount || 0);
      const at = { ...l, orderNo: o.orderNo, date: o.date, idx };
      if (isToolItem(l)) g.toolLines.push(at);
      else if (l.kind === 'other') g.otherLines.push(at);
      if (l.kind === 'product' && !isBackbar(l)) g.productLines.push(at);
    });
  });
  const totalsCache = {};
  const soldCache = {};
  const rows = Object.values(groups).map(g => {
    const p = g.period;
    const tk = `${p.salesStart}|${p.salesEnd}`;
    if (!totalsCache[tk]) totalsCache[tk] = getRangeTotals(history, weeklyHistory, p.salesStart, p.salesEnd);
    const t = totalsCache[tk][g.code];
    const b = t ? computeStoreBudget({ ...historyTotalsToReportShape(t), code: g.code }) : null;
    const row = { ...g, product: r2(g.product), color: r2(g.color), other: r2(g.other), retailBudget: b ? r2(b.retailBudget) : null, supplyBudget: b ? r2(b.supplyBudget) : null, periodOver: p.end < todayISO, flags: [] };
    const f = row.flags;
    if (!b) f.push(`No sales on file for ${p.salesStart} – ${p.salesEnd}, so no budget to compare to`);
    else {
      [['product', 'Product', row.retailBudget, 'retail'], ['color', 'Color', row.supplyBudget, 'supply']].forEach(([k, label, budget, bName]) => {
        const spent = row[k];
        if (budget > 0 && spent > budget * ORDER_RULES.overPct) f.push(`${label} over budget: ${$(spent)} ordered vs ${$(budget)} ${bName} budget (${pctText(spent / budget)})`);
        else if (budget > 0 && row.periodOver && spent < budget * ORDER_RULES.underPct) f.push(`${label} under budget: ${$(spent)} ordered vs ${$(budget)} ${bName} budget (${pctText(spent / budget)})`);
        else if (!(budget > 0) && spent > 0) f.push(`${label} ordered (${$(spent)}) with a $0 ${bName} budget`);
      });
      const spent = row.product + row.color;
      const budget = (row.retailBudget || 0) + (row.supplyBudget || 0);
      if (spent >= ORDER_RULES.mixMinSpend && budget > 0) {
        const shareOrdered = row.color / spent;
        const shareBudget = (row.supplyBudget || 0) / budget;
        if (Math.abs(shareOrdered - shareBudget) >= ORDER_RULES.mixPoints) {
          const heavy = shareOrdered > shareBudget ? 'color' : 'product';
          f.push(`Too much ${heavy}: color is ${pctText(shareOrdered)} of what was ordered but ${pctText(shareBudget)} of the budget`);
        }
      }
    }
    // Not usually sold: the store's register shows no sale of it in the
    // NOT_SOLD_DAYS before this half-month. Skipped when the store has no
    // product sales on file for that window (history not uploaded/loaded).
    const wStart = addDays(p.start, -NOT_SOLD_DAYS), wEnd = addDays(p.start, -1);
    const wk = `${wStart}|${wEnd}`;
    if (!soldCache[wk]) soldCache[wk] = getRangeTotals(history, weeklyHistory, wStart, wEnd);
    const sold = Object.keys(soldCache[wk][g.code]?.products || {});
    row.salesKnown = sold.length > 0;
    const soldSets = sold.map(nameWords);
    row.notSoldLines = row.salesKnown ? g.productLines.filter(l => !matchesSold(l, soldSets)) : [];
    row.notSold = r2(row.notSoldLines.reduce((s2, l) => s2 + (l.amount || 0), 0));
    row.tools = r2(row.toolLines.reduce((s2, l) => s2 + (l.amount || 0), 0));
    delete row.productLines;
    if (row.toolLines.length) f.unshift(`TOOLS ORDERED: ${row.toolLines.map(l => `${l.qty} × ${l.brand ? `${l.brand} ` : ''}${l.name}`).join(', ')} (${$(row.tools)})`);
    if (row.notSoldLines.length) f.push(`${row.notSoldLines.length} product${row.notSoldLines.length === 1 ? '' : 's'} the store hasn't sold in ${NOT_SOLD_DAYS} days (${row.notSoldLines.slice(0, 6).map(l => l.name).join(', ')}${row.notSoldLines.length > 6 ? ', …' : ''})`);
    if (row.otherLines.length) f.push(`${row.otherLines.length} item${row.otherLines.length === 1 ? '' : 's'} ${row.otherLines.length === 1 ? "that isn't" : "that aren't"} product or color (${$(row.other - row.tools)})`);
    return row;
  });
  return rows.sort((a, b) => ((b.toolLines.length > 0) - (a.toolLines.length > 0)) || (b.period.start.localeCompare(a.period.start)) || (b.flags.length - a.flags.length) || a.code.localeCompare(b.code));
}

// Saved shape: lp_orders_YYYY-MM = { orders: { [orderNo]: order } }.
export const ordersKeyFor = order => `lp_orders_${String(order.date || '').slice(0, 7)}`;
export const orderId = order => String(order.orderNo || `${order.code}|${order.date}|${order.total}`);

// ─── Every store: spent vs total budget for one half-month ──────────────────
// User (2026-12-04): see spent vs the Budgets tab's total budget for every
// salon, including stores with no orders yet. Total budget = the Budgets
// tab's totalBudget (retail 40% + supply 10% + Signature Service 10%, plus
// Exeter's $35), from the half-month before. Spent = everything on the
// store's orders placed in the half-month (product + color + other).
// Stores listed = every store with sales in the budget window or an order.
export function halfMonthsBack(todayISO, n = 6) {
  const out = [];
  let p = orderBudgetPeriod(todayISO);
  for (let i = 0; i < n; i++) { out.push(p); p = orderBudgetPeriod(addDays(p.start, -1)); }
  return out;
}
export function storeSpendVsBudget(orders, history, weeklyHistory, period, todayISO) {
  const p = period;
  const totals = getRangeTotals(history, weeklyHistory, p.salesStart, p.salesEnd);
  const spent = {};
  Object.values(orders || {}).forEach(o => {
    if (!o?.date || !o.code || o.date < p.start || o.date > p.end) return;
    const s = spent[o.code] || (spent[o.code] = { product: 0, color: 0, other: 0, orders: 0 });
    s.orders += 1;
    (o.lines || []).forEach(l => { s[l.kind] = (s[l.kind] || 0) + (l.amount || 0); });
  });
  const codes = new Set([...Object.keys(totals), ...Object.keys(spent)]);
  const rows = [...codes].map(code => {
    const t = totals[code];
    const b = t ? computeStoreBudget({ ...historyTotalsToReportShape(t), code }) : null;
    const s = spent[code] || { product: 0, color: 0, other: 0, orders: 0 };
    const total = r2(s.product + s.color + s.other);
    return {
      code, orders: s.orders, product: r2(s.product), color: r2(s.color), other: r2(s.other), spent: total,
      retailBudget: b ? r2(b.retailBudget) : null, supplyBudget: b ? r2(b.supplyBudget) : null,
      ssBudget: b ? r2(b.ssBudget) : null, totalBudget: b ? r2(b.totalBudget) : null,
      pct: b && b.totalBudget > 0 ? total / b.totalBudget : null,
    };
  });
  rows.sort((a, b) => ((b.pct ?? -1) - (a.pct ?? -1)) || (b.spent - a.spent) || (STORE_CODE_TO_NAME[a.code] || a.code).localeCompare(STORE_CODE_TO_NAME[b.code] || b.code));
  const sum = k => r2(rows.reduce((t, r) => t + (r[k] || 0), 0));
  return {
    period: p, periodOver: p.end < todayISO, rows,
    totals: { spent: sum('spent'), totalBudget: sum('totalBudget'), product: sum('product'), color: sum('color'), other: sum('other'), orders: rows.reduce((t, r) => t + r.orders, 0) },
  };
}

// Order emails sent to these addresses aren't store orders and are not
// tracked (the server answers OK so the email is marked read and stops
// retrying). User, 2026-12-04: scphillyfreecuts@gmail.com = the trainer's orders.
export const IGNORED_ORDER_ADDRESSES = ['scphillyfreecuts@gmail.com'];
export const isIgnoredOrder = to => IGNORED_ORDER_ADDRESSES.some(a => String(to || '').toLowerCase().includes(a));
