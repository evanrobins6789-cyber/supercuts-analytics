import React, { useMemo, useState } from 'react';
import { SIXTY_DETAIL_GROUPS, fmtSixty, NEW_STYLIST_DAYS, MIN_COMPARE_HOURS } from './sixtyDay';
import { STORE_CODE_TO_NAME } from './storeDirectory';

// 60 Day Stylists tab (2026-12-17). Data: buildSixtyDayData (src/sixtyDay.js),
// worked out in App.js. Table columns are sortable (tap a header), the list
// can be grouped by store or DL, and tapping a stylist opens their detail:
// per hour / per day / per cut numbers next to the average stylist in their
// state (60 Day Stylists left out), training, and comb forms.

const fmtLong = iso => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
const money = v => (v == null ? '—' : `$${Math.round(v).toLocaleString('en-US')}`);
const n0 = v => (v == null ? '—' : Math.round(v).toLocaleString('en-US'));

// Table columns. `get` = the sort value.
const COLS = [
  { key: 'name', label: 'Stylist', text: true, get: r => r.name.toLowerCase() },
  { key: 'training', label: 'HSA / Day 6', text: true, get: r => (r.training ? (r.training.status === 'done' ? 2 : 1) : 0) },
  { key: 'day', label: 'Day', get: r => r.day },
  { key: 'store', label: 'Store', text: true, get: r => (r.store || '~').toLowerCase() },
  { key: 'dl', label: 'DL', text: true, get: r => (r.dl || '~').toLowerCase() },
  { key: 'totalHours', label: 'Hours', get: r => r.totalHours },
  { key: 'haircuts', label: 'Cuts', get: r => r.haircuts },
  { key: 'cph', label: 'CPH', get: r => r.cph },
  { key: 'cpd', label: 'CPD', get: r => r.cpd },
  { key: 'tsth', label: 'TSTH', get: r => r.tsth },
  { key: 'retail', label: 'Retail $', get: r => r.retail },
  { key: 'bottles', label: 'Bottles', get: r => r.bottles },
  { key: 'combs', label: 'Comb Forms', get: r => r.combs.length },
];

