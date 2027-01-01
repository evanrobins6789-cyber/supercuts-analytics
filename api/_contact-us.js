// Contact Us forms from supercuts.com (src/contactUs.js). Not its own Vercel
// function (Hobby cap of 12): saving is api/email-report.js type `contact_us`,
// reading is api/scoped-data.js { action: 'contact-us' }.
// Each form is its own `contact_us_<store>_<date>_<hash>` row in weekly_report,
// which the generic loads only give to the owner (api/_kv.js) because it holds
// the customer's email and phone.
import crypto from 'crypto';
import { createServiceClient, requireSession } from '../src/serverAuth.js';
import { parseContactUs, sameContact, contactUsFor } from '../src/contactUs.js';
import { STORE_CODE_TO_NAME } from '../src/storeDirectory.js';

const PREFIX = 'contact_us_';

export async function saveContactUs(supabase, body) {
  const { rec, error } = parseContactUs(body);
  if (error) throw new Error(error);
  const group = `${PREFIX}${rec.code}_${rec.formDate || 'nodate'}_`;
  // Errors below are emailed and logged by the script: no database text in them.
  const { data, error: loadError } = await supabase.from('weekly_report').select('payload').like('report_id', `${group}%`);
  if (loadError) throw new Error('Could not check for duplicates. It will try again.');
  if ((data || []).some(r => sameContact(r.payload, rec))) return `Already on file: Contact Us form for ${STORE_CODE_TO_NAME[rec.code]}.`;
  const who = `${rec.email.toLowerCase()}|${rec.phone.replace(/\D/g, '')}|${rec.comments.toLowerCase().replace(/\s+/g, ' ')}`;
  const id = group + crypto.createHash('sha256').update(who).digest('hex').slice(0, 16);
  const { error: saveError } = await supabase.from('weekly_report').upsert({ report_id: id, payload: { id, ...rec } }, { onConflict: 'report_id' });
  if (saveError) throw new Error('Could not save the form. It will try again.');
  return `Contact Us form saved for ${STORE_CODE_TO_NAME[rec.code]}.`;
}

export async function handleContactUs(req, res) {
  const supabase = createServiceClient();
  if (!supabase) { res.status(500).json({ error: 'Login is not configured on this deployment.' }); return; }
  const { employee, error: sessionError } = await requireSession(supabase, req.body?.token);
  if (!employee) { res.status(401).json({ error: sessionError }); return; }
  const rows = [];
  for (let after = PREFIX; ;) {
    const { data, error } = await supabase.from('weekly_report').select('report_id, payload')
      .like('report_id', `${PREFIX}%`).gt('report_id', after).order('report_id').limit(1000);
    if (error) { res.status(500).json({ error: error.message }); return; }
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
    after = data[data.length - 1].report_id;
  }
  const list = contactUsFor(rows.map(r => r.payload), employee)
    .sort((a, b) => String(b.receivedAt || b.formDate || '').localeCompare(String(a.receivedAt || a.formDate || '')));
  res.status(200).json({ ok: true, forms: list });
}
