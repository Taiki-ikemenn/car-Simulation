// 3D モデル：車・自転車・キャラクター（プレイヤー / ゆるふわNPC）・テントなど
import * as THREE from 'three';

// ---------- 共通 ----------
const matCache = new Map();
export function mat(color, opt = {}) {
  const key = color + JSON.stringify(opt);
  if (matCache.has(key)) return matCache.get(key);
  const m = opt.physical ? new THREE.MeshPhysicalMaterial({ color, ...opt.p }) : new THREE.MeshStandardMaterial({ color, roughness: opt.r ?? 0.7, metalness: opt.m ?? 0, emissive: opt.e ?? 0x000000, emissiveIntensity: opt.ei ?? 1, transparent: !!opt.t, opacity: opt.o ?? 1, side: opt.side ?? THREE.FrontSide, flatShading: !!opt.flat });
  matCache.set(key, m);
  return m;
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// 同じマテリアルのメッシュを1つにまとめる（描画を軽くする）
export function concatGeos(list) {
  const names = ['position', 'normal', 'uv'].filter(n => list.every(g => g.attributes[n]));
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const size = list[0].attributes[n].itemSize; let len = 0; for (const g of list) len += g.attributes[n].count * size;
    const arr = new Float32Array(len); let o = 0;
    for (const g of list) { const a = g.attributes[n].array; arr.set(a, o); o += a.length; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}
export function mergeGroup(group, keep = () => false) {
  const byMat = new Map(), remove = [];
  for (const c of group.children) {
    if (!c.isMesh || keep(c) || Array.isArray(c.material) || (c.material.transparent && c.material.map) || Object.keys(c.userData).length) continue;
    c.updateMatrix();
    const g = (c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone()); g.applyMatrix4(c.matrix);
    if (!byMat.has(c.material)) byMat.set(c.material, { list: [], cast: c.castShadow });
    byMat.get(c.material).list.push(g); remove.push(c);
  }
  if (remove.length < 2) return group;
  for (const c of remove) group.remove(c);
  for (const [m, { list, cast }] of byMat) { const mesh = new THREE.Mesh(list.length === 1 ? list[0] : concatGeos(list), m); mesh.castShadow = cast; mesh.receiveShadow = false; group.add(mesh); list.forEach(g => g !== mesh.geometry && g.dispose()); }
  return group;
}
function mesh(geo, m, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (parent) parent.add(o); return o; }

let shadowTex = null, shadowMat = null;
export function blobShadow(w, d) {
  if (!shadowTex) { shadowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,0.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1;
  return m;
}

// ---------- 車 ----------
// x: 後ろ(0)〜前(1) の割合, y: 高さ(m)
const CAR_SHAPES = {
  kei:      {L:3.4, W:1.48, H:1.66, gc:0.17, wr:0.29, wf:0.80, wbk:0.18, body:[[0,0.42],[0.01,0.92],[0.05,0.98],[0.82,0.98],[0.97,0.86],[1,0.62],[1,0.36]], cab:[[0.03,0.98],[0.08,1.62],[0.78,1.64],[0.88,0.98]], bev:0.12},
  compact:  {L:4.0, W:1.70, H:1.50, gc:0.16, wr:0.31, wf:0.82, wbk:0.17, body:[[0,0.45],[0.01,0.95],[0.06,1.0],[0.70,0.98],[0.95,0.82],[1,0.62],[1,0.36]], cab:[[0.04,1.0],[0.14,1.47],[0.6,1.5],[0.74,0.98]], bev:0.1},
  sedan:    {L:4.7, W:1.80, H:1.45, gc:0.15, wr:0.32, wf:0.80, wbk:0.18, body:[[0,0.45],[0.01,0.88],[0.12,0.95],[0.70,0.92],[0.95,0.80],[1,0.60],[1,0.36]], cab:[[0.16,0.94],[0.30,1.43],[0.58,1.45],[0.73,0.92]], bev:0.09},
  minivan:  {L:4.8, W:1.80, H:1.86, gc:0.17, wr:0.33, wf:0.83, wbk:0.16, body:[[0,0.45],[0.01,1.02],[0.04,1.06],[0.80,1.04],[0.96,0.88],[1,0.64],[1,0.36]], cab:[[0.03,1.06],[0.05,1.82],[0.70,1.84],[0.84,1.04]], bev:0.1},
  suv:      {L:4.6, W:1.88, H:1.74, gc:0.24, wr:0.39, wf:0.80, wbk:0.18, body:[[0,0.55],[0.01,1.08],[0.05,1.12],[0.74,1.10],[0.95,1.0],[1,0.75],[1,0.45]], cab:[[0.05,1.12],[0.09,1.70],[0.66,1.72],[0.78,1.10]], bev:0.1},
  ev:       {L:4.6, W:1.86, H:1.52, gc:0.15, wr:0.34, wf:0.81, wbk:0.18, body:[[0,0.48],[0.01,0.92],[0.08,0.97],[0.72,0.92],[0.96,0.74],[1,0.56],[1,0.36]], cab:[[0.06,0.97],[0.30,1.50],[0.55,1.52],[0.75,0.92]], bev:0.12},
  sports:   {L:4.4, W:1.86, H:1.25, gc:0.12, wr:0.33, wf:0.80, wbk:0.17, body:[[0,0.42],[0.01,0.80],[0.10,0.84],[0.62,0.78],[0.96,0.58],[1,0.44],[1,0.30]], cab:[[0.18,0.84],[0.36,1.23],[0.52,1.25],[0.68,0.78]], bev:0.1},
  van:      {L:4.7, W:1.70, H:1.98, gc:0.17, wr:0.31, wf:0.86, wbk:0.15, body:[[0,0.45],[0,1.06],[0.02,1.10],[0.86,1.08],[0.98,0.92],[1,0.62],[1,0.36]], cab:[[0.01,1.10],[0.02,1.95],[0.84,1.97],[0.91,1.08]], bev:0.08},
  luxury:   {L:5.2, W:1.90, H:1.48, gc:0.15, wr:0.35, wf:0.79, wbk:0.17, body:[[0,0.48],[0.01,0.92],[0.12,0.98],[0.68,0.96],[0.96,0.84],[1,0.64],[1,0.38]], cab:[[0.17,0.98],[0.31,1.46],[0.57,1.48],[0.71,0.96]], bev:0.09},
  super:    {L:4.5, W:2.0, H:1.13, gc:0.10, wr:0.34, wf:0.80, wbk:0.16, body:[[0,0.40],[0.01,0.86],[0.18,0.88],[0.50,0.82],[0.97,0.42],[1,0.34],[1,0.26]], cab:[[0.24,0.88],[0.40,1.12],[0.54,1.13],[0.74,0.70]], bev:0.12},
  kei_truck:{L:3.4, W:1.48, H:1.78, gc:0.20, wr:0.29, wf:0.84, wbk:0.20, body:[[0,0.48],[0,0.62],[0.62,0.62],[0.64,1.02],[0.96,1.0],[1,0.80],[1,0.40]], cab:[[0.66,1.02],[0.68,1.74],[0.94,1.76],[0.98,1.0]], bev:0.06, bed:true},
};
function chaikin(pts, it = 2) {
  for (let k = 0; k < it; k++) {
    const o = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    o.push(pts[pts.length - 1]); pts = o;
  }
  return pts;
}
function extrudeSide(pts, depth, bev, arches) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  if (arches) {
    // 下辺（前→後ろ）にホイールアーチをくり抜く
    const [y0, list] = arches;
    for (const [cx, r] of list) { sh.lineTo(cx + r, y0); sh.absarc(cx, Math.max(y0, r * 0.82), r, 0, Math.PI, false); sh.lineTo(cx - r, y0); }
    sh.lineTo(pts[0][0], y0);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(depth - bev * 2) / 2);
  return g;
}
const plateTexCache = {};
function plateTex(num) {
  if (plateTexCache[num]) return plateTexCache[num];
  return plateTexCache[num] = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#f4f4ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a7a3a'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#1f6a32'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('越谷 500', w / 2 + 20, 40);
    g.font = 'bold 26px sans-serif'; g.fillText('さ', 30, 98); g.font = 'bold 62px sans-serif'; g.fillText(num, w / 2 + 16, 108);
  });
}
const tireGeo = new THREE.CylinderGeometry(1, 1, 1, 22); tireGeo.rotateZ(Math.PI / 2); tireGeo.userData.shared = true;
const rimGeo = new THREE.CylinderGeometry(1, 1, 1, 18); rimGeo.rotateZ(Math.PI / 2); rimGeo.userData.shared = true;

