import React, { useCallback, useEffect, useRef, useState } from 'react';
import { pointsBalance, pointsListRewards, pointsRedeem } from './auth';
import { NEST_OPEN, STARTER_REWARDS, groupRewards, withIdeas } from './nestConfig';

// Tillie's Nest: spend points on rewards, 1 point = $1. Just the shop; the
// reward list, the orders to fill and everyone's balances are in Setup >
// Rewards. Until NEST_OPEN, leadership sees it with a sample balance and
// nothing can be redeemed.
const SAMPLES = [0, 10, 25, 50, 100];
const ICONS = [[/cash/i, '💵'], [/amazon/i, '📦'], [/visa|mastercard/i, '💳'], [/target/i, '🎯'], [/dunkin|starbucks|coffee/i, '☕'], [/gift card/i, '🎁'], [/sweatshirt|hoodie/i, '🧥'], [/shirt/i, '👕'], [/\bhat\b/i, '🧢'], [/tumbler/i, '🥤'], [/tote/i, '👜'], [/case/i, '💼'], [/shears/i, '✂️'], [/clipper|trimmer/i, '💈'], [/dryer/i, '💨']];
const iconFor = name => (ICONS.find(([re]) => re.test(name)) || [null, '⭐'])[1];
const fmtDay = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function TilliesNestTab({ token, showToast }) {
  const [rewards, setRewards] = useState(null); // null = loading
  const [mine, setMine] = useState({ balance: 0, transactions: [] });
  const [sample, setSample] = useState(25);
  const [busyId, setBusyId] = useState(null);

  // App makes a new showToast every render; the ref keeps that from reloading.
  const toastRef = useRef(showToast);
  toastRef.current = showToast;
  const load = useCallback(() => {
    pointsListRewards(token).then(r => {
      const saved = r.ok ? r.rewards : [];
      setRewards(!NEST_OPEN && r.ok && !saved.length ? STARTER_REWARDS : saved.filter(x => x.active));
      if (!r.ok) toastRef.current(r.error, 'error');
    });
    if (NEST_OPEN) pointsBalance(token).then(r => { if (r.ok) setMine(r); });
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const balance = NEST_OPEN ? mine.balance : sample;
  const redeem = async r => {
    if (!NEST_OPEN) { showToast(`Preview: this would spend ${r.cost} points on ${r.name}, $${r.cost}. Nothing was redeemed.`); return; }
    if (!window.confirm(`Spend ${r.cost} points on ${r.name}, $${r.cost}?`)) return;
    setBusyId(r.id);
    const res = await pointsRedeem(token, r.id);
    setBusyId(null);
    if (!res.ok) { showToast(res.error, 'error'); return; }
    showToast(`Redeemed ${r.name}, $${r.cost}. You have ${res.balance} points left.`);
    load();
  };

  const sections = groupRewards(rewards && withIdeas(rewards));
  return (
    <div className="tab-content nest">
      {!NEST_OPEN && (
        <div className="nest-preview">
          <p className="nest-preview-text"><b>Only leadership can see this page.</b> Pick a sample balance to see how it looks. Nothing can be redeemed yet.</p>
          <div className="nest-samples" role="group" aria-label="Sample balance">
            {SAMPLES.map(n => <button key={n} type="button" className={`nest-sample ${sample === n ? 'on' : ''}`} aria-pressed={sample === n} onClick={() => setSample(n)}>{n}</button>)}
          </div>
        </div>
      )}

      <div className="points-header-card nest-balance">
        <div>
          <p className="points-header-label">{NEST_OPEN ? 'Your points' : 'Sample balance'}</p>
          <p className="points-header-balance">{balance} <span className="nest-balance-worth">points = ${balance} to spend</span></p>
        </div>
        <p className="nest-rate">1 point = $1</p>
      </div>

      {rewards === null ? <p className="empty-note"><span className="spinner small" /> Loading rewards…</p>
        : !sections.length ? <p className="empty-note">No rewards yet. Leadership can add them in Setup → Rewards.</p>
          : sections.map(s => (
            <section key={s.key} className="nest-section">
              <p className="section-label">{s.title}</p>
              <div className="rewards-grid">
                {s.cards.map(c => {
                  const cheapest = c.options[0].cost;
                  return (
                    <div key={c.name} className="reward-card nest-card">
                      <p className="reward-card-name"><span className="nest-icon" aria-hidden="true">{iconFor(c.name)}</span>{c.name}</p>
                      {c.description && <p className="reward-card-desc">{c.description}</p>}
                      {c.options[0].idea ? <p className="nest-idea">Idea · points to be decided</p> : <div className="nest-amounts">
                        {c.options.map(r => {
                          const out = r.stock != null && r.stock <= 0;
                          return (
                            <button key={r.id} type="button" className="nest-amount" disabled={out || balance < r.cost || busyId != null} onClick={() => redeem(r)}
                              aria-label={`${r.name}, $${r.cost} for ${r.cost} points`}>
                              <span className="nest-amount-dollars">${r.cost}</span>
                              <span className="nest-amount-pts">{out ? 'Out of stock' : `${r.cost} pts`}</span>
                            </button>
                          );
                        })}
                      </div>}
                      {cheapest != null && balance < cheapest && <p className="reward-card-note">{cheapest - balance} more point{cheapest - balance === 1 ? '' : 's'} to go</p>}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

      {NEST_OPEN && mine.transactions.length > 0 && (
        <section className="nest-section">
          <p className="section-label">Recent activity</p>
          <ul className="points-activity-list">
            {mine.transactions.map(t => (
              <li key={t.id}>
                <span className={t.delta > 0 ? 'points-delta-pos' : 'points-delta-neg'}>{t.delta > 0 ? '+' : ''}{t.delta}</span>
                {' '}{t.type === 'award' ? 'Great job!' : `Redeemed: ${t.rewardName || 'a reward'}`} · {fmtDay(t.createdAt)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
