// The two pop-ups staff get on their own: a short tutorial the first time
// they open each page (text in src/tutorials.js), and "a guest shouted you
// out" on the Homepage when a new 5-star review names them. What someone has
// already seen is saved to their login (api/_popups.js), with a copy in this
// browser in case the server can't be reached.
// TutorialButton (top of every page, everyone) opens the page's tutorial again.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loadPopupsSeen, markPopupsSeen } from './auth';
import { tutorialSteps } from './tutorials';

// ─── What's been seen ───────────────────────────────────────────────────────
const localKey = id => `popupsSeen:${id}`;
const readLocal = id => { try { return JSON.parse(window.localStorage.getItem(localKey(id))) || {}; } catch { return {}; } };
const union = (a, b) => [...new Set([...(a || []), ...(b || [])])];
const merge = (a, b) => ({ tutorials: union(a.tutorials, b.tutorials), shoutouts: union(a.shoutouts, b.shoutouts) });

// null until loaded, so nothing pops up before we know whether it was seen.
export function usePopupsSeen(token, id) {
  const [seen, setSeen] = useState(null);
  useEffect(() => {
    setSeen(null);
    if (!token) return undefined;
    let cancelled = false;
    loadPopupsSeen(token).then(r => { if (!cancelled) setSeen(merge(readLocal(id), r.ok ? r : {})); });
    return () => { cancelled = true; };
  }, [token, id]);
  const mark = useCallback(add => {
    setSeen(prev => merge(prev || {}, add));
    try { window.localStorage.setItem(localKey(id), JSON.stringify(merge(readLocal(id), add))); } catch { /* storage blocked */ }
    markPopupsSeen(token, add);
  }, [token, id]);
  return [seen, mark];
}

// ─── Review shout-outs ──────────────────────────────────────────────────────
const SHOUTOUT_DAYS = 30; // older ones aren't news, and nobody wants a year of them on day one
export const shoutoutKey = r => `${r.code}|${r.postedAt}|${r.userName}|${r.rating}`;
// Dates look like "2026-12-27 20:51:48 UTC", which Safari can't read whole, so
// only the day is used.
const reviewDay = r => new Date(`${String(r.postedAt || '').slice(0, 10)}T12:00:00`);
// `reviews`: the ones naming this person (My Reputation, src/reputation.js).
export function newShoutouts(reviews, seen, now = Date.now()) {
  const had = new Set(seen?.shoutouts || []);
  return (reviews || []).filter(r => {
    const t = reviewDay(r).getTime();
    return r.rating === 5 && r.message && Number.isFinite(t) && now - t < SHOUTOUT_DAYS * 86400000 && !had.has(shoutoutKey(r));
  });
}

function useDialog(onClose, onKey) {
  const ref = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    return () => { if (before && before.focus) before.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const handler = e => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'Tab' && ref.current) {
        // Keep the keyboard inside the pop-up.
        const items = [...ref.current.querySelectorAll('button:not(:disabled)')];
        const i = items.indexOf(document.activeElement);
        const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length;
        e.preventDefault();
        items[next]?.focus();
      } else if (onKey) onKey(e);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  });
  return ref;
}