export function buildCar(type, color = 0xd22f2f, opts = {}) {
  if (type === 'bicycle') return buildBicycle(color);
  const S = CAR_SHAPES[type] || CAR_SHAPES.compact;
  const g = new THREE.Group();
  const paint = opts.simple ? mat(color, { r: 0.35, m: 0.4 }) : new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const glass = opts.simple ? mat(0x0d151c, { r: 0.08, m: 0.9 }) : new THREE.MeshStandardMaterial({ color: 0x0d151c, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.92 });
  const trim = mat(0x18181b, { r: 0.6 });
  const chrome = mat(0xd8dde2, { r: 0.18, m: 1 });
  const rubber = mat(0x141414, { r: 0.9 });
  const { L, W, H, wr } = S;
  const toM = p => [p[0] * L, p[1]];
  // ボディ（下側）：上のライン → 前の下 → ホイールアーチ → 後ろ
  const top = chaikin(S.body.map(toM), 2);
  const xf = S.wf * L, xb = S.wbk * L;
  const body = extrudeSide(top, W, S.bev, [S.gc, [[xf, wr + 0.06], [xb, wr + 0.06]]]);
  body.rotateY(-Math.PI / 2); body.translate(0, 0, -L / 2);
  const bm = new THREE.Mesh(body, paint); g.add(bm);
  // キャビン（ガラス）
  const cab = chaikin(S.cab.map(toM), 1);
  const cabG = extrudeSide([...cab, cab[0]], W - 0.16, 0.06);
  cabG.rotateY(-Math.PI / 2); cabG.translate(0, 0, -L / 2);
  g.add(new THREE.Mesh(cabG, glass));
  // 屋根
  const c1 = S.cab[1], c2 = S.cab[2];
  const roofLen = (c2[0] - c1[0]) * L - 0.1, roofZ = ((c1[0] + c2[0]) / 2) * L - L / 2;
  const roof = mesh(box(W - 0.2, 0.06, roofLen), paint, 0, Math.max(c1[1], c2[1]) + 0.005, roofZ, g);
  roof.geometry = new THREE.BoxGeometry(W - 0.22, 0.07, roofLen);
  // ピラー（左右）
  const pillars = [[S.cab[0], S.cab[1]], [S.cab[3], S.cab[2]]];
  for (const side of [-1, 1]) {
    for (const [a, b] of pillars) {
      const ax = a[0] * L - L / 2, bx = b[0] * L - L / 2, len = Math.hypot(bx - ax, b[1] - a[1]);
      const p = mesh(box(0.05, len, 0.09), paint, side * (W / 2 - 0.1), (a[1] + b[1]) / 2, (ax + bx) / 2, g);
      p.rotation.x = Math.atan2(bx - ax, b[1] - a[1]);
    }
    const bmid = ((S.cab[0][0] + S.cab[3][0]) / 2) * L - L / 2;
    mesh(box(0.05, (c1[1] - S.cab[0][1]) * 0.98, 0.08), paint, side * (W / 2 - 0.1), (S.cab[0][1] + c1[1]) / 2, bmid, g);
    // ミラー
    const mz = S.cab[3][0] * L - L / 2 - 0.15;
    mesh(box(0.18, 0.12, 0.08), paint, side * (W / 2 + 0.06), S.cab[3][1] + 0.08, mz, g);
    // ドアハンドル・サイドモール
    mesh(box(0.02, 0.03, 0.16), chrome, side * (W / 2 + 0.005), S.cab[0][1] - 0.12, bmid + 0.3, g);
    mesh(box(0.02, 0.05, L * 0.55), trim, side * (W / 2 + 0.002), S.gc + 0.3, (xf + xb) / 2 - L / 2, g);
  }
  const fz = L / 2, rz = -L / 2;
  const noseY = S.body[S.body.length - 2][1], tailY = S.body[1][1];
  // フロント：グリル・ライト・バンパー
  mesh(box(W * 0.5, 0.16, 0.05), trim, 0, Math.max(S.gc + 0.25, noseY * 0.62), fz + 0.01, g);
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d8, emissiveIntensity: 0.25, roughness: 0.1 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x8a0a0a, emissive: 0xff1a1a, emissiveIntensity: 0.4, roughness: 0.3 });
  const hl = [], tl = [], ind = {};
  for (const side of [-1, 1]) {
    hl.push(mesh(box(0.34, 0.11, 0.06), head, side * (W / 2 - 0.3), Math.max(S.gc + 0.32, noseY * 0.86), fz - 0.01, g));
    tl.push(mesh(box(0.3, 0.12, 0.06), tail, side * (W / 2 - 0.25), Math.max(S.gc + 0.4, tailY * 0.85), rz + 0.01, g));
    const indM = opts.simple ? mat(0xffa000, { e: 0xff8000, ei: 0.3 }) : (side < 0 ? (ind.R ||= new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff8000, emissiveIntensity: 0.15 })) : (ind.L ||= new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff8000, emissiveIntensity: 0.15 })));
    if (!opts.simple) mesh(box(0.1, 0.05, 0.05), indM, side * (W / 2 - 0.12), Math.max(S.gc + 0.3, tailY * 0.72), rz + 0.0, g);
    mesh(box(0.12, 0.06, 0.06), indM, side * (W / 2 - 0.12), Math.max(S.gc + 0.25, noseY * 0.62), fz - 0.0, g);
  }
  mesh(box(W - 0.1, 0.16, 0.08), trim, 0, S.gc + 0.12, fz - 0.04, g);
  mesh(box(W - 0.1, 0.16, 0.08), trim, 0, S.gc + 0.12, rz + 0.04, g);
  // ナンバープレート
  const num = opts.plate || ['12-34', '56-78', '24-68', '39-21', '80-15', '47-03'][Math.floor(Math.random() * 6)];
  const pm = new THREE.MeshStandardMaterial({ map: plateTex(num), roughness: 0.5 });
  mesh(new THREE.PlaneGeometry(0.33, 0.165), pm, 0, S.gc + 0.3, fz + 0.03, g);
  const rp = mesh(new THREE.PlaneGeometry(0.33, 0.165), pm, 0, Math.max(S.gc + 0.36, tailY * 0.6), rz - 0.03, g); rp.rotation.y = Math.PI;
  // 軽トラの荷台
  if (S.bed) {
    const bedL = L * 0.6;
    for (const side of [-1, 1]) mesh(box(0.05, 0.36, bedL), paint, side * (W / 2 - 0.03), 0.8, -L / 2 + bedL / 2 + 0.02, g);
    mesh(box(W, 0.36, 0.05), paint, 0, 0.8, -L / 2 + 0.03, g);
    mesh(box(W - 0.1, 0.04, bedL), trim, 0, 0.63, -L / 2 + bedL / 2, g);
  }
  // スーパーカー・スポーツのリアウィング
  if (type === 'super' || type === 'sports') {
    mesh(box(W * 0.85, 0.04, 0.3), trim, 0, tailY + 0.25, rz + 0.25, g);
    for (const side of [-1, 1]) mesh(box(0.04, 0.24, 0.12), trim, side * W * 0.3, tailY + 0.12, rz + 0.28, g);
  }
  if (type === 'suv' || type === 'minivan' || type === 'van') for (const side of [-1, 1]) mesh(box(0.04, 0.04, L * 0.45), chrome, side * (W / 2 - 0.25), H + 0.03, -0.1, g);
  // タイヤ
  const wheels = [], steer = [], rimM = chrome.clone();
  const tw = 0.22 + (type === 'super' || type === 'sports' ? 0.06 : 0);
  for (const [zz, front] of [[xf - L / 2, true], [xb - L / 2, false]]) for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * (W / 2 - tw / 2 - 0.02), wr, zz); g.add(pivot);
    const wheel = new THREE.Group(); pivot.add(wheel);
    const t = new THREE.Mesh(tireGeo, rubber); t.scale.set(tw, wr, wr); wheel.add(t);
    const rim = new THREE.Mesh(rimGeo, rimM); rim.scale.set(tw + 0.01, wr * 0.62, wr * 0.62); wheel.add(rim);
    const WD = { kei: [4, 0.07], compact: [5, 0.06], sedan: [5, 0.05], minivan: [6, 0.05], suv: [6, 0.08], ev: [0, 0], sports: [10, 0.025], van: [-1, 0], luxury: [12, 0.025], super: [7, 0.035], kei_truck: [-1, 0] }[type] || [5, 0.06];
    if (WD[0] < 0) rim.material = mat(0x2a2a2e, { r: 0.5, m: 0.5 });
    if (WD[0] === 0) mesh(new THREE.CylinderGeometry(wr * 0.6, wr * 0.6, 0.02, 20).rotateZ(Math.PI / 2), mat(0xe8ecf0, { r: 0.25, m: 0.6 }), side * (tw / 2 + 0.008), 0, 0, wheel);
    if (!opts.simple && WD[0] > 0) for (let k = 0; k < WD[0]; k++) { const sp = mesh(box(0.03, wr * 1.1, WD[1]), mat(type === 'sports' || type === 'super' ? 0x3a3a40 : 0x9aa0a8, { r: 0.3, m: 0.8 }), side * (tw / 2 + 0.006), 0, 0, wheel); sp.rotation.x = k / WD[0] * Math.PI; }
    mesh(new THREE.CylinderGeometry(wr * 0.15, wr * 0.15, tw + 0.03, 10).rotateZ(Math.PI / 2), mat(0x333338, { m: 0.8, r: 0.3 }), 0, 0, 0, wheel);
    wheels.push(wheel); if (front) steer.push(pivot);
  }
  // 室内（シートとハンドル）
  const seatM = mat(0x2b2b30, { r: 0.9 }), seatZ = (S.cab[0][0] + S.cab[3][0]) / 2 * L - L / 2;
  if (opts.simple) mesh(box(W - 0.4, 0.5, 0.5), seatM, 0, S.cab[0][1] - 0.1, seatZ - 0.2, g);
  else {
    for (const sx of [-1, 1]) { mesh(box(0.48, 0.12, 0.5), seatM, sx * W * 0.22, S.cab[0][1] - 0.25, seatZ + 0.1, g); const bk = mesh(box(0.48, 0.6, 0.12), seatM, sx * W * 0.22, S.cab[0][1] + 0.08, seatZ - 0.18, g); bk.rotation.x = -0.15; mesh(box(0.26, 0.16, 0.1), seatM, sx * W * 0.22, S.cab[0][1] + 0.47, seatZ - 0.24, g); }
    mesh(box(W - 0.3, 0.22, 0.35), mat(0x1e1e22, { r: 0.7 }), 0, S.cab[3][1] - 0.02, S.cab[3][0] * L - L / 2 - 0.3, g);
    mesh(box(0.3, 0.12, 0.02), mat(0x101418, { e: 0x2a6aff, ei: 0.5 }), W * 0.05, S.cab[3][1] + 0.08, S.cab[3][0] * L - L / 2 - 0.47, g);
    const belt = S.cab[0][1], beltZ0 = S.cab[0][0] * L - L / 2, beltZ1 = S.cab[3][0] * L - L / 2;
    for (const sx of [-1, 1]) {
      mesh(box(0.025, 0.035, beltZ1 - beltZ0), trim, sx * (W / 2 - 0.035), belt + 0.01, (beltZ0 + beltZ1) / 2, g);
      const bmid = (beltZ0 + beltZ1) / 2;
      for (const zz of [bmid - 0.02, beltZ1 - 0.12]) mesh(box(0.012, belt - S.gc - 0.3, 0.012), trim, sx * (W / 2 + 0.002), (belt + S.gc + 0.3) / 2, zz, g);
    }
  }
  const sw = mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), trim, -W * 0.22, S.cab[3][1] + 0.12, S.cab[3][0] * L - L / 2 - 0.45, g); sw.rotation.x = -0.4;
  const sh = blobShadow(W * 1.5, L * 1.25); g.add(sh);
  g.traverse(o => { if (o.isMesh && o !== sh) { o.castShadow = !opts.simple; } });
  g.userData = { type, wheels, steer, head, tail, hl, tl, ind, dims: { L, W, H, wr, wb: xf - xb, gc: S.gc }, paint, rimM, glassMat: opts.simple ? null : glass };
  mergeGroup(g); wheels.forEach(w => mergeGroup(w));
  return g;
}

