// Server-side handler (not its own Vercel function: the Hobby plan caps a
// deployment at 12; reached as POST /api/scoped-data { action: 'popups-load' | 'popups-seen' }).
//
// Which pop-ups a person has already seen: page tutorials (tab names) and
// review shout-outs (review keys). Any logged-in role. One
// `popups_seen_<employee id>` row per person; the id always comes from the
// session, never the request. 'popups-seen' only ever adds to the lists, so
// two devices can't undo each other.

import { createServiceClient, requireSession } from '../src/serverAuth.js';

const MAX = { tutorials: 60, shoutouts: 300 };
const clean = (list, max) => [...new Set((Array.isArray(list) ? list : []).filter(s => typeof s === 'string' && s.length > 0 && s.length <= 300))].slice(-max);

export async function handlePopups(req, res) {
  const supabase = createServiceClient();
  if (!supabase) { res.status(500).json({ error: 'Login is not configured on this deployment.' }); return; }
  const { action, token, tutorials, shoutouts } = req.body || {};
  const { employee, error: sessionError } = await requireSession(supabase, token);
  if (!employee) { res.status(401).json({ error: sessionError }); return; }
  const rowId = `popups_seen_${employee.id}`;
  try {
    const { data, error } = await supabase.from('weekly_report').select('payload').eq('report_id', rowId).maybeSingle();
    if (error) throw new Error(error.message);
    const had = data?.payload || {};
    const adding = action === 'popups-seen';
    const seen = {
      tutorials: clean([...(had.tutorials || []), ...(adding ? clean(tutorials, MAX.tutorials) : [])], MAX.tutorials),
      shoutouts: clean([...(had.shoutouts || []), ...(adding ? clean(shoutouts, MAX.shoutouts) : [])], MAX.shoutouts),
    };
    if (adding) {
      const { error: saveError } = await supabase.from('weekly_report').upsert({ report_id: rowId, payload: seen }, { onConflict: 'report_id' });
      if (saveError) throw new Error(saveError.message);
    }
    res.status(200).json({ ok: true, ...seen });
  } catch (err) {
    console.error('popups failed:', err);
    res.status(500).json({ error: err.message || 'Could not reach saved pop-ups.' });
  }
}
