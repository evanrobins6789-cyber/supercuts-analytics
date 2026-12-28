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
  'q-mw9hmztubcqb16': 'clean', // added question "Mirrors, stylist station and chairs are clean..." (user, 2026-12-28)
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

// A note typed on a "Yes" isn't always praise ("Remove Halloween graphics"), so
// each one is sorted by its wording: 'fix' (something still to do), 'praise',
// or 'note' when it's neither. A fix wins when a note has both.
const FIX_RE = /\b(needs?|needed|remove|make sure|be sure|should|would benefit|missing|remember|replace|fix|broken|expired|clean the|wipe|move (to|the|your)|not work\w*|doesn['’]?t|does not|isn['’]?t|aren['’]?t|don['’]?t|no current|too low|get rid|update the|please|must|requested|faded|dirty|dust|dusty|stained|stains|ripped|torn|worn|worn off|warn off|peeling|bubbled|leaking|avoid|reminder|not updated|are off|enhancement would)\b|^\s*(add|use|update|cover|shake|try|go thr\w+|no|put|keep)\b/i;
const PRAISE_RE = /\b(great|good|amazing|awesome|excellent|super|love|loved|perfect|beautiful\w*|fantastic|wonderful|nice\w*|well done|well organized|friendly|kudos|proud|spotless|impress\w*|best|improved|outstanding|fabulous|very clean|looks? clean|nice job|thank)\b/i;
export function yesNoteKind(text) {
  if (FIX_RE.test(text || '')) return 'fix';
  return PRAISE_RE.test(text || '') ? 'praise' : 'note';
}

export const scStoreDl = code => getLeaderForStoreCode(code)?.leaderName || 'Unassigned';

const pct = s => (s == null ? null : Math.round(s * 100));

// visits: salonCheckList(...) entries (newest first), already date/store filtered.
// allVisits: every visit (for "improved since the visit before").
export function summarizeShearChecks(visits, allVisits = visits) {
  const buckets = {};
  const storeMisses = {};
  let noCount = 0;
  // The store's visit just before each one, to tag a repeat "No".
  const prevVisit = {};
  const lastSeen = {};
  [...allVisits].sort((x, y) => (x.date || '').localeCompare(y.date || '') || (x.savedAt || '').localeCompare(y.savedAt || '')).forEach(v => {
    prevVisit[v.id] = lastSeen[v.code] || null;
    lastSeen[v.code] = v;
  });
  // Every bucket counts both sides: its No answers (what needs attention) and
  // its Yes answers (what's going right). Items keep their area, since two
  // areas can have the same question ("Trash emptied").
  visits.forEach(v => {
    visitChecklist(v).forEach(sec => sec.items.forEach(item => {
      const a = v.answers?.[item.id];
      if (a !== 'yes' && a !== 'no') return;
      const key = scBucketFor(item);
      const bucket = buckets[key] = buckets[key] || { ...scBucketInfo(key), key, yes: 0, no: 0, items: {}, byStore: {} };
      const itemKey = `${item.id}|${item.label}`;
      const it = bucket.items[itemKey] = bucket.items[itemKey] || { key: itemKey, label: item.label, area: sec.title, yes: 0, no: 0, misses: [], notes: [] };
      const st = bucket.byStore[v.code] = bucket.byStore[v.code] || { code: v.code, yes: 0, no: 0 };
      bucket[a] += 1; it[a] += 1; st[a] += 1;
      const text = v.notes?.[item.id] || '';
      if (a === 'no') {
        noCount += 1;
        storeMisses[v.code] = (storeMisses[v.code] || 0) + 1;
        it.misses.push({ code: v.code, date: v.date, text, repeat: prevVisit[v.id]?.answers?.[item.id] === 'no' });
      } else if (text) {
        it.notes.push({ code: v.code, date: v.date, text, kind: yesNoteKind(text) });
      }
    }));
  });
  const all = Object.values(buckets).map(b => {
    const items = Object.values(b.items);
    const byStore = Object.values(b.byStore);
    return {
      ...b, items, byStore,
      count: b.no, total: b.yes + b.no, rate: b.yes / (b.yes + b.no),
      stores: byStore.filter(x => x.no).length,
      cleanStores: byStore.filter(x => !x.no).map(x => x.code),
      repeats: items.reduce((n, i) => n + i.misses.filter(m => m.repeat).length, 0),
    };
  });
  const bucketList = all.filter(b => b.no).map(b => ({ ...b, items: [...b.items].sort((x, y) => y.no - x.no || y.no / (y.no + y.yes) - x.no / (x.no + x.yes)) })).sort((x, y) => y.no - x.no);
  const goodBuckets = all.filter(b => b.yes).map(b => ({ ...b, items: [...b.items].sort((x, y) => y.yes / (y.no + y.yes) - x.yes / (x.no + x.yes) || y.yes - x.yes) })).sort((x, y) => y.rate - x.rate || y.yes - x.yes);
  const missedItems = all.flatMap(b => b.items).filter(i => i.no).sort((x, y) => y.no - x.no);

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
  // Typed praise: the Shout-outs box, and praise typed as a note on a "Yes".
  const shoutouts = [];
  visits.forEach(v => {
    if (v.shoutouts) shoutouts.push({ code: v.code, date: v.date, by: v.by, text: v.shoutouts, kind: 'shoutout' });
    checklistItems(visitChecklist(v)).forEach(item => {
      const n = v.notes?.[item.id];
      if (n && v.answers?.[item.id] === 'yes' && yesNoteKind(n) === 'praise') shoutouts.push({ code: v.code, date: v.date, by: v.by, text: n, item: item.label, kind: 'note' });
    });
  });
  const scored = visits.filter(v => v.score != null);
  return {
    visits: visits.length, stores: new Set(visits.map(v => v.code)).size,
    avg: scored.length ? scored.reduce((a, v) => a + v.score, 0) / scored.length : null,
    noCount, buckets: bucketList, goodBuckets,
    topMissed: missedItems.slice(0, 8).map(i => ({ key: i.key, label: i.label, area: i.area, count: i.no, total: i.no + i.yes })),
    worstStores: Object.entries(storeMisses).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([code, count]) => ({ code, name: STORE_CODE_TO_NAME[code] || code, count })),
    good: { perfect, great, strongSections, improved, shoutouts },
  };
}

