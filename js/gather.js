// 木を切る・石をほる と、市役所での「まちづくり」（あたらしい建物）
import * as THREE from 'three';
import * as GM from './game.js';
import * as G from './worldgen.js';
import { extraCols } from './worldrender.js';
import { feat } from './progress.js';

const S = () => GM.S;
let scene, notify = () => {}, sfx = () => {};
export const COOLDOWN = 5;   // ゲームの中の分

// =====================================================================
// 木と岩（ブロックごとに決まった場所）
// =====================================================================
function nodesOfBlock(bi, bj) {
  const zn = G.zoneAt(bi, bj);
  const isTree = { [G.Z.FOREST]: 3, [G.Z.PARK]: 2, [G.Z.CAMP]: 2, [G.Z.FARM]: 1 }[zn] || 0;
  const isRock = { [G.Z.FOREST]: 2, [G.Z.BEACH]: 2, [G.Z.PARK]: 1, [G.Z.FARM]: 1, [G.Z.CAMP]: 1 }[zn] || 0;
  if (!isTree && !isRock) return [];
  if (G.HOUSE_BLOCKS.has(bi + ',' + bj)) return [];
  if (zn === G.Z.FOREST && G.hash(bi, bj, 77) < 0.42) return [];   // 山のブロック
  const lr = G.lotRect(bi, bj), cx = (lr.x0 + lr.x1) / 2, cz = (lr.z0 + lr.z1) / 2, out = [];
  const pos = (k) => {
    for (let t = 0; t < 6; t++) {
      const x = lr.x0 + 7 + G.hash(bi * 7 + k, bj * 3 + t, 901) * (lr.x1 - lr.x0 - 14), z = lr.z0 + 7 + G.hash(bi * 5 + t, bj * 11 + k, 902) * (lr.z1 - lr.z0 - 14);
      if ((zn === G.Z.PARK || zn === G.Z.CAMP) && (Math.abs(x - cx) < 7 || Math.abs(z - cz) < 7)) continue;
      if (G.roadAt(x, z) || G.blockedWater(x, z)) continue;
      return [x, z];
    }
    return null;
  };
  for (let k = 0; k < isTree; k++) { const p = pos(k); if (p) out.push({ key: `${bi},${bj},t${k}`, kind: 'tree', x: p[0], z: p[1], s: 0.9 + G.hash(bi, bj, 910 + k) * 0.4 }); }
  for (let k = 0; k < isRock; k++) { const p = pos(k + 10); if (p) out.push({ key: `${bi},${bj},r${k}`, kind: 'rock', x: p[0], z: p[1], s: 0.85 + G.hash(bi, bj, 920 + k) * 0.5 }); }
  return out;
}
const blockCache = new Map();
function nodesNear(x, z, rad = 2) {
  const bi0 = G.blockOf(x), bj0 = G.blockOf(z), out = [];
  for (let di = -rad; di <= rad; di++) for (let dj = -rad; dj <= rad; dj++) {
    const k = (bi0 + di) + ',' + (bj0 + dj);
    let n = blockCache.get(k); if (!n) { n = nodesOfBlock(bi0 + di, bj0 + dj); blockCache.set(k, n); if (blockCache.size > 400) blockCache.delete(blockCache.keys().next().value); }
    out.push(...n);
  }
  return out;
}
function cd() { return S().resCd ||= {}; }
export function readyIn(node) { const t = cd()[node.key]; return t ? Math.max(0, t - S().min) : 0; }

