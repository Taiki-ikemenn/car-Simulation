// 走る楽しさ：車のカスタム・よごれ・タイムアタック・スタンプラリー・のりもの遊覧
import * as THREE from 'three';
import * as GM from './game.js';
import * as G from './worldgen.js';
import { extraCols } from './worldrender.js';
import { findRoute, routeLength } from './mapdraw.js';
import { feat } from './progress.js';

const S = () => GM.S;
let scene, notify = () => {}, sfx = () => {}, refreshCar = () => {};
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.75, metalness: o.m ?? 0, flatShading: !!o.flat, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.op, opacity: o.op ?? 1, side: o.ds ? THREE.DoubleSide : THREE.FrontSide });
function add(g, geo, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (r1, r2, h, n = 12) => new THREE.CylinderGeometry(r1, r2, h, n);
function textTex(lines, bg = '#1a6ad8', fg = '#fff', w = 512, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => { g.font = `bold ${i ? h * 0.18 : h * 0.3}px sans-serif`; g.fillText(t, w / 2, h * (lines.length === 1 ? 0.5 : 0.36 + i * 0.36)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function signBoard(g, lines, bg, x, y, z, ry, w = 2.4, h = 1.2) {
  const m = new THREE.MeshBasicMaterial({ map: textTex(lines, bg) });
  const p = add(g, new THREE.PlaneGeometry(w, h), m, x, y, z, ry);
  const back = add(g, B(w + 0.1, h + 0.1, 0.06), M(0x5a5a60), x - Math.sin(ry) * 0.04, y, z - Math.cos(ry) * 0.04, ry);
  return p;
}
function colBox(x, z, hw, hd, h = 6) { extraCols.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, h }); }

// =====================================================================
// 車のカスタム
// =====================================================================
export const PAINTS = [['レッド', 0xd22f2f], ['ホワイト', 0xf2f2f0], ['ブラック', 0x1a1a1e], ['シルバー', 0xb8bcc4], ['ブルー', 0x2a6ad8], ['スカイ', 0x6ac0f0], ['グリーン', 0x2f9a5a], ['ミント', 0x8ad8c0], ['イエロー', 0xf2c81d], ['オレンジ', 0xff8a2a], ['ピンク', 0xf28ab8], ['パープル', 0x7a4ad8], ['ブラウン', 0x7a4a2a], ['ネイビー', 0x1a2a5a], ['ワイン', 0x7a1a2a], ['ゴールド', 0xc8a040]];
export const RIMS = [['シルバー', null], ['ブラック', 0x202024], ['ゴールド', 0xd8b040], ['ホワイト', 0xf4f4f4], ['レッド', 0xd82a2a], ['ブルー', 0x2a7ad8], ['ピンク', 0xf28ab8], ['ガンメタ', 0x4a4e58]];
export const LIGHTS = [['ふつう', 0xfff4d8], ['青白', 0xcfe4ff], ['イエロー', 0xffd060], ['ピンク', 0xffb0d8], ['グリーン', 0xb0ffc8]];
export const STICKERS = [['なし', ''], ['星', 'star'], ['ハート', 'heart'], ['ほのお', 'flame'], ['ライン', 'stripe'], ['かみなり', 'bolt'], ['お花', 'flower'], ['ゼッケン', 'num']];
export const NEONS = [['なし', null], ['ブルー', 0x3a8aff], ['ピンク', 0xff4ab0], ['グリーン', 0x3aff8a], ['パープル', 0xa04aff], ['オレンジ', 0xff8a2a]];
export const CUSTOM_PRICE = { paint: 3000, rim: 2000, light: 1500, sticker: 1200, neon: 2500 };
function stickerTex(k, col = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 10;
  const star = (cx, cy, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.fill(); };
  if (k === 'star') { star(128, 64, 52); star(48, 76, 20); star(208, 50, 18); }
  else if (k === 'heart') { const h = (cx, cy, s) => { g.beginPath(); g.moveTo(cx, cy + s * 0.9); g.bezierCurveTo(cx - s * 1.6, cy - s * 0.2, cx - s * 0.6, cy - s * 1.3, cx, cy - s * 0.4); g.bezierCurveTo(cx + s * 0.6, cy - s * 1.3, cx + s * 1.6, cy - s * 0.2, cx, cy + s * 0.9); g.fill(); }; h(128, 70, 44); h(52, 76, 18); h(204, 60, 16); }
  else if (k === 'flame') { g.fillStyle = '#ff6a1a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(20, 40 + i * 12); g.quadraticCurveTo(120 + i * 20, 20 + i * 14, 236 - i * 18, 60 + (i - 2) * 10); g.quadraticCurveTo(120, 80 + i * 8, 20, 70 + i * 10); g.fill(); g.fillStyle = i % 2 ? '#ff6a1a' : '#ffd21a'; } }
  else if (k === 'stripe') { g.fillRect(0, 44, 256, 14); g.fillRect(0, 70, 256, 14); }
  else if (k === 'bolt') { g.beginPath(); [[40, 64], [120, 30], [112, 58], [220, 40], [130, 100], [140, 72], [40, 64]].forEach(([x, y]) => g.lineTo(x, y)); g.fillStyle = '#ffd21a'; g.fill(); }
  else if (k === 'flower') { const fl = (cx, cy, r, c2) => { g.fillStyle = c2; for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.75, 0, 7); g.fill(); } g.fillStyle = '#ffd21a'; g.beginPath(); g.arc(cx, cy, r * 0.6, 0, 7); g.fill(); }; fl(128, 64, 24, '#ff8ab8'); fl(50, 80, 13, '#ffffff'); fl(206, 50, 13, '#8ac8ff'); }
  else if (k === 'num') { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 64, 54, 0, 7); g.fill(); g.fillStyle = '#1a1a1e'; g.font = 'bold 76px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(((S().profileName || 'a').charCodeAt(0) % 89) + 10), 128, 68); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let neonTex = null;
function getNeonTex() {
  if (neonTex) return neonTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return neonTex = new THREE.CanvasTexture(c);
}
const DIRT = new THREE.Color(0x7a6a50), tmpC = new THREE.Color();
export function applyCustom(model, cd) {
  const u = model.userData; if (!u || !u.paint) return;
  const cu = cd.custom || {}, dirt = Math.min(100, cd.dirt || 0) / 100;
  u.paint.color.set(cd.color).lerp(DIRT, dirt * 0.5);
  u.paint.roughness = 0.32 + dirt * 0.55; if ('clearcoat' in u.paint) u.paint.clearcoat = 1 - dirt * 0.9;
  if (u.rimM) { const rc = cu.rim != null ? RIMS[cu.rim]?.[1] : null; u.rimM.color.set(rc ?? 0xd8dce2); }
  if (u.head) { const lc = LIGHTS[cu.light || 0][1]; u.head.color.set(lc); u.head.emissive.set(lc); }
  for (const m of u.extra || []) { model.remove(m); m.geometry.dispose(); m.material.map?.dispose?.(); m.material.dispose(); }
  u.extra = [];
  const d = u.dims; if (!d) return;
  const st = STICKERS[cu.sticker || 0][1];
  if (st) {
    const tex = stickerTex(st), mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.6, d.L * 0.38), Math.min(0.8, d.L * 0.19)), mat); p.position.set(s * (d.W / 2 + 0.03), (d.gc || 0.3) + 0.42, -d.L * 0.05); p.rotation.y = s * Math.PI / 2; model.add(p); u.extra.push(p); }
  }
  const nc = cu.neon != null ? NEONS[cu.neon]?.[1] : null;
  if (nc) { const p = new THREE.Mesh(new THREE.PlaneGeometry(d.W + 1.4, d.L + 1.2), new THREE.MeshBasicMaterial({ color: nc, map: getNeonTex(), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.position.y = 0.07; model.add(p); u.extra.push(p); }
}
export function buyCustom(cd, slot, idx) {
  const price = CUSTOM_PRICE[slot];
  if (S().money < price) return false;
  GM.addMoney(-price, '車のカスタム');
  if (slot === 'paint') cd.color = PAINTS[idx][1];
  else (cd.custom ||= {})[slot] = idx;
  refreshCar(cd.uid); GM.emit('custom'); return true;
}
// よごれ
export function washCar(cd) { cd.dirt = 0; refreshCar(cd.uid); GM.emit('wash'); }
GM.onEvent((ev, d) => {
  if (ev !== 'move' || d.mode !== 'drive' || !feat('dirt')) return;
  const cd = GM.curCarObj(); if (!cd) return;
  const def = GM.carDef(cd); if (!def || def.type === 'bicycle') return;
  const w = GM.weatherOf(), before = cd.dirt || 0;
  cd.dirt = Math.min(100, before + d.d / 2200 * (w === 'rain' || w === 'snow' ? 3 : 1));
  if (Math.floor(cd.dirt / 4) !== Math.floor(before / 4)) refreshCar(cd.uid);
  if (before < 60 && cd.dirt >= 60) notify('車がよごれてきた。ガソリンスタンドで洗車しよう', '', 'drop');
});

// =====================================================================
// 場所えらび（地形から決める）
// =====================================================================
function pickBlock(x, z, zones, isl) {
  const bi0 = G.blockOf(x), bj0 = G.blockOf(z);
  for (const zs of zones) for (let r = 0; r < 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const bi = bi0 + di, bj = bj0 + dj;
    if (G.zoneAt(bi, bj) !== zs || G.HOUSE_BLOCKS.has(bi + ',' + bj)) continue;
    const lr = G.lotRect(bi, bj), cx = (lr.x0 + lr.x1) / 2, cz = (lr.z0 + lr.z1) / 2;
    if (isl && G.islandOf(cx, cz) !== isl) continue;
    return { bi, bj, cx, cz, lr };
  }
  return null;
}

// =====================================================================
// スタンプラリー（7つの島の名所）
// =====================================================================
export const STAMPS = [
  { id: 'clock', isl: '本島', n: '時計台広場', ic: 'clock', col: '#c84a3a' },
  { id: 'cedar', isl: 'みどり島', n: '大きな一本杉', ic: 'leaf', col: '#2f8a4a' },
  { id: 'mill', isl: 'はたけ島', n: '風車の丘', ic: 'wind', col: '#e8a020' },
  { id: 'gate', isl: 'こもれび島', n: '古い山門', ic: 'house', col: '#8a4a2a' },
  { id: 'light', isl: 'サンゴ島', n: '白い灯台', ic: 'sun', col: '#2a9ad8' },
  { id: 'dome', isl: 'ほしぞら島', n: '星見の天文台', ic: 'moon', col: '#5a4ad8' },
  { id: 'brick', isl: 'みなと島', n: '赤レンガ倉庫', ic: 'box', col: '#b0482a' },
];
const spin = [];
function buildLandmark(id) {
  const g = new THREE.Group();
  if (id === 'clock') {
    add(g, B(5, 1, 5), M(0xb8b0a0), 0, 0.5, 0); add(g, B(4, 12, 4), M(0xa8503a), 0, 7, 0);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, f = new THREE.Group(); f.position.set(0, 11, 0); f.rotation.y = a; g.add(f); add(f, Cy(1.3, 1.3, 0.1, 24).rotateX(Math.PI / 2), M(0xf6f2e8), 0, 0, 2.04); add(f, B(0.12, 1.0, 0.05), M(0x222222), 0, 0.4, 2.12); const mh = add(f, B(0.1, 0.8, 0.05), M(0x222222), 0.25, -0.1, 2.12); mh.rotation.z = -1.2; }
    add(g, new THREE.ConeGeometry(3.3, 4, 4).rotateY(Math.PI / 4), M(0x3a5a6a), 0, 15, 0); colBox(0, 0, 2.6, 2.6, 15);
  } else if (id === 'cedar') {
    add(g, Cy(1.1, 1.5, 12, 10), M(0x6a4a30), 0, 6, 0);
    for (let k = 0; k < 5; k++) add(g, new THREE.ConeGeometry(6.5 - k * 1.1, 6, 9), M(0x1f5a32, { flat: true }), 0, 9 + k * 3.6, 0);
    add(g, new THREE.TorusGeometry(1.45, 0.16, 6, 18).rotateX(Math.PI / 2), M(0xe8dcb0), 0, 3, 0);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; add(g, B(0.25, 0.5, 0.05), M(0xffffff), Math.cos(a) * 1.5, 2.55, Math.sin(a) * 1.5, -a); }
    colBox(0, 0, 1.4, 1.4, 20);
  } else if (id === 'mill') {
    add(g, Cy(1.6, 2.8, 12, 10), M(0xf2ece0), 0, 6, 0); add(g, new THREE.ConeGeometry(2.1, 2.6, 10), M(0xb0482a), 0, 13.3, 0);
    add(g, B(1, 2, 0.1), M(0x6a4a30), 0, 1, 2.72);
    const hub = new THREE.Group(); hub.position.set(0, 11.5, 2.2); g.add(hub);
    for (let k = 0; k < 4; k++) { const bl = new THREE.Group(); bl.rotation.z = k * Math.PI / 2; hub.add(bl); add(bl, B(1.5, 7, 0.08), M(0xf6f2e8), 0.5, 3.7, 0); add(bl, B(0.18, 7.4, 0.2), M(0x6a4a30), 0, 3.7, 0); }
    add(hub, Cy(0.4, 0.4, 0.6, 10).rotateX(Math.PI / 2), M(0x6a4a30), 0, 0, 0); spin.push([hub, 'z', 0.6]); colBox(0, 0, 2.6, 2.6, 13);
  } else if (id === 'gate') {
    add(g, B(9, 0.5, 5), M(0xb8b0a0), 0, 0.25, 0);
    for (const x of [-3, 3]) for (const z of [-1.4, 1.4]) add(g, Cy(0.35, 0.35, 6, 10), M(0xa8382a), x, 3.5, z);
    add(g, B(7.2, 0.6, 3.6), M(0xa8382a), 0, 6.3, 0); add(g, B(10, 0.5, 5.6), M(0x3a3a3e), 0, 6.9, 0); add(g, B(8.6, 0.8, 4.4), M(0x3a3a3e), 0, 7.5, 0); add(g, B(6, 0.6, 2.8), M(0x4a4a4e), 0, 8.2, 0);
    signBoard(g, ['山門'], '#2a2a2a', 0, 5.4, 1.85, 0, 1.6, 0.8);
    for (const x of [-3, 3]) for (const z of [-1.4, 1.4]) colBox(x, z, 0.4, 0.4, 7);
  } else if (id === 'light') {
    add(g, Cy(3.2, 3.6, 1, 16), M(0xc8c0b0), 0, 0.5, 0);
    for (let k = 0; k < 6; k++) add(g, Cy(1.9 - k * 0.15, 2.05 - k * 0.15, 2.6, 16), M(k % 2 ? 0xd83a2a : 0xf6f6f2), 0, 1 + 1.3 + k * 2.6, 0);
    add(g, Cy(1.3, 1.3, 0.3, 16), M(0x2a2a2e), 0, 17.2, 0);
    const lamp = add(g, Cy(0.9, 0.9, 1.6, 12), M(0xffe8a0, { e: 0xffd060, ei: 1.2, op: 0.9 }), 0, 18.2, 0); lamp.castShadow = false;
    add(g, new THREE.ConeGeometry(1.3, 1.2, 12), M(0xd83a2a), 0, 19.6, 0); colBox(0, 0, 2.2, 2.2, 20);
  } else if (id === 'dome') {
    add(g, Cy(4, 4, 5, 20), M(0xe8e4dc), 0, 2.5, 0); add(g, new THREE.SphereGeometry(4.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf6f6f8, { m: 0.4, r: 0.3 }), 0, 5, 0);
    add(g, B(1.2, 4.5, 8.6), M(0x2a2a3e), 0, 7, 0).rotation.z = 0.0;
    add(g, B(1.6, 2.4, 0.1), M(0x5a4a3a), 0, 1.2, 4.02); colBox(0, 0, 4, 4, 9);
  } else if (id === 'brick') {
    add(g, B(16, 7, 8), M(0xa84a30, { flat: true }), 0, 3.5, 0); add(g, B(16.4, 0.5, 8.4), M(0x5a5a5e), 0, 7.2, 0);
    for (let k = 0; k < 4; k++) { add(g, B(2, 3.4, 0.1), M(0x2a3a2a), -6 + k * 4, 1.7, 4.02); add(g, Cy(1, 1, 0.1, 12, 1).rotateX(Math.PI / 2), M(0x2a3a2a), -6 + k * 4, 3.4, 4.02); }
    for (let k = 0; k < 7; k++) add(g, B(1, 1.3, 0.1), M(0xf2ead8), -7 + k * 2.3, 5.4, 4.02);
    signBoard(g, ['赤レンガ倉庫'], '#5a2a1a', 0, 6.4, 4.1, 0, 3.6, 0.6); colBox(0, 0, 8, 4, 8);
  }
  return g;
}
function buildStampStand(col) {
  const g = new THREE.Group();
  add(g, B(0.8, 1.1, 0.6), M(new THREE.Color(col).getHex()), 0, 0.55, 0); add(g, B(1.1, 0.1, 0.9), M(0x5a4a3a), 0, 1.15, 0);
  add(g, Cy(0.18, 0.18, 0.12, 12), M(0x222222), 0.15, 1.26, 0); add(g, B(0.3, 0.04, 0.2), M(0xf6f2e8), -0.2, 1.22, 0);
  add(g, Cy(0.05, 0.05, 2.4, 6), M(0x6a6a70), -0.5, 1.2, 0);
  signBoard(g, ['スタンプ'], col, -0.5, 2.6, 0.03, 0, 1.2, 0.5);
  return g;
}
export const stampSpots = [];

