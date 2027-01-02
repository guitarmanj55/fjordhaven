// Every map gesture must move the ground the way the hand moves. Each test drives the camera's real pointer
// handlers on a stand-in canvas and measures where the ground ends up on screen, from several starting directions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Cam } from '../src/ui/camera.js';

const W = 402, H = 874, CX = W / 2, CY = H / 2;
const YAWS = [0, 0.55, 2, -2.5];

function makeCam(yaw) {
  const on = {};
  const canvas = {
    style: {}, setPointerCapture() {},
    addEventListener: (type, fn) => { on[type] = fn; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
  };
  const cam = new Cam(canvas);
  cam.yaw = cam.tyaw = yaw;
  cam.resize(W, H);
  cam.update(0);
  return { cam, fire: (type, pointerId, x, y, button = 0) => on[type]({ type, pointerId, clientX: x, clientY: y, button }) };
}

// Move fingers along straight or curved paths (path(0) to path(1) gives each finger's place). `mark` is a spot on
// the ground relative to where the camera looks. Returns where that spot, and the spot looked at, were and went.
function gesture(yaw, path, { button, mark = [2, 0] } = {}) {
  const { cam, fire } = makeCam(yaw);
  const o = [cam.x, cam.z], m = [cam.x + mark[0], cam.z + mark[1]];
  const see = () => ({ o: cam.project(o[0], 0, o[1]), m: cam.project(m[0], 0, m[1]) });
  const before = see();
  path(0).forEach(([x, y], i) => { fire('pointerdown', i + 1, x, y, button); });
  for (let s = 1; s <= 10; s++) path(s / 10).forEach(([x, y], i) => { fire('pointermove', i + 1, x, y); });
  cam.update(0);
  return { before, after: see() };
}

const bearing = ({ o, m }) => Math.atan2(m.y - o.y, m.x - o.x);
const turned = ({ before, after }) => { const d = bearing(after) - bearing(before); return Math.atan2(Math.sin(d), Math.cos(d)); };
const spread = ({ o, m }) => Math.hypot(m.x - o.x, m.y - o.y);
const pair = (r, a) => [[CX + r * Math.cos(a), CY + r * Math.sin(a)], [CX - r * Math.cos(a), CY - r * Math.sin(a)]];

for (const yaw of YAWS) {
  test(`one finger drags the ground along with it (facing ${yaw})`, () => {
    for (const [dx, dy] of [[80, 0], [-80, 0], [0, 80], [0, -80]]) {
      const { before, after } = gesture(yaw, t => [[CX + dx * t, CY + dy * t]]);
      const gx = after.o.x - before.o.x, gy = after.o.y - before.o.y;
      const along = (gx * dx + gy * dy) / 80, across = Math.abs(gx * dy - gy * dx) / 80;
      assert.ok(along > 30, `finger moved ${dx},${dy}; ground moved ${gx.toFixed()},${gy.toFixed()}`);
      assert.ok(across < 10, `finger moved ${dx},${dy}; ground slid sideways ${across.toFixed()}`);
    }
  });

  test(`twisting two fingers turns the ground the same way (facing ${yaw})`, () => {
    for (const a of [0.5, -0.5]) {
      const t = turned(gesture(yaw, k => pair(100, a * k)));
      assert.ok(t * Math.sign(a) > 0.2 && Math.abs(t) < 0.9, `fingers turned ${a}; ground turned ${t.toFixed(2)}`);
    }
  });

  test(`spreading two fingers zooms in, pinching zooms out (facing ${yaw})`, () => {
    const out = gesture(yaw, t => pair(70 + 40 * t, 0)), inward = gesture(yaw, t => pair(110 - 40 * t, 0));
    assert.ok(spread(out.after) > spread(out.before) * 1.2, 'spreading should make the ground bigger');
    assert.ok(spread(inward.after) < spread(inward.before) * 0.85, 'pinching should make the ground smaller');
  });

  test(`a right-button drag pulls the near ground along with the mouse (facing ${yaw})`, () => {
    const near = [Math.sin(yaw) * 3, Math.cos(yaw) * 3]; // between the camera and the spot it looks at
    for (const dx of [60, -60]) {
      const { before, after } = gesture(yaw, t => [[CX + dx * t, CY]], { button: 2, mark: near });
      const gx = after.m.x - before.m.x;
      assert.ok(gx * Math.sign(dx) > 5, `mouse moved ${dx}; near ground moved ${gx.toFixed()}`);
    }
  });
}
