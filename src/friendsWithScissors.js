import React, { useMemo, useState } from 'react';
import { sendReferral } from './auth';
import { STORE_CODE_TO_NAME } from './storeDirectory';

// Homepage sidebar box (under Maintenance Request): refer a friend to work
// here, earn $500. Saved and emailed to leadership by api/_referrals.js.
// Every store is listed for everyone: stylist logins have no store on file.
export function FriendsWithScissorsWidget({ token, userName, storeCodes, disabledNote = null }) {
  const stores = useMemo(() => Object.entries(STORE_CODE_TO_NAME).map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name)), []);
  const own = (storeCodes || []).map(String).filter(c => STORE_CODE_TO_NAME[c]);
  const [f, setF] = useState({ name: userName || '', storeCode: own.length === 1 ? own[0] : '', phone: '', friendName: '', friendPhone: '', friendEmail: '' });
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null); // { kind: 'ok' | 'error', text }
  const set = key => e => { const { value } = e.target; setF(p => ({ ...p, [key]: value })); setStatus(null); };

  const submit = async e => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setStatus(null);
    const res = await sendReferral(token, f);
    setSending(false);
    if (!res.ok) { setStatus({ kind: 'error', text: res.error || 'Could not send. Please try again.' }); return; }
    setStatus({ kind: 'ok', text: `Thank you! Your referral for ${f.friendName.trim()} was sent.` });
    // Keep their own details, ready for another friend.
    setF(p => ({ ...p, friendName: '', friendPhone: '', friendEmail: '' }));
  };

  const input = (key, label, props) => (
    <label className="friends-field">{label}<input className="homepage-input" required maxLength={200} value={f[key]} onChange={set(key)} {...props} /></label>
  );
  return (
    <div className="homepage-widget friends-widget">
      <div className="homepage-widget-head"><p className="homepage-widget-title">✂️ Friends with Scissors</p></div>
      <p className="friends-offer">Earn $500 for referring a friend!</p>
      {disabledNote ? <p className="empty-note">{disabledNote}</p> : (
        <form className="maintenance-form" onSubmit={submit}>
          {input('name', 'Your name', { autoComplete: 'name' })}
          <label className="friends-field">Your store
            <select className="homepage-input" required value={f.storeCode} onChange={set('storeCode')}>
              <option value="">Select a store…</option>
              {stores.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
          </label>
          {input('phone', 'Your phone number', { type: 'tel', autoComplete: 'tel' })}
          {input('friendName', 'Friend’s name', { autoComplete: 'off' })}
          {input('friendPhone', 'Friend’s phone number', { type: 'tel', autoComplete: 'off' })}
          {input('friendEmail', 'Friend’s email', { type: 'email', autoComplete: 'off' })}
          <button type="submit" className="btn-primary homepage-post-btn" disabled={sending}>{sending ? 'Sending…' : 'Refer My Friend'}</button>
          {status && <p role="status" className={`maintenance-status maintenance-status--${status.kind}`}>{status.text}</p>}
        </form>
      )}
    </div>
  );
}