// =====================================================================
// のりもの遊覧（船・ヘリ・観光バス・モノレール）
// =====================================================================
export const RIDES = [
  { id: 'bus', n: '観光バス', price: 300, ic: 'car', col: '#2a9a5a', desc: 'まちなかをぐるっと一周' },
  { id: 'mono', n: 'モノレール', price: 400, ic: 'route', col: '#2a6ad8', desc: '高速道路の上を走る空中の電車' },
  { id: 'heli', n: 'ヘリコプター遊覧', price: 3000, ic: 'wind', col: '#d8402a', desc: '空から本島をながめる' },
  { id: 'boat', n: '遊覧船', price: 800, ic: 'fish', col: '#1a8ad8', desc: '本島の海岸ぞいをクルーズ' },
];
export const rideSpots = {};
const MONO = { x0: 0, x1: 3000, z0: 4000, z1: 6000, y: 25 };
function buildMonorail() {
  const g = new THREE.Group(), bm = M(0xd8dce2, { r: 0.5 }), y = MONO.y;
  const seg = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), m = add(g, B(1.0, 1.5, L + 1), bm, (ax + bx) / 2, y, (az + bz) / 2, Math.atan2(bx - ax, bz - az)); m.castShadow = false; };
  const C = [[MONO.x1, MONO.z1], [MONO.x0, MONO.z1], [MONO.x0, MONO.z0], [MONO.x1, MONO.z0], [MONO.x1, MONO.z1]];
  for (let k = 0; k < 4; k++) seg(C[k][0], C[k][1], C[k + 1][0], C[k + 1][1]);
  // 門型の柱（高速道路の上に立つ）
  const legs = new THREE.InstancedMesh(B(0.6, 1, 0.6), M(0xb8bcc4), 900), beams = new THREE.InstancedMesh(B(15.2, 0.7, 0.8), M(0xb8bcc4), 450);
  let nl = 0, nb = 0; const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 4; k++) {
    const [ax, az] = C[k], [bx, bz] = C[k + 1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx;
    for (let s = 45; s < L - 40; s += 60) {
      const x = ax + dx * s, z = az + dz * s;
      if (G.rampAt && (G.rampAt(x + nx * 9, z + nz * 9) || G.rampAt(x - nx * 9, z - nz * 9) || G.rampAt(x + dx * 30, z + dz * 30) || G.rampAt(x - dx * 30, z - dz * 30))) continue;
      if (G.HW_JCTS.some(j => Math.hypot(j.x - x, j.z - z) < 90)) continue;
      const base = G.deckYAt(x, z), hgt = y - 0.8 - base;
      for (const sd of [-1, 1]) { mt.compose(ps.set(x + nx * 7.1 * sd, base + hgt / 2 + 0.6, z + nz * 7.1 * sd), q.identity(), sc.set(1, hgt, 1)); legs.setMatrixAt(nl++, mt); }
      mt.compose(ps.set(x, y - 1.05, z), q.setFromAxisAngle(up, Math.atan2(nx, nz) + Math.PI / 2), sc.set(1, 1, 1)); beams.setMatrixAt(nb++, mt);
    }
  }
  legs.count = nl; beams.count = nb; legs.computeBoundingSphere(); beams.computeBoundingSphere(); g.add(legs, beams);
  scene.add(g);
}
function buildKiosk(r, ry) {
  const g = new THREE.Group(), col = new THREE.Color(r.col).getHex();
  add(g, B(3.4, 0.15, 2.2), M(0xb8b0a0), 0, 0.075, 0);
  for (const x of [-1.5, 1.5]) add(g, Cy(0.07, 0.07, 2.6, 6), M(0x6a6a70), x, 1.3, -0.9);
  add(g, B(3.6, 0.12, 2.4), M(col), 0, 2.65, -0.2); add(g, B(3.2, 0.08, 0.5), M(0x6a4a30), 0, 0.5, -0.8); add(g, B(3.2, 0.5, 0.08), M(0x6a4a30), 0, 0.85, -1.0);
  signBoard(g, [r.n + 'のりば', `${r.price}円`], r.col, 0, 3.4, 0.05, 0, 2.8, 1.2);
  if (r.id === 'heli') { const pad = add(g, Cy(7, 7, 0.08, 32), M(0x4a4a50), 0, 0.04, 9); pad.castShadow = false; const h = add(g, new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: textTex(['H'], '#4a4a50', '#ffffff', 256, 256), transparent: false }), 0, 0.1, 9); h.rotation.x = -Math.PI / 2; add(g, new THREE.TorusGeometry(6.5, 0.15, 4, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd21a }), 0, 0.1, 9); }
  if (r.id === 'boat') { for (let k = 0; k < 8; k++) add(g, B(3, 0.2, 1.4), M(0x8a6a4a), 0, 0.3, 2 + k * 1.5); }
  if (r.id === 'mono') { add(g, B(3.2, 2.4, 2.0), M(0xe8ecf0), 0, 1.2, -1.6); }
  g.rotation.y = ry; return g;
}
let rideVeh = {};
function buildRideVeh(id) {
  const g = new THREE.Group();
  if (id === 'boat') {
    add(g, B(4, 1.4, 11), M(0xf6f6f2), 0, 0.3, 0); add(g, new THREE.ConeGeometry(2.83, 4, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1, 0.5, 1), M(0xf6f6f2), 0, 0.3, 7.4);
    add(g, B(4.05, 0.3, 11.05), M(0x2a6ad8), 0, -0.1, 0); add(g, B(3.2, 2, 5), M(0xe8ecf0), 0, 2, -1); add(g, B(3.3, 0.8, 5.1), M(0x2a3a4a, { m: 0.6, r: 0.2 }), 0, 2.3, -1); add(g, B(3.4, 0.2, 5.4), M(0x2a6ad8), 0, 3.05, -1);
  } else if (id === 'heli') {
    add(g, new THREE.SphereGeometry(1.6, 16, 10).scale(1, 0.9, 1.5), M(0xd8402a, { m: 0.3, r: 0.35 }), 0, 1.6, 0);
    add(g, new THREE.SphereGeometry(1.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 0.8, 1), M(0x2a3a4a, { m: 0.6, r: 0.15 }), 0, 1.8, 1.5);
    add(g, B(0.4, 0.4, 5), M(0xd8402a), 0, 1.9, -3.8); add(g, B(0.1, 1.2, 0.7), M(0xd8402a), 0, 2.4, -6.1);
    for (const x of [-1.1, 1.1]) add(g, B(0.12, 0.12, 3.6), M(0x3a3a3e), x, 0.1, 0);
    add(g, Cy(0.12, 0.12, 0.6, 6), M(0x3a3a3e), 0, 3.3, 0);
    const rot = new THREE.Group(); rot.position.set(0, 3.6, 0); g.add(rot); add(rot, B(9, 0.06, 0.35), M(0x2a2a2e), 0, 0, 0); add(rot, B(0.35, 0.06, 9), M(0x2a2a2e), 0, 0, 0); g.userData.rot = rot;
  } else if (id === 'bus') {
    add(g, B(2.5, 2.8, 10), M(0xf6f2e8), 0, 1.8, 0); add(g, B(2.52, 0.7, 10.02), M(0x2a9a5a), 0, 0.9, 0);
    add(g, B(2.55, 0.9, 9.2), M(0x2a3a4a, { m: 0.6, r: 0.15 }), 0, 2.3, 0.2); add(g, B(2.3, 1.2, 0.05), M(0x2a3a4a, { m: 0.6, r: 0.15 }), 0, 2.1, 5.01);
    for (const z of [-3.4, 3.2]) for (const x of [-1.2, 1.2]) add(g, Cy(0.5, 0.5, 0.35, 12).rotateZ(Math.PI / 2), M(0x1a1a1a), x, 0.5, z);
    signBoard(g, ['観光'], '#2a9a5a', 0, 2.95, 5.05, 0, 1.4, 0.4);
  } else if (id === 'mono') {
    for (const z of [-7.4, 7.4]) { add(g, B(2.8, 3, 14.4), M(0xf2f4f6, { r: 0.4 }), 0, 1.5, z); add(g, B(2.82, 0.5, 14.42), M(0x2a6ad8), 0, 0.8, z); add(g, B(2.84, 1, 12.6), M(0x2a3a4a, { m: 0.6, r: 0.15 }), 0, 2.1, z); }
    add(g, B(1.6, 1.0, 29), M(0x6a6a70), 0, -0.4, 0);
  }
  if (id === 'heli') g.scale.setScalar(1.6);
  scene.add(g); g.visible = false; return g;
}
// 道すじ（折れ線）
function mkPath(pts, loop) {
  if (loop) pts = [...pts, pts[0]];
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
  return { pts, cum, len: cum[cum.length - 1] };
}
function pathAt(p, s) {
  s = Math.max(0, Math.min(p.len - 0.01, s));
  let i = 1; while (i < p.cum.length - 1 && p.cum[i] < s) i++;
  const a = p.pts[i - 1], b = p.pts[i], t = (s - p.cum[i - 1]) / Math.max(0.001, p.cum[i] - p.cum[i - 1]);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, h: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}
