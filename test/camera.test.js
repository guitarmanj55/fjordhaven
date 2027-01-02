// The camera's finger gestures, driven through its real pointer handlers on a stand-in canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Cam } from '../src/ui/camera.js';

const W = 402, H = 874;

function makeCam() {
  const on = {};
  const canvas = {
    style: {}, setPointerCapture() {},
    addEventListener: (type, fn) => { on[type] = fn; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
  };
  const cam = new Cam(canvas);
  cam.resize(W, H);
  cam.update(0);
  return { cam, fire: (type, pointerId, x, y) => on[type]({ type, pointerId, clientX: x, clientY: y, button: 0 }) };
}

// Twist two fingers about the middle of the screen; returns how far the ground turned on screen (clockwise is positive).
function twist(angle) {
  const { cam, fire } = makeCam();
  const cx = W / 2, cy = H / 2, r = 100, steps = 10;
  const at = a => [[cx + r * Math.cos(a), cy + r * Math.sin(a)], [cx - r * Math.cos(a), cy - r * Math.sin(a)]];
  const mark = { x: cam.x + 2, z: cam.z };
  const bearing = () => { const p = cam.project(mark.x, 0, mark.z), o = cam.project(cam.x, 0, cam.z); return Math.atan2(p.y - o.y, p.x - o.x); };
  const before = bearing();
  at(0).forEach(([x, y], i) => { fire('pointerdown', i + 1, x, y); });
  for (let s = 1; s <= steps; s++) at(angle * s / steps).forEach(([x, y], i) => { fire('pointermove', i + 1, x, y); });
  cam.update(0);
  const d = bearing() - before;
  return Math.atan2(Math.sin(d), Math.cos(d));
}

test('twisting two fingers turns the ground the same way as the fingers', () => {
  const cw = twist(0.5), ccw = twist(-0.5);
  assert.ok(cw > 0.25 && cw < 0.8, `clockwise twist turned the ground by ${cw.toFixed(2)}`);
  assert.ok(ccw < -0.25 && ccw > -0.8, `anticlockwise twist turned the ground by ${ccw.toFixed(2)}`);
});
