// Worksheets tab (2026-12-05): fillable versions of the leadership's printed
// worksheets. Shared by the tab (src/WorksheetsTab.js), the save check and the
// email (api/_worksheets.js), so the fields can't drift between them.
//
// Category "Salon Visit" holds the two sheets the user gave us:
//   - Salon_Visit_Report_Printable_Updated (1).pdf  → 'salon-visit-report'
//   - Salon_Leader_Visit_Worksheet.pdf             → 'salon-leader-worksheet' (shown as "Manager Follow Up")
//
// Saved worksheets live in the `worksheets` weekly_report row:
//   { [storeCode]: { [id]: { id, code, template, date, values, by, savedAt, emails } } }
// `values` is keyed by field id. Never reuse or rename a field id once
// worksheets are saved with it (old ones would lose that answer).
//
// Field types:
//   text / date / textarea   a string
//   checks                   array of option ids
//   daterange                { from, to } (ISO dates)
//   grid                     array of rows, each { [columnId]: string | boolean }.
//                            With `rowLabels`, row i is that label (not typed).
//   stylists                 array of { name, actual: { metric: str }, comment: str }
//                            (sheets saved before 2026-12-17 have goal: { metric: str }
//                            instead; it's kept and shown as "Old goals")
//   choice                   one option id (round buttons, like "circle one")
//   stylist                  a stylist's name (text, the store's stylists suggested)
//   note                     fixed text, nothing to fill in
// `auto` on a field says what picking a store fills in (src/WorksheetsTab.js).

export const WORKSHEET_CATEGORIES = [
  { id: 'salon-visit', title: 'Salon Visit' },
  { id: 'comb', title: 'Comb Coaching (Blue · Red)' },
];

// Metrics the number tables can fill from the dashboard. `key` is the field
// on a report-shaped store total (metrics.js historyTotalsToReportShape).
export const WS_METRICS = {
  sales: { label: 'Sales', key: 'sales', fmt: 'money' },
  cuts: { label: 'Cuts', key: 'haircuts', fmt: 'int' },
  cph: { label: 'CPH', key: 'cph', fmt: 'num' },
  tsth: { label: 'TSTH', key: 'tsth', fmt: 'rate' },
  rpc: { label: 'RPC', key: 'rpc', fmt: 'rate' },
  cpc: { label: 'CPC', key: 'cpc', fmt: 'rate' },
  retail: { label: 'Retail $', key: 'retail', fmt: 'money' },
  bottles: { label: 'Retail Bottles', key: 'bottles', fmt: 'int' },
  ss: { label: 'Signature Services', key: 'signatureSCount', fmt: 'int' },
  plusOnes: { label: '+ Ones', key: null, fmt: 'int' }, // not in the dashboard data: typed by hand
};

export function fmtWsMetric(m, v) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return '';
  const n = Number(v);
  if (m.fmt === 'money') return `$${Math.round(n).toLocaleString('en-US')}`;
  if (m.fmt === 'rate') return `$${n.toFixed(2)}`;
  if (m.fmt === 'num') return n.toFixed(2);
  return Math.round(n).toLocaleString('en-US');
}

// Saved grids are read by row position, so new metrics go at the END: adding one
// in the middle would move the comments on sheets already saved.
const VISIT_METRICS = ['cuts', 'cph', 'tsth', 'rpc', 'cpc', 'ss', 'retail', 'bottles'];
const ta = (id, label, hint, extra = {}) => ({ id, type: 'textarea', label, hint, ...extra });