function ridePath(id) {
  const sp = rideSpots[id];
  if (id === 'mono') { const y = MONO.y + 0.5; return mkPath([[2500, y, MONO.z1], [MONO.x0, y, MONO.z1], [MONO.x0, y, MONO.z0], [MONO.x1, y, MONO.z0], [MONO.x1, y, MONO.z1], [2500, y, MONO.z1]]); }
  if (id === 'bus') { const a = [sp.x, sp.z], r1 = findRoute(a[0], a[1], 1800, 4800) || [], r2 = findRoute(1800, 4800, 1500, 5500) || [], r3 = findRoute(1500, 5500, a[0], a[1]) || []; const pts = [...r1, ...r2, ...r3].map(q => [q[0], 0, q[1]]); return pts.length > 3 ? mkPath(pts) : null; }
  if (id === 'heli') {
    const pts = [[sp.hx, 0.5, sp.hz], [sp.hx, 60, sp.hz]], c = [0, -300];
    pts.push([(sp.hx + c[0]) / 2, 220, (sp.hz + c[1]) / 2]);
    for (let k = 0; k <= 16; k++) { const a = Math.PI / 2 + k / 16 * Math.PI * 2; pts.push([c[0] + Math.cos(a) * 1600, 240, c[1] + Math.sin(a) * 1600]); }
    pts.push([(sp.hx + c[0]) / 2, 200, (sp.hz + c[1]) / 2], [sp.hx, 60, sp.hz], [sp.hx, 0.5, sp.hz]);
    return mkPath(pts);
  }
  if (id === 'boat') {
    const a0 = Math.atan2(sp.sz - G.MAIN_ISLAND.z, sp.sx - G.MAIN_ISLAND.x), pts = [[sp.sx, 0, sp.sz]];
    const ring = (off) => { const out = []; for (let k = 0; k <= 14; k++) { const a = a0 + k / 14 * 0.75; let r = 2000; while (r < 12000 && G.islandOf(G.MAIN_ISLAND.x + Math.cos(a) * r, G.MAIN_ISLAND.z + Math.sin(a) * r)) r += 60; r += off; out.push([G.MAIN_ISLAND.x + Math.cos(a) * r, 0, G.MAIN_ISLAND.z + Math.sin(a) * r]); } return out; };
    const out = ring(260), back = ring(520).reverse();
    return mkPath([...pts, ...out, ...back, [sp.sx, 0, sp.sz]]);
  }
}
export const ride = { on: null };
export function startRide(id) {
  const r = RIDES.find(x => x.id === id); if (!r) return false;
  const path = ridePath(id); if (!path) return false;
  if (S().money < r.price) return 'money';
  GM.addMoney(-r.price, r.n);
  const m = rideVeh[id] ||= buildRideVeh(id); m.visible = true;
  ride.on = { id, r, path, s: 0, speed: { bus: 15, mono: 30, heli: 75, boat: 24 }[id], m, yaw: 0, t: 0 };
  GM.emit('ride', { id }); S().stats.mood = Math.min(100, S().stats.mood + 10);
  return true;
}
// 好きな道すじで乗るのりもの（観覧車・ジェットコースター・飛行機・フェリーなど）
export function startCustom(o) {
  const path = mkPath(o.pts, o.loop); o.model.visible = true; if (!o.model.parent) scene.add(o.model);
  ride.on = { id: o.id, r: { n: o.n }, path, s: 0, speed: o.speed, m: o.model, yaw: 0, t: 0, custom: o };
  GM.emit('ride', { id: o.id }); return true;
}
export function stopRide() {
  if (!ride.on) return;
  const R = ride.on; ride.on = null;
  if (R.custom) { if (R.custom.keep) R.m.visible = true; else { R.m.visible = false; if (R.custom.dispose) scene.remove(R.m); } if (R.custom.onEnd) R.custom.onEnd(); return R.custom.back; }
  R.m.visible = false; return rideSpots[R.id];
}
export function updateRide(dt) {
  const R = ride.on; if (!R) return null;
  R.t += dt; let sp = R.speed;
  if (R.custom && R.custom.speedAt) sp = R.custom.speedAt(R);
  if (R.id === 'heli') { const p = pathAt(R.path, R.s); sp = p.y < 55 ? 8 : R.speed; if (R.path.len - R.s < 300) sp = Math.max(8, (R.path.len - R.s) / 4); }
  if (R.id === 'mono' && R.path.len - R.s < 120) sp = Math.max(4, (R.path.len - R.s) / 4);
  R.s += sp * dt;
  const p = pathAt(R.path, R.s), m = R.m;
  m.position.set(p.x, p.y + (R.id === 'boat' ? Math.sin(R.t * 1.3) * 0.15 : 0), p.z);
  let dh = p.h - m.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); m.rotation.y += dh * Math.min(1, dt * (R.id === 'heli' ? 1.5 : 4));
  if (R.id === 'boat') m.rotation.z = Math.sin(R.t * 0.9) * 0.04;
  if (m.userData.rot) m.userData.rot.rotation.y += dt * 30;
  if (R.custom && R.custom.tick) R.custom.tick(R, p, dt);
  return { x: p.x, y: p.y, z: p.z, h: m.rotation.y, done: R.s >= R.path.len - 0.5, id: R.id, prog: R.s / R.path.len, rem: R.path.len - R.s, s: R.s, sp, info: R.custom && R.custom.info, cam: R.custom && R.custom.cam, fp: R.custom && R.custom.fp };
}

