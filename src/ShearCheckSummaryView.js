import React, { useMemo, useState } from 'react';
import { summarizeShearChecks, shearChecksByDl, scStoreDl } from './shearCheckSummary';
import { STORE_CODE_TO_NAME } from './storeDirectory';

// Shear Check tab's summary (2026-12-17): under the big "new Shear Check"
// button. What's going wrong (every "No" in buckets, like the Reviews tab)
// and what's going right (every "Yes" in the same buckets, plus shout-outs).
// Data: src/shearCheckSummary.js. 2026-12-22: DL cards at the top (tap one to
// see only that DL's stores), the DL's name beside every store, and full
// detail inside each bucket: by DL, then each item with its stores and notes.

const RANGES = [
  { key: 'month', label: 'This month' },
  { key: '90', label: 'Last 90 days' },
  { key: 'year', label: 'This year' },
  { key: 'all', label: 'All time' },
];
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function rangeStart(key) {
  const t = localToday();
  if (key === 'month') return `${t.slice(0, 7)}-01`;
  if (key === 'year') return `${t.slice(0, 4)}-01-01`;
  if (key === '90') { const d = new Date(); d.setDate(d.getDate() - 89); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  return '';
}
const fmtLong = iso => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};
const pct = s => (s == null ? '—' : `${Math.round(s * 100)}%`);
const scClass = s => (s == null ? '' : s >= 0.9 ? 'sc-good' : s >= 0.75 ? 'sc-ok' : 'sc-bad');
const storeName = c => STORE_CODE_TO_NAME[c] || `Store ${c}`;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const dlTag = name => (name === 'Unassigned' ? 'No DL' : `DL ${name}`);
function StoreDl({ code, dlFor }) {
  return <><b>{storeName(code)}</b> <span className="scs-dl-tag">{dlTag(dlFor(code))}</span></>;
}

// Inside a bucket: each DL's share, so it's clear whose stores to look at.
function BucketByDl({ bucket, dlFor, good }) {
  const by = {};
  bucket.byStore.forEach(x => {
    const name = dlFor(x.code);
    const d = by[name] = by[name] || { name, yes: 0, no: 0 };
    d.yes += x.yes; d.no += x.no;
  });
  const rate = d => d.yes / (d.yes + d.no);
  const rows = Object.values(by).sort((a, b) => (good ? rate(b) - rate(a) : b.no - a.no) || a.name.localeCompare(b.name));
  return (
    <>
      <p className="scs-detail-head">By DL</p>
      <div className="scs-dl-chips">
        {rows.map(d => (
          <span key={d.name} className="scs-dl-chip">
            <b>{d.name}</b> {good ? <><span className={scClass(rate(d))}>{pct(rate(d))} Yes</span> ({d.yes} of {d.yes + d.no})</> : <><span className={d.no ? 'sc-bad' : 'sc-good'}>{d.no} No</span> of {d.yes + d.no} checked</>}
          </span>
        ))}
      </div>
    </>
  );
}

function BadBucketBody({ bucket: b, dlFor }) {
  const missed = b.items.filter(i => i.no);
  const yesFixes = b.items.flatMap(i => i.notes.filter(n => n.kind === 'fix').map(n => ({ ...n, item: i.label })));
  return (
    <div className="scs-bucket-body" style={{ borderLeftColor: b.color }}>
      <p className="scs-bucket-sum">{b.no} No out of {b.total} checked ({pct(b.no / b.total)}) at {plural(b.stores, 'store')}{b.repeats > 0 && <> · <span className="sc-bad">{b.repeats} also No the visit before</span></>}</p>
      <BucketByDl bucket={b} dlFor={dlFor} />
      <p className="scs-detail-head">Item by item</p>
      {missed.map(i => (
        <div key={i.key} className="scs-detail-item">
          <p className="scs-detail-title">{i.label} <span className="scs-area">{i.area}</span></p>
          <p className="scs-detail-count"><span className="sc-bad">{i.no} No</span> of {i.no + i.yes} checked</p>
          {i.misses.map((m, k) => (
            <div key={k} className="scs-detail-row">
              <StoreDl code={m.code} dlFor={dlFor} /> <span className="scs-date">{fmtLong(m.date)}</span>{m.repeat && <span className="scs-repeat">No again</span>}
              {m.text ? <span className="scs-detail-note">{m.text}</span> : <span className="scs-detail-note scs-detail-note--none">No note typed</span>}
            </div>
          ))}
        </div>
      ))}
      {yesFixes.length > 0 && <>
        <p className="scs-detail-head">Marked Yes, but the note asks for something</p>
        {yesFixes.map((n, k) => (
          <div key={k} className="scs-detail-row">
            <StoreDl code={n.code} dlFor={dlFor} /> <span className="scs-date">{fmtLong(n.date)} · {n.item}</span>
            <span className="scs-detail-note">{n.text}</span>
          </div>
        ))}
      </>}
    </div>
  );
}

