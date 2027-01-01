import * as THREE from '../vendor/three.module.min.js';
import { N, STEP, DAY, BUILDINGS, BUILD_ORDER, SCENARIOS, SEASON_NAMES, RES, FOOD_GOODS, MATERIAL_GOODS } from './sim/data.js';
import { createWorld, step, calendar, pop, beds, residentsOf, workersOf } from './sim/world.js';
import { checkPlace, place, demolish, byId, canAfford, refund } from './sim/buildings.js';
import { groundAt } from './sim/map.js';
import { targetsInReach } from './sim/villagers.js';
import { serialize, deserialize, saveSchema } from './sim/save.js';
import { View } from './render/view.js';
import { Cam } from './ui/camera.js';
import { setAccepts, acceptOnly } from './sim/stores.js';
import { goodsBar, storePanel, moodPanel, moodWhy, goalsPanel } from './ui/panels.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id);
const SAVE = 'fjordhaven_save_v1', PREFS = 'fjordhaven_prefs_v1';
const SAVE_BEFORE = 'fjordhaven_save_before_stores', SAVE_UNREADABLE = 'fjordhaven_save_unreadable';
const ICONS = { cottage: '🏠', woodcutter: '🪓', forager: '🫐', fisher: '🎣', quarry: '⛏️', sawmill: '🪚', farm: '🌾', bakehouse: '🍞', storehouse: '📦', pole: '🌸' };


const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};
const prefs = { sound: true, shadows: true, ...(() => { try { return JSON.parse(store.get(PREFS)) || {}; } catch { return {}; } })() };
const savePrefs = () => store.set(PREFS, JSON.stringify(prefs));

// ---- renderer ----
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = prefs.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
const view = new View(renderer);
const cam = new Cam(canvas);
audio.setOn(prefs.sound);

function resize() {
  // The canvas, not the window: iOS can report the window a status bar shorter than the screen
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  cam.resize(w, h);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();

// ---- state ----
let w = null, mode = 'title', speed = 1, acc = 0, last = performance.now(), saveT = 0, hudT = 0;
let sel = null, placing = null;
// for checks in the browser; the game itself does not use it
window.__fjordDbg = { cam, view, get placing() { return placing; }, get sel() { return sel; }, set sel(v) { select(v); }, get mode() { return mode; } };

function startWorld(world, fresh) {
  w = world;
  window.__fjord = w;
  view.setWorld(w);
  const hall = byId(w, w.hall);
  cam.focus(hall.x, hall.z, window.innerWidth < window.innerHeight ? 34 : 24); cam.x = cam.tx; cam.z = cam.tz; cam.dist = cam.tdist;
  select(null); stopPlacing(); speed = 1; acc = 0;
  for (const k of ['goals', 'mood', 'banner']) $(k).hidden = true;
  $('title').hidden = true; $('menu').hidden = true; $('end').hidden = true; $('hud').hidden = false;
  mode = 'play';
  buildBar(); refreshHud();
  setSpeedLabel();
  if (fresh) { save(); toast(SCENARIOS[w.scenario].blurb, 'info'); }
}

function save() {
  if (!w || w.lost || mode === 'title') return;
  store.set(SAVE, serialize(w));
}

function toTitle() {
  save();
  mode = 'title';
  w = createWorld('first', 4242); view.setWorld(w); window.__fjord = w; select(null); stopPlacing();
  const hall = byId(w, w.hall);
  cam.focus(hall.x, hall.z, 30);
  titleVillage();
  $('hud').hidden = true; $('menu').hidden = true; $('end').hidden = true; $('title').hidden = false;
  renderTitle();
}

// ---- title ----
function renderTitle() {
  const box = $('scenarios');
  box.innerHTML = '';
  for (const id of Object.keys(SCENARIOS)) {
    const sc = SCENARIOS[id], b = document.createElement('button');
    b.className = 'sc';
    b.innerHTML = `<b>${sc.name}</b><span>${sc.blurb}</span>`;
    b.onclick = () => { audio.unlock(); store.set(SAVE, ''); startWorld(createWorld(id), true); };
    box.appendChild(b);
  }
  const has = !!store.get(SAVE);
  $('continueBtn').hidden = !has;
  titleNote('');
}
function titleNote(text) { $('titleNote').textContent = text; $('titleNote').hidden = !text; }
$('continueBtn').onclick = () => {
  audio.unlock();
  const saved = store.get(SAVE);
  // keep one copy from before stores had their own contents, in case the upgrade goes wrong
  if (saveSchema(saved) === 1 && !store.get(SAVE_BEFORE)) store.set(SAVE_BEFORE, saved);
  let world;
  try { world = deserialize(saved); }
  catch (e) { console.warn('save could not be opened', e); store.set(SAVE_UNREADABLE, saved); titleNote('That save could not be opened. It has been kept.'); return; }
  startWorld(world, false);
};

// ---- menu ----
$('menuBtn').onclick = () => { mode = 'menu'; refreshMenu(); $('menu').hidden = false; };
$('resumeBtn').onclick = () => { mode = 'play'; $('menu').hidden = true; };
$('titleBtn').onclick = toTitle;
$('soundBtn').onclick = () => { prefs.sound = !prefs.sound; audio.setOn(prefs.sound); savePrefs(); refreshMenu(); };
$('shadowBtn').onclick = () => { prefs.shadows = !prefs.shadows; view.setShadows(prefs.shadows); savePrefs(); refreshMenu(); };
function refreshMenu() {
  $('soundBtn').textContent = `Sound: ${prefs.sound ? 'on' : 'off'}`;
  $('shadowBtn').textContent = `Shadows: ${prefs.shadows ? 'on' : 'off'}`;
}
$('endKeep').onclick = () => { $('end').hidden = true; mode = 'play'; };
$('endLeave').onclick = toTitle;

const SPEEDS = [1, 2, 4];
$('speedBtn').onclick = () => { speed = speed === 0 ? 1 : SPEEDS[(SPEEDS.indexOf(speed) + 1) % 3]; setSpeedLabel(); audio.sfx.tap(); };
function setSpeedLabel() { $('speedBtn').textContent = speed === 1 ? '▶' : speed === 2 ? '▶▶' : '▶▶▶'; $('speedBtn').style.fontSize = speed === 1 ? '18px' : '13px'; }
// ---- toasts ----
function toast(text, kind = 'info') {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), 6000);
}

