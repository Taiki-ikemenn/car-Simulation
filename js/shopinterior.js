// お店の中（種類ごとの内装）。部屋は 14m × 18m（x: -7..7, z: -9..9）。入口は z=+9、レジは (3, 4.2)、従業員用ドアは (5.2, -9)
import * as THREE from 'three';

const mats = new Map();
const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.7, metalness: o.m ?? 0, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.op, opacity: o.op ?? 1, flatShading: !!o.f })); return mats.get(k); };
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), SPH = new THREE.SphereGeometry(0.5, 12, 8);
const PAL = [0xff6a5a, 0x3aa0ff, 0xffd23a, 0x5adfa0, 0xff9f2d, 0xb07aff, 0xf4f4f0, 0x8a5a3a, 0xff8ab8, 0x4ac0c0];

export function buildDecor(kind, chain, color) {
  const g = new THREE.Group(), boxes = [], seats = [];   // seats: すわれる場所 [x, z, 向き]
  let floor = 0xe2ded6, wall = 0xf4f1ea;
  const box = (w, h, d, c, x, y, z, solid, o) => { const m = new THREE.Mesh(BOX, typeof c === 'number' ? M(c, o) : c); m.scale.set(w, h, d); m.position.set(x, y + h / 2, z); g.add(m); if (solid) boxes.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); return m; };
  const cyl = (r, h, c, x, y, z, solid, o) => { const m = new THREE.Mesh(CYL, M(c, o)); m.scale.set(r * 2, h, r * 2); m.position.set(x, y + h / 2, z); g.add(m); if (solid) boxes.push([x - r, z - r, x + r, z + r]); return m; };
  const sph = (r, c, x, y, z, sy = 1, o) => { const m = new THREE.Mesh(SPH, M(c, o)); m.scale.set(r * 2, r * 2 * sy, r * 2); m.position.set(x, y, z); g.add(m); return m; };
  const rnd = (k) => { const v = Math.sin(k * 127.1 + kind.length * 31.7) * 43758.5; return v - Math.floor(v); };
  // 共通のパーツ
  const shelf = (x, z, len, h = 1.7, dep = 1.1, base = 0xd8d4cc, along = 'z', goods = true, k0 = 0) => {
    const w = along === 'z' ? dep : len, d = along === 'z' ? len : dep; box(w, h, d, base, x, 0, z, true);
    if (!goods) return; const n = Math.floor(len / 0.55), lv = Math.max(2, Math.floor(h / 0.55));
    for (const sd of [-1, 1]) for (let l = 0; l < lv; l++) for (let k = 0; k < n; k++) { const c = PAL[(k * 3 + l + k0) % PAL.length], p = -len / 2 + 0.3 + k * 0.55; if (along === 'z') box(0.22, 0.28, 0.42, c, x + sd * (dep / 2 - 0.12), 0.25 + l * 0.52, z + p); else box(0.42, 0.28, 0.22, c, x + p, 0.25 + l * 0.52, z + sd * (dep / 2 - 0.12)); }
  };
  const fridges = (x0, z, n, w = 1.2) => { for (let k = 0; k < n; k++) { box(w, 2.1, 0.9, M(0xffffff, { e: 0xddeeff, ei: 0.35 }), x0 + k * (w + 0.1), 0, z, true); for (let l = 0; l < 4; l++) box(w - 0.2, 0.25, 0.05, PAL[(k + l) % PAL.length], x0 + k * (w + 0.1), 0.3 + l * 0.45, z + 0.46); } };
  const table = (x, z, w = 1.2, d = 0.8, c = 0x9a6a3a) => { box(w, 0.06, d, c, x, 0.72, z, true); cyl(0.05, 0.72, 0x4a4a4e, x, 0, z); };
  const chair = (x, z, c = 0x5a3a2a, ry = 0) => { seats.push([x, z, ry]); const m = box(0.45, 0.45, 0.45, c, x, 0, z); m.rotation.y = ry; const b = box(0.45, 0.5, 0.06, c, x - Math.sin(ry) * 0.2, 0.45, z - Math.cos(ry) * 0.2); b.rotation.y = ry; };
  const counter = (x, z, w, c = 0xe8e4dc, d = 0.9, top = 0x8a6a4a) => { box(w, 1.0, d, c, x, 0, z, true); box(w + 0.05, 0.06, d + 0.05, top, x, 1.0, z); };
  const plant = (x, z, s = 1) => { cyl(0.28 * s, 0.5 * s, 0xb0603a, x, 0, z, true); sph(0.55 * s, 0x3a9a4a, x, 0.5 * s + 0.45 * s, z, 1.2, { f: true }); };
  const poster = (x, y, z, w, h, c, face = 1) => { const m = box(w, h, 0.04, M(c, { e: c, ei: 0.25 }), x, y, z); if (face === 'x') m.rotation.y = Math.PI / 2; return m; };
  const tv = (x, y, z, w, h, c = 0x3a8ad8, ry = 0) => { const f = box(w + 0.08, h + 0.08, 0.08, 0x1a1a1e, x, y, z); f.rotation.y = ry; const s = box(w, h, 0.02, M(c, { e: c, ei: 0.8 }), x + Math.sin(ry) * 0.05, y + 0.04, z + Math.cos(ry) * 0.05); s.rotation.y = ry; };
  const bench = (x, z, w, c = 0x6a8ab0, ry = 0) => { const m = box(w, 0.45, 0.5, c, x, 0, z, true); m.rotation.y = ry; };
  const isChain = (s) => (chain || '').includes(s);

  // あたらしい建物：似ている内装＋少しだけ専用のかざり
  const extra = { school: 'bank', hellowork: 'bank', moving: 'bank', cleancenter: 'bank', kishodai: 'bank', firestation: 'koban', mobile: 'elec', photostudio: 'salon' }[kind];
  if (kind === 'station') {
    // 駅の中：左に券売機、右に路線図、奥に改札、その先にホームへの階段
    floor = 0xd8d4cc; wall = 0xf2f0ea;
    for (let k = 0; k < 3; k++) { const z = -0.6 + k * 1.5; box(0.7, 1.9, 1.2, 0x2a6a3a, -6.6, 0, z, true); box(0.05, 0.6, 0.9, M(0x9ad8ff, { e: 0x3a8ad8, ei: 0.5 }), -6.24, 1.25, z); box(0.06, 0.18, 0.9, 0xf2c21d, -6.24, 0.8, z); }
    poster(-6.9, 2.5, 1.0, 4.2, 0.5, 0x2a6a3a, 'x');                                   // 「きっぷうりば」
    // コインロッカー
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { box(0.6, 0.48, 0.62, r === 3 ? 0xd8a020 : 0x4a8ad8, -6.6, r * 0.5, 4.2 + k * 0.64, r === 0 && k === 0); box(0.02, 0.1, 0.1, 0x1a1a1a, -6.28, r * 0.5 + 0.25, 4.2 + k * 0.64 + 0.18); }
    boxes.push([-6.95, 3.85, -6.25, 6.65]);
    // 路線図（右のかべ）
    const rm = box(0.05, 1.8, 4.2, M(0xffffff, { e: 0xffffff, ei: 0.15 }), 6.92, 1.0, 1.0);
    for (let k = 0; k < 14; k++) { box(0.06, 0.05, 0.28, 0x2a8a4a, 6.88, 1.9 - Math.sin(k * 0.7) * 0.4, -0.8 + k * 0.28); sph(0.05, k % 4 ? 0xffffff : 0xe84a3a, 6.86, 1.9 - Math.sin(k * 0.7) * 0.4, -0.8 + k * 0.28); }
    poster(6.9, 3.0, 1.0, 2.4, 0.45, 0x2a8a4a, 'x');
    // 改札（5台、4つの通路）
    for (let k = -2; k <= 2; k++) { const x = k * 1.7; box(0.34, 1.0, 1.6, M(0xe8ecf0, { r: 0.3 }), x, 0, -2.3, true); box(0.36, 0.06, 1.62, 0x2a8a4a, x, 1.0, -2.3); box(0.2, 0.08, 0.3, M(0x2a2a2e, { e: 0x3aff8a, ei: 0.5 }), x, 1.04, -1.8); if (k < 2) for (const sd of [0.25, 1.45]) box(0.5, 0.45, 0.05, M(0xd8402a, { op: 0.9 }), x + sd, 0.55, -2.3); }
    for (const x of [-5.3, 5.3]) box(2.6, 1.0, 0.3, 0xc8ccd2, x, 0, -2.3, true);   // 改札の両はしのさく
    // ホームへの階段と電車の案内
    for (let k = 0; k < 6; k++) box(8, 0.2, 0.5, 0xb8b4ac, 0, k * 0.2, -5.5 - k * 0.5);
    tv(0, 2.8, -3.6, 3.2, 0.5, 0x1a1a1a); for (let k = 0; k < 6; k++) box(0.3, 0.12, 0.02, M(0xffa83a, { e: 0xffa83a, ei: 1 }), -1.2 + k * 0.45, 2.85, -3.55);
    bench(0, 5.5, 3, 0x3a6aa8); plant(-6.2, 6.8); plant(6.2, 6.8);
    return { g, boxes, floor, wall, seats };
  }
  if (kind === 'laundry') {
    floor = 0xdfe8ee; wall = 0xf2f6fa;
    for (let k = 0; k < 6; k++) { const x = -5.6 + k * 1.5; box(1.3, 1.1, 0.9, 0xf4f4f6, x, 0, -8.3, true); box(1.3, 1.0, 0.9, 0xe8eaee, x, 1.1, -8.3, true); for (const y of [0.55, 1.6]) { const d = cyl(0.36, 0.04, 0x9ad8ff, x, y, -7.84, false, { e: 0x9ad8ff, ei: 0.3 }); d.rotation.x = Math.PI / 2; } }
    for (let k = 0; k < 3; k++) box(1.4, 1.9, 1.0, 0xd8dce2, 5.4, 0, -6 + k * 1.6, true);
    bench(-3, 1, 4, 0x6a8ab0); table(2, 1, 2.2, 0.9, 0xe8e4dc); box(0.8, 1.6, 0.5, 0x3a9ad8, -6.4, 0, 3, true); poster(0, 2, -8.95 + 0.6, 3, 0.6, 0x3a9ad8);
    return { g, boxes, floor, wall, seats };
  }
  if (extra) {
    const r = buildDecor(extra, chain, color);
    if (kind === 'firestation') { box(2.2, 2.0, 5.5, 0xe02a20, 4.5, 0, -5, true); box(2.1, 1.0, 1.5, 0xe02a20, 4.5, 2.0, -2.8); for (let k = 0; k < 4; k++) { box(0.5, 1.6, 0.4, 0xd8a020, -6 + k * 0.8, 0, -8.4, true); sph(0.22, 0xd8a020, -6 + k * 0.8, 1.85, -8.4); } }
    if (kind === 'kishodai') { tv(0, 2.2, -8.85, 5, 2.4, 0x2a6ad8); sph(0.8, 0x3a8ad8, 4.5, 1.6, -6, 1, { e: 0x1a4a8a, ei: 0.4 }); cyl(0.15, 0.8, 0x5a5a60, 4.5, 0, -6); }
    if (kind === 'photostudio') { box(4, 2.6, 0.1, 0xf4f0e8, 3, 0, -8.6); for (let k = 0; k < 6; k++) poster(-6 + (k % 3) * 1.4, 1.4 + Math.floor(k / 3) * 1.1, -8.92, 1.1, 0.8, PAL[k]); cyl(0.05, 1.5, 0x2a2a2e, 3, 0, -4); box(0.5, 0.35, 0.3, 0x1a1a1e, 3, 1.5, -4); }
    if (kind === 'school') { for (let k = 0; k < 4; k++) for (let q = 0; q < 2; q++) { table(-4 + k * 2, -4 + q * 2, 1.4, 0.6, 0xd8c8a8); chair(-4 + k * 2, -3.4 + q * 2, 0x3a6a4a); } tv(0, 2.2, -8.85, 4, 1.8, 0x3aaa5a); }
    if (kind === 'hellowork') { for (let k = 0; k < 4; k++) { box(0.9, 1.3, 0.5, 0x2a2a2e, -5.6 + k * 1.3, 0, -8.4, true); box(0.7, 0.45, 0.05, M(0x3a8aff, { e: 0x3a8aff, ei: 0.6 }), -5.6 + k * 1.3, 1.0, -8.12); } for (let k = 0; k < 6; k++) poster(1 + k * 0.9, 1.6, -8.92, 0.75, 1.0, 0xf4f4e8); }
    if (kind === 'mobile') { for (let k = 0; k < 8; k++) { box(0.18, 0.22, 0.05, M(PAL[k % PAL.length], { e: PAL[k % PAL.length], ei: 0.5 }), -3 + k * 0.6, 1.1, -1); } }
    if (kind === 'cleancenter') { for (let k = 0; k < 4; k++) box(1.2, 1.4, 1.0, [0x3a8ad8, 0x4a9a4a, 0xf2c21d, 0xd84a3a][k], -5.5 + k * 1.5, 0, -8.2, true); }
    if (kind === 'moving') { for (let k = 0; k < 9; k++) box(0.9, 0.7, 0.7, 0xc89a5a, -6 + (k % 3) * 1.0, Math.floor(k / 3) * 0.7, -8.2, k < 3); }
    return { g: (g.add(r.g), g), boxes: boxes.concat(r.boxes), floor: r.floor, wall: r.wall, seats: seats.concat(r.seats || []) };
  }
  switch (kind) {
    case 'conv': case 'kiosk': {
      for (const x of [-4.5, -1.6, 1.3]) shelf(x, -2.5, 6, 1.5);
      fridges(-6.0, -8.4, 7); box(0.6, 1.2, 4, 0xd8d4cc, -6.6, 0, 3, true); for (let k = 0; k < 6; k++) box(0.05, 0.35, 0.25, PAL[k], -6.25, 0.4 + (k % 3) * 0.3, 1.5 + k * 0.5);
      box(0.6, 1.6, 0.6, 0x2a2a2e, 5.6, 0, 2.6, true); box(0.4, 0.3, 0.05, M(0x3aa0ff, { e: 0x3aa0ff, ei: 0.6 }), 5.6, 1.1, 2.28); // ATM
      box(0.5, 0.6, 0.45, 0x3a2a20, 1.8, 1.0, 4.3); // コーヒーマシン
      break;
    }
    case 'super': {
      floor = 0xdcd8cc;
      for (const x of [-5, -2.6, -0.2]) shelf(x, -3.2, 7, 1.7);
      shelf(2.4, -3.2, 7, 1.7, 1.1, 0xd8d4cc, 'z', true, 4);
      fridges(-6.2, -8.4, 8);
      for (const [x, z] of [[-4.5, 3.5], [-2, 3.5], [-4.5, 6], [-2, 6]]) { box(1.8, 0.8, 1.2, 0x9a6a3a, x, 0, z, true); for (let k = 0; k < 12; k++) sph(0.14, [0xe84a3a, 0xf2a020, 0x6ac040, 0xf2d040, 0x8a3a8a][k % 5], x - 0.7 + (k % 6) * 0.28, 0.95, z - 0.3 + Math.floor(k / 6) * 0.5); }
      for (let k = 0; k < 4; k++) { box(0.6, 0.6, 0.9, M(0xc8ccd2, { m: 0.6, r: 0.3 }), 5.8, 0.3, 7.6 - k * 0.15); }
      break;
    }
    case 'home': {
      floor = 0xc8c4b8; wall = 0xe8e4da;
      for (const x of [-5, -2.2, 0.6]) { box(1.2, 2.8, 7, M(0x3a6ab0, { m: 0.4 }), x, 0, -3, true); for (let l = 0; l < 4; l++) for (let k = 0; k < 8; k++) box(0.5, 0.45, 0.7, [0xc89a6a, 0xd8b080, 0xa87a4a, 0xe84a3a][(k + l) % 4], x + (k % 2 ? 0.3 : -0.3), 0.1 + l * 0.68, -6.2 + k * 0.85); }
      for (let k = 0; k < 6; k++) box(3.2, 0.12, 0.2, 0xd8b080, -4.6, 0.1 + k * 0.13, 6 + (k % 2) * 0.3, k === 0);
      for (let k = 0; k < 5; k++) plant(3.6 + (k % 3) * 0.8, 6.8 + Math.floor(k / 3) * 0.8, 0.8);
      box(4, 2.2, 0.1, 0xb89a6a, 1.6, 0.4, -8.9); for (let k = 0; k < 10; k++) box(0.06, 0.5, 0.04, 0x5a5a60, 0 + k * 0.35, 1.2 + (k % 2) * 0.6, -8.8);
      break;
    }
    case 'drug': {
      wall = 0xf8f8fa;
      for (const x of [-4.5, -1.6, 1.3]) shelf(x, -2.5, 6, 1.4, 1.0, 0xf4f4f6, 'z', true, 2);
      counter(-3, -7.8, 5, 0xf4f4f6); box(1.4, 1.4, 0.06, M(0x3aa05a, { e: 0x3aa05a, ei: 0.5 }), -3, 2.3, -8.9); box(0.4, 1.0, 0.07, 0xffffff, -3, 2.5, -8.85); box(1.0, 0.4, 0.07, 0xffffff, -3, 2.8, -8.85);
      for (let k = 0; k < 6; k++) box(0.8, 1.2, 0.5, [0xf28ab8, 0xf4f4f6, 0xb07aff][k % 3], -6.3, 0, 1 + k * 1.0, true);
      break;
    }
    case 'book': case 'library': {
      floor = 0xc8a47a; wall = 0xf2ead8;
      const sh = (x, z, len, along) => { const w = along === 'z' ? 0.5 : len, d = along === 'z' ? len : 0.5; box(w, 2.2, d, 0x8a5a3a, x, 0, z, true); for (let l = 0; l < 5; l++) for (let k = 0; k < Math.floor(len / 0.12); k++) { const p = -len / 2 + 0.06 + k * 0.12; if (along === 'z') box(0.1, 0.32 + rnd(k + l) * 0.08, 0.1, PAL[(k * 7 + l) % PAL.length], x + 0.2, 0.05 + l * 0.43, z + p); else box(0.1, 0.32 + rnd(k + l) * 0.08, 0.1, PAL[(k * 7 + l) % PAL.length], x + p, 0.05 + l * 0.43, z + 0.2); } };
      sh(-6.7, -2, 12, 'z'); sh(0, -8.7, 8, 'x');
      for (const x of [-4, -1.5]) sh(x, -3.5, 6, 'z');
      if (kind === 'library') { for (const [x, z] of [[1.5, -4], [1.5, -1]]) { table(x + 0.5, z, 2.4, 1.2, 0xb08a5a); for (const s of [-1, 1]) { chair(x - 0.2, z + s * 0.9, 0x6a4a3a, s > 0 ? Math.PI : 0); chair(x + 1.2, z + s * 0.9, 0x6a4a3a, s > 0 ? Math.PI : 0); } cyl(0.12, 0.4, 0x2a6a3a, x + 0.5, 0.78, z); } }
      else { box(2.4, 0.8, 1.4, 0x9a6a3a, 1.5, 0, -2, true); for (let k = 0; k < 8; k++) box(0.4, 0.06, 0.55, PAL[k], 0.8 + (k % 4) * 0.45, 0.82, -2.35 + Math.floor(k / 4) * 0.7); chair(-4.8, 6.5, 0xb05a3a); chair(-3.8, 6.5, 0xb05a3a); }
      break;
    }
    case 'elec': {
      floor = 0xe8e8ec; wall = 0xf6f6f8;
      for (let k = 0; k < 4; k++) tv(-5.5 + k * 2.6, 1.6, -8.9, 2.2, 1.25, [0x3a8ad8, 0xe84a8a, 0x4ac05a, 0xf2a020, 0x7a4ad8][k]);
      for (const z of [-4.5, -1.5]) { box(4, 0.8, 1.2, 0xf4f4f6, -3.5, 0, z, true); for (let k = 0; k < 5; k++) { box(0.35, 0.02, 0.6, 0x1a1a1e, -5.1 + k * 0.8, 0.81, z); box(0.3, 0.01, 0.55, M(0x6ac0ff, { e: 0x3a8ad8, ei: 0.6 }), -5.1 + k * 0.8, 0.83, z); } }
      for (let k = 0; k < 4; k++) { box(0.7, 0.9, 0.7, 0xf4f4f6, 1.5 + k * 0.9, 0, -5, true); cyl(0.22, 0.02, 0x2a2a2e, 1.5 + k * 0.9, 0.55, -4.64); }
      for (let k = 0; k < 3; k++) { box(0.8, 1.8, 0.7, 0xe8e8ec, 1.8 + k * 1.0, 0, -1.6, true); }
      break;
    }
    case 'cafe': case 'diner': case 'burger': case 'famires': {
      const warm = kind === 'cafe'; floor = warm ? 0x9a6a4a : 0xd8c8a8; wall = warm ? 0xf2e4cc : 0xf6f0e4;
      if (isChain('sushi')) { counter(-2, -3, 8, 0x8a6a4a, 1.6); for (let k = 0; k < 14; k++) { box(0.3, 0.04, 0.3, M(0xffffff), -5.6 + k * 0.55, 1.08, -3.45); sph(0.1, [0xff6a5a, 0xf2a020, 0xf4f4f0][k % 3], -5.6 + k * 0.55, 1.18, -3.45, 0.6); } for (let k = 0; k < 10; k++) { cyl(0.2, 0.7, 0x8a5a3a, -5.8 + k * 0.85, 0, -1.6); seats.push([-5.8 + k * 0.85, -1.6, Math.PI, 0.7]); } }
      else if (isChain('ramen')) { counter(-2, -4, 8, 0x5a3a2a, 1.0, 0xd8b080); for (let k = 0; k < 9; k++) { cyl(0.2, 0.75, 0xd83a2a, -5.6 + k * 0.9, 0, -3.1); seats.push([-5.6 + k * 0.9, -3.1, Math.PI, 0.75]); cyl(0.2, 0.15, 0xf4f4f0, -5.6 + k * 0.9, 1.05, -4); } box(8, 1.0, 0.4, 0xc8c8cc, -2, 0.9, -6.8); box(1, 0.3, 0.6, 0x9a9a9e, -4, 1.0, -7.5); }
      else { counter(-2.5, -6.5, 6, warm ? 0x6a4a3a : 0xe8e4dc); for (let k = 0; k < 4; k++) tv(-5 + k * 1.7, 2.5, -8.9, 1.5, 0.8, [0xf2a020, 0xe84a3a, 0x4ac05a, 0xf2d040][k]); }
      for (const [x, z] of [[-5, 0.2], [-2.2, 0.2], [-5, 3], [-2.2, 3], [-5, 6], [-2.2, 6]]) { table(x, z, 1.0, 1.0, warm ? 0x6a4a3a : 0xe8e4dc); chair(x, z - 0.8, warm ? 0x9a6a4a : 0xd84a3a, 0); chair(x, z + 0.8, warm ? 0x9a6a4a : 0xd84a3a, Math.PI); }
      if (kind === 'famires' || isChain('famires') || kind === 'diner') { box(0.6, 0.9, 6, 0xb84a3a, 6.4, 0, -4.5, true); for (let k = 0; k < 3; k++) table(5.4, -6.5 + k * 2, 1.0, 1.2); }
      if (warm) { plant(6.2, -7.5); plant(-6.3, 7.8); box(2.4, 0.5, 0.9, 0x7a5aa8, 5.6, 0, -3.5, true); box(2.4, 0.6, 0.2, 0x7a5aa8, 5.6, 0.5, -3.9); }
      break;
    }
    case 'cloth': {
      floor = 0xe8dcc8; wall = 0xf8f4ec;
      for (const z of [-6, -2.5, 1]) for (const x of [-4.8, -1.2]) { cyl(0.04, 1.5, 0xc8ccd2, x - 1, 0, z); cyl(0.04, 1.5, 0xc8ccd2, x + 1, 0, z); box(2.1, 0.04, 0.04, 0xc8ccd2, x, 1.5, z); for (let k = 0; k < 8; k++) box(0.04, 0.8, 0.45, PAL[(k + (z | 0)) % PAL.length], x - 0.85 + k * 0.24, 0.65, z); boxes.push([x - 1.1, z - 0.3, x + 1.1, z + 0.3]); }
      for (const x of [2.5, 4.2]) { sph(0.18, 0xf4e4d4, x, 1.65, -7); box(0.5, 0.7, 0.3, PAL[x | 0], x, 0.85, -7); cyl(0.04, 0.9, 0x8a8a8a, x, 0, -7, true); }
      for (let k = 0; k < 3; k++) { box(1.2, 2.2, 0.06, 0xb07aff, 6.2, 0, -4 + k * 1.5); box(0.06, 2.2, 1.2, 0xe8e4dc, 5.6, 0, -4.6 + k * 1.5, true); }
      box(1.2, 2.0, 0.05, M(0xd8eaff, { m: 0.8, r: 0.1 }), -6.9, 0.2, 5).rotation.y = Math.PI / 2;
      break;
    }
    case 'tackle': {
      floor = 0xc8c0b0;
      for (let k = 0; k < 16; k++) { const m = cyl(0.025, 2.6, [0x2a2a2e, 0x3a6ab0, 0xd83a2a][k % 3], -6.8, 0, -7 + k * 0.6); m.rotation.z = 0.12; }
      for (const x of [-3.5, -0.5]) shelf(x, -3, 6, 1.4, 1.0, 0xd8d4cc, 'z', true, 5);
      box(2.4, 1.0, 0.8, M(0x6ac8ff, { op: 0.55, e: 0x2a6aa8, ei: 0.3 }), 3, 0.8, -8.2, true); box(2.5, 0.8, 0.85, 0x2a2a2e, 3, 0, -8.2); for (let k = 0; k < 4; k++) sph(0.12, [0xf2a020, 0xe84a3a, 0xf4f4f0, 0x3aa0ff][k], 2.3 + k * 0.45, 1.2 + (k % 2) * 0.2, -8.1, 0.5);
      for (let k = 0; k < 4; k++) box(0.8, 0.5, 0.5, [0x3aa0ff, 0xf4f4f0, 0xe84a3a, 0x4ac05a][k], 4.5 + (k % 2) * 0.9, 0, 6.5 + Math.floor(k / 2) * 0.7, true);
      break;
    }
    case 'fishmarket': {
      floor = 0x9ab8c8; wall = 0xe8f0f4;
      for (const [x, z] of [[-4.5, -5], [-4.5, -1.5], [-1, -5], [-1, -1.5]]) { box(2.6, 0.8, 1.4, 0xc8ccd2, x, 0, z, true); box(2.5, 0.1, 1.3, M(0xeaf6ff, { r: 0.2 }), x, 0.8, z); for (let k = 0; k < 8; k++) { const f = sph(0.16, [0x8a9ab0, 0xe86a4a, 0xc8c8d8, 0x4a6a8a][k % 4], x - 1 + (k % 4) * 0.65, 0.98, z - 0.35 + Math.floor(k / 4) * 0.7); f.scale.set(0.9, 0.22, 0.3); } }
      for (let k = 0; k < 4; k++) cyl(0.25, 0.3, 0xf2f2e8, -5.5 + k * 1.6, 3.4, 2, false, { e: 0xffffff, ei: 0.5 });
      box(3, 0.6, 1, 0x3aa0ff, 3, 0, -7.5, true);
      break;
    }
    case 'farmstand': {
      floor = 0xb89a6a; wall = 0xe8d8b8;
      for (const [x, z] of [[-4.8, -5], [-2, -5], [-4.8, -2], [-2, -2], [-4.8, 1], [-2, 1]]) { box(2, 0.7, 1.2, 0xa87a4a, x, 0, z, true); for (let k = 0; k < 10; k++) sph(0.15, [0xe84a3a, 0xf2a020, 0x6ac040, 0x8a3a8a, 0xf2d040][(k + (x | 0)) % 5], x - 0.75 + (k % 5) * 0.37, 0.85, z - 0.25 + Math.floor(k / 5) * 0.5); }
      for (let k = 0; k < 4; k++) box(0.9, 0.5, 0.6, 0xd8b880, 4.5 + (k % 2), 0, -7 + Math.floor(k / 2) * 0.8, true);
      break;
    }
    case 'bugshop': case 'petshop': {
      floor = 0xd8c8a8;
      for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const x = -6.2, z = -7 + k * 1.3, y = 0.2 + r * 0.8; box(0.9, 0.7, 1.1, M(0xd8f0ff, { op: 0.4 }), x, y, z); box(0.85, 0.15, 1.05, kind === 'bugshop' ? 0x6a5a3a : 0xe8d8b8, x, y, z); if (kind === 'bugshop') sph(0.12, 0x3a2a1a, x, y + 0.25, z, 0.5); else sph(0.18, [0xf4e4c8, 0x8a6a4a, 0xf4f4f4][k % 3], x, y + 0.32, z, 0.9); }
      boxes.push([-6.7, -7.7, -5.7, 0]);
      for (const x of [-2.5, 0.5]) shelf(x, -3, 6, 1.4, 1.0, 0xd8b880, 'z', true, 3);
      if (kind === 'petshop') { box(3, 0.6, 3, 0x6ac040, 4, 0, -6.5); for (const [dx, dz] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) box(dx ? 0.05 : 3, 0.8, dz ? 0.05 : 3, 0xc8a070, 4 + dx, 0, -6.5 + dz, true); sph(0.3, 0xf4e4c8, 3.6, 0.9, -6.6); sph(0.25, 0x8a6a4a, 4.6, 0.85, -6.2); }
      break;
    }
    case 'delivery': case 'post': {
      wall = 0xf4f4f0;
      counter(-2, -2, 9, 0xe8e4dc); for (let k = 0; k < 4; k++) box(0.04, 0.8, 0.9, M(0xd8f0ff, { op: 0.4 }), -6 + k * 2.6, 1.05, -2);
      for (let l = 0; l < 3; l++) for (let k = 0; k < 10; k++) box(0.7, 0.45, 0.6, 0xc8a070, -6 + k * 0.8, 0.1 + l * 0.55, -8.4);
      boxes.push([-6.5, -8.8, 2, -8]);
      if (kind === 'post') { cyl(0.3, 1.3, 0xd83a2a, -6, 0, 6, true); box(0.66, 0.12, 0.66, 0xd83a2a, -6, 1.3, 6); }
      bench(-3, 5, 2.5); bench(-3, 7, 2.5);
      break;
    }
    case 'bank': case 'cityhall': case 'realty': case 'hospital': case 'koban': {
      wall = kind === 'hospital' ? 0xf4fbff : 0xf4f2ea; floor = kind === 'hospital' ? 0xdfe8ec : 0xd8d0c4;
      counter(-2, -5, 9, kind === 'realty' ? 0x8a6a4a : 0xe8e4dc);
      for (let k = 0; k < 5; k++) { if (kind === 'bank' || kind === 'cityhall') box(0.04, 0.8, 0.9, M(0xd8f0ff, { op: 0.4 }), -6.2 + k * 2.1, 1.05, -5); chair(-6 + k * 2.1, -6.1, 0x4a5a7a, Math.PI); box(0.5, 0.35, 0.05, 0x2a2a2e, -5.4 + k * 2.1, 1.05, -5.3); }
      for (const z of [-1.5, 0.3, 2.1]) bench(-3, z, 4, kind === 'hospital' ? 0x6ab0a0 : 0x5a6a8a);
      if (kind === 'bank') { for (let k = 0; k < 3; k++) { box(0.7, 1.6, 0.6, 0x3a3a40, 6.2, 0, -2 + k * 1.1, true); box(0.4, 0.3, 0.05, M(0x6ac0ff, { e: 0x3a8ad8, ei: 0.6 }), 5.88, 1.1, -2 + k * 1.1).rotation.y = Math.PI / 2; } }
      if (kind === 'cityhall' || kind === 'bank' || kind === 'hospital') { box(2.2, 0.6, 0.08, M(0x1a1a1e), 0, 2.8, -8.9); box(2, 0.4, 0.02, M(0xff6a3a, { e: 0xff6a3a, ei: 0.9 }), 0, 2.9, -8.85); }
      if (kind === 'realty') { for (let k = 0; k < 6; k++) poster(-6 + k * 1.3, 1.4, -8.9, 1.0, 0.8, PAL[k]); }
      if (kind === 'koban') { poster(-4, 1.4, -8.9, 3, 1.8, 0x8ac0e8); poster(2, 1.4, -8.9, 1.2, 1.6, 0xf2f2e8); }
      if (kind === 'hospital') { box(1.2, 0.3, 0.06, M(0x2a8ad8, { e: 0x2a8ad8, ei: 0.6 }), -3, 2.4, -8.9); plant(5.8, -7.5); plant(-6.2, 7.6); }
      break;
    }
    case 'salon': {
      floor = 0xf0e8f0; wall = 0xfaf4fa;
      for (let k = 0; k < 4; k++) { const x = -5.5 + k * 2.4; box(1.6, 1.4, 0.05, M(0xe8f4ff, { m: 0.8, r: 0.1 }), x, 0.9, -8.9); cyl(0.3, 0.5, 0x2a2a2e, x, 0, -7.4, true); box(0.6, 0.15, 0.6, 0xd84a8a, x, 0.5, -7.4); box(0.6, 0.6, 0.1, 0xd84a8a, x, 0.65, -7.7); }
      for (let k = 0; k < 2; k++) { box(0.7, 0.9, 0.6, 0xf4f4f4, -5 + k * 1.2, 0, -3.5, true); cyl(0.22, 0.12, 0xe8e8ea, -5 + k * 1.2, 0.9, -3.5); }
      box(2.4, 0.45, 0.8, 0xb07aff, -4.5, 0, 5, true); plant(-6.2, 7.5, 0.9);
      break;
    }
    case 'cinema': {
      floor = 0x4a2a3a; wall = 0x2a1a2a;
      for (let k = 0; k < 4; k++) poster(-6 + k * 2.6, 1.6, -8.9, 1.6, 2.2, [0xe84a3a, 0x3a8ad8, 0xf2a020, 0x7a4ad8, 0x4ac05a][k]);
      counter(-2.5, -4.5, 5, 0x8a2a3a); box(0.9, 1.6, 0.8, M(0xffe8a0, { op: 0.6, e: 0xffc860, ei: 0.5 }), -4.5, 1.0, -4.5);
      bench(-4.5, 1, 3, 0xa83a4a); bench(-4.5, 3, 3, 0xa83a4a);
      for (let k = 0; k < 6; k++) cyl(0.08, 0.95, 0xd8b040, -6 + k * 1.2, 0, 6.6);
      break;
    }
    case 'arcade': {
      floor = 0x2a2a4a; wall = 0x1a1a2e;
      for (let k = 0; k < 4; k++) { const x = -6.1, z = -7 + k * 1.8; box(1.2, 2.0, 1.3, PAL[k + 2], x, 0, z, true); box(1.0, 1.0, 1.1, M(0xd8f0ff, { op: 0.35 }), x, 0.9, z); for (let q = 0; q < 4; q++) sph(0.15, PAL[q], x - 0.3 + (q % 2) * 0.5, 1.05, z - 0.2 + Math.floor(q / 2) * 0.4); }
      for (let k = 0; k < 5; k++) { box(0.9, 1.8, 0.8, 0x2a2a3e, -3 + k * 1.2, 0, -8.3, true); tv(-3 + k * 1.2, 1.15, -7.88, 0.7, 0.5, PAL[k]); }
      for (let k = 0; k < 3; k++) { box(1.0, 1.5, 0.8, 0xe8a020, -2.5 + k * 1.6, 0, -3, true); tv(-2.5 + k * 1.6, 1.0, -2.58, 0.6, 0.4, 0x4ac05a); }
      for (let k = 0; k < 6; k++) cyl(0.1, 0.05, PAL[k], -4 + k * 1.4, 4.1, 0, false, { e: PAL[k], ei: 1 });
      break;
    }
    case 'karaoke': {
      floor = 0x3a2a4a; wall = 0x2a1a3a;
      counter(-3, -6, 6, 0x7a3aa8); for (let k = 0; k < 4; k++) { box(0.06, 2.4, 2.6, 0xd8c8e8, -6.9, 0, -2 + k * 2.6); poster(-6.85, 1.2, -2 + k * 2.6, 1.8, 1.6, PAL[k + 4], 'x'); }
      box(3, 0.45, 0.8, 0xd84a8a, -3, 0, 2, true); box(1.0, 0.45, 0.6, 0x2a2a2e, -3, 0, 3.4, true); tv(-3, 1.6, -8.9, 2.6, 1.4, 0xb07aff);
      for (let k = 0; k < 8; k++) cyl(0.08, 0.05, PAL[k % PAL.length], -5 + k * 1.2, 4.1, -2, false, { e: PAL[k % PAL.length], ei: 1 });
      break;
    }
    case 'bowling': {
      floor = 0x2a3a5a;
      for (let k = 0; k < 4; k++) { const x = -5.6 + k * 2.2; box(1.6, 0.05, 12, 0xd8b080, x, 0.01, -2.5); for (let p = 0; p < 10; p++) { const r = Math.floor((Math.sqrt(8 * p + 1) - 1) / 2), c = p - r * (r + 1) / 2; cyl(0.06, 0.38, 0xffffff, x + (c - r / 2) * 0.22, 0.05, -8 - r * 0.2); } boxes.push([x - 0.8, -8.7, x + 0.8, 3.4]); }
      for (let k = 0; k < 3; k++) { const bx = -4.5 + k * 2.2; box(0.5, 0.6, 1.0, 0x5a5a60, bx, 0, 2.6, true); for (let q = 0; q < 3; q++) sph(0.13, PAL[k + q], bx, 0.72, 2.3 + q * 0.3); }   // ボールの置き場はレーンの間（入口をふさがない）
      bench(-3, 6.5, 6, 0xd84a3a);
      break;
    }
    case 'aquarium': case 'zoo': {
      floor = kind === 'aquarium' ? 0x1a2a4a : 0xb8c89a; wall = kind === 'aquarium' ? 0x0a1a2e : 0xeaf2e0;
      if (kind === 'aquarium') { for (const [x, z, w, ry] of [[-6.8, -3, 10, Math.PI / 2], [-2, -8.8, 8, 0]]) { const t = box(ry ? 0.3 : w, 2.8, ry ? w : 0.3, M(0x2a8ad8, { op: 0.75, e: 0x1a6ad8, ei: 0.6 }), x, 0.3, z); } for (let k = 0; k < 16; k++) { const f = sph(0.18, PAL[k % PAL.length], k < 8 ? -6.7 : -5 + (k - 8) * 1.4, 0.8 + rnd(k) * 1.8, k < 8 ? -7.5 + k * 1.2 : -8.7, 0.6, { e: PAL[k % PAL.length], ei: 0.3 }); f.scale.x = 0.25; } boxes.push([-7, -8.9, -6.4, 2], [-6, -9, 2, -8.6]); box(3, 2.4, 3, M(0x3a9ad8, { op: 0.6, e: 0x1a6ad8, ei: 0.5 }), 3, 0, -3.5, true); }
      else { for (let k = 0; k < 3; k++) poster(-5.5 + k * 3, 1.8, -8.9, 2.4, 1.8, [0x9a9aa8, 0xe8c050, 0x2a2a3a, 0xd8983a][k]); plant(-6, 3); plant(-6, 6); plant(5.8, -6); box(3, 0.6, 3, 0x6ac040, -3, 0, -4); sph(0.6, 0xf4f4f4, -3, 1.1, -4); sph(0.35, 0x1a1a1a, -3.3, 1.4, -3.7); }
      counter(-3, 3.5, 3, kind === 'aquarium' ? 0x2a4a7a : 0x6a8a3a);
      break;
    }
    case 'pool': {
      floor = 0xdcecf2; wall = 0xeaf6fa;
      box(9, 0.1, 9, M(0x3ab0e8, { op: 0.85, e: 0x1a8ad8, ei: 0.3 }), -2, 0.02, -3.5); for (let k = 1; k < 4; k++) box(0.06, 0.08, 9, 0xf2c21d, -6.5 + k * 2.25, 0.1, -3.5);
      boxes.push([-6.6, -8.1, 2.6, 1.1]);
      for (let k = 0; k < 3; k++) { const z = -6.5 + k * 2.2; box(0.9, 0.2, 1.9, 0x2a2a2e, 5, 0, z, true); box(0.62, 0.03, 1.6, 0x4a4a50, 5, 0.2, z); for (const sx of [-0.4, 0.4]) box(0.06, 1.2, 0.06, 0x8a8e94, 5 + sx, 0.2, z - 0.85); box(0.86, 0.06, 0.06, 0x8a8e94, 5, 1.0, z - 0.85); box(0.6, 0.3, 0.12, 0x1a1a1e, 5, 1.3, z - 0.85); box(0.4, 0.18, 0.02, M(0x3aff8a, { e: 0x3aff8a, ei: 0.8 }), 5, 1.36, z - 0.78); }   // ランニングマシン
      bench(-3, 3.5, 4, 0x3a8ad8);
      break;
    }
    case 'florist': {
      floor = 0xd8c8b0; wall = 0xf6fff4;
      for (let k = 0; k < 14; k++) { const x = -6 + (k % 7) * 1.0, z = -7 + Math.floor(k / 7) * 1.4; cyl(0.25, 0.5, 0x6a8ab0, x, 0, z, true); for (let q = 0; q < 6; q++) sph(0.1, [0xff6a8a, 0xffd23a, 0xff9f2d, 0xb07aff, 0xf4f4f0][(k + q) % 5], x - 0.12 + (q % 3) * 0.12, 0.65 + Math.floor(q / 3) * 0.12, z + (q % 2) * 0.1); }
      box(2.4, 0.9, 1.2, 0x8a6a4a, -3, 0, 1.5, true); for (let k = 0; k < 6; k++) plant(-5.8 + k * 0.9, 6.8, 0.6);
      break;
    }
    case 'sento': {
      floor = 0xc8d8e0; wall = 0xeaf2f6;
      for (let k = 0; k < 10; k++) box(0.6, 1.8, 0.5, 0xc8a070, -6 + k * 0.62, 0, -8.6, k === 0);
      boxes.push([-6.4, -8.9, 0, -8.3]);
      box(5, 0.5, 3, 0x9ab8c8, -3, 0, -3, true); box(4.8, 0.05, 2.8, M(0x6ac8ff, { op: 0.7, e: 0x3a8ad8, ei: 0.3 }), -3, 0.45, -3);
      bench(-3, 2, 4, 0x8a6a4a); bench(-3, 4, 4, 0x8a6a4a);
      // 富士山の絵
      box(4, 2, 0.05, M(0x8ac8f0), 1.5, 1.9, -8.9); const fj = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.2, 3), M(0x5a7aa8)); fj.position.set(1.5, 2.6, -8.85); fj.scale.z = 0.05; g.add(fj); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.4, 3), M(0xffffff)); cap.position.set(1.5, 3.02, -8.82); cap.scale.z = 0.05; g.add(cap);
      break;
    }
    case 'recycle': default: {
      floor = 0xc8c0b0;
      for (const x of [-4.5, -1.6]) shelf(x, -3, 7, 1.8, 1.2, 0x8a7a6a, 'z', true, 6);
      for (let k = 0; k < 4; k++) { box(1.0, 0.9, 0.8, [0x8a5a3a, 0x3a6ab0, 0xc8a070, 0x6a6a70][k], 2 + (k % 2) * 1.6, 0, -6 + Math.floor(k / 2) * 1.6, true); }
      plant(-6.2, 7.4);
    }
  }
  return { g, boxes, floor, wall, seats };
}
