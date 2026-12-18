import React, { useMemo, useState } from 'react';
import { summarizeShearChecks, scStoreDl } from './shearCheckSummary';
import { STORE_CODE_TO_NAME } from './storeDirectory';

// Shear Check tab's summary (2026-12-17): under the big "new Shear Check"
// button. What's going wrong (every "No" in buckets, like the Reviews tab)
// and what's going right (shout-outs). Data: src/shearCheckSummary.js.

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

export default function ShearCheckSummaryView({ visits }) {
  const [range, setRange] = useState('90');
  const [dl, setDl] = useState('');
  const [openBucket, setOpenBucket] = useState(null);
  const from = rangeStart(range);
  const dls = useMemo(() => [...new Set(visits.map(v => scStoreDl(v.code)))].sort(), [visits]);
  const shown = useMemo(() => visits.filter(v => (!from || v.date >= from) && (!dl || scStoreDl(v.code) === dl)), [visits, from, dl]);
  const s = useMemo(() => summarizeShearChecks(shown, visits), [shown, visits]);
  const maxBucket = Math.max(1, ...s.buckets.map(b => b.count));
  const g = s.good;

  return (
    <div className="scs">
      <div className="comb-filters">
        <select className="text-input" value={range} onChange={e => setRange(e.target.value)} aria-label="Dates">
          {RANGES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
        {dls.length > 1 && (
          <select className="text-input" value={dl} onChange={e => setDl(e.target.value)} aria-label="District Leader">
            <option value="">Every DL</option>
            {dls.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        )}
      </div>
      {!shown.length ? (
        <div className="empty-state"><p className="empty-title">No Shear Checks in these dates</p><p>Pick a longer range, or start one with the button above.</p></div>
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
              <p className="comb-card-sub">Every item marked No, sorted into buckets. Tap a bucket to see the items, stores and notes.</p>
              {!s.buckets.length && <p className="comb-small">Nothing was marked No in these dates. 🎉</p>}
              {s.buckets.map(b => (
                <div key={b.key} className="scs-bucket">
                  <button type="button" className="comb-bar scs-bucket-btn" onClick={() => setOpenBucket(openBucket === b.key ? null : b.key)} aria-expanded={openBucket === b.key}>
                    <span className="comb-bar-label">{b.icon} {b.label}</span>
                    <span className="comb-bar-track"><span className="comb-bar-fill" style={{ width: `${(b.count / maxBucket) * 100}%`, background: b.color }} /></span>
                    <span className="comb-bar-n">{b.count}</span>
                  </button>
                  {openBucket === b.key && (
                    <div className="scs-bucket-body">
                      <p className="comb-small">{b.stores} store{b.stores === 1 ? '' : 's'}</p>
                      {b.items.map(i => <p key={i.label} className="scs-item"><b>{i.count}×</b> {i.label}</p>)}
                      {b.notes.slice(0, 8).map((n, k) => <p key={k} className="scs-note">“{n.text}” <span>· {storeName(n.code)}, {fmtLong(n.date)}</span></p>)}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="sc-card comb-card">
              <p className="comb-card-title">Most-missed items</p>
              {s.topMissed.map(i => <p key={i.label} className="scs-item"><b>{i.count}×</b> {i.label}</p>)}
              {!s.topMissed.length && <p className="comb-small">None.</p>}
              {s.worstStores.length > 0 && <>
                <p className="comb-card-title comb-card-title--sp">Stores with the most No's</p>
                {s.worstStores.map(x => <p key={x.code} className="scs-item"><b>{x.count}</b> {x.name}</p>)}
              </>}
            </div>
          </div>

          <div className="sc-card comb-card scs-good">
            <p className="comb-card-title">🎉 Shout-outs: what's going right</p>
            <p className="comb-card-sub">Shout-outs are important: share these with the teams.</p>
            <div className="comb-grid">
              <div>
                <p className="scs-good-head">💯 Perfect visits</p>
                {!g.perfect.length && <p className="comb-small">No 100% visits in these dates yet.</p>}
                {g.perfect.slice(0, 12).map(v => <p key={v.id} className="scs-item">✓ <b>{storeName(v.code)}</b> · {fmtLong(v.date)}{v.manager ? ` · manager ${v.manager}` : ''}</p>)}
                {g.great.length > 0 && <p className="comb-small">Also 90%+: {g.great.slice(0, 10).map(v => `${storeName(v.code)} (${pct(v.score)})`).join(', ')}</p>}
                <p className="scs-good-head">📈 Improved since their last visit</p>
                {!g.improved.length && <p className="comb-small">No store moved up 5+ points in these dates.</p>}
                {g.improved.slice(0, 10).map(i => <p key={`${i.code}-${i.date}`} className="scs-item"><b>{storeName(i.code)}</b> {pct(i.from)} → <span className="sc-good">{pct(i.to)}</span> <span className="comb-small">({fmtLong(i.date)})</span></p>)}
              </div>
              <div>
                <p className="scs-good-head">💪 Strongest areas</p>
                {g.strongSections.slice(0, 4).map(x => <p key={x.title} className="scs-item"><b>{x.title}</b>: all Yes on {x.clean} of {x.visits} visits ({pct(x.rate)})</p>)}
                <p className="scs-good-head">💬 What leaders wrote</p>
                {!g.shoutouts.length && <p className="comb-small">Type praise in the new "Shout-outs" box at the bottom of a Shear Check (or a note on a Yes) and it shows here.</p>}
                {g.shoutouts.slice(0, 12).map((x, k) => <p key={k} className="scs-note scs-note--good">“{x.text}” <span>· {storeName(x.code)}, {fmtLong(x.date)}{x.item ? ` · ${x.item}` : ''}</span></p>)}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
