import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { DAYS } from '../scripts/baseline.mjs';

const captured = JSON.parse(readFileSync(new URL('./fixtures/baseline.json', import.meta.url)));
// each run plays in its own thread, so the four take as long as the longest
const play = r => new Promise((done, fail) => {
  new Worker(new URL('../scripts/baseline.mjs', import.meta.url), { workerData: { run: [r.scenario, r.seed, DAYS] } }).once('message', done).once('error', fail);
});

test('untouched switches leave the game as it was', async t => {
  await Promise.all(captured.map(r => t.test(`${r.scenario} ${r.seed ?? 'default'}`, async () => assert.deepEqual(await play(r), r.days))));
});
