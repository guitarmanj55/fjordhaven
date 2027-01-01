// Phone + offline check on an iPhone 16 Pro viewport. Run: node tests/e2e.mjs
// The runner lives in the shared ../e2e-kit (Playwright + installed Edge); this app stays dependency-free.
// Port = dev port + 1000, so it never collides with a running dev server.
import { runPhoneCheck } from '../../e2e-kit/run.mjs';
import { fileURLToPath } from 'node:url';

const village = async (page) => { await page.locator('#scenarios button').first().click(); await page.locator('#buildbar').waitFor(); };
const ended = (e) => async (page) => {
  await village(page);
  await page.evaluate((e) => { window.__fjord.events.push({ e }); }, e);
  await page.locator('#end').waitFor();
};

await runPhoneCheck({
  name: 'fjordhaven',
  appDir: fileURLToPath(new URL('..', import.meta.url)),
  port: 9140,
  screens: [
    { name: 'village', open: village },
    { name: 'goals', open: async (page) => { await village(page); await page.click('#goalsBtn'); } },
    { name: 'placing', open: async (page) => { await village(page); await page.locator('#buildbar .bb:not(.off)').first().click(); await page.locator('#place').waitFor(); } },
    { name: 'paused', open: async (page) => { await village(page); await page.click('#menuBtn'); }, overlay: '#menu' },
    { name: 'won', open: ended('won'), overlay: '#end' },
    { name: 'lost', open: ended('lost'), overlay: '#end' },
  ],
});
