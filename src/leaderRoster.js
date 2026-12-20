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
      { name: "Lia Koutsikos", storeCodes: ["80577", "82993", "80651", "8150"] },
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

// Extra store access on top of a login's own stores (the store_codes on their
// `employees` row, which a roster upload rewrites). Keyed by the leader's name;
// `alsoSeesStoresOf` lists other leaders above whose stores they also get, so it
// follows the roster if those stores change. Applied on the server
// (serverAuth.js withExtraStores) for every request, so it survives re-uploads.
// User, 2026-12-04: Katie Ingram also sees LouAnne's and Kate's stores;
// LouAnne also sees Kate's (Bear, Middletown). Nobody loses stores.
// Later 2026-12-04: Katie Ingram also sees Brandy's stores. Brandy is listed
// with her own stores so the new West Chester (81696) reaches her login
// before a roster upload adds it to her employees row.
// 2026-12-15: Amber Vines took over Enola and Harrisburg. Listed with her own
// stores so they reach her login before a roster upload adds them.
// 2026-12-20: Nicole Klink took over West Lawn (81098), same treatment.
const EXTRA_STORE_ACCESS = [
  { name: "Amber Vines", alsoSeesStoresOf: ["Amber Vines"] },
  { name: "Katie Ingram", alsoSeesStoresOf: ["LouAnne Costanzo (GF)", "Kate Phillips", "Brandy DiGiacomo", "Allie Clifford"] },
  { name: "LouAnne Costanzo (GF)", alsoSeesStoresOf: ["Kate Phillips"] },
  { name: "Brandy DiGiacomo", alsoSeesStoresOf: ["Brandy DiGiacomo"] },
  { name: "Nicole Klink", alsoSeesStoresOf: ["Nicole Klink"] },
];

// "LouAnne Costanzo (GF)" / "Louanne  Costanzo" → "louanne costanzo"
function personKey(name) {
  return String(name || '').replace(/\(.*?\)/g, ' ').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
}

const leaderStoresByKey = {};
LEADER_ROSTER_SECTIONS.forEach(sec => sec.leaders.forEach(l => { leaderStoresByKey[personKey(l.name)] = l.storeCodes; }));

export function extraStoreCodesFor(name) {
  const key = personKey(name);
  const entry = EXTRA_STORE_ACCESS.find(e => personKey(e.name) === key);
  if (!entry) return [];
  return entry.alsoSeesStoresOf.flatMap(n => leaderStoresByKey[personKey(n)] || []);
}
