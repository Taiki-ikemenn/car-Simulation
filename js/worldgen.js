// ワールドの「設計図」：ゾーン・道路・施設・当たり判定（描画はしない）
import { CHAINS, HOUSES } from './data.js';

export const HALF = 10000;      // 20km 四方
export const P = 100;           // 1 ブロック 100m
export const N = 200;           // 200 x 200 ブロック
export const L = i => -HALF + i * P;
export const blockOf = v => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / P)));

export const Z = { SEA:0, RIVER:1, BEACH:2, DOWNTOWN:3, COMMERCIAL:4, RESIDENTIAL:5, SUBURB:6, FARM:7, FOREST:8, PARK:9, PORT:10, POND:11, CAMP:12 };
export const ZONE_NAMES = ['海','川','砂浜','都心','商業地','住宅街','郊外','農地','森・山','公園','港・工業地','池','キャンプ場'];
export const ZONE_COLORS = ['#3f7fb8','#4f93c9','#e8d7a8','#8a8f99','#a8a39a','#c9c2b0','#b9c99a','#c7b27a','#4f7d45','#7fbf62','#8c8c88','#5aa0d0','#8fc46a'];

export function hash(i, j, s = 0) {
  let h = (i * 374761393 + j * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function smooth(t) { return t * t * (3 - 2 * t); }
export function noise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
export function fbm(x, y, s = 0) { return noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.15; }

// ---- 地形の形 ----
export const coastZ = x => 7000 + 350 * Math.sin(x / 1700) + 200 * Math.sin(x / 530 + 2);
export const riverX = z => 1800 + 700 * Math.sin(z / 2600) + 300 * Math.sin(z / 1100 + 1);
const C0 = [0, -800];
const SUBS = [[-4200, -3600], [4200, -3200], [-3800, 3000], [3900, 3200], [-1500, 4800], [1200, -5400], [-5600, 200], [5600, 600]];
// ---- 島 ----
export const MAIN_ISLAND = { n: '本島', x: 0, z: -300, rx: 7300, rz: 7100 };
export const ISLANDS = [
  { n: 'みどり島', x: -7700, z: -7400, r: 1750, theme: 'forest' },
  { n: 'はたけ島', x: 7500, z: -7500, r: 1800, theme: 'farm' },
  { n: 'こもれび島', x: -8300, z: 1500, r: 1350, theme: 'village' },
  { n: 'サンゴ島', x: 8300, z: 2000, r: 1500, theme: 'resort' },
  { n: 'ほしぞら島', x: -5700, z: 8300, r: 1450, theme: 'forest' },
  { n: 'みなと島', x: 5700, z: 8400, r: 1400, theme: 'port' },
];
function mainLand(x, z) { const e = Math.hypot((x - MAIN_ISLAND.x) / MAIN_ISLAND.rx, (z - MAIN_ISLAND.z) / MAIN_ISLAND.rz); return 1 - e + (fbm(x / 1800, z / 1800, 21) - 0.5) * 0.32; }
function islandLand(k, x, z) { const I = ISLANDS[k]; return 1 - Math.hypot(x - I.x, z - I.z) / I.r + (fbm(x / 900, z / 900, 22 + k) - 0.5) * 0.45; }
const islandIdx = new Int8Array(N * N);   // -1=海 0=本島 1..=島
export function islandOf(x, z) { const v = islandIdx[blockOf(z) * N + blockOf(x)]; return v <= 0 ? (v === 0 ? MAIN_ISLAND : null) : ISLANDS[v - 1]; }
const dist = (x, z, c) => Math.hypot(x - c[0], z - c[1]);

const zone = new Uint8Array(N * N);
export const zoneAt = (bi, bj) => (bi < 0 || bj < 0 || bi >= N || bj >= N) ? Z.SEA : zone[bj * N + bi];
export const zoneAtPos = (x, z) => zoneAt(blockOf(x), blockOf(z));
export const isWaterZone = zn => zn === Z.SEA || zn === Z.RIVER || zn === Z.POND;
export const isUrban = zn => zn === Z.DOWNTOWN || zn === Z.COMMERCIAL || zn === Z.RESIDENTIAL || zn === Z.PORT;
export const isRural = zn => zn === Z.FARM || zn === Z.FOREST;

const CAMP_Z = 5600, CAMP_X = riverX(CAMP_Z) + 120;
function computeZones() {
  for (let bj = 0; bj < N; bj++) for (let bi = 0; bi < N; bi++) {
    const cx = L(bi) + 50, cz = L(bj) + 50;
    const n1 = fbm(cx / 1500, cz / 1500, 1);
    let zn;
    // どの島か
    let isl = -1, best = 0;
    const m = mainLand(cx, cz); if (m > best) { best = m; isl = 0; }
    for (let k = 0; k < ISLANDS.length; k++) { const v = islandLand(k, cx, cz); if (v > best) { best = v; isl = k + 1; } }
    if (Math.abs(cx - CAMP_X) < 260 && Math.abs(cz - CAMP_Z) < 260) isl = 0;   // キャンプ場のまわりは必ず陸
    if (bi === 0 || bj === 0 || bi === N - 1 || bj === N - 1) isl = -1;
    islandIdx[bj * N + bi] = isl;
    if (isl < 0) zn = Z.SEA;
    else if (isl > 0) {
      const I = ISLANDS[isl - 1], dr = Math.hypot(cx - I.x, cz - I.z) / I.r, h = hash(bi, bj, 40 + isl);
      if (I.theme === 'forest') zn = dr < 0.3 ? (h < 0.5 ? Z.PARK : Z.SUBURB) : (h < 0.12 ? Z.SUBURB : Z.FOREST);
      else if (I.theme === 'farm') zn = dr < 0.25 ? Z.SUBURB : (h < 0.15 ? Z.FOREST : Z.FARM);
      else if (I.theme === 'village') zn = dr < 0.25 ? Z.COMMERCIAL : dr < 0.6 ? Z.RESIDENTIAL : (h < 0.5 ? Z.SUBURB : Z.FOREST);
      else if (I.theme === 'resort') zn = dr < 0.3 ? Z.COMMERCIAL : (h < 0.45 ? Z.PARK : Z.RESIDENTIAL);
      else zn = dr < 0.45 ? Z.PORT : (h < 0.6 ? Z.RESIDENTIAL : Z.COMMERCIAL);
    }
    else if (Math.abs(cx - riverX(cz)) < 58) zn = Z.RIVER;
    else {
      const d0 = dist(cx, cz, C0);
      let u = Math.max(0, 1 - d0 / 7400);
      for (const s of SUBS) u = Math.max(u, 0.72 * Math.max(0, 1 - dist(cx, cz, s) / 3600));
      u += (n1 - 0.5) * 0.22;
      if (d0 < 3200 + (n1 - 0.5) * 600) zn = Z.DOWNTOWN;
      else if (u > 0.47) zn = Z.COMMERCIAL;
      else if (u > 0.07) zn = Z.RESIDENTIAL;
      else zn = n1 > 0.7 ? Z.FARM : (n1 < 0.16 ? Z.FOREST : Z.SUBURB);
      // 公園
      const pn = noise(cx / 700, cz / 700, 9);
      if (zn !== Z.FOREST && zn !== Z.FARM && pn > 0.8) zn = Z.PARK;
    }
    zone[bj * N + bi] = zn;
  }
  // 中央公園（都心のオアシス）
  for (let bj = 72; bj < 77; bj++) for (let bi = 106; bi < 113; bi++) zone[bj * N + bi] = Z.PARK;
  // 公園や森の中に池
  for (let bj = 1; bj < N - 1; bj++) for (let bi = 1; bi < N - 1; bi++) {
    const zn = zone[bj * N + bi];
    if ((zn === Z.PARK && hash(bi, bj, 31) < 0.14) || ((zn === Z.FOREST || zn === Z.FARM) && hash(bi, bj, 32) < 0.01)) zone[bj * N + bi] = Z.POND;
  }
  zone[74 * N + 109] = Z.POND;
  // 海岸：海に面したブロックは砂浜・港に
  const z2 = zone.slice();
  for (let bj = 1; bj < N - 1; bj++) for (let bi = 1; bi < N - 1; bi++) {
    const zn = z2[bj * N + bi]; if (isWaterZone(zn)) continue;
    if (!(z2[bj * N + bi - 1] === Z.SEA || z2[bj * N + bi + 1] === Z.SEA || z2[(bj - 1) * N + bi] === Z.SEA || z2[(bj + 1) * N + bi] === Z.SEA)) continue;
    const h = hash(bi, bj, 51), isl = islandIdx[bj * N + bi], th = isl > 0 ? ISLANDS[isl - 1].theme : '';
    if (th === 'resort') zone[bj * N + bi] = Z.BEACH;
    else if (zn === Z.DOWNTOWN || zn === Z.COMMERCIAL || zn === Z.PORT) zone[bj * N + bi] = h < 0.55 || zn === Z.PORT ? Z.PORT : Z.BEACH;
    else if (zn === Z.FOREST) { if (h < 0.25) zone[bj * N + bi] = Z.BEACH; }
    else if (zn !== Z.CAMP && h < 0.6) zone[bj * N + bi] = Z.BEACH;
  }
}
computeZones();

// ---- 道路 ----
// 縦の線 i（x=L(i)）の、行 bj にある区間 / 横の線 j（z=L(j)）の、列 bi にある区間
export const isArterial = idx => idx % 10 === 0;
function segKind(a, b, idx) {
  // a, b は区間の両側のゾーン。0=なし 1=田舎道 2=普通 3=幹線
  if (idx <= 0 || idx >= N) return 0;
  const wa = isWaterZone(a), wb = isWaterZone(b);
  if (a === Z.SEA && b === Z.SEA) return 0;
  if (wa && wb) return (isArterial(idx) || idx % 3 === 0) && a !== Z.SEA && b !== Z.SEA ? (isArterial(idx) ? 3 : 2) : 0;
  if ((a === Z.SEA) || (b === Z.SEA)) return idx % 2 === 0 ? 2 : 0;
  if (isArterial(idx)) return 3;
  if (isUrban(a) || isUrban(b) || a === Z.PARK || b === Z.PARK) return 2;
  if (a === Z.BEACH || b === Z.BEACH || a === Z.CAMP || b === Z.CAMP) return idx % 2 === 0 ? 2 : 0;
  if (a === Z.SUBURB || b === Z.SUBURB) return idx % 2 === 0 ? 2 : 0;
  if (a === Z.FARM || b === Z.FARM) return idx % 4 === 0 ? 1 : 0;
  if (a === Z.FOREST || b === Z.FOREST) return idx % 5 === 0 ? 1 : 0;
  return idx % 4 === 0 ? 1 : 0;
}
const vSeg = new Uint8Array((N + 1) * N), hSeg = new Uint8Array((N + 1) * N);
// 島どうしをつなぐ橋（幹線道路の線の上）
const BRIDGE_V = new Set(), BRIDGE_H = new Set();
export const BRIDGES = [];
function findBridges() {
  const land = (bi, bj) => bi >= 0 && bj >= 0 && bi < N && bj < N && zone[bj * N + bi] !== Z.SEA;
  const islOf = (bi, bj) => (bi < 0 || bj < 0 || bi >= N || bj >= N) ? -1 : islandIdx[bj * N + bi];
  for (let k = 0; k < ISLANDS.length; k++) {
    const I = ISLANDS[k];
    let bestPlan = null;
    for (const vert of [true, false]) for (const off of [0, -10, 10]) {
      const line = Math.round((((vert ? I.x : I.z) + HALF) / P) / 10) * 10 + off;
      if (line <= 0 || line >= N) continue;
      const tgt = vert ? MAIN_ISLAND.z : MAIN_ISLAND.x, from = vert ? I.z : I.x;
      const dir = Math.sign(tgt - from) || 1;
      let b = blockOf(from), water = 0, segs = [], ok = false, left = false;
      for (let st = 0; st < 70; st++, b += dir) {
        if (b < 1 || b >= N - 1) break;
        const a1 = vert ? [line - 1, b] : [b, line - 1], a2 = vert ? [line, b] : [b, line];
        const l1 = land(...a1), l2 = land(...a2);
        if (st === 0 && islOf(...a1) !== k + 1 && islOf(...a2) !== k + 1) break;
        segs.push(line * N + b);
        if (!l1 || !l2) { left = true; water++; }
        else if (left && islOf(...a1) !== k + 1 && islOf(...a2) !== k + 1) { ok = true; break; }
      }
      if (ok && water > 0 && (!bestPlan || water < bestPlan.water)) bestPlan = { vert, segs, water, line };
    }
    if (!bestPlan) continue;
    for (const key of bestPlan.segs) (bestPlan.vert ? BRIDGE_V : BRIDGE_H).add(key);
    BRIDGES.push({ island: I.n, vert: bestPlan.vert, line: bestPlan.line, len: bestPlan.water * 100 });
  }
}
function buildSegs() {
  for (let i = 0; i <= N; i++) for (let bj = 0; bj < N; bj++) vSeg[i * N + bj] = BRIDGE_V.has(i * N + bj) ? 3 : segKind(zoneAt(i - 1, bj), zoneAt(i, bj), i);
  for (let j = 0; j <= N; j++) for (let bi = 0; bi < N; bi++) hSeg[j * N + bi] = BRIDGE_H.has(j * N + bi) ? 3 : segKind(zoneAt(bi, j - 1), zoneAt(bi, j), j);
}
findBridges();
buildSegs();
export const vRoad = (i, bj) => (i < 0 || i > N || bj < 0 || bj >= N) ? 0 : vSeg[i * N + bj];
export const hRoad = (j, bi) => (j < 0 || j > N || bi < 0 || bi >= N) ? 0 : hSeg[j * N + bi];
export const ROAD_HALF = [0, 4, 7, 13];      // 道路の半分の幅（歩道込み）
export const WALK_W = [0, 0, 2.5, 3.2];      // 歩道の幅
export function nodeHalf(i, j) {
  return Math.max(ROAD_HALF[vRoad(i, j - 1)], ROAD_HALF[vRoad(i, j)], ROAD_HALF[hRoad(j, i - 1)], ROAD_HALF[hRoad(j, i)]);
}
export function nodeDegree(i, j) {
  return (vRoad(i, j - 1) > 0) + (vRoad(i, j) > 0) + (hRoad(j, i - 1) > 0) + (hRoad(j, i) > 0);
}
// 交差点の腕（node から dx,dz 方向に出る道路の種類）
export function armK(i, j, dx, dz) { return dx ? hRoad(j, dx > 0 ? i : i - 1) : vRoad(i, dz > 0 ? j : j - 1); }
// 交差点の制御 0=なし 1=止まれ 2=信号
const ctrlCache = new Map();
export function nodeCtrl(i, j) {
  const key = i * 1000 + j; let v = ctrlCache.get(key);
  if (v !== undefined) return v;
  const deg = nodeDegree(i, j);
  v = 0;
  if (deg >= 3) {
    const kv = Math.max(vRoad(i, j - 1), vRoad(i, j)), kh = Math.max(hRoad(j, i - 1), hRoad(j, i));
    const z1 = zoneAt(i, j), z2 = zoneAt(i - 1, j - 1);
    const busy = zn => zn === Z.DOWNTOWN || zn === Z.COMMERCIAL;
    if (Math.max(kv, kh) === 3 || (deg === 4 && kv >= 2 && kh >= 2 && (busy(z1) || busy(z2)))) v = 2; else v = 1;
  }
  ctrlCache.set(key, v); return v;
}
// 止まれの交差点で一時停止する側の軸（'v' か 'h'）
export function stopAxis(i, j) {
  const kv = Math.max(vRoad(i, j - 1), vRoad(i, j)), kh = Math.max(hRoad(j, i - 1), hRoad(j, i));
  if (kv !== kh) return kv < kh ? 'v' : 'h';
  const nv = (vRoad(i, j - 1) > 0) + (vRoad(i, j) > 0), nh = (hRoad(j, i - 1) > 0) + (hRoad(j, i) > 0);
  return nh < nv ? 'h' : 'v';
}
// 交差点の手前で右折レーンがあるか（腕 dx,dz から入ってくる車線）
export function armTurns(i, j, dx, dz) {
  return { L: armK(i, j, -dz, dx) > 0, S: armK(i, j, -dx, -dz) > 0, R: armK(i, j, dz, -dx) > 0 };
}
export function armPocket(i, j, dx, dz) {
  if (!nodeCtrl(i, j) || armK(i, j, dx, dz) !== 2) return false;
  const t = armTurns(i, j, dx, dz); return t.R && (t.S || t.L);
}
// 区画（建物を建てられる範囲）
export function lotRect(bi, bj) {
  const l = ROAD_HALF[vRoad(bi, bj)] || 1.5, r = ROAD_HALF[vRoad(bi + 1, bj)] || 1.5;
  const t = ROAD_HALF[hRoad(bj, bi)] || 1.5, b = ROAD_HALF[hRoad(bj + 1, bi)] || 1.5;
  return { x0: L(bi) + l + 1, x1: L(bi + 1) - r - 1, z0: L(bj) + t + 1, z1: L(bj + 1) - b - 1 };
}
// その地点が道路の上か（橋も含む）。戻り値: 道の種類 0..3
export function roadAt(x, z) {
  const bi = blockOf(x), bj = blockOf(z);
  const fx = x - L(bi), fz = z - L(bj);
  const ni = fx < 50 ? bi : bi + 1, nj = fz < 50 ? bj : bj + 1;
  const dx = Math.abs(x - L(ni)), dz = Math.abs(z - L(nj));
  // 交差点
  const nh = nodeHalf(ni, nj);
  if (dx < nh && dz < nh && nodeDegree(ni, nj) > 0) return Math.max(vRoad(ni, nj - 1), vRoad(ni, nj), hRoad(nj, ni - 1), hRoad(nj, ni)) || 1;
  const v = vRoad(ni, bj); if (v && dx < ROAD_HALF[v]) return v;
  const h = hRoad(nj, bi); if (h && dz < ROAD_HALF[h]) return h;
  return 0;
}
// 車道の上か（歩道を除く）
export function carriageAt(x, z) {
  const k = roadAt(x, z);
  if (!k) return 0;
  return k;
}

// ---- キャンプ場（スタート地点） ----
export const CAMP = { bi: blockOf(CAMP_X), bj: blockOf(CAMP_Z) };
for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) {
  const bi = CAMP.bi + di, bj = CAMP.bj + dj;
  if (!isWaterZone(zoneAt(bi, bj))) zone[bj * N + bi] = Z.CAMP;
}
// テントの位置（キャンプ場ブロックの中）
export const TENT_POS = { x: L(CAMP.bi) + 40, z: L(CAMP.bj) + 60 };
export const START_POS = { x: L(CAMP.bi) + 52, z: L(CAMP.bj) + 52, rot: Math.PI };
// 道路をもう一度（キャンプ場を反映）
buildSegs();

// ---- 施設 ----
const W = (o) => { const a = []; for (const k in o) for (let i = 0, n = Math.round(o[k] * 10); i < n; i++) a.push(k); return a; };   // 0.1 きざみの重み
const POOL = {
  [Z.DOWNTOWN]: W({conv_a:6,conv_b:6,conv_c:4,cafe:5,burger:4,diner:3,ramen:3,hospital:2,post:2,bank:3,library:2,salon:3,koban:2,cinema:2,arcade:3,karaoke:3,bowling:2,famires:3,petshop:2,florist:2,sushi:3,yakiniku:3,cloth_a:3,cloth_b:3,elec:2,drug:3,book:3,hotel:2,capsule:2,super_c:2,realty:1,delivery:1,pizza:2,pool:3,aquarium:0.3,zoo:0.2,amusement:0.2,coinpark:3,evcharge:1.5,laundry:1.5,hellowork:1.6,mobile:2,photostudio:1,firestation:0.78,kishodai:0.75,school:0.66,moving:0.64,rentacar:2,takarakuji:2,observ:0.33,stadium:0.33,batting:0.6,jinja:0.2}),
  [Z.COMMERCIAL]: W({hospital:2,post:2,bank:2,karaoke:2,famires:3,arcade:2,salon:2,florist:2,conv_a:6,conv_b:5,conv_c:5,super_a:3,super_b:3,super_c:2,home_a:2,home_b:2,gas_a:3,gas_b:2,drug:3,diner:3,ramen:3,burger:2,cafe:3,cloth_a:2,cloth_b:2,dealer:2,recycle:2,elec:2,sento:2,delivery:2,pizza:2,realty:1,book:2,sushi:2,yakiniku:2,capsule:1,pool:3,cinema:1,bowling:2,library:1,petshop:2,koban:1,hotel:1,bugshop:1,tackle:1,amusement:0.2,zoo:0.15,coinpark:3,evcharge:2,laundry:2,hellowork:1.6,moving:1.6,mobile:1.5,photostudio:1,firestation:1.04,school:1.76,cleancenter:1.25,kishodai:0.75,rentacar:2,takarakuji:1.5,observ:0.33,stadium:0.55,golf:1.1,batting:1,onsen:0.4}),
  [Z.RESIDENTIAL]: W({post:2,koban:2,salon:2,florist:2,petshop:2,famires:2,conv_a:5,conv_b:4,conv_c:4,super_a:3,super_b:2,drug:3,sento:2,gas_a:1,gas_b:1,cafe:2,diner:2,ramen:2,recycle:1,pool:3,library:1.5,hospital:1.5,bank:1,book:1,burger:1,pizza:1,karaoke:1,bowling:0.6,realty:1,sushi:1,cloth_a:1,arcade:0.6,bugshop:0.5,coinpark:2,laundry:2.5,evcharge:1,firestation:1.04,photostudio:0.8,mobile:0.6,hellowork:0.8,moving:0.64,takarakuji:0.8,batting:0.4,onsen:0.3,jinja:0.8}),
  [Z.SUBURB]: W({conv_a:3,conv_b:2,conv_c:2,gas_a:2,gas_b:2,home_a:2,home_b:2,farmstand:2,dealer:2,super_b:2,bugshop:2,diner:2,famires:2,pool:2,bowling:1,cinema:0.6,hospital:1,post:1,recycle:1,petshop:1,yakiniku:1,ramen:1,zoo:0.3,amusement:0.3,hotel:0.5,school:3.3,cleancenter:3.0,evcharge:1.2,moving:1.6,coinpark:1,firestation:0.78,kishodai:1.0,laundry:1,golf:3.3,onsen:1,stadium:0.55,rentacar:0.6,batting:0.6,ski:0.3,jinja:1}),
  [Z.FARM]: W({farmstand:5,conv_c:1,gas_b:1,home_b:1,bugshop:1,diner:0.6,post:0.4,cleancenter:1.25,kishodai:0.75,golf:0.66,onsen:0.3,jinja:0.4}),
  [Z.PORT]: W({tackle:3,delivery:2,gas_a:1,conv_a:1,diner:1,fishmarket:1.5,sushi:1,aquarium:0.4,hotel:0.5,moving:0.8,coinpark:0.6,cleancenter:1.0,rentacar:0.6}),
  [Z.BEACH]: W({tackle:2,conv_b:1,park_shop:2,cafe:1,aquarium:0.5,pool:0.6,hotel:0.6,sushi:0.6,burger:0.6,coinpark:0.6,onsen:0.4,rentacar:0.4}),
  [Z.PARK]: W({park_shop:1,pool:0.3,cafe:0.3,zoo:0.08,amusement:0.08,library:0.15}),
  [Z.FOREST]: W({bugshop:1,park_shop:1,onsen:0.6,ski:1,jinja:0.4}),
};
const CHANCE = {[Z.DOWNTOWN]:0.72,[Z.COMMERCIAL]:0.66,[Z.RESIDENTIAL]:0.24,[Z.SUBURB]:0.16,[Z.FARM]:0.08,[Z.PORT]:0.32,[Z.BEACH]:0.24,[Z.PARK]:0.3,[Z.FOREST]:0.03};
export const RAIL_RES = new Set();   // 電車の線路が通る土地（建物を建てない）
export const HW_RES = new Set();   // 高速道路のランプ・ループ用の土地（建物を建てない）
const FIXED = new Map();   // "bi,bj" -> chain
const keyOf = (bi, bj) => bi + ',' + bj;

// 施設の「正面」：道路のある側（幹線優先）
function faceOf(bi, bj) {
  const opts = [
    ['S', hRoad(bj + 1, bi)], ['N', hRoad(bj, bi)], ['E', vRoad(bi + 1, bj)], ['W', vRoad(bi, bj)],
  ].filter(o => o[1] > 0).sort((a, b) => b[1] - a[1] || (hash(bi, bj, a[0].charCodeAt(0)) - 0.5));
  return opts.length ? opts[0][0] : null;
}
const facCache = new Map();
export function facilityAt(bi, bj) {
  if (HW_RES.has(keyOf(bi, bj)) || RAIL_RES.has(keyOf(bi, bj))) return null;
  const k = keyOf(bi, bj);
  if (facCache.has(k)) return facCache.get(k);
  let chain = FIXED.get(k) || null;
  const zn = zoneAt(bi, bj);
  if (!chain && !isWaterZone(zn) && zn !== Z.CAMP && !HOUSE_BLOCKS.has(k)) {
    const pool = POOL[zn];
    if (pool && hash(bi, bj, 77) < (CHANCE[zn] || 0)) chain = pool[Math.floor(hash(bi, bj, 78) * pool.length)];
    if (zn === Z.SUBURB && !chain && L(bj) < -5800 && hash(bi, bj, 79) < 0.08) chain = 'bugshop';
  }
  if (zn === Z.CAMP && bi === CAMP.bi && bj === CAMP.bj) chain = 'camp';
  let f = null;
  const face = chain ? faceOf(bi, bj) : null;
  if (chain && face) f = makeFacility(chain, bi, bj, face);
  if (f && chain === 'station') { const st = STATION_BY_KEY.get(k); if (st) { f.name = st.name; f.st = st; } }
  if (f && (chain === 'airport' || chain === 'ferry')) { const I = islandOf(f.x, f.z); f.isl = I ? I.n : ''; if (I && I !== MAIN_ISLAND) f.name = `${CHAINS[chain].n}（${I.n}）`; }
  facCache.set(k, f);
  return f;
}
const SIZE = { conv:[18,14,6.2], super:[42,30,8], home:[54,38,9], tackle:[16,12,6], fishmarket:[56,26,10], farmstand:[22,14,6], bugshop:[16,12,6], recycle:[30,22,7], cloth:[24,18,8], elec:[44,32,12], drug:[26,20,6], book:[22,16,6], cafe:[14,12,6], burger:[18,14,6], diner:[16,13,6], gas:[16,10,5], dealer:[34,22,8], realty:[14,11,6], cityhall:[60,40,32], hospital:[40,28,22], post:[18,14,7], bank:[20,16,12], library:[30,22,10], salon:[12,10,6], koban:[9,8,6], cinema:[36,26,14], arcade:[24,18,8], karaoke:[18,14,10], bowling:[34,26,9], aquarium:[46,32,14], zoo:[30,16,7], amusement:[26,18,8], pool:[38,26,10], petshop:[16,12,6], florist:[12,10,5], station:[30,14,10], airport:[66,36,14], ferry:[34,20,9], delivery:[36,24,9], sento:[20,16,7], hotel:[22,20,34], camp:[12,9,4], kiosk:[8,6,3.6], jinja:[24,30,7], rentacar:[28,20,6], onsen:[36,26,9], takarakuji:[6,5,3.4], observ:[20,20,12], stadium:[80,64,18], golf:[34,62,8], ski:[60,66,8], batting:[26,34,8], school:[40,26,9], coinpark:[30,22,2.5], evcharge:[20,12,5], laundry:[14,11,5], hellowork:[24,18,10], moving:[32,20,9], cleancenter:[44,30,12], mobile:[14,11,5], photostudio:[14,12,6], firestation:[30,22,11], kishodai:[24,18,10] };
function makeFacility(chain, bi, bj, face) {
  const c = CHAINS[chain];
  const lr = lotRect(bi, bj);
  let [w, d, h] = SIZE[c.kind] || [18, 14, 6];
  if (chain === 'capsule') h = 18;
  const zn = zoneAt(bi, bj);
  const setback = (zn === Z.DOWNTOWN) ? 2 : (c.kind === 'gas' ? 16 : (['super','home','elec','dealer','recycle','delivery','conv','farmstand','drug'].includes(c.kind) ? 18 : 4));
  const cx = (lr.x0 + lr.x1) / 2, cz = (lr.z0 + lr.z1) / 2;
  const alongOff = (hash(bi, bj, 5) - 0.5) * 20;
  let x, z, rot, ex, ez;
  // rot: 建物の正面が向く方向（ラジアン、+Z が 0）
  if (face === 'S') { rot = 0; x = cx + alongOff; z = lr.z1 - setback - d / 2; ex = x; ez = lr.z1 + 1; }
  if (face === 'N') { rot = Math.PI; x = cx + alongOff; z = lr.z0 + setback + d / 2; ex = x; ez = lr.z0 - 1; }
  if (face === 'E') { rot = Math.PI / 2; x = lr.x1 - setback - d / 2; z = cz + alongOff; ex = lr.x1 + 1; ez = z; }
  if (face === 'W') { rot = -Math.PI / 2; x = lr.x0 + setback + d / 2; z = cz + alongOff; ex = lr.x0 - 1; ez = z; }
  // 正面玄関のすぐ前（入口判定点）
  const fx = Math.sin(rot), fz = Math.cos(rot);
  const doorX = x + fx * (d / 2 + 2), doorZ = z + fz * (d / 2 + 2);
  const rotated = face === 'E' || face === 'W';
  const bw = rotated ? d : w, bd = rotated ? w : d;
  return { id: `f${bi}_${bj}`, chain, kind: c.kind, name: c.n, bi, bj, x, z, w, d, h, rot, face, doorX, doorZ, roadX: ex, roadZ: ez,
    box: { x0: x - bw / 2, x1: x + bw / 2, z0: z - bd / 2, z1: z + bd / 2 } };
}

// 近くに必ずある施設（スタート地点の周り）
function placeNear(chain, cbi, cbj, wantZones, startR = 2) {
  for (let r = startR; r < 40; r++) {
    const cand = [];
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const bi = cbi + di, bj = cbj + dj, k = keyOf(bi, bj), zn = zoneAt(bi, bj);
      if (FIXED.has(k) || HOUSE_BLOCKS.has(k) || isWaterZone(zn) || zn === Z.CAMP) continue;
      if (wantZones && !wantZones.includes(zn)) continue;
      if (!faceOf(bi, bj)) continue;
      cand.push([bi, bj]);
    }
    if (cand.length) { const [bi, bj] = cand[Math.floor(hash(cbi, r, chain.length) * cand.length)]; FIXED.set(keyOf(bi, bj), chain); return [bi, bj]; }
  }
  return null;
}
// ---- 売っている家の場所 ----
export const HOUSE_BLOCKS = new Map();   // "bi,bj" -> houseId
export const HOUSE_LOTS = {};            // houseId -> {bi,bj,x,z,doorX,doorZ}
function placeHouse(id, cbi, cbj, zones) {
  for (let r = 2; r < 70; r++) {
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const bi = cbi + di, bj = cbj + dj, k = keyOf(bi, bj);
      if (!zones.includes(zoneAt(bi, bj)) || HOUSE_BLOCKS.has(k) || FIXED.has(k)) continue;
      const face = faceOf(bi, bj); if (!face) continue;
      if (hash(bi, bj, id.length * 3) < 0.6) continue;
      HOUSE_BLOCKS.set(k, id);
      const lr = lotRect(bi, bj), cx = (lr.x0 + lr.x1) / 2, cz = (lr.z0 + lr.z1) / 2;
      const off = { S:[0, 1], N:[0, -1], E:[1, 0], W:[-1, 0] }[face];
      const half = (lr.x1 - lr.x0) / 2;
      HOUSE_LOTS[id] = { id, bi, bj, face, x: cx, z: cz, doorX: cx + off[0] * (half - 4), doorZ: cz + off[1] * (half - 4), lr };
      return;
    }
  }
}
// 家の駐車場（正面の左はしに5台）。家の中だけの座標：正面(道路側)が +z
export const PARK_N = 5, PARK_W = 3.3, PARK_D = 6;
export function parkLocal(lot) { const lr = lot.lr, HL = Math.min(lr.x1 - lr.x0, lr.z1 - lr.z0) / 2; return { HL, x0: -HL + 1.8, z0: HL - 1.6 - PARK_D, z1: HL - 1.6 }; }
export function parkingSpots(id) {
  const lot = HOUSE_LOTS[id]; if (!lot || !lot.lr) return [];
  const f = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }[lot.face] || [0, 1];
  const a = Math.atan2(f[0], f[1]), ca = Math.cos(a), sa = Math.sin(a), pl = parkLocal(lot);
  const out = [];
  for (let k = 0; k < PARK_N; k++) { const lx = pl.x0 + PARK_W * (k + 0.5), lz = (pl.z0 + pl.z1) / 2 - 0.4; out.push([lot.x + lx * ca + lz * sa, lot.z - lx * sa + lz * ca, a]); }
  return out;   // [x, z, 車の向き（道路の方を向く）]
}
// 自動販売機：いくつかの建物の入口の右がわ（正面のかど）
const VEND_KINDS = new Set(['conv', 'super', 'station', 'drug', 'sento', 'pool', 'laundry', 'coinpark', 'gas', 'hospital', 'bowling', 'arcade', 'karaoke', 'batting', 'golf', 'hotel', 'school', 'park_shop', 'kiosk', 'stadium', 'onsen', 'jinja', 'cinema', 'library', 'evcharge']);
export function vendOf(f) {
  if (!f || !VEND_KINDS.has(f.kind)) return null;
  const lx = f.w / 2 - 1.0, lz = f.d / 2 + 0.7, c = Math.cos(f.rot), s = Math.sin(f.rot);
  return { lx, lz, x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c, rot: f.rot, col: [0xd8302a, 0x2a6ad8, 0xf2f2f2, 0x2a9a4a][Math.floor(hash(f.bi, f.bj, 917) * 4)] };
}
// 駐車場の入口の前（歩道・道路わき）か：街灯やガードレールを置かない
let PARK_RECTS = null;
export function nearParking(x, z, m = 1) {
  if (!PARK_RECTS) PARK_RECTS = Object.keys(HOUSE_LOTS).filter(id => HOUSE_LOTS[id].lr).map(id => { const sp = parkingSpots(id); const f = [Math.sin(sp[0][2]), Math.cos(sp[0][2])]; const xs = [], zs = []; for (const q of [sp[0], sp[sp.length - 1]]) for (const d of [-2, 14]) { xs.push(q[0] + f[0] * d); zs.push(q[1] + f[1] * d); } return { x0: Math.min(...xs) - 2, x1: Math.max(...xs) + 2, z0: Math.min(...zs) - 2, z1: Math.max(...zs) + 2 }; });
  return PARK_RECTS.some(r => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m);
}
HOUSE_LOTS.tent = { id: 'tent', bi: CAMP.bi, bj: CAMP.bj, x: TENT_POS.x, z: TENT_POS.z, doorX: TENT_POS.x, doorZ: TENT_POS.z + 3.2, face: 'S' };
placeHouse('apt_1k', CAMP.bi, CAMP.bj - 4, [Z.RESIDENTIAL]);
placeHouse('kominka', CAMP.bi - 30, CAMP.bj - 20, [Z.FARM]);
placeHouse('cottage', CAMP.bi + 6, CAMP.bj + 10, [Z.BEACH]);
placeHouse('mansion_2ldk', 105, 88, [Z.DOWNTOWN]);
placeHouse('house', CAMP.bi - 8, CAMP.bj - 10, [Z.RESIDENTIAL, Z.SUBURB]);
placeHouse('tower', 99, 91, [Z.DOWNTOWN]);
placeHouse('villa', CAMP.bi + 30, CAMP.bj - 40, [Z.SUBURB, Z.RESIDENTIAL]);