export function ShoutoutPopup({ reviews, name, storeName, onClose }) {
  const [i, setI] = useState(0);
  const ref = useDialog(onClose);
  const r = reviews[i];
  const last = i === reviews.length - 1;
  const first = String(name || '').trim().split(/\s+/)[0];
  const meta = [r.userName || 'A happy guest', r.code && storeName(r.code), r.postedAt && reviewDay(r).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })].filter(Boolean).join(' · ');
  return (
    <div className="pop-overlay">
      <div className="pop-shout" role="dialog" aria-modal="true" aria-label="A guest shouted you out" tabIndex={-1} ref={ref}>
        <div className="pop-shout-top">
          <p className="pop-shout-stars" aria-label="5 stars">★★★★★</p>
          <p className="pop-shout-title">{first ? `${first}, a guest shouted you out!` : 'A guest shouted you out!'}</p>
        </div>
        <div className="pop-shout-body">
          <p key={i} className="pop-shout-quote">“{r.message}”</p>
          <p className="pop-shout-meta">{meta}</p>
          <div className="pop-actions">
            {reviews.length > 1 && <span className="pop-count">{i + 1} of {reviews.length}</span>}
            <button type="button" className="pop-btn pop-btn--main" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? 'Thanks!' : 'Next one'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Page tutorial ──────────────────────────────────────────────────────────
const find = at => (at ? at.split(',').map(s => s.trim()).flatMap(s => [...document.querySelectorAll(s)]).find(el => el.getBoundingClientRect().height > 16) || null : null); // skips hidden and empty ones
const PAD = 6;

export function TutorialPopup({ tab, role, onClose }) {
  const steps = useMemo(() => tutorialSteps(tab, role).filter(s => !s.only || find(s.at)), [tab, role]);
  const [i, setI] = useState(0);
  const [box, setBox] = useState(null); // highlighted area, in screen pixels
  const [cardPos, setCardPos] = useState(null); // null = middle of the screen
  const step = steps[i];
  const last = i === steps.length - 1;
  const go = n => { if (n >= 0 && n < steps.length) setI(n); };
  const ref = useDialog(onClose, e => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });

  useLayoutEffect(() => {
    if (!step) return undefined;
    const navBottom = () => document.querySelector('.tab-nav')?.getBoundingClientRect().bottom || 0;
    const el = find(step.at);
    if (el && !el.closest('.tab-nav')) {
      // Bring it just under the menu bar, which stays on screen.
      const nav = document.querySelector('.tab-nav')?.offsetHeight || 0;
      window.scrollTo(0, Math.max(0, window.scrollY + el.getBoundingClientRect().top - nav - 24));
    }
    let frame = 0, was = '';
    // Follow the page: numbers keep loading in and can move things.
    const place = () => {
      frame = requestAnimationFrame(place);
      const target = find(step.at), card = ref.current;
      if (!card) return;
      const W = document.documentElement.clientWidth, H = window.innerHeight, ch = card.offsetHeight, cw = card.offsetWidth;
      let b = null, pos = null;
      if (target) {
        const r = target.getBoundingClientRect();
        const inNav = !!target.closest('.tab-nav');
        const top = Math.max(r.top - PAD, inNav ? 2 : navBottom() + 2);
        const left = Math.max(r.left - PAD, 4), right = Math.min(r.right + PAD, W - 4);
        // Something taller than the screen: highlight what leaves room for the card.
        const bottom = Math.max(top + 40, Math.min(r.bottom + PAD, H - ch - 28));
        if (r.bottom > 0 && r.top < H && right > left) {
          b = { top, left, width: right - left, height: bottom - top };
          const below = bottom + 12, above = top - ch - 12;
          pos = { top: below + ch <= H - 8 ? below : above >= 8 ? above : H - ch - 12, left: Math.min(Math.max(8, left), Math.max(8, W - cw - 8)) };
        }
      }
      const now = JSON.stringify([b, pos]);
      if (now !== was) { was = now; setBox(b); setCardPos(pos); }
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [step, ref]);

  if (!step) return null;
  return (
    <div className={`pop-tour ${box ? '' : 'pop-tour--dim'}`}>
      {box && <div className="pop-tour-box" style={box} />}
      <div className={`pop-tour-card ${cardPos ? '' : 'pop-tour-card--middle'}`} style={cardPos || undefined} role="dialog" aria-modal="true" aria-label={`${tab} tutorial`} tabIndex={-1} ref={ref}>
        <div aria-live="polite">
          <p className="pop-tour-page">{tab}</p>
          <p className="pop-tour-title">{step.title}</p>
          <p className="pop-tour-text">{step.body}</p>
        </div>
        <div className="pop-actions">
          {steps.length > 1 && <span className="pop-count">{i + 1} of {steps.length}</span>}
          {!last && <button type="button" className="pop-btn" onClick={onClose}>Skip</button>}
          {i > 0 && <button type="button" className="pop-btn" onClick={() => go(i - 1)}>Back</button>}
          <button type="button" className="pop-btn pop-btn--main" onClick={() => (last ? onClose() : go(i + 1))}>{last ? 'Got it' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}

// At the top of every page, for everyone: see its tutorial again.
export function TutorialButton({ onClick }) {
  return (
    <div className="pop-again">
      <button type="button" onClick={onClick}>🎓 Show this page’s tutorial</button>
    </div>
  );
}

// Decides what to show. `again`: the button above was tapped. `auto`: false for leadership, View as and presenter mode.
export function Popups({ tab, role, name, token, id, auto, reviews, storeName, again, onAgainDone }) {
  const [seen, mark] = usePopupsSeen(auto ? token : null, id);
  const [shouts, setShouts] = useState(null);
  const [tour, setTour] = useState(null); // tab whose tutorial is open

  useEffect(() => {
    if (!auto || !seen || shouts || tour) return;
    const fresh = tab === 'Homepage' ? newShoutouts(reviews, seen) : [];
    if (fresh.length) setShouts(fresh);
    else if (!seen.tutorials.includes(tab) && tutorialSteps(tab, role).length) setTour(tab);
  }, [auto, seen, shouts, tour, tab, role, reviews]);
  // Left the page another way (e.g. the phone's back gesture): drop its tutorial.
  useEffect(() => { setTour(t => (t && t !== tab ? null : t)); }, [tab]);

  if (again) return <TutorialPopup key={tab} tab={tab} role={role} onClose={onAgainDone} />;
  if (shouts) return <ShoutoutPopup reviews={shouts} name={name} storeName={storeName} onClose={() => { mark({ shoutouts: shouts.map(shoutoutKey) }); setShouts(null); }} />;
  if (tour === tab) return <TutorialPopup key={tab} tab={tab} role={role} onClose={() => { mark({ tutorials: [tab] }); setTour(null); }} />;
  return null;
}
