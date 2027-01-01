import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/sim/world.js';
import { SCENARIOS, RES, RES_NAMES, DAY } from '../src/sim/data.js';
import { place, byId } from '../src/sim/buildings.js';
import { setAccepts } from '../src/sim/stores.js';
import { addVillager } from '../src/sim/villagers.js';
import { short, goodsBar, storePanel, moodPanel, moodWhy, goalsPanel } from '../src/ui/panels.js';
import { findSpot } from './bot.js';

const count = (s, re) => (s.match(re) || []).length;
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('numbers stay short', () => {
  assert.deepEqual([0, 999, 1000, 1240, 9990, 12600].map(short), ['0', '999', '1k', '1.2k', '9.9k', '12k']);
});

test('the shelf shows every good, even at zero, and the food total', () => {
  const w = createWorld('first');
  for (const k of RES) w.stock[k] = 0;
  const html = goodsBar(w);
  for (const k of RES) assert.ok(html.includes(`aria-label="${RES_NAMES[k]} 0"`), k);
  assert.ok(html.includes('aria-label="All food 0"'));
  Object.assign(w.stock, { fish: 61, berries: 28, bread: 45 });
  assert.ok(goodsBar(w).includes('aria-label="All food 134"'));
});

test('logs warn from autumn, not in summer', () => {
  const w = createWorld('first'), low = () => /class="good low"[^>]*aria-label="Logs 5"/.test(goodsBar(w));
  w.stock.logs = 5;
  w.day = 6; w.time = DAY * 6.5;
  assert.equal(low(), false);
  w.day = 11; w.time = DAY * 11.5;
  assert.equal(low(), true);
});

test('a storehouse has a switch per good, the hall has none', () => {
  const w = createWorld('first'), s = findSpot(w, 'storehouse');
  const b = place(w, 'storehouse', s.x, s.z, s.rot, { free: true, built: true });
  setAccepts(b, ['fish'], false);
  const html = storePanel(b);
  assert.equal(count(html, /data-good=/g), 7);
  assert.equal(count(html, /aria-pressed="false"/g), 1);
  assert.equal(count(html, /data-only=/g), 3);
  const hall = storePanel(byId(w, w.hall));
  assert.equal(count(hall, /<button/g), 0);
  assert.ok(hall.includes('Accepts everything'));
});

test('goals show the chapter, live counts and only the names ahead', () => {
  const w = createWorld('first');
  w.chapter = 1;
  while (w.villagers.length < 7) addVillager(w, 30, 30);
  const t = text(goalsPanel(w));
  assert.ok(t.includes('Chapter 2 of 5: First Winter'));
  assert.ok(t.includes('Grow to 10 villagers 7/10'));
  assert.ok(!/first winter [0-9]/.test(t), 'nothing to count for one winter');
  assert.ok(t.includes('Hamlet'));
  assert.ok(!t.includes('Sawmill'));
  w.chapter = SCENARIOS.first.chapters.length;
  assert.ok(text(goalsPanel(w)).includes('Every chapter complete'));
  assert.equal(text(goalsPanel(createWorld('free'))), 'Free Settlement No goals. Build what you like.');
});

test('happiness says where it is heading and why', () => {
  const w = createWorld('first');
  w.happiness = 54;
  w.villagers.forEach((v, i) => Object.assign(v, { home: w.hall, job: i ? 1 : 0, hunger: 80, meals: ['fish', 'berries'] }));
  const t = text(moodPanel(w)); // 50 + 12 + 8 + 6 + 5/6 of 4
  assert.ok(t.startsWith('Happiness 54%, rising towards 79%'), t);
  assert.ok(t.includes('Homes +12'));
  assert.ok(t.includes('1 has no job'));
  const v = w.villagers[0];
  v.home = 0;
  const why = text(moodWhy(w, v));
  assert.ok(why.includes('Home −18 no bed of their own'), why);
  assert.ok(why.includes('falling towards 46%'), why);
});

test('a happiness goal says when it needs more people', () => {
  const w = createWorld('first');
  w.chapter = 3; w.happiness = 85;
  assert.ok(text(goalsPanel(w)).includes('Reach 70% happiness needs 8 villagers'));
  while (w.villagers.length < 8) addVillager(w, 30, 30);
  w.happiness = 61;
  assert.ok(text(goalsPanel(w)).includes('Reach 70% happiness 61% of 70%'));
});
