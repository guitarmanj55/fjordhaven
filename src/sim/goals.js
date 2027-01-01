// Goal chapters: one opens at a time, but any goal counts as soon as it is met and stays done.
import { N, SCENARIOS, FOOD_GOODS } from './data.js';
import { foodTotal } from './world.js';

const ROAD = 0.7; // wear at which a trail is cobbled
export const HAPPY_PEOPLE = 8; // happiness goals need at least this many villagers

const HAVE = {
  pop: w => w.villagers.length,
  survive: w => (w.villagers.length ? w.winters : 0),
  built: (w, g) => (g.kinds.some(k => w.everBuilt[k]) ? 1 : 0),
  count: (w, g) => w.buildings.filter(b => b.built && b.kind === g.k).length,
  stock: (w, g) => w.stock[g.k],
  food: w => foodTotal(w),
  happy: (w, g) => Math.min(g.n - 1, Math.floor(w.happiness)), // never looks finished before it is
  variety: w => FOOD_GOODS.filter(k => w.stock[k] > 0).length,
  road: w => { let n = 0; for (let i = 0; i < N * N; i++) if (w.wear[i] > ROAD) n++; return n; },
};

export function goalProgress(w, g) {
  const need = g.n || 1;
  return { have: w.done[g.id] ? need : Math.min(need, HAVE[g.type](w, g)), need };
}

const isMet = (w, g) => (g.type === 'happy' ? w.villagers.length >= HAPPY_PEOPLE && w.happiness >= g.n : HAVE[g.type](w, g) >= (g.n || 1));

export function checkGoals(w, { quiet = false } = {}) {
  const { chapters, winAfter } = SCENARIOS[w.scenario];
  const tell = e => { if (!quiet) w.events.push(e); };
  for (const ch of chapters) for (const g of ch.goals) {
    if (w.done[g.id] || !isMet(w, g)) continue;
    w.done[g.id] = true;
    if (!quiet) w.msg(`Goal reached: ${g.text}.`, 'goal');
    tell({ e: 'goal', id: g.id });
  }
  while (w.chapter < chapters.length && chapters[w.chapter].goals.every(g => w.done[g.id])) {
    const { name } = chapters[w.chapter++], last = w.chapter === chapters.length;
    tell({ e: 'chapter', name, next: last ? '' : chapters[w.chapter].name, last });
  }
  if (chapters.length && !w.won && w.chapter >= winAfter) { w.won = true; tell({ e: 'won' }); }
}
