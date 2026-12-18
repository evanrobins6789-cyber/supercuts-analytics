import React, { useState } from 'react';
import { sendDataFeedback } from './auth';

// "Do you see any errors with the data? Let us know" (2026-12-17, user). The
// question is a button in the header next to the logo (DataFeedbackButton,
// 2026-12-18); tapping it opens this box at the top of the page. Send saves
// it and emails the owner (api/_feedback.js). `disabledNote`: presenter mode /
// View as, where nothing is sent. open/setOpen live in App.
export function DataFeedbackButton({ open, onToggle }) {
  return (
    <button type="button" className={`dfb-head-btn ${open ? 'on' : ''}`} onClick={onToggle} aria-expanded={open} title="Do you see any errors with the data? Let us know">
      <span className="dfb-head-long">🔎 Do you see any errors with the data? <b>Let us know</b></span>
      <span className="dfb-head-short">🔎 Data error?</span>
    </button>
  );
}

export default function DataFeedbackBar({ token, tab, viewingAs, disabledNote = null, open, setOpen }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // null | 'sent' | 'saved'
  const [error, setError] = useState(null);
  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true); setError(null);
    const r = await sendDataFeedback(token, text.trim(), tab, viewingAs || '');
    setBusy(false);
    if (!r?.ok) { setError(r?.error || 'Could not send it. Try again.'); return; }
    setDone(r.emailed ? 'sent' : 'saved');
    setText('');
  };
  if (!open) return null;
  if (done) {
    return (
      <div className="dfb dfb--done" role="status">
        <span>✅ Thanks! {done === 'sent' ? 'Evan got your note and will look into it.' : 'Your note was saved for Evan to look at.'}</span>
        <button type="button" className="link-btn" onClick={() => { setDone(null); setOpen(true); }}>Send another</button>
        <button type="button" className="dfb-x" aria-label="Close" onClick={() => { setDone(null); setOpen(false); }}>✕</button>
      </div>
    );
  }
  return (
    <div className="dfb dfb--open">
      <label className="dfb-label" htmlFor="dfb-text">🔎 Do you see any errors with the data? Let us know:</label>
      <textarea id="dfb-text" className="text-input dfb-text" rows={3} maxLength={3000} autoFocus value={text}
        placeholder="What looks wrong, and where? e.g. “My cuts on the 12th show 3, I did 14” or “Avondale's retail on the Overview tab looks too low.”"
        onChange={e => setText(e.target.value)} />
      {error && <p className="password-error">{error}</p>}
      <div className="dfb-btns">
        <button type="button" className="btn-ghost" onClick={() => { setOpen(false); setError(null); }} disabled={busy}>Cancel</button>
        <button type="button" className="btn-primary" onClick={send} disabled={busy || !text.trim() || !!disabledNote}>{busy ? 'Sending…' : 'Send'}</button>
      </div>
      {disabledNote && <p className="dfb-note">{disabledNote}</p>}
    </div>
  );
}
