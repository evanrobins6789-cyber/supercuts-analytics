// Negative-review buckets for the Reviews tab (and Tilly / the Overview store
// snapshot). Added 2026-12-09: the user wanted more detail than the old four
// (Atmosphere / Quality of Service / Wait Time / Cancellations). Those four are
// covered here: Atmosphere → Salon & Cleanliness, Quality of Service → Haircut
// Quality + Staff & Attitude, Wait Time and Cancellations → Wait &
// Appointments.
//
// Each group has detailed buckets. Matching is plain keyword/phrase matching
// on the review text (no AI), so one review can land in several buckets.
// The "Other" group's buckets are fallbacks, only tried when nothing else
// matched. A review that still matches nothing shows as "Didn't fit a bucket".
// Patterns were tuned against ~480 real negative reviews (Downloads/reviews-*.csv,
// Nov–Dec 2026). Nothing here is saved anywhere: buckets are worked out from
// the review text each time, so changing them never touches stored data.

// Reviews use both ' and ’ in contractions (didn't / didn’t): every '? matches either.
const W = s => new RegExp(s.replace(/'\?/g, "['’]?"), 'i');

export const REVIEW_GROUPS = [
  {
    key: 'cut', label: 'Haircut Quality', color: '#C23B3B',
    buckets: [
      { key: 'cut_bad', label: 'Bad / ruined cut', re: W(String.raw`\b(worst|terrible|horrible|awful|bad|poor|disappointing)\b[^.!?]{0,25}\b(hair ?cut|cut|job)\b|\bbutcher|\bruin|\bbotch|\bmessed (up|my|me|him|her)\b|\bdestroy|\bmashed|\bhack(ed)? (up|job)|\bhorribl[ey]\b|\bbad hair\b|\bcame out (horribl|terribl|bad|awful)|\bnot happy with (my|his|her|the|how)\b|\bwasn'?t (really )?happy with\b|\bdid(n'?t| not) like (my|his|her|the) (hair ?cut|cut)\b|\bdo not like my\b|\bdon'?t like my\b|\bbarely looks cut\b|\bgoat\b|\bno good hair|\bnot cut the way\b|\bwasn'?t cut the way\b|\bdid not fit\b`) },
      { key: 'cut_uneven', label: 'Uneven / missed spots', re: W(String.raw`\buneven|\bnot even\b|\bisn'?t even\b|\bnot straight\b|\bisn'?t straight\b|\bcrooked|\blopsided|\bblend|\bchoppy|\bchopped|\bone side\b|\bboth sides\b|\bline ?up\b|\blining\b|\bhair ?line\b|\bmissed (a )?spots?\b|\bmissing spots\b|\bforgot to cut\b|\bleft hair\b|\bsteps? in\b|\bgaps?\b|\bbald spots?\b|\bsplotchy\b|\bpatch\b|\bclumps\b|\bsquaring\b|\bsymmetr|\bfade was\b|\bdidn'?t (even )?cut the front\b`) },
      { key: 'cut_short', label: 'Cut too short', re: W(String.raw`\btoo short\b|\bway (too )?short\b|\bbeyond short\b|\bso short\b|\bshorter th[ae]n\b|\bcut (off )?(way |far )?(more|too much)\b|\bmore (hair )?than i (asked|wanted|requested)\b|\binches (shorter|off)\b|\bjust (asked for |wanted )?a trim\b|\bfull buzz\b|\bleft me bald\b|\bbelow my chin\b`) },
      { key: 'cut_listen', label: "Didn't listen / not what I asked", re: W(String.raw`\bdid(n'?t| not) listen|\bnot listen|\bnot what i (asked|wanted|requested)|\bdifferent (than|from) (what|the)\b|\bdid(n'?t| not) (heed|follow|ask)\b|\bwithout (asking|my permission)\b|\bpictures?\b|\bphotos?\b|\breference\b|\bexplicitly\b|\bspecifically asked\b|\bi asked (for|her|him|not)\b|\basked (her|him|them) not\b|\bdid(n'?t| not) match\b|\bargu|\bno less than\b|\bdidn'?t (even )?ask me\b`) },
      { key: 'cut_rushed', label: 'Rushed / careless', re: W(String.raw`\brush|\bhurried|\b(5|five|ten|10) minutes\b|\bcareless|\bsloppy|\bin a hurry to\b|\bclos(e|ing) (the store|early|time)\b|\bdidn'?t take (her|his|their) time\b`) },
      { key: 'cut_skill', label: 'Stylist skill / training', re: W(String.raw`\binexperienc|\bnot experienced\b|\bwasn'?t experienced\b|\bwell experienced\b|\bzero experience\b|\btraining\b|\btrainee|\bnot trained\b|\bpoorly trained\b|\bincompeten|\binept\b|\b(does not|doesn'?t|didn'?t|don'?t) know (what|how)|\bcan'?t cut\b|\bcannot cut\b|\bnot (confident|skilled)\b|\bnew (lady|girl|guy|stylist)\b|\bmust be new\b|\bback to school\b|\bhad to ask\b|\bneeded to ask\b|\bcurly\b|\btextured\b|\bafrican american\b|\bmen'?s hair\b|\bhair for men\b`) },
      { key: 'cut_fix', label: 'Had to get it fixed', re: W(String.raw`\bfix(ed)?\b|\bredo\b|\bcorrect it\b|\banother (salon|place|barber)\b|\bregular place\b|\bgo back tomorrow\b|\bgrow back\b|\bgrow out\b|\bmonths before\b`) },
    ],
  },
  {
    key: 'staff', label: 'Staff & Attitude', color: '#9B2E2E',
    buckets: [
      { key: 'staff_rude', label: 'Rude / bad attitude', re: W(String.raw`\brude|\battitudes?\b|\bcondescend|\barrogant|\bdisrespect|\brolling (her|his) eyes|\brolled (her|his) eyes|\beye roll|\bharsh|\bnasty|\bmean\b|\byell|\bscream|\bargued|\bimpatient|\birritated|\bbothered\b|\bdiscourteous|\bescalat|\bnot (very )?friendly\b|\bwasn'?t (very |that )?friendly\b|\bunfriendly|\bburden\b|\bdon'?t want your business\b`) },
      { key: 'staff_ignored', label: 'Ignored / not greeted', re: W(String.raw`\bnot greeted\b|\bno greeting\b|\bnever greeted\b|\bdid(n'?t| not) (greet|acknowledge|say)\b|\backnowledg|\bignor|\beye contact\b|\bnobody said\b|\bnot a word\b`) },
      { key: 'staff_unpro', label: 'Unprofessional', re: W(String.raw`\bunprofessional|\bnot professional\b|\bon (her|his|their) phone\b|\bphone call\b|\bgossip|\btalking (to|with) (the )?other\b|\btalking to (her|his|their) coworkers\b|\bdistracted\b|\bhygiene\b|\bsmell(ed)? like\b|\bnot interested\b|\bdisinterested\b|\bquitting\b|\bused on another client\b|\bnot (been )?cleaned\b`) },
      { key: 'staff_refused', label: 'Refused / limited service', re: W(String.raw`\brefus|\bwouldn'?t (cut|do|wash|take)\b|\bwon'?t (cut|do)\b|\bnot going to do\b|\bclocking out\b|\bturned (me |us )?away\b|\bturns? (customers|people) away\b|\bdidn'?t have time\b|\bno time for\b|\bdidn'?t carry\b`) },
      { key: 'staff_left', label: 'Misses a stylist who left', re: W(String.raw`\bi miss\b|\bwhat happened to (her|him|them)\b|\bwas removed\b|\bremoved from\b|\bpushed (her|him) out\b|\bcutting (her|his) hours\b|\b(her|his) last day\b|\bno longer (works|there)\b`) },
    ],
  },
  {
    key: 'wait', label: 'Wait & Appointments', color: '#B5722F',
    buckets: [
      { key: 'wait_long', label: 'Long wait', re: W(String.raw`\bwait(ed|ing|s)?\b|\bover an hour\b|\b\d+ (hours|hrs)\b|\btook forever\b|\blong time\b|\bslow\b|\bsat there for\b`) },
      { key: 'wait_appt', label: 'Appointment / check-in not honored', re: W(String.raw`\bappointment|\bappt\b|\bbooked\b|\bbook(ed)? online\b|\bchecked? ?in online\b|\bonline check|\bcheck[- ]?in\b|\bfirst come\b|\bwalk[- ]?ins?\b|\btook (someone|another)|\bsomeone else\b|\bgave my (spot|time)\b|\bcame (in )?(later|after) (than )?me\b|\bscheduled\b|\bwait ?list\b`) },
      { key: 'wait_staffing', label: 'Understaffed', re: W(String.raw`\bunderstaff|\bshort[- ]staff|\bonly (one|1) (stylist|person|guy|lady|girl|barber|employee)\b|\b(was|is) the only one\b|\bonly person working\b|\bjust (one|1) (stylist|person|guy)\b|\b(store|salon|shop) alone\b|\bhire (another|more)\b|\btoo few\b`) },
      { key: 'wait_closed', label: 'Closed / cancelled / no-show', re: W(String.raw`\bcancel|\bno[- ]show\b|\bdidn'?t show\b|\breschedul|\bclosed early\b|\bdoors? (were |was )?locked\b|\bno one (was |is )?there\b|\bnobody (was )?there\b|\bno lights\b|\bnot open\b|\bwasn'?t open\b|\bclosed (when|at|before)\b|\bopen on time\b|\bupdating your hours\b`) },
    ],
  },
  {
    key: 'services', label: 'Color & Other Services', color: '#6B4FA0',
    buckets: [
      { key: 'svc_color', label: 'Color / highlights', re: W(String.raw`\bcolou?r(ed|ing)?\b|\bhighlight|\btoner\b|\btuner\b|\bdye\b|\bbleach|\bgr[ae]ys?\b|\broots?\b|\bblonde|\bbrassy|\borange\b|\breddish\b`) },
      { key: 'svc_wash', label: 'Wash / blowout / style', re: W(String.raw`\bwash|\bshampoo|\bblow ?(dry|out)|\bblowdry|\bcurl(ed|s|ing iron)\b|\bstyl(e|ing) (service|was)\b|\bupdo\b|\bhard part\b`) },
      { key: 'svc_extras', label: 'Missed extras (towel, neck, beard, brows)', re: W(String.raw`\bhot towel|\bside ?burns|\bneck\b|\bbeard|\beyebrows?\b|\bbrows?\b|\bwax|\bdidn'?t (clean|wipe|brush)|\bhair (all )?(over|on) (me|my)\b|\bapron\b|\bcape\b`) },
      { key: 'svc_injury', label: 'Hurt / injured', re: W(String.raw`\bburn(ed|t)?\b|\bnick(ed)?\b|\bbleed|\bblood|\bhurt|\bpainful|\bpain\b|\bforceful|\brough(ly)?\b|\bcut (me|my ear|my son)\b|\bscratch|\bstitch|\btop of (my|his|her) ear\b`) },
    ],
  },
  {
    key: 'price', label: 'Price & Charges', color: '#2E6F8E',
    buckets: [
      { key: 'price_over', label: 'Overcharged / unexpected charge', re: W(String.raw`\bcharg|\bovercharg|\bextra \$|\banother \$|\brefund|\bdiscount\b|\bcoupon|\bpaid \$|\bpaid for\b|\brobbery\b|\bwaste(d)? (of )?(\$|money)|\bwasted \d`) },
      { key: 'price_high', label: 'Too expensive', re: W(String.raw`\bexpensive|\boverpriced|\bprices?\b|\bcost\b|\bgone up\b|\bnot worth\b|\byou get what you pay\b|\boutrageous\b`) },
    ],
  },
  {
    key: 'salon', label: 'Salon & Cleanliness', color: '#5A6B80',
    buckets: [
      { key: 'salon_dirty', label: 'Dirty / hair everywhere', re: W(String.raw`\bdirty|\bfilthy|\bunclean|\bmessy\b|\bcut hairs\b|\bhair (all )?(over|on) the (floor|chairs?)\b|\bfloor\b|\bsweep|\bsmell|\bgross\b`) },
      { key: 'salon_atmos', label: 'Atmosphere / run down', re: W(String.raw`\batmosphere|\benvironment|\bdecor\b|\bcluttered|\bdisorganized|\brun[- ]down\b|\boutdated|\buncomfortable (chair|place|salon)\b|\bloud music\b|\btoo (hot|cold)\b`) },
    ],
  },
  {
    key: 'mgmt', label: 'Management & Follow-up', color: '#1F3A63',
    buckets: [
      { key: 'mgmt_mgr', label: 'Manager / management', re: W(String.raw`\bmanager\b|\bmanagement\b|\bmismanage|\bcorporate\b|\bowners?\b`) },
      { key: 'mgmt_follow', label: 'No follow-up / not resolved', re: W(String.raw`\bnever heard\b|\bno (follow[- ]?up|response|call back)\b|\bnever (called|got back|responded)\b|\bdid nothing\b|\bdidn'?t (do anything|care)\b|\bdon'?t care\b|\bno apology\b|\bnever apologi|\bnever even sorry\b`) },
      { key: 'mgmt_messages', label: 'Texts / emails / not a customer', re: W(String.raw`\bgetting (messages|texts|emails)\b|\bdon'?t go here\b|\bdid(n'?t| not) go there\b|\bnever been (here|there)\b|\bspam\b|\bstop (texting|emailing)\b|\bthis number\b|\bnot in my area\b|\bnever signed up\b|\bbilled yourself\b`) },
    ],
  },
  {
    // Fallbacks: only tried when a review matched none of the buckets above.
    key: 'other', label: 'Other', color: '#9AA7B4',
    buckets: [
      { key: 'other_praise', fallback: true, label: 'Kind words, low stars', re: W(String.raw`\b(great|perfect|excellent|fantastic|wonderful|awesome|best|nice|pleasant|kind|friendly|helpful|pleased|good job|as good as ever|just like i wanted|exactly the cut|always ask for)\b`) },
      { key: 'other_vague', fallback: true, label: 'Unhappy, no detail given', re: W(String.raw`\b(horrible|terrible|worst|bad|poor|hate|disappoint|never (again|go back|return|visit)|won'?t (be back|go|return|make)|will not (ever )?(be back|go back|return)|last time|not what i expected|zero stars|used to be good|third class|garbage|suck|ok|it was a haircut|haircut place|better cuts|bizarre|cut my own hair)`) },
    ],
  },
];

export const REVIEW_BUCKETS = REVIEW_GROUPS.flatMap(g => g.buckets.map(b => ({ ...b, group: g.key, groupLabel: g.label, color: g.color })));
const BUCKET_BY_KEY = Object.fromEntries(REVIEW_BUCKETS.map(b => [b.key, b]));
const GROUP_BY_KEY = Object.fromEntries(REVIEW_GROUPS.map(g => [g.key, g]));

// Special filter keys for negatives that land in no bucket.
export const UNSORTED_KEY = 'unsorted'; // has text, matched nothing
export const NO_TEXT_KEY = 'noText';    // stars only, no written review

const cache = new Map();
// Bucket keys a review message matches (cached by message text).
export function reviewBucketKeys(message) {
  const text = String(message || '').trim();
  if (!text) return [];
  if (cache.has(text)) return cache.get(text);
  let keys = REVIEW_BUCKETS.filter(b => !b.fallback && b.re.test(text)).map(b => b.key);
  if (!keys.length) {
    const fb = REVIEW_BUCKETS.find(b => b.fallback && b.re.test(text));
    if (fb) keys = [fb.key];
  }
  if (cache.size > 20000) cache.clear();
  cache.set(text, keys);
  return keys;
}

// True when a message belongs to a filter key: a group key, a bucket key,
// UNSORTED_KEY or NO_TEXT_KEY.
export function reviewMatchesBucket(message, key) {
  const text = String(message || '').trim();
  if (key === NO_TEXT_KEY) return !text;
  const keys = reviewBucketKeys(text);
  if (key === UNSORTED_KEY) return !!text && !keys.length;
  if (GROUP_BY_KEY[key]) return keys.some(k => BUCKET_BY_KEY[k].group === key);
  return keys.includes(key);
}

export function bucketLabel(key) {
  if (key === UNSORTED_KEY) return "Didn't fit a bucket";
  if (key === NO_TEXT_KEY) return 'Stars only (no written review)';
  if (GROUP_BY_KEY[key]) return GROUP_BY_KEY[key].label;
  const b = BUCKET_BY_KEY[key];
  return b ? `${b.groupLabel} › ${b.label}` : key;
}

export function bucketShortLabel(key) {
  return BUCKET_BY_KEY[key]?.label || bucketLabel(key);
}

export function bucketColor(key) {
  return BUCKET_BY_KEY[key]?.color || GROUP_BY_KEY[key]?.color || '#5A6B80';
}

// Counts for a list of negative reviews: per group, per bucket, unsorted,
// no text. A review counts once per group even if several of its buckets hit.
export function countBuckets(negReviews) {
  const groups = {}, buckets = {};
  let unsorted = 0, noText = 0;
  negReviews.forEach(r => {
    const text = String(r.message || '').trim();
    if (!text) { noText += 1; return; }
    const keys = reviewBucketKeys(text);
    if (!keys.length) { unsorted += 1; return; }
    const seenGroups = new Set();
    keys.forEach(k => { buckets[k] = (buckets[k] || 0) + 1; seenGroups.add(BUCKET_BY_KEY[k].group); });
    seenGroups.forEach(g => { groups[g] = (groups[g] || 0) + 1; });
  });
  return { groups, buckets, unsorted, noText };
}

// Top buckets for a store's negatives, e.g. [{ key, label, count }], most first.
export function topBuckets(negReviews, n = 3) {
  const { buckets } = countBuckets(negReviews);
  return Object.entries(buckets)
    .filter(([k]) => !BUCKET_BY_KEY[k].fallback)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([key, count]) => ({ key, label: BUCKET_BY_KEY[key].label, color: BUCKET_BY_KEY[key].color, count }));
}