// 固定施設：市役所（都心）とスタート地点のまわり
FIXED.set(keyOf(100, 92), 'cityhall');
for (const [ch, zs] of [['conv_a'], ['tackle'], ['home_a'], ['super_a'], ['dealer'], ['realty'], ['gas_a'], ['bugshop'], ['farmstand'], ['sento'], ['diner'], ['fishmarket', [Z.PORT]], ['conv_b'], ['recycle'], ['delivery'], ['drug'], ['cloth_a'], ['capsule']]) {
  placeNear(ch, CAMP.bi, CAMP.bj, zs || null, 2);
}
// あたらしい建物（キャンプ場のまわりに1つずつ）
for (const [ch, zs] of [['hospital'], ['post'], ['bank'], ['library'], ['salon'], ['koban'], ['cinema'], ['arcade'], ['karaoke'], ['bowling'], ['aquarium', [Z.PORT, Z.BEACH]], ['zoo', [Z.PARK, Z.SUBURB, Z.FARM]], ['amusement', [Z.SUBURB, Z.FARM, Z.PARK]], ['pool'], ['famires'], ['petshop'], ['florist'], ['jinja'], ['rentacar'], ['onsen', [Z.SUBURB, Z.FOREST, Z.BEACH, Z.FARM]], ['takarakuji'], ['observ'], ['stadium', [Z.SUBURB, Z.COMMERCIAL]], ['golf', [Z.SUBURB, Z.FARM, Z.COMMERCIAL]], ['ski', [Z.FOREST, Z.SUBURB]], ['batting'], ['school', [Z.SUBURB, Z.COMMERCIAL, Z.RESIDENTIAL]], ['coinpark'], ['evcharge'], ['laundry'], ['hellowork'], ['moving'], ['cleancenter', [Z.SUBURB, Z.COMMERCIAL, Z.RESIDENTIAL]], ['mobile'], ['photostudio'], ['firestation'], ['kishodai']])
  placeNear(ch, CAMP.bi, CAMP.bj, zs || null, 3);
