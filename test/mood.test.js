import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, calendar } from '../src/sim/world.js';
import { DAY, STEP } from '../src/sim/data.js';
import { place, byId } from '../src/sim/buildings.js';
import { villagerSecond } from '../src/sim/villagers.js';
import { moodParts, moodTarget, villageMood } from '../src/sim/mood.js';
import { botTick, findSpot } from './bot.js';

const summer = { season: 1 }, winter = { season: 3 };

test("a settled villager's reasons add up", () => {
  const w = createWorld('first'), v = w.villagers[0];
  const put = kind => { const s = findSpot(w, kind); return place(w, kind, s.x, s.z, s.rot, { free: true, built: true }); };
  const home = put('cottage');
  w.buildings.push({ ...put('pole'), id: 9999, x: home.x, z: home.z });
  Object.assign(v, { home: home.id, job: 1, hunger: 80, warmth: 100, meals: ['fish', 'bread', 'berries', 'fish'] });
  const parts = moodParts(w, v, summer);
  assert.deepEqual(parts.map(p => p.value), [50, 12, 8, 12, 4, 12]);
  assert.equal(moodTarget(parts), 98);
});

test('a homeless, starving, freezing villager bottoms out at 0', () => {
  const w = createWorld('first'), v = w.villagers[0];
  Object.assign(v, { home: 0, job: 0, hunger: 0, warmth: 0, meals: [] });
  assert.equal(moodTarget(moodParts(w, v, winter)), 0);
});

test('warmth shows only when it matters', () => {
  const w = createWorld('first'), v = w.villagers[0];
  const has = c => moodParts(w, v, c).some(p => p.id === 'warmth');
  assert.equal(has(summer), false);
  assert.equal(has(winter), true);
  v.warmth = 90;
  assert.equal(has(summer), true);
});

test('mood moves towards the sum of its reasons, and the lines shown add up', () => {
  const w = createWorld('first'), st = { i: 0 };
  for (let s = 0; s < (DAY * 17) / STEP; s++) {
    step(w);
    if (s % 30 === 0) botTick(w, st);
    w.events.length = 0;
    if (s % 600) continue;
    const c = calendar(w), m = villageMood(w), here = w.villagers.filter(v => !v.leaving);
    assert.ok(m.parts.every(p => Number.isInteger(p.value)));
    if (here.every(v => { const t = moodParts(w, v, c).reduce((n, p) => n + p.value, 0); return t >= 0 && t <= 100; }))
      assert.equal(m.parts.reduce((n, p) => n + p.value, 0), m.target);
    for (const v of here) {
      const copy = structuredClone(v), want = v.joy + (moodTarget(moodParts(w, v, c)) - v.joy) * 0.05;
      villagerSecond({ ...w, msg() {} }, copy, c);
      assert.equal(copy.joy, want);
    }
  }
});

test('notes say how many people, in good English', () => {
  const w = createWorld('first');
  w.villagers.forEach((v, i) => { v.home = i ? 1 : 0; v.job = i > 1 ? 1 : 0; v.hunger = 80; v.meals = ['fish', 'berries']; });
  w.villagers.forEach(v => { if (v.home) v.home = byId(w, w.hall).id; });
  const note = Object.fromEntries(villageMood(w).parts.map(p => [p.id, p.note]));
  assert.equal(note.home, '1 has no bed');
  assert.equal(note.work, '2 have no job');
  assert.equal(note.meals, '1 more kind of food would help');
  assert.equal(note.food, '');
  assert.equal(note.pole, 'nobody lives near one');
});

test('an empty village does not break', () => {
  const w = createWorld('first');
  w.villagers.length = 0;
  assert.deepEqual(villageMood(w), { now: 0, target: 0, trend: 'steady', parts: [] });
});

test('the lines add up even when someone is as happy or as sad as can be', () => {
  const w = createWorld('first'), s = findSpot(w, 'pole');
  w.cal = { ...calendar(w), season: 3 };
  const pole = place(w, 'pole', s.x, s.z, s.rot, { free: true, built: true }), hall = byId(w, w.hall);
  pole.x = hall.x; pole.z = hall.z;
  const sum = m => m.parts.reduce((n, p) => n + p.value, 0);
  w.villagers.forEach((v, i) => Object.assign(v, { home: w.hall, job: i % 2, hunger: 80, warmth: 100, meals: ['fish', 'bread', 'berries'] }));
  let m = villageMood(w); // half would reach 102, and stop at 100
  assert.deepEqual([sum(m), m.target], [99, 99]);
  pole.x = 999;
  w.villagers.forEach(v => Object.assign(v, { home: 0, job: 0, hunger: 0, warmth: 0, meals: [] }));
  m = villageMood(w);
  assert.deepEqual([sum(m), m.target], [0, 0]);
  assert.ok(m.parts.some(p => p.note === '6 are hungry') && m.parts.some(p => p.note === '6 are cold'));
});