export function buildBicycle(color = 0x2f8fd8) {
  const g = new THREE.Group();
  const frame = mat(color, { r: 0.35, m: 0.5 });
  const dark = mat(0x1a1a1a, { r: 0.8 });
  const steel = mat(0xc8ccd0, { m: 1, r: 0.25 });
  const wheels = [], steer = [];
  const R = 0.33;
  for (const [z, front] of [[0.52, true], [-0.52, false]]) {
    const pivot = new THREE.Group(); pivot.position.set(0, R, z); g.add(pivot);
    const w = new THREE.Group(); pivot.add(w);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 8, 28), dark); tire.rotation.y = Math.PI / 2; w.add(tire);
    for (let k = 0; k < 6; k++) { const s = mesh(box(0.008, R * 2, 0.008), steel, 0, 0, 0, w); s.rotation.x = k / 6 * Math.PI; }
    wheels.push(w); if (front) steer.push(pivot);
  }
  const tube = (x0, y0, z0, x1, y1, z1, m = frame, r = 0.022) => {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), len = a.distanceTo(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m);
    c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(c);
  };
  tube(0, R, -0.52, 0, 0.62, -0.12); tube(0, 0.62, -0.12, 0, 0.36, 0.05); tube(0, 0.36, 0.05, 0, R, -0.52);
  tube(0, 0.36, 0.05, 0, 0.8, 0.42); tube(0, R, 0.52, 0, 0.92, 0.44, steel);
  tube(-0.28, 0.95, 0.42, 0.28, 0.95, 0.42, steel, 0.015);
  mesh(box(0.2, 0.06, 0.26), dark, 0, 0.72, -0.14, g);
  const basket = mesh(box(0.34, 0.22, 0.26), mat(0xb8bcc0, { m: 0.6, r: 0.4, t: true, o: 0.85 }), 0, 0.88, 0.66, g);
  g.add(blobShadow(0.8, 1.8));
  g.userData = { type: 'bicycle', wheels, steer, hl: [], tl: [], dims: { L: 1.7, W: 0.6, H: 1.1, wr: R, wb: 1.04 } };
  return g;
}

