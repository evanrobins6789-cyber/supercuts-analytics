import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './db';
import { STORE_CODE_TO_NAME } from './storeDirectory';
import { LEADER_ROSTER_SECTIONS } from './leaderRoster';
import { isWriteBlocked, PRESENTER_BLOCKED_ERROR } from './presenter';
import { buildManifest, pickRule, SIGNAGE_BUCKET, DEFAULT_IMAGE_SECONDS, MAX_TVS } from './signageRules';

// ─── Setup → TV Screens (2026-12-04) ───────────────────────────────────────
// Our own replacement for Skykit menu boards. A Raspberry Pi behind each TV
// runs public/screen.html full-screen (set up once with public/pi-setup.sh).
// Here the owner uploads pictures/videos, puts them in playlists, and picks
// which playlist plays where (all stores, a DL's stores, chosen stores; all
// TVs or one TV number; optional dates). Every change saves on its own and
// the TVs pick it up within about a minute. Server: api/_screens.js. Rules:
// src/signageRules.js.

const SITE = typeof window !== 'undefined' ? window.location.origin : '';
const ONLINE_MINUTES = 35; // TVs check in every 15 min
const MAX_UPLOAD_MB = 50; // Supabase's default per-file limit
const MAX_IMAGE_PX = 3840;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'];

const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const storeName = code => STORE_CODE_TO_NAME[code] || `Store ${code}`;
const EMPTY = { media: [], playlists: [], rules: [] };