// ─── Comb Coaching forms (2026-12-17) ────────────────────────────────────
// The printed BLUE COMB FORM.pdf / RED COMB FORM.pdf, from the "Comb Coaching
// System" leaders' guide (Downloads/Comb Coaching System.pdf). Same fields as
// the paper: date of feedback, salon, stylist, origin (circle one), summary of
// discussion & goals, how can I "WOW" next time, signatures, discussion date
// (= the form's own date), which occurrence (circle one). Added on the site:
// the occurrence is suggested from the stylist's earlier forms, and a "coaching
// step completed" check, so follow-through can be tracked (the guide: "the
// form means nothing if the support doesn't follow"). The Gold Comb has no
// form: it's given on the Reviews tab.
export const COMB_ORIGINS = [
  { id: 'google', label: 'Google' },
  { id: 'zenoti', label: 'Zenoti' },
  { id: 'contact', label: 'Contact Us' },
  { id: 'insalon', label: 'In Salon' },
  { id: 'redo', label: 'Redo' },
  { id: 'facebook', label: 'Facebook' },
];
// Standard support path per occurrence (guide page 4).
export const COMB_STEPS = {
  blue: [
    { id: '1', label: '1st form', step: 'Rewatch the technical video of the haircut in Education Playground' },
    { id: '2', label: '2nd form', step: 'Live Feed refresher in Education Playground (the stylist enrolls on their own account)' },
    { id: '3', label: '3rd form', step: 'Day 6 or more hands-on support (the DL enrolls the stylist in Day 6)' },
    { id: '4', label: '4th form', step: 'HSA return for retraining (the DL enrolls the stylist in an HSA class)' },
  ],
  red: [
    { id: '1', label: '1st form', step: 'Rewatch the Service Excellence videos in Education Playground' },
    { id: '2', label: '2nd form', step: 'Attend a DL-led Best in Class meeting' },
  ],
};
// Comb forms are due within 7 days of the feedback date (guide page 4).
export const COMB_DAYS_TO_COMPLETE = 7;
export const isCombTemplate = t => !!(t && t.comb);
function combForm({ id, comb, title, kind, sub, steps }) {
  return {
    id, comb, category: 'comb', title, kind, sub,
    tagline: '“This form exists because we believe in you — and we want to help you win.”',
    dateLabel: 'Discussion Date',
    sections: [
      {
        id: 'info', title: 'Form Info', fields: [
          { id: 'stylist', type: 'stylist', label: 'Stylist Name' },
          { id: 'feedbackDate', type: 'date', label: 'Date of Feedback' },
          { id: 'origin', type: 'choice', label: 'Origin of Feedback (circle one)', options: COMB_ORIGINS },
        ],
      },
      { id: 'discussion', title: 'Summary of Discussion & Goals', fields: [ta('summary', '', 'What happened, what the stylist shared about the service, and the clear goals you set together. Facts, not emotion.', { rows: 6 })] },
      { id: 'wow', title: 'How Can I “WOW” Next Time', fields: [ta('wow', '', 'What the stylist will do differently next time.', { rows: 5 })] },
      {
        id: 'occurrence', title: 'Which Form Is This? · Coaching Step', fields: [
          { id: 'occurrence', type: 'choice', label: 'Circle one', options: steps.map(s => ({ id: s.id, label: s.label })), auto: 'occurrence' },
          { id: 'stepNote', type: 'note', text: `Coaching steps: ${steps.map(s => `${s.label}: ${s.step}`).join(' · ')}` },
          { id: 'stepDone', type: 'checks', label: 'Follow-up', options: [{ id: 'done', label: 'Coaching step completed' }] },
          { id: 'stepDoneDate', type: 'date', label: 'Date the coaching step was completed' },
        ],
      },
      {
        id: 'sign', title: 'Signatures', fields: [
          { id: 'stylistSignature', type: 'text', label: 'Stylist Signature', placeholder: 'Stylist types their name' },
          { id: 'managerSignature', type: 'text', label: 'Manager Signature', placeholder: 'Manager types their name' },
          { id: 'dlSignature', type: 'text', label: 'DL Signature', placeholder: 'DL types their name', auto: 'dl' },
        ],
      },
    ],
  };
}
// The support step for an occurrence id on a comb template, or null.
export const combStepFor = (template, occurrence) => (COMB_STEPS[template?.comb] || []).find(s => s.id === String(occurrence)) || null;

