// Server-side handler (not its own Vercel function: the Hobby plan caps a
// deployment at 12; reached as POST /api/scoped-data { action: 'screens-*' }).
//
// In-store TV screens / menu boards (2026-12-04), our own replacement for
// Skykit. Each TV has a Raspberry Pi running Chromium full-screen on
// public/screen.html?store=CODE&screen=menu|ads (set up once with
// public/pi-setup.sh). A store has a Menu TV (tv 1), an Ads TV (tv 2), or both.
// Content is never on the Pi's SD card: the owner uploads pictures/videos in
// Setup → TV Screens, and the Pis pick changes up on their own.
//
//   screens-load        { token }                       owner: config + which TVs checked in
//   screens-save        { token, config }               owner: save + publish the manifest
//   screens-upload-url  { token, fileName }             owner: signed upload URL for one file
//   screens-delete-media{ token, paths }                owner: delete files from storage
//   screens-seen        { store, tv, version, ... }     NO login (the Pi): check-in, returns the manifest URL
//
// Storage: bucket `signage-media` (PUBLIC, created on first use). Media goes
// straight from the browser to the bucket with a signed upload URL, so
// Vercel's 4.5 MB body limit never applies. On every save the server writes
// `manifest.json` to the same bucket: playlists + rules with DL groups
// already turned into store codes (no names in it, since it's public). The Pi
// reads the manifest straight from Supabase every minute, so playing content
// costs no Vercel calls; only the check-in (every 15 min) comes here.
//
// weekly_report rows: `signage_config` (the editor's full config) and
// `signage_seen_<code>_<tv>` (last check-in per TV). _kv.js keeps both
// owner-only and unwritable through kv-save.

import { createServiceClient, requireSession } from '../src/serverAuth.js';
import { STORE_CODE_TO_NAME } from '../src/storeDirectory.js';
import { LEADER_ROSTER_SECTIONS } from '../src/leaderRoster.js';
import { buildManifest, cleanConfig, SIGNAGE_BUCKET, MANIFEST_PATH, MAX_TVS } from '../src/signageRules.js';

const CONFIG_KEY = 'signage_config';
const SEEN_PREFIX = 'signage_seen_';
let bucketEnsured = false;

async function ensureBucket(supabase) {
  if (bucketEnsured) return;
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) throw new Error(error.message);
  if (!buckets.some(b => b.name === SIGNAGE_BUCKET)) {
    // Public: the Pis download by plain URL (no login on a TV). Paths are
    // random, and it only ever holds what's shown on TVs in the salons.
    const { error: createError } = await supabase.storage.createBucket(SIGNAGE_BUCKET, { public: true });
    if (createError && !/already exists/i.test(createError.message)) throw new Error(createError.message);
  }
  bucketEnsured = true;
}

function sanitizeFileName(name) {
  const cleaned = String(name).replace(/[^A-Za-z0-9._-]+/g, '_');
  return cleaned.slice(-120) || 'file';
}

const publicUrl = (supabase, path) => supabase.storage.from(SIGNAGE_BUCKET).getPublicUrl(path).data.publicUrl;

function dlStoreMap() {
  const out = {};
  LEADER_ROSTER_SECTIONS.forEach(sec => sec.leaders.forEach(l => { out[l.name] = l.storeCodes.map(String); }));
  return out;
}

async function publishManifest(supabase, config) {
  const manifest = buildManifest(config, dlStoreMap(), Date.now());
  const body = Buffer.from(JSON.stringify(manifest));
  // Short cache so a change reaches the TVs in about a minute.
  const { error } = await supabase.storage.from(SIGNAGE_BUCKET)
    .upload(MANIFEST_PATH, body, { upsert: true, contentType: 'application/json', cacheControl: '10' });
  if (error) throw new Error(error.message);
  return manifest.version;
}

