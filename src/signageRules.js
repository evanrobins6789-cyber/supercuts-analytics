// TV Screens (2026-12-04): shared by api/_screens.js (cleans the config and
// builds the public manifest), src/signage.js (the Setup editor's "what's on
// each TV" preview) and public/screen.html (the player on each Raspberry Pi,
// which has its own copy of pickRule: KEEP THE TWO IN SYNC).
//
// Config (weekly_report `signage_config`, owner only):
//   media:     [{ id, name, type: 'image'|'video', path, url, size, uploadedAt }]
//   playlists: [{ id, name, fit: 'contain'|'cover', items: [{ id, mediaId, seconds }] }]
//   rules:     [{ id, playlistId, where: 'all'|'dl'|'stores', dl, stores: [code], tv: 0|1..9, start, end, createdAt }]
// tv 0 = every TV at that store. start/end = 'YYYY-MM-DD' or '' (always).
//
// Which rule a TV shows, when several fit (pickRule):
//   1. a rule with dates (a promo) beats one without,
//   2. then the more specific place: chosen stores > a DL's stores > all stores,
//   3. then a rule for that TV number beats an "all TVs" rule,
//   4. then the newest rule.

export const SIGNAGE_BUCKET = 'signage-media';
export const MANIFEST_PATH = 'manifest.json';
export const DEFAULT_IMAGE_SECONDS = 10;
export const MAX_TVS = 9;

const LEVEL = { all: 1, dl: 2, stores: 3 };
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

// Drop anything malformed before it's saved (the editor is the only writer,
// but the server shouldn't trust the shape).
export function cleanConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const media = (Array.isArray(raw.media) ? raw.media : [])
    .filter(m => m && m.id && m.path && m.url && (m.type === 'image' || m.type === 'video'))
    .map(m => ({ id: str(m.id, 60), name: str(m.name), type: m.type, path: str(m.path, 300), url: str(m.url, 600), size: Number(m.size) || 0, uploadedAt: str(m.uploadedAt, 40) }));
  const mediaIds = new Set(media.map(m => m.id));
  const playlists = (Array.isArray(raw.playlists) ? raw.playlists : [])
    .filter(p => p && p.id)
    .map(p => ({
      id: str(p.id, 60),
      name: str(p.name, 100) || 'Untitled',
      fit: p.fit === 'cover' ? 'cover' : 'contain',
      items: (Array.isArray(p.items) ? p.items : [])
        .filter(it => it && mediaIds.has(it.mediaId))
        .map(it => ({ id: str(it.id, 60), mediaId: str(it.mediaId, 60), seconds: Math.min(3600, Math.max(3, Math.round(Number(it.seconds) || DEFAULT_IMAGE_SECONDS))) })),
    }));
  const playlistIds = new Set(playlists.map(p => p.id));
  const rules = (Array.isArray(raw.rules) ? raw.rules : [])
    .filter(r => r && r.id && playlistIds.has(r.playlistId) && LEVEL[r.where])
    .map(r => ({
      id: str(r.id, 60),
      playlistId: r.playlistId,
      where: r.where,
      dl: r.where === 'dl' ? str(r.dl, 100) : '',
      stores: r.where === 'stores' ? (Array.isArray(r.stores) ? r.stores.map(String).filter(Boolean).slice(0, 200) : []) : [],
      tv: Math.min(MAX_TVS, Math.max(0, Math.round(Number(r.tv) || 0))),
      start: isDate(r.start) ? r.start : '',
      end: isDate(r.end) ? r.end : '',
      createdAt: str(r.createdAt, 40),
    }));
  return { media, playlists, rules };
}

// The public file the Pis read. DL rules become plain store lists, and no
// names (DLs, files, playlists) go in it.
export function buildManifest(config, dlStores, version) {
  const media = {};
  (config.media || []).forEach(m => { media[m.id] = m; });
  const playlists = {};
  (config.playlists || []).forEach(p => {
    playlists[p.id] = {
      fit: p.fit === 'cover' ? 'cover' : 'contain',
      items: (p.items || []).filter(it => media[it.mediaId]).map(it => ({
        key: it.mediaId, url: media[it.mediaId].url, type: media[it.mediaId].type, seconds: it.seconds || DEFAULT_IMAGE_SECONDS,
      })),
    };
  });
  const rules = (config.rules || []).map(r => ({
    id: r.id,
    playlistId: r.playlistId,
    level: LEVEL[r.where] || 1,
    stores: r.where === 'all' ? null : r.where === 'dl' ? ((dlStores || {})[r.dl] || []) : (r.stores || []),
    tv: Number(r.tv) || 0,
    start: r.start || '',
    end: r.end || '',
    createdAt: r.createdAt || '',
  }));
  return { version, rules, playlists };
}

// rules = manifest rules (stores already resolved). Returns the winning rule or null.
// The same function is copied into public/screen.html; keep them identical.
export function pickRule(rules, playlists, store, tv, today) {
  const fits = (rules || []).filter(r =>
    (!r.stores || r.stores.indexOf(String(store)) !== -1) &&
    (!r.tv || r.tv === Number(tv)) &&
    (!r.start || today >= r.start) &&
    (!r.end || today <= r.end) &&
    playlists[r.playlistId] && playlists[r.playlistId].items.length);
  fits.sort((a, b) =>
    ((b.start || b.end ? 1 : 0) - (a.start || a.end ? 1 : 0)) ||
    (b.level - a.level) ||
    ((b.tv ? 1 : 0) - (a.tv ? 1 : 0)) ||
    String(b.createdAt).localeCompare(String(a.createdAt)));
  return fits[0] || null;
}