// 空港とフェリー（本島と島）
export const AIRPORTS = [], FERRIES = [];
{
  const bi0 = blockOf(MAIN_ISLAND.x), bj0 = blockOf(MAIN_ISLAND.z);
  const a = placeNear('airport', CAMP.bi - 14, CAMP.bj - 6, [Z.SUBURB, Z.FARM], 2); if (a) AIRPORTS.push({ bi: a[0], bj: a[1], isl: '本島' });
  const f = placeNear('ferry', CAMP.bi, CAMP.bj, [Z.PORT, Z.BEACH], 2); if (f) FERRIES.push({ bi: f[0], bj: f[1], isl: '本島' });
  for (const I of ISLANDS) {
    const ib = blockOf(I.x), jb = blockOf(I.z);
    const ap = placeNear('airport', ib, jb, [Z.SUBURB, Z.FARM, Z.PARK, Z.RESIDENTIAL, Z.FOREST, Z.BEACH], 0);
    if (ap && islandOf(L(ap[0]) + 50, L(ap[1]) + 50) === I) AIRPORTS.push({ bi: ap[0], bj: ap[1], isl: I.n }); else if (ap) FIXED.delete(keyOf(ap[0], ap[1]));
    const fe = placeNear('ferry', ib, jb, [Z.PORT, Z.BEACH], 0);
    if (fe && islandOf(L(fe[0]) + 50, L(fe[1]) + 50) === I) FERRIES.push({ bi: fe[0], bj: fe[1], isl: I.n }); else if (fe) FIXED.delete(keyOf(fe[0], fe[1]));
  }
}
// 駅（たくさん）：まちライフ鉄道。0.9kmごとに1つ＋どの家・テントの近くにも1つ
export const STATIONS = [];
{
  const raw = [], near = (bi, bj, r) => raw.some(q => Math.max(Math.abs(q[0] - bi), Math.abs(q[1] - bj)) <= r);
  const okBlock = (bi, bj) => { const k = keyOf(bi, bj), zn = zoneAt(bi, bj); return !FIXED.has(k) && !HOUSE_BLOCKS.has(k) && !isWaterZone(zn) && zn !== Z.CAMP && zn !== Z.FOREST && !!islandOf(L(bi) + 50, L(bj) + 50) && !!faceOf(bi, bj); };
  const search = (ci, cj, rMin, rMax) => { for (let r = rMin; r <= rMax; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const bi = ci + di, bj = cj + dj; if (okBlock(bi, bj)) return [bi, bj]; } return null; };
  // 家の近くの駅（とくべつな名前）
  const HOME_ST = { tent: 'キャンプ場前', apt_1k: 'コーポさくら前', kominka: '田園の里', cottage: '海辺のコテージ前', mansion_2ldk: 'グランシティ前', house: 'すみれ台', tower: 'スカイタワー前', villa: '丘の上' };
  for (const [id, nm] of Object.entries(HOME_ST)) { const l = HOUSE_LOTS[id]; if (!l) continue; const g = search(l.bi, l.bj, 1, 4); if (g && !near(g[0], g[1], 0)) raw.push([g[0], g[1], nm + '駅']); }
  for (let gj = 4; gj < N - 3; gj += 9) for (let gi = 4; gi < N - 3; gi += 9) {
    const g = search(gi, gj, 0, 3); if (g && !near(g[0], g[1], 4)) raw.push(g);
  }
  // 島ごと・へびの形の順番で番号をつける
  const isl = (b) => { const i = islandOf(L(b[0]) + 50, L(b[1]) + 50); return i ? (i === MAIN_ISLAND ? 0 : 1 + ISLANDS.indexOf(i)) : 9; };
  const row = (b) => Math.floor((b[1] - 4) / 9);
  raw.sort((a, b) => isl(a) - isl(b) || row(a) - row(b) || ((row(a) % 2) ? b[0] - a[0] : a[0] - b[0]));
  const towns = ['さくら町','みなと町','ひかり台','あおば','かえで坂','しらかば','ほたる野','つばさ','あさひ','みどり丘','はなみずき','こはる','ゆめが丘','かざぐるま','ひだまり','もみじ谷','すずらん','あじさい','ことり台','いちょう並木','なのはな','やまぶき','つきみ野','こもれび','しおかぜ','ひまわり','あけぼの','わかば','せせらぎ','ほしの里'];
  const sfx = ['', '東', '西', '南', '北', '中央', '本町', '新町', '公園前', '口', '台', '学園前'];
  const names = new Set();
  for (const [bi, bj, fixedName] of raw) {
    FIXED.set(keyOf(bi, bj), 'station');
    const x = L(bi) + 50, z = L(bj) + 50, i = islandOf(x, z);
    let name = fixedName;
    if (!name || names.has(name)) {
      let t = (Math.floor(bi / 12) * 7 + Math.floor(bj / 12) * 3) % towns.length;
      for (let tries = 0; tries < towns.length * sfx.length && (!name || names.has(name)); tries++) name = towns[(t + Math.floor(tries / sfx.length)) % towns.length] + sfx[tries % sfx.length] + '駅';
    }
    names.add(name);
    STATIONS.push({ bi, bj, name, isl: i ? i.n : '', idx: STATIONS.length });
  }
}
export const STATION_BY_KEY = new Map(STATIONS.map(s => [keyOf(s.bi, s.bj), s]));

