// Comb form requests (user, 2027-01-01): a review complaining about the quality
// of the cut asks the store's DL for a Blue Comb Form. Made on the server
// (api/_comb-requests.js), one `comb_request_<id>` row each:
//   { id, code, storeName, dl, rating, text, userName, reviewDate, url,
//     createdAt, emailedAt | null, summarizedAt | null }
// A request counts as filled out once the store has a comb form saved after
// it with the review's date as the Date of Feedback (the Start button on the
// Comb Coaching tab fills that in). One form answers one request.

import { getWorksheet, isCombTemplate, worksheetList } from './worksheets.js';

export function withCombStatus(requests, worksheets) {
  const forms = worksheetList(worksheets).filter(w => isCombTemplate(getWorksheet(w.template)));
  const used = new Set();
  return [...(requests || [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(r => {
    const f = forms.find(w => !used.has(w.id) && w.code === r.code && w.values?.feedbackDate === r.reviewDate && (w.savedAt || '') >= r.createdAt);
    if (f) used.add(f.id);
    return { ...r, form: f ? { id: f.id, date: f.date, by: f.by || '', stylist: f.values?.stylist || '' } : null };
  });
}

// What a form started from a request opens with.
export const combRequestValues = r => ({
  feedbackDate: r.reviewDate, origin: 'google',
  summary: `${r.rating}-star Google review${r.userName ? ` from ${r.userName}` : ''}: "${r.text}"\n\n`,
});

export function combRequestContext(requests, worksheets) {
  const list = withCombStatus(requests, worksheets);
  if (!list.length) return '';
  const open = list.filter(r => !r.form);
  return `COMB FORM REQUESTS: a 1-3 star Google review about the quality of a haircut automatically emails that store's DL to fill out a Blue Comb Form, and leadership gets a summary every Friday evening. ${list.length} requests so far, ${open.length} not filled out yet.\n${list.slice(-40).reverse().map(r => `${r.reviewDate} ${r.storeName} (DL ${r.dl || 'none'}) ${r.rating} stars: "${r.text.slice(0, 200)}" - ${r.form ? `form filled out ${r.form.date}` : 'not filled out yet'}`).join('\n')}\n`;
}
