// Which Google reviews are complaints about the quality of the haircut (user,
// 2027-01-01): those send the store's DL a notice to fill out a Blue Comb Form
// (api/_comb-requests.js). Plain keyword matching, no AI. Separate from
// src/reviewBuckets.js, which sorts every negative review and is broader
// (pricing, color, a rushed checkout...). Tuned on the 197 written 1-3 star
// reviews from Sep 23 - Dec 31, 2026.

export const CUT_QUALITY_MAX_STARS = 3;

// Some imported reviews have UTF-8 read as Latin-1 ("didnâ€™t"): put those right.
export function fixReviewText(message) {
  let s = String(message || '');
  if (/[\u00c2-\u00f4][\u0080-\u00bf]/.test(s) && !/[^\u0000-\u00ff]/.test(s)) {
    try { s = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, c => c.charCodeAt(0))); } catch { /* leave it as it came */ }
  }
  return s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').trim();
}

const CUT = String.raw`(hair ?cuts?|haricut|cuts?|trim|fade|buzz( ?cut)?|bangs|bob|layers|undercut|line ?up|beard( trim)?)`;
const BAD = String.raw`(worst|terrible|horrible|horrendous|awful|bad|poor|disappointing|disappointed|botched|sloppy|uneven|lousy|ruined|screwed up|messed up|butchered|unacceptable|barely acceptable)`;
const re = s => new RegExp(s, 'i');
const COMPLAINTS = [
  re(String.raw`\b${BAD}\b[^.!?]{0,30}\b${CUT}\b`),
  re(String.raw`\b${CUT}\b[^.!?]{0,30}\b(is|was|were|came out|looks?|looked|turned out|and)\b[^.!?]{0,20}\b${BAD}\b`),
  re(String.raw`\b(butcher|botch|ruin(ed|s)?\b[^.!?]{0,20}\bhair|mess(ed)? (me|him|her|it|my hair|up my|up his|up her)|hack(ed)? (up|job)|destroyed)`),
  re(String.raw`\b(un ?even|not even|isn'?t even|wasn'?t even\b(?! (a|the|there|ready|open|busy))|crooked|lopsided|choppy|chopped|patchy|splotchy|bald spots?|symmetr|different lengths|one side\b[^.!?]{0,30}\b(longer|shorter|higher)|missed (a )?(spots?|bunch|hair|parts?)|missing spots|long(er)? hairs? (all over|left|sticking)|sticking (out|up)|random bits)\b`),
  re(String.raw`\b(too short|way short|so short|beyond short|shorter than|much shorter|too much off|(took|cut|cutting) (off )?(way |far |so )?(more|too much)|almost bald|completely bald|left me bald|made (me|him|my son|my kid)[^.!?]{0,20}bald|full buzz)\b`),
  re(String.raw`\b(not|no|never|didn'?t|wasn'?t|isn'?t|poorly|bad(ly)?)\b[^.!?]{0,20}\bblend`),
  re(String.raw`\bblending (was|is)(n'?t| not)\b|\bdidn'?t (even )?(line (him|me|her) up|cut the (front|back|sides?|top)|(fully )?cut my hair)|\bbarely (looks )?cut\b`),
  re(String.raw`\b(did(n'?t| not)|do(n'?t| not)) like (my|his|her|the|how)\b[^.!?]{0,20}\b(hair|cut|trim|fade|bangs)|\bnot happy with (my|his|her|the|how)\b[^.!?]{0,20}\b(hair ?cut|cut|trim)`),
  re(String.raw`\b(fix(ed)?|redo|re-?cut|correct|even(ed)? out)\b[^.!?]{0,30}\b(my|his|her|the|their|it|myself|cut|hair|bangs|what they did)\b|\b(hair ?cuts?|bangs)\b[^.!?]{0,15}\bfixed\b|\bcut it my ?self\b`),
  re(String.raw`\b(inexperienced|untrained|not trained|poorly trained|not experienced|zero experience|(can'?t|cannot|don'?t know how to|does(n'?t| not) know how to|did(n'?t| not) know how to|no idea how to)( \w+){0,2} (cut|do)|didn'?t know what (they|she|he) (was|were) doing)\b`),
  re(String.raw`\b(not|nothing|isn'?t|wasn'?t|didn'?t)\b[^.!?]{0,25}\b(what|how|way|like|close|look like|match)\b[^.!?]{0,20}\b(i|we|he|she)\b ?('?d )?(asked|wanted|requested|showed|desired|expected)|\b(not|didn'?t)\b[^.!?]{0,20}\b(look like|match|close to|fit)\b[^.!?]{0,15}\b(picture|photo|reference|ideal)`),
  re(String.raw`\b(asked|told|requested|wanted|begged?|showed)\b[^.!?]{0,90}\b(but|and|instead|yet)\b[^.!?]{0,40}\b(short|shorter|bald|something (completely )?different|length)\b`),
  re(String.raw`\b(rushed|careless|sloppy|hurried|(she|he|they) (just )?did it too fast)\b[^.!?]{0,40}\b(cut|hair|haircut|haricut)|\b(cut|haircut|haricut)\b[^.!?]{0,25}\b(was|were)? ?(rushed|careless|sloppy|hurried)\b|\btoo fast\b[^.!?]{0,60}\b(hair ?cut|haricut|details)`),
  re(String.raw`\bquality of (the |my )?(hair ?)?cut (is|was)(n'?t| not| poor| bad| terrible)|\b(had|seen|gotten) better (hair ?)?cuts|\bcut my hair (very )?(bad|poor|wrong|horribl|terribl)|\bcut my hair in a way\b|\bhorribl[ey]\b[^.!?]{0,20}\b(cut|job|hair)|\b(horrible|terrible|awful|bad|poor) job\b|\blook(s|ed|ing)? like (a|an) (mushroom|alpaca|bowl|helmet|puff)|\bhard part\b|\b(pretty |very )?big (patch|chunk)\b[^.!?]{0,25}\bmissed|\b(hair ?cut|cut)\b[^.!?]{0,20}\b(done|did)\b[^.!?]{0,12}\b(poorly|badly)|\b(does(n'?t| not)) look like (she|he|they) even cut|\bhair ?cut(ter)? [^.!?]{0,20}\bdisappointing\b|\bworst job\b`),
  re(String.raw`\b(neck|sideburns|beard)\b[^.!?]{0,25}\b(not done|not cleaned|wasn'?t|weren'?t|missed|uneven|long hairs|looks? (bad|terrible|awful))|\bdidn'?t (clean|trim|shave|do)\b[^.!?]{0,20}\b(neck|sideburns|beard|back of)`),
  re(String.raw`\bhaircut\b[^.!?]{0,12}\bnot so much\b|\bbeard trim\b[^.!?]{0,40}\blooks terrible\b`),
  re(String.raw`\bdidn'?t\b[^.!?]{0,15}\bcut my hair (very )?(effectively|well|right|properly)`),
];
// Says the cut itself was good, so the complaint is about something else.
const PRAISE = re(String.raw`\b(great|good|perfect|excellent|fantastic|amazing|awesome|satisfactory|nice|best|decent|love[d]?|like[d]?|happy with|pleased with|exactly)\b[^.!?,]{0,25}\b(hair ?cuts?|cut|trim|job)\b|\b(hair ?cut|cut) (is|was|were|came out) (really |very |pretty )?(great|good|perfect|excellent|fantastic|amazing|awesome|satisfactory|nice|fine|ok|okay|exactly)\b|\bjust like i wanted\b`);
const NOT_PRAISE = re(String.raw`\b(not|no|never|isn'?t|wasn'?t|didn'?t|don'?t|nothing)\b[^.!?,]{0,15}\b(great|good|perfect|excellent|fantastic|amazing|awesome|nice|best|decent|love|like|happy|pleased|exactly)\b`);
// Coloring, waxing, wash or price, with nothing said about a cut.
const MENTIONS_CUT = re(String.raw`\b(hair ?cut(s|ter|ting)?|haricut|cut(s|ting)?|trim(med)?|fade|buzz|bangs|bob|layers|sides?|clippers?|line ?up|beard|barber|neck|blend(ed|ing)?|bald|short(er)?|long(er)? hairs?|hard part|length|hair ?line|uneven|took off)\b`);

export function isCutQualityReview(review) {
  const stars = Number(review?.rating);
  if (!(stars >= 1 && stars <= CUT_QUALITY_MAX_STARS)) return false;
  const text = fixReviewText(review.message).replace(/\s+/g, ' ');
  if (!text || !MENTIONS_CUT.test(text)) return false;
  const hits = COMPLAINTS.filter(r => r.test(text)).length;
  if (!hits) return false;
  return !(PRAISE.test(text) && !NOT_PRAISE.test(text) && hits < 2);
}
