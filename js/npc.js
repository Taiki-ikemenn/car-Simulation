// NPC：道路を走る車（左側通行・信号を守る）と、歩道を歩くゆるふわキャラ
import * as THREE from 'three';
import * as G from './worldgen.js';
import { buildCar, buildCritter, buildHuman, animateChar, moodSprite, labelSprite } from './models.js';
import { signalPhase } from './worldrender.js';
import { NPC_SPECIES, NPC_NAMES, CAR_COLORS, HUMAN_NAMES } from './data.js';

const { L, P, N } = G;
const TYPES = ['kei', 'kei', 'compact', 'compact', 'sedan', 'minivan', 'suv', 'van', 'ev', 'kei_truck', 'luxury', 'sports'];
let scene, traffic = [], peds = [], rnd = Math.random;
const leftVec = (h) => [Math.cos(h), -Math.sin(h)];
const headingOf = (axis, dir) => axis === 'v' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
const laneDist = (k, lane) => k === 3 ? [1.7, 5.0][lane % 2] : k === 2 ? 2.3 : 1.9;
const SPEED = [0, 8, 11.5, 15];
const hasLight = (i, j) => G.nodeCtrl(i, j) === 2;
function turnOf(c, nx) {
  if (nx.axis === c.axis) return 'S';
  const h = headingOf(c.axis, c.dir), h2 = headingOf(nx.axis, nx.dir), lv = leftVec(h);
  return Math.sin(h2) * lv[0] + Math.cos(h2) * lv[1] > 0 ? 'L' : 'R';
}
const travelVec = c => c.axis === 'v' ? [0, c.dir] : [c.dir, 0];

function segKind(axis, line, s) {
  const b = G.blockOf(s);
  return axis === 'v' ? G.vRoad(line, b) : G.hRoad(line, b);
}

// 緊急車両のかざり（赤いランプ・しま模様）
export function decorateEmergency(m, kind) {
  const d = m.userData.dims || { W: 1.8, H: 1.5, L: 4.4 }, W = d.W || 1.8, H = d.H || 1.5, Ln = d.L || 4.4;
  const box = (w, h, l, c, x, y, z, e) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshStandardMaterial({ color: c, emissive: e ? c : 0, emissiveIntensity: e ? 0.2 : 0 })); b.position.set(x, y, z); m.add(b); return b; };
  if (kind === 'police') { box(W + 0.02, 0.45, Ln * 0.98, 0x1a1a1e, 0, 0.55, 0); box(0.7, 0.18, 0.5, 0xffd23a, 0, 0.9, Ln * 0.42); }
  if (kind === 'amb') { box(W + 0.03, 0.22, Ln * 0.95, 0xe83a3a, 0, 0.95, 0); }
  if (kind === 'fire') { box(0.5, 0.3, Ln * 0.8, 0xd8d8d8, 0.4, H + 0.35, -0.2); box(W + 0.02, 0.12, Ln * 0.9, 0xffffff, 0, 0.75, 0); }
  const lr = box(0.5, 0.16, 0.28, 0xff2a2a, -0.3, H + 0.12, 0.1, true), lb = box(0.5, 0.16, 0.28, kind === 'police' ? 0x2a5aff : 0xff2a2a, 0.3, H + 0.12, 0.1, true);
  m.userData.lights = [lr, lb]; m.userData.emerg = kind;
}
// いちばん近い、サイレンを鳴らしている緊急車両
export function nearestSiren(px, pz) { let best = null, bd = 1e9; for (const c of traffic) if (c.active && c.emerg && c.on) { const d = Math.hypot(c.m.position.x - px, c.m.position.z - pz); if (d < bd) { bd = d; best = c; } } return best ? { d: bd, kind: best.emerg } : null; }
export function initNPC(sc, counts) {
  scene = sc;
  for (let k = 0; k < counts.cars; k++) {
    const type = TYPES[k % TYPES.length];
    const m = buildCar(type, CAR_COLORS[(k * 7) % CAR_COLORS.length], { simple: true });
    m.visible = false; scene.add(m);
    traffic.push({ m, active: false, len: m.userData.dims.L, lane: k % 2 });
  }
  // 緊急車両：パトカー2台・救急車1台・消防車1台（サイレンを鳴らして走ることがある）
  for (const kind of ['police', 'police', 'amb', 'fire']) {
    const m = kind === 'police' ? buildCar('sedan', '#f4f4f4', { simple: true }) : kind === 'amb' ? buildCar('minivan', '#f8f8f8', { simple: true }) : buildCar('van', '#d8241a', { simple: true });
    decorateEmergency(m, kind); m.visible = false; scene.add(m);
    traffic.push({ m, active: false, len: m.userData.dims.L, lane: 0, emerg: kind, sirenT: 0, on: false });
  }
  for (let k = 0; k < counts.peds; k++) {
    const human = k % 2 === 1;
    const accent = CAR_COLORS[(k * 5 + 3) % CAR_COLORS.length];
    let sp, name, m;
    if (human) { m = buildHuman(k * 7 + 3); sp = { k: 'human', n: { child: 'こども', elder: 'おとしより', adult: 'おとな' }[m.userData.age] }; name = HUMAN_NAMES[(k * 7) % HUMAN_NAMES.length]; }
    else { sp = NPC_SPECIES[k % NPC_SPECIES.length]; name = NPC_NAMES[(k * 13) % NPC_NAMES.length]; m = buildCritter(sp.k, accent, k); }
    m.visible = false; scene.add(m);
    const sc = m.scale.x, top = human ? 1.95 / sc * (m.userData.age === 'child' ? 0.85 : 1) : 1.75;
    const ms = [0, 1, 2].map(l => { const s = moodSprite(l); s.position.y = top; s.scale.multiplyScalar(1 / sc); s.visible = false; m.add(s); return s; });
    const lb = labelSprite(name); lb.position.y = top + 0.42 / sc; lb.scale.multiplyScalar(1 / sc); lb.visible = false; m.add(lb);
    peds.push({ m, active: false, sp, name, key: name + '_' + sp.k, mood: 1, ms, lb, x: 0, z: 0, h: 0, spd: 1.1 + rnd() * 0.5, tx: 0, tz: 0, wait: 0, hop: 0 });
  }
}

