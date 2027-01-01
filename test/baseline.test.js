import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runDays, DAYS } from '../scripts/baseline.mjs';

const captured = JSON.parse(readFileSync(new URL('./fixtures/baseline.json', import.meta.url)));

test('untouched switches leave the game as it was', () => {
  for (const r of captured) assert.deepEqual(runDays(r.scenario, r.seed, DAYS), r.days, `${r.scenario} ${r.seed ?? 'default'}`);
});