// 見た目（インスタンス）
let IM = null;
function mkIM(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }
function initMeshes() {
  const flat = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
  IM = {
    trunk: mkIM(new THREE.CylinderGeometry(0.32, 0.42, 3.2, 8).translate(0, 1.6, 0), flat(0x7a4a2a), 160),
    crown: mkIM(new THREE.IcosahedronGeometry(2.1, 1).translate(0, 4.6, 0), flat(0x3f8f3a), 160),
    crown2: mkIM(new THREE.IcosahedronGeometry(1.4, 1).translate(0.6, 5.9, 0.3), flat(0x4fa84a), 160),
    band: mkIM(new THREE.TorusGeometry(0.4, 0.06, 5, 14).rotateX(Math.PI / 2).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: 0xffd21a, emissive: 0x8a6a00, emissiveIntensity: 0.4 }), 160),
    stump: mkIM(new THREE.CylinderGeometry(0.42, 0.48, 0.5, 8).translate(0, 0.25, 0), flat(0x9a6a3a), 160),
    rock: mkIM(new THREE.DodecahedronGeometry(1.1, 0).scale(1.2, 0.85, 1).translate(0, 0.7, 0), flat(0x8a8a90, 1), 160),
    ore: mkIM(new THREE.OctahedronGeometry(0.22, 0).translate(0.55, 1.15, 0.4), new THREE.MeshStandardMaterial({ color: 0xc8d8ff, emissive: 0x4a6aa8, emissiveIntensity: 0.5, flatShading: true }), 160),
    rubble: mkIM(new THREE.DodecahedronGeometry(0.45, 0).scale(1.3, 0.6, 1).translate(0, 0.2, 0), flat(0x9a9aa0, 1), 160),
  };
}
const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
let near = [], upd = 0;
function refresh(px, pz) {
  for (const m of Object.values(IM)) m.count = 0;
  if (!feat('gather')) { near = []; for (const m of Object.values(IM)) m.instanceMatrix.needsUpdate = true; return; }
  near = nodesNear(px, pz).filter(n => Math.hypot(n.x - px, n.z - pz) < 170);
  const put = (m, n, s) => { if (m.count >= m.instanceMatrix.count) return; mt.compose(ps.set(n.x, 0, n.z), q.setFromAxisAngle(up, (n.x * 7 + n.z) % 6.28), sc.set(s, s, s)); m.setMatrixAt(m.count++, mt); };
  for (const n of near) {
    const ready = readyIn(n) <= 0;
    if (n.kind === 'tree') { if (ready) { put(IM.trunk, n, n.s); put(IM.crown, n, n.s); put(IM.crown2, n, n.s); put(IM.band, n, n.s); } else put(IM.stump, n, n.s); }
    else { if (ready) { put(IM.rock, n, n.s); put(IM.ore, n, n.s); } else put(IM.rubble, n, n.s); }
  }
  for (const m of Object.values(IM)) m.instanceMatrix.needsUpdate = true;
}
export function update(dt, px, pz) {
  if (!IM) return; upd -= dt; if (upd > 0) return; upd = 0.6; refresh(px, pz);
}
export function nearestNode(x, z, r = 2.8) { let best = null, bd = r; for (const n of near) { const d = Math.hypot(n.x - x, n.z - z) - (n.kind === 'rock' ? 1.1 * n.s : 0.4); if (d < bd) { bd = d; best = n; } } return best; }
export function harvest(n) {
  const left = readyIn(n); if (left > 0) return { wait: Math.ceil(left) };
  const k = n.kind === 'tree' ? 'lumber' : 'stoneblk', got = 1 + (Math.random() < 0.5 ? 1 : 0);
  GM.give(k, got);
  let bonus = null;
  if (n.kind === 'rock' && Math.random() < 0.08) { GM.give('crystal', 1); bonus = '光る石'; }
  if (n.kind === 'tree' && Math.random() < 0.12) { GM.give('apple', 1); bonus = 'りんご'; }
  cd()[n.key] = S().min + COOLDOWN;
  // 古いクールダウンはそうじ
  const c = cd(); if (Object.keys(c).length > 300) for (const kk in c) if (c[kk] < S().min) delete c[kk];
  GM.emit('gather', { kind: k, n: got }); upd = 0;
  return { item: k, n: got, bonus };
}
export function walkPrompt(x, z, doIt) {
  if (!feat('gather')) return null;
  const n = nearestNode(x, z); if (!n) return null;
  const left = readyIn(n);
  if (left > 0) return [n.kind === 'tree' ? `切りかぶ（あと${Math.ceil(left)}分でまた切れる）` : `くだけた石（あと${Math.ceil(left)}分でまたほれる）`, () => notify(`まだです。ゲームの中であと${Math.ceil(left)}分まってね`, '', 'clock')];
  return [n.kind === 'tree' ? '木を切る' : '石をほる', () => doIt(n)];
}

