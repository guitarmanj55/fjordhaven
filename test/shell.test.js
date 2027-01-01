import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('..', import.meta.url);

test('every source file is kept for offline play', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const files = readdirSync(new URL('src', root), { recursive: true }).map(f => 'src/' + f.replaceAll('\\', '/')).filter(f => f.endsWith('.js'));
  assert.ok(files.length > 10);
  for (const f of files) assert.ok(sw.includes(`'${f}'`), f);
});

test('a new release never mixes in files the browser kept from the last one', async () => {
  const on = {}, asked = [], added = [];
  const cache = { addAll: async list => { added.push(...list); }, put: async () => {} };
  class Request { constructor(url, o = {}) { Object.assign(this, { url, method: 'GET', cache: 'default' }, o); } }
  vm.runInNewContext(readFileSync(new URL('sw.js', root), 'utf8'), {
    Request, caches: { open: async () => cache, keys: async () => [], match: async () => null },
    self: { addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, clients: { claim() {} } },
    fetch: async (r, o = {}) => { asked.push(o.cache || r.cache); return { ok: false }; },
  });
  let work;
  on.install({ waitUntil: p => { work = p; } });
  await work;
  assert.ok(added.length > 10 && added.every(r => r.cache === 'reload'), 'install');
  on.fetch({ request: new Request('src/main.js'), respondWith: p => { work = p; } });
  await work;
  assert.deepEqual(asked, ['no-cache'], 'later loads check with the server');
});
