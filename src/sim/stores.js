// What each store (the hall and the storehouses) holds and accepts.
// This is the only file that changes amounts: w.stock is the village total, kept equal to the sum of all stores.
import { N, RES, BUILDINGS } from './data.js';

const doorDist = (b, x, z) => Math.hypot((b.door % N) + 0.5 - x, ((b.door / N) | 0) + 0.5 - z);
const each = value => Object.fromEntries(RES.map(k => [k, value]));

export const emptyGoods = () => each(0);
export const isStore = b => !!(b.built && BUILDINGS[b.kind].storage);
export const storesOf = w => w.buildings.filter(isStore);

export function initStore(b) { b.goods = emptyGoods(); b.accepts = each(true); }

// The store with the nearest door that accepts at least one of goods (null = any store).
export function nearestStore(w, x, z, goods = null, exceptId = 0) {
  let best = null, bd = 1e9;
  for (const b of storesOf(w)) {
    if (b.id === exceptId || (goods && !goods.some(k => b.accepts[k]))) continue;
    const d = doorDist(b, x, z);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

export function putIn(w, b, k, n) { b.goods[k] += n; w.stock[k] += n; }

export function addGoods(w, k, n, x, z, exceptId = 0) {
  const b = nearestStore(w, x, z, [k], exceptId);
  putIn(w, b, k, n);
  return b;
}

// Takes n from across the village: stores that refuse the good are emptied first, then the nearest to (x, z).
export function takeGoods(w, k, n, x, z) {
  if (w.stock[k] < n) return false;
  const from = storesOf(w).filter(b => b.goods[k] > 0)
    .sort((a, b) => a.accepts[k] - b.accepts[k] || doorDist(a, x, z) - doorDist(b, x, z));
  for (const b of from) {
    const t = Math.min(n, b.goods[k]);
    b.goods[k] -= t; w.stock[k] -= t; n -= t;
    if (!n) break;
  }
  return true;
}

export function emptyInto(from, to) {
  for (const k of RES) { to.goods[k] += from.goods[k]; from.goods[k] = 0; }
}

// The hall accepts everything, so goods always have somewhere to go.
export function setAccepts(b, goods, on) {
  if (b.kind === 'hall') return;
  for (const k of goods) b.accepts[k] = on;
}
export function acceptOnly(b, goods) { setAccepts(b, RES, false); setAccepts(b, goods, true); }

// What to stack outside: the four largest goods, in three sizes.
export function pilesFor(b) {
  return RES.filter(k => b.goods[k] > 0).sort((p, q) => b.goods[q] - b.goods[p]).slice(0, 4)
    .map(k => ({ k, size: b.goods[k] >= 40 ? 3 : b.goods[k] >= 10 ? 2 : 1 }));
}