// ---------- キャラクター ----------
const sph = (r, ws = 18, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
const SPECIES = {
  usagi:  { body: 0xfff4f2, inner: 0xf9b8c8, ears: 'long' },
  kuma:   { body: 0xb98a5e, inner: 0xe8c9a6, ears: 'round' },
  neko:   { body: 0xf2c48a, inner: 0xf9b8c8, ears: 'tri' },
  inu:    { body: 0xf4e3c4, inner: 0x9a6a44, ears: 'flop' },
  hiyoko: { body: 0xffe066, inner: 0xff9f2d, ears: 'none', beak: true },
  pengin: { body: 0x2e3a4f, inner: 0xffffff, ears: 'none', beak: true, belly: true },
  panda:  { body: 0xffffff, inner: 0x222222, ears: 'round', patches: true },
  kitsune:{ body: 0xf08a3a, inner: 0xffffff, ears: 'tri', tail: 'big' },
  hitsuji:{ body: 0xfdfaf0, inner: 0x6a5a4a, ears: 'flop', fluffy: true },
  risu:   { body: 0xc07a3a, inner: 0xf6dcb8, ears: 'tri', tail: 'big' },
  tanuki: { body: 0x8a6a4a, inner: 0x3a2a1e, ears: 'round', mask: true },
  koala:  { body: 0xa8adb5, inner: 0xe8e8ec, ears: 'big', nose: true },
};
export function buildCritter(kind = 'usagi', accent = 0xff9f2d, seed = 0) {
  const sp = SPECIES[kind] || SPECIES.usagi;
  const g = new THREE.Group();
  const bodyM = mat(sp.body, { r: 0.85 }), innerM = mat(sp.inner, { r: 0.85 });
  const eyeM = mat(0x16161a, { r: 0.2 }), whiteM = mat(0xffffff, { e: 0xffffff, ei: 0.3 }), cheekM = mat(0xff8fa8, { r: 0.9, t: true, o: 0.75 });
  const root = new THREE.Group(); g.add(root);
  const eyes = [];
  // からだ
  const body = mesh(sph(0.3), bodyM, 0, 0.42, 0, root); body.scale.set(1, 1.05, 0.92);
  if (sp.belly || kind === 'panda' || kind === 'usagi') { const b = mesh(sph(0.22), sp.belly ? innerM : mat(0xffffff, { r: 0.9 }), 0, 0.4, 0.1, root); b.scale.set(1, 1.1, 0.7); }
  // 服（アクセントカラーのスカーフ / ポンチョ）
  const scarf = mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), mat(accent, { r: 0.7 }), 0, 0.64, 0, root); scarf.rotation.x = Math.PI / 2;
  // あたま
  const head = new THREE.Group(); head.position.y = 0.95; root.add(head);
  const hd = mesh(sph(0.36, 24, 18), bodyM, 0, 0, 0, head); hd.scale.set(1.08, 0.96, 1);
  if (sp.fluffy) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; mesh(sph(0.12, 10, 8), bodyM, Math.cos(a) * 0.3, 0.22 + Math.sin(a * 2) * 0.03, Math.sin(a) * 0.22 - 0.05, head); }
  if (sp.patches || sp.mask) for (const s of [-1, 1]) { const p = mesh(sph(0.09, 12, 10), innerM, s * 0.13, 0.02, 0.29, head); p.scale.set(1.1, 1.3, 0.5); p.rotation.z = s * 0.4; }
  for (const s of [-1, 1]) {
    const e = mesh(sph(0.055, 12, 10), eyeM, s * 0.13, 0.02, 0.33, head); e.scale.set(1, 1.25, 0.6); e.userData.eye = 1; eyes.push(e);
    const h1 = mesh(sph(0.018, 8, 6), whiteM, s * 0.13 + 0.015, 0.05, 0.36, head); h1.userData.eye = 1; eyes.push(h1);
    const h2 = mesh(sph(0.009, 6, 4), whiteM, s * 0.13 - 0.017, 0.0, 0.358, head); h2.userData.eye = 1; eyes.push(h2);
    const c = mesh(new THREE.CircleGeometry(0.055, 14), cheekM, s * 0.22, -0.07, 0.31, head); c.rotation.y = s * 0.55;
  }
  if (sp.beak) { const bk = mesh(new THREE.ConeGeometry(0.06, 0.12, 10), mat(0xff9f2d), 0, -0.04, 0.38, head); bk.rotation.x = Math.PI / 2; }
  else if (sp.nose) { const n = mesh(sph(0.07, 12, 10), mat(0x2a2a2a), 0, -0.04, 0.35, head); n.scale.set(1, 1.3, 0.6); }
  else { mesh(sph(0.03, 8, 6), mat(0x3a2a2a), 0, -0.05, 0.355, head); const m = mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI), eyeM, 0, -0.1, 0.34, head); m.rotation.z = Math.PI; }
  // みみ
  for (const s of [-1, 1]) {
    if (sp.ears === 'long') { const e = mesh(new THREE.CapsuleGeometry(0.07, 0.34, 6, 10), bodyM, s * 0.14, 0.42, -0.02, head); e.rotation.z = -s * 0.18; const ei = mesh(new THREE.CapsuleGeometry(0.035, 0.26, 4, 8), innerM, s * 0.14, 0.42, 0.03, head); ei.rotation.z = -s * 0.18; }
    if (sp.ears === 'round' || sp.ears === 'big') { const r = sp.ears === 'big' ? 0.14 : 0.1; const e = mesh(sph(r, 12, 10), sp.patches ? innerM : bodyM, s * 0.27, 0.27, -0.02, head); e.scale.z = 0.5; if (!sp.patches) { const ei = mesh(sph(r * 0.55, 10, 8), innerM, s * 0.27, 0.27, 0.02, head); ei.scale.z = 0.4; } }
    if (sp.ears === 'tri') { const e = mesh(new THREE.ConeGeometry(0.11, 0.2, 4), bodyM, s * 0.21, 0.33, 0, head); e.rotation.z = -s * 0.3; e.scale.z = 0.5; const ei = mesh(new THREE.ConeGeometry(0.06, 0.12, 4), innerM, s * 0.21, 0.31, 0.04, head); ei.rotation.z = -s * 0.3; ei.scale.z = 0.4; }
    if (sp.ears === 'flop') { const e = mesh(sph(0.11, 12, 10), sp.fluffy ? innerM : innerM, s * 0.33, 0.04, -0.02, head); e.scale.set(0.5, 1.3, 0.8); e.rotation.z = s * 0.3; }
  }
  if (kind === 'hiyoko') mesh(new THREE.ConeGeometry(0.04, 0.12, 6), bodyM, 0, 0.38, 0, head);
  // うで・あし
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const ap = new THREE.Group(); ap.position.set(s * 0.27, 0.58, 0); root.add(ap);
    const a = mesh(new THREE.CapsuleGeometry(0.06, 0.16, 4, 8), bodyM, 0, -0.1, 0, ap); a.rotation.z = s * 0.35;
    arms.push(ap);
    const lp = new THREE.Group(); lp.position.set(s * 0.12, 0.2, 0); root.add(lp);
    mesh(new THREE.CapsuleGeometry(0.075, 0.08, 4, 8), bodyM, 0, -0.08, 0.02, lp);
    legs.push(lp);
  }
  // しっぽ
  if (sp.tail === 'big') { const t = mesh(new THREE.CapsuleGeometry(0.12, 0.3, 6, 10), bodyM, 0, 0.55, -0.32, root); t.rotation.x = -0.6; mesh(sph(0.1), innerM, 0, 0.78, -0.45, root); }
  else if (sp.ears !== 'none') mesh(sph(0.08, 10, 8), bodyM, 0, 0.32, -0.28, root);
  g.add(blobShadow(0.9, 0.9));
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  g.userData = { root, head, arms, legs, eyes, phase: seed * 10 };
  mergeGroup(root); mergeGroup(head);
  return g;
}