// ---- build bar and placement ----
function buildBar() {
  const bar = $('buildbar');
  bar.innerHTML = '';
  for (const k of BUILD_ORDER) {
    const B = BUILDINGS[k], b = document.createElement('button');
    b.className = 'bb'; b.dataset.k = k;
    const cost = Object.entries(B.cost).map(([r, n]) => `${n} ${r}`).join(', ');
    b.innerHTML = `<div class="ic">${ICONS[k]}</div><div class="nm">${B.name}</div><div class="co">${cost}</div>`;
    b.onclick = () => startPlacing(k);
    bar.appendChild(b);
  }
}

function startPlacing(kind) {
  audio.unlock(); audio.sfx.tap();
  select(null);
  const B = BUILDINGS[kind];
  const p = cam.pick(window.innerWidth / 2, window.innerHeight * 0.45, [view.terrain.mesh]);
  placing = { kind, x: p ? snap(p.x, B.w) : cam.x, z: p ? snap(p.z, B.d) : cam.z, rot: 0 };
  $('place').hidden = false; $('bottom').hidden = true;
  updatePlacing();
}
const snap = (v, size) => Math.round(v * 2) / 2 + 0 * size;

function updatePlacing() {
  if (!placing) { view.showGhost(w, null); return; }
  const c = checkPlace(w, placing.kind, placing.x, placing.z, placing.rot);
  placing.chk = c;
  view.showGhost(w, { kind: placing.kind, x: placing.x, z: placing.z, rot: placing.rot, ok: c.ok, tiles: c.tiles, door: c.door });
  const B = BUILDINGS[placing.kind], el = $('placeMsg');
  let msg = c.ok ? `${B.name}: tap to move, ⟳ to turn, ✓ to build.` : c.reason + '.';
  if (B.radius && B.target) {
    const t = targetsInReach(w, placing.kind, placing.x, placing.z);
    if (t) msg += ` ${t.n} ${t.what} in reach.`;
  }
  el.textContent = msg; el.className = c.ok ? '' : 'bad';
  $('placeYes').style.opacity = c.ok ? 1 : 0.4;
}

