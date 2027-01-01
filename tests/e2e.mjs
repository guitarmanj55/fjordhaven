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

// a finished storehouse, selected
const storehouse = async (page) => {
  await village(page);
  await page.evaluate(async () => {
    const { findSpot } = await import('/test/bot.js'), { place } = await import('/src/sim/buildings.js');
    const w = window.__fjord, s = findSpot(w, 'storehouse');
    const b = place(w, 'storehouse', s.x, s.z, s.rot, { free: true, built: true });
    window.__fjordDbg.sel = { type: 'building', id: b.id };
  });
  await page.locator('#info .crate').first().waitFor();
};
const why = async (page) => {
  await village(page);
  await page.evaluate(() => { window.__fjordDbg.sel = { type: 'villager', id: window.__fjord.villagers[0].id }; });
  await page.click('[data-act="why"]');
  await page.locator('#info .reason').first().waitFor();
};

async function panelChecks(page, { check }) {
  for (const size of [{ width: 402, height: 874 }, { width: 874, height: 402 }]) {
    const at = `at ${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await page.reload({ waitUntil: 'load' });
    await storehouse(page);
    for (const n of [999, 12600]) {
      const wide = await page.evaluate(async (n) => {
        for (const k in window.__fjord.stock) window.__fjord.stock[k] = n;
        await new Promise((r) => setTimeout(r, 500));
        const bar = document.querySelector('#res').getBoundingClientRect();
        const spill = [...document.querySelectorAll('.good')].filter((g) => g.scrollWidth > g.clientWidth + 1).length;
        return { ok: bar.left >= 0 && bar.right <= innerWidth && !spill, text: `${bar.left}-${bar.right}, ${spill} spill` };
      }, n);
      check(`goods shelf fits with every good at ${n} ${at}`, wide.ok, wide.text);
    }
    // hold a switch through several refreshes, then let go: it must flip exactly once
    const crate = page.locator('[data-good="fish"]');
    await crate.scrollIntoViewIfNeeded();
    const box = await crate.boundingBox(), before = await crate.getAttribute('aria-pressed');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.evaluate(() => { const w = window.__fjord, b = w.buildings.find((b) => b.kind === 'storehouse'); b.goods.logs += 5; w.stock.logs += 5; });
    await page.waitForTimeout(1500);
    await page.mouse.up();
    await page.waitForTimeout(200);
    const after = await crate.getAttribute('aria-pressed');
    check(`a switch held through refreshes flips once ${at}`, before === 'true' && after === 'false', `${before} to ${after}`);
    await page.click('#goalsBtn');
    const clash = await page.evaluate(async () => {
      window.__fjord.msg('A message while the goals are open.');
      await new Promise((r) => setTimeout(r, 400));
      return document.querySelector('#toasts').getBoundingClientRect().top - document.querySelector('#goals').getBoundingClientRect().bottom;
    });
    check(`messages sit below the open goals panel ${at}`, clash >= 0, `${clash}px`);
    check(`opening goals closes the building panel ${at}`, await page.locator('#info').isHidden());
  }
  await page.setViewportSize({ width: 402, height: 874 });
  await page.reload({ waitUntil: 'load' });
}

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
  flow: async (page, t) => { await messagesClear(page, t); await panelChecks(page, t); },
  screens: [
    { name: 'village', open: village },
    { name: 'goals', open: async (page) => { await village(page); await page.click('#goalsBtn'); } },
    { name: 'goals late', open: async (page) => { await village(page); await page.evaluate(() => { window.__fjord.chapter = 4; }); await page.click('#goalsBtn'); } },
    { name: 'happiness', open: async (page) => { await village(page); await page.click('#moodBtn'); } },
    { name: 'store', open: storehouse },
    { name: 'villager why', open: why },
    { name: 'placing', open: async (page) => { await village(page); await page.locator('#buildbar .bb:not(.off)').first().click(); await page.locator('#place').waitFor(); } },
    { name: 'paused', open: async (page) => { await village(page); await page.click('#menuBtn'); }, overlay: '#menu' },
    { name: 'won', open: ended('won'), overlay: '#end' },
    { name: 'lost', open: ended('lost'), overlay: '#end' },
  ],
});