// ---------- 車 ----------
function spawnCar(c, px, pz) {
  for (let tries = 0; tries < 12; tries++) {
    const ang = rnd() * Math.PI * 2, d = 110 + rnd() * 280;
    const x = px + Math.cos(ang) * d, z = pz + Math.sin(ang) * d;
    const axis = rnd() < 0.5 ? 'v' : 'h';
    const line = axis === 'v' ? Math.round((x + G.HALF) / P) : Math.round((z + G.HALF) / P);
    const s = axis === 'v' ? z : x;
    const k = segKind(axis, line, s); if (!k) continue;
    const nodeA = Math.floor((s + G.HALF) / P), fr = (s + G.HALF) / P - nodeA;
    if (fr < 0.2 || fr > 0.8) continue;
    const dir = rnd() < 0.5 ? 1 : -1;
    if (traffic.some(o => o.active && o.axis === axis && o.line === line && Math.abs(o.s - s) < 18)) continue;
    Object.assign(c, { active: true, axis, line, s, dir, k, v: SPEED[k] * 0.7, turn: null, ld: undefined, plan: null, planKey: -1, stopKey: -1, stopT: 0, maxV: SPEED[k] * (0.85 + rnd() * 0.25) });
    c.m.visible = true;
    return true;
  }
  return false;
}
function carPos(c) {
  const h = headingOf(c.axis, c.dir), lv = leftVec(h), ld = c.ld ?? laneDist(c.k, c.lane);
  const base = L(c.line);
  return c.axis === 'v' ? [base + lv[0] * ld, c.s + lv[1] * ld, h] : [c.s + lv[0] * ld, base + lv[1] * ld, h];
}
function chooseTurn(c, node) {
  // node: [i, j]  （v の場合 i=line, j=node）
  const [i, j] = node;
  const opts = [];
  const add = (axis, dir, k, w) => { if (k) opts.push({ axis, dir, k, w }); };
  add('v', 1, G.vRoad(i, j), 0); add('v', -1, G.vRoad(i, j - 1), 0); add('h', 1, G.hRoad(j, i), 0); add('h', -1, G.hRoad(j, i - 1), 0);
  const cand = opts.filter(o => !(o.axis === c.axis && o.dir === -c.dir));
  if (!cand.length) return opts.find(o => o.axis === c.axis && o.dir === -c.dir) || null;
  for (const o of cand) o.w = (o.axis === c.axis ? 3 : 1) * (o.k === 3 ? 1.5 : 1);
  let t = rnd() * cand.reduce((a, o) => a + o.w, 0);
  for (const o of cand) { t -= o.w; if (t <= 0) return o; }
  return cand[0];
}
function updateCar(c, dt, t, player) {
  const ph = signalPhase(t);
  if (c.turn) {
    const T = c.turn; T.t += c.v * dt / T.len;
    const u = Math.min(1, T.t), a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, cc = u * u;
    const x = a * T.p0[0] + b * T.p1[0] + cc * T.p2[0], z = a * T.p0[1] + b * T.p1[1] + cc * T.p2[1];
    const dx = 2 * (1 - u) * (T.p1[0] - T.p0[0]) + 2 * u * (T.p2[0] - T.p1[0]), dz = 2 * (1 - u) * (T.p1[1] - T.p0[1]) + 2 * u * (T.p2[1] - T.p1[1]);
    c.m.position.set(x, 0, z); c.m.rotation.y = Math.atan2(dx, dz);
    c.x = x; c.z = z;
    if (T.t >= 1) { Object.assign(c, T.next); c.s = T.s2; c.turn = null; c.ld = T.ld2; c.maxV = SPEED[c.k] * (0.85 + rnd() * 0.25); }
    c.v = Math.min(c.v + 2 * dt, c.maxV * 0.6);
    spinWheels(c, dt);
    return;
  }
  const nodeIdx = c.dir > 0 ? Math.floor((c.s + G.HALF) / P) + 1 : Math.ceil((c.s + G.HALF) / P) - 1;
  const nodeS = L(nodeIdx);
  const node = c.axis === 'v' ? [c.line, nodeIdx] : [nodeIdx, c.line];
  const nh = G.nodeHalf(node[0], node[1]);
  const dn = (nodeS - c.s) * c.dir;
  let target = c.maxV;
  const nkey = node[0] * 1000 + node[1], ctrl = G.nodeCtrl(node[0], node[1]);
  if (dn < 42 && c.planKey !== nkey) { c.plan = chooseTurn(c, node); c.planKey = nkey; }
  // 車線：右折は右折レーン、それ以外は左側の車線へ
  let ldT = laneDist(c.k, c.lane);
  const [tx, tz] = travelVec(c);
  const prev = c.axis === 'v' ? [c.line, nodeIdx - c.dir] : [nodeIdx - c.dir, c.line];
  const dp = (c.s - L(nodeIdx - c.dir)) * c.dir;
  if (c.k === 2 && dp < 32 && G.armPocket(prev[0], prev[1], tx, tz)) ldT = 3.0;
  if (ctrl && c.plan && dn < 38 && c.k >= 2) {
    const tn = turnOf(c, c.plan);
    let o = ldT;
    if (c.k === 3) o = tn === 'R' ? 1.65 : tn === 'L' ? 8.2 : 4.95;
    else o = G.armPocket(node[0], node[1], -tx, -tz) ? (tn === 'R' ? 0 : 3.0) : 2.25;
    ldT += (o - ldT) * Math.min(1, (38 - dn) / 8);
  }
  if (c.ld === undefined) c.ld = ldT;
  c.ld += (ldT - c.ld) * Math.min(1, dt * 2);
  // 止まれ：一時停止してから進む
  if (ctrl === 1 && c.stopKey !== nkey && G.stopAxis(node[0], node[1]) === c.axis) {
    const stopAt = nh + 5.4;
    target = Math.min(target, Math.max(0, (dn - stopAt) * 0.6));
    if (dn < stopAt + 2 && c.v < 0.5) { c.stopT += dt; if (c.stopT > 1.2) { c.stopKey = nkey; c.stopT = 0; } }
  }
  // 信号
  if (hasLight(node[0], node[1])) {
    const st = c.axis === 'v' ? ph.ns : ph.ew;
    const stopAt = nh + 5.2;
    if (st !== 'g' && dn > stopAt - 1 && !(st === 'y' && dn < stopAt + 6)) target = Math.min(target, Math.max(0, (dn - stopAt) * 0.6));
  }
  // 踏切：しまっていたら手前で止まる
  { const cr = G.CROSS_AT.get(`${c.axis}${c.line}:${G.blockOf(c.s)}`); if (cr && G.crossClosed(cr, t)) { const dd = ((c.axis === 'v' ? cr.z : cr.x) - c.s) * c.dir; if (dd > 1 && dd < 45) target = Math.min(target, Math.max(0, (dd - 7) * 0.6)); } }
  // 前の車
  for (const o of traffic) {
    if (o === c || !o.active || o.turn) continue;
    if (o.axis === c.axis && o.line === c.line && o.dir === c.dir && Math.abs((o.ld ?? 0) - (c.ld ?? 0)) < 1.6) {
      const ds = (o.s - c.s) * c.dir;
      if (ds > 0 && ds < 22) target = Math.min(target, Math.max(0, (ds - 7) * 0.8));
    }
  }
  // プレイヤー
  const [x, z, h] = carPos(c);
  const fx = Math.sin(h), fz = Math.cos(h);
  for (const p of player) {
    const dx = p.x - x, dz = p.z - z, fwd = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
    if (fwd > 0 && fwd < 16 && lat < 2.6) target = Math.min(target, Math.max(0, (fwd - 5.5) * 0.7));
  }
  c.v += THREE.MathUtils.clamp(target - c.v, -9 * dt, 3 * dt);
  c.s += c.v * dt * c.dir;
  c.x = x; c.z = z;
  c.m.position.set(x, 0, z); c.m.rotation.y = h;
  spinWheels(c, dt);
  // 交差点に入ったら曲がる
  if (dn <= nh + 0.5) {
    const nx = (c.planKey === nkey && c.plan) || chooseTurn(c, node);
    c.plan = null; c.planKey = -1;
    if (!nx) { c.dir *= -1; return; }
    const h2 = headingOf(nx.axis, nx.dir), lv2 = leftVec(h2);
    const ld2 = nx.k === 2 && G.armPocket(node[0], node[1], nx.axis === 'v' ? 0 : nx.dir, nx.axis === 'v' ? nx.dir : 0) ? 3.0 : laneDist(nx.k, c.lane);
    const p0 = [x, z];
    const nodeX = L(node[0]), nodeZ = L(node[1]);
    const s2 = (nx.axis === 'v' ? nodeZ : nodeX) + nx.dir * (G.nodeHalf(node[0], node[1]) + 0.5);
    const line2 = nx.axis === 'v' ? node[0] : node[1];
    const p2 = nx.axis === 'v' ? [nodeX + lv2[0] * ld2, s2 + lv2[1] * ld2] : [s2 + lv2[0] * ld2, nodeZ + lv2[1] * ld2];
    let p1;
    if (nx.axis === c.axis) p1 = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2];
    else p1 = c.axis === 'v' ? [p0[0], p2[1]] : [p2[0], p0[1]];
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + 0.01;
    c.turn = { t: 0, p0, p1, p2, len, s2, ld2, next: { axis: nx.axis, dir: nx.dir, k: nx.k, line: line2 } };
  }
}
function spinWheels(c, dt) { for (const w of c.m.userData.wheels) w.rotation.x += c.v * dt / 0.3; }