// ---- 範囲内の施設を集める ----
export function facilitiesIn(bi0, bj0, bi1, bj1) {
  const out = [];
  for (let bj = Math.max(0, bj0); bj <= Math.min(N - 1, bj1); bj++) for (let bi = Math.max(0, bi0); bi <= Math.min(N - 1, bi1); bi++) {
    const f = facilityAt(bi, bj); if (f) out.push(f);
  }
  return out;
}
export function nearestFacilities(x, z, filter, max = 8, radiusBlocks = 40) {
  const bi = blockOf(x), bj = blockOf(z);
  const list = facilitiesIn(bi - radiusBlocks, bj - radiusBlocks, bi + radiusBlocks, bj + radiusBlocks).filter(filter);
  list.forEach(f => f._d = Math.hypot(f.doorX - x, f.doorZ - z));
  return list.sort((a, b) => a._d - b._d).slice(0, max);
}
export function findFacilityById(id) {
  const m = /^f(\d+)_(\d+)$/.exec(id); if (!m) return null;
  return facilityAt(+m[1], +m[2]);
}

// ---- 当たり判定に使う「通れない場所」 ----
// 水の上（橋以外）
export function blockedWater(x, z) {
  const zn = zoneAtPos(x, z);
  if (zn === Z.POND) {
    const bi = blockOf(x), bj = blockOf(z), m = 14;
    return x > L(bi) + m && x < L(bi + 1) - m && z > L(bj) + m && z < L(bj + 1) - m;
  }
  if (!isWaterZone(zn)) return false;
  return !roadAt(x, z);
}
export function inBounds(x, z) { return Math.abs(x) < HALF - 120 && Math.abs(z) < HALF - 120; }

