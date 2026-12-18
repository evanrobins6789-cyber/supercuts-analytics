// Shear Check summary (2026-12-17): the "No" answers grouped into buckets,
// like the negative-review buckets on the Reviews tab, plus the good news
// ("shout-outs are important", user). Worked out from saved visits each time;
// nothing extra is stored except the visit's own new "Shout-outs" text box.
//
// Each base checklist item has a fixed bucket (ITEM_BUCKET). A question
// leadership added later is placed by keywords in its wording (KEYWORD_BUCKETS),
// else "Other".

import { checklistItems, visitChecklist } from './salonCheck';
import { STORE_CODE_TO_NAME } from './storeDirectory';
import { getLeaderForStoreCode } from './leaderRoster';

export const SC_BUCKETS = [
  { key: 'clean', label: 'Cleanliness', color: '#C23B3B', icon: '🧽' },
  { key: 'sanitation', label: 'Sanitation & safety', color: '#8E1F1F', icon: '🧴' },
  { key: 'stock', label: 'Stock & supplies', color: '#B8860B', icon: '📦' },
  { key: 'organized', label: 'Organization', color: '#6A4C93', icon: '🗂️' },
  { key: 'guest', label: 'Guest experience', color: '#1F5FA8', icon: '🙂' },
  { key: 'image', label: 'Signage & first impression', color: '#2C7A7B', icon: '🪧' },
  { key: 'team', label: 'Team standards & coaching', color: '#2E7D5B', icon: '👥' },
  { key: 'admin', label: 'Goals, schedules & paperwork', color: '#455A64', icon: '📋' },
  { key: 'other', label: 'Other', color: '#5A6B80', icon: '•' },
];
const BUCKET = Object.fromEntries(SC_BUCKETS.map(b => [b.key, b]));

const ITEM_BUCKET = {
  'out-windows': 'clean', 'out-sidewalk': 'clean', 'out-signage': 'image', 'out-mats': 'clean',
  'rec-desk': 'organized', 'rec-retail': 'stock', 'rec-promos': 'image', 'rec-greet': 'guest',
  'floor-stations': 'organized', 'floor-mirrors': 'clean', 'floor-swept': 'clean', 'floor-tools': 'sanitation', 'floor-dress': 'team',
  'sham-bowls': 'clean', 'sham-towels': 'stock', 'sham-leaks': 'sanitation', 'sham-trash': 'clean', 'sham-products': 'organized',
  'back-laundry': 'organized', 'back-supplies': 'stock', 'back-break': 'clean', 'back-goalboard': 'admin', 'back-trash': 'clean',
  'rest-clean': 'clean', 'rest-stocked': 'stock', 'rest-trash': 'clean', 'rest-floor': 'clean',
  'ops-schedules': 'admin', 'ops-licenses': 'admin', 'ops-sanitation': 'sanitation', 'ops-goals': 'admin', 'ops-coaching': 'team',
};
const KEYWORD_BUCKETS = [
  ['sanitation', /sanit|disinfect|barbicide|safety|hazard|leak|hair trap|first aid/i],
  ['stock', /stock|suppl|inventory|towel|order/i],
  ['guest', /greet|guest|client|customer|phone|wait|check[- ]?in|consult/i],
  ['image', /sign|promo|poster|window display|curb|lighting|light/i],
  ['team', /dress|appearance|uniform|name ?tag|coach|team|attitude|on time|phone use/i],
  ['admin', /schedul|licen|goal|paperwork|closeout|deposit|log|binder|zenoti/i],
  ['organized', /organi[sz]|clutter|tidy|station|display|label/i],
  ['clean', /clean|dust|trash|sweep|swept|floor|dirty|mirror|restroom|bathroom|toilet|sink|hair on/i],
];
export function scBucketFor(item) {
  if (ITEM_BUCKET[item.id]) return ITEM_BUCKET[item.id];
  const hit = KEYWORD_BUCKETS.find(([, re]) => re.test(item.label || ''));
  return hit ? hit[0] : 'other';
}
export const scBucketInfo = key => BUCKET[key] || BUCKET.other;

const pct = s => (s == null ? null : Math.round(s * 100));