// プレイヤー（ちびキャラ）。outfit: {top, bottom, hat, shoes, style}
export function buildPlayer(outfit = {}) {
  const g = new THREE.Group();
  const skin = mat(0xffdcc0, { r: 0.8 }), hairM = mat(outfit.hair ?? 0x3a2a20, { r: 0.75 });
  const topM = mat(outfit.top ?? 0xff9f2d, { r: 0.8 }), botM = mat(outfit.bottom ?? 0x23345e, { r: 0.85 }), shoeM = mat(outfit.shoes ?? 0xf4f4f0, { r: 0.6 });
  const ts = outfit.style || 'basic', bs = outfit.bottomStyle || 'basic', hs = outfit.hatStyle || 'basic', ss = outfit.shoesStyle || 'basic';
  const tc = new THREE.Color(outfit.top ?? 0xff9f2d), dark = mat(tc.clone().multiplyScalar(0.72).getHex(), { r: 0.8 });
  const white = mat(0xf6f6f2, { r: 0.8 });
  const root = new THREE.Group(); g.add(root);
  const long = ts === 'coat';
  const peyes = [];
  if (ts !== 'border') { const hem = mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.05, 16), dark, 0, long ? 0.42 : 0.6, 0, root); hem.scale.z = 0.81; }
  const torso = mesh(new THREE.CapsuleGeometry(long ? 0.22 : 0.2, long ? 0.4 : 0.28, 6, 14), (ts === 'jacket' || ts === 'cardigan') ? white : topM, 0, long ? 0.72 : 0.78, 0, root); torso.scale.set(1.1, 1, 0.8);
  if (ts === 'hoodie') { const hood = mesh(new THREE.TorusGeometry(0.18, 0.07, 8, 16), topM, 0, 1.02, -0.06, root); hood.rotation.x = Math.PI / 2.3; mesh(box(0.2, 0.1, 0.04), topM, 0, 0.66, 0.16, root); }
  if (ts === 'shirt' || ts === 'polo') { for (const sx of [-1, 1]) { const c = mesh(box(0.12, 0.05, 0.1), ts === 'shirt' ? white : topM, sx * 0.07, 1.0, 0.11, root); c.rotation.z = sx * 0.5; } if (ts === 'shirt') for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(0.012, 6, 4), white, 0, 0.94 - k * 0.08, 0.175, root); }
  if (ts === 'sweater') { mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.06, 16), dark, 0, 0.58, 0, root).scale.z = 0.8; mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 14), dark, 0, 1.0, 0, root).rotation.x = Math.PI / 2; }
  if (ts === 'jacket' || ts === 'cardigan') { for (const sx of [-1, 1]) { const f = mesh(box(0.14, 0.42, 0.06), topM, sx * 0.13, 0.8, 0.13, root); f.rotation.y = sx * 0.25; } mesh(box(0.42, 0.4, 0.1), topM, 0, 0.8, -0.12, root); if (ts === 'jacket') for (const sx of [-1, 1]) { const l = mesh(box(0.05, 0.16, 0.03), dark, sx * 0.08, 0.94, 0.17, root); l.rotation.z = sx * 0.3; } else for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(0.014, 6, 4), dark, 0.07, 0.92 - k * 0.1, 0.17, root); }
  if (ts === 'coat') { mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.3, 16), topM, 0, 0.42, 0, root).scale.z = 0.8; for (let k = 0; k < 2; k++) for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.016, 6, 4), dark, sx * 0.06, 0.9 - k * 0.14, 0.18, root); mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 14), dark, 0, 1.0, 0, root).rotation.x = Math.PI / 2; }
  if (ts === 'border') for (let k = 0; k < 4; k++) { const b = mesh(new THREE.CylinderGeometry(0.223, 0.223, 0.035, 16), white, 0, 0.66 + k * 0.09, 0, root); b.scale.z = 0.81; }
  // ボトムス
  const skinM = mat(0xffdcc0, { r: 0.8 });
  const hips = mesh(box(0.38, 0.16, 0.26), botM, 0, 0.5, 0, root);
  if (bs === 'skirt') { const sk = mesh(new THREE.CylinderGeometry(0.19, 0.3, 0.3, 18), botM, 0, 0.4, 0, root); sk.scale.z = 0.85; }
  if (bs === 'jeans') { const belt = mesh(box(0.39, 0.03, 0.27), mat(0x3a2a1a), 0, 0.57, 0, root); }
  const head = new THREE.Group(); head.position.y = 1.32; root.add(head);
  const hd = mesh(sph(0.3, 24, 18), skin, 0, 0, 0, head); hd.scale.set(1, 1.02, 0.96);
  const hair = mesh(new THREE.SphereGeometry(0.315, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM, 0, 0.02, -0.02, head); hair.rotation.x = -0.25;
  mesh(box(0.42, 0.1, 0.12), hairM, 0, 0.16, 0.2, head).rotation.x = 0.3;
  const hst = outfit.hairStyle || 'short';
  if (hst === 'long') { mesh(box(0.5, 0.5, 0.14), hairM, 0, -0.14, -0.2, head); for (const s of [-1, 1]) mesh(box(0.1, 0.42, 0.24), hairM, s * 0.27, -0.1, -0.04, head); }
  else if (hst === 'bob') { for (const s of [-1, 1]) mesh(box(0.12, 0.26, 0.3), hairM, s * 0.27, -0.02, -0.03, head); mesh(box(0.5, 0.26, 0.14), hairM, 0, -0.04, -0.22, head); }
  else if (hst === 'bun') mesh(sph(0.12, 14, 10), hairM, 0, 0.27, -0.16, head);
  else if (hst === 'twin') { for (const s of [-1, 1]) { const t = mesh(sph(0.11, 12, 10), hairM, s * 0.32, 0.02, -0.1, head); t.scale.set(0.8, 1.5, 0.8); } }
  else if (hst === 'pony') { const p = mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.4, 8), hairM, 0, -0.05, -0.32, head); p.rotation.x = 0.4; }
  else if (hst === 'spiky') { for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, c = mesh(new THREE.ConeGeometry(0.07, 0.2, 6), hairM, Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.14 - 0.03, head); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); } }
  for (const s of [-1, 1]) {
    const e = mesh(sph(0.045, 12, 10), mat(0x1c1c22, { r: 0.2 }), s * 0.11, 0.0, 0.27, head); e.userData.eye = 1; peyes.push(e); e.scale.set(1, 1.3, 0.6);
    const hl1 = mesh(sph(0.014, 8, 6), mat(0xffffff, { e: 0xffffff, ei: 0.3 }), s * 0.11 + 0.012, 0.025, 0.295, head); hl1.userData.eye = 1; peyes.push(hl1);
    const hl2 = mesh(sph(0.007, 6, 4), mat(0xffffff, { e: 0xffffff, ei: 0.3 }), s * 0.11 - 0.014, -0.012, 0.293, head); hl2.userData.eye = 1; peyes.push(hl2);
    const c = mesh(new THREE.CircleGeometry(0.045, 12), mat(0xff9fb0, { t: true, o: 0.7 }), s * 0.19, -0.07, 0.25, head); c.rotation.y = s * 0.6;
  }
  const mouth = mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), mat(0x7a3a2a), 0, -0.1, 0.28, head); mouth.rotation.z = Math.PI;
  if (outfit.hat != null) {
    const hm = mat(outfit.hat, { r: 0.75 });
    if (hs === 'beanie') { mesh(new THREE.SphereGeometry(0.325, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hm, 0, 0.06, 0, head); const band = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 20), mat(new THREE.Color(outfit.hat).multiplyScalar(0.8).getHex()), 0, 0.08, 0, head); mesh(new THREE.SphereGeometry(0.06, 8, 6), hm, 0, 0.38, 0, head); }
    else if (hs === 'hat') { mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.22, 20), hm, 0, 0.25, 0, head); mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.025, 24), hm, 0, 0.15, 0, head); mesh(new THREE.CylinderGeometry(0.292, 0.292, 0.05, 20), mat(0x2a2a2a), 0, 0.17, 0, head); }
    else if (hs === 'beret') { const b = mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.1, 22), hm, 0.04, 0.24, 0, head); b.rotation.z = -0.25; mesh(new THREE.SphereGeometry(0.025, 6, 4), hm, 0.02, 0.32, 0, head); }
    else if (hs === 'bucket') { mesh(new THREE.CylinderGeometry(0.25, 0.31, 0.2, 20), hm, 0, 0.22, 0, head); mesh(new THREE.CylinderGeometry(0.31, 0.42, 0.08, 22, 1, true), hm, 0, 0.1, 0, head).material.side = THREE.DoubleSide; }
    else { mesh(new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hm, 0, 0.08, 0, head); const brim = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16, 1, false, -Math.PI / 2, Math.PI), hm, 0, 0.08, 0.2, head); brim.rotation.x = 0.1; }
  }
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const ap = new THREE.Group(); ap.position.set(s * 0.27, 0.98, 0); root.add(ap);
    if (ts === 'tank') mesh(new THREE.CapsuleGeometry(0.06, 0.26, 4, 8), skinM, 0, -0.16, 0, ap);
    else if (ts === 'basic' || ts === 'border' || ts === 'polo') { mesh(new THREE.CapsuleGeometry(0.07, 0.08, 4, 8), topM, 0, -0.07, 0, ap); mesh(new THREE.CapsuleGeometry(0.058, 0.18, 4, 8), skinM, 0, -0.22, 0, ap); }
    else { mesh(new THREE.CapsuleGeometry(0.068, 0.26, 4, 8), topM, 0, -0.16, 0, ap); if (ts === 'sweater' || ts === 'coat') mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), dark, 0, -0.3, 0, ap); }
    mesh(sph(0.065, 10, 8), skin, 0, -0.36, 0, ap);
    arms.push(ap);
    const lp = new THREE.Group(); lp.position.set(s * 0.1, 0.46, 0); root.add(lp);
    if (bs === 'shorts') { mesh(new THREE.CapsuleGeometry(0.08, 0.08, 4, 8), botM, 0, -0.08, 0, lp); mesh(new THREE.CapsuleGeometry(0.06, 0.16, 4, 8), skinM, 0, -0.24, 0, lp); }
    else if (bs === 'skirt') mesh(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8), skinM, 0, -0.18, 0, lp);
    else { mesh(new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), botM, 0, -0.18, 0, lp); if (bs === 'jogger') mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), mat(new THREE.Color(outfit.bottom ?? 0x23345e).multiplyScalar(0.7).getHex()), 0, -0.31, 0, lp); if (bs === 'jeans') mesh(box(0.01, 0.26, 0.01), mat(0xd8b05a), s * 0.07, -0.18, 0.02, lp); }
    if (ss === 'boots') { mesh(box(0.14, 0.2, 0.2), shoeM, 0, -0.33, 0.02, lp); mesh(box(0.15, 0.03, 0.23), mat(0x2a2018), 0, -0.42, 0.03, lp); }
    else if (ss === 'sandal') { mesh(box(0.12, 0.025, 0.22), shoeM, 0, -0.415, 0.03, lp); mesh(box(0.12, 0.04, 0.05), skinM, 0, -0.38, 0.05, lp); mesh(box(0.125, 0.02, 0.02), shoeM, 0, -0.37, 0.06, lp); }
    else if (ss === 'loafer') { mesh(box(0.12, 0.07, 0.21), shoeM, 0, -0.385, 0.03, lp); mesh(box(0.125, 0.02, 0.22), mat(0x1a1a1a), 0, -0.42, 0.03, lp); }
    else { mesh(box(0.13, 0.08, 0.22), shoeM, 0, -0.38, 0.03, lp); mesh(box(0.135, 0.025, 0.225), white, 0, -0.415, 0.03, lp); }
    legs.push(lp);
  }
  g.add(blobShadow(0.8, 0.8));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { root, head, arms, legs, eyes: peyes, phase: 0 };
  mergeGroup(root); mergeGroup(head); arms.forEach(a => mergeGroup(a)); legs.forEach(l => mergeGroup(l));
  return g;
}
// 歩き・待機アニメーション（キャラ共通）
export function animateChar(g, speed, dt, extra = 0) {
  const u = g.userData; if (!u.root) return;
  u.phase += dt * (speed > 0.1 ? 4 + speed * 2.2 : 2);
  const sw = speed > 0.1 ? Math.min(1, speed / 3) : 0;
  const s = Math.sin(u.phase);
  u.legs[0].rotation.x = s * 0.7 * sw; u.legs[1].rotation.x = -s * 0.7 * sw;
  u.arms[0].rotation.x = -s * 0.6 * sw + extra; u.arms[1].rotation.x = s * 0.6 * sw + extra;
  u.root.position.y = Math.abs(Math.cos(u.phase)) * 0.05 * sw + (sw ? 0 : Math.sin(u.phase) * 0.01);
  u.root.rotation.z = s * 0.05 * sw;
  if (u.eyes && u.eyes.length) {
    if (u.blink === undefined) { u.blink = 1 + Math.random() * 4; u.eyes.forEach(e => e.userData.sy = e.scale.y); }
    u.blink -= dt;
    const closed = u.blink < 0.12;
    u.eyes.forEach(e => e.scale.y = closed ? e.userData.sy * 0.12 : e.userData.sy);
    if (u.blink < 0) u.blink = 2 + Math.random() * 4;
  }
  u.head.rotation.z = sw ? s * 0.05 : Math.sin(u.phase * 0.5) * 0.04;
  if (u.knees) u.knees.forEach((k, i) => k.rotation.x = Math.max(0, Math.sin(u.phase + (i ? Math.PI : 0) + 1.3)) * 1.0 * sw + 0.05);
  if (u.elbows) u.elbows.forEach(e => e.rotation.x = -0.25 - 0.35 * sw);
}