async function post(body) {
  try {
    const res = await fetch('/api/scoped-data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, ...json } : { ok: false, error: json.error || `Request failed (${res.status})` };
  } catch {
    return { ok: false, error: 'Could not reach the server.' };
  }
}

export function loadScreens(token) {
  return post({ action: 'screens-load', token });
}

function dlStoreMap() {
  const out = {};
  LEADER_ROSTER_SECTIONS.forEach(sec => sec.leaders.forEach(l => { out[l.name] = l.storeCodes.map(String); }));
  return out;
}

function fmtSize(bytes) {
  if (!bytes) return '';
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function ago(iso) {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} days ago`;
}

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Very large pictures are shrunk to 4K so a Pi doesn't run out of memory.
async function shrinkIfHuge(file) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { return file; }
  const { width, height } = bitmap;
  if (width <= MAX_IMAGE_PX && height <= MAX_IMAGE_PX) { bitmap.close?.(); return file; }
  const scale = MAX_IMAGE_PX / Math.max(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise(r => canvas.toBlob(r, type, 0.92));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, type === 'image/png' ? '.png' : '.jpg'), { type });
}

function whyNot(file) {
  const n = file.name.toLowerCase();
  if (/\.(heic|heif)$/.test(n)) return 'iPhone HEIC photos can\'t be shown. Save it as JPG first (or set the iPhone camera to "Most Compatible").';
  if (/\.mov$/.test(n)) return 'Save .mov videos as MP4 first.';
  if (/\.pdf$/.test(n)) return 'PDFs can\'t be shown directly. Export it as PNG or JPG (in Canva/Adobe: Download → PNG).';
  if (!OK_TYPES.includes(file.type)) return 'Only JPG, PNG, WebP, GIF pictures and MP4/WebM videos work.';
  if (file.size > MAX_UPLOAD_MB * 1048576) return `It's ${fmtSize(file.size)}; the limit is ${MAX_UPLOAD_MB} MB. Export a smaller 1080p MP4.`;
  return null;
}

function Thumb({ media, small }) {
  if (!media) return <div className={`scr-thumb ${small ? 'scr-thumb--sm' : ''}`}>?</div>;
  return (
    <div className={`scr-thumb ${small ? 'scr-thumb--sm' : ''}`}>
      {media.type === 'video'
        ? <video src={`${media.url}#t=0.5`} muted preload="metadata" playsInline />
        : <img src={media.url} alt="" loading="lazy" />}
      {media.type === 'video' && <span className="scr-thumb-tag">▶ video</span>}
    </div>
  );
}

function describeRule(rule) {
  const where = rule.where === 'all' ? 'All stores' : rule.where === 'dl' ? `${rule.dl || '(pick a DL)'}'s stores` : `${(rule.stores || []).length} chosen store${(rule.stores || []).length === 1 ? '' : 's'}`;
  const tv = rule.tv ? `TV ${rule.tv}` : 'every TV';
  const dates = rule.start || rule.end ? ` · ${rule.start || '…'} to ${rule.end || '…'}` : '';
  return `${where} · ${tv}${dates}`;
}

function StorePicker({ selected, onChange }) {
  const [q, setQ] = useState('');
  const all = useMemo(() => Object.keys(STORE_CODE_TO_NAME).sort((a, b) => storeName(a).localeCompare(storeName(b))), []);
  const shown = all.filter(c => !q || storeName(c).toLowerCase().includes(q.toLowerCase()) || c.includes(q));
  const set = new Set(selected);
  const toggle = code => onChange(set.has(code) ? selected.filter(c => c !== code) : [...selected, code]);
  return (
    <div className="scr-storepick">
      <div className="scr-chips">
        {selected.length ? selected.map(c => <button type="button" key={c} className="scr-chip" onClick={() => toggle(c)}>{storeName(c)} ✕</button>) : <span className="scr-muted">No stores picked yet.</span>}
      </div>
      <input className="scr-input" placeholder="Search stores…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="scr-storelist">
        {shown.map(c => (
          <label key={c} className="scr-storeopt">
            <input type="checkbox" checked={set.has(c)} onChange={() => toggle(c)} /> {storeName(c)} <span className="scr-muted">{c}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function ScreensSetupTab({ token }) {
  const [config, setConfig] = useState(null);
  const [seen, setSeen] = useState([]);
  const [manifestUrl, setManifestUrl] = useState('');
  const [loadError, setLoadError] = useState(null);
  const [saveState, setSaveState] = useState({ kind: 'idle', text: '' });
  const [upload, setUpload] = useState(null);
  const [checkStore, setCheckStore] = useState('');
  const [checkTv, setCheckTv] = useState(1);
  const [newStore, setNewStore] = useState('');
  const [newTv, setNewTv] = useState(1);
  const [newRotate, setNewRotate] = useState('0');
  const [copied, setCopied] = useState(false);
  const saveTimer = useRef(null);
  const latest = useRef(null);
  const pendingDeletes = useRef([]);

  const stores = useMemo(() => Object.keys(STORE_CODE_TO_NAME).sort((a, b) => storeName(a).localeCompare(storeName(b))), []);
  const leaders = useMemo(() => LEADER_ROSTER_SECTIONS.flatMap(s => s.leaders.map(l => l.name)), []);

  const refresh = useCallback(async () => {
    const r = await loadScreens(token);
    if (!r.ok) { setLoadError(r.error); return; }
    setLoadError(null);
    setConfig({ ...EMPTY, ...(r.config || {}) });
    setSeen(r.seen || []);
    setManifestUrl(r.manifestUrl || '');
  }, [token]);

  useEffect(() => { if (token) refresh(); }, [token, refresh]);

  const saveNow = useCallback(async () => {
    const cfg = latest.current;
    if (!cfg) return;
    if (isWriteBlocked()) { setSaveState({ kind: 'error', text: PRESENTER_BLOCKED_ERROR }); return; }
    setSaveState({ kind: 'saving', text: 'Saving…' });
    const r = await post({ action: 'screens-save', token, config: cfg });
    if (!r.ok) { setSaveState({ kind: 'error', text: `Not saved: ${r.error}` }); return; }
    setSaveState({ kind: 'ok', text: 'Saved. TVs update within about a minute.' });
    // Files removed from the library are deleted only once the save that
    // stopped using them went through.
    const paths = pendingDeletes.current.splice(0);
    if (paths.length) post({ action: 'screens-delete-media', token, paths });
  }, [token]);

  // Every change saves itself (short delay so typing doesn't save per key).
  const change = useCallback((fn, delay = 700) => {
    setConfig(prev => {
      const next = fn(prev);
      latest.current = next;
      return next;
    });
    setSaveState({ kind: 'pending', text: 'Unsaved changes…' });
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(saveNow, delay);
  }, [saveNow]);

  useEffect(() => () => {
    // Leaving the tab with a save still waiting: send it now.
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveNow(); }
  }, [saveNow]);

  const mediaById = useMemo(() => {
    const out = {};
    (config?.media || []).forEach(m => { out[m.id] = m; });
    return out;
  }, [config]);
  const playlistById = useMemo(() => {
    const out = {};
    (config?.playlists || []).forEach(p => { out[p.id] = p; });
    return out;
  }, [config]);
  const manifest = useMemo(() => (config ? buildManifest(config, dlStoreMap(), 0) : null), [config]);

  const showingOn = useCallback((store, tv) => {
    if (!manifest) return null;
    const rule = pickRule(manifest.rules, manifest.playlists, store, tv, todayISO());
    if (!rule) return null;
    return { rule: (config.rules || []).find(r => r.id === rule.id), playlist: playlistById[rule.playlistId] };
  }, [manifest, config, playlistById]);

  if (loadError) {
    return <div className="setup-section"><div className="setup-sql-card"><p className="chart-title">TV Screens</p><p className="step-body">Couldn't load: {loadError}</p><button type="button" className="scr-btn" onClick={refresh}>Try again</button></div></div>;
  }
  if (!config) return <div className="setup-section"><p className="step-body">Loading TV screens…</p></div>;

  // ── Uploads ──
  const onFiles = async fileList => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (isWriteBlocked()) { setUpload({ done: true, errors: [PRESENTER_BLOCKED_ERROR] }); return; }
    const errors = [];
    const added = [];
    for (let i = 0; i < files.length; i++) {
      const original = files[i];
      setUpload({ text: `Uploading ${i + 1} of ${files.length}: ${original.name}` });
      const problem = whyNot(original);
      if (problem) { errors.push(`${original.name}: ${problem}`); continue; }
      try {
        const file = await shrinkIfHuge(original);
        const u = await post({ action: 'screens-upload-url', token, fileName: file.name });
        if (!u.ok) throw new Error(u.error);
        const { error } = await supabase.storage.from(SIGNAGE_BUCKET).uploadToSignedUrl(u.path, u.uploadToken, file, { contentType: file.type, cacheControl: '31536000' });
        if (error) throw new Error(error.message);
        added.push({ id: genId(), name: original.name, type: file.type.startsWith('video/') ? 'video' : 'image', path: u.path, url: u.url, size: file.size, uploadedAt: new Date().toISOString() });
      } catch (err) {
        errors.push(`${original.name}: ${err.message}`);
      }
    }
    if (added.length) change(c => ({ ...c, media: [...added, ...c.media] }), 0);
    setUpload({ done: true, text: added.length ? `Added ${added.length} file${added.length === 1 ? '' : 's'}.` : '', errors });
  };

  const deleteMedia = m => {
    const uses = config.playlists.filter(p => p.items.some(it => it.mediaId === m.id));
    const msg = uses.length ? `Delete "${m.name}"? It's in: ${uses.map(p => p.name).join(', ')}. It will be taken off those TVs.` : `Delete "${m.name}"?`;
    if (!window.confirm(msg)) return;
    pendingDeletes.current.push(m.path);
    change(c => ({
      ...c,
      media: c.media.filter(x => x.id !== m.id),
      playlists: c.playlists.map(p => ({ ...p, items: p.items.filter(it => it.mediaId !== m.id) })),
    }), 0);
  };

  // ── Playlists ──
  const editPlaylist = (id, fn, delay) => change(c => ({ ...c, playlists: c.playlists.map(p => (p.id === id ? fn(p) : p)) }), delay);
  const addPlaylist = () => change(c => ({ ...c, playlists: [...c.playlists, { id: genId(), name: `Playlist ${c.playlists.length + 1}`, fit: 'contain', items: [] }] }), 0);
  const deletePlaylist = p => {
    const rulesUsing = config.rules.filter(r => r.playlistId === p.id).length;
    if (!window.confirm(`Delete playlist "${p.name}"?${rulesUsing ? ` ${rulesUsing} rule${rulesUsing === 1 ? '' : 's'} using it will be removed too.` : ''}`)) return;
    change(c => ({ ...c, playlists: c.playlists.filter(x => x.id !== p.id), rules: c.rules.filter(r => r.playlistId !== p.id) }), 0);
  };
  const moveItem = (p, i, dir) => editPlaylist(p.id, pl => {
    const items = [...pl.items];
    const j = i + dir;
    if (j < 0 || j >= items.length) return pl;
    [items[i], items[j]] = [items[j], items[i]];
    return { ...pl, items };
  }, 0);

  // ── Rules ──
  const editRule = (id, patch, delay) => change(c => ({ ...c, rules: c.rules.map(r => (r.id === id ? { ...r, ...patch } : r)) }), delay);
  const addRule = () => {
    if (!config.playlists.length) return;
    change(c => ({ ...c, rules: [...c.rules, { id: genId(), playlistId: c.playlists[0].id, where: 'all', dl: '', stores: [], tv: 0, start: '', end: '', createdAt: new Date().toISOString() }] }), 0);
  };
  const deleteRule = r => {
    if (!window.confirm('Remove this rule?')) return;
    change(c => ({ ...c, rules: c.rules.filter(x => x.id !== r.id) }), 0);
  };

  // ── TVs that have checked in ──
  const tvs = [...seen].sort((a, b) => storeName(a.store).localeCompare(storeName(b.store)) || a.tv - b.tv);
  const onlineCount = tvs.filter(s => Date.now() - new Date(s.at).getTime() < ONLINE_MINUTES * 60000).length;
  const previewUrl = (store, tv) => `${SITE}/screen.html?store=${encodeURIComponent(store)}&tv=${tv}&preview=1&manifest=${encodeURIComponent(manifestUrl)}`;
  const setupCommand = newStore ? `curl -sL ${SITE}/pi-setup.sh | bash -s -- ${newStore} ${newTv}${newRotate !== '0' ? ` ${newRotate}` : ''}` : '';
  const checked = checkStore ? showingOn(checkStore, checkTv) : null;
  const tvOptions = Array.from({ length: MAX_TVS }, (_, i) => i + 1);

  return (
    <div className="setup-section scr">
      <div className="setup-sql-card">
        <p className="chart-title">📺 TV Screens</p>
        <p className="step-body">Menu boards and promos on the TVs in each salon. Each TV has a small Raspberry Pi behind it. <strong>1.</strong> Upload pictures or videos. <strong>2.</strong> Put them in a playlist. <strong>3.</strong> Choose where each playlist plays. Changes save on their own, and the TVs switch over within about a minute. Nothing on the Pi ever needs to change.</p>
        <p className={`scr-save scr-save--${saveState.kind}`}>{saveState.text || (config.savedAt ? `Last saved ${ago(config.savedAt)}.` : 'Nothing saved yet.')}</p>
      </div>

      {/* 1. Media */}
      <div className="setup-sql-card">
        <p className="chart-title">1. Pictures &amp; videos</p>
        <p className="step-body">JPG/PNG pictures (design them at 1920×1080, or 1080×1920 for a sideways TV) or MP4 videos (1080p, up to {MAX_UPLOAD_MB} MB). Videos play without sound.</p>
        <label className="scr-btn scr-btn--primary scr-upload">
          + Upload files
          <input type="file" multiple accept={OK_TYPES.join(',')} onChange={e => { onFiles(e.target.files); e.target.value = ''; }} disabled={upload && !upload.done} />
        </label>
        {upload && (
          <div className="scr-upload-status">
            {upload.text && <p className="step-body">{upload.text}</p>}
            {(upload.errors || []).map((e, i) => <p key={i} className="scr-error">{e}</p>)}
          </div>
        )}
        {config.media.length ? (
          <div className="scr-media-grid">
            {config.media.map(m => (
              <div key={m.id} className="scr-media">
                <a href={m.url} target="_blank" rel="noreferrer"><Thumb media={m} /></a>
                <div className="scr-media-name" title={m.name}>{m.name}</div>
                <div className="scr-media-meta">
                  <span>{fmtSize(m.size)}</span>
                  <button type="button" className="scr-link scr-link--danger" onClick={() => deleteMedia(m)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="scr-muted">No files yet.</p>}
      </div>

      {/* 2. Playlists */}
      <div className="setup-sql-card">
        <p className="chart-title">2. Playlists</p>
        <p className="step-body">A playlist is what one TV loops through. A menu board can be a playlist with a single picture.</p>
        {config.playlists.map(p => (
          <div key={p.id} className="scr-playlist">
            <div className="scr-row">
              <input className="scr-input scr-input--name" value={p.name} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, name: v })); }} />
              <select className="scr-input" value={p.fit} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, fit: v }), 0); }}>
                <option value="contain">Show the whole picture (black edges if it doesn't match the TV)</option>
                <option value="cover">Fill the whole TV (edges may be cut off)</option>
              </select>
              <button type="button" className="scr-link scr-link--danger" onClick={() => deletePlaylist(p)}>Delete playlist</button>
            </div>
            {p.items.length ? (
              <ol className="scr-items">
                {p.items.map((it, i) => {
                  const m = mediaById[it.mediaId];
                  return (
                    <li key={it.id} className="scr-item">
                      <Thumb media={m} small />
                      <span className="scr-item-name">{m ? m.name : '(deleted)'}</span>
                      {m && m.type === 'video'
                        ? <span className="scr-muted">plays to the end</span>
                        : p.items.length > 1
                          ? <label className="scr-seconds"><input type="number" min="3" max="3600" value={it.seconds} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, items: pl.items.map(x => (x.id === it.id ? { ...x, seconds: v } : x)) })); }} /> sec</label>
                          : <span className="scr-muted">stays on screen</span>}
                      <span className="scr-item-btns">
                        <button type="button" className="scr-icon" disabled={i === 0} onClick={() => moveItem(p, i, -1)} title="Move up">↑</button>
                        <button type="button" className="scr-icon" disabled={i === p.items.length - 1} onClick={() => moveItem(p, i, 1)} title="Move down">↓</button>
                        <button type="button" className="scr-icon" onClick={() => editPlaylist(p.id, pl => ({ ...pl, items: pl.items.filter(x => x.id !== it.id) }), 0)} title="Remove">✕</button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : <p className="scr-muted">Empty. Add something below.</p>}
            {config.media.length > 0 && (
              <select className="scr-input" value="" onChange={e => {
                const mediaId = e.target.value;
                if (!mediaId) return;
                editPlaylist(p.id, pl => ({ ...pl, items: [...pl.items, { id: genId(), mediaId, seconds: DEFAULT_IMAGE_SECONDS }] }), 0);
              }}>
                <option value="">+ Add a picture or video…</option>
                {config.media.map(m => <option key={m.id} value={m.id}>{m.type === 'video' ? '▶ ' : ''}{m.name}</option>)}
              </select>
            )}
          </div>
        ))}
        <button type="button" className="scr-btn" onClick={addPlaylist}>+ New playlist</button>
      </div>

      {/* 3. Rules */}
      <div className="setup-sql-card">
        <p className="chart-title">3. What plays where</p>
        <p className="step-body">When more than one rule fits a TV: a rule with dates (a promo) wins over one without, then a more specific place (chosen stores, then a DL's stores, then all stores), then a single TV number over "every TV", then the newest rule. A TV with no rule stays black.</p>
        {!config.playlists.length && <p className="scr-muted">Make a playlist first.</p>}
        {config.rules.map(r => {
          const active = (!r.start || todayISO() >= r.start) && (!r.end || todayISO() <= r.end);
          return (
            <div key={r.id} className={`scr-rule ${active ? '' : 'scr-rule--off'}`}>
              <div className="scr-row">
                <label className="scr-field">Play
                  <select className="scr-input" value={r.playlistId} onChange={e => editRule(r.id, { playlistId: e.target.value }, 0)}>
                    {config.playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
                <label className="scr-field">At
                  <select className="scr-input" value={r.where} onChange={e => editRule(r.id, { where: e.target.value }, 0)}>
                    <option value="all">All stores</option>
                    <option value="dl">One DL's stores</option>
                    <option value="stores">Stores I pick</option>
                  </select>
                </label>
                {r.where === 'dl' && (
                  <label className="scr-field">DL
                    <select className="scr-input" value={r.dl} onChange={e => editRule(r.id, { dl: e.target.value }, 0)}>
                      <option value="">Pick a DL…</option>
                      {leaders.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                )}
                <label className="scr-field">On
                  <select className="scr-input" value={r.tv} onChange={e => editRule(r.id, { tv: Number(e.target.value) }, 0)}>
                    <option value={0}>Every TV</option>
                    {tvOptions.map(n => <option key={n} value={n}>TV {n} only</option>)}
                  </select>
                </label>
                <label className="scr-field">From
                  <input type="date" className="scr-input" value={r.start} onChange={e => editRule(r.id, { start: e.target.value }, 0)} />
                </label>
                <label className="scr-field">To
                  <input type="date" className="scr-input" value={r.end} onChange={e => editRule(r.id, { end: e.target.value }, 0)} />
                </label>
                <button type="button" className="scr-link scr-link--danger" onClick={() => deleteRule(r)}>Remove</button>
              </div>
              {r.where === 'stores' && <StorePicker selected={r.stores || []} onChange={list => editRule(r.id, { stores: list }, 0)} />}
              <p className="scr-muted">{describeRule(r)}{active ? '' : ' · not active today'}</p>
            </div>
          );
        })}
        {config.playlists.length > 0 && <button type="button" className="scr-btn" onClick={addRule}>+ Add rule</button>}
      </div>

      {/* Check one TV */}
      <div className="setup-sql-card">
        <p className="chart-title">What's on a TV right now?</p>
        <div className="scr-row">
          <select className="scr-input" value={checkStore} onChange={e => setCheckStore(e.target.value)}>
            <option value="">Pick a store…</option>
            {stores.map(c => <option key={c} value={c}>{storeName(c)} ({c})</option>)}
          </select>
          <select className="scr-input" value={checkTv} onChange={e => setCheckTv(Number(e.target.value))}>
            {tvOptions.map(n => <option key={n} value={n}>TV {n}</option>)}
          </select>
          {checkStore && <a className="scr-btn" href={previewUrl(checkStore, checkTv)} target="_blank" rel="noreferrer">Open preview ↗</a>}
        </div>
        {checkStore && (checked
          ? <p className="step-body">Plays <strong>{checked.playlist?.name}</strong> ({checked.playlist?.items.length} item{checked.playlist?.items.length === 1 ? '' : 's'}), from the rule: {describeRule(checked.rule)}.</p>
          : <p className="step-body">Nothing. No rule fits this TV today, so it stays black.</p>)}
        {saveState.kind === 'pending' || saveState.kind === 'saving' ? <p className="scr-muted">The preview shows the last saved version.</p> : null}
      </div>

      {/* TVs */}
      <div className="setup-sql-card">
        <p className="chart-title">Your TVs {tvs.length ? `(${onlineCount} of ${tvs.length} online)` : ''}</p>
        {tvs.length ? (
          <table className="scr-table">
            <thead><tr><th>Store</th><th>TV</th><th>Last check-in</th><th>Playing</th><th /></tr></thead>
            <tbody>
              {tvs.map(s => {
                const online = Date.now() - new Date(s.at).getTime() < ONLINE_MINUTES * 60000;
                const now = showingOn(s.store, s.tv);
                return (
                  <tr key={`${s.store}_${s.tv}`}>
                    <td>{storeName(s.store)} <span className="scr-muted">{s.store}</span></td>
                    <td>{s.tv}</td>
                    <td><span className={`scr-dot ${online ? 'scr-dot--on' : 'scr-dot--off'}`} />{online ? 'Online' : 'Offline'} · {ago(s.at)}</td>
                    <td>{now ? now.playlist?.name : <span className="scr-muted">nothing (black)</span>}</td>
                    <td><a className="scr-link" href={previewUrl(s.store, s.tv)} target="_blank" rel="noreferrer">Preview</a></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <p className="scr-muted">No TVs have checked in yet. Set one up below.</p>}
        <button type="button" className="scr-link" onClick={refresh}>Refresh list</button>
      </div>

      {/* Set up a Pi */}
      <div className="setup-sql-card">
        <p className="chart-title">Set up a new Raspberry Pi</p>
        <ol className="scr-steps">
          <li>On a computer, install <strong>Raspberry Pi Imager</strong> (raspberrypi.com/software). Choose your Pi model, <strong>Raspberry Pi OS (64-bit)</strong> (the normal one with desktop, not "Lite"), and the microSD card. When it asks about settings, choose <strong>Edit settings</strong>: set a username and password, the store's Wi-Fi name and password, and time zone America/New_York. Write the card.</li>
          <li>Put the card in the Pi, plug it into the TV's HDMI port (the port next to the power port on a Pi 5), plug in a keyboard and the power. Wait for the desktop.</li>
          <li>Pick the store and TV number below. Open <strong>Terminal</strong> on the Pi (the black icon at the top left), type the command exactly, and press Enter. The Pi restarts and shows the screen.</li>
          <li>Unplug the keyboard. Done: from now on every change is made on this page.</li>
        </ol>
        <div className="scr-row">
          <select className="scr-input" value={newStore} onChange={e => { setNewStore(e.target.value); setCopied(false); }}>
            <option value="">Pick the store…</option>
            {stores.map(c => <option key={c} value={c}>{storeName(c)} ({c})</option>)}
          </select>
          <select className="scr-input" value={newTv} onChange={e => { setNewTv(Number(e.target.value)); setCopied(false); }}>
            {tvOptions.map(n => <option key={n} value={n}>TV {n}</option>)}
          </select>
          <select className="scr-input" value={newRotate} onChange={e => { setNewRotate(e.target.value); setCopied(false); }}>
            <option value="0">TV mounted normally (wide)</option>
            <option value="90">TV turned sideways (tall), rotate right</option>
            <option value="270">TV turned sideways (tall), rotate left</option>
          </select>
        </div>
        {setupCommand && (
          <div className="scr-command">
            <code>{setupCommand}</code>
            <button type="button" className="scr-btn" onClick={() => { navigator.clipboard?.writeText(setupCommand); setCopied(true); }}>{copied ? 'Copied ✓' : 'Copy'}</button>
          </div>
        )}
        <p className="scr-muted">Each TV in a store gets its own number (TV 1, TV 2…), so you can send different things to each. To move a Pi to another store, plug in a keyboard, press Ctrl+Alt+T to open Terminal, and run the command again with the new store. The Pi restarts itself every night at 4:30 AM.</p>
      </div>
    </div>
  );
}

// For Tilly (owner only): what each rule plays and which TVs are online.
export function signageContext(data) {
  if (!data || !data.config) return '';
  const cfg = { ...EMPTY, ...data.config };
  if (!cfg.media.length && !cfg.rules.length && !(data.seen || []).length) return '';
  const playlists = {};
  cfg.playlists.forEach(p => { playlists[p.id] = p; });
  const lines = ['TV SCREENS (in-store menu boards/promos on Raspberry Pi TVs, managed in Setup → TV Screens):'];
  lines.push(`${cfg.media.length} files uploaded, ${cfg.playlists.length} playlists.`);
  cfg.playlists.forEach(p => lines.push(`- Playlist "${p.name}": ${p.items.length} item(s)`));
  if (cfg.rules.length) {
    lines.push('Rules (dated rules beat undated; then chosen stores > DL > all; then one TV number > every TV):');
    cfg.rules.forEach(r => {
      const where = r.where === 'all' ? 'all stores' : r.where === 'dl' ? `${r.dl}'s stores` : (r.stores || []).map(storeName).join(', ');
      lines.push(`- "${playlists[r.playlistId]?.name || '?'}" at ${where}, ${r.tv ? `TV ${r.tv}` : 'every TV'}${r.start || r.end ? `, ${r.start || '…'} to ${r.end || '…'}` : ''}`);
    });
  }
  const seen = data.seen || [];
  if (seen.length) {
    const off = seen.filter(s => Date.now() - new Date(s.at).getTime() >= ONLINE_MINUTES * 60000);
    lines.push(`TVs set up: ${seen.length}, online: ${seen.length - off.length}.${off.length ? ` Offline: ${off.map(s => `${storeName(s.store)} TV ${s.tv} (last seen ${ago(s.at)})`).join('; ')}.` : ''}`);
  } else {
    lines.push('No TVs have checked in yet.');
  }
  return lines.join('\n');
}