// 季節とゾーンから虫・魚の場所の種類
export function waterKind(x, z) {
  const zn = zoneAtPos(x, z);
  if (zn === Z.SEA || zn === Z.PORT || zn === Z.BEACH) return 'sea';
  if (zn === Z.RIVER) return 'river';
  if (zn === Z.POND) return 'pond';
  return null;
}
export function bugZone(x, z) {
  const zn = zoneAtPos(x, z);
  if (zn === Z.FOREST) return 'forest';
  if (zn === Z.PARK || zn === Z.CAMP) return 'park';
  if (zn === Z.FARM || zn === Z.SUBURB) return 'field';
  // 川の近く
  for (const [dx, dz] of [[30, 0], [-30, 0], [0, 30], [0, -30]]) if (zoneAtPos(x + dx, z + dz) === Z.RIVER || zoneAtPos(x + dx, z + dz) === Z.POND) return 'river';
  return null;
}
// そのブロックの、海に面した辺までの距離（海に面していなければ Infinity）
export function seaEdgeDist(x, z) {
  const bi = blockOf(x), bj = blockOf(z); let d = Infinity;
  if (zoneAt(bi - 1, bj) === Z.SEA) d = Math.min(d, x - L(bi));
  if (zoneAt(bi + 1, bj) === Z.SEA) d = Math.min(d, L(bi + 1) - x);
  if (zoneAt(bi, bj - 1) === Z.SEA) d = Math.min(d, z - L(bj));
  if (zoneAt(bi, bj + 1) === Z.SEA) d = Math.min(d, L(bj + 1) - z);
  return d;
}
export function isTidalFlat(x, z) {
  const zn = zoneAtPos(x, z);
  return zn === Z.BEACH && seaEdgeDist(x, z) < 32;
}
export function areaName(x, z) {
  const zn = zoneAtPos(x, z);
  const bi = blockOf(x), bj = blockOf(z);
  const towns = ['さくら町','みなと町','ひかり台','あおば','かえで坂','しらかば','ほたる野','つばさ','あさひ','みどり丘','はなみずき','こはる','ゆめが丘','かざぐるま','ひだまり'];
  const t = towns[(Math.floor(bi / 12) * 7 + Math.floor(bj / 12) * 3) % towns.length];
  const chome = 1 + (bi + bj) % 5;
  const isl = islandOf(x, z);
  if (isl && isl !== MAIN_ISLAND) return `${isl.n} ${t}${chome}丁目（${ZONE_NAMES[zn]}）`;
  return `${t}${chome}丁目（${ZONE_NAMES[zn]}）`;
}

