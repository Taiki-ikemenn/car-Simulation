// まちのあたらしい建物：駅（きっぷと改札）・遊園地・空港・フェリーなどの外の見た目と仕組み
import * as THREE from 'three';
import * as GM from './game.js';
import * as G from './worldgen.js';
import * as D from './drive.js';
import { extraCols } from './worldrender.js';

const S = () => GM.S;
let scene, notify = () => {}, sfx = () => {}, hooks = {};
const MS = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.6, metalness: o.m ?? 0, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, flatShading: !!o.f, transparent: !!o.op, opacity: o.op ?? 1 });
function box(g, w, h, d, m, x, y, z) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
function cyl(g, a, b, h, m, x, y, z, n = 12) { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
// 施設のローカル座標（+z が正面）→ ワールド
export function toWorld(f, lx, lz) { const c = Math.cos(f.rot), s = Math.sin(f.rot); return [f.x + lx * c + lz * s, f.z - lx * s + lz * c]; }
function toLocal(f, x, z) { const dx = x - f.x, dz = z - f.z, c = Math.cos(f.rot), s = Math.sin(f.rot); return [dx * c - dz * s, dx * s + dz * c]; }

// =====================================================================
// 駅
// =====================================================================
export const STATIONS = G.STATIONS;
export const FARE = 1;   // 1駅 1円
export function stationOf(f) { return f.st || G.STATION_BY_KEY.get(f.bi + ',' + f.bj); }
export function destOf(from, n, dir) { const N = STATIONS.length; return STATIONS[(((from + dir * n) % N) + N) % N]; }
export function buyTicket(from, n, dir) {
  n = Math.max(1, Math.min(STATIONS.length - 1, Math.floor(n)));
  const price = FARE * n; if (S().money < price) return null;
  const to = destOf(from, n, dir);
  GM.addMoney(-price, `きっぷ（${n}駅）`);
  if (GM.has('kippu')) GM.take('kippu', 99);
  GM.give('kippu', 1); S().ticket = { from, to: to.idx, n, price };
  sfx('coin'); return to;
}
function stationFacility(st) { return G.facilityAt(st.bi, st.bj); }
function buildStationExtras(f) {
  const g = new THREE.Group(); g.position.set(f.x, 0, f.z); g.rotation.y = f.rot;
  const zf = f.d / 2 + 3.4, gates = [];
  box(g, 14, 0.06, 4, MS(0xb8b4ac), 0, 0.03, zf);
  for (let k = -2; k <= 2; k++) {   // 改札機（5台、4つの通路）
    const x = k * 1.6;
    box(g, 0.34, 1.0, 1.6, MS(0xe8ecf0, { r: 0.3 }), x, 0.5, zf); box(g, 0.36, 0.06, 1.62, MS(0x2a8a4a), x, 1.02, zf);
    box(g, 0.2, 0.1, 0.3, MS(0x2a2a2e, { e: 0x3aff8a, ei: 0.4 }), x, 1.06, zf + 0.4);
    if (k < 2) for (const sd of [-1, 1]) { const flap = new THREE.Group(); flap.position.set(x + (sd < 0 ? 0.17 : 1.43), 0.75, zf); g.add(flap); box(flap, 0.6, 0.5, 0.05, MS(0xd8402a, { op: 0.9 }), sd < 0 ? 0.3 : -0.3, 0, 0); flap.userData.sd = sd; gates.push(flap); }
  }
  for (const sx of [-5.6, 5.6]) {   // 券売機
    box(g, 1.3, 1.9, 0.7, MS(0x2a6a3a), sx, 0.95, f.d / 2 + 1.6); box(g, 1.0, 0.7, 0.05, MS(0x9ad8ff, { e: 0x3a8ad8, ei: 0.5 }), sx, 1.35, f.d / 2 + 1.97);
    box(g, 1.0, 0.2, 0.08, MS(0xf2c21d), sx, 0.75, f.d / 2 + 1.97);
  }
  // ホームの屋根と線路（建物の横）
  const pl = new THREE.Group(); pl.position.set(f.w / 2 + 6, 0, 0); g.add(pl);
  box(pl, 6, 1, f.d + 10, MS(0xc8c4bc), 0, 0.5, 0); box(pl, 7, 0.2, f.d + 8, MS(0x2a8a4a), 0, 4.2, 0);
  for (const z of [-f.d / 2, 0, f.d / 2]) cyl(pl, 0.12, 0.12, 3.2, MS(0x8a8a90), 0, 2.6, z, 6);
  for (const x of [4.2, 5.8]) box(pl, 0.12, 0.15, f.d + 30, MS(0x8a8a8a, { m: 0.6 }), x, 0.08, 0);
  // 止まっている電車
  const tr = new THREE.Group(); tr.position.set(5, 0, 0); pl.add(tr);
  box(tr, 2.8, 3, f.d + 6, MS(0xf2f4f6, { r: 0.4 }), 0, 1.9, 0); box(tr, 2.82, 0.4, f.d + 6.02, MS(0x2a8a4a), 0, 1.3, 0); box(tr, 2.84, 0.9, f.d + 5, MS(0x2a3a4a, { m: 0.5, r: 0.2 }), 0, 2.5, 0);
  g.userData.gates = gates; g.userData.zf = zf;
  return g;
}
let gateAnim = null;
export function useGate(f) {
  const st = stationOf(f), tk = S().ticket;
  if (!GM.has('kippu') || !tk) return 'noticket';
  const dest = STATIONS[tk.to]; if (!dest) return 'noticket';
  GM.take('kippu', 1); S().ticket = null; sfx('gate');
  const ex = extras.get(f.id); if (ex) gateAnim = { g: ex.g, t: 0 };
  GM.emit('train', { n: tk.n });
  setTimeout(() => {
    const df = stationFacility(dest); if (!df) return;
    const [x, z] = toWorld(df, 0, df.d / 2 + 6.2);
    hooks.teleport(x, z, df.rot, () => { notify(`${dest.name}に着きました（${tk.n}駅）`, 'good', 'route'); sfx('bell'); });
  }, 900);
  return dest;
}

// =====================================================================
// 遊園地（観覧車とジェットコースター）
// =====================================================================
function coasterLocal(f) {
  const out = [], zc = -f.d / 2 - 28, R = 22;
  for (let k = 0; k <= 64; k++) {
    const a = k / 64 * Math.PI * 2, x = Math.cos(a) * 34, z = zc + Math.sin(a) * R;
    const y = 4 + 10 * Math.max(0, Math.sin(a * 2 + 0.6)) + (k < 12 ? k * 1.4 : 0) * (k < 12 ? 1 : 0) + 6 * Math.sin(a * 3) ** 2;
    out.push([x, y, z]);
  }
  return out;
}
function buildAmusementExtras(f) {
  const g = new THREE.Group(); g.position.set(f.x, 0, f.z); g.rotation.y = f.rot;
  // 観覧車
  const wx = f.w / 2 + 16, R = 15, wheel = new THREE.Group(); wheel.position.set(wx, R + 3, 0); g.add(wheel);
  for (const sz of [-1.2, 1.2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.25, 6, 48), MS(0xf2f2f2, { m: 0.3 })); t.position.z = sz; wheel.add(t); }
  for (let k = 0; k < 12; k++) { const sp = box(wheel, 0.15, R * 2, 0.15, MS(0xd8d8d8), 0, 0, 0); sp.rotation.z = k * Math.PI / 12; }
  const gonds = [];
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, gd = new THREE.Group(); gd.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); wheel.add(gd); box(gd, 1.6, 1.6, 1.6, MS([0xe84a3a, 0xf2c21d, 0x3a8ad8, 0x4ac05a, 0xe86a9a, 0xa83ad8][k % 6]), 0, -1.2, 0); box(gd, 1.62, 0.6, 1.3, MS(0x9ad8ff, { op: 0.7 }), 0, -0.9, 0); gonds.push(gd); }
  for (const sz of [-2.2, 2.2]) for (const sx of [-1, 1]) { const leg = box(g, 0.5, R + 4, 0.5, MS(0xd8d8d8), wx + sx * 4.5, (R + 3) / 2, sz); leg.rotation.z = sx * 0.28; }
  extraCols.push(...[[wx, 0]].map(([lx, lz]) => { const [x, z] = toWorld(f, lx, lz); return { x0: x - 5.5, x1: x + 5.5, z0: z - 5.5, z1: z + 5.5, h: 3, fid: f.id }; }));
  // ジェットコースター
  const pts = coasterLocal(f).map(p => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.35, 6, true), MS(0xe84a3a, { m: 0.4 })); g.add(tube);
  for (let k = 0; k < 32; k++) { const p = curve.getPoint(k / 32); cyl(g, 0.15, 0.15, p.y, MS(0x8a8a90), p.x, p.y / 2, p.z, 6); }
  g.userData.wheel = wheel; g.userData.gonds = gonds; g.userData.wx = wx; g.userData.R = R; g.userData.curve = curve;
  return g;
}
function rideModel(kind) {
  const g = new THREE.Group();
  if (kind === 'gondola') { box(g, 1.6, 1.6, 1.6, MS(0xf2c21d), 0, 0, 0); box(g, 1.62, 0.6, 1.3, MS(0x9ad8ff, { op: 0.6 }), 0, 0.3, 0); }
  else if (kind === 'coaster') { for (let k = 0; k < 3; k++) { box(g, 1.6, 0.9, 2.2, MS(0xe84a3a), 0, 0.5, -k * 2.4); box(g, 1.2, 0.5, 0.2, MS(0x2a2a2e), 0, 1.1, -k * 2.4 + 0.6); } }
  else if (kind === 'plane') {
    box(g, 3.6, 3.6, 30, MS(0xf6f6f8, { r: 0.4 }), 0, 0, 0); const n = new THREE.Mesh(new THREE.SphereGeometry(1.8, 14, 10), MS(0xf6f6f8)); n.scale.set(1, 1, 1.8); n.position.z = 15; g.add(n);
    box(g, 32, 0.4, 5, MS(0xd8dce2), 0, -0.6, 0); box(g, 10, 0.3, 2.4, MS(0xd8dce2), 0, 0.4, -13); box(g, 0.3, 5, 3.4, MS(0x3a6ad8), 0, 3, -13.4);
    box(g, 3.62, 0.6, 26, MS(0x3a6ad8), 0, -0.6, 0); for (const sx of [-7, 7]) cyl(g, 0.9, 0.9, 3.4, MS(0x8a8a90), sx, -1.4, 1.5, 12).rotation.x = Math.PI / 2;
  } else if (kind === 'ferry') {
    box(g, 9, 3, 34, MS(0xf6f6f2), 0, 0.5, 0); box(g, 9.02, 0.8, 34.02, MS(0x1a6ad8), 0, -0.6, 0); box(g, 7, 4, 14, MS(0xe8ecf0), 0, 4, -6); box(g, 7.1, 1.2, 14.1, MS(0x2a3a4a, { m: 0.5, r: 0.2 }), 0, 4.5, -6); cyl(g, 1, 1.2, 3, MS(0xd8402a), 0, 7.5, -9, 10);
  }
  return g;
}
const rideModels = {};
function rm(kind) { return rideModels[kind] ||= rideModel(kind); }
export function rideFerris(f) {
  const ex = extras.get(f.id); if (!ex) return false;
  const u = ex.g.userData, c = Math.cos(f.rot), s = Math.sin(f.rot), pts = [];
  for (let k = 0; k <= 48; k++) { const a = -Math.PI / 2 + k / 48 * Math.PI * 2, lx = u.wx + Math.cos(a) * u.R, ly = u.R + 3 + Math.sin(a) * u.R - 1.2; const [x, z] = toWorld(f, lx, 1.8); pts.push([x, ly, z]); }
  const [bx, bz] = toWorld(f, 0, f.d / 2 + 2.5);
  return D.startCustom({ id: 'ferris', n: '観覧車', pts, speed: 1.6, model: rm('gondola'), back: { x: bx, z: bz }, cam: [9, 1.5], tick: (R) => { R.m.rotation.set(0, f.rot, 0); } });
}
export function rideCoaster(f) {
  const ex = extras.get(f.id); if (!ex) return false;
  const curve = ex.g.userData.curve, pts = [];
  for (let k = 0; k <= 200; k++) { const p = curve.getPoint(k / 200), [x, z] = toWorld(f, p.x, p.z); pts.push([x, p.y + 0.4, z]); }
  const [bx, bz] = toWorld(f, 0, f.d / 2 + 2.5);
  let prevY = pts[0][1];
  return D.startCustom({ id: 'coaster', n: 'ジェットコースター', pts, speed: 12, model: rm('coaster'), back: { x: bx, z: bz }, cam: [7, 2.5],
    speedAt: (R) => { const i = Math.min(pts.length - 1, Math.floor(R.s / R.path.len * pts.length)), y = pts[i][1]; const v = Math.max(6, 22 - y * 0.9); prevY = y; return v; } });
}
// =====================================================================
// 空港とフェリー
// =====================================================================
function buildAirportExtras(f) {
  const g = new THREE.Group(); g.position.set(f.x, 0, f.z); g.rotation.y = f.rot;
  const rw = box(g, 12, 0.06, 80, MS(0x4a4a50), f.w / 2 + 12, 0.04, -10); rw.receiveShadow = true;
  for (let k = 0; k < 12; k++) box(g, 0.5, 0.07, 3, MS(0xffffff), f.w / 2 + 12, 0.05, -45 + k * 6.5);
  const pl = rideModel('plane'); pl.position.set(f.w / 2 + 12, 2.6, -18); pl.scale.setScalar(0.7); g.add(pl);
  box(g, 3, 16, 3, MS(0xe8e8e4), -f.w / 2 - 4, 8, -f.d / 2 + 2); box(g, 5, 3, 5, MS(0x3a6ad8, { op: 0.8 }), -f.w / 2 - 4, 17, -f.d / 2 + 2);
  return g;
}
function buildFerryExtras(f) {
  const g = new THREE.Group(); g.position.set(f.x, 0, f.z); g.rotation.y = f.rot;
  for (let k = 0; k < 10; k++) box(g, 6, 0.4, 4, MS(0x8a6a4a), f.w / 2 + 8, 0.25, -f.d / 2 - k * 4 + 10);
  const fe = rideModel('ferry'); fe.position.set(f.w / 2 + 18, 0, -10); fe.scale.setScalar(0.7); g.add(fe);
  return g;
}
export function flights(f) { return G.AIRPORTS.filter(a => !(a.bi === f.bi && a.bj === f.bj)).map(a => ({ ...a, f: G.facilityAt(a.bi, a.bj) })).filter(a => a.f); }
export function ferries(f) { return G.FERRIES.filter(a => !(a.bi === f.bi && a.bj === f.bj)).map(a => ({ ...a, f: G.facilityAt(a.bi, a.bj) })).filter(a => a.f); }
export const FLIGHT_FEE = 3000, FERRY_FEE = 1500;
export function fly(f, to) {
  const fee = S().city && S().city.passport ? FLIGHT_FEE / 2 : FLIGHT_FEE; if (S().money < fee) return false; GM.addMoney(-fee, `飛行機（${to.isl}）`);
  const [ax, az] = toWorld(f, f.w / 2 + 12, -40), [ax2, az2] = toWorld(f, f.w / 2 + 12, 30);
  const t = to.f, [bx, bz] = toWorld(t, t.w / 2 + 12, 30), [bx2, bz2] = toWorld(t, t.w / 2 + 12, -40);
  const L = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
  const pts = [[ax, 2.6, az], [ax2, 2.6, az2], [ax2 + (mx - ax2) * 0.15, 120, az2 + (mz - az2) * 0.15], [mx, Math.min(420, 160 + L * 0.03), mz], [bx2 + (mx - bx2) * 0.15, 120, bz2 + (mz - bz2) * 0.15], [bx2, 2.6, bz2], [bx, 2.6, bz]];
  const [dx, dz] = toWorld(t, 0, t.d / 2 + 2.5);
  return D.startCustom({ id: 'plane', n: '飛行機', pts, speed: 70, model: rm('plane'), back: { x: dx, z: dz }, cam: [48, 10],
    speedAt: (R) => { const r = R.s / R.path.len; return r < 0.04 || r > 0.96 ? 22 : 70; }, onEnd: () => notify(`${to.isl}の空港に着きました`, 'good', 'wind') });
}
export function sail(f, to, car) {
  if (S().money < FERRY_FEE) return false; GM.addMoney(-FERRY_FEE, `フェリー（${to.isl}）`);
  const out = (ff) => { const I = G.islandOf(ff.x, ff.z) || G.MAIN_ISLAND; const dx = ff.x - I.x, dz = ff.z - I.z, L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
  const [o1x, o1z] = out(f), [o2x, o2z] = out(to.f);
  let s1 = 200; while (s1 < 3000 && G.islandOf(f.x + o1x * s1, f.z + o1z * s1)) s1 += 100;
  let s2 = 200; while (s2 < 3000 && G.islandOf(to.f.x + o2x * s2, to.f.z + o2z * s2)) s2 += 100;
  const pts = [[f.x + o1x * 30, 0, f.z + o1z * 30], [f.x + o1x * (s1 + 300), 0, f.z + o1z * (s1 + 300)], [to.f.x + o2x * (s2 + 300), 0, to.f.z + o2z * (s2 + 300)], [to.f.x + o2x * 30, 0, to.f.z + o2z * 30]];
  const [dx, dz] = toWorld(to.f, 0, to.f.d / 2 + 2.5);
  return D.startCustom({ id: 'ferry', n: 'フェリー', pts, speed: 60, model: rm('ferry'), back: { x: dx, z: dz }, cam: [40, 14],
    onEnd: () => { notify(`${to.isl}に着きました${car ? '（車もいっしょ）' : ''}`, 'good', 'boat'); if (car) hooks.moveCar(car, to.f); } });
}

// =====================================================================
// 外の見た目の管理
// =====================================================================
const extras = new Map();
let chk = 0;
export function update(dt, loaded) {
  chk -= dt;
  if (chk <= 0) {
    chk = 1.2; const ids = new Set();
    for (const f of loaded || []) {
      if (!['station', 'amusement', 'airport', 'ferry'].includes(f.kind)) continue;
      ids.add(f.id);
      if (!extras.has(f.id)) { const g = f.kind === 'station' ? buildStationExtras(f) : f.kind === 'amusement' ? buildAmusementExtras(f) : f.kind === 'airport' ? buildAirportExtras(f) : buildFerryExtras(f); scene.add(g); extras.set(f.id, { g, f }); }
    }
    for (const [id, e] of extras) if (!ids.has(id)) { scene.remove(e.g); extras.delete(id); for (let i = extraCols.length - 1; i >= 0; i--) if (extraCols[i].fid === id) extraCols.splice(i, 1); }
  }
  for (const e of extras.values()) if (e.g.userData.wheel) { e.g.userData.wheel.rotation.z += dt * 0.05; for (const gd of e.g.userData.gonds) gd.rotation.z = -e.g.userData.wheel.rotation.z; }
  if (gateAnim) { gateAnim.t += dt; const a = Math.min(1, gateAnim.t / 0.35) * 1.4; for (const fl of gateAnim.g.userData.gates) fl.rotation.y = a * fl.userData.sd; if (gateAnim.t > 2.5) { for (const fl of gateAnim.g.userData.gates) fl.rotation.y = 0; gateAnim = null; } }
}
// 歩いているときのボタン（駅は建物の中に入らずに、券売機と改札）
export function walkPrompt(x, z, ui) {
  for (const { f } of extras.values()) {
    if (f.kind !== 'station') continue;
    const [lx, lz] = toLocal(f, x, z);
    if (lz < f.d / 2 - 1 || lz > f.d / 2 + 8 || Math.abs(lx) > 8) continue;
    if (Math.abs(Math.abs(lx) - 5.6) < 1.4 && lz < f.d / 2 + 3.4) return [`きっぷを買う（${stationOf(f).name}の券売機）`, () => ui.ticket(f)];
    if (Math.abs(lx) < 3.6) return GM.has('kippu') && S().ticket ? [`改札にきっぷを入れる（${STATIONS[S().ticket.to].name}まで）`, () => { const r = useGate(f); if (r === 'noticket') ui.noTicket(); }] : ['改札（先に券売機できっぷを買ってね）', () => ui.noTicket()];
  }
  return null;
}
export function init(sc, o) {
  scene = sc; notify = o.notify || notify; sfx = o.sfx || sfx; hooks = o;
  // 落とし物：歩いているとたまに見つかる
  GM.onEvent((ev, d) => { if (ev === 'move' && d.mode === 'walk' && d.d > 0 && Math.random() < d.d / 9000 && !GM.has('lost_wallet')) { GM.give('lost_wallet', 1); notify('道に落とし物のさいふが落ちていた。交番にとどけよう', '', 'wallet'); } });
}
// ローンの利子（1日 0.3%）
let lastDay = null;
export function tick() {
  const d = GM.dateOf().day; if (lastDay === null) lastDay = d;
  if (d !== lastDay) { const L = S().loan; if (L && L.bal > 0) { const add = Math.ceil(L.bal * 0.003 * (d - lastDay)); L.bal += add; } lastDay = d; }
}
