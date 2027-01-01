// Why villagers feel as they do. The same reasons set their mood and fill the happiness panel.
import { BUILDINGS, MOOD } from './data.js';
import { calendar } from './world.js';

const LABELS = { base: 'Everyone starts at', home: 'Homes', food: 'Well fed', meals: 'Varied meals', warmth: 'Warmth', work: 'Work', pole: 'Midsummer Pole' };
// the most each reason can add, for the bars
export const BEST = { home: MOOD.home, food: MOOD.fed, meals: MOOD.meals[2], warmth: MOOD.warm, work: MOOD.work, pole: BUILDINGS.pole.joy };

const mealKinds = v => new Set(v.meals).size;
const homeOf = (w, v) => w.buildings.find(b => b.id === (v.home || w.hall));
const nearPole = (w, v) => {
  const home = homeOf(w, v);
  return w.buildings.some(b => b.kind === 'pole' && b.built && Math.hypot(b.x - home.x, b.z - home.z) <= BUILDINGS.pole.radius);
};

export function moodParts(w, v, c) {
  const parts = [], add = (id, value) => parts.push({ id, label: LABELS[id], value });
  add('base', MOOD.base);
  add('home', v.home ? MOOD.home : MOOD.noHome);
  add('food', v.hunger > 30 ? MOOD.fed : v.hunger > 10 ? MOOD.hungry : MOOD.starving);
  add('meals', MOOD.meals[Math.min(3, Math.max(1, mealKinds(v))) - 1]);
  if (c.season === 3 || v.warmth < 100) add('warmth', v.warmth > 50 ? MOOD.warm : v.warmth > 15 ? MOOD.chilly : MOOD.freezing);
  add('work', v.job ? MOOD.work : 0);
  add('pole', nearPole(w, v) ? BUILDINGS.pole.joy : 0);
  // mood stops at 0 and 100: take what goes past off the biggest reason, so the lines always add up
  const sum = parts.reduce((n, p) => n + p.value, 0), over = sum - Math.max(0, Math.min(100, sum));
  if (over) parts.slice(1).reduce((a, b) => (Math.sign(over) * b.value >= Math.sign(over) * a.value ? b : a)).value -= over;
  return parts;
}

export const moodTarget = parts => parts.reduce((n, p) => n + p.value, 0);

export const trendOf = (now, target) => (Math.abs(target - now) < 2 ? 'steady' : target > now ? 'rising' : 'falling');

// Whole numbers that still add up to the rounded total (largest remainder).
function roundTogether(values) {
  const out = values.map(Math.floor);
  let left = Math.round(values.reduce((a, b) => a + b, 0)) - out.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (left-- <= 0) break; out[i]++; }
  return out;
}

const count = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : '');

export function villageMood(w) {
  const people = w.villagers.filter(v => !v.leaving), n = people.length;
  if (!n) return { now: 0, target: 0, trend: 'steady', parts: [] };
  const c = w.cal || calendar(w), all = people.map(v => moodParts(w, v, c));
  const ids = Object.keys(LABELS).filter(id => all.some(ps => ps.some(p => p.id === id)));
  const valOf = (ps, id) => ps.find(p => p.id === id)?.value ?? 0;
  const values = roundTogether(ids.map(id => all.reduce((s, ps) => s + valOf(ps, id), 0) / n));
  const many = f => all.filter(f).length;
  const missing = 3 - Math.round(people.reduce((s, v) => s + Math.min(3, mealKinds(v)), 0) / n);
  const far = many(ps => !valOf(ps, 'pole'));
  const notes = {
    base: '',
    home: count(many(ps => valOf(ps, 'home') < 0), 'has no bed', 'have no bed'),
    food: count(many(ps => valOf(ps, 'food') < 0), 'is hungry', 'are hungry'),
    meals: missing > 0 ? `${missing} more ${missing === 1 ? 'kind' : 'kinds'} of food would help` : '',
    warmth: count(many(ps => valOf(ps, 'warmth') < 0), 'is cold', 'are cold'),
    work: count(many(ps => !valOf(ps, 'work')), 'has no job', 'have no job'),
    pole: far === n ? 'nobody lives near one' : count(far, 'lives too far from one', 'live too far from one'),
  };
  const now = Math.round(w.happiness); // the same number the top bar shows
  const target = values.reduce((a, b) => a + b, 0);
  return { now, target, trend: trendOf(now, target), parts: ids.map((id, i) => ({ id, label: LABELS[id], value: values[i], note: notes[id] })) };
}
