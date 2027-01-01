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

// The welcome messages must leave the buttons at the top showing
async function messagesClear(page, { check }) {
  await village(page);
  await page.locator('.toast').first().waitFor();
  for (const size of [{ width: 402, height: 874 }, { width: 874, height: 402 }]) {
    await page.setViewportSize(size);
    await page.reload({ waitUntil: 'load' });
    await village(page);
    const gap = await page.evaluate(() => document.querySelector('#toasts').getBoundingClientRect().top - document.querySelector('.ctl').getBoundingClientRect().bottom);
    check(`messages sit below the top buttons at ${size.width}x${size.height}`, gap >= 0, `${gap}px`);
    const c = await page.evaluate(() => { const v = document.querySelector('#view'); return [v.width / v.height, v.clientWidth / v.clientHeight]; });
    check(`3D view isn't stretched at ${size.width}x${size.height}`, Math.abs(c[0] - c[1]) < 0.01, c.join(' vs '));
  }
  await page.setViewportSize({ width: 402, height: 874 });
  await page.reload({ waitUntil: 'load' });
}

await runPhoneCheck({
  name: 'fjordhaven',
  appDir: fileURLToPath(new URL('..', import.meta.url)),
  port: 9140,
  flow: messagesClear,
  screens: [
    { name: 'village', open: village },
    { name: 'goals', open: async (page) => { await village(page); await page.click('#goalsBtn'); } },
    { name: 'placing', open: async (page) => { await village(page); await page.locator('#buildbar .bb:not(.off)').first().click(); await page.locator('#place').waitFor(); } },
    { name: 'paused', open: async (page) => { await village(page); await page.click('#menuBtn'); }, overlay: '#menu' },
    { name: 'won', open: ended('won'), overlay: '#end' },
    { name: 'lost', open: ended('lost'), overlay: '#end' },
  ],
});