export const WORKSHEETS = [
  {
    id: 'salon-visit-report',
    category: 'salon-visit',
    title: 'Salon Visit Report',
    sub: 'District Leader tool · Brilliant at the Basics',
    tagline: 'Leave the salon better than you found it.',
    sections: [
      {
        id: 'info', title: 'Visit Info', fields: [
          { id: 'dl', type: 'text', label: 'District Leader', auto: 'dl' },
          { id: 'salonLeader', type: 'text', label: 'Salon Leader', auto: 'manager' },
          { id: 'team', type: 'text', label: 'Team Members on Shift', wide: true, placeholder: 'Names, comma separated' },
        ],
      },
      {
        id: 'walk', title: 'Brilliant at the Basics',
        intro: 'See the salon through the eyes of the guest. Begin every salon visit with a complete walk-through from the front door to the back door. Evaluate cleanliness, organization, maintenance, professional appearance and overall guest readiness.',
        fields: [
          {
            id: 'walkAreas', type: 'checks', label: 'Pay particular attention to:', options: [
              { id: 'exterior', label: 'Exterior appearance, entrance, windows and signage' },
              { id: 'reception', label: 'Reception, waiting area and retail displays' },
              { id: 'stations', label: 'Stylist stations, mirrors, chairs and floors' },
              { id: 'shampoo', label: 'Shampoo area and restrooms' },
              { id: 'backroom', label: 'Backroom cleanliness and organization' },
              { id: 'atmosphere', label: 'Overall salon atmosphere and team professionalism' },
            ],
          },
          ta('walkNotes', 'Observations', 'Document positive observations, opportunities identified, immediate corrections made and outstanding items requiring follow-up.', { rows: 5 }),
          { id: 'nonNeg', type: 'note', text: 'Every salon visit, three non-negotiables: RECOGNIZE at least one positive behavior · COACH at least one behavior · ESTABLISH one clear, measurable commitment.' },
        ],
      },
      {
        id: 's1', title: '1. Follow-Up from Previous Visit', fields: [
          ta('followUp', '', 'Summary of the follow-up from the previous salon visit: progress on action plans, completed commitments, and outstanding issues. For unresolved items, identify next steps, person responsible and expected completion date.', { rows: 6, auto: 'previous' }),
        ],
      },
      {
        id: 's2', title: '2. Daily Operations & Accountability', fields: [
          ta('cutGoal', 'Daily Cut Goal', 'Set a daily salon cut goal of 3–5 additional cuts above the salon’s current daily average. Review the cut sheet and provide feedback and recommendations to achieve the established goal.', { auto: 'cutGoalHint' }),
          ta('closeout', 'Closeout & Deposits', 'Verify daily closeout sheets are completed, deposit receipts and deposit bag tags are attached, and review the deposit report to ensure all deposits are accounted for.'),
          ta('ordering', 'Product Ordering & Inventory', 'Verify the product order has been placed, is within the established budget, and physical inventory accurately reflects inventory in Zenoti.'),
          ta('retailPresentation', 'Retail Presentation', 'Ensure retail shelves and products are clean, organized, fully stocked and professionally presented.'),
        ],
      },
      {
        id: 's3', title: '3. Guest Experience', fields: [
          ta('guestFeedback', 'Guest Feedback & Follow-Up', 'Review guest feedback received since the last visit. Verify appropriate follow-up with guests has been completed and outstanding concerns addressed. Document unresolved guest concerns and next steps.', { rows: 4, auto: 'reviewsHint' }),
          ta('stylistRecognition', 'Stylist Recognition & Coaching', 'Review guest feedback with individual stylists. Recognize stylists for positive guest reviews and provide coaching on identified opportunities. Document recognition given, coaching provided and commitments made.', { rows: 4 }),
        ],
      },
      {
        id: 's4', title: '4. Scheduling, Staffing & Recruitment', fields: [
          ta('schedGrowth', 'Scheduling for Growth', 'Review stylist schedules to ensure they support business needs. Identify scheduling and coverage opportunities and provide recommendations to support salon growth of 3–5 additional cuts per day.'),
          ta('schedAccountability', 'Scheduling Accountability', 'Verify two weeks of schedules are approved and entered into Zenoti.'),
          ta('staffing', 'Staffing & Proactive Recruitment', 'Review current and future staffing needs. Review the recruitment website and verify upcoming beauty school graduates are being contacted and touchpoints documented at 90, 60 and 30 days prior to graduation. Identify recruitment opportunities and establish next steps.', { rows: 4 }),
        ],
      },
      {
        id: 's5', title: '5. Business Performance & Goal Setting', fields: [
          ta('goalBoard', 'Goal Board', 'Verify weekly numbers are accurately posted and updated on the Goal Board and communicated to the team.'),
          ta('salonPerformance', 'Salon Performance', 'Review salon performance against established goals. Identify successes and opportunities and develop strategies to improve business results.'),
          ta('individualPerformance', 'Individual Performance & Goal Setting', 'Review Salon Manager and individual stylist performance. Verify measurable goals are established, progress is monitored and appropriate coaching is taking place.'),
          { id: 'perfRange', type: 'daterange', label: 'Date Range (from / to)', auto: 'range' },
          // "Goal" columns became open "Comments" (user, 2026-12-17). The column
          // id stays 'goal' so sheets saved before then keep what was typed.
          { id: 'salonMetrics', type: 'grid', label: 'Salon Performance & Comments', auto: 'salonMetrics', rowLabels: VISIT_METRICS, columns: [{ id: 'actual', label: 'Current' }, { id: 'goal', label: 'Comments', wide: true }] },
          { id: 'managerName', type: 'text', label: 'Salon Manager Performance & Comments: Manager Name', auto: 'manager' },
          { id: 'managerMetrics', type: 'grid', label: 'Manager metrics', auto: 'managerMetrics', rowLabels: VISIT_METRICS, columns: [{ id: 'actual', label: 'Current' }, { id: 'goal', label: 'Comments', wide: true }] },
          { id: 'stylists', type: 'stylists', label: 'Individual Stylist Performance & Comments', hint: 'Current numbers are filled in from the dashboard. Type comments for each stylist.', metrics: VISIT_METRICS, rows: 5, maxRows: 25, auto: 'stylists' },
          { id: 'targetDate', type: 'date', label: 'Target date for achieving goals' },
          ta('growthSteps', 'Business Growth & Action Steps', 'Identify the salon’s greatest business opportunity. Establish specific behaviors, coaching opportunities and action steps necessary to achieve the established goals.', { rows: 5 }),
        ],
      },
      {
        id: 's6', title: '6. Local Salon Marketing & Community Engagement', fields: [
          ta('parketing', 'Parketing & Salon Visibility', 'Review current Parketing efforts. Ensure signage is clean, professional, current and strategically placed in approved locations to maximize salon visibility and attract new guests. Identify additional opportunities to increase awareness.', { rows: 4 }),
          ta('community', 'Community Engagement & Local Marketing', 'Discuss opportunities to grow the business within the community the salon serves. Identify potential partnerships with neighboring businesses, schools, community organizations, local employers and upcoming community events.', { rows: 4 }),
          { id: 'marketingPlan', type: 'grid', label: 'Marketing Action Plan & Commitment', hint: 'Establish at least one actionable local marketing initiative. Identify who will be responsible, the expected completion date and how success will be measured.', rows: 2, maxRows: 6, columns: [{ id: 'initiative', label: 'Marketing Initiative', wide: true }, { id: 'person', label: 'Person Responsible' }, { id: 'due', label: 'Due Date', type: 'date' }, { id: 'result', label: 'Expected Result', wide: true }] },
          ta('prevMarketing', 'Results of previous marketing efforts', ''),
          { id: 'mktNote', type: 'note', text: 'Attract the guest through marketing. Earn their return through an exceptional guest experience.' },
        ],
      },
      {
        id: 's7', title: '7. Salon Leader Development', fields: [
          ta('leadership', 'Leadership & Accountability', 'Meet individually with the Salon Leader to discuss successes, challenges and leadership opportunities. Review the actions the Salon Leader is taking to drive business results and hold their team accountable.'),
          ta('coachingTeam', 'Coaching & Team Development', 'Review coaching conversations conducted by the Salon Leader since the previous visit. Discuss effectiveness, stylist progress and opportunities to strengthen coaching skills.'),
          ta('leadershipCommitment', 'Leadership Development & Commitment', 'Identify a specific leadership skill or behavior that needs development. Document coaching provided by the District Leader and establish a measurable leadership commitment to be followed up on during the next visit.', { rows: 4 }),
        ],
      },
      {
        id: 's8', title: '8. In-Salon Observation & Coaching', fields: [
          ta('guestExperience', 'Guest Experience – Earn the Return', 'Observe stylist interactions from greeting and consultation through service completion and checkout. Evaluate SUPER behaviors. Review participation and progress in Earn the Return and identify opportunities to reinforce guest loyalty and retention.'),
          ta('inSalonCoaching', 'In-Salon Coaching & Development', 'Identify opportunities to improve service recommendations, Signature Services, color services, product usage and retail recommendations. Provide real-time coaching, demonstrations or role-playing to develop stylist confidence and skills.'),
          { id: 'stylistCoaching', type: 'grid', label: 'Individual Stylist Coaching & Recognition', hint: 'Document specific coaching conversations, positive behaviors recognized and commitments made by individual stylists.', rows: 4, maxRows: 15, columns: [{ id: 'name', label: 'Stylist Name' }, { id: 'behavior', label: 'Behavior Recognized or Coached', wide: true }, { id: 'commitment', label: 'Stylist Commitment', wide: true }] },
        ],
      },
      {
        id: 's9', title: '9. Team Engagement, Recognition & Motivation', fields: [
          ta('teamComm', 'Team Engagement & Communication', 'Connect with team members on shift. Discuss current company initiatives, communicate expectations and identify concerns, obstacles or additional support needed to help the team succeed.'),
          ta('recognition', 'Recognition & Celebrating Success', 'Recognize individual and salon accomplishments. Celebrate progress toward goals and reinforce positive behaviors that contribute to salon growth, team culture and guest retention.'),
          ta('contests', 'Salon Contests & Team Motivation', 'Review company and salon contests, participation and progress. Establish a contest or challenge, when appropriate, with measurable goals and a plan to celebrate success.'),
          { id: 'contest', type: 'text', label: 'Contest / Challenge' },
          { id: 'contestFocus', type: 'text', label: 'Business Metric or Behavior of Focus' },
          { id: 'contestDates', type: 'daterange', label: 'Start Date / End Date' },
          { id: 'contestReward', type: 'text', label: 'Recognition / Reward' },
          ta('contestProgress', 'Progress & Follow-Up', ''),
        ],
      },
      {
        id: 's10', title: '10. Action Plan & Accountability', fields: [
          { id: 'actionPlan', type: 'grid', label: 'Top three priorities', hint: 'Summarize the visit by identifying the top three priorities that will have the greatest impact on salon growth, team development and the guest experience.', rows: 3, maxRows: 3, columns: [{ id: 'priority', label: 'Priority / Opportunity', wide: true }, { id: 'action', label: 'Action Required', wide: true }, { id: 'person', label: 'Person Responsible' }, { id: 'result', label: 'Expected Result' }, { id: 'due', label: 'Due Date', type: 'date' }] },
          ta('slCommitment', 'Salon Leader’s Commitment', 'What specific actions will the Salon Leader commit to completing before the next visit?'),
          ta('dlCommitment', 'District Leader’s Commitment', 'What support, resources, coaching or follow-up will the District Leader provide to ensure the Salon Leader’s success?'),
          ta('summary', 'Overall Salon Visit Summary', 'Summarize the salon’s progress, recognize accomplishments and identify the primary focus moving forward.', { rows: 4 }),
          { id: 'reviewNote', type: 'note', text: 'Review the action plan with the Salon Leader before leaving the salon to ensure both leaders understand and agree on expectations and next steps.' },
          { id: 'nextVisit', type: 'date', label: 'Anticipated Date of Next Salon Visit' },
          { id: 'dlSignature', type: 'text', label: 'District Leader Signature', placeholder: 'Type your name', auto: 'dl' },
          { id: 'slSignature', type: 'text', label: 'Salon Leader Signature', placeholder: 'Salon Leader types their name' },
        ],
      },
    ],
  },
  {
    id: 'salon-leader-worksheet',
    category: 'salon-visit',
    // Renamed from "Salon Leader Visit Worksheet" (user, 2026-12-05); the id stays.
    title: 'Manager Follow Up',
    sub: 'Salon Leader Visit Worksheet · Every Detail Matters... Earn the Return',
    tagline: 'Recognize / Coach / Commit. Leave the salon better than you found it.',
    sections: [
      {
        id: 'info', title: 'Visit Info', fields: [
          { id: 'salonLeader', type: 'text', label: 'Salon Leader', auto: 'manager' },
          { id: 'dl', type: 'text', label: 'District Leader', auto: 'dl' },
        ],
      },
      { id: 'w1', title: '1. Follow-Up from Previous Visit', fields: [ta('followUp', '', 'What have I accomplished? What still needs attention?', { rows: 4, auto: 'previous' })] },
      { id: 'w2', title: '2. Brilliant at the Basics & Daily Operations', fields: [ta('basics', '', 'What opportunities were identified? What am I responsible for correcting?')] },
      { id: 'w3', title: '3. Guest Experience – Earn the Return', fields: [ta('guest', '', 'What behaviors do I need to reinforce with my team?', { auto: 'reviewsHint' })] },
      { id: 'w4', title: '4. Scheduling, Staffing & Recruitment', fields: [ta('scheduling', '', 'What actions do I need to take?')] },
      {
        id: 'w5', title: '5. Business Performance & Comments', fields: [
          { id: 'perfRange', type: 'daterange', label: 'Numbers for (from / to)', auto: 'range' },
          { id: 'metrics', type: 'grid', label: '', auto: 'salonMetrics', rowLabels: ['sales', 'cuts', 'bottles', 'rpc', 'cpc', 'plusOnes', 'ss'], columns: [{ id: 'actual', label: 'Current' }, { id: 'goal', label: 'Comments', wide: true }] },
          ta('plan', 'What is my plan to improve performance?', ''),
        ],
      },
      { id: 'w6', title: '6. Local Marketing & Community', fields: [ta('marketing', '', 'What actions will I take to grow our business?')] },
      { id: 'w7', title: 'Leadership & Accountability · 7. My Development as a Salon Leader', intro: 'My responsibilities until the next District Leader visit.', fields: [ta('development', '', 'What feedback did I receive? What will I do differently as a leader?')] },
      {
        id: 'w8', title: '8. Stylist Coaching & Development', fields: [
          { id: 'stylistCoaching', type: 'grid', label: '', hint: 'Who needs my focus, and what behaviors will I coach?', rows: 4, maxRows: 15, columns: [{ id: 'name', label: 'Stylist' }, { id: 'focus', label: 'Coaching Focus', wide: true }, { id: 'followUp', label: 'Follow-Up Date', type: 'date' }] },
        ],
      },
      { id: 'w9', title: '9. Team Engagement, Recognition & Motivation', fields: [ta('engagement', '', 'Who deserves recognition? How will I keep my team engaged?')] },
      {
        id: 'w10', title: 'My Top 3 Commitments', intro: 'To be accomplished before my District Leader returns.', fields: [
          { id: 'commitments', type: 'grid', label: '', rows: 3, maxRows: 3, columns: [{ id: 'action', label: 'Action I Will Take', wide: true }, { id: 'due', label: 'Due Date', type: 'date' }, { id: 'done', label: 'Complete', type: 'check' }] },
          ta('support', 'What support do I need from my District Leader?', ''),
          ta('progress', 'How will I demonstrate progress at my next visit?', ''),
          { id: 'slSignature', type: 'text', label: 'Salon Leader Signature', placeholder: 'Salon Leader types their name' },
          { id: 'nextVisit', type: 'date', label: 'Next Visit' },
          { id: 'closing', type: 'note', text: 'The District Leader’s visit may end, but the Salon Leader’s work continues.' },
        ],
      },
    ],
  },
  combForm({
    id: 'blue-comb', comb: 'blue', title: 'Blue Comb Form', kind: 'Technical Support',
    sub: 'Technical Support · a service needed adjustment or refinement (any technical redo, adjustment or technical guest feedback)',
    steps: COMB_STEPS.blue,
  }),
  combForm({
    id: 'red-comb', comb: 'red', title: 'Red Comb Form', kind: 'Guest Experience Support',
    sub: 'Guest Experience Support · a guest interaction or customer service moment didn’t meet expectations',
    steps: COMB_STEPS.red,
  }),
];