// ---------- 高速道路（高架） ----------
export const HW_Y = 9, HW_HALF = 7.5;
// 幹線道路の上を通る。島への橋の線もつかう
const HW_LINES = [[true, 30], [true, 50], [true, 70], [true, 100], [true, 130], [true, 150], [false, 40], [false, 60], [false, 80], [false, 100], [false, 120], [false, 140], [false, 160]];
export const HW_RUNS = [], HW_ICS = [], HW_JCTS = [];
for (const [vert, line] of HW_LINES) {
  let start = -1;
  for (let b = 0; b <= N; b++) {
    const k = b < N ? (vert ? vRoad(line, b) : hRoad(line, b)) : 0;
    if (k >= 2 && start < 0) start = b;
    if (k < 2 && start >= 0) { if (b - start >= 12) HW_RUNS.push({ vert, c: L(line), a: L(start) + 20, b: L(b) - 20, line }); start = -1; }
  }
}
for (let i = 0; i < HW_RUNS.length; i++) for (let j = 0; j < HW_RUNS.length; j++) {
  const A = HW_RUNS[i], B = HW_RUNS[j]; if (!A.vert || B.vert) continue;
  if (B.c > A.a - 1 && B.c < A.b + 1 && A.c > B.a - 1 && A.c < B.b + 1) HW_JCTS.push({ x: A.c, z: B.c, r1: i, r2: j });
}
// ジャンクション：東西の高速（よこ）は、たての高速の上を 7m 高くこえる（立体交差）
export const HW_HUMP = 7, HUMP_FLAT = 45, HUMP_LEN = 190;
export function runY(ri, s) {
  const r = HW_RUNS[ri]; if (!r || r.vert) return HW_Y;
  let y = HW_Y;
  for (const j of r.jcts || []) { const d = Math.abs(s - j); if (d < HUMP_LEN) { const t = d < HUMP_FLAT ? 1 : 1 - (d - HUMP_FLAT) / (HUMP_LEN - HUMP_FLAT); y = Math.max(y, HW_Y + HW_HUMP * (t * t * (3 - 2 * t))); } }
  return y;
}
HW_JCTS.forEach(j => { const h = HW_RUNS[j.r2]; (h.jcts ||= []).push(j.x); });
const blockFree = (bi, bj) => { const k = keyOf(bi, bj); return !HOUSE_BLOCKS.has(k) && !FIXED.has(k) && !isWaterZone(zoneAt(bi, bj)) && zoneAt(bi, bj) !== Z.CAMP && !HW_RES.has(k); };
// ジャンクションのループ（4すみのブロックに、トランペット型のループ）
export const HW_LOOPS = [], LOOP_HALF = 4.4;   // ループは広め（入りやすく）
const LOOP_LAT = 10.6, LOOP_R = 31;
for (const j of HW_JCTS) {
  const V = HW_RUNS[j.r1], Hr = HW_RUNS[j.r2], ni = Math.round((j.x + HALF) / P), nj = Math.round((j.z + HALF) / P);
  j.loops = [];
  for (const qx of [1, -1]) for (const qz of [1, -1]) {
    const bi = qx > 0 ? ni : ni - 1, bj = qz > 0 ? nj : nj - 1;
    if (!blockFree(bi, bj)) continue;
    const c0 = LOOP_LAT + LOOP_R;   // ループの中心（交差点から）
    if (Math.abs(j.z + qz * (c0 + LOOP_R + 8)) > HALF || V.a > j.z + qz * 60 || V.b < j.z + qz * 60 || Hr.a > j.x + qx * 60 || Hr.b < j.x + qx * 60) continue;
    const pts = [];
    // たての本線のよこ（低い）→ 270度まわる → よこの本線のよこ（高い）
    for (let d = 14; d < c0; d += 8) pts.push([j.x + qx * LOOP_LAT, j.z + qz * d]);
    const cx = j.x + qx * c0, cz = j.z + qz * c0;
    for (let k = 0; k <= 36; k++) { const b = Math.PI - (k / 36) * Math.PI * 1.5; pts.push([cx + qx * Math.cos(b) * LOOP_R, cz + qz * Math.sin(b) * LOOP_R]); }
    for (let d = c0 - 8; d > 15; d -= 8) pts.push([j.x + qx * d, j.z + qz * LOOP_LAT]);
    pts.push([j.x + qx * 14, j.z + qz * LOOP_LAT]);
    const L0 = [];
    let acc = 0; for (let k = 0; k < pts.length; k++) { if (k) acc += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); L0.push(acc); }
    const lead = c0 - 14, total = acc, yA = HW_Y, yB = runY(j.r2, j.x + qx * 14);
    const P3 = pts.map(([x, z], k) => { const s = L0[k]; let y; if (s <= lead) y = yA; else if (s >= total - lead) y = runY(j.r2, x); else { const t = (s - lead) / (total - 2 * lead); y = yA + (runY(j.r2, j.x + qx * c0) - yA) * t; } return [x, y, z]; });
    const lp = { j, qx, qz, a: j.r1, b: j.r2, pts: P3, len: total, lead, cum: L0 };
    HW_LOOPS.push(lp); j.loops.push(lp); HW_RES.add(keyOf(bi, bj));
  }
}
// IC：だいたい1kmごと（交差点の真上）。ジャンクションと海の近くはさける
// ランプは本線のとなりのブロックの中（道路の外）。入口は交差点の先から上り、出口は手前へ下りる
export const HW_RAMPS = [];
const R_G = 10, R_LEN = 52, R_SLAB = 34, R_HALF = 4.4, R_OFF = 30;   // ランプは3車線ぶんの広さ。合流の平らな所は長め
export const RAMP = { G: R_G, LEN: R_LEN, SLAB: R_SLAB, HALF: R_HALF, OFF: R_OFF };
HW_RUNS.forEach((r, ri) => {
  for (let node = Math.ceil((r.a + 260 + HALF) / 100) * 100 - HALF; node <= r.b - 260; node += 100) {
    const ix = r.vert ? r.c : node, iz = r.vert ? node : r.c;
    if (HW_ICS.some(ic => ic.run === ri && Math.abs((r.vert ? ic.z : ic.x) - node) < 900)) continue;
    if (HW_JCTS.some(j => Math.hypot(j.x - ix, j.z - iz) < 330)) continue;
    if (nodeDegree(Math.round((ix + HALF) / P), Math.round((iz + HALF) / P)) < 3) continue;
    let wet = false;
    for (let d = -110; d <= 110; d += 20) for (const o of [-34, 34]) { const x = r.vert ? r.c + o : node + d, z = r.vert ? node + d : r.c + o; if (isWaterZone(zoneAtPos(x, z))) wet = true; }
    if (wet) continue;
    // 4つのランプのブロックが空いているか
    const ni = Math.round((ix + HALF) / P), nj = Math.round((iz + HALF) / P), blocks = [];
    for (const dir of [1, -1]) for (const sd of [1, -1]) {
      const along = dir > 0 ? 0 : -1, side = sd > 0 ? 0 : -1;
      blocks.push(r.vert ? [ni + side, nj + along] : [ni + along, nj + side]);
    }
    if (!blocks.every(([bi, bj]) => blockFree(bi, bj))) continue;
    blocks.forEach(([bi, bj]) => HW_RES.add(keyOf(bi, bj)));
    const ic = { run: ri, x: ix, z: iz, n: '', ramps: [] };
    HW_ICS.push(ic);
    for (const dir of [1, -1]) {
      const sd = r.vert ? dir : -dir;   // 進む向きの左側
      HW_RAMPS.push({ ic, run: ri, kind: 'in', dir, o: sd * R_OFF, sd, g: node + dir * R_G, t: node + dir * (R_G + R_LEN), slab: [Math.min(node + dir * (R_G + R_LEN), node + dir * (R_G + R_LEN + R_SLAB)), Math.max(node + dir * (R_G + R_LEN), node + dir * (R_G + R_LEN + R_SLAB))] });
      HW_RAMPS.push({ ic, run: ri, kind: 'out', dir, o: sd * R_OFF, sd, g: node - dir * R_G, t: node - dir * (R_G + R_LEN), slab: [Math.min(node - dir * (R_G + R_LEN), node - dir * (R_G + R_LEN + R_SLAB)), Math.max(node - dir * (R_G + R_LEN), node - dir * (R_G + R_LEN + R_SLAB))] });
    }
    ic.ramps = HW_RAMPS.slice(-4);
  }
});
// ループの上の位置（道のりと高さ）。はみ出していたら null
export function loopProject(lp, x, z) {
  let bd = 1e9, bs = 0, bt = 0;
  for (let k = 0; k < lp.pts.length - 1; k++) {
    const a = lp.pts[k], b = lp.pts[k + 1], dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / L2)), d = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t);
    if (d < bd) { bd = d; bs = k; bt = t; }
  }
  const a = lp.pts[bs], b = lp.pts[bs + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1;
  const raw = ((x - a[0]) * dx + (z - a[2]) * dz) / L;   // はしをこえたときはマイナスや長さ以上
  const s = lp.cum[bs] + Math.max(0, Math.min(L, raw));
  return { d: bd, s, ext: bs === 0 && raw < 0 ? raw : bs === lp.pts.length - 2 && raw > L ? raw - L : 0, y: a[1] + (b[1] - a[1]) * bt, px: a[0] + dx * bt, pz: a[2] + dz * bt };
}
// その場所の高速道路の高さ（いちばん近い本線）
export function deckYAt(x, z) { for (let ri = 0; ri < HW_RUNS.length; ri++) { const r = HW_RUNS[ri], p = r.vert ? x : z, s = r.vert ? z : x; if (Math.abs(p - r.c) < HW_HALF + 1 && s > r.a - 5 && s < r.b + 5) return runY(ri, s); } return HW_Y; }
export function runOf(x, z, prefer) {
  const ok = (ri) => { const r = HW_RUNS[ri], p = r.vert ? x : z, s = r.vert ? z : x; return Math.abs(p - r.c) < HW_HALF + 0.5 && s > r.a - 2 && s < r.b + 2; };
  if (prefer != null && ok(prefer)) return prefer;
  for (let ri = 0; ri < HW_RUNS.length; ri++) if (ok(ri)) return ri;
  return null;
}
// その場所のランプ（なければ null）と高さ
export function rampAt(x, z) {
  for (const rp of HW_RAMPS) {
    const r = HW_RUNS[rp.run], p = r.vert ? x : z, s = r.vert ? z : x;
    if (Math.abs(p - (r.c + rp.o)) > R_HALF) continue;
    const lo = Math.min(rp.g, rp.t), hi = Math.max(rp.g, rp.t); if (s < lo || s > hi) continue;
    return { rp, y: HW_Y * Math.min(1, Math.abs(s - rp.g) / R_LEN) };
  }
  return null;
}
// ランプと本線をつなぐ平らな部分
export function slabAt(x, z) {
  for (const rp of HW_RAMPS) {
    const r = HW_RUNS[rp.run], p = r.vert ? x : z, s = r.vert ? z : x;
    const q = (p - r.c) * rp.sd; if (q < HW_HALF - 1.5 || q > R_OFF + R_HALF) continue;
    if (s >= rp.slab[0] && s <= rp.slab[1]) return rp;
  }
  return null;
}
HW_JCTS.forEach(j => { j.n = `${(areaName(j.x, j.z).split('（')[0].replace(/\d+丁目/, '').replace(/^.* /, '')) || 'まち'}JCT`; });
HW_ICS.forEach((ic, k) => { ic.n = `${(areaName(ic.x, ic.z).split('（')[0].replace(/\d+丁目/, '')) || 'まち'}IC`; });
// 高速の上にいられる場所か。いられないなら、いちばん近い場所を返す
export function hwClamp(x, z, only) {
  let best = null, bd = Infinity;
  for (const r of (only != null ? [HW_RUNS[only]] : HW_RUNS)) {
    const p = r.vert ? x : z, s = r.vert ? z : x;
    const cs = Math.max(r.a, Math.min(r.b, s)), cp = Math.max(r.c - HW_HALF + 1, Math.min(r.c + HW_HALF - 1, p));
    const d = Math.hypot(cs - s, cp - p);
    if (d === 0) return null;
    if (d < bd) { bd = d; best = r.vert ? [cp, cs] : [cs, cp]; }
  }
  return best;
}
export function nearestIC(x, z, maxD = Infinity) { let b = null, bd = maxD; for (const ic of HW_ICS) { const d = Math.hypot(ic.x - x, ic.z - z); if (d < bd) { bd = d; b = ic; } } return b; }
export function nearHighway(x, z, d = 12) { return HW_RUNS.some(r => { const p = r.vert ? x : z, s = r.vert ? z : x; return Math.abs(p - r.c) < d && s > r.a && s < r.b; }); }
// IC から IC への高速道路の道のり（ジャンクションで乗りかえ）
export function hwPath(ic1, ic2) {
  const prev = new Map([[ic1.run, null]]), q = [ic1.run];
  while (q.length) { const r = q.shift(); if (r === ic2.run) break; for (const j of HW_JCTS) { const o = j.r1 === r ? j.r2 : j.r2 === r ? j.r1 : -1; if (o >= 0 && !prev.has(o)) { prev.set(o, { r, j }); q.push(o); } } }
  if (!prev.has(ic2.run)) return null;
  const pts = [[ic2.x, ic2.z]]; let r = ic2.run;
  while (prev.get(r)) { const { r: pr, j } = prev.get(r); pts.unshift([j.x, j.z]); r = pr; }
  pts.unshift([ic1.x, ic1.z]); return pts;
}

// ---------- 道路と交差点の名前 ----------
const V_NAMES = ['さくら', 'けやき', 'いちょう', 'かえで', 'まつ', 'もみじ', 'ひのき', 'すぎ', 'やなぎ', 'つばき', 'ふじ', 'うめ'];
const H_NAMES = ['ひまわり', 'あじさい', 'すずらん', 'コスモス', 'たんぽぽ', 'なのはな', 'すみれ', 'ききょう', 'あさがお', 'れんげ', 'しおかぜ', 'そよかぜ'];
export function streetName(vert, line, kind) { const w = vert ? V_NAMES[line % 12] : H_NAMES[(line * 5 + 3) % 12]; return w + (kind >= 3 ? '大通り' : '通り'); }
export function crossName(i, j) { const towns = ['さくら町','みなと町','ひかり台','あおば','かえで坂','しらかば','ほたる野','つばさ','あさひ','みどり丘','はなみずき','こはる','ゆめが丘','かざぐるま','ひだまり']; const t = towns[(Math.floor(i / 12) * 7 + Math.floor(j / 12) * 3) % towns.length]; return `${t}${1 + (i + j) % 5}丁目`; }
export function allSignTexts() {
  const out = new Set();
  for (const v of [true, false]) for (let l = 0; l < 12; l++) for (const k of [2, 3]) out.add(streetName(v, v ? l : ((l * 5 + 3) % 12 === 0 ? 0 : l), k));
  for (let l = 0; l < 12; l++) for (const k of [2, 3]) { out.add(V_NAMES[l] + (k >= 3 ? '大通り' : '通り')); out.add(H_NAMES[l] + (k >= 3 ? '大通り' : '通り')); }
  for (let a = 0; a < 15; a++) for (let c = 1; c <= 5; c++) out.add(['さくら町','みなと町','ひかり台','あおば','かえで坂','しらかば','ほたる野','つばさ','あさひ','みどり丘','はなみずき','こはる','ゆめが丘','かざぐるま','ひだまり'][a] + c + '丁目');
  for (const ic of HW_ICS) { out.add(ic.n + ' 入口'); out.add(ic.n + ' 出口'); out.add(ic.n); }
  for (const j of HW_JCTS) out.add(j.n);
  return [...out];
}

