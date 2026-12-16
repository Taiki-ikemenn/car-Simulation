// 路線バス（バス停・走っているバス・乗る）とタクシー
import * as THREE from 'three';
import * as G from './worldgen.js';
import * as GM from './game.js';
import { S } from './game.js';
import { findRoute, routeLength } from './mapdraw.js';
import { buildCar } from './models.js';

const { L } = G;
export const BUS_FARE = 210, BUS_HEAD = 12;   // 運賃、何分ごとに来るか（ゲームの分）
let scene = null, D = null;
export function init(sc, drive) { scene = sc; D = drive; }

// ---------- バスの路線とバス停 ----------
// 14ブロックごとに、6ブロック四方をぐるっと回る循環バス。各辺に2つずつバス停
export const LINES = [];
{
  let no = 1;
  for (let gj = 7; gj < G.N - 6; gj += 14) for (let gi = 7; gi < G.N - 6; gi += 14) {
    const i0 = gi - 3, i1 = gi + 3, j0 = gj - 3, j1 = gj + 3, stops = [];
    const add = (x, z, ox, oz, road) => { if (!road) return; if (!G.islandOf(x, z)) return; stops.push({ x, z, sx: x + ox, sz: z + oz }); };
    // 上の辺（左→右）、右の辺（上→下）、下の辺（右→左）、左の辺（下→上）
    for (const b of [i0 + 1, i0 + 4]) add(L(b) + 50, L(j0), 0, 5.2, G.hRoad(j0, b));
    for (const b of [j0 + 1, j0 + 4]) add(L(i1), L(b) + 50, -5.2, 0, G.vRoad(i1, b));
    for (const b of [i1 - 2, i1 - 5]) add(L(b) + 50, L(j1), 0, -5.2, G.hRoad(j1, b));
    for (const b of [j1 - 2, j1 - 5]) add(L(i0), L(b) + 50, 5.2, 0, G.vRoad(i0, b));
    if (stops.length < 4) continue;
    const ln = { id: no++, gi, gj, stops, cx: L(gi), cz: L(gj), route: null, col: [0x2a8ad8, 0x2aa86a, 0xe8742a, 0xd84a6a][no % 4] };
    stops.forEach((s, k) => { s.line = ln; s.k = k; s.edge = ['北', '東', '南', '西'][Math.floor(k / 2)] || ''; });
    LINES.push(ln);
  }
}
const stopName = (s) => { const bi = G.blockOf(s.sx + Math.sign(s.sx - s.x) * 30), bj = G.blockOf(s.sz + Math.sign(s.sz - s.z) * 30), f = G.facilityAt(bi, bj); return f ? `${f.name.replace(/\s.*$/, '')}前` : G.areaName(s.sx, s.sz).replace(/（.*）/, ''); };
export function nameOf(s) {
  if (!s.n) { const ln = s.line; ln.stops.forEach(t => t.n0 = t.n0 || stopName(t)); const cnt = {}; ln.stops.forEach(t => cnt[t.n0] = (cnt[t.n0] || 0) + 1); const used = {}; ln.stops.forEach(t => { let n = t.n0; if (cnt[n] > 1) { n = `${n}（${t.edge}）`; if (used[n]) n = `${t.n0}（${t.edge}${used[n] + 1}）`; } used[n] = (used[n] || 0) + 1; t.n = n; }); }
  return s.n;
}
// 路線のルート（ぐるっと1周）。はじめて使うときに作る
export function routeOf(ln) {
  if (ln.route) return ln.route;
  const pts = [], at = [];
  for (let k = 0; k < ln.stops.length; k++) {
    const a = ln.stops[k], b = ln.stops[(k + 1) % ln.stops.length];
    const r = findRoute(a.x, a.z, b.x, b.z); if (!r) { ln.route = { bad: true }; return ln.route; }
    at.push(pts.length); pts.push(...(pts.length ? r.slice(1) : r));
  }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  ln.route = { pts, cum, len: cum[cum.length - 1], at: at.map(i => cum[i]) };
  return ln.route;
}
function pointAt(R, s) { s = ((s % R.len) + R.len) % R.len; let lo = 0, hi = R.cum.length - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (R.cum[m] <= s) lo = m; else hi = m; } const a = R.pts[lo], b = R.pts[hi], t = (s - R.cum[lo]) / ((R.cum[hi] - R.cum[lo]) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; }
// つぎのバスまで（ゲームの分）
export function nextBus(s) { const m = Math.floor(S.min), off = (s.line.id * 5 + s.k * 3) % BUS_HEAD; return (off - m % BUS_HEAD + BUS_HEAD) % BUS_HEAD || BUS_HEAD; }
export function nearestStop(x, z, r = 3.2) {
  let best = null, bd = r;
  for (const ln of LINES) { if (Math.abs(ln.cx - x) > 500 || Math.abs(ln.cz - z) > 500) continue; for (const s of ln.stops) { const d = Math.hypot(s.sx - x, s.sz - z); if (d < bd) { bd = d; best = s; } } }
  return best;
}