export const getWorksheet = id => WORKSHEETS.find(w => w.id === id) || null;
export const worksheetFields = t => t.sections.flatMap(s => s.fields);

// What "Follow-Up from Previous Visit" starts with: the commitments made at
// this store's last worksheet of the same kind.
export function previousFollowUpText(template, prev) {
  if (!prev?.values) return '';
  const v = prev.values;
  const lines = [];
  const rowText = (row, cols) => cols.map(c => (row?.[c] || '').trim()).filter(Boolean).join(' · ');
  if (template.id === 'salon-visit-report') {
    (v.actionPlan || []).forEach((r, i) => { const t = rowText(r, ['priority', 'action', 'person', 'due']); if (t) lines.push(`${i + 1}. ${t}`); });
    if (v.slCommitment) lines.push(`Salon Leader committed to: ${v.slCommitment}`);
    if (v.dlCommitment) lines.push(`DL committed to: ${v.dlCommitment}`);
  } else {
    (v.commitments || []).forEach((r, i) => { const t = rowText(r, ['action', 'due']); if (t) lines.push(`${i + 1}. ${t}${r.done ? ' (done)' : ''}`); });
    if (v.support) lines.push(`Support asked for: ${v.support}`);
  }
  return lines.length ? `From the ${prev.date} visit:\n${lines.join('\n')}` : '';
}

