import React, { useMemo, useState } from 'react';
import WorksheetsTab, { worksheetDraftInfo } from './WorksheetsTab';
import { salonCheckPhotoDelete } from './auth';
import { withCombStatus, combRequestValues } from './combRequests';
import { combEntries, combSummary, originLabel, nextCombStep } from './combForms';
import { COMB_STEPS, COMB_DAYS_TO_COMPLETE } from './worksheets';
import { getRangeTotals } from './metrics';
import { normalizePersonName } from './myNumbers';

// Comb Coaching tab (2026-12-17). Top: big buttons to fill out a Blue or Red
// Comb Form, and the leaders' guide ("how to use"). Below: a summary of every
// form submitted (patterns, follow-through, repeat stylists, 60 Day Stylist
// comparison, Gold Comb shout-outs) and the full catalog of responses.
// Same roles as Worksheets (owner + DLs); forms are saved in the worksheets row.

const fmtLong = iso => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const RANGES = [
  { key: 'month', label: 'This month' },
  { key: '90', label: 'Last 90 days' },
  { key: 'year', label: 'This year' },
  { key: 'all', label: 'All time' },
];
function rangeStart(key) {
  const t = localToday();
  if (key === 'month') return `${t.slice(0, 7)}-01`;
  if (key === 'year') return `${t.slice(0, 4)}-01-01`;
  if (key === '90') { const d = new Date(); d.setDate(d.getDate() - 89); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  return '';
}
// To do: reviews waiting on a form. Nothing shows when there are none.
function CombRequests({ list, onStart }) {
  const open = list.filter(r => !r.form);
  if (!open.length) return null;
  return (
    <div className="sc-card comb-card comb-requests">
      <p className="comb-card-title">🔵 Forms to fill out ({open.length})</p>
      <p className="comb-card-sub">These reviews were about the quality of the cut. Talk with the stylist, then fill out a Blue Comb Form within {COMB_DAYS_TO_COMPLETE} days of the review.</p>
      {open.map(r => (
        <div key={r.id} className="comb-request">
          <div className="comb-request-text">
            <p className="comb-request-head"><b>{r.storeName}</b> · {r.rating}★ · {fmtLong(r.reviewDate)}{r.userName ? ` · ${r.userName}` : ''} · {r.dl ? `DL: ${r.dl}` : 'No DL'}</p>
            <p className="comb-request-quote">“{r.text}”</p>
          </div>
          <button type="button" className="btn-primary comb-request-btn" onClick={() => onStart(r)}>Fill out the form</button>
        </div>
      ))}
    </div>
  );
}
const pct = v => (v == null ? '—' : `${Math.round(v * 100)}%`);

export default function CombTab(props) {
  const { worksheets, sixtyKeys, history, weeklyHistory, goldCombList = [], combRequests = [], groups = [], token, start, onStartUsed } = props;
  const [view, setView] = useState(start ? 'form' : 'summary'); // 'summary' | 'form' | 'guide'
  const [formStart, setFormStart] = useState(start || null);
  const [range, setRange] = useState('90');
  const [dl, setDl] = useState('');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const all = useMemo(() => combEntries(worksheets), [worksheets]);
  const from = rangeStart(range);
  const entries = useMemo(() => all.filter(e => (!from || e.date >= from) && (!dl || e.dl === dl)), [all, from, dl]);
  const dls = useMemo(() => [...new Set(all.map(e => e.dl))].sort(), [all]);
  // Cuts by 60 Day Stylists vs everyone else over the same dates, for forms per 1,000 cuts.
  const cuts = useMemo(() => {
    if (!entries.length) return null;
    const s = from || entries[entries.length - 1].date;
    const out = { sixty: 0, others: 0 };
    Object.values(getRangeTotals(history, weeklyHistory, s, localToday())).forEach(t => (t.employees || []).forEach(e => {
      if (sixtyKeys.has(normalizePersonName(e.name))) out.sixty += e.haircuts || 0; else out.others += e.haircuts || 0;
    }));
    return out;
  }, [entries, from, history, weeklyHistory, sixtyKeys]);
  const s = useMemo(() => combSummary(entries, { sixtyKeys, cuts }), [entries, sixtyKeys, cuts]);
  const catalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? entries.filter(e => [e.stylist, e.store, e.dl, e.summary, e.wow, e.title, e.by].some(x => (x || '').toLowerCase().includes(q))) : entries;
  }, [entries, query]);

  const startForm = (template, extra = {}) => { setFormStart({ template, ...extra }); setView('form'); window.scrollTo(0, 0); };
  // Reviews about a haircut that asked for a form, this person's stores only.
  const requests = useMemo(() => {
    const codes = new Set(groups.flatMap(g => g.stores.map(x => String(x.code))));
    return withCombStatus(combRequests, worksheets).filter(r => codes.has(r.code)).reverse();
  }, [combRequests, worksheets, groups]);
  const startRequest = r => {
    const draft = worksheetDraftInfo('blue-comb');
    if (draft?.hasProgress && !window.confirm('You have an unfinished Blue Comb Form in this browser.\n\nOK = start this one (the unfinished one is cleared).\nCancel = stay here.')) return;
    if (draft) draft.photos.forEach(p => salonCheckPhotoDelete(token, draft.code, p));
    startForm('blue-comb', { code: r.code, values: combRequestValues(r) });
  };
  const backToSummary = () => { setView('summary'); setFormStart(null); onStartUsed?.(); window.scrollTo(0, 0); };

  return (
    <div className="tab-content comb-tab">
      <div className="comb-hero">
        <div className="comb-hero-text">
          <p className="comb-hero-title">🪮 Comb Coaching</p>
          <p className="comb-hero-sub">Supporting growth. Strengthening skills. Celebrating excellence.</p>
        </div>
        <div className="comb-hero-btns">
          <button type="button" className="comb-big comb-big--blue" onClick={() => startForm('blue-comb')}>
            <span className="comb-big-icon">🔵</span><span className="comb-big-body"><span className="comb-big-title">Blue Comb Form</span><span className="comb-big-sub">Technical support · redo, adjustment, technical feedback</span></span>
          </button>
          <button type="button" className="comb-big comb-big--red" onClick={() => startForm('red-comb')}>
            <span className="comb-big-icon">🔴</span><span className="comb-big-body"><span className="comb-big-title">Red Comb Form</span><span className="comb-big-sub">Guest experience support · service or communication</span></span>
          </button>
          <button type="button" className={`comb-big comb-big--guide ${view === 'guide' ? 'on' : ''}`} onClick={() => setView(view === 'guide' ? 'summary' : 'guide')}>
            <span className="comb-big-icon">📘</span><span className="comb-big-body"><span className="comb-big-title">How to use the Comb Forms</span><span className="comb-big-sub">The leaders' guide</span></span>
          </button>
        </div>
      </div>

      {view === 'form' && (
        <>
          <button type="button" className="link-btn ws-back" onClick={backToSummary}>‹ Back to the comb summary</button>
          <WorksheetsTab {...props} only="comb" embedded key={JSON.stringify(formStart || {})}
            start={formStart ? { template: formStart.template, code: formStart.code || '', stylist: formStart.stylist || '', values: formStart.values || null, opened: formStart.opened || null } : null}
            onDone={backToSummary} />
        </>
      )}
      {view === 'guide' && <CombGuide onClose={() => setView('summary')} />}

      {view === 'summary' && (
        <>
          <CombRequests list={requests} onStart={startRequest} />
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

          {!all.length ? (
            <div className="empty-state">
              <p className="empty-title">No comb forms yet</p>
              <p>Tap the Blue or Red Comb Form button above after a coaching conversation. Every form submitted shows up here, summarized.</p>
            </div>
          ) : (
            <>
              <div className="comb-kpis">
                <div className="comb-kpi"><span className="comb-kpi-val">{s.total}</span><span className="comb-kpi-label">Forms</span></div>
                <div className="comb-kpi comb-kpi--blue"><span className="comb-kpi-val">{s.blue}</span><span className="comb-kpi-label">Blue · technical</span></div>
                <div className="comb-kpi comb-kpi--red"><span className="comb-kpi-val">{s.red}</span><span className="comb-kpi-label">Red · guest experience</span></div>
                <div className="comb-kpi"><span className="comb-kpi-val">{s.total ? pct(s.doneSteps / s.total) : '—'}</span><span className="comb-kpi-label">Coaching step done</span></div>
                <div className={`comb-kpi ${s.late.length ? 'comb-kpi--warn' : ''}`}><span className="comb-kpi-val">{s.late.length}</span><span className="comb-kpi-label">Past the {COMB_DAYS_TO_COMPLETE}-day window</span></div>
                <div className="comb-kpi"><span className="comb-kpi-val">{s.repeat.length}</span><span className="comb-kpi-label">Stylists with 2+ forms</span></div>
              </div>

              <div className="comb-grid">
                <div className="sc-card comb-card">
                  <p className="comb-card-title">What the forms are about</p>
                  <p className="comb-card-sub">From the summary and "WOW" text, sorted with the same buckets as negative reviews.</p>
                  <BucketBars list={s.buckets} />
                  {s.unsorted > 0 && <p className="comb-small">{s.unsorted} form{s.unsorted === 1 ? '' : 's'} didn't match a bucket.</p>}
                </div>
                <div className="sc-card comb-card">
                  <p className="comb-card-title">Where the feedback came from</p>
                  <CountBars list={s.byOrigin} />
                  <p className="comb-card-title comb-card-title--sp">Which form it was</p>
                  {['blue', 'red'].map(c => (
                    <div key={c} className="comb-occ">
                      <span className={`comb-dot comb-dot--${c}`}>{c === 'blue' ? 'B' : 'R'}</span>
                      {COMB_STEPS[c].map(st => {
                        const n = (s.byOccurrence[c].find(([k]) => k === st.id) || [])[1] || 0;
                        return <span key={st.id} className="comb-occ-chip">{st.label}: <b>{n}</b></span>;
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div className="sc-card comb-card comb-sixty">
                <p className="comb-card-title">🌱 60 Day Stylists vs everyone else</p>
                <div className="comb-sixty-grid">
                  <div><span className="comb-kpi-val">{s.sixty.forms}</span><span className="comb-kpi-label">forms went to 60 Day Stylists ({pct(s.sixty.sharePct)} of all)</span></div>
                  <div><span className="comb-kpi-val">{s.sixty.stylists} of {s.sixty.of}</span><span className="comb-kpi-label">current 60 Day Stylists have a form</span></div>
                  <div><span className="comb-kpi-val">{s.sixty.per1000 == null ? '—' : s.sixty.per1000.toFixed(1)}</span><span className="comb-kpi-label">forms per 1,000 cuts · 60 Day Stylists</span></div>
                  <div><span className="comb-kpi-val">{s.sixty.othersPer1000 == null ? '—' : s.sixty.othersPer1000.toFixed(1)}</span><span className="comb-kpi-label">forms per 1,000 cuts · everyone else</span></div>
                </div>
                {s.sixty.per1000 != null && s.sixty.othersPer1000 != null && s.sixty.othersPer1000 > 0 && (
                  <p className="comb-card-sub">60 Day Stylists get {s.sixty.per1000 >= s.sixty.othersPer1000 ? `${(s.sixty.per1000 / s.sixty.othersPer1000).toFixed(1)}× as many` : `${Math.round((1 - s.sixty.per1000 / s.sixty.othersPer1000) * 100)}% fewer`} forms per cut as everyone else ({s.sixty.blue} blue, {s.sixty.red} red).</p>
                )}
                {s.sixty.buckets.length > 0 && <><p className="comb-card-sub">What their forms are about:</p><BucketBars list={s.sixty.buckets} /></>}
                <p className="comb-small">60 Day Stylists = started in the last 60 days (the 60 Day Stylists tab). Cuts are over the same dates as the forms shown.</p>
              </div>

              <div className="comb-grid">
                <div className="sc-card comb-card">
                  <p className="comb-card-title">Coaching steps not marked done ({s.openSteps.length})</p>
                  <p className="comb-card-sub">"The form means nothing if the support doesn't follow." Open the form and tick "Coaching step completed" once it's done.</p>
                  {!s.openSteps.length && <p className="comb-small">Every coaching step is marked done. 🎉</p>}
                  {s.openSteps.slice(0, 25).map(e => (
                    <button key={e.id} type="button" className="comb-line" onClick={() => startForm(e.template, { opened: e })}>
                      <span className={`comb-dot comb-dot--${e.color}`}>{e.color === 'blue' ? 'B' : 'R'}</span>
                      <span className="comb-line-main"><b>{e.stylist || 'No name'}</b> · {e.store} · {fmtLong(e.date)}<span className="comb-line-sub">{e.step}</span></span>
                    </button>
                  ))}
                </div>
                <div className="sc-card comb-card">
                  <p className="comb-card-title">Stylists with more than one form</p>
                  {!s.repeat.length && <p className="comb-small">No stylist has more than one form in these dates.</p>}
                  {s.repeat.slice(0, 25).map(st => {
                    const lastBlue = st.list.find(e => e.color === 'blue');
                    const lastRed = st.list.find(e => e.color === 'red');
                    const next = [lastBlue && nextCombStep('blue', lastBlue.occurrence), lastRed && nextCombStep('red', lastRed.occurrence)].filter(Boolean);
                    return (
                      <div key={st.key} className="comb-line comb-line--static">
                        <span className="comb-line-main"><b>{st.name}</b>{st.sixty && <span className="hundred-tag">60 DAY STYLIST</span>} · {st.store}
                          <span className="comb-line-sub">{st.blue ? `${st.blue} blue` : ''}{st.blue && st.red ? ' · ' : ''}{st.red ? `${st.red} red` : ''} · latest {fmtLong(st.latest?.date)}{next.length ? ` · if it happens again: ${next.map(n => n.step).join('; ')}` : ''}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="comb-grid">
                <div className="sc-card comb-card">
                  <p className="comb-card-title">By DL</p>
                  <CountBars list={s.byDl} />
                </div>
                <div className="sc-card comb-card">
                  <p className="comb-card-title">By store</p>
                  <CountBars list={s.byStore.slice(0, 12)} />
                  {s.late.length > 0 && <p className="comb-small">Filled out more than {COMB_DAYS_TO_COMPLETE} days after the feedback: {s.late.map(e => `${e.stylist || '?'} (${e.store}, ${e.lateBy} days)`).join(', ')}.</p>}
                  {s.unsigned > 0 && <p className="comb-small">{s.unsigned} form{s.unsigned === 1 ? ' is' : 's are'} missing a stylist, manager or DL signature.</p>}
                </div>
              </div>

              <div className="sc-card comb-card comb-gold">
                <p className="comb-card-title">⭐ Gold Combs: excellence recognition</p>
                <p className="comb-card-sub">Given on the Reviews tab. The guide: shout the stylist out in salon and on the company Facebook page.</p>
                {!goldCombList.length && <p className="comb-small">No Gold Combs given yet.</p>}
                {goldCombList.filter(g => !from || (g.date || '') >= from).slice(0, 15).map(g => (
                  <div key={g.key} className="comb-gold-row">
                    <span className="comb-gold-head">🏆 {g.stylist || 'Stylist not named'} · {g.store} · {fmtLong(g.date)}</span>
                    {g.text && <span className="comb-gold-text">“{g.text.length > 220 ? `${g.text.slice(0, 220)}…` : g.text}”</span>}
                  </div>
                ))}
              </div>

              <div className="sc-card comb-card">
                <p className="comb-card-title">Every response ({catalog.length})</p>
                <input type="search" className="text-input comb-search" placeholder="Search stylist, store, DL or what was written…" value={query} onChange={e => setQuery(e.target.value)} />
                {catalog.map(e => (
                  <div key={e.id} className={`comb-entry comb-entry--${e.color}`}>
                    <button type="button" className="comb-entry-head" onClick={() => setOpenId(openId === e.id ? null : e.id)} aria-expanded={openId === e.id}>
                      <span className={`comb-dot comb-dot--${e.color}`}>{e.color === 'blue' ? 'B' : 'R'}</span>
                      <span className="comb-line-main"><b>{e.stylist || 'No name'}</b>{sixtyKeys.has(e.key) && <span className="hundred-tag">60 DAY STYLIST</span>} · {e.store} · {fmtLong(e.date)}
                        <span className="comb-line-sub">{originLabel(e.origin)}{e.occurrence ? ` · form #${e.occurrence}` : ''}{e.done ? ' · step done ✓' : e.step ? ' · step not done' : ''}{e.buckets.length ? ` · ${e.buckets.length} bucket${e.buckets.length === 1 ? '' : 's'}` : ''}</span>
                      </span>
                      <span className="sc-visit-caret">{openId === e.id ? '▾' : '▸'}</span>
                    </button>
                    {openId === e.id && (
                      <div className="comb-entry-body">
                        <p><b>Summary of discussion & goals:</b> {e.summary || '—'}</p>
                        <p><b>How can I "WOW" next time:</b> {e.wow || '—'}</p>
                        {e.step && <p><b>Coaching step:</b> {e.step} {e.done ? `(done${e.doneDate ? ` ${fmtLong(e.doneDate)}` : ''})` : '(not done yet)'}</p>}
                        <p className="comb-small">Feedback {fmtLong(e.feedbackDate)} · discussed {fmtLong(e.date)} · DL {e.dl} · filled out by {e.by || '?'} · signed by {['stylist', 'manager', 'dl'].filter(k => e.signed[k]).join(', ') || 'nobody yet'}</p>
                        <button type="button" className="sc-btn-save" onClick={() => startForm(e.template, { opened: e })}>Open the form</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function BucketBars({ list }) {
  if (!list.length) return <p className="comb-small">Nothing to sort yet.</p>;
  const max = Math.max(...list.map(b => b.count));
  return (
    <div className="comb-bars">
      {list.slice(0, 10).map(b => (
        <div key={b.key} className="comb-bar">
          <span className="comb-bar-label" title={b.group}>{b.label}</span>
          <span className="comb-bar-track"><span className="comb-bar-fill" style={{ width: `${(b.count / max) * 100}%`, background: b.color }} /></span>
          <span className="comb-bar-n">{b.count}</span>
        </div>
      ))}
    </div>
  );
}
function CountBars({ list }) {
  if (!list.length) return <p className="comb-small">None yet.</p>;
  const max = Math.max(...list.map(([, n]) => n));
  return (
    <div className="comb-bars">
      {list.map(([k, n]) => (
        <div key={k} className="comb-bar">
          <span className="comb-bar-label">{k}</span>
          <span className="comb-bar-track"><span className="comb-bar-fill" style={{ width: `${(n / max) * 100}%` }} /></span>
          <span className="comb-bar-n">{n}</span>
        </div>
      ))}
    </div>
  );
}

// The leaders' guide (Downloads/Comb Coaching System.pdf), as a page.
function CombGuide({ onClose }) {
  return (
    <div className="sc-card comb-guide">
      <div className="comb-guide-head">
        <p className="comb-hero-title">The Comb Coaching System · Leaders' Guide</p>
        <button type="button" className="link-btn" onClick={onClose}>Close the guide</button>
      </div>
      <div className="comb-guide-cols">
        <section>
          <h3>What the comb forms are</h3>
          <ul><li>A support tool</li><li>A learning moment</li><li>A way to slow down just enough to get better</li><li>A bridge between feedback and growth</li></ul>
          <h3>What they are NOT</h3>
          <ul><li>A write-up</li><li>A punishment</li><li>A reflection of talent or value</li></ul>
          <p className="comb-guide-red">How we frame this tool determines whether it builds trust or creates fear.</p>
        </section>
        <section>
          <h3>Why we use them (manager talking points)</h3>
          <ul><li>Every redo or complaint is <b>data to better our business</b>.</li><li>Avoiding the conversation creates confusion.</li><li>Addressing it with care creates confidence.</li><li>Growth only happens when feedback is clear, timely and supported.</li></ul>
          <p>When leaders talk with structure, stylists feel supported.</p>
        </section>
      </div>
      <h3>The three combs</h3>
      <div className="comb-guide-combs">
        <div className="comb-guide-comb comb-guide-comb--blue"><b>🔵 Blue Comb · Technical Support</b><p>When a service needs adjustment or refinement. Technical challenges are opportunities for education.</p><p><i>Used for:</i> any technical redo, any technical adjustment, technical guest feedback.</p><p><i>Supports:</i> technique, consultation clarity, service confidence.</p></div>
        <div className="comb-guide-comb comb-guide-comb--red"><b>🔴 Red Comb · Guest Experience Support</b><p>When a guest interaction or customer service moment doesn't meet expectations.</p><p><i>Used for:</i> negative guest interactions, customer service concerns, communication breakdowns, guest experience complaints.</p><p><i>Supports:</i> communication, emotional intelligence, consistent guest satisfaction.</p></div>
        <div className="comb-guide-comb comb-guide-comb--gold"><b>⭐ Gold Comb · Excellence Recognition</b><p>When a stylist shows outstanding performance or goes above and beyond. We celebrate excellence as intentionally as we coach improvement.</p><p><i>Used for:</i> exceptional guest service, going above and beyond, leadership or standout professionalism. Given on the Reviews tab.</p></div>
      </div>
      <div className="comb-guide-cols">
        <section>
          <h3>What's in it for the stylist</h3>
          <p className="comb-guide-key">“This form exists because we believe in you — and we want to help you win.”</p>
          <ul><li>✔ Someone is taking the time to understand what happened</li><li>✔ They get to share their side of the service</li><li>✔ Expectations are clear instead of assumed</li><li>✔ Support is documented and followed through</li><li>✔ Growth is intentional, not emotional</li><li>✔ Excellence is recognized, not overlooked</li></ul>
          <p className="comb-guide-red">Consistency matters. If it's used <u>sometimes</u>, it feels personal. If it's used <u>every time</u>, it feels professional.</p>
        </section>
        <section>
          <h3>How to introduce the form</h3>
          <p className="comb-guide-key">“I want to walk through this Comb Form with you. This isn't disciplinary — it's a support tool we use anytime we receive feedback or see excellence. The goal is to understand the moment, learn from it, and make sure you're supported moving forward.”</p>
          <h3>How to coach with it</h3>
          <p><b>1. Coach in the moment:</b> complete the form as soon as possible; stick to facts, not emotion; keep the tone calm and respectful.</p>
          <p><b>2. Coach for awareness:</b> review guest expectations, consultation clarity and technique choices. Ask “What do you think worked?”, “Where do you think the disconnect happened?”, “Help me understand this situation?”, “How can I support you with this?”</p>
          <p><b>3. Coach for performance:</b> outline next steps (Live Feed, Day 6, HSA, in-store support), assign specific support, set expectations and goals, make sure the stylist has a clear goal path.</p>
        </section>
      </div>
      <div className="comb-guide-cols">
        <section>
          <h3>Support paths</h3>
          <p><b>🔵 Blue Comb</b></p>
          <ol>{COMB_STEPS.blue.map(s => <li key={s.id}>{s.step}</li>)}</ol>
          <p><b>🔴 Red Comb</b></p>
          <ol>{COMB_STEPS.red.map(s => <li key={s.id}>{s.step}</li>)}</ol>
          <p><b>⭐ Gold Comb:</b> any time, shout the stylist out in salon and on the company Facebook page.</p>
          <p className="comb-guide-red">The form means nothing if the support doesn't follow.</p>
        </section>
        <section>
          <h3>Filling out a comb form</h3>
          <ol>
            <li>Choose the comb form that fits the feedback.</li>
            <li>Have an in-person coaching session: review the feedback, set clear goals together, answer questions, assign the coaching step.</li>
            <li>Fill it out here (Blue or Red button at the top), with the stylist, manager and DL typing their names to sign.</li>
            <li>Submit: it's saved and emailed to Leadership, the DL and the manager.</li>
            <li>Follow up with the stylist, then open the form and tick “Coaching step completed”.</li>
            <li>Forms must be done within <b>{COMB_DAYS_TO_COMPLETE} days</b> of the feedback date.</li>
          </ol>
          <h3>Why it matters</h3>
          <p>Fewer repeat redos, better consultations, more consistent technique, more confident stylists, protected CPH and TSTH, better guest experiences, and a culture of coaching <i>and</i> recognition. When we lead with consistency, our teams feel safe enough to grow.</p>
        </section>
      </div>
    </div>
  );
}
