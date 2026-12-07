import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './db';
import { STORE_CODE_TO_NAME } from './storeDirectory';
import { LEADER_ROSTER_SECTIONS } from './leaderRoster';
import { isWriteBlocked, PRESENTER_BLOCKED_ERROR } from './presenter';
import { storeState } from './payTracker';
import { buildManifest, pickRule, inferKind, KIND_TV, SIGNAGE_BUCKET, DEFAULT_IMAGE_SECONDS, SCREEN_KINDS, screenLabel } from './signageRules';

// ─── Setup → TV Screens (2026-12-04, reworked 2026-12-06) ──────────────────
// Our own replacement for Skykit menu boards. A store can have two Raspberry
// Pis: one on the Menu TV and one on the Ads TV (or just one of them). Each
// runs public/screen.html?store=CODE&screen=menu|ads full-screen (set up once
// with public/pi-setup.sh).
//
// Page order: the store board (every store, its Menu TV and Ads TV side by
// side: is the Pi there and online, what's playing and why, change it for just
// that store) → store groups (e.g. one per state) → pictures & videos →
// playlists → rules → setting up a Pi. Every change saves on its own and the
// TVs pick it up within about a minute. Server: api/_screens.js. Rules:
// src/signageRules.js.

const SITE = typeof window !== 'undefined' ? window.location.origin : '';
const ONLINE_MINUTES = 35; // TVs check in every 15 min
const MAX_UPLOAD_MB = 50; // Supabase's default per-file limit
const MAX_IMAGE_PX = 3840;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'];
const STATE_NAMES = { PA: 'Pennsylvania', NJ: 'New Jersey', DE: 'Delaware' };
const NORMAL = '__rules';

const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const storeName = code => STORE_CODE_TO_NAME[code] || `Store ${code}`;
const EMPTY = { media: [], playlists: [], groups: [], rules: [] };
const isOnline = s => s && Date.now() - new Date(s.at).getTime() < ONLINE_MINUTES * 60000;
const kindOf = tv => SCREEN_KINDS.find(k => k.tv === Number(tv));

// Every playlist is a menu board (one picture, Menu TVs only) or an ad
// playlist (takes turns, Ads TVs only); a rule's screen follows its playlist.
function withKinds(cfg) {
  const playlists = (cfg.playlists || []).map(p => ({ ...p, kind: inferKind(p, cfg.rules) }));
  const kinds = {};
  playlists.forEach(p => { kinds[p.id] = p.kind; });
  return { ...cfg, playlists, rules: (cfg.rules || []).map(r => (kinds[r.playlistId] ? { ...r, tv: KIND_TV[kinds[r.playlistId]] } : r)) };
}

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
const shortDate = iso => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '…');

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

