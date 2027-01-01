import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { DAY, STEP, N, RES, BUILDINGS } from '../src/sim/data.js';
import { place, finish, demolish, byId, refund } from '../src/sim/buildings.js';
import { storesOf, nearestStore, addGoods, takeGoods, setAccepts, acceptOnly, pilesFor } from '../src/sim/stores.js';
import { makeRng, randInt } from '../src/sim/rng.js';
import { botTick, findSpot } from './bot.js';

const sumsMatch = w => {
  for (const k of RES) {
    assert.equal(w.stock[k], storesOf(w).reduce((n, b) => n + b.goods[k], 0), `${k} total`);
    for (const b of storesOf(w)) assert.ok(b.goods[k] >= 0, `${k} below zero`);
  }
};
const run = (w, days, bot, daily) => {
  for (let s = 0; s < (days * DAY) / STEP; s++) {
    const d = w.day;
    step(w);
    if (bot && s % 30 === 0) botTick(w, bot);
    w.events.length = 0;
    if (daily && w.day !== d) daily(w.day);
  }
};
const addStorehouse = w => {
  const s = findSpot(w, 'storehouse');
  return place(w, 'storehouse', s.x, s.z, s.rot, { free: true, built: true });
};
const hallOf = w => byId(w, w.hall);
const atDoor = b => [(b.door % N) + 0.5, ((b.door / N) | 0) + 0.5];
const carried = w => w.villagers.reduce((n, v) => n + (v.carry ? v.carry.n : 0), 0);
const total = w => RES.reduce((n, k) => n + w.stock[k], 0);
// a villager at the hall door, walking to a store with a load
const sendLoad = (w, b, k, n) => {
  const v = w.villagers[0];
  [v.x, v.z] = atDoor(hallOf(w));
  Object.assign(v, { inside: false, sleeping: false, at: 0, path: null, hunger: 100, carry: { k, n }, kind: 'deposit', plan: [{ a: 'go', t: b.door }, { a: 'do', f: 'deposit' }] });
  return v;
};

test('a new village keeps its goods in the hall', () => {
  const w = createWorld('first');
  assert.deepEqual(hallOf(w).goods, w.stock);
  assert.ok(w.stock.logs >= 34);
  sumsMatch(w);
});

test('goods go to the nearest store that accepts them', () => {
  const w = createWorld('first'), b = addStorehouse(w), at = atDoor(b);
  assert.equal(addGoods(w, 'logs', 3, ...at), b);
  setAccepts(b, ['logs'], false);
  assert.equal(addGoods(w, 'logs', 3, ...at), hallOf(w));
  assert.equal(nearestStore(w, ...at, ['logs', 'fish']), b, 'accepting any one of the goods is enough');
  sumsMatch(w);
});

test('refused goods are used first', () => {
  const w = createWorld('first'), b = addStorehouse(w), hall = hallOf(w);
  takeGoods(w, 'logs', w.stock.logs, hall.x, hall.z);
  addGoods(w, 'logs', 5, ...atDoor(b));
  setAccepts(b, ['logs'], false);
  addGoods(w, 'logs', 20, ...atDoor(hall));
  assert.equal(takeGoods(w, 'logs', 7, ...atDoor(hall)), true);
  assert.deepEqual([b.goods.logs, hall.goods.logs], [0, 18]);
  sumsMatch(w);
});

test('taking too much changes nothing', () => {
  const w = createWorld('first'), before = { ...w.stock };
  assert.equal(takeGoods(w, 'stone', before.stone + 1, 0, 0), false);
  assert.deepEqual(w.stock, before);
  sumsMatch(w);
});

test('the hall cannot refuse', () => {
  const w = createWorld('first'), hall = hallOf(w);
  setAccepts(hall, RES, false); acceptOnly(hall, ['fish']);
  assert.ok(RES.every(k => hall.accepts[k]));
});

test('a shortcut switches the rest off', () => {
  const w = createWorld('first'), b = addStorehouse(w);
  acceptOnly(b, ['fish', 'bread']);
  assert.deepEqual(RES.filter(k => b.accepts[k]), ['fish', 'bread']);
});

test('a switch changed mid-walk sends the load elsewhere', () => {
  const w = createWorld('first'), b = addStorehouse(w);
  const before = w.stock.stone, v = sendLoad(w, b, 'stone', 2);
  run(w, 0.01);
  assert.ok(v.carry, 'still walking');
  setAccepts(b, ['stone'], false);
  run(w, 1);
  assert.equal(v.carry, null);
  assert.equal(b.goods.stone, 0);
  assert.equal(w.stock.stone, before + 2);
  sumsMatch(w);
});

test('pulling down a full store moves its goods to the hall', () => {
  const w = createWorld('first'), b = addStorehouse(w);
  addGoods(w, 'fish', 30, ...atDoor(b));
  const v = sendLoad(w, b, 'stone', 2);
  run(w, 0.01);
  const back = Object.values(refund('storehouse')).reduce((a, n) => a + n, 0), fish = w.stock.fish;
  const before = total(w) + carried(w);
  demolish(w, b);
  assert.equal(w.stock.fish, fish);
  assert.equal(total(w) + carried(w), before + back);
  sumsMatch(w);
  const stone = w.stock.stone;
  run(w, 1);
  assert.equal(v.carry, null);
  assert.equal(w.stock.stone, stone + 2, 'the load on its way still arrives');
  sumsMatch(w);
});

test('an unfinished storehouse holds nothing', () => {
  const w = createWorld('first'), s = findSpot(w, 'storehouse');
  const b = place(w, 'storehouse', s.x, s.z, s.rot, { free: true });
  assert.equal(storesOf(w).includes(b), false);
  assert.equal(addGoods(w, 'logs', 1, ...atDoor(b)), hallOf(w));
  finish(w, b);
  assert.equal(addGoods(w, 'logs', 1, ...atDoor(b)), b);
  sumsMatch(w);
});

test('every storehouse refusing everything still feeds the village', () => {
  const w = createWorld('first'), two = [addStorehouse(w), addStorehouse(w)], n = w.villagers.length;
  for (const b of two) setAccepts(b, RES, false);
  run(w, 5, { i: 0 });
  assert.ok(w.villagers.length >= n);
  assert.ok(w.villagers.every(v => v.meals.length > 0), 'everyone has eaten');
  for (const b of two) assert.ok(RES.every(k => b.goods[k] === 0));
  sumsMatch(w);
});

test('totals hold through a busy year', () => {
  const w = createWorld('first', 11), rng = makeRng(5);
  addStorehouse(w); addStorehouse(w);
  run(w, 20, { i: 0 }, day => {
    const sheds = w.buildings.filter(b => b.kind === 'storehouse' && b.built);
    if (day === 10) demolish(w, sheds.shift());
    if (sheds.length) { const b = sheds[randInt(rng, sheds.length)], k = RES[randInt(rng, RES.length)]; setAccepts(b, [k], !b.accepts[k]); }
    sumsMatch(w);
  });
  assert.ok(BUILDINGS.storehouse.storage);
});

test('piles show the four largest goods', () => {
  const b = { goods: { logs: 0, planks: 1, stone: 9, grain: 10, fish: 39, berries: 40, bread: 9 } };
  assert.deepEqual(pilesFor(b), [{ k: 'berries', size: 3 }, { k: 'fish', size: 2 }, { k: 'grain', size: 2 }, { k: 'stone', size: 1 }]);
  assert.deepEqual(pilesFor({ goods: { logs: 1, planks: 0 } }), [{ k: 'logs', size: 1 }]);
});