function stopPlacing() { placing = null; view.showGhost(w, null); $('place').hidden = true; $('bottom').hidden = false; }
$('placeNo').onclick = () => { audio.sfx.tap(); stopPlacing(); };
$('placeRot').onclick = () => { if (placing) { placing.rot += Math.PI / 6; audio.sfx.tap(); updatePlacing(); } };
$('placeYes').onclick = () => {
  if (!placing) return;
  updatePlacing();
  if (!placing.chk.ok) { audio.sfx.deny(); return; }
  const bd = place(w, placing.kind, placing.x, placing.z, placing.rot);
  if (!bd) { audio.sfx.deny(); return; }
  audio.sfx.place();
  // keep building more of the same if it can still be afforded; otherwise return to the bar
  const kind = placing.kind;
  if (canAfford(w, BUILDINGS[kind].cost) && BUILDINGS[kind].workers === undefined) {
    placing.x += 2.5; updatePlacing();
  } else stopPlacing();
  refreshHud();
};

// ---- picking ----
cam.onTap = (sx, sy) => {
  if (mode !== 'play') return;
  audio.unlock();
  if (placing) {
    const p = cam.pick(sx, sy, [view.terrain.mesh]);
    if (p) { const B = BUILDINGS[placing.kind]; placing.x = snap(p.x, B.w); placing.z = snap(p.z, B.d); updatePlacing(); }
    return;
  }
  // villagers first (screen distance), then buildings by tile
  let best = null, bd = 34;
  for (const v of w.villagers) {
    if (v.inside) continue;
    const s = cam.project(v.x, groundAt(w, v.x, v.z) + 0.25, v.z);
    const d = Math.hypot(s.x - sx, s.y - sy);
    if (d < bd && !s.behind) { bd = d; best = v; }
  }
  if (best) { select({ type: 'villager', id: best.id }); audio.sfx.tap(); return; }
  const p = cam.pick(sx, sy, [view.terrain.mesh, ...[...view.buildings.values()].map(g => g.userData.body)]);
  // buildings are picked through their meshes
  const hit = cam.ray.intersectObjects([...view.buildings.values()].map(g => g.userData.body), false)[0];
  if (hit) {
    const g = [...view.buildings.values()].find(g => g.userData.body === hit.object);
    select({ type: 'building', id: g.userData.id }); audio.sfx.tap(); return;
  }
  if (p) {
    const i = Math.floor(p.z) * N + Math.floor(p.x);
    if (w.occ[i]) { select({ type: 'building', id: w.occ[i] }); return; }
  }
  select(null);
};

// ---- panels ----
// Goals, happiness and the villager or building panel: one open at a time.
// A panel is never redrawn while a finger is on it, or the tap would land on a button that has just been replaced.
let touching = false, whyOpen = false, sureDemolish = 0;
const shown = new WeakMap();
function setHtml(el, html) {
  if (touching || shown.get(el) === html) return;
  shown.set(el, html);
  el.innerHTML = html;
}
for (const id of ['info', 'goals', 'mood']) $(id).addEventListener('pointerdown', () => { touching = true; });
// the click comes just after the finger lifts, so wait for it
for (const e of ['pointerup', 'pointercancel']) window.addEventListener(e, () => setTimeout(() => { touching = false; }, 60));

function openTop(id) {
  for (const k of ['goals', 'mood']) $(k).hidden = k !== id || !$(k).hidden;
  if (!$(id).hidden) select(null);
  refreshTop();
  audio.sfx.tap();
}
function refreshTop() {
  if (!w) return;
  if (!$('goals').hidden) setHtml($('goals'), closeX + goalsPanel(w));
  if (!$('mood').hidden) setHtml($('mood'), closeX + moodPanel(w));
}
const closeX = '<button type="button" class="x" data-act="close" aria-label="Close">✕</button>';
$('goalsBtn').onclick = () => openTop('goals');
$('moodBtn').onclick = () => openTop('mood');
for (const id of ['goals', 'mood']) $(id).addEventListener('click', e => { if (e.target.closest('[data-act="close"]')) $(id).hidden = true; });

function select(next) {
  sel = next; whyOpen = false; sureDemolish = 0;
  if (sel) { $('goals').hidden = true; $('mood').hidden = true; }
  $('info').scrollTop = 0;
  showInfo();
}

const bar = (label, v, cls = '') => `<span>${label}</span><div class="bar ${cls} ${v < 25 ? 'lowb' : ''}"><i style="width:${Math.max(2, Math.round(v))}%"></i></div>`;
function showInfo() {
  const el = $('info');
  const it = sel && w && (sel.type === 'villager' ? w.villagers.find(x => x.id === sel.id) : byId(w, sel.id));
  if (!it) sel = null;
  el.hidden = !it;
  if (it) setHtml(el, closeX + (sel.type === 'villager' ? villagerInfo(it) : buildingInfo(it)));
}