// 高速道路の路線名と、つぎのIC
const HW_V_NAMES = ['みどり縦貫道', 'あおば縦貫道', 'ひかり縦貫道', 'まちライフ中央道', 'しおさい縦貫道', 'ほしぞら縦貫道'];
const HW_H_NAMES = ['うみかぜ横断道', 'さくら横断道', 'かえで横断道', 'まちライフ環状線', 'つばさ横断道', 'ゆめが丘横断道', 'しらかば横断道'];
export function hwName(ri) { const r = HW_RUNS[ri]; const k = HW_LINES.findIndex(([v, l]) => v === r.vert && l === r.line); return r.vert ? HW_V_NAMES[k % HW_V_NAMES.length] : HW_H_NAMES[(k - HW_LINES.filter(q => q[0]).length + 70) % HW_H_NAMES.length]; }
export function nextIC(ri, s, dir) { const r = HW_RUNS[ri]; let best = null, bd = 1e9; for (const ic of HW_ICS) { if (ic.run !== ri) continue; const d = ((r.vert ? ic.z : ic.x) - s) * dir; if (d > 60 && d < bd) { bd = d; best = ic; } } return best; }

// =====================================================================
// 電車の線路（地上を走る。駅と駅をブロックの真ん中を通ってL字につなぐ。道路とは踏切で交差）
// =====================================================================
export const RAIL = { pts: [], cum: [], len: 0, stS: [], cross: [], segs: [], fails: 0 };
{
  const NS = STATIONS.length;
  const railFree = (bi, bj) => { if (bi < 2 || bj < 2 || bi > N - 3 || bj > N - 3) return false; const k = keyOf(bi, bj); return !HOUSE_BLOCKS.has(k) && !FIXED.has(k) && !HW_RES.has(k) && zoneAt(bi, bj) !== Z.CAMP; };
  const C = (bi, bj) => [L(bi) + 50, L(bj) + 50];
  const info = STATIONS.map(st => { const f = facilityAt(st.bi, st.bj); if (!f) return null; const ax = [Math.round(Math.sin(f.rot)), Math.round(Math.cos(f.rot))], c = Math.cos(f.rot), s = Math.sin(f.rot), lx = f.w / 2 + 11; return { st, f, ax, p: [f.x + lx * c, f.z - lx * s] }; });
  const lpath = (a, b, hFirst) => { const out = []; let [i, j] = a; out.push([i, j]); const stepI = () => { while (i !== b[0]) { i += Math.sign(b[0] - i); out.push([i, j]); } }, stepJ = () => { while (j !== b[1]) { j += Math.sign(b[1] - j); out.push([i, j]); } }; if (hFirst) { stepI(); stepJ(); } else { stepJ(); stepI(); } return out; };
  const onAxis = (I, blk) => I.ax[0] ? [L(blk[0]) + 50, I.p[1]] : [I.p[0], L(blk[1]) + 50];   // 駅の線路の延長線上で、そのブロックの真ん中の深さ
  const pts = [];
  for (let k = 0; k < NS - 1; k++) {
    const A = info[k], B = info[k + 1]; if (!A || !B) { RAIL.fails++; continue; }
    let best = null;
    for (const ea of [1, -1]) for (const eb of [1, -1]) for (const hf of [true, false]) {
      const nA = [A.st.bi + A.ax[0] * ea, A.st.bj + A.ax[1] * ea], nB = [B.st.bi + B.ax[0] * eb, B.st.bj + B.ax[1] * eb];
      const blocks = lpath(nA, nB, hf); if (!blocks.every(([i, j]) => railFree(i, j))) continue;
      if (!best || blocks.length < best.blocks.length) best = { nA, nB, blocks };
    }
    const seg = [];
    if (best) {
      seg.push(A.p, onAxis(A, best.nA)); for (const b of best.blocks) seg.push(C(b[0], b[1])); seg.push(onAxis(B, best.nB), B.p);
      best.blocks.forEach(([i, j]) => RAIL_RES.add(keyOf(i, j)));
    } else {
      // つなげられないところは高架（ジャンプ台のように上がって、まっすぐ行って、おりる）
      RAIL.fails++; const dx = B.p[0] - A.p[0], dz = B.p[1] - A.p[1], dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl, r = Math.min(80, dl / 3);
      seg.push(A.p, [A.p[0] + ux * r, A.p[1] + uz * r, 12], [B.p[0] - ux * r, B.p[1] - uz * r, 12], B.p);
    }
    // 同じ点がつづくのをのぞく（[x, z, 高さ]）
    for (const q0 of seg) { const q = [q0[0], q0[1], q0[2] || 0], l = pts[pts.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 0.5) pts.push(q); }
    RAIL.segs.push({ k, ok: !!best });
  }
  // 1つ目の駅から最後の駅まで（環状にはしない）
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  Object.assign(RAIL, { pts, cum, len: cum[cum.length - 1] });
  // 駅のホームの位置（線路のうえの距離）
  for (const I of info) { if (!I) { RAIL.stS.push(-1); continue; } let bs = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - I.p[0], pts[i][1] - I.p[1]); if (d < bd) { bd = d; bs = cum[i]; } } RAIL.stS.push(bs); }
  // 踏切：線路が道路の線をまたぐところ（道路があるところだけ）
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], segL = Math.hypot(dx, dz); if (segL < 1 || a[2] || b[2]) continue;
    const lines = (p0, p1) => { const out = []; const i0 = Math.ceil((Math.min(p0, p1) + HALF) / P), i1 = Math.floor((Math.max(p0, p1) + HALF) / P); for (let q = i0; q <= i1; q++) out.push(q); return out; };
    if (Math.abs(dx) > 0.5) for (const li of lines(a[0], b[0])) { const x = L(li), t = (x - a[0]) / dx; if (t <= 0 || t >= 1) continue; const z = a[1] + dz * t, bj = blockOf(z); if (vRoad(li, bj)) RAIL.cross.push({ x, z, vert: true, line: li, blk: bj, s: cum[i - 1] + segL * t, h: Math.atan2(dx, dz), k: vRoad(li, bj) }); }
    if (Math.abs(dz) > 0.5) for (const lj of lines(a[1], b[1])) { const z = L(lj), t = (z - a[1]) / dz; if (t <= 0 || t >= 1) continue; const x = a[0] + dx * t, bi = blockOf(x); if (hRoad(lj, bi)) RAIL.cross.push({ x, z, vert: false, line: lj, blk: bi, s: cum[i - 1] + segL * t, h: Math.atan2(dx, dz), k: hRoad(lj, bi) }); }
  }
}
for (const k of RAIL_RES) facCache.delete(k);
// 電車のダイヤ：線路の上を V m/s で、GAP m ごとに1本（ずっと同じ向きに走る）
export const TRAIN_V = 42, TRAIN_GAP = 4000, TRAIN_LEN = 4 * 19;
export function trainHeads(t) { const out = [], base = ((t * TRAIN_V) % TRAIN_GAP + TRAIN_GAP) % TRAIN_GAP; for (let s = base; s < RAIL.len + TRAIN_LEN; s += TRAIN_GAP) out.push(s); return out; }
// 踏切がしまっているか（電車が170m手前に来てから、通りすぎるまで）
export function crossClosed(cr, t) { const u = (((cr.s - t * TRAIN_V) % TRAIN_GAP) + TRAIN_GAP) % TRAIN_GAP; return u < TRAIN_V * 7 || TRAIN_GAP - u < TRAIN_LEN + TRAIN_V * 1.2; }
export function railAt(s) { const R = RAIL; s = Math.max(0, Math.min(R.len - 0.01, s)); let lo = 0, hi = R.cum.length - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (R.cum[m] <= s) lo = m; else hi = m; } const a = R.pts[lo], b = R.pts[hi], t = (s - R.cum[lo]) / ((R.cum[hi] - R.cum[lo]) || 1); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, h: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
// 踏切の場所（道路の線・ブロック）からさがす
export const CROSS_AT = new Map(RAIL.cross.map(c => [`${c.vert ? 'v' : 'h'}${c.line}:${c.blk}`, c]));

// お店の前に駐車場を置けないとき（前が狭い）は、建物の横に駐車場をつくる
export function shopFrontPk(f) {
  const lr = lotRect(f.bi, f.bj), b = f.box; if (!b || !f.face) return null;
  return { S: [b.x0 - 4, b.z1, b.x1 + 4, lr.z1], N: [b.x0 - 4, lr.z0, b.x1 + 4, b.z0], E: [b.x1, b.z0 - 4, lr.x1, b.z1 + 4], W: [lr.x0, b.z0 - 4, b.x0, b.z1 + 4] }[f.face];
}
export function shopSideLot(f) {
  if (!f.box || !f.face || f.kind === 'camp' || f.kind === 'coinpark') return null;
  const pk = shopFrontPk(f); if (!pk) return null;
  const vert = f.face === 'S' || f.face === 'N', depth = vert ? Math.abs(pk[3] - pk[1]) : Math.abs(pk[2] - pk[0]);
  if (depth >= 7) return null;
  const lr = lotRect(f.bi, f.bj), b = f.box;
  let lot = null;
  if (vert) { const L0 = b.x0 - 1 - (lr.x0 + 1), R0 = lr.x1 - 1 - (b.x1 + 1); if (Math.max(L0, R0) < 6) return null; lot = L0 >= R0 ? [lr.x0 + 1, b.z0, b.x0 - 1, b.z1] : [b.x1 + 1, b.z0, lr.x1 - 1, b.z1]; }
  else { const L0 = b.z0 - 1 - (lr.z0 + 1), R0 = lr.z1 - 1 - (b.z1 + 1); if (Math.max(L0, R0) < 6) return null; lot = L0 >= R0 ? [b.x0, lr.z0 + 1, b.x1, b.z0 - 1] : [b.x0, b.z1 + 1, b.x1, lr.z1 - 1]; }
  // 区画：車は通路と直角（vert のときは x 方向を向く）
  const stalls = [], [x0, z0, x1, z1] = lot;
  if (vert) { const d = Math.min(5, x1 - x0 - 0.6), cx = (x0 + x1) / 2; for (let z = z0 + 0.4; z + 2.6 <= z1; z += 2.6) stalls.push([cx, z + 1.3, Math.PI / 2, 2.4, d]); }
  else { const d = Math.min(5, z1 - z0 - 0.6), cz = (z0 + z1) / 2; for (let x = x0 + 0.4; x + 2.6 <= x1; x += 2.6) stalls.push([x + 1.3, cz, 0, 2.4, d]); }
  return stalls.length ? { lot, vert, stalls } : null;
}

