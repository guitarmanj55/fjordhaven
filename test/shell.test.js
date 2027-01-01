import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);

test('every source file is kept for offline play', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const files = readdirSync(new URL('src', root), { recursive: true }).map(f => 'src/' + f.replaceAll('\\', '/')).filter(f => f.endsWith('.js'));
  assert.ok(files.length > 10);
  for (const f of files) assert.ok(sw.includes(`'${f}'`), f);
});
