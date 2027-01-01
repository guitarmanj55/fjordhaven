// The goods shelf and the store, happiness and goals panels, as HTML made from the world.
// No DOM here, so the tests can read what the player would see. main.js puts it on screen and handles taps.
import { RES, RES_NAMES, FOOD_GOODS, SCENARIOS } from '../sim/data.js';
import { calendar, foodTotal, pop } from '../sim/world.js';
import { villageMood, moodParts, moodTarget, trendOf, BEST } from '../sim/mood.js';
import { goalProgress, HAPPY_PEOPLE } from '../sim/goals.js';

export const RES_ICON = { logs: '🪵', planks: '🪚', stone: '🪨', grain: '🌾', fish: '🐟', berries: '🫐', bread: '🍞' };

// Room for four characters: 999, 1.2k, 12k.
export const short = n => (n < 1000 ? `${n}` : n < 10000 ? `${Math.floor(n / 100) / 10}k` : `${Math.floor(n / 1000)}k`);

// ---- goods ----
export function goodsBar(w) {
  const food = foodTotal(w), low = { logs: calendar(w).season >= 2 && w.stock.logs < 6, food: food < pop(w) * 2 };
  const cell = (k, icon, n, name) => `<span class="good${FOOD_GOODS.includes(k) ? ' fd' : ''}${k === 'food' ? ' fd sum' : ''}${low[k] ? ' low' : ''}" role="img" aria-label="${name} ${n}"><i>${icon}</i><b>${short(n)}</b></span>`;
  return RES.filter(k => !FOOD_GOODS.includes(k)).concat(FOOD_GOODS).map(k => cell(k, RES_ICON[k], w.stock[k], RES_NAMES[k])).join('') + cell('food', 'food', food, 'All food');
}

export function storePanel(b) {
  const held = RES.reduce((n, k) => n + b.goods[k], 0), hall = b.kind === 'hall';
  const crate = k => {
    const inner = `<span class="ci">${RES_ICON[k]}</span> <b>${short(b.goods[k])}</b><br><small>${b.accepts[k] ? '' : '✕ '}${RES_NAMES[k]}</small>`;
    return hall ? `<div class="crate on">${inner}</div>`
      : `<button type="button" class="crate${b.accepts[k] ? ' on' : ''}" data-good="${k}" aria-pressed="${b.accepts[k]}" aria-label="Accept ${RES_NAMES[k].toLowerCase()}, holds ${b.goods[k]}">${inner}</button>`;
  };
  return `<div class="sub">Holds ${held} goods. ${hall ? 'Accepts everything.' : 'Tap a crate to accept or refuse it.'}</div>
    <div class="crates">${RES.map(crate).join('')}</div>`
    + (hall ? '' : '<div class="row thirds"><button type="button" class="sm" data-only="all">All</button><button type="button" class="sm" data-only="food">Food only</button><button type="button" class="sm" data-only="materials">Materials only</button></div>');
}

// ---- happiness ----
const TOWARDS = { rising: n => `, rising towards ${n}%`, falling: n => `, falling towards ${n}%`, steady: () => ', steady' };
const signed = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function reasonBars(parts) {
  return parts.filter(p => p.id !== 'base').map(p => {
    const width = p.value >= 0 ? (p.value / BEST[p.id]) * 100 : Math.min(100, -p.value * 4);
    return `<div class="reason"><span>${p.label}</span><div class="bar${p.value < 0 ? ' bad' : ' joy'}"><i style="width:${Math.round(width)}%"></i></div><b>${signed(p.value)}</b>${p.note ? `<small>${p.note}</small>` : ''}</div>`;
  }).join('') + `<div class="sub base">Everyone starts at ${parts.find(p => p.id === 'base')?.value ?? 50}. These add to it or take away.</div>`;
}

export function moodPanel(w) {
  const m = villageMood(w);
  return `<h3>Happiness ${m.now}%${TOWARDS[m.trend](m.target)}</h3>${reasonBars(m.parts)}`;
}

export function moodWhy(w, v) {
  const parts = moodParts(w, v, calendar(w)), target = moodTarget(parts), now = Math.round(v.joy);
  const kinds = 3 - Math.min(3, new Set(v.meals).size);
  const note = {
    home: p => (p.value < 0 ? 'no bed of their own' : ''),
    food: p => (p.value < 0 ? 'hungry' : ''),
    meals: () => (kinds ? `${kinds} more ${kinds === 1 ? 'kind' : 'kinds'} of food would help` : ''),
    warmth: p => (p.value < 0 ? 'cold' : ''),
    work: p => (p.value ? '' : 'no job'),
    pole: p => (p.value ? '' : 'lives too far from one'),
  };
  return `<div class="sub">Mood ${now}%${TOWARDS[trendOf(now, target)](target)}</div>`
    + reasonBars(parts.map(p => ({ ...p, label: p.id === 'home' ? 'Home' : p.label, note: note[p.id]?.(p) })));
}

// ---- goals ----
export function goalsPanel(w) {
  const sc = SCENARIOS[w.scenario], all = sc.chapters, now = all[w.chapter];
  if (!all.length) return `<h3>${sc.name}</h3><div class="g">No goals. Build what you like.</div>`;
  const stop = (ch, k) => `<li class="${k < w.chapter ? 'done' : k === w.chapter ? 'now' : ''}"${k === w.chapter ? ' aria-current="step"' : ''}>${ch.name}</li>`;
  const line = g => {
    const { have, need } = goalProgress(w, g), done = !!w.done[g.id];
    const count = done ? '✔ done' : need === 1 ? '' : g.type === 'happy' ? (pop(w) < HAPPY_PEOPLE ? `needs ${HAPPY_PEOPLE} villagers` : `${have}% of ${need}%`) : `${have}/${need}`;
    return `<div class="g${done ? ' done' : ''}"><span>${g.text}</span><span>${count}</span><div class="bar"><i style="width:${Math.round((have / need) * 100)}%"></i></div></div>`;
  };
  return `<ol class="trail">${all.map(stop).join('')}</ol>`
    + (now ? `<h3>Chapter ${w.chapter + 1} of ${all.length}: ${now.name}</h3>${now.goals.map(line).join('')}` : '<h3>Every chapter complete</h3><div class="g">The village is yours to enjoy.</div>');
}
