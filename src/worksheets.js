// Worksheets tab (2026-12-05): fillable versions of the leadership's printed
// worksheets. Shared by the tab (src/WorksheetsTab.js), the save check and the
// email (api/_worksheets.js), so the fields can't drift between them.
//
// Category "Salon Visit" holds the two sheets the user gave us:
//   - Salon_Visit_Report_Condensed (1).pdf          → 'salon-visit-report-v2'
//   - Salon_Leader_Visit_Worksheet_Updated (1).pdf  → 'salon-leader-worksheet-v2' (shown as "Manager Follow Up")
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
//   checknotes               { [optionId]: { on: true, note } }: a checkbox + a comment each
//   super                    the printed SUPER behaviors chart, nothing to fill in
// A `checks` option can have `bullets` (shown under it, not ticked one by one).
//
// Versions (2026-12-31): leadership replaced both Salon Visit sheets. The old
// ones stay here as `retired` so saved ones still open, edit and email exactly
// as filled out; they're not offered for new visits. `family` ties the
// versions together (last visit's commitments, the Saved filter, Tilly).
//
// Photos (2026-12-31): a saved worksheet can have photos: { [sectionId]:
// [paths] }, same private bucket as Shear Check. Every section takes them
// except the first (info) and ones marked `noPhotos`.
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
  at: { label: 'AT', key: 'avgTicket', fmt: 'rate' },
  color: { label: 'Color $', key: 'colorSales', fmt: 'money' },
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
// The Dec 2026 sheets' own columns, in the paper's order (new template ids, so
// no saved sheet depends on the older order above).
const STYLIST_METRICS_V2 = ['cuts', 'cph', 'tsth', 'at', 'retail', 'bottles', 'color', 'ss'];
const LEADER_METRICS_V2 = ['sales', 'cuts', 'cph', 'tsth', 'at', 'retail', 'bottles', 'rpc', 'color', 'cpc', 'plusOnes', 'ss'];
const ta = (id, label, hint, extra = {}) => ({ id, type: 'textarea', label, hint, ...extra });

// One checkbox with its bullet points, as printed.
const check = (id, label, bullets) => ({ id, type: 'checks', options: [{ id: 'done', label, bullets }] });

// "Earn the Return" chart (Salon Visit Report page 5): S-U-P-E-R, 5 each.
export const SUPER_BEHAVIORS = [
  { letter: 'S', title: 'Start with the Guest', items: [['Greet', 'the guest using the word “Welcome.”'], ['Show', 'the guest the product you are using during the service.'], ['Use', 'product in the hair prior to cutting.'], ['Start', 'your shift by taking 3 products off the retail shelf.'], ['Use', 'the guest’s name throughout the service.']] },
  { letter: 'U', title: 'Understand the Need', items: [['Ask', 'open-ended questions during the consultation.'], ['Ask', 'the guest what they like and don’t like about their hair.'], ['Offer', 'a Signature Service to guests who are getting a shampoo.'], ['Offer', 'an additional service during the consultation.'], ['Share', 'one product recommendation with every guest.']] },
  { letter: 'P', title: 'Personalize the Recommendation', items: [['Connect', 'a recommendation to the guest’s needs.'], ['Offer', 'one simple at-home styling tip.'], ['Offer', 'the products used at the retail shelf before closing the ticket.'], ['Recommend', 'a product based on something the guest told you.'], ['Use', '“Because your hair is…” when you make a recommendation.']] },
  { letter: 'E', title: 'Educate with Expertise', items: [['Demonstrate', 'how to use a product.'], ['Introduce', 'a product during the service.'], ['During', 'the service, take the products you are using off the retail shelf.'], ['Offer', 'every guest a shampoo recommendation.'], ['Learn', 'the benefits of 3 of your favorite products on the shelf.']] },
  { letter: 'R', title: 'Recommend with Confidence', items: [['Explain', 'why you selected a product during the service.'], ['Confirm', 'the guest feels good about their service.'], ['Offer', 'the products used by saying, “What products would you like to start with?”'], ['Ask', 'the guest to refer you to a friend.'], ['Thank', 'the guest for coming in and invite them back.']] },
];
const superFields = () => SUPER_BEHAVIORS.map(b => ({ id: `super${b.letter}`, type: 'text', wide: true, label: `${b.letter} · ${b.title}` }));
const shearDate = () => ({ id: 'shearDate', type: 'date', label: 'SHEAR CHECK completed on', hint: '1 SHEAR CHECK report per month.', auto: 'shearCheck' });
const STAGES_NOTE = 'The 3 Stages of Coaching (This is how we do it): Coaching in the Moment · Coaching for Awareness · Coaching for Performance';

