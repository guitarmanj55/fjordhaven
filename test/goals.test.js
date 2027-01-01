import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { SCENARIOS, STEP } from '../src/sim/data.js';
import { addVillager } from '../src/sim/villagers.js';
import { checkGoals, goalProgress } from '../src/sim/goals.js';

const { chapters } = SCENARIOS.first;
const finish = (w, from, to) => { for (const ch of chapters.slice(from, to)) for (const g of ch.goals) w.done[g.id] = true; };
const fresh = () => { const w = createWorld('first'); w.events.length = 0; return w; };
const named = (w, e) => w.events.filter(x => x.e === e);

test('chapters open in order', () => {
  const w = fresh();
  finish(w, 1, 2);
  checkGoals(w);
  assert.equal(w.chapter, 0, 'a finished later chapter waits for the first');
  finish(w, 0, 1);
  checkGoals(w);
  assert.equal(w.chapter, 2);
  assert.deepEqual(named(w, 'chapter').map(e => [e.name, e.next, e.last]), [['Landfall', 'First Winter', false], ['First Winter', 'Hamlet', false]]);
});

test('a later goal counts early and stays done', () => {
  const w = fresh(), goal = chapters.flatMap(c => c.goals).find(g => g.id === 'pop-20');
  while (w.villagers.length < 20) addVillager(w, 30, 30);
  checkGoals(w);
  assert.equal(w.chapter, 0);
  assert.ok(w.done['pop-20']);
  w.villagers.length = 15;
  checkGoals(w);
  assert.ok(w.done['pop-20']);
  assert.deepEqual(goalProgress(w, goal), { have: 20, need: 20 });
});

test('winning comes after Village, once', () => {
  const w = fresh();
  finish(w, 0, 4);
  checkGoals(w); checkGoals(w);
  assert.equal(named(w, 'won').length, 1);
  w.events.length = 0;
  finish(w, 4, 5);
  checkGoals(w);
  assert.equal(named(w, 'won').length, 0);
  assert.deepEqual(named(w, 'chapter').map(e => [e.name, e.last]), [['Haven', true]]);
});

test('quiet checking says nothing', () => {
  const w = fresh(), lines = w.log.length;
  while (w.villagers.length < 20) addVillager(w, 30, 30);
  w.events.length = 0;
  finish(w, 0, 4);
  delete w.done['pop-20'];
  checkGoals(w, { quiet: true });
  assert.equal(w.won, true);
  assert.equal(w.chapter, 4);
  assert.equal(w.events.length, 0);
  assert.equal(w.log.length, lines);
});

test('happiness has to really reach the number, with 8 villagers', () => {
  const w = fresh(), goal = chapters.flatMap(c => c.goals).find(g => g.id === 'happy-70');
  w.happiness = 90;
  checkGoals(w);
  assert.ok(!w.done['happy-70'], 'only 6 villagers');
  while (w.villagers.length < 8) addVillager(w, 30, 30);
  w.happiness = 69.6;
  checkGoals(w);
  assert.ok(!w.done['happy-70']);
  assert.ok(goalProgress(w, goal).have < 70, 'never looks finished before it is');
  w.happiness = 70;
  checkGoals(w);
  assert.ok(w.done['happy-70']);
});

test('Free Settlement has no goals and is never won', () => {
  const w = createWorld('free');
  for (let s = 0; s < 3 / STEP; s++) step(w);
  assert.deepEqual(SCENARIOS.free.chapters, []);
  assert.equal(w.won, false);
});

test('every goal id is unique within its scenario', () => {
  for (const sc of Object.values(SCENARIOS)) {
    const ids = sc.chapters.flatMap(c => c.goals.map(g => g.id));
    assert.equal(new Set(ids).size, ids.length);
  }
});