// =====================================================================
// タイムアタック
// =====================================================================
export const COURSES = [
  { id: 'camp', n: 'キャンプ場まわり', desc: 'キャンプ場のまわりをぐるっと1周', wp: [[2452, 5652], [3050, 5650], [3050, 5050], [2450, 5050], [2452, 5652]] },
  { id: 'city', n: 'まちなかスプリント', desc: 'キャンプ場から町のほうへ一気に走る', wp: [[2452, 5652], [1500, 4400], [300, 3000]] },
  { id: 'hw', n: '高速スプリント', desc: '高速道路（東西線）を西から東へ。高速道路にのってからスタート', hw: true, wp: [[-3900, 2000], [3900, 2000]] },
  { id: 'isl', n: 'サンゴ島ラリー', desc: '橋をわたって南国のサンゴ島まで', wp: [[2452, 5652], [8300, 2000]] },
];
const courseCache = {};
export function courseOf(id) {
  if (courseCache[id]) return courseCache[id];
  const c = COURSES.find(x => x.id === id); let pts = [];
  if (c.hw) { const [a, b] = c.wp; for (let x = a[0]; x <= b[0]; x += 50) pts.push([x, a[1]]); }
  else for (let k = 1; k < c.wp.length; k++) { const r = findRoute(c.wp[k - 1][0], c.wp[k - 1][1], c.wp[k][0], c.wp[k][1]); if (r) pts.push(...(pts.length ? r.slice(1) : r)); }
  if (pts.length < 2) return null;
  const len = routeLength(pts), cps = []; let acc = 0, last = 0;
  for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc - last >= 380 || i === pts.length - 1) { last = acc; const j = Math.max(0, i - 1); cps.push({ x: pts[i][0], z: pts[i][1], h: Math.atan2(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) }); } }
  const medal = [19, 14.5, 10].map(v => Math.round(len / v));   // 金・銀・銅のタイム（秒）
  return courseCache[id] = { ...c, pts, len, cps, start: { x: pts[0][0], z: pts[0][1], h: Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) }, medal };
}
export function taRec() { return S().ta ||= {}; }
export const ta = { on: null };
let gates = null, taHud = null;
function mkGate(col) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(8, 0.35, 6, 24, Math.PI), m); arch.position.y = 0; g.add(arch);
  const band = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })); band.position.y = 0.6; g.add(band);
  scene.add(g); g.visible = false; return g;
}
function hud(html) {
  if (!taHud) { taHud = document.createElement('div'); taHud.id = 'taHud'; document.body.appendChild(taHud); }
  taHud.innerHTML = html || ''; taHud.style.display = html ? 'block' : 'none';
}
const fmtT = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
export function fmtTime(s) { return s == null ? '--' : fmtT(s); }
export function startTA(id, v) {
  const c = courseOf(id); if (!c) return false;
  ta.on = { c, i: 0, t: 0, cd: 3.2, lastBeep: 4 };
  gates ||= [mkGate(0xffd21a), mkGate(0x3ad8ff)];
  return true;
}
// 教習所のコース（チェックポイントは120mごと）
export function startLesson(pts, o) {
  const len = routeLength(pts), cps = []; let acc = 0, last = 0;
  for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc - last >= 120 || i === pts.length - 1) { last = acc; const j = Math.max(0, i - 1); cps.push({ x: pts[i][0], z: pts[i][1], h: Math.atan2(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) }); } }
  ta.on = { c: { id: 'lesson', n: o.n, pts, len, cps, lesson: o }, i: 0, t: 0, cd: 3.2, lastBeep: 4, over: 0 };
  gates ||= [mkGate(0xffd21a), mkGate(0x3ad8ff)];
  return true;
}
export function cancelTA(msg) { if (!ta.on) return; ta.on = null; hud(''); if (gates) gates.forEach(g => g.visible = false); if (msg) notify(msg, '', 'warn'); }
export function updateTA(dt, v) {
  const T = ta.on; if (!T) return;
  if (!v) { cancelTA('車をおりたので、タイムアタックは中止になりました'); return; }
  const c = T.c;
  if (T.cd > 0) {
    T.cd -= dt; const n = Math.ceil(T.cd);
    if (n !== T.lastBeep) { T.lastBeep = n; sfx(n > 0 ? 'beep' : 'bell'); }
    hud(`<b>${c.n}</b><div class="big">${T.cd > 0.2 ? Math.ceil(T.cd) : 'GO!'}</div>`);
    if (T.cd > 0) return;
  }
  T.t += dt;
  if (c.lesson) {
    const L = c.lesson, kmh = v.speedKmh;
    if (kmh > L.limit + 3) T.over += dt; else T.over = Math.max(0, T.over - dt * 0.5);
    if (T.over > 2.5) { cancelTA(); L.onFail('スピードオーバーです（制限 ' + L.limit + 'km/h）'); return; }
    if (T.t > L.tlim) { cancelTA(); L.onFail('時間切れです'); return; }
  }
  const cp = c.cps[T.i];
  const level = c.hw ? (v.y || 0) > 5 : true;
  if (Math.hypot(v.x - cp.x, v.z - cp.z) < (c.hw ? 18 : 15) && level) {
    T.i++; sfx('coin');
    if (T.i >= c.cps.length) return finishTA();
  }
  const best = taRec()[c.id]?.best;
  if (c.lesson) hud(`<b>${c.n}</b><div class="big" style="${v.speedKmh > c.lesson.limit ? 'color:#ff5a4a' : ''}">${Math.round(v.speedKmh)}<small> / ${c.lesson.limit}km/h</small></div><div>ゲート ${T.i} / ${c.cps.length}　のこり ${fmtT(Math.max(0, c.lesson.tlim - T.t))}${T.over > 0.3 ? '　<b style="color:#ff5a4a">スピードを落として！</b>' : ''}</div>`);
  else hud(`<b>${c.n}</b><div class="big">${fmtT(T.t)}</div><div>チェックポイント ${T.i} / ${c.cps.length}　ベスト ${fmtTime(best)}</div>`);
  for (let k = 0; k < 2; k++) { const g = gates[k], q = c.cps[T.i + k]; g.visible = !!q; if (q) { g.position.set(q.x, c.hw ? G.deckYAt(q.x, q.z) + 0.2 : 0.05, q.z); g.rotation.y = q.h + Math.PI / 2; } }
  if (T.t > 1800) cancelTA('時間切れ');
}
let onFinish = () => {};
export function setOnFinish(f) { onFinish = f; }
function finishTA() {
  if (ta.on.c.lesson) { const L = ta.on.c.lesson, t = ta.on.t; cancelTA(); sfx('fanfare'); L.onDone(t); return; }
  const T = ta.on, c = T.c, rec = taRec()[c.id] ||= { best: null, runs: 0, medal: 3 };
  const t = T.t, medal = t <= c.medal[0] ? 0 : t <= c.medal[1] ? 1 : t <= c.medal[2] ? 2 : 3;
  let prize = rec.runs ? 300 : 1000; const newBest = rec.best == null || t < rec.best;
  if (medal < rec.medal) { prize += [6000, 3000, 1500][medal] - (rec.medal < 3 ? [6000, 3000, 1500][rec.medal] : 0); rec.medal = medal; }
  if (newBest) rec.best = +t.toFixed(2); rec.runs++;
  GM.addMoney(prize, 'タイムアタック'); GM.emit('ta', { id: c.id, medal });
  if (medal === 0) GM.achieve('ta_gold_' + c.id, `${c.n} 金メダル`);
  cancelTA(); sfx('fanfare');
  onFinish({ c, t, medal, prize, newBest, best: rec.best });
}
export function nearCourseStart(v) {
  if (!feat('ta')) return null;
  for (const c0 of COURSES) {
    const c = courseOf(c0.id); if (!c) continue;
    if (Math.hypot(v.x - c.start.x, v.z - c.start.z) < 22 && (!c.hw || (v.y || 0) > 5)) return c;
  }
  return null;
}