// visits: salonCheckList(...) entries (newest first), already date/store filtered.
// allVisits: every visit (for "improved since the visit before").
export function summarizeShearChecks(visits, allVisits = visits) {
  const buckets = {};
  const itemMisses = {};
  const storeMisses = {};
  let noCount = 0;
  visits.forEach(v => {
    visitChecklist(v).forEach(sec => sec.items.forEach(item => {
      if (v.answers?.[item.id] !== 'no') return;
      noCount += 1;
      const b = scBucketFor(item);
      if (!buckets[b]) buckets[b] = { key: b, ...scBucketInfo(b), count: 0, stores: new Set(), items: {}, notes: [] };
      const bucket = buckets[b];
      bucket.count += 1;
      bucket.stores.add(v.code);
      bucket.items[item.label] = (bucket.items[item.label] || 0) + 1;
      if (v.notes?.[item.id]) bucket.notes.push({ code: v.code, date: v.date, text: v.notes[item.id], item: item.label });
      itemMisses[item.label] = (itemMisses[item.label] || 0) + 1;
      storeMisses[v.code] = (storeMisses[v.code] || 0) + 1;
    }));
  });
  const bucketList = Object.values(buckets)
    .map(b => ({ ...b, stores: b.stores.size, items: Object.entries(b.items).sort((x, y) => y[1] - x[1]).map(([label, count]) => ({ label, count })) }))
    .sort((a, b) => b.count - a.count);

  // ── The good ───────────────────────────────────────────────────────────
  const perfect = visits.filter(v => v.score === 1);
  const great = visits.filter(v => v.score != null && v.score >= 0.9 && v.score < 1);
  // Sections every visit in range got all Yes on (with at least 3 visits), and
  // per visit: the sections with no "No" at all.
  const sectionStats = {};
  visits.forEach(v => visitChecklist(v).forEach(sec => {
    const answered = sec.items.filter(i => ['yes', 'no'].includes(v.answers?.[i.id]));
    if (!answered.length) return;
    const clean = answered.every(i => v.answers[i.id] === 'yes');
    if (!sectionStats[sec.title]) sectionStats[sec.title] = { title: sec.title, visits: 0, clean: 0 };
    sectionStats[sec.title].visits += 1;
    if (clean) sectionStats[sec.title].clean += 1;
  }));
  const strongSections = Object.values(sectionStats).filter(s => s.visits >= 1).map(s => ({ ...s, rate: s.clean / s.visits })).sort((a, b) => b.rate - a.rate || b.visits - a.visits);
  // Improved: this visit's score vs the same store's visit before it.
  const byStore = {};
  [...allVisits].sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(v => { (byStore[v.code] = byStore[v.code] || []).push(v); });
  const inRange = new Set(visits.map(v => v.id));
  const improved = [];
  Object.values(byStore).forEach(list => list.forEach((v, i) => {
    if (i === 0 || !inRange.has(v.id) || v.score == null || list[i - 1].score == null) return;
    const gain = v.score - list[i - 1].score;
    if (gain >= 0.05) improved.push({ code: v.code, date: v.date, from: list[i - 1].score, to: v.score, gain });
  }));
  improved.sort((a, b) => b.gain - a.gain);
  // Typed praise: the new Shout-outs box, and notes typed on a "Yes".
  const shoutouts = [];
  visits.forEach(v => {
    if (v.shoutouts) shoutouts.push({ code: v.code, date: v.date, by: v.by, text: v.shoutouts, kind: 'shoutout' });
    checklistItems(visitChecklist(v)).forEach(item => {
      const n = v.notes?.[item.id];
      if (n && v.answers?.[item.id] === 'yes') shoutouts.push({ code: v.code, date: v.date, by: v.by, text: n, item: item.label, kind: 'note' });
    });
  });
  const scored = visits.filter(v => v.score != null);
  return {
    visits: visits.length, stores: new Set(visits.map(v => v.code)).size,
    avg: scored.length ? scored.reduce((a, v) => a + v.score, 0) / scored.length : null,
    noCount, buckets: bucketList,
    topMissed: Object.entries(itemMisses).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, count]) => ({ label, count })),
    worstStores: Object.entries(storeMisses).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([code, count]) => ({ code, name: STORE_CODE_TO_NAME[code] || code, count })),
    good: { perfect, great, strongSections, improved, shoutouts },
  };
}

// Tilly's addition to the Shear Check block.
export function shearSummaryContext(visits) {
  if (!visits?.length) return '';
  const s = summarizeShearChecks(visits);
  const name = c => STORE_CODE_TO_NAME[c] || c;
  const lines = [`SHEAR CHECK SUMMARY (all visits on file, the Shear Check tab's summary): average ${pct(s.avg)}% over ${s.visits} visits at ${s.stores} stores; ${s.noCount} "No" answers.`];
  if (s.buckets.length) lines.push(`"No" answers by bucket: ${s.buckets.map(b => `${b.label} ${b.count} (${b.stores} stores; most: ${b.items.slice(0, 3).map(i => `${i.label} ${i.count}`).join(', ')})`).join('; ')}.`);
  const g = s.good;
  lines.push(`Shout-outs: ${g.perfect.length} perfect 100% visits${g.perfect.length ? ` (${g.perfect.slice(0, 8).map(v => `${name(v.code)} ${v.date}`).join(', ')})` : ''}; improved since their last visit: ${g.improved.slice(0, 8).map(i => `${name(i.code)} ${pct(i.from)}%→${pct(i.to)}%`).join(', ') || 'none'}; strongest sections: ${g.strongSections.slice(0, 3).map(x => `${x.title} (all Yes on ${x.clean} of ${x.visits} visits)`).join(', ') || 'n/a'}.`);
  g.shoutouts.slice(0, 20).forEach(x => lines.push(`Praise at ${name(x.code)} ${x.date}${x.item ? ` (${x.item})` : ''}: ${x.text.slice(0, 200)}`));
  return `${lines.join('\n')}\n`;
}

export const scStoreDl = code => getLeaderForStoreCode(code)?.leaderName || 'No DL';