// ---------- 歩く人 ----------
function cornerPos(i, j, qx, qz) { const o = Math.max(3, G.nodeHalf(i, j) - 1.0); return [L(i) + qx * o, L(j) + qz * o]; }
function spawnPed(p, px, pz) {
  for (let tries = 0; tries < 14; tries++) {
    const ang = rnd() * Math.PI * 2, d = 35 + rnd() * 160;
    const x = px + Math.cos(ang) * d, z = pz + Math.sin(ang) * d;
    const zn = G.zoneAtPos(x, z);
    if (zn === G.Z.PARK || zn === G.Z.CAMP || zn === G.Z.BEACH) {
      const lr = G.lotRect(G.blockOf(x), G.blockOf(z));
      Object.assign(p, { active: true, mode: 'wander', lr, x: lr.x0 + rnd() * (lr.x1 - lr.x0), z: lr.z0 + rnd() * (lr.z1 - lr.z0) });
      pickWander(p); break;
    }
    if (!G.isUrban(zn) && zn !== G.Z.SUBURB) continue;
    const i = Math.round((x + G.HALF) / P), j = Math.round((z + G.HALF) / P);
    if (!G.nodeDegree(i, j) || G.nodeHalf(i, j) < 7) continue;
    const qx = rnd() < 0.5 ? 1 : -1, qz = rnd() < 0.5 ? 1 : -1;
    const [cx, cz] = cornerPos(i, j, qx, qz);
    Object.assign(p, { active: true, mode: 'walk', i, j, qx, qz, x: cx, z: cz });
    pickNext(p); break;
  }
  if (!p.active) return false;
  const hr = (new Date().getHours());
  p.mood = rnd() < 0.55 ? 2 : rnd() < 0.75 ? 1 : 0;
  p.m.visible = true; p.m.position.set(p.x, 0, p.z);
  p.ms.forEach((s, k) => s.visible = k === p.mood);
  return true;
}
function pickWander(p) { const lr = p.lr; p.tx = lr.x0 + 4 + rnd() * (lr.x1 - lr.x0 - 8); p.tz = lr.z0 + 4 + rnd() * (lr.z1 - lr.z0 - 8); p.wait = rnd() < 0.3 ? 2 + rnd() * 5 : 0; }
function pickNext(p) {
  const { i, j, qx, qz } = p;
  const opts = [];
  if (G.vRoad(i, qz > 0 ? j : j - 1) >= 2) opts.push(['along', i, j + qz, qx, -qz, 4]);
  if (G.hRoad(j, qx > 0 ? i : i - 1) >= 2) opts.push(['along', i + qx, j, -qx, qz, 4]);
  opts.push(['cross', i, j, -qx, qz, 1], ['cross', i, j, qx, -qz, 1]);
  let t = rnd() * opts.reduce((a, o) => a + o[5], 0), o = opts[0];
  for (const op of opts) { t -= op[5]; if (t <= 0) { o = op; break; } }
  p.i = o[1]; p.j = o[2]; p.qx = o[3]; p.qz = o[4];
  [p.tx, p.tz] = cornerPos(p.i, p.j, p.qx, p.qz);
  if (o[0] === 'cross') p.wait = 1 + rnd() * 3;
}
function updatePed(p, dt, player, t) {
  if (p.hop > 0) { p.hop -= dt; p.m.position.y = Math.sin((0.6 - p.hop) / 0.6 * Math.PI) * 0.6; }
  else p.m.position.y = 0;
  // 車が近いとよける
  for (const q of player) {
    if (!q.car || q.speed < 3) continue;
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
    if (d < 3.2) { p.x += dx / d * (3.4 - d); p.z += dz / d * (3.4 - d); if (p.hop <= 0) { p.hop = 0.6; p.mood = 0; p.ms.forEach((s, k) => s.visible = k === 0); } }
  }
  if (p.talking) { animateChar(p.m, 0, dt); return; }
  if (p.wait > 0) { p.wait -= dt; animateChar(p.m, 0, dt); return; }
  const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
  if (d < 0.4) { if (p.mode === 'wander') pickWander(p); else pickNext(p); return; }
  const sp = p.spd;
  p.x += dx / d * sp * dt; p.z += dz / d * sp * dt;
  const th = Math.atan2(dx, dz);
  let dh = th - p.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
  p.h += dh * Math.min(1, dt * 8);
  p.m.position.x = p.x; p.m.position.z = p.z; p.m.rotation.y = p.h;
  animateChar(p.m, sp, dt);
}

