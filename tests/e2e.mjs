// Phone + offline check on an iPhone 16 Pro viewport. Run: node tests/e2e.mjs
// The runner lives in the shared ../e2e-kit (Playwright + installed Edge); this app stays dependency-free.
// Ports = dev port + 1000, 2000, 3000 and 4000, so they never collide with a running dev server.
import { runPhoneCheck } from '../../e2e-kit/run.mjs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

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
  // leave while placing a building, then come back: the build bar should be there, not the placing buttons
  await village(page);
  await page.locator('#buildbar .bb:not(.off)').first().click();
  await page.click('#menuBtn');
  await page.click('#titleBtn');
  await page.click('#continueBtn');
  await page.locator('#hud').waitFor();
  check('coming back after leaving mid-placement shows the build bar', await page.locator('#place').isHidden() && await page.locator('#buildbar').isVisible());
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
    // a half-confirmed pull-down is called off by tapping anything else
    await page.click('[data-act="demolish"]');
    const armed = await page.locator('[data-act="demolish"]').textContent();
    await page.click('[data-good="logs"]');
    const then = await page.locator('[data-act="demolish"]').textContent();
    check(`another tap calls off a pull-down ${at}`, armed === 'Tap again to confirm' && then.startsWith('Pull down'), `${armed} / ${then}`);
    await page.click('#goalsBtn');
    const clash = await page.evaluate(async () => {
      window.__fjord.msg('A message while the goals are open.');
      await new Promise((r) => setTimeout(r, 400));
      const a = document.querySelector('#toasts').getBoundingClientRect(), b = document.querySelector('#goals').getBoundingClientRect();
      return Math.max(a.top - b.bottom, b.left - a.right); // clear below it, or clear to its left
    });
    check(`messages keep off the open goals panel ${at}`, clash >= 0, `${clash}px`);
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

const SCREENS = [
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
];

// Four parts, each on its own port: messages, panels, and half the screens each. Two run at a time:
// with all four, the 3D drawing starved a browser until a tap timed out.
// node tests/e2e.mjs 0 runs just the first part.
const PARTS = [
  { flow: messagesClear },
  { flow: panelChecks },
  { screens: SCREENS.slice(0, 5) },
  { screens: SCREENS.slice(5) },
];
const part = process.argv[2];
if (part === undefined) {
  const run = (k) => new Promise((done) => {
    let out = '';
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), String(k)], { windowsHide: true });
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    child.on('exit', (code) => { process.stdout.write(out); done(code); });
  });
  const waiting = PARTS.map((_, k) => k), codes = [];
  const lane = async () => { while (waiting.length) codes.push(await run(waiting.shift())); };
  await Promise.all([lane(), lane()]);
  console.log(codes.every((c) => c === 0) ? 'ALL PARTS PASSED' : 'A PART FAILED');
  process.exitCode = codes.every((c) => c === 0) ? 0 : 1;
} else {
  await runPhoneCheck({
    name: 'fjordhaven',
    appDir: fileURLToPath(new URL('..', import.meta.url)),
    port: 9140 + part * 1000,
    ...PARTS[part],
  });
}
