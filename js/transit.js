// 路線バス（バス停・走っているバス・乗る）とタクシー
import * as THREE from 'three';
import * as G from './worldgen.js';
import * as GM from './game.js';
import { S } from './game.js';
import { findRoute, routeLength } from './mapdraw.js';
import { buildCar, buildHuman } from './models.js';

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

// =====================================================================
// 電車（線路を走る4両編成）と踏切（しゃだん機・警報灯・カンカン）
// =====================================================================
export function buildTrainCar(front) {
  const g = new THREE.Group(), add = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  add(2.9, 3.0, 18, M(0xf2f4f6, { roughness: 0.35, metalness: 0.2 }), 0, 2.1, 0);
  add(2.92, 0.36, 18.02, M(0x2a8a4a), 0, 1.25, 0); add(2.92, 0.14, 18.02, M(0xf2a020), 0, 1.5, 0);
  add(2.95, 0.95, 16.4, M(0x2a3a4a, { metalness: 0.5, roughness: 0.15 }), 0, 2.6, 0);
  for (const z of [-5, 5]) for (const x of [-1.48, 1.48]) add(0.04, 2.0, 1.3, M(0x5a6a7a), x, 2.0, z);
  add(2.4, 0.5, 14, M(0x8a8e94), 0, 3.75, 0);
  if (front) { add(2.6, 1.3, 0.06, M(0x1a2a3a, { metalness: 0.5, roughness: 0.1 }), 0, 2.6, 9.02); add(0.4, 0.2, 0.05, M(0xffffff, { emissive: 0xffffee, emissiveIntensity: 1 }), -0.9, 1.6, 9.03); add(0.4, 0.2, 0.05, M(0xffffff, { emissive: 0xffffee, emissiveIntensity: 1 }), 0.9, 1.6, 9.03); add(1.2, 0.3, 0.05, M(0x1a1a1a, { emissive: 0xffa83a, emissiveIntensity: 0.8 }), 0, 3.3, 9.03); }
  const pan = add(0.06, 0.9, 1.4, M(0x3a3a3e), 0, 4.4, -3); pan.rotation.x = 0.4;
  return g;
}
// 先頭車両の中（一人称で乗るとき用）：床・ロングシート・つり革・手すり・乗っている人
export function addTrainInterior(g) {
  const I = new THREE.Group(); g.add(I);
  const add = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); I.add(o); return o; };
  add(2.7, 0.08, 17.6, M(0x8a7a6a), 0, 1.06, 0);                              // 床
  add(2.7, 0.06, 17.6, M(0xf2f2ee, { emissive: 0xffffff, emissiveIntensity: 0.25 }), 0, 3.5, 0);   // 天井
  for (const z of [-4.5, 0, 4.5]) add(0.5, 0.04, 2.6, M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 }), 0, 3.46, z);   // 蛍光灯
  for (const x of [-1.38, 1.38]) {
    add(0.06, 0.95, 17.6, M(0xdcdad2), x, 1.55, 0);                            // 窓の下のかべ
    add(0.06, 0.32, 17.6, M(0xdcdad2), x, 3.3, 0);                             // 窓の上
    for (const z of [-5, 5]) add(0.08, 2.4, 1.3, M(0x9aa0a8), x, 2.25, z);     // ドア
    for (const [z0, z1] of [[-8.6, -5.8], [-4.2, 4.2], [5.8, 8.6]]) {         // ロングシート
      const len = z1 - z0, zc = (z0 + z1) / 2, sx = x * 0.8;
      add(0.48, 0.12, len, M(0x2a7a4a), sx, 1.55, zc); add(0.12, 0.5, len, M(0x2a7a4a), x * 0.93, 1.85, zc);
    }
    add(0.04, 0.04, 17, M(0xc8ccd2, { metalness: 0.6, roughness: 0.3 }), x * 0.62, 3.15, 0);   // つり革の棒
    for (let z = -8; z <= 8; z += 0.9) { if (Math.abs(Math.abs(z) - 5) < 0.8) continue; const st = add(0.02, 0.28, 0.02, M(0xe8e8e8), x * 0.62, 2.98, z); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12), M(0xf2f2f2)); ring.position.set(x * 0.62, 2.8, z); I.add(ring); }
  }
  for (const z of [-5, 5]) for (const x of [-0.5, 0.5]) add(0.04, 2.4, 0.04, M(0xc8ccd2, { metalness: 0.6, roughness: 0.3 }), x, 2.3, z);   // 手すり
  // 乗っている人（すわっている人・立っている人）
  const seats = [[-1.1, -7.6], [-1.1, -6.6], [-1.1, -3], [-1.1, -1.2], [-1.1, 1.8], [-1.1, 3.4], [1.1, -7.2], [1.1, -2.2], [1.1, -0.4], [1.1, 2.6], [1.1, 7.2]];
  seats.forEach(([x, z], k) => {
    const h = buildHuman(k * 13 + 5); h.position.set(x, 1.1, z); h.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    const legs = h.userData.legs; if (legs) legs.forEach(l => l.rotation.x = -1.45);
    h.position.y = 1.1 - 0.38; h.position.x = x * 0.92; I.add(h);
  });
  [[0.2, -2.5, 0], [-0.3, 3.2, Math.PI], [0.35, 6.4, 2], [-0.2, -6, 1]].forEach(([x, z, r], k) => { const h = buildHuman(k * 29 + 77); h.position.set(x, 1.1, z); h.rotation.y = r; I.add(h); });
  return I;
}
// 赤いランプの光（スプライト）
let glowTex = null;
function glowSprite() {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,80,60,0.9)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sp.scale.set(1.3, 1.3, 1); sp.visible = false; return sp;
}
function buildCrossing(cr) {
  // 道路の両がわに：警報機（赤いランプ2つ・×の看板・黄色と黒の柱）としゃだん機（黄色と黒のさお）
  const g = new THREE.Group(), lamps = [], glows = [], arms = [], armLamps = [];
  const hw = G.ROAD_HALF[cr.k] || 7, ra = cr.vert ? 0 : Math.PI / 2;   // 道路の向き
  const YEL = 0xf8d018, BLK = 0x141414;
  for (const side of [-1, 1]) {
    const p = new THREE.Group(); p.rotation.y = ra + (side < 0 ? Math.PI : 0); g.add(p);
    const px = -hw + 0.6, pz = -3.6;   // 線路の手前、道路の左はし
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.6, 8), M(0xe8e8e8)); post.position.set(px, 1.8, pz); p.add(post);
    for (let k = 0; k < 6; k++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.25, 8), M(k % 2 ? BLK : YEL)); st.position.set(px, 0.15 + k * 0.25, pz); p.add(st); }
    // ×の看板（黄色に黒のふち）
    const xs = new THREE.Group(); xs.position.set(px, 3.25, pz + 0.05); p.add(xs);
    for (const a of [0.62, -0.62]) { const bb = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.26, 0.04), M(BLK)); bb.rotation.z = a; xs.add(bb); const b = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.18, 0.06), M(YEL)); b.rotation.z = a; xs.add(b); }
    // ランプ（黒い板・ひさし・赤いレンズ）。道路側から見えるように前向き
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.5, 0.04), M(BLK)); plate.position.set(px, 2.5, pz + 0.02); p.add(plate);
    for (const dx of [-0.33, 0.33]) {
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 14, 1, true, -Math.PI / 2, Math.PI), M(BLK, { side: THREE.DoubleSide })); hood.rotation.x = Math.PI / 2; hood.position.set(px + dx, 2.5, pz + 0.12); p.add(hood);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 16), M(0x4a0c08, { emissive: 0xff2a1a, emissiveIntensity: 0 })); l.rotation.x = Math.PI / 2; l.position.set(px + dx, 2.5, pz + 0.06); p.add(l); lamps.push(l);
      const gl = glowSprite(); gl.position.set(px + dx, 2.5, pz + 0.25); p.add(gl); glows.push(gl);
    }
    // しゃだん機の箱と、さお（黄色と黒のしま。先に赤い反射）
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 0.45), M(0xe8e8e8)); box.position.set(px + 0.1, 0.6, pz - 0.5); p.add(box);
    const arm = new THREE.Group(); arm.position.set(px + 0.35, 1.0, pz - 0.5); p.add(arm);
    const len = Math.max(3, hw - 0.4), n = Math.ceil(len / 0.5);
    for (let k = 0; k < n; k++) { const seg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.13), M(k % 2 ? BLK : YEL, { emissive: k % 2 ? 0 : YEL, emissiveIntensity: k % 2 ? 0 : 0.12 })); seg.position.set(0.25 + k * 0.5, 0, 0); arm.add(seg); }
    for (const t of [0.45, 0.85]) { const al = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.16), M(0x4a0c08, { emissive: 0xff2a1a, emissiveIntensity: 0 })); al.position.set(len * t, 0.1, 0); arm.add(al); armLamps.push(al); }
    arms.push(arm);
  }
  g.position.set(cr.x, 0, cr.z);
  g.userData = { lamps, glows, arms, armLamps, a: 0 };
  return g;
}
const crossObjs = new Map(), trainPool = [];
let ringT = 0;
export function updateRail(dt, px, pz, t, sfxBell) {
  if (!scene || !G.RAIL.len) return;
  // 踏切（近くだけ）
  if (tick > 0.95) {
    const want = new Set(); for (const c of G.RAIL.cross) if (Math.abs(c.x - px) < 330 && Math.abs(c.z - pz) < 330) want.add(c);
    for (const [c, o] of crossObjs) if (!want.has(c)) { scene.remove(o); crossObjs.delete(c); }
    for (const c of want) if (!crossObjs.has(c)) { const o = buildCrossing(c); scene.add(o); crossObjs.set(c, o); }
  }
  let ring = 0;
  for (const [c, o] of crossObjs) {
    const closed = G.crossClosed(c, t), u = o.userData;
    u.a += ((closed ? 1 : 0) - u.a) * Math.min(1, dt * 1.6);
    u.arms.forEach(a => a.rotation.z = (1 - u.a) * 1.45);
    // 赤いランプは左右こうごに点滅（1秒に約1.5回ずつ）
    const ph = Math.floor(performance.now() / 333) % 2;
    u.lamps.forEach((l, i) => { const on = closed && (i % 2) === ph; l.material.emissiveIntensity = on ? 4 : 0.04; u.glows[i].visible = on; });
    u.armLamps.forEach(l => l.material.emissiveIntensity = closed ? 2.5 : 0);
    const d = Math.hypot(c.x - px, c.z - pz); if (closed && d < 160) ring = Math.max(ring || 0, 1 - d / 160);
  }
  // カンカン（近いほど大きく）
  ringT -= dt; if (ring && ringT <= 0) { ringT = 0.42; sfxBell && sfxBell(ring); }
  // 走っている電車（近くだけ）
  let used = 0;
  for (const head of G.trainHeads(t)) {
    const hp = G.railAt(head); if (Math.abs(hp.x - px) > 600 || Math.abs(hp.z - pz) > 600) continue;
    for (let k = 0; k < 4; k++) {
      const m = trainPool[used] ||= (() => { const o = buildTrainCar(used % 4 === 0); scene.add(o); return o; })(); used++;
      const s = head - 9 - k * 19, a = G.railAt(s + 6), b = G.railAt(s - 6), p = G.railAt(s);
      m.visible = s > 0 && s < G.RAIL.len; m.position.set(p.x, p.y + 0.4, p.z); m.rotation.set(0, Math.atan2(a.x - b.x, a.z - b.z), 0);
    }
    if (used >= 32) break;
  }
  for (let i = used; i < trainPool.length; i++) trainPool[i].visible = false;
}
// 電車に乗る：駅 a から 駅 b まで線路を走る（先頭車両はカメラが追いかける、うしろの車両もついてくる）
// 電車の最高速度（設定・電車のディスプレイで変えられる。km/h → m/s）
export function trainTop() { return Math.max(10, +(S.settings.trainSpeed || 250)) / 3.6; }
export function rideTrain(a, b, back, onEnd) {
  const sA = G.RAIL.stS[a], sB = G.RAIL.stS[b]; if (sA < 0 || sB < 0 || sA === sB) return false;
  const dir = sB > sA ? 1 : -1, pts = [], len = Math.abs(sB - sA);
  for (let d = 0; d <= len; d += 6) { const p = G.railAt(sA + d * dir); pts.push([p.x, p.y + 0.4, p.z]); }
  { const p = G.railAt(sB); pts.push([p.x, p.y + 0.4, p.z]); }
  const lead = buildTrainCar(true); addTrainInterior(lead); const tail = [1, 2, 3].map(() => { const o = buildTrainCar(false); scene.add(o); return o; });
  const stops = G.RAIL.stS.filter(s => s >= 0 && (s - sA) * dir > 30 && (sB - s) * dir > 30).map(s => Math.abs(s - sA));
  const info = { dest: G.STATIONS[b].name, stops: G.RAIL.stS.map((s, k) => [s, k]).filter(([s]) => s >= 0 && (s - sA) * dir > 30 && (sB - s) * dir > 30).map(([s, k]) => ({ d: Math.abs(s - sA), n: G.STATIONS[k].name })).sort((p, q) => p.d - q.d) };
  return D.startCustom({ id: 'train', n: `まちライフ鉄道（${G.STATIONS[b].name}ゆき）`, pts, speed: 70, model: lead, back, cam: [26, 7], fp: [0.55, 2.62, 1.5], dispose: true, info,
    speedAt: (R) => { const left = R.path.len - R.s; let near = 1e9; for (const q of stops) near = Math.min(near, Math.abs(q - R.s)); const top = trainTop(), k = Math.max(1, top / 70); return Math.max(4, Math.min(top, 4 + R.s * 0.9 * k, 3 + left * 0.55 * k, 22 + near * 0.8 * k)); },
    tick: (R) => { const s0 = sA + R.s * dir; tail.forEach((o, k) => { const s = s0 - (k + 1) * 19 * dir, p = G.railAt(s), q1 = G.railAt(s + 6 * dir), q2 = G.railAt(s - 6 * dir); o.position.set(p.x, p.y + 0.4, p.z); o.rotation.y = Math.atan2(q1.x - q2.x, q1.z - q2.z); }); },
    onEnd: () => { tail.forEach(o => scene.remove(o)); onEnd && onEnd(); } });
}