let spawnTimer = 0;
export function updateNPC(dt, t, focus, player, hour) {
  // 夜は人が少なめ
  const pedMax = Math.round(peds.length * (hour >= 22 || hour < 5 ? 0.3 : 1));
  spawnTimer -= dt;
  const allowSpawn = spawnTimer <= 0; if (allowSpawn) spawnTimer = 0.15;
  let spawned = 0;
  for (const c of traffic) {
    if (c.active) {
      if (Math.hypot(c.x - focus.x, c.z - focus.z) > 480 || !segKind(c.axis, c.line, c.s) && !c.turn) { c.active = false; c.m.visible = false; continue; }
      updateCar(c, dt, t, player);
      if (c.emerg) {   // サイレンのON/OFFと、ランプの点滅
        c.sirenT -= dt; if (c.sirenT <= 0) { c.on = rnd() < 0.55; c.sirenT = 20 + rnd() * 40; }
        if (c.on) c.maxV = Math.max(c.maxV, SPEED[c.k] * 1.35);
        const L = c.m.userData.lights, ph = Math.floor(t * 6) % 2; if (L) { L[0].material.emissiveIntensity = c.on && ph ? 2.5 : 0.15; L[1].material.emissiveIntensity = c.on && !ph ? 2.5 : 0.15; }
      }
    } else if (allowSpawn && spawned < 2) { if (spawnCar(c, focus.x, focus.z)) spawned++; }
  }
  let activeP = 0;
  for (const p of peds) {
    // おねがいごとの相手：決まった場所で待っている
    const pin = pins.get(p.key);
    if (pin) {
      const dp = Math.hypot(pin.x - focus.x, pin.z - focus.z);
      if (dp < 220) {
        if (!p.active) { p.active = true; p.m.visible = true; }
        p.x = pin.x; p.z = pin.z; p.m.position.set(pin.x, 0, pin.z); p.pinned = true;
        const pl = player[0]; if (pl) { const a = Math.atan2(pl.x - p.x, pl.z - p.z); p.h = a; p.m.rotation.y = a; }
        p.lb.visible = dp < 30; p.ms.forEach((s, k) => s.visible = k === 2);
        animateChar(p.m, 0, dt); continue;
      } else if (p.pinned) { p.pinned = false; p.active = false; p.m.visible = false; continue; }
    } else if (p.pinned) { p.pinned = false; p.active = false; p.m.visible = false; continue; }
    if (p.active) {
      activeP++;
      const dd = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (dd > 260 || activeP > pedMax) { p.active = false; p.m.visible = false; continue; }
      p.lb.visible = dd < 9;
      updatePed(p, dt, player, t);
    } else if (allowSpawn && spawned < 3 && activeP < pedMax) { if (spawnPed(p, focus.x, focus.z)) spawned++; }
  }
}
export const pins = new Map();
export function pinPed(key, pos) { if (pos) pins.set(key, pos); else pins.delete(key); }
export function pedByKey(key) { return peds.find(p => p.key === key); }
export function nearestPed(x, z, r = 2.6) {
  let best = null, bd = r;
  for (const p of peds) if (p.active) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  return best;
}
export function setPedMood(p, m) { p.mood = m; p.ms.forEach((s, k) => s.visible = k === m); }
// 車同士の当たり判定（プレイヤーの車 vs NPC 車）
export function trafficCollide(x, z, r) {
  for (const c of traffic) {
    if (!c.active) continue;
    const dx = x - c.m.position.x, dz = z - c.m.position.z, d = Math.hypot(dx, dz);
    const rr = r + c.len * 0.42;
    if (d < rr && d > 0.01) return { nx: dx / d, nz: dz / d, pen: rr - d, car: c };
  }
  return null;
}
export function hideAllNPC() { for (const c of traffic) { c.active = false; c.m.visible = false; } for (const p of peds) { p.active = false; p.m.visible = false; } }
export function trafficList() { return traffic; }
export function pedList() { return peds; }
export function emergList() { const out = []; for (const c of traffic) if (c.active && c.emerg) out.push({ x: c.m.position.x, z: c.m.position.z, h: c.m.rotation.y, kind: c.emerg, on: c.on }); return out; }
