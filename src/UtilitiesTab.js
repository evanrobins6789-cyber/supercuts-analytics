import React, { useMemo, useState } from 'react';
import { analyzeUtilities, accountKey, changeText, kindLabel, limitsSet } from './utilityBills';
import { STORE_CODE_TO_NAME } from './storeDirectory';

// Utilities tab (owner only, 2026-12-22): emailed utility bills by store, what
// went up, and the ones that need a person. Data: src/utilityBills.js.

const money = n => (n == null ? '—' : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const day = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
const storeName = c => STORE_CODE_TO_NAME[c] || `Store ${c}`;
const STORES = Object.entries(STORE_CODE_TO_NAME).sort((a, b) => a[1].localeCompare(b[1]));

function Change({ c }) {
  if (!c) return <span className="ut-none">nothing to compare</span>;
  return <span className={c.dollars > 0 ? 'ut-up' : 'ut-down'}>{changeText(c)}</span>;
}

function LimitsCard({ limits, onSave }) {
  const [pct, setPct] = useState(limits?.pct || '');
  const [dollars, setDollars] = useState(limits?.dollars || '');
  const clean = v => (Number(v) > 0 ? Number(v) : null);
  return (
    <div className="ut-card">
      <p className="ut-title">Email me when a bill goes up by at least</p>
      <div className="ut-row">
        <label><input className="text-input ut-num" type="number" min="0" value={pct} onChange={e => setPct(e.target.value)} aria-label="Percent" /> %</label>
        <label>$ <input className="text-input ut-num" type="number" min="0" value={dollars} onChange={e => setDollars(e.target.value)} aria-label="Dollars" /></label>
        <button type="button" className="btn-primary ut-btn" onClick={() => onSave({ pct: clean(pct), dollars: clean(dollars) })}>Save</button>
      </div>
      <p className="ut-sub">{limitsSet(limits) ? 'Alerts are on. ' : 'No alerts are sent until you set one. '}Each bill is checked against the last bill and the same time last year. If you fill in both boxes, a bill has to pass both.</p>
    </div>
  );
}

function LookRow({ r, onFix }) {
  const [code, setCode] = useState(r.code || r.guess || '');
  const [amount, setAmount] = useState(r.amount ?? '');
  const ready = code && amount !== '' && Number.isFinite(Number(amount));
  return (
    <div className="ut-look">
      <div><strong>{r.provider}</strong> · {day(r.date)}{r.account ? ` · account ending ${r.account.slice(-4)}` : ''} <span className="ut-tag">{r.look}</span></div>
      <div className="ut-sub">{r.subject}{r.notes?.length ? ` (${r.notes.join('; ')})` : ''}</div>
      <div className="ut-row">
        <select className="text-input ut-store" value={code} onChange={e => setCode(e.target.value)} aria-label="Store">
          <option value="">Pick the store</option>
          {STORES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
        <label>$ <input className="text-input ut-num" type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} aria-label="Bill amount" /></label>
        <button type="button" className="btn-primary ut-btn" disabled={!ready} onClick={() => onFix(r, { code, amount: Number(amount) })}>Save</button>
        <button type="button" className="link-btn" onClick={() => onFix(r, { hidden: true })}>Not a bill</button>
      </div>
    </div>
  );
}

export default function UtilitiesTab({ util, status, onSaveSettings }) {
  const [query, setQuery] = useState('');
  const [onlyUp, setOnlyUp] = useState(false);
  const settings = util?.settings || {};
  const { rows, look, limits } = useMemo(() => analyzeUtilities(util), [util]);
  const q = query.trim().toLowerCase();
  const shown = rows.filter(r => !r.look && (!onlyUp || r.alert) && (!q || [storeName(r.code), r.provider, kindLabel(r.kind)].some(x => x.toLowerCase().includes(q))));

  const fix = (r, f) => {
    const next = { ...settings, fixes: { ...(settings.fixes || {}) }, accounts: { ...(settings.accounts || {}) } };
    if (f.hidden) next.fixes[r.id] = { hidden: true };
    else {
      // The store sticks to the account, so next month's bill files itself.
      if (r.account) next.accounts[accountKey(r)] = f.code;
      const one = { ...(r.account ? {} : { code: f.code }), ...(f.amount !== r.amount ? { amount: f.amount } : {}) };
      if (Object.keys(one).length) next.fixes[r.id] = { ...(next.fixes[r.id] || {}), ...one };
    }
    onSaveSettings(next);
  };

  if (!status.loaded) return <div className="tab-content"><p>Loading utility bills…</p></div>;
  if (status.error) return <div className="tab-content"><p>Couldn't load utility bills: {status.error}</p></div>;
  return (
    <div className="tab-content">
      <LimitsCard key={`${limits?.pct}|${limits?.dollars}`} limits={limits} onSave={l => onSaveSettings({ ...settings, limits: l })} />
      {!rows.length && <div className="ut-card"><p className="ut-title">No bills yet</p><p className="ut-sub">Bills show up here after they're forwarded to the data inbox with the SC-Utilities label and the script in Setup → Email Reports is updated.</p></div>}
      {look.length > 0 && (
        <div className="ut-card">
          <p className="ut-title">Needs a look ({look.length})</p>
          <p className="ut-sub">Pick a store once per account; later bills on that account file themselves.</p>
          {look.map(r => <LookRow key={`${r.id}|${r.code}|${r.amount}`} r={r} onFix={fix} />)}
        </div>
      )}
      {rows.length > look.length && (
        <div className="ut-card">
          <div className="ut-row">
            <input className="text-input ut-search" placeholder="Search store or company" value={query} onChange={e => setQuery(e.target.value)} />
            {limitsSet(limits) && <label><input type="checkbox" checked={onlyUp} onChange={e => setOnlyUp(e.target.checked)} /> Over my limit only</label>}
          </div>
          <div className="ut-scroll">
            <table className="ut-table">
              <thead><tr><th>Store</th><th>Company</th><th>Bill date</th><th>Amount</th><th>Usage</th><th>Vs last bill</th><th>Vs last year</th></tr></thead>
              <tbody>
                {shown.map(r => (
                  <tr key={r.id} className={r.alert ? 'ut-alert' : ''}>
                    <td>{storeName(r.code)}</td>
                    <td>{r.provider}<div className="ut-sub">{kindLabel(r.kind)}</div></td>
                    <td>{day(r.date)}{r.days ? <div className="ut-sub">{r.days} days</div> : null}</td>
                    <td className="ut-amt">{money(r.amount)}{r.amountIs === 'due' && <div className="ut-sub">amount due</div>}</td>
                    <td>{r.usage ? `${r.usage.toLocaleString('en-US')} ${r.unit}` : '—'}</td>
                    <td><Change c={r.prev} /></td>
                    <td><Change c={r.year} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <p className="ut-sub">Nothing matches.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