// ---------- 見た目：バス停とバス ----------
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
function buildStop(col) {
  const g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), M(0x8a8e94), 0, 1.3, 0);
  add(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), M(col, { emissive: col, emissiveIntensity: 0.25 }), 0, 2.55, 0).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.5, 0.7, 0.05), M(0xffffff), 0, 1.6, 0.04);
  add(new THREE.BoxGeometry(2.6, 0.08, 1.2), M(0xd8dce2), 1.6, 2.3, -0.3); for (const x of [0.5, 2.7]) add(new THREE.BoxGeometry(0.06, 2.3, 0.06), M(0x8a8e94), x, 1.15, -0.8);
  add(new THREE.BoxGeometry(2.2, 0.08, 0.4), M(0x6a4a3a), 1.6, 0.45, -0.6); add(new THREE.BoxGeometry(2.4, 1.6, 0.04), M(0xbfe0ff, { transparent: true, opacity: 0.35 }), 1.6, 1.3, -0.85);
  return g;
}
export function buildBus(col = 0x2a8ad8) {
  const g = new THREE.Group(), add = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  add(2.5, 2.6, 10.5, M(0xf4f4f2, { roughness: 0.4 }), 0, 1.75, 0); add(2.52, 0.5, 10.52, M(col), 0, 0.9, 0); add(2.54, 0.9, 9.4, M(0x2a3a4a, { metalness: 0.4, roughness: 0.2 }), 0, 2.3, -0.3);
  add(2.3, 1.0, 0.05, M(0x2a3a4a, { metalness: 0.4, roughness: 0.2 }), 0, 2.2, 5.26); add(1.6, 0.3, 0.05, M(0x1a1a1a, { emissive: 0xffa83a, emissiveIntensity: 0.9 }), 0, 3.0, 5.27);
  for (const z of [-3.6, 3.4]) for (const x of [-1.2, 1.2]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 12), M(0x1a1a1a)); t.rotation.z = Math.PI / 2; t.position.set(x, 0.5, z); g.add(t); }
  return g;
}
export function buildTaxi() {
  const m = buildCar('sedan', '#f2c21d', { simple: true }), d = m.userData.dims || { H: 1.5 };
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.3), M(0xffffff, { emissive: 0xffd23a, emissiveIntensity: 0.6 })); sign.position.set(0, (d.H || 1.5) + 0.16, 0); m.add(sign);
  return m;
}
const stopObjs = new Map(), busPool = [];
let tick = 0;
export function update(dt, px, pz, t) {
  if (!scene) return;
  tick -= dt;
  if (tick <= 0) {
    tick = 1.0;
    const want = new Set();
    for (const ln of LINES) { if (Math.abs(ln.cx - px) > 700 || Math.abs(ln.cz - pz) > 700) continue; for (const s of ln.stops) if (Math.hypot(s.sx - px, s.sz - pz) < 380) want.add(s); }
    for (const [s, o] of stopObjs) if (!want.has(s)) { scene.remove(o); stopObjs.delete(s); }
    for (const s of want) if (!stopObjs.has(s)) { const o = buildStop(s.line.col); o.position.set(s.sx, 0, s.sz); o.rotation.y = Math.atan2(s.sx - s.x, s.sz - s.z); scene.add(o); stopObjs.set(s, o); }
  }
  // 走っているバス：近い路線に2台ずつ（時間で位置が決まる）
  let used = 0;
  for (const ln of LINES) {
    if (Math.abs(ln.cx - px) > 650 || Math.abs(ln.cz - pz) > 650) continue;
    const R = routeOf(ln); if (R.bad) continue;
    for (let k = 0; k < 2; k++) {
      if (used >= 8) break;
      const b = busPool[used] ||= (() => { const m = buildBus(); scene.add(m); return m; })(); used++;
      const sp = 9, raw = t * sp + k * R.len / 2 + ln.id * 97;
      // バス停の前では少し止まる
      let s = raw % R.len; for (const a of R.at) { const d = s - a; if (d >= 0 && d < 30) { s = a + Math.max(0, d - 18) * 2.5; break; } }
      const [x, z, h] = pointAt(R, s), lx = Math.cos(h) * 2.2, lz = -Math.sin(h) * 2.2;
      b.visible = Math.hypot(x - px, z - pz) < 420; b.position.set(x + lx, 0, z + lz); b.rotation.y = h;
    }
  }
  for (let i = used; i < busPool.length; i++) busPool[i].visible = false;
}