async function handleSeen(supabase, req, res) {
  const { store, tv, version, playlistId, items, cached, screen } = req.body || {};
  const code = String(store || '').trim();
  const tvNum = Number(tv);
  if (!STORE_CODE_TO_NAME[code]) { res.status(400).json({ error: `Unknown store code "${code}".` }); return; }
  if (!Number.isInteger(tvNum) || tvNum < 1 || tvNum > MAX_TVS) { res.status(400).json({ error: 'Screen must be menu (1) or ads (2).' }); return; }
  await ensureBucket(supabase);
  const payload = {
    store: code,
    tv: tvNum,
    at: new Date().toISOString(),
    version: Number(version) || null,
    playlistId: typeof playlistId === 'string' ? playlistId.slice(0, 60) : null,
    items: Number(items) || 0,
    cached: Number(cached) || 0,
    screen: typeof screen === 'string' ? screen.slice(0, 40) : null,
  };
  const { error } = await supabase.from('weekly_report')
    .upsert({ report_id: `${SEEN_PREFIX}${code}_${tvNum}`, payload }, { onConflict: 'report_id' });
  if (error) throw new Error(error.message);
  res.status(200).json({ ok: true, manifestUrl: publicUrl(supabase, MANIFEST_PATH) });
}

export async function handleScreens(req, res) {
  const supabase = createServiceClient();
  if (!supabase) { res.status(500).json({ error: 'Login is not configured on this deployment.' }); return; }
  const { action, token } = req.body || {};

  try {
    // The Pi: no login, it only reports in and learns where the manifest is.
    if (action === 'screens-seen') { await handleSeen(supabase, req, res); return; }

    const { employee, error: sessionError } = await requireSession(supabase, token);
    if (!employee) { res.status(401).json({ error: sessionError }); return; }
    if (employee.role !== 'owner') { res.status(403).json({ error: 'Only the owner can manage TV screens.' }); return; }
    await ensureBucket(supabase);

    if (action === 'screens-load') {
      const { data: cfgRow, error: cfgErr } = await supabase.from('weekly_report').select('payload').eq('report_id', CONFIG_KEY).maybeSingle();
      if (cfgErr) throw new Error(cfgErr.message);
      const { data: seenRows, error: seenErr } = await supabase.from('weekly_report').select('payload').like('report_id', `${SEEN_PREFIX}%`);
      if (seenErr) throw new Error(seenErr.message);
      res.status(200).json({
        config: cfgRow ? cfgRow.payload : null,
        seen: (seenRows || []).map(r => r.payload).filter(Boolean),
        manifestUrl: publicUrl(supabase, MANIFEST_PATH),
      });
      return;
    }

    if (action === 'screens-save') {
      const config = cleanConfig(req.body.config);
      if (!config) { res.status(400).json({ error: 'Missing config.' }); return; }
      config.savedAt = new Date().toISOString();
      const { error } = await supabase.from('weekly_report')
        .upsert({ report_id: CONFIG_KEY, payload: config }, { onConflict: 'report_id' });
      if (error) throw new Error(error.message);
      const version = await publishManifest(supabase, config);
      res.status(200).json({ ok: true, version, savedAt: config.savedAt });
      return;
    }

    if (action === 'screens-upload-url') {
      const { fileName } = req.body;
      if (!fileName) { res.status(400).json({ error: 'Missing fileName.' }); return; }
      const rand = Math.random().toString(36).slice(2, 10);
      const path = `media/${Date.now()}-${rand}-${sanitizeFileName(fileName)}`;
      const { data, error } = await supabase.storage.from(SIGNAGE_BUCKET).createSignedUploadUrl(path);
      if (error) throw new Error(error.message);
      res.status(200).json({ ok: true, path, uploadToken: data.token, url: publicUrl(supabase, path) });
      return;
    }

    if (action === 'screens-delete-media') {
      const paths = (Array.isArray(req.body.paths) ? req.body.paths : []).map(String).filter(p => p.startsWith('media/'));
      if (!paths.length) { res.status(400).json({ error: 'Nothing to delete.' }); return; }
      const { error } = await supabase.storage.from(SIGNAGE_BUCKET).remove(paths);
      if (error) throw new Error(error.message);
      res.status(200).json({ ok: true });
      return;
    }

    res.status(400).json({ error: `Unknown action "${action}".` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