// 気分の吹き出し（スプライト）
const moodTex = {};
export function moodSprite(level) {
  const k = level;
  if (!moodTex[k]) moodTex[k] = canvasTex(64, 64, (g) => {
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.arc(32, 30, 24, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(26, 50); g.lineTo(32, 62); g.lineTo(38, 50); g.fill();
    g.strokeStyle = k === 2 ? '#ff8a2d' : k === 1 ? '#8a8f99' : '#5a7dd8'; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.arc(32, 30, 15, 0, Math.PI * 2); g.stroke();
    g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(26, 26, 2.2, 0, 7); g.arc(38, 26, 2.2, 0, 7); g.fill();
    g.beginPath();
    if (k === 2) g.arc(32, 31, 7, 0.2, Math.PI - 0.2); else if (k === 1) { g.moveTo(26, 36); g.lineTo(38, 36); } else g.arc(32, 41, 7, Math.PI + 0.3, -0.3);
    g.stroke();
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: moodTex[k], depthWrite: false }));
  s.scale.set(0.45, 0.45, 1);
  return s;
}
// 名前ラベル
export function labelSprite(text, color = '#ffffff', bg = 'rgba(20,20,24,0.72)') {
  const t = canvasTex(256, 64, (g, w, h) => {
    g.font = 'bold 30px sans-serif'; const tw = Math.min(240, g.measureText(text).width + 30);
    g.fillStyle = bg; const x = (w - tw) / 2; g.beginPath(); g.roundRect(x, 8, tw, 46, 23); g.fill();
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 32);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, depthTest: false }));
  s.scale.set(2.4, 0.6, 1); s.renderOrder = 10;
  return s;
}