// ---------- 乗る ----------
// バス：from から to まで（ぐるっと回る向き）
export function rideBus(from, to, model) {
  const ln = from.line, R = routeOf(ln); if (R.bad) return false;
  if (S.money < BUS_FARE) return false; GM.addMoney(-BUS_FARE, `路線バス（${ln.id}番）`);
  const a = R.at[from.k], b = R.at[to.k], len = ((b - a) % R.len + R.len) % R.len, pts = [];
  for (let s = 0; s <= len; s += 8) { const [x, z, h] = pointAt(R, a + s); pts.push([x + Math.cos(h) * 2.2, 0, z - Math.sin(h) * 2.2]); }
  const [ex, ez] = pointAt(R, b); pts.push([ex, 0, ez]);
  return D.startCustom({ id: 'bus', n: `まちバス ${ln.id}番`, pts, speed: 12, model, back: { x: to.sx, z: to.sz }, cam: [16, 7], dispose: true,
    speedAt: (Rr) => { const left = Rr.path.len - Rr.s; return Math.min(12, 3 + Rr.s * 0.5, 3 + left * 0.4); },
    onEnd: () => GM.emit('bus') });
}
// タクシー：道路にそって目的地まで。料金は はじめの1kmが500円、そのあと300mごとに100円
export function taxiFare(m) { return 500 + Math.max(0, Math.ceil((m - 1000) / 300)) * 100; }
export function rideTaxi(sx, sz, tx, tz, model, onDone, meter) {
  const r = findRoute(sx, sz, tx, tz); if (!r || r.length < 2) return false;
  const len = routeLength(r); let cur = 500;
  const pts = r.map(([x, z], i) => { const n = r[Math.min(r.length - 1, i + 1)], p = r[Math.max(0, i - 1)], h = Math.atan2(n[0] - p[0], n[1] - p[1]); return [x + Math.cos(h) * 2, 0, z - Math.sin(h) * 2]; });
  return D.startCustom({ id: 'taxi', n: `タクシー（約${(len / 1000).toFixed(1)}km）`, pts, speed: 16, model, back: { x: tx, z: tz }, cam: [9, 4], dispose: true,
    speedAt: (Rr) => { const left = Rr.path.len - Rr.s; return Math.min(16, 4 + Rr.s * 0.6, 3 + left * 0.5); },
    tick: (Rr) => { cur = taxiFare(Rr.s); meter && meter(cur); },
    onEnd: () => { GM.addMoney(-cur, 'タクシー'); meter && meter(null); onDone && onDone(cur, len); } });
}
