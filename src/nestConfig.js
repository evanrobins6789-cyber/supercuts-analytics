// Tillie's Nest (points shop). User, 2027-01-01: 1 point = $1, and only
// leadership sees the page for now. While NEST_OPEN is false the tab is hidden
// from everyone else, the page shows a sample balance, and the server refuses
// to redeem (api/points.js). To open it to everyone, set it to true.
export const NEST_OPEN = false;
export const nestVisible = role => NEST_OPEN || role === 'owner';

// Shown in the preview until leadership saves rewards in Setup > Rewards, which
// has a button to add these to the real list. A starting point to edit (user
// asked for $10 for 10 points and some gift cards).
export const STARTER_REWARDS = ['Cash', 'Amazon gift card', 'Visa gift card', 'Target gift card', 'Dunkin’ gift card']
  .flatMap(name => [10, 25, 50].map(cost => ({ id: `starter-${name}-${cost}`, name, cost, description: '', stock: null, active: true })));

// Rewards that share a name are one card with an amount button each: three
// "Amazon gift card" rows at 10, 25 and 50 points make one card.
export function groupRewards(rewards) {
  const cards = new Map();
  (rewards || []).forEach(r => {
    const key = r.name.trim().toLowerCase();
    if (!cards.has(key)) cards.set(key, { name: r.name.trim(), description: '', options: [] });
    const c = cards.get(key);
    if (!c.description && r.description) c.description = r.description;
    c.options.push(r);
  });
  const sections = [{ key: 'cash', title: '💵 Cash', cards: [] }, { key: 'gift', title: '🎁 Gift cards', cards: [] }, { key: 'more', title: '✨ More rewards', cards: [] }];
  [...cards.values()].forEach(c => {
    c.options.sort((a, b) => a.cost - b.cost);
    sections[/\bcash\b/i.test(c.name) ? 0 : /gift card/i.test(c.name) ? 1 : 2].cards.push(c);
  });
  sections.forEach(s => s.cards.sort((a, b) => a.name.localeCompare(b.name)));
  return sections.filter(s => s.cards.length);
}