export default function SixtyDayTab({ data, hasRoster, canRemove, onRemove, onRestore, canComb, onStartComb, presenting = false }) {
  const [query, setQuery] = useState('');
  const [groupBy, setGroupBy] = useState('none'); // 'none' | 'store' | 'dl'
  const [sort, setSort] = useState({ key: 'day', dir: 'asc' });
  const [noClassOnly, setNoClassOnly] = useState(false);
  const [open, setOpen] = useState(null); // row key
  const [removing, setRemoving] = useState(null); // row
  const rows = data?.rows || [];
  const noClass = rows.filter(r => !r.training).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter(r => (!noClassOnly || !r.training) && (!q || r.name.toLowerCase().includes(q) || (r.store || '').toLowerCase().includes(q) || (r.dl || '').toLowerCase().includes(q)));
    const col = COLS.find(c => c.key === sort.key) || COLS[2];
    const dir = sort.dir === 'asc' ? 1 : -1;
    list = [...list].sort((a, b) => {
      const x = col.get(a); const y = col.get(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (col.text ? String(x).localeCompare(String(y)) : x - y) * dir || a.name.localeCompare(b.name);
    });
    return list;
  }, [rows, query, noClassOnly, sort]);

  const groups = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', title: null, rows: shown }];
    const m = new Map();
    shown.forEach(r => {
      const k = groupBy === 'store' ? (r.store || 'No store matched yet') : (r.dl || 'No DL / not matched yet');
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, list]) => ({ key: k, title: k, rows: list }));
  }, [shown, groupBy]);

  const tapSort = key => setSort(prev => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: COLS.find(c => c.key === key)?.text || key === 'day' ? 'asc' : 'desc' }));
  const avg = (list, k) => { const v = list.map(r => r[k]).filter(x => x != null && Number.isFinite(x)); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; };
  const withData = rows.filter(r => r.totalHours > 0);

  if (!hasRoster) {
    return (
      <div className="tab-content">
        <div className="empty-state">
          <p className="empty-title">No employee start-date file uploaded</p>
          <p>Go to Setup → Historical Import (or Upload) and add the "Employee Start Dates" file to see your 60 Day Stylists.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="tab-content sixty-tab">
      <div className="sixty-hero">
        <div>
          <p className="sixty-hero-title">🌱 60 Day Stylists</p>
          <p className="sixty-hero-sub">Everyone who started in the last {NEW_STYLIST_DAYS} days. Numbers are since their first day, through {fmtLong(data.latest)}. Tap a name for their per hour and per day numbers next to the average stylist in their state.</p>
        </div>
      </div>
      <div className="sixty-kpis">
        <div className="sixty-kpi"><span className="sixty-kpi-val">{rows.length}</span><span className="sixty-kpi-label">60 Day Stylists</span></div>
        <button type="button" className={`sixty-kpi sixty-kpi--warn ${noClassOnly ? 'on' : ''}`} onClick={() => setNoClassOnly(v => !v)} title="Show only these">
          <span className="sixty-kpi-val">{noClass}</span><span className="sixty-kpi-label">No HSA / Day 6 class {noClassOnly ? '✓' : ''}</span>
        </button>
        <div className="sixty-kpi"><span className="sixty-kpi-val">{fmtSixty('num1', avg(withData, 'cpd'))}</span><span className="sixty-kpi-label">Avg cuts per day</span></div>
        <div className="sixty-kpi"><span className="sixty-kpi-val">{fmtSixty('num2', avg(withData, 'cph'))}</span><span className="sixty-kpi-label">Avg cuts per hour</span></div>
        <div className="sixty-kpi"><span className="sixty-kpi-val">{rows.filter(r => r.combs.length).length}</span><span className="sixty-kpi-label">With a comb form</span></div>
      </div>

      <div className="sixty-controls">
        <input type="search" className="text-input sixty-search" placeholder="Search name, store or DL…" value={query} onChange={e => setQuery(e.target.value)} />
        <div className="view-toggle" role="group" aria-label="Group by">
          {[['none', 'Everyone'], ['store', 'By store'], ['dl', 'By DL']].map(([k, label]) => (
            <button key={k} type="button" className={`view-toggle-btn ${groupBy === k ? 'active' : ''}`} onClick={() => setGroupBy(k)}>{label}</button>
          ))}
        </div>
      </div>
      {noClass > 0 && !noClassOnly && <p className="sixty-hsa-note">⚠ {noClass} of {rows.length} haven't done or signed up for an HSA or Day 6 class. They're in red below. Tap the red box above to see only them.</p>}

      {groups.map(g => (
        <div key={g.key} className="sixty-group">
          {g.title && <p className="sixty-group-title">{g.title} <span>{g.rows.length} stylist{g.rows.length === 1 ? '' : 's'}</span></p>}
          <div className="ledger-scroll sixty-scroll">
            <table className="ledger-table sixty-table">
              <thead>
                <tr>
                  {COLS.map(c => (
                    <th key={c.key} className={`${c.key === 'name' ? 'ledger-name-col' : c.text ? 'ledger-text-col' : ''} sixty-th`} aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" className="sixty-sort" onClick={() => tapSort(c.key)} title={`Sort by ${c.label}`}>
                        {c.label}{sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {g.rows.map(r => (
                  <React.Fragment key={r.key}>
                    <tr className={`sixty-row ${r.training ? '' : 'sixty-no-hsa'} ${open === r.key ? 'sixty-row--open' : ''}`} onClick={() => setOpen(open === r.key ? null : r.key)}>
                      <td className="ledger-name-col">
                        <button type="button" className="sixty-name" aria-expanded={open === r.key}>
                          <span className="sixty-caret">{open === r.key ? '▾' : '▸'}</span>{r.name}
                        </button>
                      </td>
                      <td className="ledger-text-col">{r.training
                        ? <span className={`sixty-hsa sixty-hsa--${r.training.status}`}>{r.training.status === 'done' ? '✓ Took' : '📅 Signed up'} {r.training.kind} · {fmtLong(r.training.date)}</span>
                        : <span className="sixty-hsa sixty-hsa--none">Not signed up</span>}</td>
                      <td title={`Started ${fmtLong(r.startDate)}`}>{r.day + 1}</td>
                      <td className="ledger-text-col">{r.store || '—'}</td>
                      <td className="ledger-text-col">{r.dl || '—'}</td>
                      <td>{r.matched ? fmtSixty('num1', r.totalHours) : '—'}</td>
                      <td>{r.matched ? n0(r.haircuts) : '—'}</td>
                      <td>{fmtSixty('num2', r.cph)}</td>
                      <td>{fmtSixty('num1', r.cpd)}</td>
                      <td>{fmtSixty('money2', r.tsth)}</td>
                      <td>{r.matched ? money(r.retail) : '—'}</td>
                      <td>{r.matched ? n0(r.bottles) : '—'}</td>
                      <td>{r.combs.length ? <span className="sixty-combs">{r.combs.filter(c => c.color === 'blue').length > 0 && <span className="comb-dot comb-dot--blue">{r.combs.filter(c => c.color === 'blue').length}</span>}{r.combs.filter(c => c.color === 'red').length > 0 && <span className="comb-dot comb-dot--red">{r.combs.filter(c => c.color === 'red').length}</span>}</span> : '—'}</td>
                    </tr>
                    {open === r.key && (
                      <tr className="sixty-detail-row">
                        <td colSpan={COLS.length}>
                          <SixtyDetail r={r} stateAvg={data.stateAvg?.[r.state]} canRemove={canRemove && !presenting} onRemove={() => setRemoving(r)} canComb={canComb && !presenting} onStartComb={onStartComb} />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {!shown.length && <p className="empty-note" style={{ textAlign: 'center' }}>{noClassOnly && !query.trim() ? 'Everyone has done or signed up for an HSA or Day 6 class.' : query.trim() ? `No 60 Day Stylists match "${query}".` : 'Nobody started in the last 60 days.'}</p>}
      {rows.some(r => !r.matched) && (
        <p className="ledger-footnote">⚠ {rows.filter(r => !r.matched).length} {rows.filter(r => !r.matched).length === 1 ? "person has" : 'people have'} no hours or sales on file yet: no shift uploaded yet, or their name is spelled differently on the start-date list and in Zenoti.</p>
      )}
      <p className="ledger-footnote">CPD = cuts per day worked. Bottles count from Sales-Accrual files uploaded from Dec 17, 2026 on; re-upload the last 60 days of Sales-Accrual (Setup → Historical Import) to fill in earlier bottles. HSA / Day 6 counts any HSA, HSA Cert or Day 6 class on the HSA calendar they took or signed up for.</p>

      {canRemove && data.removedRows?.length > 0 && (
        <div className="sixty-removed">
          <p className="sixty-group-title">Taken off this list <span>{data.removedRows.length}</span></p>
          {data.removedRows.map(r => (
            <div key={r.key} className="sixty-removed-row">
              <span><strong>{r.name}</strong> · started {fmtLong(r.startDate)} · removed {r.at ? fmtLong(r.at.slice(0, 10)) : ''}{r.by ? ` by ${r.by}` : ''}</span>
              <button type="button" className="link-btn" disabled={presenting} onClick={() => onRestore(r.key, r.name)}>Put back</button>
            </div>
          ))}
        </div>
      )}
      {removing && <RemoveDialog row={removing} onCancel={() => setRemoving(null)} onConfirm={() => { onRemove(removing.key, removing.name); setRemoving(null); setOpen(null); }} />}
    </div>
  );
}

// Higher is better for every stat shown. Within ±3% counts as "about the same".
function Compare({ mine, avg, fmt }) {
  if (mine == null || avg == null || !avg) return <span className="sixty-cmp sixty-cmp--na">{avg == null ? 'no state average' : '—'}</span>;
  const diff = (mine - avg) / avg;
  const cls = diff >= 0.03 ? 'up' : diff <= -0.03 ? 'down' : 'same';
  return <span className={`sixty-cmp sixty-cmp--${cls}`}>{cls === 'same' ? '≈ avg' : `${diff > 0 ? '▲' : '▼'} ${Math.abs(Math.round(diff * 100))}%`} <em>avg {fmtSixty(fmt, avg)}</em></span>;
}

function SixtyDetail({ r, stateAvg, canRemove, onRemove, canComb, onStartComb }) {
  return (
    <div className="sixty-detail">
      <div className="sixty-detail-head">
        <div>
          <p className="sixty-detail-name">{r.name}</p>
          <p className="sixty-detail-sub">Day {r.day + 1} of {NEW_STYLIST_DAYS} · started {fmtLong(r.startDate)}{r.store ? ` · ${r.store}` : ''}{r.dl ? ` · DL ${r.dl}` : ''} · {fmtSixty('num1', r.totalHours)} hours over {r.days} day{r.days === 1 ? '' : 's'} worked</p>
        </div>
        <div className="sixty-detail-btns">
          {canComb && <button type="button" className="sixty-comb-btn sixty-comb-btn--blue" onClick={() => onStartComb('blue-comb', r)}>🔵 Blue Comb Form</button>}
          {canComb && <button type="button" className="sixty-comb-btn sixty-comb-btn--red" onClick={() => onStartComb('red-comb', r)}>🔴 Red Comb Form</button>}
          {canRemove && <button type="button" className="link-btn sixty-remove" onClick={onRemove}>Remove from 60 Day list</button>}
        </div>
      </div>
      {!r.matched ? (
        <p className="empty-note">No hours or sales on file for {r.name} yet.</p>
      ) : (
        <>
          <p className="sixty-cmp-note">Compared with the average {r.state} stylist over the last {NEW_STYLIST_DAYS} days{stateAvg ? ` (${stateAvg.people} stylists with ${MIN_COMPARE_HOURS}+ hours; 60 Day Stylists left out)` : ''}. Green = above average.</p>
          <div className="sixty-stat-groups">
            {SIXTY_DETAIL_GROUPS.map(g => (
              <div key={g.title} className="sixty-stat-group">
                <p className="sixty-stat-title">{g.title}</p>
                {g.items.map(it => (
                  <div key={it.key} className="sixty-stat">
                    <span className="sixty-stat-label">{it.label}</span>
                    <span className="sixty-stat-val">{fmtSixty(it.fmt, r[it.key])}</span>
                    <Compare mine={r[it.key]} avg={stateAvg?.[it.key]} fmt={it.fmt} />
                  </div>
                ))}
              </div>
            ))}
            <div className="sixty-stat-group">
              <p className="sixty-stat-title">Totals since day 1</p>
              {[['Sales', money(r.sales)], ['Cuts', n0(r.haircuts)], ['Retail', `${money(r.retail)} · ${n0(r.bottles)} bottles`], ['Color', money(r.colorSales)], ['Signature Services', `${n0(r.signatureSCount)} · ${money(r.signatureS)}`], ['Other services', money(r.otherServices)], ['Days worked', n0(r.days)]].map(([k, v]) => (
                <div key={k} className="sixty-stat"><span className="sixty-stat-label">{k}</span><span className="sixty-stat-val">{v}</span></div>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="sixty-detail-foot">
        <p><strong>HSA / Day 6:</strong> {r.training ? `${r.training.status === 'done' ? 'Took' : 'Signed up for'} ${r.training.kind} on ${fmtLong(r.training.date)}` : <span className="sixty-hsa--none">Not done or signed up yet</span>}</p>
        <div>
          <strong>Comb forms:</strong> {r.combs.length ? '' : 'none'}
          {r.combs.map(c => (
            <div key={c.id} className={`sixty-comb sixty-comb--${c.color}`}>
              <span className="sixty-comb-head">{c.color === 'blue' ? '🔵' : '🔴'} {c.title} · {fmtLong(c.date)}{c.occurrence ? ` · form #${c.occurrence}` : ''} · {STORE_CODE_TO_NAME[c.code] || c.code}{c.by ? ` · by ${c.by}` : ''}</span>
              {c.step && <span className="sixty-comb-step">{c.done ? '✓ Done: ' : 'Next: '}{c.step}</span>}
              {c.summary && <span className="sixty-comb-text">{c.summary.length > 260 ? `${c.summary.slice(0, 260)}…` : c.summary}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Remove someone from the list: type their name to confirm (user, 2026-12-17).
function RemoveDialog({ row, onCancel, onConfirm }) {
  const [typed, setTyped] = useState('');
  const ok = typed.trim().replace(/\s+/g, ' ').toLowerCase() === row.name.trim().replace(/\s+/g, ' ').toLowerCase();
  return (
    <div className="news-modal-overlay" onClick={onCancel}>
      <div className="news-modal-panel sixty-remove-panel" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Remove from the 60 Day list">
        <button type="button" className="news-modal-close" onClick={onCancel} aria-label="Close">✕</button>
        <p className="lease-card-title">Remove from the 60 Day list?</p>
        <p className="section-hint">{row.name} won't show on this tab, and their 60 / 90 DAY STYLIST tag goes away everywhere. Their sales, hours and comb forms aren't touched. You can put them back from the bottom of this tab.</p>
        <p className="sixty-remove-ask">To confirm, type their name exactly:</p>
        <p className="sixty-remove-name">{row.name}</p>
        <input type="text" className="text-input" autoFocus value={typed} onChange={e => setTyped(e.target.value)} placeholder={row.name} aria-label="Type the name to confirm"
          onKeyDown={e => { if (e.key === 'Enter' && ok) onConfirm(); }} />
        <div className="sixty-remove-btns">
          <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn-primary sixty-remove-go" disabled={!ok} onClick={onConfirm}>Remove {row.name}</button>
        </div>
      </div>
    </div>
  );
}