function villagerInfo(v) {
  const job = v.job && byId(w, v.job), home = v.home && byId(w, v.home);
  return `<h3>${v.name}</h3>
    <div class="sub">${job ? BUILDINGS[job.kind].name : 'No job'} · ${home ? 'lives in a cottage' : 'sleeps in the hall'}${v.leaving ? ' · leaving' : ''}</div>
    <div class="bars">${bar('Food', v.hunger)}${bar('Warmth', v.warmth, 'warm')}${bar('Mood', v.joy, 'joy')}</div>
    <div class="quote">“${v.think}”</div>
    <div class="row"><button type="button" class="sm" data-act="why" aria-expanded="${whyOpen}">${whyOpen ? 'Hide reasons' : 'Why this mood?'}</button></div>
    ${whyOpen ? moodWhy(w, v) : ''}`;
}

function buildingInfo(b) {
  const B = BUILDINGS[b.kind], ws = workersOf(w, b), rs = residentsOf(w, b);
  let html = `<h3>${ICONS[b.kind] || '🛖'} ${B.name}</h3><div class="sub">${B.desc}</div>`;
  if (!b.built) html += `<div class="note">Under construction: ${Math.round(b.progress / B.build * 100)}%</div>`;
  else {
    if (b.note) html += `<div class="note">${b.note}</div>`;
    if (B.storage) html += storePanel(b);
    if (B.workers) html += `<div class="row"><span>Workers: <b>${ws.length}/${b.want}</b>${ws.length ? ' (' + ws.map(v => v.name).join(', ') + ')' : ''}</span></div><div class="row" style="margin:6px 0"><button type="button" class="sm" data-act="fewer">− worker</button><button type="button" class="sm" data-act="more">+ worker</button></div>`;
    if (B.beds) html += `<div class="sub">Home to: ${rs.length ? rs.map(v => v.name).join(', ') : 'nobody yet'} (${rs.length}/${B.beds})${b.heated ? '' : ' · <span style="color:#ff9a8a">cold!</span>'}</div>`;
    if (B.radius && B.target) { const t = targetsInReach(w, b.kind, b.x, b.z); if (t) html += `<div class="sub">${t.n} ${t.what} in reach.</div>`; }
    if (b.kind === 'farm') html += `<div class="sub">${b.fields.length} fields. ${b.fields.filter(i => w.crop[i] === 2).length} ripe.</div>`;
  }
  if (b.kind !== 'hall') {
    const r = Object.entries(b.built ? refund(b.kind) : B.cost).map(([k, n]) => `${n} ${k}`).join(', ');
    html += `<div class="row" style="margin-top:6px"><button type="button" class="sm danger" data-act="demolish">${sureDemolish === b.id ? 'Tap again to confirm' : `Pull down${r ? ' (+' + r + ')' : ''}`}</button></div>`;
  }
  return html;
}

const ONLY = { all: RES, food: FOOD_GOODS, materials: MATERIAL_GOODS };
$('info').addEventListener('click', e => {
  const hit = e.target.closest('[data-act], [data-good], [data-only]');
  if (!hit || !sel || !w) return;
  touching = false;
  const { act, good, only } = hit.dataset, b = sel.type === 'building' && byId(w, sel.id);
  if (act === 'close') { select(null); return; }
  if (act !== 'demolish') sureDemolish = 0;
  if (act === 'why') whyOpen = !whyOpen;
  if (b) {
    if (good) setAccepts(b, [good], !b.accepts[good]);
    if (only) acceptOnly(b, ONLY[only]);
    if (act === 'more' && b.want < BUILDINGS[b.kind].workers + 2) b.want++;
    if (act === 'fewer' && b.want > 0) b.want--;
    if (act === 'demolish') {
      if (sureDemolish === b.id) { demolish(w, b); audio.sfx.deny(); select(null); refreshHud(); save(); return; }
      sureDemolish = b.id;
    }
    if (good || only) save();
  }
  audio.sfx.tap();
  showInfo();
});

// ---- hud ----
function refreshHud() {
  if (!w) return;
  const cal = calendar(w);
  setHtml($('res'), goodsBar(w));
  $('date').textContent = `${SEASON_NAMES[cal.season]} · day ${cal.dayOfSeason + 1}/${cal.seasonLen} · Y${cal.year}`;
  const dot = $('sunDot');
  dot.style.left = `${cal.frac * 100}%`; dot.className = cal.night ? 'night' : '';
  $('people').textContent = `👥 ${pop(w)}/${beds(w)} beds · ☺ ${Math.round(w.happiness)}% ›`;
  for (const b of $('buildbar').children) b.classList.toggle('off', !canAfford(w, BUILDINGS[b.dataset.k].cost));
  refreshTop();
  if (sel) showInfo();
}