// One-line summary of a saved worksheet, for lists and Tilly.
export function worksheetHeadline(t, ws) {
  const v = ws.values || {};
  if (isCombTemplate(t)) {
    const occ = combStepFor(t, v.occurrence);
    return [v.stylist || 'No stylist named', occ?.label, (v.summary || '').slice(0, 140)].filter(Boolean).join(' · ');
  }
  const pri = (v.actionPlan || v.commitments || []).map(r => (r.priority || r.action || '').trim()).filter(Boolean);
  return pri.length ? pri.join('; ') : (v.summary || v.plan || '').slice(0, 160);
}

// Server-side cleanup of one saved worksheet's values: only known fields, only
// the right shapes, lengths capped.
const s = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isoOr = v => (typeof v === 'string' && ISO.test(v) ? v : '');
export function cleanWorksheetValues(template, values) {
  const out = {};
  const src = values && typeof values === 'object' ? values : {};
  worksheetFields(template).forEach(f => {
    const v = src[f.id];
    if (f.type === 'note' || v == null) return;
    if (f.type === 'text' || f.type === 'stylist') { const t = s(v, 300).trim(); if (t) out[f.id] = t; }
    else if (f.type === 'choice') { if (typeof v === 'string' && f.options.some(o => o.id === v)) out[f.id] = v; }
    else if (f.type === 'textarea') { const t = s(v, 5000).trim(); if (t) out[f.id] = t; }
    else if (f.type === 'date') { const t = isoOr(v); if (t) out[f.id] = t; }
    else if (f.type === 'checks') { if (Array.isArray(v)) { const ok = new Set(f.options.map(o => o.id)); const list = [...new Set(v)].filter(x => ok.has(x)); if (list.length) out[f.id] = list; } }
    else if (f.type === 'daterange') { const from = isoOr(v.from); const to = isoOr(v.to); if (from || to) out[f.id] = { from, to }; }
    else if (f.type === 'grid') {
      if (!Array.isArray(v)) return;
      const max = f.rowLabels ? f.rowLabels.length : (f.maxRows || f.rows || 10);
      const rows = v.slice(0, max).map(r => {
        const row = {};
        f.columns.forEach(c => {
          const x = r?.[c.id];
          if (c.type === 'check') { if (x === true) row[c.id] = true; }
          else if (c.type === 'date') { const t = isoOr(x); if (t) row[c.id] = t; }
          else { const t = s(x, 500).trim(); if (t) row[c.id] = t; }
        });
        return row;
      });
      if (rows.some(r => Object.keys(r).length)) out[f.id] = rows;
    } else if (f.type === 'stylists') {
      if (!Array.isArray(v)) return;
      const rows = v.slice(0, f.maxRows || 25).map(r => {
        const row = { name: s(r?.name, 120).trim(), actual: {}, goal: {} };
        f.metrics.forEach(m => {
          const a = s(r?.actual?.[m], 40).trim(); if (a) row.actual[m] = a;
          const g = s(r?.goal?.[m], 40).trim(); if (g) row.goal[m] = g;
        });
        const c = s(r?.comment, 1000).trim();
        if (c) row.comment = c;
        if (!Object.keys(row.goal).length) delete row.goal;
        return row;
      }).filter(r => r.name || Object.keys(r.actual).length || (r.goal && Object.keys(r.goal).length) || r.comment);
      if (rows.length) out[f.id] = rows;
    }
  });
  return out;
}