// ---------- テント ----------
export function buildTent(color = 0xff9f2d) {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); shape.moveTo(-1.6, 0); shape.lineTo(0, 1.8); shape.lineTo(1.6, 0); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.2, bevelEnabled: false }); geo.translate(0, 0, -1.6);
  mesh(geo, mat(color, { r: 0.85, side: THREE.DoubleSide }), 0, 0, 0, g);
  const door = mesh(new THREE.PlaneGeometry(1.1, 1.3), mat(0x3a2a20, { r: 1 }), 0, 0.65, 1.62, g);
  mesh(box(3.6, 0.04, 3.8), mat(0x556b3a), 0, 0.02, 0, g);
  for (const s of [-1, 1]) { const r = mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.2), mat(0xdddddd), s * 2.1, 0.9, 1.9, g); r.rotation.z = s * 0.7; }
  return g;
}

// ---------- 手に持つもの ----------
// 戻り値の group は「手」の位置が原点。tool=true は前に向けて持つ長い道具
export function buildHeld(id, it) {
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner);
  const wood = mat(0x9a6a3a, { r: 0.8 }), metal = mat(0xb8bcc2, { m: 0.8, r: 0.3 });
  const M = (geo, m, x = 0, y = 0, z = 0) => mesh(geo, m, x, y, z, inner);
  const stick = (len, r = 0.018, m = wood) => M(new THREE.CylinderGeometry(r, r, len, 6), m, 0, len / 2 - 0.12, 0);
  let tool = true;
  switch (id) {
    case 'fishing_set': { M(new THREE.CylinderGeometry(0.006, 0.02, 1.9, 6), mat(0x2a2a2e, { r: 0.4 }), 0, 0.8, 0); const reel = M(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), metal, 0.05, 0.05, 0); reel.rotation.z = Math.PI / 2; M(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 8), mat(0x3a2a20), 0, -0.02, 0); break; }
    case 'umbrella': { stick(0.9, 0.012, metal); const c = M(new THREE.ConeGeometry(0.55, 0.32, 10, 1, true), mat(0xe8f4ff, { r: 0.2 }), 0, 0.92, 0); c.material.transparent = true; c.material.opacity = 0.75; c.material.side = THREE.DoubleSide; break; }
    case 'bugnet': { stick(1.2); const ring = M(new THREE.TorusGeometry(0.2, 0.012, 6, 20), metal, 0, 1.28, 0); const net = M(new THREE.ConeGeometry(0.2, 0.4, 14, 1, true), mat(0xf4f4f0, { t: true, o: 0.6, side: THREE.DoubleSide }), 0, 1.28, -0.2); net.rotation.x = -Math.PI / 2; break; }
    case 'hoe': { stick(1.15); M(new THREE.BoxGeometry(0.22, 0.05, 0.16), metal, 0, 1.05, 0.07); break; }
    case 'shovel': { stick(0.85); M(new THREE.BoxGeometry(0.2, 0.28, 0.025), metal, 0, 0.9, 0); M(new THREE.BoxGeometry(0.16, 0.03, 0.03), wood, 0, -0.1, 0); break; }
    case 'rake': { stick(0.6); M(new THREE.BoxGeometry(0.22, 0.03, 0.03), metal, 0, 0.5, 0); for (let k = 0; k < 6; k++) M(new THREE.BoxGeometry(0.012, 0.012, 0.08), metal, -0.1 + k * 0.04, 0.5, 0.04); break; }
    case 'umbrella': { tool = false; M(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), metal, 0, 0.45, 0); const d = M(new THREE.SphereGeometry(0.55, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf4f8ff, { t: true, o: 0.7, side: THREE.DoubleSide }), 0, 0.85, 0); break; }
    case 'can': tool = false; M(new THREE.CylinderGeometry(0.09, 0.1, 0.18, 14), mat(0x3aa85a, { r: 0.5 }), 0, -0.12, 0.05); { const sp = M(new THREE.CylinderGeometry(0.012, 0.02, 0.22, 6), mat(0x3aa85a), 0, -0.08, 0.2); sp.rotation.x = 1.0; } break;
    case 'bucket': tool = false; M(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 14, 1, true), mat(0x3a8ad8, { side: THREE.DoubleSide }), 0, -0.16, 0); break;
    case 'lantern': case 'sp_lantern': tool = false; M(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), mat(0xfff2c8, { e: 0xffd27a, ei: 1.5 }), 0, -0.12, 0); M(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), mat(0x2a2a2a), 0, -0.04, 0); break;
    default: {
      tool = false;
      const cat = it ? it.cat : '';
      if (cat === 'fish') { const f = M(new THREE.SphereGeometry(0.09, 10, 8), mat(0x7a9ab0, { m: 0.4, r: 0.3 }), 0, -0.1, 0.05); f.scale.set(0.5, 0.6, 1.8); M(new THREE.ConeGeometry(0.06, 0.08, 4), mat(0x7a9ab0), 0, -0.1, -0.13).rotation.x = Math.PI / 2; }
      else if (cat === 'bug') { const b = M(new THREE.SphereGeometry(0.05, 8, 6), mat(0x4a2a12), 0, -0.08, 0.05); b.scale.set(1, 0.6, 1.4); }
      else if (cat === 'clam') { const c = M(new THREE.SphereGeometry(0.05, 8, 6), mat(0xd8c8a8), 0, -0.08, 0.04); c.scale.set(1.2, 0.5, 1); }
      else if (it && it.ic === 'onigiri') { const o = M(new THREE.ConeGeometry(0.08, 0.12, 3), mat(0xffffff), 0, -0.1, 0.06); o.rotation.x = Math.PI / 2; o.rotation.y = Math.PI; M(new THREE.BoxGeometry(0.1, 0.05, 0.012), mat(0x1a2a1a), 0, -0.12, 0.13); }
      else if (it && (it.ic === 'bottle' || it.ic === 'coffee' || it.ic === 'drop')) { M(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 10), mat(it.ic === 'coffee' ? 0xc89a6a : 0x9ad8f0, { r: 0.2 }), 0, -0.1, 0.04); M(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), mat(0xffffff), 0, 0.0, 0.04); }
      else if (it && (it.ic === 'bento' || it.ic === 'bread' || it.ic === 'food')) M(new THREE.BoxGeometry(0.16, 0.05, 0.12), mat(it.ic === 'bento' ? 0x2a2a2a : 0xe8b26a), 0, -0.1, 0.05);
      else if (it && it.ic === 'apple') M(new THREE.SphereGeometry(0.06, 10, 8), mat(0xd83a3a), 0, -0.1, 0.05);
      else if (it && it.ic === 'book') M(new THREE.BoxGeometry(0.13, 0.18, 0.03), mat(0x3a6ac8), 0, -0.12, 0.05);
      else if (it && it.ic === 'flower') { M(new THREE.ConeGeometry(0.08, 0.2, 8), mat(0xf4f0e0), 0, -0.05, 0.05); M(new THREE.SphereGeometry(0.07, 8, 6), mat(0xff6a9a), 0, 0.08, 0.05); }
      else M(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat(0xff9f2d, { r: 0.6 }), 0, -0.1, 0.05);
    }
  }
  // 長い道具は前に向けて持つ
  if (tool) inner.rotation.x = 1.15;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- 人間のNPC（大人・子ども・お年寄り） ----------