// =====================================================================
// まちづくり（市役所で建てる）
// =====================================================================
export const BUILDINGS = [
  { id: 'fountain', n: 'ふんすい広場', wood: 10, stone: 20, money: 20000, ic: 'drop', perk: '気分がへりにくくなる（へり方が7割に）' },
  { id: 'library', n: '図書館', wood: 30, stone: 15, money: 30000, ic: 'book', perk: 'もらえる経験値が1.25倍' },
  { id: 'solar', n: 'ソーラー発電所', wood: 10, stone: 25, money: 40000, ic: 'sun', perk: '毎月の電気・ガス・水道代が半分' },
  { id: 'market', n: '道の駅', wood: 25, stone: 15, money: 35000, ic: 'store', perk: 'お店で売るときの値段が1.1倍' },
  { id: 'terminal', n: 'バスターミナル', wood: 15, stone: 30, money: 25000, ic: 'car', perk: 'ワープがいつでも無料' },
];
export function built() { return S().built ||= {}; }
export function has(id) { return !!built()[id]; }
export function canBuild(b) { const s = S(); return (s.inv.lumber || 0) >= b.wood && (s.inv.stoneblk || 0) >= b.stone && s.money >= b.money; }
export function build(id) {
  const b = BUILDINGS.find(x => x.id === id); if (!b || has(id) || !canBuild(b)) return false;
  GM.take('lumber', b.wood); GM.take('stoneblk', b.stone); GM.addMoney(-b.money, `${b.n}を建てた`);
  built()[id] = GM.dateOf().day; refreshSites(); GM.emit('build', { id }); GM.achieve('build_' + id, `${b.n}を建てた`);
  if (BUILDINGS.every(x => has(x.id))) GM.achieve('build_all', 'まちづくり ぜんぶ完成');
  sfx('fanfare'); return true;
}
// 建てる場所：市役所の近くの公園
export const SITES = [];
let siteGroups = {};
function sign(g, text, col, y = 3) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = col; x.fillRect(0, 0, 512, 128); x.fillStyle = '#fff'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); m.position.set(0, y, 0); g.add(m); return m;
}
const MS = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.7, metalness: o.m ?? 0, flatShading: !!o.f, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.op, opacity: o.op ?? 1 });
function box(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function cyl(g, a, b, h, mat, x, y, z, n = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function buildModel(id) {
  const g = new THREE.Group();
  if (id === 'fountain') {
    cyl(g, 6, 6.3, 0.8, MS(0xc8c0b0), 0, 0.4, 0, 28); cyl(g, 5.4, 5.4, 0.2, MS(0x4ab0e8, { m: 0.2, r: 0.15, op: 0.85 }), 0, 0.8, 0, 28);
    cyl(g, 0.6, 0.9, 2.6, MS(0xc8c0b0), 0, 1.6, 0); cyl(g, 2, 1.6, 0.4, MS(0xc8c0b0), 0, 3, 0, 20); cyl(g, 1.7, 1.7, 0.1, MS(0x6ad0ff, { op: 0.8 }), 0, 3.2, 0, 20);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, s = cyl(g, 0.08, 0.15, 2.4, MS(0xbfefff, { e: 0x6ad0ff, ei: 0.4, op: 0.6 }), Math.cos(a) * 1.4, 4.2, Math.sin(a) * 1.4, 6); s.rotation.z = Math.cos(a) * 0.5; s.rotation.x = -Math.sin(a) * 0.5; }
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; box(g, 2.6, 0.45, 0.6, MS(0x8a5a3a), Math.cos(a) * 8.5, 0.5, Math.sin(a) * 8.5).rotation.y = -a + Math.PI / 2; }
    extraCols.push({ x0: -6, x1: 6, z0: -6, z1: 6, h: 1, rel: true });
  } else if (id === 'library') {
    box(g, 16, 7, 10, MS(0xe8dcc8), 0, 3.5, 0); box(g, 17, 0.6, 11, MS(0x7a5a4a), 0, 7.3, 0);
    for (let k = 0; k < 6; k++) cyl(g, 0.4, 0.45, 6, MS(0xf6f2e8), -6.5 + k * 2.6, 3, 5.4, 10);
    box(g, 15, 0.5, 1.6, MS(0xd8d0c0), 0, 0.25, 6); box(g, 2.4, 3.4, 0.1, MS(0x4a3a2a), 0, 1.7, 5.05);
    for (const x of [-5, 5]) box(g, 2.6, 2.4, 0.1, MS(0x8ac0e8, { m: 0.4, r: 0.2 }), x, 4.2, 5.05);
    sign(g, '図書館', '#7a5a4a', 6.2).position.z = 5.6;
    extraCols.push({ x0: -8, x1: 8, z0: -5, z1: 5, h: 7, rel: true });
  } else if (id === 'solar') {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const p = new THREE.Group(); p.position.set(-6 + c * 4, 0, -4 + r * 4); g.add(p); cyl(p, 0.08, 0.08, 1.2, MS(0x8a8a90), 0, 0.6, 0, 6); const pn = box(p, 3.4, 0.08, 2, MS(0x1a3a7a, { m: 0.5, r: 0.2 }), 0, 1.3, 0); pn.rotation.x = -0.45; }
    box(g, 3, 2.6, 2.2, MS(0xd8dce2), 8, 1.3, 0); sign(g, 'ソーラー発電所', '#1a5a9a', 3.4).position.set(8, 3.4, 1.2);
    extraCols.push({ x0: -8, x1: 9.5, z0: -5.5, z1: 5.5, h: 2, rel: true });
  } else if (id === 'market') {
    box(g, 14, 4.4, 8, MS(0xc89a6a, { f: true }), 0, 2.2, 0); const rf = box(g, 15, 0.4, 9.4, MS(0x5a3a2a), 0, 4.8, 0); rf.rotation.x = 0.06;
    for (let k = 0; k < 5; k++) { box(g, 2, 0.9, 1.2, MS(0x8a5a3a), -5 + k * 2.5, 0.45, 5); for (let j = 0; j < 3; j++) box(g, 0.4, 0.3, 0.4, MS([0xe84a3a, 0xf2a020, 0x6ac040, 0xd8c040][(k + j) % 4]), -5.6 + k * 2.5 + j * 0.55, 1.05, 5); }
    box(g, 3, 3, 0.1, MS(0x3a2a1a), 0, 1.5, 4.05); sign(g, '道の駅', '#3a8a4a', 5.6).position.z = 4.3;
    extraCols.push({ x0: -7, x1: 7, z0: -4, z1: 4, h: 5, rel: true });
  } else if (id === 'terminal') {
    box(g, 14, 0.3, 8, MS(0xb8b8b0), 0, 0.15, 0);
    for (const x of [-6, 0, 6]) cyl(g, 0.2, 0.2, 3.4, MS(0x6a6a70), x, 1.8, -2.5, 8);
    const rf = box(g, 15, 0.25, 4, MS(0x2a8a5a), 0, 3.6, -1.5); rf.rotation.x = 0.08;
    box(g, 13, 0.5, 0.6, MS(0x8a5a3a), 0, 0.6, -3.2);
    const bus = new THREE.Group(); bus.position.set(0, 0, 2.2); g.add(bus); box(bus, 10, 2.8, 2.5, MS(0xf6f2e8), 0, 1.8, 0); box(bus, 10.02, 0.7, 2.52, MS(0x2a8a5a), 0, 0.9, 0); box(bus, 9, 0.9, 2.56, MS(0x2a3a4a, { m: 0.5, r: 0.2 }), 0, 2.3, 0);
    for (const x of [-3.4, 3.2]) for (const z of [-1.2, 1.2]) { const w = cyl(bus, 0.5, 0.5, 0.35, MS(0x1a1a1a), x, 0.5, z, 12); w.rotation.x = Math.PI / 2; }
    sign(g, 'バスターミナル', '#2a8a5a', 4.4).position.z = -1;
    extraCols.push({ x0: -7, x1: 7, z0: -3.5, z1: -2.8, h: 1, rel: true }, { x0: -5, x1: 5, z0: 1, z1: 3.4, h: 3, rel: true });
  }
  return g;
}
function siteModel(b) {
  const g = new THREE.Group();
  for (const [x, z] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) cyl(g, 0.08, 0.08, 1, MS(0xf2a020), x, 0.5, z, 6);
  const tape = MS(0xf2c21d); box(g, 8, 0.08, 0.04, tape, 0, 0.9, -3); box(g, 8, 0.08, 0.04, tape, 0, 0.9, 3); box(g, 0.04, 0.08, 6, tape, -4, 0.9, 0); box(g, 0.04, 0.08, 6, tape, 4, 0.9, 0);
  for (const x of [-1.5, 1.5]) cyl(g, 0.07, 0.07, 2.4, MS(0x6a6a70), x, 1.2, 3.2, 6);
  const s = sign(g, `建設予定地：${b.n}`, '#6a6a70', 2.4); s.position.z = 3.25;
  return g;
}
function refreshSites() {
  for (const s of SITES) {
    const old = siteGroups[s.id]; if (old) scene.remove(old);
    // 前の当たり判定をはずす
    for (let i = extraCols.length - 1; i >= 0; i--) if (extraCols[i].site === s.id) extraCols.splice(i, 1);
    const b = BUILDINGS.find(x => x.id === s.id), done = has(s.id);
    const n0 = extraCols.length, g = done ? buildModel(s.id) : siteModel(b);
    g.position.set(s.x, 0, s.z); g.rotation.y = s.ry; scene.add(g); siteGroups[s.id] = g;
    for (let i = n0; i < extraCols.length; i++) { const c = extraCols[i]; if (!c.rel) continue; const cs = Math.cos(s.ry), sn = Math.sin(s.ry); const pts = [[c.x0, c.z0], [c.x1, c.z0], [c.x0, c.z1], [c.x1, c.z1]].map(([x, z]) => [s.x + x * cs + z * sn, s.z - x * sn + z * cs]); c.x0 = Math.min(...pts.map(p => p[0])); c.x1 = Math.max(...pts.map(p => p[0])); c.z0 = Math.min(...pts.map(p => p[1])); c.z1 = Math.max(...pts.map(p => p[1])); c.rel = false; c.site = s.id; }
  }
}
export const CITYHALL = { x: 0, z: 0 };
export function initGather(sc, opts) {
  scene = sc; notify = opts.notify || notify; sfx = opts.sfx || sfx;
  initMeshes();
  const ch = G.nearestFacilities(0, -750, f => f.kind === 'cityhall', 1, 30)[0];
  if (ch) { CITYHALL.x = ch.doorX; CITYHALL.z = ch.doorZ; CITYHALL.f = ch; }
  // 市役所のいちばん近くの公園ブロックに5つの建設地
  const bi0 = G.blockOf(CITYHALL.x), bj0 = G.blockOf(CITYHALL.z), cand = [];
  for (let r = 0; r < 12 && cand.length < 3; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const zn = G.zoneAt(bi0 + di, bj0 + dj);
    if ((zn === G.Z.PARK || zn === G.Z.SUBURB) && !G.HOUSE_BLOCKS.has((bi0 + di) + ',' + (bj0 + dj)) && G.islandOf(G.L(bi0 + di) + 50, G.L(bj0 + dj) + 50) === G.MAIN_ISLAND) cand.push([bi0 + di, bj0 + dj, zn]);
  }
  const spots = [];
  for (const [bi, bj] of cand) { const lr = G.lotRect(bi, bj); spots.push([lr.x0 + 18, lr.z0 + 18], [lr.x1 - 18, lr.z0 + 18], [lr.x0 + 18, lr.z1 - 18], [lr.x1 - 18, lr.z1 - 18]); }
  BUILDINGS.forEach((b, k) => { const p = spots[k]; if (p) SITES.push({ id: b.id, x: p[0], z: p[1], ry: 0 }); });
  refreshSites();
}
export function reset() { refreshSites(); }
export function warpFee(base) { return has('terminal') ? 0 : base; }