// ---------- 料金：通ったICの数 × 2円（ETCなら 1円）。とてもかんたん ----------
export const FARE_IC = 2, FARE_IC_ETC = 1;
export function fareOf(n, etc) { return n * (etc ? FARE_IC_ETC : FARE_IC); }
// ---------- 本線料金所：だいたい3kmごと（ICとJCTのそばはさける） ----------
export const HW_TOLLS = [];
HW_RUNS.forEach((r, ri) => {
  for (let s = r.a + 1400; s < r.b - 400; s += 3000) {
    let ok = true, best = s;
    for (let tr = 0; tr < 12; tr++) {
      best = s + tr * 150; ok = best < r.b - 400;
      if (HW_ICS.some(ic => ic.run === ri && Math.abs((r.vert ? ic.z : ic.x) - best) < 320)) ok = false;
      if (HW_JCTS.some(j => (j.r1 === ri || j.r2 === ri) && Math.abs((r.vert ? j.z : j.x) - best) < 500)) ok = false;
      if (ok) break;
    }
    if (ok) HW_TOLLS.push({ run: ri, s: best, x: r.vert ? r.c : best, z: r.vert ? best : r.c, n: `${(areaName(r.vert ? r.c : best, r.vert ? best : r.c).split('（')[0].replace(/\d+丁目/, '').replace(/^.* /, '')) || 'まち'}本線料金所` });
  }
});
// ゲートのレーン：ICは 左から 一般・ETC・サービス、本線は 走行車線＝一般・追いこし車線＝ETC
export const GATE_KINDS = ['gen', 'etc', 'svc'];
export const GATE_LANE_W = 2.9;
export function rampGateS(rp) { return rp.g + (rp.t - rp.g) * 0.2; }
export function rampLaneP(rp, k) { const r = HW_RUNS[rp.run]; return r.c + rp.o + rp.sd * [GATE_LANE_W, 0, -GATE_LANE_W][k]; }
export const leftSign = (ri, d) => HW_RUNS[ri].vert ? d : -d;
export function tollLaneP(t, d, k) { return HW_RUNS[t.run].c + leftSign(t.run, d) * (k === 0 ? 5.3 : 1.85); }
// IC から IC までの料金（通るICの数）
export function hwFare(ic1, ic2) {
  const pts = hwPath(ic1, ic2); if (!pts) return null;
  let n = 0, dist = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1]; dist += Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ri = runOf((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (ri == null) continue; const r = HW_RUNS[ri];
    const lo = Math.min(r.vert ? a[1] : a[0], r.vert ? b[1] : b[0]) - 1, hi = Math.max(r.vert ? a[1] : a[0], r.vert ? b[1] : b[0]) + 1;
    for (const ic of HW_ICS) if (ic.run === ri) { const s = r.vert ? ic.z : ic.x; if (s >= lo && s <= hi) n++; }
  }
  return { n: Math.max(1, n), dist, yen: fareOf(Math.max(1, n), false), etc: fareOf(Math.max(1, n), true) };
}
// ---------- 自動運転のための高速の道すじ（ループの向きも考える） ----------
const P_LANE = 5.3;
function laneXZ(ri, d, s, lat = P_LANE) { const r = HW_RUNS[ri], p = r.c + leftSign(ri, d) * lat; return r.vert ? [p, s] : [s, p]; }
// 走れる移りかえ：ループの向きは1つだけ（左側通行）
function loopMoves(ri, d) {
  const out = [];
  for (const lp of HW_LOOPS) {
    if (lp.qx === lp.qz && lp.a === ri && d === lp.qz) out.push({ lp, rev: false, s0: lp.j.z + lp.qz * 14, to: lp.b, d2: -lp.qx, s2: lp.j.x + lp.qx * 14 });
    if (lp.qx === -lp.qz && lp.b === ri && d === lp.qx) out.push({ lp, rev: true, s0: lp.j.x + lp.qx * 14, to: lp.a, d2: -lp.qz, s2: lp.j.z + lp.qz * 14 });
  }
  return out;
}
const slabStartOut = (rp) => rp.t - rp.dir * R_SLAB;
// (ri, d, s) から出口IC までのステップ。見つからなければ null
export function hwPlanFrom(ri, d, s, exitIC) {
  const best = new Map(), q = [{ ri, d, s, cost: 0, steps: [] }];
  let goal = null;
  while (q.length) {
    q.sort((a, b) => a.cost - b.cost); const c = q.shift();
    if (goal && c.cost >= goal.cost) break;
    const key = `${c.ri}:${c.d}`; if (best.has(key) && best.get(key) <= c.cost - 1) continue; best.set(key, c.cost);
    if (exitIC.run === c.ri) for (const rp of exitIC.ramps) if (rp.kind === 'out' && rp.dir === c.d) { const ss = slabStartOut(rp), ds = (ss - c.s) * c.d; if (ds > 15) { const cost = c.cost + ds; if (!goal || cost < goal.cost) goal = { cost, steps: [...c.steps, { t: 'run', ri: c.ri, d: c.d, s0: c.s, s1: ss }, { t: 'out', rp }] }; } }
    for (const m of loopMoves(c.ri, c.d)) { const ds = (m.s0 - c.s) * c.d; if (ds < 10) continue; const cost = c.cost + ds + m.lp.len; if (c.steps.length > 12) continue; q.push({ ri: m.to, d: m.d2, s: m.s2, cost, steps: [...c.steps, { t: 'run', ri: c.ri, d: c.d, s0: c.s, s1: m.s0 }, { t: 'loop', m }] }); }
  }
  return goal;
}
// ステップ → 点の列 {x, z, m(本線), gate}
export function hwPlanPts(steps, etc) {
  const pts = [], add = (x, z, m, gate) => pts.push({ x, z, m: !!m, gate });
  for (const st of steps) {
    if (st.t === 'run') {
      const { ri, d, s0, s1 } = st, len = (s1 - s0) * d;
      const tolls = HW_TOLLS.filter(t => t.run === ri && (t.s - s0) * d > 60 && (s1 - t.s) * d > 60).sort((a, b) => (a.s - b.s) * d);
      let s = s0;
      for (const t of tolls) {
        const k = etc ? 1 : 0, lat = k === 1 ? 1.85 : 5.3;
        for (let q = s; (t.s - q) * d > 140; q += d * 200) add(...laneXZ(ri, d, q), true);
        add(...laneXZ(ri, d, t.s - d * 120), true); add(...laneXZ(ri, d, t.s - d * 45, lat), false); add(...laneXZ(ri, d, t.s, lat), false, `t${HW_TOLLS.indexOf(t)}:${d}:${k}`); add(...laneXZ(ri, d, t.s + d * 30, lat), false); add(...laneXZ(ri, d, t.s + d * 90), true);
        s = t.s + d * 90;
      }
      if (len > 0) for (let q = s; (s1 - q) * d > 0; q += d * 200) add(...laneXZ(ri, d, q), true);
      add(...laneXZ(ri, d, s1), false);
    } else if (st.t === 'loop') {
      const P2 = st.m.rev ? [...st.m.lp.pts].reverse() : st.m.lp.pts;
      for (let k = 0; k < P2.length; k += 2) add(P2[k][0], P2[k][2], false);
      const e = P2[P2.length - 1]; add(e[0], e[2], false);
    } else if (st.t === 'out') {
      const rp = st.rp, r = HW_RUNS[rp.run], k = etc ? 1 : 0, gs = rampGateS(rp), xz = (s, p) => r.vert ? [p, s] : [s, p], node = rp.g + rp.dir * R_G;
      add(...xz(rp.t, r.c + rp.o), false); add(...xz(rp.t + rp.dir * 20, rampLaneP(rp, k)), false);
      add(...xz(gs - rp.dir * 6, rampLaneP(rp, k)), false); add(...xz(gs, rampLaneP(rp, k)), false, `r${HW_RAMPS.indexOf(rp)}:${k}`); add(...xz(rp.g, rampLaneP(rp, k)), false);
      add(...xz(node, r.c + rp.o), false);
    }
  }
  return pts;
}
// 入口IC → 出口IC の全部（入口のランプから）。どちらの入口ランプがよいかもえらぶ
export function hwPlan(entryIC, exitIC, etc) {
  let best = null;
  for (const rp of entryIC.ramps) {
    if (rp.kind !== 'in') continue;
    const g = hwPlanFrom(rp.run, rp.dir, rp.t + rp.dir * R_SLAB, exitIC); if (!g) continue;
    if (!best || g.cost < best.g.cost) best = { rp, g };
  }
  if (!best) return null;
  const rp = best.rp, r = HW_RUNS[rp.run], k = etc ? 1 : 0, gs = rampGateS(rp), xz = (s, p) => r.vert ? [p, s] : [s, p], node = rp.g - rp.dir * R_G;
  const pre = [];
  const add = (a, m, gate) => pre.push({ x: a[0], z: a[1], m: !!m, gate });
  add(xz(node, r.c + rp.o)); add(xz(rp.g, rampLaneP(rp, k))); add(xz(gs, rampLaneP(rp, k)), false, `r${HW_RAMPS.indexOf(rp)}:${k}`); add(xz(gs + rp.dir * 8, rampLaneP(rp, k)));
  add(xz(rp.t - rp.dir * 6, r.c + rp.o)); add(xz(rp.t + rp.dir * R_SLAB, r.c + leftSign(rp.run, rp.dir) * P_LANE));
  const pts = [...pre, ...hwPlanPts(best.g.steps, etc)];
  return { approach: xz(node, r.c + rp.o), pts, entry: rp };
}