// Photos per section: 6 like Shear Check, more on the walk-through.
export const sectionTakesPhotos = (t, sec) => t.sections[0] !== sec && !sec.noPhotos;
export const sectionMaxPhotos = sec => sec.maxPhotos || 6;
export const worksheetPhotoPaths = ws => Object.values(ws?.photos || {}).flat();
export const worksheetFamily = t => t?.family || t?.id || null;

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
      { id: 'wow', noPhotos: true, title: 'How Can I “WOW” Next Time', fields: [ta('wow', '', 'What the stylist will do differently next time.', { rows: 5 })] },
      {
        id: 'occurrence', noPhotos: true, title: 'Which Form Is This? · Coaching Step', fields: [
          { id: 'occurrence', type: 'choice', label: 'Circle one', options: steps.map(s => ({ id: s.id, label: s.label })), auto: 'occurrence' },
          { id: 'stepNote', type: 'note', text: `Coaching steps: ${steps.map(s => `${s.label}: ${s.step}`).join(' · ')}` },
          { id: 'stepDone', type: 'checks', label: 'Follow-up', options: [{ id: 'done', label: 'Coaching step completed' }] },
          { id: 'stepDoneDate', type: 'date', label: 'Date the coaching step was completed' },
        ],
      },
      {
        id: 'sign', noPhotos: true, title: 'Signatures', fields: [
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
  // Salon_Visit_Report_Condensed (1).pdf (user, 2026-12-31)
  {
    id: 'salon-visit-report-v2',
    family: 'salon-visit-report',
    category: 'salon-visit',
    title: 'Salon Visit Report',
    sub: 'Brilliant at the Basics · Every Detail Matters… Earn the Return',
    tagline: 'Every Detail Matters… EARN THE RETURN. Leave the salon better than you found it.',
    sections: [
      {
        id: 'info', title: 'Visit Info', fields: [
          { id: 'dl', type: 'text', label: 'District Leader', auto: 'dl' },
          { id: 'salonLeader', type: 'text', label: 'Salon Leader', auto: 'manager' },
          { id: 'team', type: 'text', label: 'Team Members on Shift', wide: true, placeholder: 'Names, comma separated' },
        ],
      },
      {
        id: 'walk', title: 'Brilliant at the Basics', maxPhotos: 12,
        photoHint: 'Add pictures to highlight successes, identify opportunities and document areas requiring follow-up.',
        intro: 'See the salon through the eyes of the guest. Begin every salon visit with a complete walk-through from the front door to the back door. Evaluate cleanliness, organization, maintenance, professional appearance and overall guest readiness. Ensure every area reflects our standards of excellence and creates a welcoming environment for every guest.',
        fields: [
          {
            id: 'walkAreas', type: 'checknotes', label: 'Pay particular attention to:', options: [
              { id: 'exterior', label: 'Exterior appearance, entrance, windows and signage' },
              { id: 'reception', label: 'Reception, waiting area and retail displays' },
              { id: 'stations', label: 'Stylist stations, mirrors, chairs and floors' },
              { id: 'shampoo', label: 'Shampoo area and restrooms' },
              { id: 'backroom', label: 'Backroom cleanliness and organization' },
              { id: 'safety', label: 'Safety and sanitation standards' },
              { id: 'atmosphere', label: 'Overall salon atmosphere and team professionalism' },
            ],
          },
          ta('walkNotes', 'Observations', 'Document positive observations, opportunities identified, immediate corrections made and outstanding items requiring follow-up.', { rows: 4 }),
          shearDate(),
          { id: 'nonNeg', type: 'note', text: 'Every salon visit, three non-negotiables: RECOGNIZE at least one positive behavior · COACH at least one behavior · ESTABLISH one clear, measurable commitment.' },
        ],
      },
      {
        id: 's1', title: '1. Follow-Up from Previous Visit', fields: [
          check('followUpCheck', 'Review Previous Visit Commitments', ['Review progress on established action plans and commitments.', 'Recognize completed commitments and progress made.', 'Identify outstanding issues and establish next steps, ownership and completion dates.']),
          ta('followUp', 'Follow-Up / Outstanding Items', '', { rows: 5, auto: 'previous' }),
        ],
      },
      {
        id: 's2', title: '2. Daily Operations & Accountability', fields: [
          check('cutGoalCheck', 'Daily Cut Goal Sheet', ['Salon cut goal reflects 3–5 additional cuts per day above the current daily average.', 'Daily cut goal sheet is up to date and reviewed with the team.', 'Sheet is posted at the front desk.']),
          check('closeoutCheck', 'Closeout & Bank Deposits', ['Daily closeout sheets are completed.', 'Bank deposits are current; deposit receipts and bag tags are attached.', 'Review the deposit report to ensure all deposits are accounted for.', 'Overs and shorts are reviewed.', 'Refunds are reviewed.']),
          check('inventoryCheck', 'Inventory – Current & Accurate', ['Physical inventory counts match Zenoti.', 'Product order is completed and within budget.', 'Product shelves are dusted; products are clean and shelves are organized.']),
          ta('opsNotes', 'Opportunities / Action Items', '', { rows: 4, auto: 'cutGoalHint' }),
        ],
      },
      {
        id: 's3', title: '3. Guest Experience', fields: [
          {
            id: 'guestChecks', type: 'checks', label: 'Guest Feedback & Stylist Follow-Up', stacked: true, options: [
              { id: 'review', label: 'Review guest feedback and any guest concerns from the previous week in the Reviews tab.' },
              { id: 'resolved', label: 'Ensure all guest concerns have been addressed and resolved with the guest.' },
              { id: 'comb', label: 'Provide positive or constructive feedback to the stylist and document it on the appropriate Blue or Red Comb sheet.' },
              { id: 'plan', label: 'Create an action plan for the stylist, when needed, to prevent guest concerns from recurring.' },
              { id: 'gold', label: 'Utilize the Gold Comb button on positive reviews that specifically recognize stylists for providing an amazing guest experience.' },
            ],
          },
          ta('guestNotes', 'Opportunities / Action Items', '', { rows: 4, auto: 'reviewsHint' }),
        ],
      },
      {
        id: 's4', title: '4. Scheduling, Staffing & Recruitment', fields: [
          check('scheduleCheck', 'Review Schedules & Staffing', ['Identify scheduling opportunities for growth.', 'Ensure schedules support building the salon’s cut count by 3–5 additional cuts per day.', 'Review and approve upcoming schedules, ensuring staffing aligns with the business needs of the salon.', 'Verify schedules are entered and approved in Zenoti at least two weeks in advance.']),
          check('recruitCheck', 'Recruitment Tracker', ['Review the recruitment tracker in the Recruitment tab.', 'Contact upcoming stylists; review 90-, 60- and 30-day touchpoints as applicable.', 'Establish an action plan outlining the next steps with each prospective stylist.']),
          ta('staffingNotes', 'Opportunities / Action Items', '', { rows: 4 }),
        ],
      },
      {
        id: 's5', title: '5. Salon Performance & Goal Setting', fields: [
          check('performanceCheck', 'Review Salon Performance', ['Review the previous week’s and/or month’s salon performance against established goals using the weekly report and/or scoreboard.', 'Identify successes and opportunities; develop strategies to improve overall salon performance.']),
          check('goalBoardCheck', 'Goal Board', ['Verify weekly numbers are accurately posted, updated and communicated to the team.']),
          { id: 'perfRange', type: 'daterange', label: 'Individual Stylist Performance: Date Range', auto: 'range' },
          { id: 'stylists', type: 'stylists', label: '', metrics: STYLIST_METRICS_V2, rows: 12, maxRows: 25, auto: 'stylists' },
          ta('performanceNotes', 'Opportunities / Action Items', '', { rows: 4 }),
        ],
      },
      {
        id: 's6', title: '6. Earn the Return - SUPER Behaviors', fields: [
          { id: 'superChart', type: 'super' },
          { id: 'superNote', type: 'note', text: 'Team Behavior Focus: What behaviors are we working on as a team to ensure we Earn the Return of every guest?' },
          ...superFields(),
          ta('growthActions', 'Opportunities to Grow the Business & Achieve Goals', 'What actions will you take with your team this week to grow the business and achieve your salon goals?', { rows: 4 }),
        ],
      },
      {
        id: 's7', title: '7. Local Salon Marketing', fields: [
          check('parketingCheck', 'Parketing', ['Verify signage is displayed in the parking lot.', 'Ensure signage is clean, current, professional and placed in an approved location.', 'Identify opportunities to increase salon visibility and awareness.']),
          check('communityCheck', 'Community Engagement', ['Identify opportunities to connect with potential guests within the community.', 'Develop relationships that increase salon awareness and attract new guests.']),
          { id: 'marketingPlan', type: 'grid', label: 'Marketing Plan', hint: 'Identify one marketing initiative to attract new guests, support salon growth goals and build the business.', rows: 1, maxRows: 6, columns: [{ id: 'initiative', label: 'Marketing Initiative', wide: true }, { id: 'person', label: 'Person Responsible' }, { id: 'due', label: 'Due Date', type: 'date' }, { id: 'result', label: 'Expected Results', wide: true }] },
          ta('prevMarketing', 'Results of Previous Marketing Efforts (What has worked in the past?)', ''),
        ],
      },
      {
        id: 's8', title: '8. Salon Leader Development', fields: [
          check('leadershipCheck', 'Leadership & Accountability', ['Meet with the Salon Leader to discuss successes, challenges and leadership opportunities.', 'Review the actions the Salon Leader is taking to drive business results, develop their team and hold team members accountable.', 'Identify a specific coaching opportunity to strengthen the Salon Leader’s leadership skills.', 'Establish a leadership commitment to be followed up on during the next salon visit.']),
          ta('leadershipHighlights', 'Discussion Highlights', ''),
          ta('leadershipFocus', 'Leadership Development Focus', ''),
          ta('slCommitment', 'Salon Leader’s Commitment', ''),
          { id: 'stagesNote', type: 'note', text: STAGES_NOTE },
          check('coachingCheck', 'Coaching & Team Development', ['Review coaching conversations conducted since the last salon visit.', 'Evaluate the effectiveness of coaching conversations and reinforce the importance of utilizing the appropriate stage of coaching.']),
          check('journeyCheck', 'New Stylist Development - Journey to Success', ['Review the new stylist’s progress on their Journey to Success.', 'Verify first-week goals, weekly training and coaching expectations, and 30-, 60- and 90-day milestones.', 'Meet with the new stylist to discuss successes, challenges, confidence and opportunities.', 'Evaluate the support, coaching and feedback provided by the Salon Leader.', 'Establish next steps to keep the stylist on track for success.']),
          { id: 'newStylists', type: 'grid', label: '', rows: 2, maxRows: 10, columns: [{ id: 'name', label: 'Stylist Name', stylist: true }, { id: 'stage', label: 'Journey Stage' }, { id: 'progress', label: 'Progress / Opportunities', wide: true }, { id: 'next', label: 'Next Steps', wide: true }] },
          { id: 'noNewStylists', type: 'checks', options: [{ id: 'none', label: 'No new stylists currently in training.' }] },
        ],
      },
      {
        id: 's9', title: '9. Team Engagement, Recognition & Motivation', fields: [
          check('teamCheck', 'Team Engagement & Communication', ['Connect with team members on shift to discuss current company initiatives and communicate expectations.', 'Identify concerns, obstacles or additional support needed to help the team succeed.']),
          ta('teamComm', 'Discussion Highlights', ''),
          check('recognitionCheck', 'Recognition & Celebrating Success', ['Recognize salon and individual accomplishments.', 'Reinforce positive behaviors that contribute to salon growth, team culture and guest retention.']),
          ta('recognition', 'Recognition Highlights', ''),
          check('contestCheck', 'Salon Contests & Team Motivation', ['Review current contests, team participation and progress.', 'Encourage engagement from the entire team.', 'Create fun and motivating salon contests that support business goals and reinforce positive behaviors.']),
          ta('contests', 'Contest / Ideas / Action Plan', ''),
        ],
      },
      {
        id: 's10', title: '10. In-Salon Observation & Coaching', fields: [
          check('observeCheck', 'Observe the Guest Experience', ['Observe the guest experience from the waiting area, viewing the salon through the eyes of the guest.', 'Be mindful of the use of the Supercuts technique and the stylist’s interaction with the guest from check-in to check-out.']),
          ta('observations', 'Observations', ''),
          check('superCheck', 'Earn the Return - SUPER Behaviors', ['Identify which SUPER behaviors are being demonstrated that contribute to earning the return of our guests.', 'Identify missed opportunities and behaviors that need coaching or reinforcement.']),
          ta('coachingOpportunities', 'Coaching Opportunities', ''),
          check('momentCheck', 'Coaching in the Moment', ['Identify opportunities to offer additional services and recommend products.', 'Provide immediate feedback through Coaching in the Moment.', 'Build stylist confidence through role-playing, demonstrations and positive reinforcement.']),
          ta('coachingHighlights', 'Coaching Highlights', ''),
          { id: 'stylistCoaching', type: 'grid', label: 'Individual Stylist Coaching & Recognition', hint: 'Document specific behaviors observed, feedback provided and commitments made by the stylist.', rows: 3, maxRows: 15, columns: [{ id: 'name', label: 'Stylist Name', stylist: true }, { id: 'behavior', label: 'Specific Behavior Recognized or Coached', wide: true }, { id: 'commitment', label: 'Stylist Commitment', wide: true }] },
        ],
      },
      {
        id: 's11', title: '11. Action Plan & Accountability', fields: [
          check('prioritiesCheck', 'Establish Top Three Priorities', ['Identify the three most impactful opportunities from today’s visit to focus on until the next salon visit.', 'Establish clear action steps, ownership, expected results and completion dates.']),
          { id: 'actionPlan', type: 'grid', label: '', rows: 3, maxRows: 3, columns: [{ id: 'priority', label: 'Priority / Opportunity', wide: true }, { id: 'action', label: 'Action Required', wide: true }, { id: 'person', label: 'Person Responsible' }, { id: 'result', label: 'Expected Results', wide: true }, { id: 'due', label: 'Due Date', type: 'date' }] },
          check('dlSupportCheck', 'District Leader Support', ['Identify resources, coaching or additional follow-up needed from the District Leader to support the successful completion of the action plan.']),
          ta('dlSupport', '', ''),
        ],
      },
      {
        id: 's12', title: '12. Overall Salon Visit', fields: [
          check('summaryCheck', 'Visit Summary', ['Summarize the overall salon visit.', 'Recognize accomplishments and celebrate progress.', 'Reinforce expectations and identify opportunities for follow-up during the next visit.']),
          ta('summary', '', '', { rows: 5 }),
          { id: 'nextVisit', type: 'date', label: 'Anticipated Date of Next Visit' },
          { id: 'dlSignature', type: 'text', label: 'District Leader', placeholder: 'Type your name', auto: 'dl' },
          { id: 'slSignature', type: 'text', label: 'Salon Leader', placeholder: 'Salon Leader types their name' },
        ],
      },
    ],
  },
  // Salon_Leader_Visit_Worksheet_Updated (1).pdf (user, 2026-12-31)
  {
    id: 'salon-leader-worksheet-v2',
    family: 'salon-leader-worksheet',
    category: 'salon-visit',
    // Called "Manager Follow Up" on the site (user, 2026-12-05).
    title: 'Manager Follow Up',
    sub: 'Salon Leader Visit Worksheet · Every Detail Matters… Earn the Return',
    tagline: 'Recognize / Coach / Commit. Make your salon better every day.',
    sections: [
      {
        id: 'info', title: 'Visit Info', fields: [
          { id: 'salonLeader', type: 'text', label: 'Salon Leader', auto: 'manager' },
          { id: 'dl', type: 'text', label: 'District Leader', auto: 'dl' },
        ],
      },
      { id: 'walk', title: 'Brilliant at the Basics', maxPhotos: 12, fields: [shearDate(), ta('basics', '', 'What walk-through opportunities do I need to correct or follow up on?')] },
      { id: 'w1', title: '1. Follow-Up from Previous Visit', fields: [ta('followUp', '', 'What have I accomplished? What still needs attention?', { rows: 4, auto: 'previous' })] },
      { id: 'w2', title: '2. Daily Operations & Accountability', fields: [ta('opsNotes', '', 'What must I correct? (Daily cut goals, closeout, deposits, inventory)', { auto: 'cutGoalHint' })] },
      { id: 'w3', title: '3. Guest Experience', fields: [ta('guest', '', 'Reviews tab: What feedback or action plan will prevent guest concerns from recurring?', { auto: 'reviewsHint' })] },
      { id: 'w4', title: '4. Scheduling, Staffing & Recruitment', fields: [ta('scheduling', '', 'What scheduling or staffing actions and Recruitment tab follow-ups do I need to complete?')] },
      {
        id: 'w5', title: '5. Salon Performance & Goal Setting', fields: [
          { id: 'perfRange', type: 'daterange', label: 'Numbers for (from / to)', auto: 'range' },
          { id: 'metrics', type: 'grid', label: '', auto: 'salonMetrics', autoGoals: true, rowLabels: LEADER_METRICS_V2, columns: [{ id: 'actual', label: 'Actual' }, { id: 'goal', label: 'Goal' }] },
          ta('plan', '', 'What is my plan to improve performance and keep the goal board current?'),
        ],
      },
      { id: 'w6', title: '6. Earn the Return - SUPER Behaviors', intro: 'What behavior will I reinforce with my team?', fields: [{ id: 'superChart', type: 'super' }, ...superFields()] },
      { id: 'w7', title: '7. Local Salon Marketing', fields: [ta('marketing', 'Marketing initiative (parketing / community)', ''), ta('prevMarketing', 'Results (What has worked in the past?)', '')] },
      {
        id: 'w8', title: 'Leadership & Accountability · 8. Salon Leader Development', intro: 'My responsibilities until the next District Leader visit.', fields: [
          ta('leadershipHighlights', 'Feedback / Discussion Highlights', ''),
          ta('leadershipFocus', 'Leadership Development Focus', ''),
          ta('slCommitment', 'My Leadership Commitment', ''),
          { id: 'stagesNote', type: 'note', text: STAGES_NOTE },
          ta('coaching', 'Coaching & Team Development', 'What coaching will I provide or follow up on?'),
          { id: 'newStylists', type: 'grid', label: 'New Stylist Development - Journey to Success', rows: 2, maxRows: 10, columns: [{ id: 'name', label: 'Stylist / Journey Stage', wide: true, stylist: true }, { id: 'progress', label: 'Progress / Next Steps', wide: true }] },
          { id: 'noNewStylists', type: 'checks', options: [{ id: 'none', label: 'No new stylists currently in training.' }] },
        ],
      },
      { id: 'w9', title: '9. Team Engagement, Recognition & Motivation', fields: [ta('teamComm', 'Team Engagement / Discussion', ''), ta('recognition', 'Recognition Highlights', ''), ta('contests', 'Contest / Ideas / Action Plan', '')] },
      {
        id: 'w10', title: '10. In-Salon Observation & Coaching', fields: [
          ta('observations', '', 'What behaviors were recognized or coached? What will I reinforce with my team?'),
          { id: 'stylistCoaching', type: 'grid', label: '', rows: 2, maxRows: 15, columns: [{ id: 'name', label: 'Stylist', stylist: true }, { id: 'behavior', label: 'Behavior / Coaching Focus', wide: true }, { id: 'commitment', label: 'Stylist Commitment', wide: true }, { id: 'followUp', label: 'Follow-Up Date', type: 'date' }] },
        ],
      },
      {
        id: 'w11', title: '11. Action Plan & Accountability - My Top 3 Commitments', intro: 'To be accomplished before my District Leader returns.', fields: [
          { id: 'commitments', type: 'grid', label: '', rows: 3, maxRows: 3, columns: [{ id: 'action', label: 'Action I Will Take', wide: true }, { id: 'result', label: 'Expected Results', wide: true }, { id: 'due', label: 'Due Date', type: 'date' }, { id: 'done', label: 'Complete', type: 'check' }] },
          ta('support', 'What support do I need from my District Leader?', ''),
          ta('progress', 'How will I demonstrate progress at my next visit?', ''),
        ],
      },
      {
        id: 'w12', title: '12. Overall Salon Visit', fields: [
          ta('takeaways', '', 'What are my biggest takeaways and next steps?'),
          { id: 'slSignature', type: 'text', label: 'Salon Leader Signature', placeholder: 'Salon Leader types their name' },
          { id: 'nextVisit', type: 'date', label: 'Next Visit' },
          { id: 'closing', type: 'note', text: 'The District Leader’s visit may end, but the Salon Leader’s work continues.' },
        ],
      },
    ],
  },
  // The first versions (2026-12-05 to 12-31): only for sheets saved with them.
  {
    id: 'salon-visit-report',
    retired: true,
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
    retired: true,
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
  if (worksheetFamily(template) === 'salon-visit-report') {
    (v.actionPlan || []).forEach((r, i) => { const t = rowText(r, ['priority', 'action', 'person', 'due']); if (t) lines.push(`${i + 1}. ${t}`); });
    if (v.slCommitment) lines.push(`Salon Leader committed to: ${v.slCommitment}`);
    if (v.dlCommitment) lines.push(`DL committed to: ${v.dlCommitment}`);
    if (v.dlSupport) lines.push(`DL support needed: ${v.dlSupport}`);
  } else {
    (v.commitments || []).forEach((r, i) => { const t = rowText(r, ['action', 'due']); if (t) lines.push(`${i + 1}. ${t}${r.done ? ' (done)' : ''}`); });
    if (v.slCommitment) lines.push(`Leadership commitment: ${v.slCommitment}`);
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
  return pri.length ? pri.join('; ') : (v.summary || v.takeaways || v.plan || '').slice(0, 160);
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
    if (f.type === 'note' || f.type === 'super' || v == null) return;
    if (f.type === 'text' || f.type === 'stylist') { const t = s(v, 300).trim(); if (t) out[f.id] = t; }
    else if (f.type === 'choice') { if (typeof v === 'string' && f.options.some(o => o.id === v)) out[f.id] = v; }
    else if (f.type === 'textarea') { const t = s(v, 5000).trim(); if (t) out[f.id] = t; }
    else if (f.type === 'date') { const t = isoOr(v); if (t) out[f.id] = t; }
    else if (f.type === 'checks') { if (Array.isArray(v)) { const ok = new Set(f.options.map(o => o.id)); const list = [...new Set(v)].filter(x => ok.has(x)); if (list.length) out[f.id] = list; } }
    else if (f.type === 'checknotes') {
      const row = {};
      f.options.forEach(o => {
        const on = v?.[o.id]?.on === true;
        const note = s(v?.[o.id]?.note, 1000).trim();
        if (on || note) row[o.id] = { ...(on ? { on } : {}), ...(note ? { note } : {}) };
      });
      if (Object.keys(row).length) out[f.id] = row;
    }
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
  const lines = [`WORKSHEETS (the Worksheets tab, category "Salon Visit": the "Salon Visit Report" filled out at a salon visit, and "Manager Follow Up" (the Salon Leader Visit Worksheet) with the salon manager's own commitments until the next visit. The Shear Check checklist is also reachable from this tab, but its visits are listed under SHEAR CHECK SALON VISITS. DLs, managers (own store) and leadership can fill them out, with photos in each section; both sheets were replaced with leadership's new versions on 2026-12-31. Filled out on the site; picking a store fills in salon/DL/manager, the performance numbers and the goals on file. Each can be emailed to Leadership, the store's DL, and/or the store's manager). ${list.length} saved.`];
  const seen = new Set();
  list.forEach(w => {
    const t = getWorksheet(w.template);
    const k = `${w.code}|${worksheetFamily(t)}`;
    if (!t || seen.has(k)) return;
    seen.add(k);
    const v = w.values || {};
    const count = list.filter(x => x.code === w.code && worksheetFamily(getWorksheet(x.template)) === worksheetFamily(t)).length;
    const parts = [`${storeName(w.code)} (DL ${dlFor(w.code) || 'none'}), latest ${t.title} ${w.date} by ${w.by || '?'} (${count} on file)`];
    const plan = (v.actionPlan || v.commitments || []).map(r => [r.priority, r.action, r.person, r.due && `due ${r.due}`, r.done && 'done'].filter(Boolean).join(' / ')).filter(Boolean);
    if (plan.length) parts.push(`${v.actionPlan ? 'top priorities' : 'top 3 commitments'}: ${plan.join('; ')}`);
    [['slCommitment', 'salon leader commitment'], ['dlCommitment', 'DL commitment'], ['summary', 'summary'], ['dlSupport', 'DL support needed'], ['growthSteps', 'business growth steps'], ['growthActions', 'actions this week to grow the business'], ['performanceNotes', 'performance opportunities'], ['leadershipFocus', 'leadership development focus'], ['takeaways', 'biggest takeaways'], ['plan', 'plan to improve'], ['support', 'support needed from DL'], ['followUp', 'follow-up from previous visit']]
      .forEach(([id, label]) => { if (v[id]) parts.push(`${label}: ${cut(v[id])}`); });
    const walk = Object.entries((!Array.isArray(v.walkAreas) && v.walkAreas) || {}).filter(([, x]) => x?.note).map(([id, x]) => `${id}: ${x.note}`);
    if (walk.length) parts.push(`walk-through comments: ${cut(walk.join('; '))}`);
    const sup = SUPER_BEHAVIORS.filter(b => v[`super${b.letter}`]).map(b => `${b.letter}: ${v[`super${b.letter}`]}`);
    if (sup.length) parts.push(`SUPER behavior focus: ${cut(sup.join('; '))}`);
    if (v.shearDate) parts.push(`Shear Check completed ${v.shearDate}`);
    const pics = worksheetPhotoPaths(w).length;
    if (pics) parts.push(`${pics} photo(s) attached (you can't see the pictures, only that they exist)`);
    if (v.nextVisit) parts.push(`next visit ${v.nextVisit}`);
    const sent = Object.entries(w.emails || {}).map(([to, e]) => (to === 'exec' ? 'Leadership' : e.to)).filter(Boolean);
    parts.push(sent.length ? `emailed to ${sent.join(', ')}` : 'not emailed yet');
    lines.push(parts.join('; '));
  });
  return `${lines.join('\n')}\n`;
}
