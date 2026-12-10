// Negative-review buckets for the Reviews tab (and Tilly / the Overview store
// snapshot). Added 2026-12-09, regrouped 2026-12-10 into the user's own
// categories (see REVIEW_GROUPS below). Bucket keys are never stored, so
// renaming or regrouping them doesn't touch saved data.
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

// Groups (rebuilt 2026-12-10 from the user's list): Quality, Hospitality,
// Convenience, Atmosphere, plus a separate "Not served / walked out" group
// (not served, cancelled, walked out, left) that the user wants kept apart for
// now. Extra buckets from the user's "you might be missing" list are folded
// into those groups. Management & follow-up and Other are kept from before.
// `words` is the plain-English trigger language for each bucket; Tilly gets it.
export const REVIEW_GROUPS = [
  {
    key: 'notserved', label: 'Not Served / Walked Out', color: '#7A1F1F',
    buckets: [
      { key: 'ns_walked', label: 'Walked out / left', words: 'walked out, left, got up and left, we left, gave up, went somewhere else instead',
        // "left" only when it means leaving without (finishing) service: "I left in
        // tears" / "walked out with a worse haircut" are about the result, not this.
        re: W(String.raw`(^|[.!?]\s*|\b(i|we|and|so|just|then|finally|eventually|up and) )walked out\b(?! (to|of|the door|with|feeling|looking|we|i noticed))|\b(i|we) walked away\b|\b(got up and|ended up|decided to|just|finally|so (i|we)|and (i|we)|we) left\b(?! (with|very|in|feeling|un|happy|sad|disappointed|looking|the salon with|the appointment|there and|and came back|it|my|his|her|a |there with))|\bleft (without|before (getting|being|my|our|they)|and went)\b|\b(ended up|end up|up) walking out\b|\bleave without (getting|a|my|being)\b|\bgave up (and|waiting)\b|\bwent (somewhere|elsewhere|to another)\b`) },
      { key: 'ns_notserved', label: 'Not served / never got a haircut', words: 'not served, never served, never got a haircut, no one helped, never called my name, turned away',
        re: W(String.raw`\bnot (been )?served\b|\bnever (got )?served\b|\bwasn'?t served\b|\bnever (got|received) (a|my|our|his|her) (hair ?cut|service|cut)\b|\bdid(n'?t| not) get (a|my|our|his|her) (hair ?cut|service|cut)\b|\bno one (helped|came|ever came)\b|\bnobody (helped|came)\b|\bnever called (my|our) name\b|\bturned (me |us )?away\b|\bturns? (customers|people) away\b|\bsent (me|us) away\b|\bwithout (a|getting a) (hair ?cut|cut)\b`) },
      { key: 'ns_cancelled', label: 'Cancelled / no-show', words: 'cancelled, canceled, cancellation, no-show, rescheduled, stylist didn\'t show',
        re: W(String.raw`\bcancel|\bno[- ]show\b|\bdidn'?t show\b|\breschedul`) },
    ],
  },
  {
    key: 'quality', label: 'Quality', color: '#C23B3B',
    buckets: [
      { key: 'q_cut', label: 'Technical – haircut', words: 'bad/ruined/uneven/crooked/choppy cut, missed spots, too short, fade, blending, line-up, inexperienced stylist',
        re: W(String.raw`\b(worst|terrible|horrible|awful|bad|poor|disappointing)\b[^.!?]{0,25}\b(hair ?cut|cut|job)\b|\bbutcher|\bruin|\bbotch|\bmessed (up|my|me|him|her)\b|\bdestroy|\bmashed|\bhack(ed)? (up|job)|\bhorribl[ey]\b|\bbad hair\b|\bcame out (horribl|terribl|bad|awful)|\bnot happy with (my|his|her|the|how)\b|\bwasn'?t (really )?happy with\b|\bdid(n'?t| not) like (my|his|her|the) (hair ?cut|cut)\b|\bdo not like my\b|\bdon'?t like my\b|\bbarely looks cut\b|\bgoat\b|\bno good hair|\bnot cut the way\b|\bwasn'?t cut the way\b|\bdid not fit\b|\buneven|\bnot even\b|\bisn'?t even\b|\bnot straight\b|\bisn'?t straight\b|\bcrooked|\blopsided|\bblend|\bchoppy|\bchopped|\bone side\b|\bboth sides\b|\bline ?up\b|\blining\b|\bhair ?line\b|\bmissed (a )?spots?\b|\bmissing spots\b|\bforgot to cut\b|\bleft hair\b|\bsteps? in\b|\bgaps?\b|\bbald spots?\b|\bsplotchy\b|\bpatch\b|\bclumps\b|\bsquaring\b|\bsymmetr|\bfade\b|\bdidn'?t (even )?cut the front\b|\btoo short\b|\bway (too )?short\b|\bbeyond short\b|\bso short\b|\bshorter th[ae]n\b|\bcut (off )?(way |far )?(more|too much)\b|\binches (shorter|off)\b|\bfull buzz\b|\bleft me bald\b|\bbelow my chin\b|\binexperienc|\bnot experienced\b|\bwasn'?t experienced\b|\bzero experience\b|\btraining\b|\btrainee|\bnot trained\b|\bpoorly trained\b|\bincompeten|\binept\b|\bcan'?t cut\b|\bcannot cut\b|\bnot (confident|skilled)\b|\bmust be new\b|\bback to school\b|\bcurly\b|\btextured\b|\bmen'?s hair\b|\bhair for men\b`) },
      { key: 'q_color', label: 'Technical – color', words: 'color, highlights, toner, dye, bleach, roots, blending of roots, brassy, orange, gray coverage',
        re: W(String.raw`\bcolou?r(ed|ing)?\b|\bhighlight|\blowlight|\btoner\b|\btuner\b|\bdye\b|\bbleach|\bgr[ae]ys?\b|\broots?\b|\bblonde|\bbrassy|\borange\b|\breddish\b|\bbalayage\b|\bfoils?\b`) },
      { key: 'q_wax', label: 'Technical – waxing', words: 'wax, waxing, eyebrows, brows, lip, wax burn',
        re: W(String.raw`\bwax|\beyebrows?\b|\bbrows?\b|\bupper lip\b`) },
      { key: 'q_shampoo', label: 'Technical – shampoo / blow-dry', words: 'shampoo, wash, water too hot/cold, blow-dry, blowout, style',
        re: W(String.raw`\bwash|\bshampoo|\bwater (was )?(too |so )?(hot|cold|freezing)\b|\b(hot|cold|freezing) water\b|\bblow ?(dry|out)|\bblowdry|\bcurl(ed|s|ing iron)\b|\bstyl(e|ing) (service|was)\b|\bupdo\b`) },
      { key: 'q_tools', label: 'Quality of tools / lack of proper tools', words: 'dull scissors or clippers, broken clippers, no guards, pulled/tugged hair, didn\'t have the right tools',
        re: W(String.raw`\bdull\b|\bclippers? (was |were )?(broken|dull|not working|died|pull)|\bbroken (clippers?|scissors|shears|equipment|chair|dryer)\b|\bno (clippers?|guards?|razor|trimmers?|straight razor)\b|\bdid(n'?t| not) have (a |the )?(right |proper |correct )?(clippers?|guards?|razor|trimmers?|tools|equipment|products?|color)\b|\b(kept|was|were) (pulling|tugging)\b|\btugg(ed|ing)\b|\bproper (tools|equipment)\b|\bold (clippers?|equipment|tools)\b`) },
      { key: 'q_rushed', label: 'Rushed service', words: 'rushed, hurried, 5/10 minutes, careless, sloppy, in a hurry, closing time',
        re: W(String.raw`\brush|\bhurried|\b(5|five|ten|10) minutes\b|\bcareless|\bsloppy|\bin a hurry to\b|\bclos(e|ing) (the store|early|time)\b|\bdidn'?t take (her|his|their) time\b`) },
      { key: 'q_listen', label: 'No consultation / didn\'t listen', words: 'didn\'t listen, didn\'t ask, no consultation, I asked for, specifically asked, without asking',
        re: W(String.raw`\bdid(n'?t| not) listen|\bnot listen|\bdid(n'?t| not) (heed|follow|ask)\b|\bwithout (asking|my permission)\b|\bexplicitly\b|\bspecifically asked\b|\bi asked (for|her|him|not)\b|\basked (her|him|them) not\b|\bargu|\bno less than\b|\bdidn'?t (even )?ask me\b|\bconsult|\bjust (asked for |wanted )?a trim\b|\bmore (hair )?than i (asked|wanted|requested)\b`) },
      { key: 'q_hurt', label: 'Burned / cut / hurt', words: 'burned (dryer, irons), nicked, bleeding, hurt, painful, rough, scratched, cut my ear',
        re: W(String.raw`\bburn(ed|t)?\b|\bnick(ed)?\b|\bbleed|\bblood|\bhurt|\bpainful|\bpain\b|\bforceful|\brough(ly)?\b|\bcut (me|my ear|my son)\b|\bscratch|\bstitch|\btop of (my|his|her) ear\b`) },
      { key: 'q_extras', label: 'Missed neck / beard / sideburns', words: 'neck not cleaned up, beard, sideburns, hair left on me',
        re: W(String.raw`\bside ?burns|\bneck\b|\bbeard|\bdidn'?t (clean|wipe|brush)|\bhair (all )?(over|on|down) (me|my)\b`) },
      { key: 'q_inconsistent', label: 'Inconsistent between stylists', words: 'depends who you get, hit or miss, inconsistent, luck of the draw, different every time',
        re: W(String.raw`\binconsisten|\bhit or miss\b|\bhit and miss\b|\bluck of the draw\b|\bdepends (on )?who\b|\bdifferent (every|each) time\b|\bnever the same\b|\bsome (of the )?(stylists|girls|ladies|barbers) (are|is)\b`) },
      { key: 'q_fix', label: 'Had to get it fixed', words: 'fix, redo, went to another salon/barber, grow it out',
        re: W(String.raw`\bfix(ed)?\b|\bredo\b|\bcorrect it\b|\banother (salon|place|barber)\b|\bregular place\b|\bgo back tomorrow\b|\bgrow back\b|\bgrow out\b|\bmonths before\b`) },
    ],
  },
  {
    key: 'hospitality', label: 'Hospitality', color: '#9B2E2E',
    buckets: [
      { key: 'h_rude', label: 'Stylist rude', words: 'rude, attitude, condescending, disrespectful, rolled eyes, nasty, yelled, impatient, unfriendly',
        re: W(String.raw`\brude|\battitudes?\b|\bcondescend|\barrogant|\bdisrespect|\brolling (her|his) eyes|\brolled (her|his) eyes|\beye roll|\bharsh|\bnasty|\bmean\b|\byell|\bscream|\bargued|\bimpatient|\birritated|\bdiscourteous|\bescalat|\bnot (very )?friendly\b|\bwasn'?t (very |that )?friendly\b|\bunfriendly|\bburden\b|\bdon'?t want your business\b|\bunprofessional|\bnot professional\b`) },
      { key: 'h_greet', label: 'No greeting / ignored on arrival', words: 'not greeted, no greeting, ignored, no eye contact, nobody said hello',
        re: W(String.raw`\bnot greeted\b|\bno greeting\b|\bnever greeted\b|\bdid(n'?t| not) (greet|acknowledge|say (hi|hello))\b|\backnowledg|\bignor|\beye contact\b|\bnobody said\b|\bnot a word\b|\bno hello\b`) },
      { key: 'h_walkin', label: 'Took walk-in before check-in', words: 'took a walk-in before me, I checked in online, someone who came after me, gave my spot away',
        re: W(String.raw`\bwalk[- ]?ins? (first|before|ahead)\b|\b(took|taking|took in) (a |the )?walk[- ]?ins?\b|\btook (someone|another (customer|person|client|guy|lady)|other (customers|people))|\b(called|chose|served|took in) someone else\b|\bsomeone else (was given|got|took) my\b|\bgave (away )?my (spot|time|appointment)\b|\bcame (in )?(later|after) (than )?(me|us)\b|\b(taken|called|cut|seated|served) (before|ahead of) (me|us)\b|\bbefore (me|us)\b[^.!?]{0,40}\b(check|walk|came)|\bfirst come\b|\bjumped\b|\bskipped (me|us|over)\b`) },
      { key: 'h_updates', label: 'No updates on wait time', words: 'no one told us the wait, no update, app/online wait time wrong, didn\'t let me know',
        re: W(String.raw`\bno (update|one told|body told)|\bnever (updated|said how long|told (me|us) (how long|the wait|it would))\b|\bdid(n'?t| not) (tell|let) (me|us) (know|how long)\b|\bwait ?time (said|says|showed|was wrong|on the app)|\bapp (said|says|showed)\b|\bonline (said|says|showed)\b|\bsaid (it would be|only) \d+\b|\bquoted (a |an )?\d+ ?(min|minute)`) },
      { key: 'h_dismissive', label: 'Dismissive attitude', words: 'dismissive, didn\'t care, couldn\'t be bothered, brushed me off, not interested, acted like I was a bother',
        re: W(String.raw`\bdismissive|\bdismissed\b|\bdid(n'?t| not) (seem to )?care\b|\bdon'?t care\b|\bcould(n'?t| not) care less\b|\bbrushed (me|us|it) off\b|\bcouldn'?t be bothered\b|\b(seemed|looked|was|least) bothered\b|\bnot interested\b|\bdisinterested\b|\bshrugged\b|\bacted like (i|we|it)\b`) },
      { key: 'h_towel', label: 'No hot towel', words: 'no hot towel, didn\'t get a towel',
        re: W(String.raw`\bhot towel|\btowel\b`) },
      { key: 'h_phone', label: 'Not answering phone', words: 'no one answers the phone, called several times, phone just rings, couldn\'t get through to book',
        re: W(String.raw`\banswer(ing|ed|s)? (the |their |my )?(phone|call)|\bnever answer|\bno one answer|\bnobody answer|\bcalled (\d+|several|multiple|many|a few|three|two) times\b|\bphone (just )?(rang|rings|ringing)\b|\bnever pick(ed|s)? up\b|\bdon'?t pick up\b|\bvoice ?mail\b|\bcouldn'?t get through\b`) },
      { key: 'h_kids', label: 'Not good with son / daughter', words: 'son, daughter, kid, child, toddler, first haircut, impatient with my kid, scared/crying',
        re: W(String.raw`\b(my|our) (son|daughter|kids?|child|children|boys?|girls?|toddler|grandson|granddaughter|little one)\b|\b(son|daughter|grandson|granddaughter)'?s\b|\b(\d|two|three|four|five|six|seven|eight|nine|ten)[- ]?(year|yr)[- ]?old\b|\bfirst hair ?cut\b|\bautis|\bspecial needs\b`) },
      { key: 'h_convo', label: 'Inappropriate conversation', words: 'inappropriate, politics, cursing/swearing, talked about personal life, complained about coworkers/boss',
        re: W(String.raw`\binappropriate(ly)? (comment|conversation|talk|remark|joke|question|things)|\btalking inappropriately\b|\bfelt inappropriate\b|\bpolitic|\breligio|\bcurs(e|ing)\b|\bcussing\b|\bswear|\bf[- ]?word|\bprofan|\bvulgar|\boffensive|\bracist|\bpersonal (life|problems|business|drama)\b|\bcomplain(ed|ing) about (her|his|their|the) (job|boss|coworkers?|manager|pay|life)\b|\btalked about (her|his|their) \w+\b|\bgossip`) },
      { key: 'h_chatting', label: 'Chatting / on phone instead of the client', words: 'on her phone, texting, talking to each other/coworkers, chatting, distracted',
        re: W(String.raw`\bon (her|his|their) (cell ?)?phones?\b|\btext(ing)? (on|while)\b|\bphone call\b|\btalking (to|with) (each other|the other|(her|his|their) (co-?workers|friends?))\b|\bchatting\b|\bdistracted\b|\bfacetim`) },
      { key: 'h_pushy', label: 'Pushed to buy product', words: 'pushy, pushed product, tried to sell me, upsell, sales pitch',
        re: W(String.raw`\bpushy\b|\bpush(ed|ing)? (product|me to buy|to buy|(the |their )?products?)\b|\btried to (sell|get me to buy)\b|\bupsell|\bsales pitch\b|\bhard sell\b|\bbuy (their |the |a )?(products?|shampoo)\b`) },
      { key: 'h_comm', label: 'No communication during the service', words: 'didn\'t say a word, didn\'t explain, no communication, silent the whole time',
        re: W(String.raw`\bno communication\b|\bdid(n'?t| not) (say a word|explain|tell me what|communicate)\b|\bnever (said a word|explained)\b|\bsilent\b|\bnot one word\b`) },
    ],
  },
  {
    key: 'convenience', label: 'Convenience', color: '#B5722F',
    buckets: [
      { key: 'c_wait', label: 'Wait time', words: 'wait, waited, over an hour, took forever, slow, sat there',
        re: W(String.raw`\bwait(ed|ing|s)?\b|\bover an hour\b|\b\d+ (hours|hrs)\b|\btook forever\b|\blong time\b|\bslow\b|\bsat there for\b`) },
      { key: 'c_late', label: 'Not open on time', words: 'not open on time, opened late, doors locked, no one there at opening',
        re: W(String.raw`\bopen(ed)? (on time|late)\b|\bnot open\b|\bwasn'?t open\b|\bdoors? (were |was )?locked\b|\bno one (was |is )?there\b|\bnobody (was )?there\b|\bno lights\b|\bsupposed to (be )?open\b`) },
      { key: 'c_early', label: 'Closed early', words: 'closed early, closed before posted hours, stopped taking customers, update your hours',
        re: W(String.raw`\bclosed early\b|\bclos(e|ing|ed) (before|ahead of|an hour|\d+ (min|minutes|hour))\b|\bclosed (when|at)\b|\bupdating your hours\b|\bupdate (your|the) hours\b|\bstopped taking\b|\bnot taking (any )?more\b|\bclocking out\b`) },
      { key: 'c_refused', label: 'Refused service', words: 'refused, wouldn\'t cut/do, won\'t do that, no time for, didn\'t carry the service',
        re: W(String.raw`\brefus|\bwouldn'?t (cut|do|wash|take)\b|\bwon'?t (cut|do)\b|\bnot going to do\b|\bdidn'?t have time\b|\bno time for\b|\bdidn'?t carry\b|\bdon'?t do (that|this|curly|braids)\b`) },
      { key: 'c_price', label: 'Pricing', words: 'expensive, overpriced, price, cost, gone up, not worth it',
        re: W(String.raw`\bexpensive|\boverpriced|\bprices?\b|\bcost\b|\bgone up\b|\bnot worth\b|\byou get what you pay\b|\boutrageous\b`) },
      { key: 'c_charges', label: 'Surprise charges / add-ons at checkout', words: 'charged extra, overcharged, add-on, refund, coupon not honored, paid $',
        re: W(String.raw`\bcharg|\bovercharg|\bextra \$|\banother \$|\badd[- ]?ons?\b|\brefund|\bdiscount\b|\bcoupon|\bpaid \$|\bpaid for\b|\brobbery\b|\bwaste(d)? (of )?(\$|money)|\bwasted \d`) },
      { key: 'c_stylist', label: 'Requested stylist not available', words: 'my usual/regular stylist not there or off, requested stylist, stylist left/no longer there',
        re: W(String.raw`\b(my|our) (usual|regular|favorite|normal) (stylist|barber|girl|lady|guy)\b|\brequest(ed)? (a |my |her|him|a specific)\b|\bwasn'?t available\b|\bnot available\b|\bno longer (works|there)\b|\bleft for the day\b|\b(she|he) (was|wasn'?t) (off|there|working)\b|\bi miss\b|\bwhat happened to (her|him|them)\b|\b(her|his) last day\b|\bpushed (her|him) out\b|\bwas removed\b`) },
      { key: 'c_cash', label: 'Cash only / payment trouble', words: 'cash only, only takes cash, card machine down, couldn\'t pay with card',
        re: W(String.raw`\bcash only\b|\bonly (take|takes|accept|accepts|took) cash\b|\bcard (machine|reader|system) (was |is )?(down|broken|not working)\b|\b(didn'?t|don'?t|wouldn'?t) (take|accept) (my )?(card|credit|debit|apple pay)\b|\bcredit card\b|\bdebit card\b`) },
      { key: 'c_receipt', label: 'No receipt', words: 'no receipt, didn\'t give a receipt',
        re: W(String.raw`\breceipt`) },
      { key: 'c_match', label: 'Service doesn\'t match request', words: 'not what I asked for, different from the picture/photo, didn\'t match, wrong service',
        re: W(String.raw`\bnot what i (asked|wanted|requested)|\bdifferent (than|from) (what|the)\b|\bpictures?\b|\bphotos?\b|\breference\b|\bdid(n'?t| not) match\b|\bnothing like\b|\bwrong (service|cut|style|color)\b|\bnot cut the way\b|\bwasn'?t cut the way\b`) },
      { key: 'c_appt', label: 'Appointment / check-in not honored', words: 'appointment, booked, checked in online, check-in time meant nothing, scheduled, the app, wait list',
        re: W(String.raw`\bappointment|\bappt\b|\bbooked\b|\bbook(ed)? online\b|\bchecked? ?in online\b|\bonline check|\bcheck[- ]?in (time|means|meant)\b|\bscheduled\b|\bwait ?list\b|\bthe app\b|\bwalk[- ]?ins? (if|only|are)\b`) },
      { key: 'c_booking', label: 'Booking errors (not in the system)', words: 'appointment not in the system, booked but no record, double-booked, app glitch',
        re: W(String.raw`\bnot in (the|their) (system|computer|book)\b|\bno record\b|\bcould(n'?t| not) find (my|our|the) (appointment|check|name|booking)\b|\b(online )?check[- ]?in (didn'?t|did not|wasn'?t|was not) (work|go through|there)\b|\b(app|website|online) (lost|didn'?t|wasn'?t|was wrong|glitch)|\bbooked (online )?(but|and they)\b|\bappointment (wasn'?t|was not|didn'?t) (there|show|in)\b|\bdouble[- ]?booked\b|\bglitch`) },
      { key: 'c_staffing', label: 'Understaffed / too many clients at once', words: 'understaffed, only one stylist, short-staffed, taking several clients at the same time',
        re: W(String.raw`\bunderstaff|\bshort[- ]staff|\bonly (one|1) (stylist|person|guy|lady|girl|barber|employee)\b|\b(was|is) the only one\b|\bonly person working\b|\bjust (one|1) (stylist|person|guy)\b|\b(store|salon|shop) alone\b|\bhire (another|more)\b|\btoo few\b|\b(two|2|three|3|multiple|several) (clients|customers|people) at (once|the same time)\b|\bback and forth between\b`) },
    ],
  },
  {
    key: 'atmosphere', label: 'Atmosphere', color: '#5A6B80',
    buckets: [
      { key: 'a_hair', label: 'Hair not cleaned up', words: 'hair all over the floor/chairs, didn\'t sweep, cut hair everywhere',
        re: W(String.raw`\bcut hairs\b|\bhair (all )?(over|on) the (floor|chairs?|station|counter)\b|\bhair everywhere\b|\bfloor\b|\bsweep|\bswept\b`) },
      { key: 'a_appearance', label: 'Salon appearance', words: 'dirty, filthy, messy, run down, outdated, cluttered, gross, decor',
        re: W(String.raw`\bdirty|\bfilthy|\bunclean|\bgross\b|\b(atmosphere|environment|place|salon|store|shop) (is|was) (awful|terrible|bad|horrible|depressing|chaotic|a mess|messy|run[- ]down)\b|\bdecor\b|\bcluttered|\bdisorganized|\brun[- ]down\b|\boutdated|\buncomfortable (chair|place|salon)\b|\bshabby\b|\bstained\b`) },
      { key: 'a_unsanitary', label: 'Unsanitary tools / hygiene', words: 'didn\'t clean combs/clippers, used on another client, not sanitized, lice',
        re: W(String.raw`\bsanit|\bdisinfect|\bbarbicide\b|\bused on another client\b|\bnot (been )?cleaned\b|\bdirty (combs?|clippers?|tools|brush|cape|towel)\b|\blice\b|\bunsanitary|\bunhygienic`) },
      { key: 'a_music', label: 'Music choice', words: 'music, loud music, radio, songs, TV',
        re: W(String.raw`\bmusic\b|\bradio\b|\bsongs?\b|\blyrics\b|\bthe tv\b`) },
      { key: 'a_temp', label: 'Salon too cold or hot', words: 'too hot, too cold, freezing, no heat, no AC, sweating',
        re: W(String.raw`\btoo (hot|cold|warm|chilly)\b|\bfreezing\b|\bno (heat|air|ac|a\/c|air conditioning)\b|\bsweating\b|\bsweltering\b|\bair condition`) },
      { key: 'a_stylist', label: 'Stylist hygiene or appearance', words: 'smelled, body odor, bad breath, hygiene, dirty hands/clothes, unkempt',
        re: W(String.raw`\bhygiene\b|\bsmell(ed|s)? (like|bad|awful|terrible)\b|\bbody odou?r\b|\bbad breath\b|\b(her|his) breath\b|\bdirty (hands|nails|clothes|uniform)\b|\bunkempt\b|\bdressed\b|\bstinks?\b`) },
      { key: 'a_smoke', label: 'Cigarette smoke smell', words: 'smoke, cigarette, smelled like smoke, vape, weed',
        re: W(String.raw`\bsmok(e|ed|ing|er)\b|\bcigarette|\bvap(e|ing)\b|\bweed\b|\bmarijuana\b`) },
      { key: 'a_clients', label: 'Other customers\' behavior', words: 'other customers loud/rude, another client, people in the waiting area',
        re: W(String.raw`\b(other|another) (customers?|clients?|people|guy|lady|woman|man) (was|were|kept|started|being)\b|\bloud (customers?|people|kids)\b|\bwaiting area (was|were)\b`) },
    ],
  },
  {
    key: 'mgmt', label: 'Management & Follow-up', color: '#1F3A63',
    buckets: [
      { key: 'mgmt_mgr', label: 'Manager / management', words: 'manager, management, corporate, owner',
        re: W(String.raw`\bmanager\b|\bmanagement\b|\bmismanage|\bcorporate\b|\bowners?\b`) },
      { key: 'mgmt_follow', label: 'No follow-up / not resolved', words: 'never heard back, no response, did nothing, no apology',
        re: W(String.raw`\bnever heard\b|\bno (follow[- ]?up|response|call back)\b|\bnever (called|got back|responded)\b|\bdid nothing\b|\bdidn'?t do anything\b|\bno apology\b|\bnever apologi|\bnever even sorry\b`) },
      { key: 'mgmt_messages', label: 'Texts / emails / not a customer', words: 'getting texts/emails, never been there, spam, stop texting',
        re: W(String.raw`\b(getting|receiving|keep getting) (messages|texts|emails)\b|\bdon'?t go here\b|\bdid(n'?t| not) go there\b|\bnever been (here|there)\b|\bspam\b|\bstop (texting|emailing)\b|\bthis number\b|\bnot in my area\b|\bnever signed up\b|\bbilled yourself\b`) },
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

// The trigger language for every bucket, for Tilly, one line per group.
export function bucketLegendLines() {
  return REVIEW_GROUPS.filter(g => g.key !== 'other').map(g =>
    `${g.label}: ${g.buckets.map(b => `${b.label} [${b.words}]`).join('; ')}`);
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