// A finished chapter: shown for a moment, without stopping the game.
let bannerT = 0;
function banner(text) {
  const el = $('banner');
  el.textContent = text; el.hidden = false;
  clearTimeout(bannerT);
  bannerT = setTimeout(() => { el.hidden = true; }, 4000);
}

// ---- events ----
function handleEvents() {
  for (const e of w.events) {
    switch (e.e) {
      case 'msg': toast(e.text, e.kind); if (e.kind === 'bad') audio.sfx.bad(); break;
      case 'hammer': audio.sfx.hammer(); break;
      case 'fell': audio.sfx.fell(); break;
      case 'built': audio.sfx.built(); break;
      case 'ship': audio.sfx.ship(); break;
      case 'landed': audio.sfx.landed(); break;
      case 'craft': audio.sfx.craft(); break;
      case 'goal': audio.sfx.goal(); break;
      case 'chapter': audio.sfx.goal(); banner(e.last ? `${e.name} complete. Fjordhaven is thriving.` : `${e.name} complete. Next: ${e.next}`); break;
      case 'won': audio.sfx.won(); showEnd(true); break;
      case 'lost': audio.sfx.bad(); showEnd(false); break;
    }
  }
  w.events.length = 0;
}

function showEnd(won) {
  mode = 'end';
  $('end').hidden = false;
  $('endTitle').textContent = won ? 'Village complete' : 'The village has fallen silent';
  $('endText').textContent = won
    ? `The village is safe, with ${pop(w)} villagers. Haven is next if you want to keep building.`
    : 'Everyone has gone. Try again with more food and firewood stored before winter.';
  $('endKeep').hidden = !won;
  if (!won) store.set(SAVE, '');
}

// ---- loop ----
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!w || mode === 'title') {
    // slow turn behind the title
    if (w) { cam.tyaw += dt * 0.05; cam.yaw = cam.tyaw; }
  }
  let alpha = 1;
  if (w) {
    if (mode === 'play' || mode === 'end') {
      if (speed > 0) {
        acc += dt * speed;
        let n = 0;
        while (acc >= STEP && n++ < 16 * speed) { step(w); acc -= STEP; handleEvents(); }
        if (acc > STEP * 4) acc = 0;
      }
      alpha = Math.min(1, acc / STEP);
      saveT += dt; hudT += dt;
      if (hudT > 0.3) { hudT = 0; refreshHud(); if (placing) updatePlacing(); }
      if (saveT > 20) { saveT = 0; save(); }
    }
    cam.update(dt, (x, z) => groundAt(w, x, z));
    view.frame(w, alpha, dt, { x: cam.x, z: cam.z });
    view.showSelection(w, sel, alpha);
    audio.setWind(calendar(w).season === 3 ? 1 : 0.4);
    renderer.render(view.scene, cam.cam);
  } else {
    cam.update(dt);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { save(); audio.suspend(); if (mode === 'play') { mode = 'menu'; refreshMenu(); $('menu').hidden = false; } }
});
window.addEventListener('pagehide', save);
document.addEventListener('pointerdown', () => audio.unlock(), { once: true });

// a few houses so the title backdrop is not empty
function titleVillage() {
  const target = w;
  import('../test/bot.js').then(({ botTick }) => {
    if (w !== target || mode !== 'title') return;
    const st = { i: 0 };
    for (let s = 0; s < (DAY * 6) / STEP; s++) { step(w); if (s % 30 === 0) botTick(w, st); w.events.length = 0; }
    view.setWorld(w);
  }).catch(() => {});
}

// title scene: a quiet village behind the menu
(function boot() {
  view.setShadows(prefs.shadows);
  renderTitle();
  w = createWorld('first', 4242);
  window.__fjord = w;
  view.setWorld(w);
  const hall = byId(w, w.hall);
  cam.focus(hall.x, hall.z, 30); cam.x = cam.tx; cam.z = cam.tz; cam.dist = cam.tdist;
  titleVillage();
  requestAnimationFrame(frame);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // no pinch-zoom
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // ask iOS not to evict saved data
})();
