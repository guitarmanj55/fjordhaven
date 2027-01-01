// Scripted runs recorded day by day, so a change that should not touch the balance can prove it.
// node scripts/baseline.mjs write   re-records test/fixtures/baseline.json (only when the balance is meant to change)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createWorld, step, pop } from '../src/sim/world.js';
import { DAY, STEP } from '../src/sim/data.js';
import { botTick } from '../test/bot.js';

export const RUNS = [['first', undefined], ['first', 11], ['first', 42], ['longdark', undefined]];
export const DAYS = 60;

export function runDays(scenario, seed, days) {
  const w = createWorld(scenario, seed), st = { i: 0 }, out = [];
  for (let s = 0; w.day < days && !w.lost; s++) {
    const day = w.day;
    step(w);
    if (s % 30 === 0) botTick(w, st);
    w.events.length = 0;
    if (w.day !== day) out.push({ day: w.day, pop: pop(w), stock: { ...w.stock } });
  }
  return out;
}

// the test plays each run in its own thread
if (!isMainThread && workerData?.run) parentPort.postMessage(runDays(...workerData.run));

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === 'write') {
  const runs = RUNS.map(([scenario, seed]) => ({ scenario, seed, days: runDays(scenario, seed, DAYS) }));
  writeFileSync(new URL('../test/fixtures/baseline.json', import.meta.url), JSON.stringify(runs));
  for (const r of runs) console.log(r.scenario, r.seed ?? 'default', `${r.days.length} days, ended with ${r.days.at(-1).pop} villagers`);
}
