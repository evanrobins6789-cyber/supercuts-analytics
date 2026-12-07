// TV Screens (2026-12-04): shared by api/_screens.js (cleans the config and
// builds the public manifest), src/signage.js (the Setup editor's store board)
// and public/screen.html (the player on each Raspberry Pi, which has its own
// copy of pickRule: KEEP THE TWO IN SYNC).
//
// Config (weekly_report `signage_config`, owner only):
//   media:     [{ id, name, type: 'image'|'video', path, url, size, uploadedAt }]
//   playlists: [{ id, name, kind: 'menu'|'ads', fit: 'contain'|'cover', items: [{ id, mediaId, seconds }] }]
//              (a rule's tv is always its playlist's kind: menu → 1, ads → 2)
//   groups:    [{ id, name, stores: [code] }]   store groups, e.g. one per state (2026-12-06)
//   rules:     [{ id, playlistId, where: 'all'|'group'|'dl'|'stores', groupId, dl, stores: [code], tv: 0|1|2, start, end, createdAt }]
// tv = which Pi in the store (2026-12-06): 1 = Menu TV, 2 = Ads TV, 0 = both.
// A store can have either one or both. start/end = 'YYYY-MM-DD' or '' (always).
//
// Which rule a TV shows, when several fit (pickRule):
//   1. a rule with dates (a promo) beats one without,
//   2. then the more specific place: chosen stores > a DL's stores > a store group > all stores,
//   3. then a rule for that one kind of TV beats a "both" rule,
//   4. then the newest rule.

export const SIGNAGE_BUCKET = 'signage-media';
export const MANIFEST_PATH = 'manifest.json';
export const DEFAULT_IMAGE_SECONDS = 10;

// The two kinds of Pi a store can have. `tv` is what the player checks in
// with; the Pi's page is /screen.html?store=CODE&screen=menu|ads (a Pi set up
// before 2026-12-06 uses tv=1, which is the Menu TV).
export const SCREEN_KINDS = [
  { tv: 1, key: 'menu', label: 'Menu TV', icon: '🍽️' },
  { tv: 2, key: 'ads', label: 'Ads TV', icon: '📣' },
];
export const MAX_TVS = SCREEN_KINDS.length;

// Playlist kinds (2026-12-07): a menu board (one picture that stays up) only
// ever goes on Menu TVs; an ad playlist (several that take turns) only on Ads
// TVs. A rule's screen always follows its playlist's kind.
export const KIND_TV = { menu: 1, ads: 2 };
// Playlists saved before kinds existed: go by the screen their rules used,
// else more than one item = ads.
export function inferKind(playlist, rules) {
  if (playlist.kind === 'menu' || playlist.kind === 'ads') return playlist.kind;
  const tvs = (rules || []).filter(r => r.playlistId === playlist.id).map(r => Number(r.tv));
  if (tvs.includes(2)) return 'ads';
  if (tvs.includes(1)) return 'menu';
  return (playlist.items || []).length > 1 ? 'ads' : 'menu';
}
export const screenLabel = tv => (SCREEN_KINDS.find(k => k.tv === Number(tv)) || {}).label || `TV ${tv}`;

const LEVEL = { all: 1, group: 2, dl: 3, stores: 4 };
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const codes = (v, max) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))].slice(0, max) : []);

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
      kind: inferKind(p, raw.rules),
      fit: p.fit === 'cover' ? 'cover' : 'contain',
      items: (Array.isArray(p.items) ? p.items : [])
        .filter(it => it && mediaIds.has(it.mediaId))
        .map(it => ({ id: str(it.id, 60), mediaId: str(it.mediaId, 60), seconds: Math.min(3600, Math.max(3, Math.round(Number(it.seconds) || DEFAULT_IMAGE_SECONDS))) })),
    }));
  const playlistIds = new Set(playlists.map(p => p.id));
  const kindOfPlaylist = {};
  playlists.forEach(p => { kindOfPlaylist[p.id] = p.kind; });
  const groups = (Array.isArray(raw.groups) ? raw.groups : [])
    .filter(g => g && g.id)
    .map(g => ({ id: str(g.id, 60), name: str(g.name, 60) || 'Untitled group', stores: codes(g.stores, 300) }));
  const groupIds = new Set(groups.map(g => g.id));
  const rules = (Array.isArray(raw.rules) ? raw.rules : [])
    .filter(r => r && r.id && playlistIds.has(r.playlistId) && LEVEL[r.where])
    .map(r => ({
      id: str(r.id, 60),
      playlistId: r.playlistId,
      where: r.where,
      groupId: r.where === 'group' && groupIds.has(r.groupId) ? r.groupId : '',
      dl: r.where === 'dl' ? str(r.dl, 100) : '',
      stores: r.where === 'stores' ? codes(r.stores, 300) : [],
      tv: KIND_TV[kindOfPlaylist[r.playlistId]],
      start: isDate(r.start) ? r.start : '',
      end: isDate(r.end) ? r.end : '',
      createdAt: str(r.createdAt, 40),
    }));
  return { media, playlists, groups, rules };
}

// The public file the Pis read. DL and group rules become plain store lists,
// and no names (DLs, groups, files, playlists) go in it.
export function buildManifest(config, dlStores, version) {
  const media = {};
  (config.media || []).forEach(m => { media[m.id] = m; });
  const groupStores = {};
  (config.groups || []).forEach(g => { groupStores[g.id] = (g.stores || []).map(String); });
  const playlists = {};
  const tvOf = {};
  (config.playlists || []).forEach(p => {
    tvOf[p.id] = KIND_TV[inferKind(p, config.rules)];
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
    stores: r.where === 'all' ? null
      : r.where === 'dl' ? ((dlStores || {})[r.dl] || [])
      : r.where === 'group' ? (groupStores[r.groupId] || [])
      : (r.stores || []),
    tv: tvOf[r.playlistId] || Number(r.tv) || 0,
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