export function buildHuman(seed = 1) {
  let t = seed * 9301 + 49297; const R = () => { t = (t * 9301 + 49297) % 233280; return t / 233280; };
  const age = R() < 0.16 ? 'child' : R() < 0.3 ? 'elder' : 'adult';
  const skins = [0xffe0c8, 0xf2cfa8, 0xd9a878, 0xb07a50], hairs = [0x1a1a1a, 0x3a2a20, 0x5a3a24, 0x8a6a3a, 0xc8a060];
  const skin = mat(skins[Math.floor(R() * skins.length)], { r: 0.8 });
  const hairC = age === 'elder' ? (R() < 0.5 ? 0xd8d8d8 : 0x9a9a9a) : hairs[Math.floor(R() * hairs.length)];
  const hair = mat(hairC, { r: 0.75 });
  const tops = [0xf4f4f0, 0x26262a, 0x23345e, 0xd83a3a, 0x7fbfff, 0xd9c4a0, 0x7a7a4a, 0x8a8a92, 0xf7a6c4, 0x2ab0b0, 0x7a1f2e, 0x3a6a3a];
  const top = mat(tops[Math.floor(R() * tops.length)], { r: 0.85 });
  const bot = mat([0x23345e, 0x26262a, 0x5a5a62, 0xd9c4a0, 0x3a4a6a][Math.floor(R() * 5)], { r: 0.85 });
  const shoe = mat([0x1a1a1a, 0x5a3a24, 0xf4f4f0][Math.floor(R() * 3)], { r: 0.6 });
  const skirt = R() < 0.3;
  const wide = 0.9 + R() * 0.35;
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  // 脚（もも→ひざ→すね）
  const legs = [], knees = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.09 * wide, 0.9, 0); root.add(hip);
    mesh(new THREE.CapsuleGeometry(0.07, 0.3, 4, 8), skirt ? skin : bot, 0, -0.21, 0, hip);
    const knee = new THREE.Group(); knee.position.y = -0.43; hip.add(knee);
    mesh(new THREE.CapsuleGeometry(0.055, 0.32, 4, 8), skirt ? skin : bot, 0, -0.2, 0, knee);
    mesh(box(0.1, 0.07, 0.22), shoe, 0, -0.43, 0.04, knee);
    legs.push(hip); knees.push(knee);
  }
  if (skirt) { const sk = mesh(new THREE.CylinderGeometry(0.15 * wide, 0.24 * wide, 0.42, 16), bot, 0, 0.78, 0, root); sk.scale.z = 0.8; }
  mesh(box(0.3 * wide, 0.16, 0.2), bot, 0, 0.93, 0, root);
  const torso = mesh(new THREE.CapsuleGeometry(0.16, 0.32, 6, 12), top, 0, 1.2, 0, root); torso.scale.set(wide * 1.05, 1, 0.68);
  mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8), skin, 0, 1.48, 0, root);
  // 腕（肩→ひじ→手）
  const arms = [], elbows = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.21 * wide, 1.4, 0); root.add(sh);
    mesh(new THREE.CapsuleGeometry(0.048, 0.22, 4, 8), top, 0, -0.14, 0, sh);
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    mesh(new THREE.CapsuleGeometry(0.042, 0.2, 4, 8), R() < 0.5 ? skin : top, 0, -0.12, 0, el);
    mesh(new THREE.SphereGeometry(0.045, 8, 6), skin, 0, -0.27, 0, el);
    arms.push(sh); elbows.push(el);
  }
  // 頭
  const head = new THREE.Group(); head.position.y = 1.64; root.add(head);
  const hd = mesh(new THREE.SphereGeometry(0.12, 18, 14), skin, 0, 0, 0, head); hd.scale.set(0.95, 1.1, 1);
  for (const sx of [-1, 1]) { mesh(new THREE.SphereGeometry(0.016, 6, 4), mat(0x1a1a1e), sx * 0.04, 0.01, 0.105, head); mesh(new THREE.SphereGeometry(0.022, 6, 4), skin, sx * 0.118, 0, 0, head); }
  mesh(new THREE.SphereGeometry(0.018, 6, 4), skin, 0, -0.03, 0.118, head);
  const hs = age === 'elder' && R() < 0.3 ? 'bald' : R() < 0.35 ? 'long' : R() < 0.5 ? 'bun' : 'short';
  if (hs !== 'bald') { const cap = mesh(new THREE.SphereGeometry(0.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, -0.01, head); cap.rotation.x = -0.2; }
  else mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 14, Math.PI), hair, 0, -0.01, -0.03, head).rotation.y = Math.PI;
  if (hs === 'long') mesh(box(0.22, 0.26, 0.06), hair, 0, -0.1, -0.09, head);
  if (hs === 'bun') mesh(new THREE.SphereGeometry(0.055, 10, 8), hair, 0, 0.1, -0.11, head);
  if (age === 'elder' && R() < 0.5) { for (const sx of [-1, 1]) mesh(new THREE.TorusGeometry(0.025, 0.004, 4, 12), mat(0x333333, { m: 0.6 }), sx * 0.04, 0.01, 0.12, head); }
  // 持ち物
  const acc = R();
  if (acc < 0.3) { const bag = mesh(box(0.08, 0.26, 0.3), mat([0x5a3a24, 0x26262a, 0xd83a3a, 0x7a7a4a][Math.floor(R() * 4)], { r: 0.6 }), 0.24 * wide, 0.98, 0, root); }
  else if (acc < 0.5) { const ph = mesh(box(0.04, 0.08, 0.01), mat(0x101418, { e: 0x3a6aff, ei: 0.4 }), 0, -0.3, 0.03, elbows[0]); }
  else if (acc < 0.6) { const ub = new THREE.Group(); ub.position.y = -0.28; elbows[1].add(ub); mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6), mat(0x888888), 0, 0.42, 0, ub); mesh(new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), mat([0x26262a, 0x2a6ad8, 0xe8e8f0][Math.floor(R() * 3)], { side: THREE.DoubleSide }), 0, 0.82, 0, ub); }
  else if (acc < 0.68 && age === 'adult') { const b = mesh(box(0.28, 0.2, 0.06), mat(0x1a1a1a, { r: 0.5 }), 0, -0.36, 0.02, elbows[1]); }
  if (age === 'elder') root.rotation.x = 0.07;
  g.scale.setScalar(age === 'child' ? 0.62 : age === 'elder' ? 0.95 : 0.97 + R() * 0.1);
  g.add(blobShadow(0.7, 0.7));
  mergeGroup(root); mergeGroup(head); arms.forEach(a => mergeGroup(a)); legs.forEach(l => mergeGroup(l)); knees.forEach(k => mergeGroup(k)); elbows.forEach(e => mergeGroup(e));
  g.userData = { root, head, arms, legs, knees, elbows, phase: seed, age, height: 1.75 * g.scale.x };
  return g;
}
