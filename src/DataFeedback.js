import React, { useState } from 'react';
import { sendDataFeedback } from './auth';

// "Do you see any errors with the data? Let us know" (2026-12-17, user): a slim
// bar at the top of every page for every login. Tapping it opens a text box;
// Send saves it and emails the owner (api/_feedback.js). `disabledNote`:
// presenter mode / View as, where nothing is sent.
export default function DataFeedbackBar({ token, tab, viewingAs, disabledNote = null }) {
  const [open, setOpen] = useState(false);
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
  if (done) {
    return (
      <div className="dfb dfb--done" role="status">
        <span>✅ Thanks! {done === 'sent' ? 'Evan got your note and will look into it.' : 'Your note was saved for Evan to look at.'}</span>
        <button type="button" className="link-btn" onClick={() => { setDone(null); setOpen(true); }}>Send another</button>
        <button type="button" className="dfb-x" aria-label="Close" onClick={() => { setDone(null); setOpen(false); }}>✕</button>
      </div>
    );
  }
  if (!open) {
    return (
      <button type="button" className="dfb dfb-toggle" onClick={() => setOpen(true)}>
        <span className="dfb-q">🔎 Do you see any errors with the data?</span>
        <span className="dfb-cta">Let us know ›</span>
      </button>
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