// One row per DL for the cards at the top of the tab, including DLs with no
// visits yet. stores: every store the person can see. dlFor: code => DL name.
export function shearChecksByDl(visits, stores, dlFor = scStoreDl, allVisits = visits) {
  const by = {};
  const get = name => (by[name] = by[name] || { name, codes: new Set(), visits: [] });
  (stores || []).forEach(s => get(dlFor(s.code)).codes.add(s.code));
  visits.forEach(v => { const d = get(dlFor(v.code)); d.codes.add(v.code); d.visits.push(v); });
  return Object.values(by).map(d => {
    const s = summarizeShearChecks(d.visits, allVisits);
    return {
      name: d.name, storeCount: d.codes.size, visited: s.stores, visits: s.visits, avg: s.avg, noCount: s.noCount,
      worst: s.buckets[0] || null, best: s.goodBuckets[0] || null, repeats: s.buckets.reduce((n, b) => n + b.repeats, 0),
    };
  }).sort((a, b) => (a.name === 'Unassigned') - (b.name === 'Unassigned') || a.name.localeCompare(b.name));
}

// Tilly's addition to the Shear Check block.
export function shearSummaryContext(visits, dlFor = scStoreDl) {
  if (!visits?.length) return '';
  const s = summarizeShearChecks(visits);
  const name = c => STORE_CODE_TO_NAME[c] || c;
  const lines = [`SHEAR CHECK SUMMARY (all visits on file, the Shear Check tab's summary): average ${pct(s.avg)}% over ${s.visits} visits at ${s.stores} stores; ${s.noCount} "No" answers.`];
  if (s.buckets.length) lines.push(`"No" answers by bucket: ${s.buckets.map(b => `${b.label} ${b.count} (${b.stores} stores; most: ${b.items.filter(i => i.no).slice(0, 3).map(i => `${i.label} [${i.area}] ${i.no}`).join(', ')})`).join('; ')}.`);
  lines.push(`Yes rate by bucket: ${s.goodBuckets.map(b => `${b.label} ${pct(b.rate)}% (${b.yes} of ${b.total})`).join('; ')}.`);
  lines.push(`By DL: ${shearChecksByDl(visits, [], dlFor).map(d => `${d.name} average ${pct(d.avg)}%, ${d.visits} visits, ${d.noCount} No${d.worst ? `, most in ${d.worst.label} (${d.worst.no})` : ''}`).join('; ')}.`);
  const g = s.good;
  lines.push(`Shout-outs: ${g.perfect.length} perfect 100% visits${g.perfect.length ? ` (${g.perfect.slice(0, 8).map(v => `${name(v.code)} ${v.date}`).join(', ')})` : ''}; improved since their last visit: ${g.improved.slice(0, 8).map(i => `${name(i.code)} ${pct(i.from)}%→${pct(i.to)}%`).join(', ') || 'none'}; strongest sections: ${g.strongSections.slice(0, 3).map(x => `${x.title} (all Yes on ${x.clean} of ${x.visits} visits)`).join(', ') || 'n/a'}.`);
  g.shoutouts.slice(0, 20).forEach(x => lines.push(`Praise at ${name(x.code)} ${x.date}${x.item ? ` (${x.item})` : ''}: ${x.text.slice(0, 200)}`));
  return `${lines.join('\n')}\n`;
}