// Rough length of one loop of an ad playlist (videos counted separately).
function fmtLoop(p, mediaById) {
  let secs = 0;
  let vids = 0;
  p.items.forEach(it => { if (mediaById[it.mediaId]?.type === 'video') vids++; else secs += Number(it.seconds) || DEFAULT_IMAGE_SECONDS; });
  const t = secs < 60 ? `${secs} sec` : `${Math.round(secs / 6) / 10} min`;
  return vids ? `${t} + ${vids} video${vids === 1 ? '' : 's'}` : t;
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

// A single-store, undated rule for one screen: what the store board's
// "Change" sets. Listed separately from the other rules.
const isStoreChoice = r => r.where === 'stores' && (r.stores || []).length === 1 && r.tv && !r.start && !r.end;

function placeText(rule, groupById) {
  if (!rule) return '';
  if (rule.where === 'all') return 'All stores';
  if (rule.where === 'dl') return `${rule.dl || '(pick a DL)'}'s stores`;
  if (rule.where === 'group') return groupById[rule.groupId] ? `Group: ${groupById[rule.groupId].name}` : '(pick a group)';
  const n = (rule.stores || []).length;
  return n === 1 ? storeName(rule.stores[0]) : `${n} chosen stores`;
}

function describeRule(rule, groupById) {
  const tv = rule.tv ? screenLabel(rule.tv) : 'Menu TV + Ads TV';
  const dates = rule.start || rule.end ? ` · ${rule.start || '…'} to ${rule.end || '…'}` : '';
  return `${placeText(rule, groupById)} · ${tv}${dates}`;
}

// Why a TV shows what it shows, in a few words.
function sourceText(rule, groupById) {
  if (!rule) return '';
  const dated = rule.start || rule.end ? ` · promo ${shortDate(rule.start)}–${shortDate(rule.end)}` : '';
  if (isStoreChoice(rule)) return 'Set for this store only';
  return `From rule: ${placeText(rule, groupById)}${dated}`;
}

function StorePicker({ selected, onChange, groups }) {
  const [q, setQ] = useState('');
  const all = useMemo(() => Object.keys(STORE_CODE_TO_NAME).sort((a, b) => storeName(a).localeCompare(storeName(b))), []);
  const shown = all.filter(c => !q || storeName(c).toLowerCase().includes(q.toLowerCase()) || c.includes(q));
  const set = new Set(selected);
  const toggle = code => onChange(set.has(code) ? selected.filter(c => c !== code) : [...selected, code]);
  const addMany = list => onChange([...new Set([...selected, ...list])]);
  return (
    <div className="scr-storepick">
      <div className="scr-chips">
        {selected.length ? selected.map(c => <button type="button" key={c} className="scr-chip" onClick={() => toggle(c)}>{storeName(c)} ✕</button>) : <span className="scr-muted">No stores picked yet.</span>}
      </div>
      <div className="scr-row">
        <input className="scr-input" placeholder="Search stores…" value={q} onChange={e => setQ(e.target.value)} />
        {(groups || []).length > 0 && (
          <select className="scr-input" value="" onChange={e => { const g = groups.find(x => x.id === e.target.value); if (g) addMany(g.stores); }}>
            <option value="">+ Add all stores in a group…</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name} ({g.stores.length})</option>)}
          </select>
        )}
        {selected.length > 0 && <button type="button" className="scr-link" onClick={() => onChange([])}>Clear</button>}
      </div>
      <div className="scr-storelist">
        {shown.map(c => (
          <label key={c} className="scr-storeopt">
            <input type="checkbox" checked={set.has(c)} onChange={() => toggle(c)} /> {storeName(c)} <span className="scr-muted">{c} · {storeState(c)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

// One screen (Menu TV or Ads TV) of one store on the board.
function ScreenCell({ kind, device, now, normal, choice, playlists, mediaById, groupById, previewUrl, onChoose }) {
  const online = isOnline(device);
  const first = now?.playlist?.items?.[0];
  return (
    <div className={`scr-cell ${device ? '' : 'scr-cell--nopi'}`}>
      <div className="scr-cell-head">
        <span className="scr-cell-kind">{kind.icon} {kind.label}</span>
        {device
          ? <span className={`scr-status ${online ? 'scr-status--on' : 'scr-status--off'}`}><span className={`scr-dot ${online ? 'scr-dot--on' : 'scr-dot--off'}`} />{online ? 'Online' : `Offline · ${ago(device.at)}`}</span>
          : <span className="scr-status scr-status--none">No Pi</span>}
      </div>
      {now ? (
        <div className="scr-cell-now">
          <Thumb media={first ? mediaById[first.mediaId] : null} small />
          <div className="scr-cell-text">
            <div className="scr-cell-playlist">{now.playlist.name}</div>
            <div className="scr-muted">{now.playlist.items.length} item{now.playlist.items.length === 1 ? '' : 's'} · {sourceText(now.rule, groupById)}</div>
          </div>
        </div>
      ) : (
        <div className="scr-cell-now scr-cell-now--empty">{device ? 'Nothing set: the TV is black' : 'Nothing set'}</div>
      )}
      <div className="scr-cell-foot">
        <select className="scr-input scr-cell-select" value={choice ? choice.playlistId : NORMAL} onChange={e => onChoose(e.target.value)} disabled={!playlists.length} title="Pick a playlist for just this store's screen">
          <option value={NORMAL}>{normal ? `Follow the rules (${normal.playlist.name})` : 'Follow the rules (nothing)'}</option>
          {playlists.map(p => <option key={p.id} value={p.id}>This store only: {p.name}</option>)}
        </select>
        {now && <a className="scr-link" href={previewUrl} target="_blank" rel="noreferrer">Preview ↗</a>}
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
  const [boardQ, setBoardQ] = useState('');
  const [boardView, setBoardView] = useState('all');
  const [onlyPi, setOnlyPi] = useState(null); // null = decide once the check-ins load
  const [openGroup, setOpenGroup] = useState(null);
  const [groupNote, setGroupNote] = useState('');
  const [newStore, setNewStore] = useState('');
  const [newKind, setNewKind] = useState('menu');
  const [newRotate, setNewRotate] = useState('0');
  const [copied, setCopied] = useState(false);
  const saveTimer = useRef(null);
  const latest = useRef(null);
  const pendingDeletes = useRef([]);

  const stores = useMemo(() => Object.keys(STORE_CODE_TO_NAME).sort((a, b) => storeName(a).localeCompare(storeName(b))), []);
  const leaders = useMemo(() => LEADER_ROSTER_SECTIONS.flatMap(s => s.leaders.map(l => l.name)), []);
  const dlStores = useMemo(() => dlStoreMap(), []);

  const refresh = useCallback(async () => {
    const r = await loadScreens(token);
    if (!r.ok) { setLoadError(r.error); return; }
    setLoadError(null);
    setConfig(withKinds({ ...EMPTY, ...(r.config || {}) }));
    setSeen((r.seen || []).filter(s => kindOf(s.tv)));
    setManifestUrl(r.manifestUrl || '');
    setOnlyPi(prev => (prev === null ? (r.seen || []).length > 0 : prev));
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
      const next = withKinds(fn(prev));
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
  const groupById = useMemo(() => {
    const out = {};
    (config?.groups || []).forEach(g => { out[g.id] = g; });
    return out;
  }, [config]);
  const manifest = useMemo(() => (config ? buildManifest(config, dlStores, 0) : null), [config, dlStores]);

  // What a store's screen plays today. skipId leaves one rule out (to show
  // what the rules would give without the store's own choice).
  const showingOn = useCallback((store, tv, skipId) => {
    if (!manifest) return null;
    const rules = skipId ? manifest.rules.filter(r => r.id !== skipId) : manifest.rules;
    const rule = pickRule(rules, manifest.playlists, store, tv, todayISO());
    if (!rule) return null;
    return { rule: (config.rules || []).find(r => r.id === rule.id), playlist: playlistById[rule.playlistId] };
  }, [manifest, config, playlistById]);

  const seenBy = useMemo(() => {
    const out = {};
    seen.forEach(s => { out[`${s.store}_${s.tv}`] = s; });
    return out;
  }, [seen]);

  // The store board: every store × both screens.
  const board = useMemo(() => {
    if (!config) return [];
    return stores.map(code => {
      const screens = SCREEN_KINDS.map(kind => {
        const choice = (config.rules || []).find(r => isStoreChoice(r) && r.stores[0] === code && r.tv === kind.tv);
        return {
          kind,
          device: seenBy[`${code}_${kind.tv}`] || null,
          now: showingOn(code, kind.tv),
          normal: showingOn(code, kind.tv, choice?.id),
          choice,
        };
      });
      return { code, screens, hasPi: screens.some(s => s.device) };
    });
  }, [config, stores, seenBy, showingOn]);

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
  const addPlaylist = kind => change(c => {
    const n = c.playlists.filter(p => p.kind === kind).length + 1;
    return { ...c, playlists: [...c.playlists, { id: genId(), kind, name: kind === 'menu' ? `Menu board ${n}` : `Ads ${n}`, fit: kind === 'menu' ? 'contain' : 'cover', items: [] }] };
  }, 0);
  // Switching kinds moves its rules to the other screen; a menu board keeps one picture.
  const switchKind = p => {
    const to = p.kind === 'menu' ? 'ads' : 'menu';
    if (to === 'menu' && p.items.length > 1 && !window.confirm(`A menu board shows one picture. Keep only the first of the ${p.items.length}?`)) return;
    editPlaylist(p.id, pl => ({ ...pl, kind: to, items: to === 'menu' ? pl.items.slice(0, 1) : pl.items }), 0);
  };
  const setMenuPicture = (p, mediaId) => editPlaylist(p.id, pl => ({ ...pl, items: mediaId ? [{ id: genId(), mediaId, seconds: DEFAULT_IMAGE_SECONDS }] : [] }), 0);
  const deletePlaylist = p => {
    const rulesUsing = config.rules.filter(r => r.playlistId === p.id).length;
    if (!window.confirm(`Delete playlist "${p.name}"?${rulesUsing ? ` ${rulesUsing} rule${rulesUsing === 1 ? '' : 's'} or store choice${rulesUsing === 1 ? '' : 's'} using it will be removed too.` : ''}`)) return;
    change(c => ({ ...c, playlists: c.playlists.filter(x => x.id !== p.id), rules: c.rules.filter(r => r.playlistId !== p.id) }), 0);
  };
  const moveItem = (p, i, dir) => editPlaylist(p.id, pl => {
    const items = [...pl.items];
    const j = i + dir;
    if (j < 0 || j >= items.length) return pl;
    [items[i], items[j]] = [items[j], items[i]];
    return { ...pl, items };
  }, 0);

  // ── Store groups ──
  const editGroup = (id, patch, delay) => change(c => ({ ...c, groups: c.groups.map(g => (g.id === id ? { ...g, ...patch } : g)) }), delay);
  const addGroup = () => {
    const id = genId();
    change(c => ({ ...c, groups: [...(c.groups || []), { id, name: `Group ${(c.groups || []).length + 1}`, stores: [] }] }), 0);
    setOpenGroup(id);
  };
  const deleteGroup = g => {
    const using = config.rules.filter(r => r.where === 'group' && r.groupId === g.id).length;
    if (!window.confirm(`Delete the group "${g.name}"?${using ? ` ${using} rule${using === 1 ? '' : 's'} using it will be removed too.` : ''}`)) return;
    change(c => ({ ...c, groups: c.groups.filter(x => x.id !== g.id), rules: c.rules.filter(r => !(r.where === 'group' && r.groupId === g.id)) }), 0);
  };
  const makeStateGroups = () => {
    const byState = {};
    stores.forEach(code => { const st = storeState(code); (byState[st] = byState[st] || []).push(code); });
    const have = new Set((config.groups || []).map(g => g.name.trim().toLowerCase()));
    const add = Object.keys(byState).sort()
      .map(st => ({ id: genId() + st, name: STATE_NAMES[st] || st, stores: byState[st] }))
      .filter(g => !have.has(g.name.toLowerCase()));
    if (!add.length) { setGroupNote('The state groups are already there.'); return; }
    change(c => ({ ...c, groups: [...(c.groups || []), ...add] }), 0);
    setGroupNote(`Added ${add.map(g => `${g.name} (${g.stores.length} stores)`).join(', ')}. Check them below: a store missing from the list can be added by hand.`);
  };

  // ── Rules ──
  const editRule = (id, patch, delay) => change(c => ({ ...c, rules: c.rules.map(r => (r.id === id ? { ...r, ...patch } : r)) }), delay);
  const addRule = kind => {
    const first = config.playlists.find(p => p.kind === kind);
    if (!first) return;
    change(c => ({ ...c, rules: [...c.rules, { id: genId(), playlistId: first.id, where: 'all', groupId: '', dl: '', stores: [], tv: KIND_TV[kind], start: '', end: '', createdAt: new Date().toISOString() }] }), 0);
  };
  const deleteRule = r => {
    if (!window.confirm('Remove this rule?')) return;
    change(c => ({ ...c, rules: c.rules.filter(x => x.id !== r.id) }), 0);
  };
  // The board's per-store choice: one undated rule for that store + screen.
  // Its date is reset on every change so it wins over an older
  // multi-store rule.
  const chooseForStore = (code, tv, playlistId) => change(c => {
    const rest = c.rules.filter(r => !(isStoreChoice(r) && r.stores[0] === code && r.tv === tv));
    if (playlistId === NORMAL) return { ...c, rules: rest };
    return { ...c, rules: [...rest, { id: genId(), playlistId, where: 'stores', groupId: '', dl: '', stores: [code], tv, start: '', end: '', createdAt: new Date().toISOString() }] };
  }, 0);

  // ── Board numbers + filter ──
  const devices = board.flatMap(b => b.screens.filter(s => s.device));
  const countKind = tv => {
    const list = devices.filter(s => s.kind.tv === tv);
    return { total: list.length, online: list.filter(s => isOnline(s.device)).length };
  };
  const blackTvs = devices.filter(s => !s.now).length;
  const offlineTvs = devices.filter(s => !isOnline(s.device)).length;
  const viewStores = boardView.startsWith('g:') ? (groupById[boardView.slice(2)] ? new Set(groupById[boardView.slice(2)].stores) : null)
    : boardView.startsWith('dl:') ? new Set(dlStores[boardView.slice(3)] || [])
    : null;
  const q = boardQ.trim().toLowerCase();
  const shownBoard = board.filter(b =>
    (!onlyPi || b.hasPi) &&
    (!viewStores || viewStores.has(b.code)) &&
    (!q || storeName(b.code).toLowerCase().includes(q) || b.code.includes(q) ||
      b.screens.some(s => s.now && s.now.playlist.name.toLowerCase().includes(q))));

  const previewUrl = (store, tv) => `${SITE}/screen.html?store=${encodeURIComponent(store)}&screen=${kindOf(tv)?.key || 'menu'}&preview=1&manifest=${encodeURIComponent(manifestUrl)}`;
  const setupCommand = newStore ? `curl -sL ${SITE}/pi-setup.sh | bash -s -- ${newStore} ${newKind}${newRotate !== '0' ? ` ${newRotate}` : ''}` : '';
  const generalRules = config.rules.filter(r => !isStoreChoice(r));
  const storeChoices = config.rules.filter(isStoreChoice)
    .sort((a, b) => storeName(a.stores[0]).localeCompare(storeName(b.stores[0])) || a.tv - b.tv);
  const playingCount = id => devices.filter(s => s.now && s.now.playlist.id === id).length;
  const ungrouped = stores.filter(c => !(config.groups || []).some(g => g.stores.includes(c)));
  const menu = countKind(1);
  const ads = countKind(2);
  const menuBoards = config.playlists.filter(p => p.kind === 'menu');
  const adPlaylists = config.playlists.filter(p => p.kind === 'ads');

  // "Where it plays" for one kind, shown under its playlists. Not a
  // component (a component defined in here would remount on every keystroke).
  const renderRules = kind => {
    const tv = KIND_TV[kind];
    const own = kind === 'menu' ? menuBoards : adPlaylists;
    const list = generalRules.filter(r => r.tv === tv);
    const choices = storeChoices.filter(r => r.tv === tv);
    return (
      <div className="scr-rules">
        <p className="scr-field-title">{kind === 'menu' ? 'Which stores get which menu board' : 'Which stores get which ads'}</p>
        <p className="scr-muted">If more than one fits a store: a rule with dates (a promo) wins, then one store's own choice or picked stores, then a DL's stores, then a store group, then all stores; then the newest. A screen with nothing set stays black.</p>
        {list.map(r => {
          const active = (!r.start || todayISO() >= r.start) && (!r.end || todayISO() <= r.end);
          return (
            <div key={r.id} className={`scr-rule ${active ? '' : 'scr-rule--off'}`}>
              <div className="scr-row">
                <label className="scr-field">Play
                  <select className="scr-input" value={r.playlistId} onChange={e => editRule(r.id, { playlistId: e.target.value }, 0)}>
                    {own.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
                <label className="scr-field">At
                  <select className="scr-input" value={r.where} onChange={e => editRule(r.id, { where: e.target.value }, 0)}>
                    <option value="all">All stores</option>
                    <option value="group">A store group</option>
                    <option value="dl">One DL's stores</option>
                    <option value="stores">Stores I pick</option>
                  </select>
                </label>
                {r.where === 'group' && (
                  <label className="scr-field">Group
                    <select className="scr-input" value={r.groupId || ''} onChange={e => editRule(r.id, { groupId: e.target.value }, 0)}>
                      <option value="">{(config.groups || []).length ? 'Pick a group…' : 'Make a group first (above)'}</option>
                      {(config.groups || []).map(g => <option key={g.id} value={g.id}>{g.name} ({g.stores.length})</option>)}
                    </select>
                  </label>
                )}
                {r.where === 'dl' && (
                  <label className="scr-field">DL
                    <select className="scr-input" value={r.dl} onChange={e => editRule(r.id, { dl: e.target.value }, 0)}>
                      <option value="">Pick a DL…</option>
                      {leaders.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                )}
                <label className="scr-field">From (optional)
                  <input type="date" className="scr-input" value={r.start} onChange={e => editRule(r.id, { start: e.target.value }, 0)} />
                </label>
                <label className="scr-field">To (optional)
                  <input type="date" className="scr-input" value={r.end} onChange={e => editRule(r.id, { end: e.target.value }, 0)} />
                </label>
                <button type="button" className="scr-link scr-link--danger" onClick={() => deleteRule(r)}>Remove</button>
              </div>
              {r.where === 'stores' && <StorePicker selected={r.stores || []} onChange={list2 => editRule(r.id, { stores: list2 }, 0)} groups={config.groups} />}
              <p className="scr-muted">{describeRule(r, groupById)}{active ? '' : ' · not active today'}</p>
            </div>
          );
        })}
        {own.length > 0
          ? <button type="button" className="scr-btn" onClick={() => addRule(kind)}>+ Add where it plays</button>
          : <p className="scr-muted">Make {kind === 'menu' ? 'a menu board' : 'an ad playlist'} first.</p>}
        {choices.length > 0 && (
          <div className="scr-choices">
            <p className="scr-field-title">Set for one store only (from the board)</p>
            {choices.map(r => (
              <div key={r.id} className="scr-choice">
                <span>{storeName(r.stores[0])} → <strong>{playlistById[r.playlistId]?.name}</strong></span>
                <button type="button" className="scr-link" onClick={() => chooseForStore(r.stores[0], r.tv, NORMAL)}>Back to the rules</button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="setup-section scr">
      <div className="setup-sql-card">
        <p className="chart-title">📺 TV Screens</p>
        <p className="step-body">Each store can have two Raspberry Pis: one on the <strong>🍽️ Menu TV</strong> and one on the <strong>📣 Ads TV</strong> (some stores have just one). The <strong>Menu TV</strong> always shows one menu board; the <strong>Ads TV</strong> cycles through an ad playlist. The board below shows every store with both screens side by side: whether the Pi is there and online, what it's playing, and why. Changes save on their own, and the TVs switch over within about a minute.</p>
        <p className={`scr-save scr-save--${saveState.kind}`}>{saveState.text || (config.savedAt ? `Last saved ${ago(config.savedAt)}.` : 'Nothing saved yet.')}</p>
      </div>

      {/* Store board */}
      <div className="setup-sql-card">
        <p className="chart-title">What each store is showing</p>
        <div className="scr-tiles">
          <div className="scr-tile"><span className="scr-tile-num">{board.filter(b => b.hasPi).length}</span><span className="scr-tile-label">stores with a Pi</span></div>
          <div className="scr-tile"><span className="scr-tile-num">{menu.online}<small> / {menu.total}</small></span><span className="scr-tile-label">🍽️ Menu TVs online</span></div>
          <div className="scr-tile"><span className="scr-tile-num">{ads.online}<small> / {ads.total}</small></span><span className="scr-tile-label">📣 Ads TVs online</span></div>
          <div className={`scr-tile ${offlineTvs || blackTvs ? 'scr-tile--warn' : ''}`}><span className="scr-tile-num">{offlineTvs + blackTvs}</span><span className="scr-tile-label">need a look ({offlineTvs} offline, {blackTvs} black)</span></div>
        </div>
        <div className="scr-row">
          <input className="scr-input" placeholder="Search a store or playlist…" value={boardQ} onChange={e => setBoardQ(e.target.value)} />
          <select className="scr-input" value={boardView} onChange={e => setBoardView(e.target.value)}>
            <option value="all">All stores</option>
            {(config.groups || []).length > 0 && (
              <optgroup label="Store groups">
                {config.groups.map(g => <option key={g.id} value={`g:${g.id}`}>{g.name} ({g.stores.length})</option>)}
              </optgroup>
            )}
            <optgroup label="DLs">
              {leaders.map(n => <option key={n} value={`dl:${n}`}>{n}</option>)}
            </optgroup>
          </select>
          <label className="scr-check"><input type="checkbox" checked={!!onlyPi} onChange={e => setOnlyPi(e.target.checked)} /> Only stores with a Pi</label>
          <button type="button" className="scr-link" onClick={refresh}>Refresh</button>
        </div>
        <p className="scr-muted">Showing {shownBoard.length} of {stores.length} stores. "This store only" puts a playlist on one store's screen; dated promo rules still win over it while they run.</p>
        {shownBoard.length ? (
          <div className="scr-board">
            {shownBoard.map(b => (
              <div key={b.code} className="scr-board-row">
                <div className="scr-board-store">
                  <strong>{storeName(b.code)}</strong>
                  <span className="scr-muted">{b.code} · {storeState(b.code)}</span>
                </div>
                {b.screens.map(s => (
                  <ScreenCell key={s.kind.key} {...s} playlists={config.playlists.filter(p => KIND_TV[p.kind] === s.kind.tv)} mediaById={mediaById} groupById={groupById}
                    previewUrl={previewUrl(b.code, s.kind.tv)} onChoose={id => chooseForStore(b.code, s.kind.tv, id)} />
                ))}
              </div>
            ))}
          </div>
        ) : <p className="scr-muted">{onlyPi && !devices.length ? 'No Pis have checked in yet. Untick "Only stores with a Pi" to see every store, or set one up at the bottom of this page.' : 'No stores match.'}</p>}
      </div>

      {/* Store groups */}
      <div className="setup-sql-card">
        <p className="chart-title">Store groups</p>
        <p className="step-body">Groups of stores you can send a playlist to at once, for example one per state. A store can be in more than one group.</p>
        <div className="scr-row">
          <button type="button" className="scr-btn" onClick={makeStateGroups}>Make state groups (PA / NJ / DE)</button>
          <button type="button" className="scr-btn" onClick={addGroup}>+ New group</button>
        </div>
        {groupNote && <p className="scr-muted">{groupNote}</p>}
        {(config.groups || []).map(g => {
          const using = config.rules.filter(r => r.where === 'group' && r.groupId === g.id).length;
          const open = openGroup === g.id;
          return (
            <div key={g.id} className="scr-playlist">
              <div className="scr-row">
                <input className="scr-input scr-input--name" value={g.name} onChange={e => { const v = e.target.value; editGroup(g.id, { name: v }); }} />
                <span className="scr-muted">{g.stores.length} store{g.stores.length === 1 ? '' : 's'} · used by {using} rule{using === 1 ? '' : 's'}</span>
                <button type="button" className="scr-link" onClick={() => setOpenGroup(open ? null : g.id)}>{open ? 'Done' : 'Edit stores'}</button>
                <button type="button" className="scr-link scr-link--danger" onClick={() => deleteGroup(g)}>Delete group</button>
              </div>
              {open
                ? <StorePicker selected={g.stores} onChange={list => editGroup(g.id, { stores: list }, 0)} groups={config.groups.filter(x => x.id !== g.id)} />
                : <p className="scr-muted scr-group-list">{g.stores.length ? g.stores.map(storeName).sort().join(', ') : 'No stores yet.'}</p>}
            </div>
          );
        })}
        {(config.groups || []).length > 0 && ungrouped.length > 0 && <p className="scr-muted">Not in any group: {ungrouped.map(storeName).join(', ')}.</p>}
      </div>

      {/* Media */}
      <div className="setup-sql-card">
        <p className="chart-title">Pictures &amp; videos</p>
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

      {/* Menu boards */}
      <div className="setup-sql-card">
        <p className="chart-title">🍽️ Menu boards</p>
        <p className="step-body">A menu board is one picture that stays up on the <strong>Menu TV</strong>. Make one per price list (for example "Menu – PA" and "Menu – NJ/DE"), then pick below which stores get which.</p>
        {menuBoards.length ? (
          <div className="scr-menu-grid">
            {menuBoards.map(p => {
              const m = mediaById[p.items[0]?.mediaId];
              const n = playingCount(p.id);
              return (
                <div key={p.id} className="scr-menu-card">
                  {m ? <a href={m.url} target="_blank" rel="noreferrer"><Thumb media={m} /></a> : <div className="scr-thumb">No picture yet</div>}
                  <input className="scr-input scr-input--name" value={p.name} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, name: v })); }} />
                  <select className="scr-input" value={p.items[0]?.mediaId || ''} onChange={e => setMenuPicture(p, e.target.value)}>
                    <option value="">{config.media.length ? 'Pick the picture…' : 'Upload a picture first (above)'}</option>
                    {config.media.map(x => <option key={x.id} value={x.id}>{x.type === 'video' ? '▶ ' : ''}{x.name}</option>)}
                  </select>
                  <select className="scr-input" value={p.fit} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, fit: v }), 0); }}>
                    <option value="contain">Show the whole picture</option>
                    <option value="cover">Fill the whole TV (edges may be cut)</option>
                  </select>
                  <span className="scr-muted">{n ? `On ${n} Menu TV${n === 1 ? '' : 's'} now` : 'Not on any TV right now'}</span>
                  <div className="scr-menu-links">
                    <button type="button" className="scr-link" onClick={() => switchKind(p)}>Make it an ad playlist</button>
                    <button type="button" className="scr-link scr-link--danger" onClick={() => deletePlaylist(p)}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : <p className="scr-muted">No menu boards yet.</p>}
        <button type="button" className="scr-btn" onClick={() => addPlaylist('menu')}>+ New menu board</button>
        {renderRules('menu')}
      </div>

      {/* Ad playlists */}
      <div className="setup-sql-card">
        <p className="chart-title">📣 Ad playlists</p>
        <p className="step-body">Pictures and videos that take turns on the <strong>Ads TV</strong>, over and over. Each picture stays up for the seconds you set; a video plays to the end. Different stores or groups can get different ad playlists.</p>
        {adPlaylists.map(p => {
          const n = playingCount(p.id);
          return (
            <div key={p.id} className="scr-playlist">
              <div className="scr-row">
                <input className="scr-input scr-input--name" value={p.name} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, name: v })); }} />
                <select className="scr-input" value={p.fit} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, fit: v }), 0); }}>
                  <option value="contain">Show the whole picture (black edges if it doesn't match the TV)</option>
                  <option value="cover">Fill the whole TV (edges may be cut off)</option>
                </select>
                <span className="scr-muted">{p.items.length} item{p.items.length === 1 ? '' : 's'}, about {fmtLoop(p, mediaById)} per loop · {n ? `on ${n} Ads TV${n === 1 ? '' : 's'} now` : 'not on any TV right now'}</span>
                <button type="button" className="scr-link" onClick={() => switchKind(p)}>Make it a menu board</button>
                <button type="button" className="scr-link scr-link--danger" onClick={() => deletePlaylist(p)}>Delete</button>
              </div>
              {p.items.length ? (
                <ol className="scr-items">
                  {p.items.map((it, i) => {
                    const m = mediaById[it.mediaId];
                    return (
                      <li key={it.id} className="scr-item">
                        <span className="scr-item-num">{i + 1}</span>
                        <Thumb media={m} small />
                        <span className="scr-item-name">{m ? m.name : '(deleted)'}</span>
                        {m && m.type === 'video'
                          ? <span className="scr-muted">plays to the end</span>
                          : <label className="scr-seconds"><input type="number" min="3" max="3600" value={it.seconds} onChange={e => { const v = e.target.value; editPlaylist(p.id, pl => ({ ...pl, items: pl.items.map(x => (x.id === it.id ? { ...x, seconds: v } : x)) })); }} /> sec</label>}
                        <span className="scr-item-btns">
                          <button type="button" className="scr-icon" disabled={i === 0} onClick={() => moveItem(p, i, -1)} title="Move up">↑</button>
                          <button type="button" className="scr-icon" disabled={i === p.items.length - 1} onClick={() => moveItem(p, i, 1)} title="Move down">↓</button>
                          <button type="button" className="scr-icon" onClick={() => editPlaylist(p.id, pl => ({ ...pl, items: pl.items.filter(x => x.id !== it.id) }), 0)} title="Remove">✕</button>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="scr-muted">Empty. Add pictures or videos below.</p>}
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
          );
        })}
        {!adPlaylists.length && <p className="scr-muted">No ad playlists yet.</p>}
        <button type="button" className="scr-btn" onClick={() => addPlaylist('ads')}>+ New ad playlist</button>
        {renderRules('ads')}
      </div>

      {/* Set up a Pi */}
      <div className="setup-sql-card">
        <p className="chart-title">Set up a new Raspberry Pi</p>
        <ol className="scr-steps">
          <li>On a computer, install <strong>Raspberry Pi Imager</strong> (raspberrypi.com/software). Choose your Pi model, <strong>Raspberry Pi OS (64-bit)</strong> (the normal one with desktop, not "Lite"), and the microSD card. When it asks about settings, choose <strong>Edit settings</strong>: set a username and password, the store's Wi-Fi name and password, and time zone America/New_York. Write the card.</li>
          <li>Put the card in the Pi, plug it into the TV's HDMI port (the port next to the power port on a Pi 5), plug in a keyboard and the power. Wait for the desktop.</li>
          <li>Pick the store and whether this Pi is on the <strong>Menu TV</strong> or the <strong>Ads TV</strong> below. Open <strong>Terminal</strong> on the Pi (the black icon at the top left), type the command exactly, and press Enter. The Pi restarts and shows the screen.</li>
          <li>Unplug the keyboard. Done: from now on every change is made on this page. A store with both TVs needs each Pi set up once, one with <code>menu</code> and one with <code>ads</code>.</li>
        </ol>
        <div className="scr-row">
          <select className="scr-input" value={newStore} onChange={e => { setNewStore(e.target.value); setCopied(false); }}>
            <option value="">Pick the store…</option>
            {stores.map(c => <option key={c} value={c}>{storeName(c)} ({c})</option>)}
          </select>
          <select className="scr-input" value={newKind} onChange={e => { setNewKind(e.target.value); setCopied(false); }}>
            {SCREEN_KINDS.map(k => <option key={k.key} value={k.key}>{k.icon} {k.label}</option>)}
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
        <p className="scr-muted">To move a Pi to another store, or switch it between Menu and Ads, plug in a keyboard, press Ctrl+Alt+T to open Terminal, and run the command again with the new choice. A Pi set up before this change (as "TV 1") counts as the Menu TV. The Pi restarts itself every night at 4:30 AM.</p>
      </div>
    </div>
  );
}

// For Tilly (owner only): groups, what each rule plays, and which TVs are online.
export function signageContext(data) {
  if (!data || !data.config) return '';
  const cfg = { ...EMPTY, ...data.config };
  if (!cfg.media.length && !cfg.rules.length && !(data.seen || []).length) return '';
  const playlists = {};
  cfg.playlists.forEach(p => { playlists[p.id] = p; });
  const groupById = {};
  (cfg.groups || []).forEach(g => { groupById[g.id] = g; });
  const lines = ['TV SCREENS (in-store Raspberry Pi TVs, managed in Setup → TV Screens). Each store can have a Menu TV, an Ads TV, or both:'];
  lines.push(`${cfg.media.length} files uploaded. The Menu TV always shows one menu board; the Ads TV cycles through an ad playlist.`);
  cfg.playlists.forEach(p => lines.push(inferKind(p, cfg.rules) === 'menu' ? `- Menu board "${p.name}" (one picture, Menu TVs)` : `- Ad playlist "${p.name}": ${p.items.length} item(s) taking turns (Ads TVs)`));
  if ((cfg.groups || []).length) {
    lines.push('Store groups:');
    cfg.groups.forEach(g => lines.push(`- ${g.name}: ${g.stores.map(storeName).join(', ') || 'no stores'}`));
  }
  if (cfg.rules.length) {
    lines.push('Rules (dated rules beat undated; then one store/chosen stores > DL > store group > all; then one screen > both; then newest):');
    cfg.rules.forEach(r => {
      const where = r.where === 'all' ? 'all stores' : r.where === 'dl' ? `${r.dl}'s stores` : r.where === 'group' ? `group ${groupById[r.groupId]?.name || '?'}` : (r.stores || []).map(storeName).join(', ');
      lines.push(`- "${playlists[r.playlistId]?.name || '?'}" at ${where}, ${r.tv ? screenLabel(r.tv) : 'Menu TV + Ads TV'}${r.start || r.end ? `, ${r.start || '…'} to ${r.end || '…'}` : ''}`);
    });
  }
  const seen = (data.seen || []).filter(s => kindOf(s.tv));
  if (seen.length) {
    const off = seen.filter(s => !isOnline(s));
    lines.push(`Pis set up: ${seen.length} (${seen.filter(s => s.tv === 1).length} Menu TVs, ${seen.filter(s => s.tv === 2).length} Ads TVs), online: ${seen.length - off.length}.${off.length ? ` Offline: ${off.map(s => `${storeName(s.store)} ${screenLabel(s.tv)} (last seen ${ago(s.at)})`).join('; ')}.` : ''}`);
    lines.push(`Stores with a Pi: ${[...new Set(seen.map(s => s.store))].map(code => `${storeName(code)} (${seen.filter(s => s.store === code).map(s => screenLabel(s.tv)).join(' + ')})`).join(', ')}.`);
  } else {
    lines.push('No Pis have checked in yet.');
  }
  return lines.join('\n');
}