// Flattens { [code]: { [id]: ws } } into a list, newest first.
export function worksheetList(worksheets) {
  return Object.entries(worksheets || {})
    .flatMap(([code, list]) => Object.values(list || {}).filter(Boolean).map(w => ({ ...w, code })))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.savedAt || '').localeCompare(a.savedAt || ''));
}

// Tilly's view of saved worksheets (buildAIContext in App.js): per store, the
// latest of each kind with its commitments and the key notes. `storeName`
// and `dlFor` come from the caller.
export function worksheetsContext(worksheets, storeName, dlFor) {
  // Comb forms have their own block (combContext in src/combForms.js).
  const list = worksheetList(worksheets).filter(w => !isCombTemplate(getWorksheet(w.template)));
  if (!list.length) return '';
  const cut = (x, n = 300) => (x && x.length > n ? `${x.slice(0, n)}…` : x || '');
  const lines = [`WORKSHEETS (the Worksheets tab, category "Salon Visit": the "Salon Visit Report" a DL fills out at a salon visit, and "Manager Follow Up" (the Salon Leader Visit Worksheet) with the salon manager's own commitments until the next visit. The Shear Check checklist is also reachable from this tab, but its visits are listed under SHEAR CHECK SALON VISITS. Filled out on the site; picking a store fills in salon/DL/manager, the performance numbers and the goals on file. Each can be emailed to Leadership, the store's DL, and/or the store's manager). ${list.length} saved.`];
  const seen = new Set();
  list.forEach(w => {
    const t = getWorksheet(w.template);
    const k = `${w.code}|${w.template}`;
    if (!t || seen.has(k)) return;
    seen.add(k);
    const v = w.values || {};
    const count = list.filter(x => x.code === w.code && x.template === w.template).length;
    const parts = [`${storeName(w.code)} (DL ${dlFor(w.code) || 'none'}), latest ${t.title} ${w.date} by ${w.by || '?'} (${count} on file)`];
    const plan = (v.actionPlan || v.commitments || []).map(r => [r.priority, r.action, r.person, r.due && `due ${r.due}`, r.done && 'done'].filter(Boolean).join(' / ')).filter(Boolean);
    if (plan.length) parts.push(`${v.actionPlan ? 'top priorities' : 'top 3 commitments'}: ${plan.join('; ')}`);
    [['slCommitment', 'salon leader commitment'], ['dlCommitment', 'DL commitment'], ['summary', 'summary'], ['growthSteps', 'business growth steps'], ['plan', 'plan to improve'], ['support', 'support needed from DL'], ['followUp', 'follow-up from previous visit']]
      .forEach(([id, label]) => { if (v[id]) parts.push(`${label}: ${cut(v[id])}`); });
    if (v.nextVisit) parts.push(`next visit ${v.nextVisit}`);
    const sent = Object.entries(w.emails || {}).map(([to, e]) => (to === 'exec' ? 'Leadership' : e.to)).filter(Boolean);
    parts.push(sent.length ? `emailed to ${sent.join(', ')}` : 'not emailed yet');
    lines.push(parts.join('; '));
  });
  return `${lines.join('\n')}\n`;
}
