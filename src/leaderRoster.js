// One-time input: District Leader / Area Supervisor roster from Book5.xlsx.
// Matched to stores by store CODE (not name), since the same store can be
// labeled slightly differently between reports (e.g. "King of Prussia" here
// vs "KOP" in this file, or "Broadcasting" vs "Broadcasting Sq") — the code
// itself (e.g. 80108) is what's actually reliable across both files.
// Update this list and redeploy if leadership or store assignments change.

export const LEADER_ROSTER_SECTIONS = [
  {
    role: "District Leaders",
    leaders: [
      { name: "Amber Vines", storeCodes: ["80591", "81142", "80618", "80694", "81516", "80180"] }, // 81516 Enola, 80180 Harrisburg added 2026-12-15 (were Laura Kenney's)
      { name: "Katie Ingram", storeCodes: ["82025", "82267", "80212", "81038", "8844", "81772"] },
      { name: "Lia Koutsikos", storeCodes: ["80577", "82993", "8150", "82183"] }, // org chart Dec 2026: 82183 Ephrata added, 80651 Shillington moved to Jen Urieta
      { name: "Lisa Hair", storeCodes: ["80948", "80147", "81673", "82818", "80667", "80719"] },
      { name: "Nicole Klink", storeCodes: ["80554", "80756", "8900", "80711", "81098"] }, // 81098 West Lawn added 2026-12-20 (was Laura Kenney's)
    ],
  },
  {
    role: "Area Supervisors",
    leaders: [
      { name: "Allie Clifford", storeCodes: ["82734", "80108", "81475", "80095", "80952"] },
      { name: "Brandy DiGiacomo", storeCodes: ["81416", "89080", "82262", "81696"] }, // 81696 West Chester added 2026-12-04
      // Christina Nole left 2026-12-09: removed. Her stores 80185 and 82179
      // show as "Unassigned" until a new leader is named.
      { name: "Erik Petner", storeCodes: ["80661", "81092", "8919"] },
      { name: "Jen Urieta", storeCodes: ["80014", "80651"] }, // "Jen U" on the Dec 2026 org chart: Sinking Spring, Shillington
      { name: "Jennifer Sutton", storeCodes: ["81729", "80684", "80354", "80358"] },
      { name: "Julie Beauzier", storeCodes: ["80306", "80873", "82831"] },
      { name: "Kate Phillips", storeCodes: ["82223", "82264"] },
      { name: "Katie Stout", storeCodes: ["81795", "81219", "81036"] },
      { name: "Laura Guth (GF)", storeCodes: ["80417", "8961"] },
      { name: "LouAnne Costanzo (GF)", storeCodes: ["80793", "82817", "82265"] },
    ],
  },
];

const storeCodeToLeader = {};
LEADER_ROSTER_SECTIONS.forEach(sec => {
  sec.leaders.forEach(l => {
    l.storeCodes.forEach(code => {
      storeCodeToLeader[code] = { leaderName: l.name, role: sec.role };
    });
  });
});

export function getLeaderForStoreCode(code) {
  return code != null ? storeCodeToLeader[String(code)] || null : null;
}

// Who reports to whom, from the December 2026 org chart. Everyone in the roster
// above sees their own stores plus every store of everyone below them, at any
// depth (Katie Ingram -> LouAnne -> Kate). This is on top of the store_codes on
// their `employees` row, which a roster upload rewrites, and is applied on the
// server for every request (serverAuth.js withExtraStores), so when a store or a
// person moves, only this file changes. It never takes a store away.
// Patti Smith isn't listed: she uses the Leadership login, which sees everything.
export const DIRECT_REPORTS = {
  "Lisa Hair": ["Jennifer Sutton", "Erik Petner"],
  "Katie Ingram": ["Allie Clifford", "Brandy DiGiacomo", "LouAnne Costanzo (GF)"],
  "LouAnne Costanzo (GF)": ["Kate Phillips"],
  "Lia Koutsikos": ["Julie Beauzier", "Katie Stout", "Jen Urieta"],
};

// Logins whose name isn't the roster's name for the same person.
const LOGIN_NAMES = {
  "Evangelia Koutsikos": "Lia Koutsikos",
  "Alexandra Clifford-McGinnis": "Allie Clifford",
  "Julianne Beauzier": "Julie Beauzier",
  "Katelyn Phillips": "Kate Phillips",
};

// Letters only: "LouAnne Costanzo (GF)" and "Lou Anne Costanzo" both become
// "louannecostanzo", and "Katie \r\nIngram" (some logins were imported with a
// line break in the name) becomes "katieingram".
function personKey(name) {
  return String(name || '').replace(/\(.*?\)/g, '').toLowerCase().replace(/[^a-z]/g, '');
}

const leaderByKey = {};
LEADER_ROSTER_SECTIONS.forEach(sec => sec.leaders.forEach(l => { leaderByKey[personKey(l.name)] = l; }));
Object.entries(LOGIN_NAMES).forEach(([login, name]) => { leaderByKey[personKey(login)] = leaderByKey[personKey(name)]; });

// A leader's own roster stores plus those of everyone below them. [] for
// anyone who isn't in the roster.
export function extraStoreCodesFor(name) {
  const codes = new Set();
  const seen = new Set();
  const visit = leader => {
    if (!leader || seen.has(leader.name)) return;
    seen.add(leader.name);
    leader.storeCodes.forEach(c => codes.add(c));
    (DIRECT_REPORTS[leader.name] || []).forEach(n => visit(leaderByKey[personKey(n)]));
  };
  visit(leaderByKey[personKey(name)]);
  return [...codes];
}