function GoodBucketBody({ bucket: b, dlFor }) {
  const notes = b.items.flatMap(i => i.notes.filter(n => n.kind !== 'fix').map(n => ({ ...n, item: i.label })));
  const groups = [['What leaders praised', notes.filter(n => n.kind === 'praise')], ['Other notes on Yes items', notes.filter(n => n.kind === 'note')]];
  const cleanByDl = {};
  b.cleanStores.forEach(c => { (cleanByDl[dlFor(c)] = cleanByDl[dlFor(c)] || []).push(storeName(c)); });
  return (
    <div className="scs-bucket-body scs-bucket-body--good">
      <p className="scs-bucket-sum">{b.yes} Yes out of {b.total} checked ({pct(b.rate)})</p>
      <BucketByDl bucket={b} dlFor={dlFor} good />
      <p className="scs-detail-head">Stores with every item Yes ({b.cleanStores.length} of {b.byStore.length})</p>
      {!b.cleanStores.length && <p className="comb-small">None in these dates.</p>}
      {Object.entries(cleanByDl).sort((x, y) => x[0].localeCompare(y[0])).map(([dl, names]) => <p key={dl} className="scs-item"><span className="scs-dl-tag">{dlTag(dl)}</span> {names.sort().join(', ')}</p>)}
      <p className="scs-detail-head">Item by item</p>
      {b.items.map(i => (
        <p key={i.key} className="scs-item"><b className={scClass(i.yes / (i.yes + i.no))}>{pct(i.yes / (i.yes + i.no))}</b> {i.label} <span className="scs-area">{i.area}</span> <span className="scs-date">{i.yes} of {i.yes + i.no}</span></p>
      ))}
      {groups.map(([title, list]) => list.length > 0 && (
        <React.Fragment key={title}>
          <p className="scs-detail-head">{title}</p>
          {list.map((n, k) => (
            <div key={k} className="scs-detail-row">
              <StoreDl code={n.code} dlFor={dlFor} /> <span className="scs-date">{fmtLong(n.date)} · {n.item}</span>
              <span className="scs-detail-note scs-detail-note--good">{n.text}</span>
            </div>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
}

// readOnly: a manager looking at their own store (no DL cards, nothing to start).
export default function ShearCheckSummaryView({ visits, stores = [], dlFor = scStoreDl, readOnly = false }) {
  const [range, setRange] = useState('90');
  const [dl, setDl] = useState('');
  const [openBucket, setOpenBucket] = useState(null); // 'bad:clean' | 'good:clean' | …
  const toggle = key => setOpenBucket(openBucket === key ? null : key);
  const from = rangeStart(range);
  const inDates = useMemo(() => visits.filter(v => !from || v.date >= from), [visits, from]);
  const dls = useMemo(() => shearChecksByDl(inDates, stores, dlFor, visits), [inDates, stores, dlFor, visits]);
  const shown = useMemo(() => inDates.filter(v => !dl || dlFor(v.code) === dl), [inDates, dl, dlFor]);
  const s = useMemo(() => summarizeShearChecks(shown, visits), [shown, visits]);
  const maxBucket = Math.max(1, ...s.buckets.map(b => b.count));
  const g = s.good;

  return (
    <div className="scs">
      <div className="comb-filters">
        <select className="text-input" value={range} onChange={e => setRange(e.target.value)} aria-label="Dates">
          {RANGES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
      </div>
      {!readOnly && dls.length > 0 && (
        <section className="scs-dls" aria-label="By District Leader">
          <div className="scs-dls-head">
            <p className="scs-dls-title">By District Leader</p>
            {dls.length > 1 && <p className="scs-dls-sub">Tap a name to see only their stores.</p>}
          </div>
          <div className="scs-dl-grid">
            {dls.length > 1 && (
              <button type="button" className={`scs-dl-card scs-dl-card--all ${!dl ? 'on' : ''}`} aria-pressed={!dl} onClick={() => setDl('')}>
                <span className="scs-dl-name">Every DL</span>
                <span className="scs-dl-line">{plural(inDates.length, 'visit')}</span>
              </button>
            )}
            {dls.map(d => (
              <button type="button" key={d.name} className={`scs-dl-card ${dl === d.name ? 'on' : ''}`} aria-pressed={dl === d.name} onClick={() => setDl(dl === d.name ? '' : d.name)}>
                <span className="scs-dl-top"><span className="scs-dl-name">{d.name}</span><span className={`scs-dl-score ${scClass(d.avg)}`}>{pct(d.avg)}</span></span>
                <span className="scs-dl-line">{d.visited} of {plural(d.storeCount, 'store')} visited{d.visits > 0 && ` · ${d.noCount} No`}</span>
                {d.worst && <span className="scs-dl-line scs-dl-extra">⚠ Most No's: {d.worst.label} ({d.worst.no})</span>}
                {d.best && <span className="scs-dl-line scs-dl-extra">✓ Strongest: {d.best.label} ({pct(d.best.rate)})</span>}
              </button>
            ))}
          </div>
        </section>
      )}
      {dl && <p className="scs-showing">Showing <b>{dl}</b>'s stores only. <button type="button" className="link-btn" onClick={() => setDl('')}>Show every DL</button></p>}
      {!shown.length ? (
        <div className="empty-state"><p className="empty-title">No Shear Checks in these dates</p><p>{readOnly ? 'Pick a longer range.' : `Pick a longer range${dl ? ', another DL' : ''}, or start one with the button above.`}</p></div>
      ) : (
        <>
          <div className="comb-kpis">
            <div className="comb-kpi"><span className={`comb-kpi-val ${scClass(s.avg)}`}>{pct(s.avg)}</span><span className="comb-kpi-label">Average score</span></div>
            <div className="comb-kpi"><span className="comb-kpi-val">{s.visits}</span><span className="comb-kpi-label">Visits · {s.stores} stores</span></div>
            <div className="comb-kpi comb-kpi--warn"><span className="comb-kpi-val">{s.noCount}</span><span className="comb-kpi-label">Items marked No</span></div>
            <div className="comb-kpi comb-kpi--good"><span className="comb-kpi-val">{g.perfect.length}</span><span className="comb-kpi-label">Perfect 100% visits</span></div>
            <div className="comb-kpi comb-kpi--good"><span className="comb-kpi-val">{g.improved.length}</span><span className="comb-kpi-label">Stores that improved</span></div>
          </div>

          <div className="comb-grid">
            <div className="sc-card comb-card">
              <p className="comb-card-title">⚠ What needs attention</p>
              <p className="comb-card-sub">Every item marked No, sorted into buckets. Tap a bucket to see the DLs, stores, items and notes.</p>
              {!s.buckets.length && <p className="comb-small">Nothing was marked No in these dates. 🎉</p>}
              {s.buckets.map(b => (
                <div key={b.key} className="scs-bucket">
                  <button type="button" className="comb-bar scs-bucket-btn" onClick={() => toggle(`bad:${b.key}`)} aria-expanded={openBucket === `bad:${b.key}`}>
                    <span className="comb-bar-label">{openBucket === `bad:${b.key}` ? '▾' : '▸'} {b.icon} {b.label}</span>
                    <span className="comb-bar-track"><span className="comb-bar-fill" style={{ width: `${(b.no / maxBucket) * 100}%`, background: b.color }} /></span>
                    <span className="comb-bar-n">{b.no}</span>
                  </button>
                  {openBucket !== `bad:${b.key}` && <p className="scs-bucket-peek">Most: {b.items.filter(i => i.no).slice(0, 2).map(i => `${i.label} (${i.no})`).join(' · ')}</p>}
                  {openBucket === `bad:${b.key}` && <BadBucketBody bucket={b} dlFor={dlFor} />}
                </div>
              ))}
            </div>
            <div className="sc-card comb-card scs-good">
              <p className="comb-card-title">✅ What's going right</p>
              <p className="comb-card-sub">The same buckets by how often items were marked Yes. Tap one for the DLs, stores, items and praise.</p>
              {s.goodBuckets.map(b => {
                const praise = b.items.reduce((n, i) => n + i.notes.filter(x => x.kind === 'praise').length, 0);
                return (
                  <div key={b.key} className="scs-bucket">
                    <button type="button" className="comb-bar scs-bucket-btn" onClick={() => toggle(`good:${b.key}`)} aria-expanded={openBucket === `good:${b.key}`}>
                      <span className="comb-bar-label">{openBucket === `good:${b.key}` ? '▾' : '▸'} {b.icon} {b.label}</span>
                      <span className="comb-bar-track"><span className="comb-bar-fill" style={{ width: `${b.rate * 100}%`, background: '#2E7D5B' }} /></span>
                      <span className="comb-bar-n">{pct(b.rate)}</span>
                    </button>
                    {openBucket !== `good:${b.key}` && <p className="scs-bucket-peek">{plural(b.cleanStores.length, 'store')} all Yes{praise > 0 && ` · ${plural(praise, 'praise note')}`}</p>}
                    {openBucket === `good:${b.key}` && <GoodBucketBody bucket={b} dlFor={dlFor} />}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="comb-grid">
            <div className="sc-card comb-card">
              <p className="comb-card-title">Most-missed items</p>
              {s.topMissed.map(i => <p key={i.key} className="scs-item"><b>{i.count}×</b> {i.label} <span className="scs-area">{i.area}</span></p>)}
              {!s.topMissed.length && <p className="comb-small">None.</p>}
            </div>
            {s.worstStores.length > 0 && (
              <div className="sc-card comb-card">
                <p className="comb-card-title">Stores with the most No's</p>
                {s.worstStores.map(x => <p key={x.code} className="scs-item">{x.count} · <StoreDl code={x.code} dlFor={dlFor} /></p>)}
              </div>
            )}
          </div>

          <div className="sc-card comb-card scs-good">
            <p className="comb-card-title">🎉 Shout-outs: what's going right</p>
            <p className="comb-card-sub">Shout-outs are important: share these with the teams.</p>
            <div className="comb-grid">
              <div>
                <p className="scs-good-head">💯 Perfect visits</p>
                {!g.perfect.length && <p className="comb-small">No 100% visits in these dates yet.</p>}
                {g.perfect.slice(0, 12).map(v => <p key={v.id} className="scs-item">✓ <StoreDl code={v.code} dlFor={dlFor} /> · {fmtLong(v.date)}{v.manager ? ` · manager ${v.manager}` : ''}</p>)}
                {g.great.length > 0 && <p className="comb-small">Also 90%+: {g.great.slice(0, 10).map(v => `${storeName(v.code)} (${pct(v.score)})`).join(', ')}</p>}
                <p className="scs-good-head">📈 Improved since their last visit</p>
                {!g.improved.length && <p className="comb-small">No store moved up 5+ points in these dates.</p>}
                {g.improved.slice(0, 10).map(i => <p key={`${i.code}-${i.date}`} className="scs-item"><StoreDl code={i.code} dlFor={dlFor} /> {pct(i.from)} → <span className="sc-good">{pct(i.to)}</span> <span className="comb-small">({fmtLong(i.date)})</span></p>)}
              </div>
              <div>
                <p className="scs-good-head">💪 Strongest areas</p>
                {g.strongSections.slice(0, 4).map(x => <p key={x.title} className="scs-item"><b>{x.title}</b>: all Yes on {x.clean} of {x.visits} visits ({pct(x.rate)})</p>)}
                <p className="scs-good-head">💬 What leaders wrote</p>
                {!g.shoutouts.length && <p className="comb-small">Type praise in the new "Shout-outs" box at the bottom of a Shear Check (or a note on a Yes) and it shows here.</p>}
                {g.shoutouts.slice(0, 12).map((x, k) => <p key={k} className="scs-note scs-note--good">“{x.text}” <span>· {storeName(x.code)} ({dlTag(dlFor(x.code))}), {fmtLong(x.date)}{x.item ? ` · ${x.item}` : ''}</span></p>)}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