// =====================================================================
// 初期化・毎フレーム
// =====================================================================
export function initDrive(sc, opts) {
  scene = sc; notify = opts.notify || notify; sfx = opts.sfx || sfx; refreshCar = opts.refresh || refreshCar;
  // スタンプ台と名所
  const lms = new THREE.Group(); scene.add(lms);
  for (const st of STAMPS) {
    const isl = st.isl === '本島' ? G.MAIN_ISLAND : G.ISLANDS.find(i => i.n === st.isl);
    const zs = [G.Z.PARK, G.Z.CAMP, G.Z.FARM, G.Z.BEACH, G.Z.FOREST, G.Z.SUBURB, G.Z.RESIDENTIAL];
    const b = pickBlock(isl.x, isl.z, zs, isl); if (!b) continue;
    const n0 = extraCols.length, lm = buildLandmark(st.id); lm.position.set(b.cx + 10, 0, b.cz + 10); lms.add(lm);
    for (let k = n0; k < extraCols.length; k++) { const c = extraCols[k]; c.x0 += b.cx + 10; c.x1 += b.cx + 10; c.z0 += b.cz + 10; c.z1 += b.cz + 10; }
    const ss = buildStampStand(st.col); ss.position.set(b.cx - 9, 0, b.cz + 1.6); lms.add(ss); colBox(b.cx - 9, b.cz + 1.6, 0.5, 0.4, 1.2);
    stampSpots.push({ ...st, x: b.cx - 9, z: b.cz + 3.0, lx: b.cx + 10, lz: b.cz + 10 });
  }
  // のりば（キャンプ場がのりものの拠点）
  const C = G.CAMP, base = G.L(C.bi), baseZ = G.L(C.bj);
  const spots = { bus: [base + 150, baseZ + 24, Math.PI], mono: [base + 180, baseZ + 24, Math.PI], heli: [base + 160, baseZ + 115, 0] };
  for (const [id, [x, z, ry]] of Object.entries(spots)) { const r = RIDES.find(q => q.id === id), k = buildKiosk(r, ry); k.position.set(x, 0, z); scene.add(k); rideSpots[id] = { x, z: z + (ry ? -1.6 : 1.6) }; colBox(x, z, 1.8, 1.1, 3); }
  rideSpots.heli.hx = spots.heli[0]; rideSpots.heli.hz = spots.heli[1] + 9;
  // 遊覧船：キャンプ場からいちばん近い海辺
  let best = null;
  for (let a = 0; a < 64; a++) { const ang = a / 64 * Math.PI * 2; for (let r = 300; r < 9000; r += 50) { const x = G.START_POS.x + Math.cos(ang) * r, z = G.START_POS.z + Math.sin(ang) * r; if (G.zoneAtPos(x, z) === G.Z.SEA && !G.roadAt(x, z)) { if (!best || r < best.r) best = { r, ang, x, z }; break; } } }
  if (best) {
    const ix = best.x - Math.cos(best.ang) * 30, iz = best.z - Math.sin(best.ang) * 30, ry = Math.atan2(Math.cos(best.ang), Math.sin(best.ang));
    const k = buildKiosk(RIDES.find(q => q.id === 'boat'), ry); k.position.set(ix, 0, iz); scene.add(k);
    rideSpots.boat = { x: ix - Math.cos(best.ang) * 1.5, z: iz - Math.sin(best.ang) * 1.5, sx: best.x + Math.cos(best.ang) * 40, sz: best.z + Math.sin(best.ang) * 40 };
  }
  buildMonorail();
}
// 歩いているときのボタン
export function walkPrompt(x, z) {
  if (feat('stamp')) for (const s of stampSpots) if (Math.hypot(x - s.x, z - s.z) < 3) {
    const got = (S().stamps ||= {})[s.id];
    return [got ? `${s.n}のスタンプ（おしてある）` : `${s.n}のスタンプをおす`, () => pressStamp(s)];
  }
  if (feat('rides')) for (const [id, s] of Object.entries(rideSpots)) if (Math.hypot(x - s.x, z - s.z) < 3.2) {
    const r = RIDES.find(q => q.id === id); return [`${r.n}にのる（${r.price}円）`, () => opts2.board(id)];
  }
  return null;
}
const opts2 = { board: () => {} };
export function setBoard(fn) { opts2.board = fn; }
let onStamp = () => {};
export function setOnStamp(f) { onStamp = f; }
function pressStamp(s) {
  const st = S().stamps ||= {};
  if (st[s.id]) { onStamp(s, false); return; }
  st[s.id] = GM.dateOf().day; sfx('stamp'); GM.emit('stamp', { id: s.id });
  const n = Object.keys(st).length;
  GM.addMoney(500, 'スタンプ');
  if (n >= STAMPS.length) { GM.addMoney(30000, 'スタンプラリー達成'); GM.achieve('stamp_all', 'スタンプラリー全部あつめた'); }
  onStamp(s, true, n);
}
export function animate(dt) { for (const [o, ax, sp] of spin) o.rotation[ax] += dt * sp; }
