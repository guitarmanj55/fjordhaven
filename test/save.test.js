import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, step } from '../src/sim/world.js';
import { DAY, STEP, RES } from '../src/sim/data.js';
import { byId } from '../src/sim/buildings.js';
import { storesOf, setAccepts } from '../src/sim/stores.js';
import { serialize, deserialize, saveSchema } from '../src/sim/save.js';

// a real village saved by the version before stores had contents, with people mid-delivery
const old = readFileSync(new URL('./fixtures/save-v1.json', import.meta.url), 'utf8');
const oldWith = changes => JSON.stringify({ ...JSON.parse(old), ...changes });
const shedOf = w => w.buildings.find(b => b.kind === 'storehouse');
const sumsMatch = w => { for (const k of RES) assert.equal(w.stock[k], storesOf(w).reduce((n, b) => n + b.goods[k], 0), k); };

test('an old village opens with its goods in the hall', () => {
  const w = deserialize(old), { stock } = JSON.parse(old);
  assert.deepEqual(w.stock, stock);
  assert.deepEqual(byId(w, w.hall).goods, stock);
  assert.ok(RES.every(k => shedOf(w).goods[k] === 0 && shedOf(w).accepts[k]));
  assert.equal(w.schema, 2);
});

test('an old village carries on', () => {
  const w = deserialize(old), loaded = w.villagers.filter(v => v.carry), seen = new Set();
  assert.ok(loaded.length > 0);
  for (let s = 0; s < (3 * DAY) / STEP; s++) {
    step(w); w.events.length = 0;
    for (const v of loaded) if (!v.carry) seen.add(v.id);
  }
  assert.equal(seen.size, loaded.length, 'every load arrived');
  sumsMatch(w);
});

test('goals already reached stay reached, quietly', () => {
  const w = deserialize(oldWith({ goals: [true, true, false, false, false] }));
  assert.ok(w.done['pop-10'] && w.done['survive-1']);
  assert.ok(!w.done['built-bakehouse']);
  assert.equal(w.events.length, 0);
  assert.equal(w.log.length, JSON.parse(old).log.length);
  assert.equal(w.goals, undefined);
});

test('a village that had won is not told again', () => {
  const w = deserialize(oldWith({ goals: [true, true, true, true, true], won: true }));
  const said = [];
  for (let s = 0; s < 2 / STEP; s++) { step(w); said.push(...w.events.map(e => e.e)); w.events.length = 0; }
  assert.equal(w.won, true);
  assert.ok(!said.includes('won'));
});

test('a new save keeps its stores and switches', () => {
  const a = deserialize(old);
  setAccepts(shedOf(a), ['logs'], false);
  const b = deserialize(serialize(a));
  assert.equal(shedOf(b).accepts.logs, false);
  assert.deepEqual(byId(b, b.hall).goods, byId(a, a.hall).goods);
  assert.deepEqual([b.done, b.chapter], [a.done, a.chapter]);
});

test('an old Free Settlement opens too', () => {
  const w = deserialize(oldWith({ scenario: 'free', goals: [] }));
  assert.deepEqual([w.done, w.chapter, w.won], [{}, 0, false]);
});

test('the version of a save can be read without opening it', () => {
  assert.equal(saveSchema(old), 1);
  assert.equal(saveSchema(serialize(createWorld('first'))), 2);
  assert.equal(saveSchema('not a save'), null);
  assert.equal(saveSchema(null), null);
});
