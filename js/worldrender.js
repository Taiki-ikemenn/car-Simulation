// ワールドの描画：チャンク読み込み・ビル・道路・水・空・昼夜
import * as THREE from 'three';
import * as G from './worldgen.js';
import { CHAINS } from './data.js';
import { canvasTex, mat, buildTent, buildCar, mergeGroup, concatGeos } from './models.js';

const { Z, L, P, N, hash } = G;
export const CH = 5;                 // 1 チャンク = 5x5 ブロック (500m)
const NC = N / CH;
const night = { value: 0 };          // 0=昼 1=夜（窓やネオンが光る）
export const nightUniform = night;

// ---------- 色 ----------
const COL = {
  asphalt: 0x575a61, asphalt2: 0x4e5156, walk: 0xb6b0a4, curb: 0x8d8a84, white: 0xeeeeea, yellow: 0xf0c02a,
  grass: 0x6aa84f, park: 0x62ad4a, plaza: 0x9c9a94, lotRes: 0x88a868, sand: 0xe8d7a8, wetsand: 0xb39f74,
  soil: 0x7a5a3a, field: 0x6f9a3a, paddy: 0x7aa86a, forest: 0x3f6b35, port: 0x8a8a86, camp: 0x7fb85a, dirt: 0xa08560, concrete: 0xa9a7a2,
};
const tmpC = new THREE.Color();

// ---------- 頂点カラーのジオメトリ ----------
class GB {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; }
  col(c, j = 0.04, seed = 0) { tmpC.setHex(c); if (j) { const k = 1 + (hash(this.v, seed, 3) - 0.5) * j; tmpC.r *= k; tmpC.g *= k; tmpC.b *= k; } return tmpC; }
  quad(x0, z0, x1, z1, y, c, j = 0.05) {
    const cc = this.col(c, j, x0 * 13 + z0 | 0), v = this.v;
    this.p.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    for (let k = 0; k < 4; k++) { this.n.push(0, 1, 0); this.c.push(cc.r, cc.g, cc.b); }
    this.i.push(v, v + 2, v + 1, v, v + 3, v + 2); this.v += 4;
  }
  // 斜めの四角（4点指定・上向き）
  quad4(pts, c) {
    const cc = this.col(c, 0.03), v = this.v;
    for (const [x, y, z] of pts) { this.p.push(x, y, z); this.n.push(0, 1, 0); this.c.push(cc.r, cc.g, cc.b); }
    // 上向きになるように三角形の向きをそろえる
    const [a, b, c2] = [pts[0], pts[1], pts[2]], ux = c2[0] - a[0], uz = c2[2] - a[2], vx = b[0] - a[0], vz = b[2] - a[2];
    if (uz * vx - ux * vz >= 0) this.i.push(v, v + 2, v + 1, v, v + 3, v + 2); else this.i.push(v, v + 1, v + 2, v, v + 2, v + 3);
    this.v += 4;
  }
  wall(ax, az, bx, bz, y0, y1, c) {
    const cc = this.col(c, 0.03), v = this.v;
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
    this.p.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
    for (let k = 0; k < 4; k++) { this.n.push(nx, 0, nz); this.c.push(cc.r, cc.g, cc.b); }
    this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

// ---------- 建物用マテリアル（窓をシェーダーで描く） ----------
function buildingMat(opt) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: opt.r ?? 0.8, metalness: opt.m ?? 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = night;
    sh.uniforms.uWin = { value: new THREE.Vector4(opt.ww, opt.wh, opt.fx, opt.fy) };
    sh.uniforms.uWinCol = { value: new THREE.Color(opt.wc) };
    sh.uniforms.uWinMix = { value: opt.mix };
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wpp = vec4(transformed, 1.0);
      vec3 wnn = objectNormal;
      #ifdef USE_INSTANCING
        wpp = instanceMatrix * wpp; wnn = mat3(instanceMatrix) * wnn;
      #endif
      vWP = (modelMatrix * wpp).xyz; vWN = normalize(mat3(modelMatrix) * wnn);`);
    sh.fragmentShader = 'uniform float uNight; uniform vec4 uWin; uniform vec3 uWinCol; uniform float uWinMix; varying vec3 vWP; varying vec3 vWN;\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float side = step(abs(vWN.y), 0.5);
      float hc = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
      vec2 cell = vec2(hc / uWin.x, (vWP.y - 0.6) / uWin.y);
      vec2 fw = fract(cell);
      float win = side * step(uWin.z, fw.x) * step(fw.x, 1.0 - uWin.z) * step(uWin.w, fw.y) * step(fw.y, 1.0 - uWin.w) * step(2.8, vWP.y);
      vec2 cid = floor(cell);
      float rnd = fract(sin(dot(cid + floor(vec2(vWP.x + vWP.z * 0.37, vWN.x * 3.0 + vWN.z * 7.0)), vec2(12.9898, 78.233))) * 43758.5453);
      diffuseColor.rgb = mix(diffuseColor.rgb, uWinCol * (0.75 + 0.35 * rnd), win * uWinMix);
      float inner = step(uWin.z + 0.05, fw.x) * step(fw.x, 1.0 - uWin.z - 0.05) * step(uWin.w + 0.07, fw.y) * step(fw.y, 1.0 - uWin.w - 0.07);
      diffuseColor.rgb *= 1.0 - win * (1.0 - inner) * 0.5 * uWinMix;
      float sill = side * step(uWin.z, fw.x) * step(fw.x, 1.0 - uWin.z) * step(uWin.w - 0.06, fw.y) * step(fw.y, uWin.w) * step(2.8, vWP.y);
      diffuseColor.rgb *= 1.0 + sill * 0.18;
      float roofEdge = step(0.5, vWN.y);
      diffuseColor.rgb *= 1.0 - roofEdge * 0.15;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lit = win * step(1.0 - uNight * 0.62, rnd) * uNight;
      totalEmissiveRadiance += lit * mix(vec3(1.0, 0.82, 0.52), vec3(0.85, 0.92, 1.0), step(0.8, rnd)) * 1.1;`);
  };
  m.customProgramCacheKey = () => 'bld' + opt.ww + opt.wh + opt.mix;
  return m;
}
const MATS = {};
function initMats() {
  MATS.glass = buildingMat({ ww: 1.6, wh: 3.6, fx: 0.04, fy: 0.08, wc: 0x9fc4e6, mix: 0.9, r: 0.25, m: 0.6 });
  MATS.office = buildingMat({ ww: 3.0, wh: 3.6, fx: 0.18, fy: 0.25, wc: 0x6f8aa6, mix: 0.85, r: 0.7 });
  MATS.apart = buildingMat({ ww: 3.4, wh: 2.9, fx: 0.2, fy: 0.3, wc: 0x6a7f96, mix: 0.8 });
  MATS.house = buildingMat({ ww: 2.8, wh: 3.0, fx: 0.3, fy: 0.32, wc: 0x5f7590, mix: 0.75 });
  MATS.ware = buildingMat({ ww: 12, wh: 6, fx: 0.4, fy: 0.42, wc: 0x7a8a96, mix: 0.4 });
  MATS.plain = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  MATS.roof = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true });
  MATS.trunk = new THREE.MeshLambertMaterial({ color: 0x6b4a2e });
  MATS.crown = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  MATS.lampPole = new THREE.MeshStandardMaterial({ color: 0x6d7076, roughness: 0.5, metalness: 0.6 });
  MATS.lampHead = new THREE.MeshStandardMaterial({ color: 0xeeeeee, emissive: 0xfff0c8, emissiveIntensity: 0 });
  MATS.neon = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.4 });
  MATS.vend = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.4 });
  MATS.ground = new THREE.MeshLambertMaterial({ vertexColors: true });
  MATS.front = new THREE.MeshStandardMaterial({ color: 0x9ab8cc, roughness: 0.1, metalness: 0.4, emissive: 0xfff0d0, emissiveIntensity: 0.1 });
  MATS.bush = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  MATS.beacon = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const pt = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  MATS.pool = new THREE.MeshBasicMaterial({ map: pt, color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  MATS.shopLight = new THREE.MeshBasicMaterial({ color: 0xfff6e6 });
  MATS.mark = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MATS.wire = new THREE.LineBasicMaterial({ color: 0x222222 });
  // 路面の矢印（L=1 S=2 R=4 の組み合わせ）・止まれの文字・止まれの標識
  const roadMat = map => new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  for (let m = 1; m < 8; m++) MATS['arr' + m] = roadMat(canvasTex(64, 192, (g, w, h) => {
    g.fillStyle = '#f4f4f0'; g.strokeStyle = '#f4f4f0'; g.lineWidth = 9; g.lineCap = 'butt';
    const cx = 32, head = (x, y, ang) => { g.save(); g.translate(x, y); g.rotate(ang); g.beginPath(); g.moveTo(0, -16); g.lineTo(-13, 6); g.lineTo(13, 6); g.closePath(); g.fill(); g.restore(); };
    g.beginPath(); g.moveTo(cx, 190); g.lineTo(cx, m & 2 ? 30 : 104); g.stroke();
    if (m & 2) head(cx, 18, 0);
    if (m & 1) { g.beginPath(); g.moveTo(cx, 120); g.quadraticCurveTo(cx, 96, 16, 92); g.stroke(); head(9, 92, -Math.PI / 2); }
    if (m & 4) { g.beginPath(); g.moveTo(cx, 120); g.quadraticCurveTo(cx, 96, 48, 92); g.stroke(); head(55, 92, Math.PI / 2); }
    if (!(m & 2)) { g.beginPath(); g.moveTo(cx, 124); g.lineTo(cx, 100); g.stroke(); }
  }));
  MATS.roadTxt = roadMat(canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f4f4f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.scale(1, 2.4); g.font = 'bold 82px sans-serif'; g.fillText('止まれ', 128, 54); g.restore();
  }));
  MATS.stopPlate = new THREE.MeshLambertMaterial({ map: canvasTex(128, 112, (g, w, h) => {
    const tri = (m) => { g.beginPath(); g.moveTo(m, m * 0.7); g.lineTo(w - m, m * 0.7); g.lineTo(w / 2, h - m); g.closePath(); };
    g.fillStyle = '#ffffff'; tri(2); g.fill(); g.fillStyle = '#d42a2a'; tri(9); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 30px sans-serif'; g.fillText('止まれ', w / 2, 38);
  }), transparent: true, alphaTest: 0.4 });
  MATS.mtn = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  MATS.sig = {};
  for (const d of ['ns', 'ew']) for (const c of ['r', 'y', 'g']) MATS.sig[d + c] = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: { r: 0xff2a1a, y: 0xffb000, g: 0x22ff88 }[c], emissiveIntensity: 0 });
}
const GEO = {};
function initGeo() {
  GEO.box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0, 0.5); s.lineTo(0.5, 0); s.closePath();
  GEO.roof = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  GEO.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0);
  GEO.trunk = new THREE.CylinderGeometry(0.35, 0.5, 1, 5).translate(0, 0.5, 0);
  GEO.crownA = new THREE.IcosahedronGeometry(1, 1);
  GEO.crownB = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
  GEO.sphere = new THREE.SphereGeometry(0.5, 8, 6);
  GEO.tri = new THREE.ConeGeometry(0.5, 1, 3).rotateX(Math.PI).translate(0, 0.5, 0);
  GEO.disk = new THREE.CylinderGeometry(0.5, 0.5, 1, 16).translate(0, 0.5, 0);
  GEO.diskV = new THREE.CylinderGeometry(0.5, 0.5, 1, 16).rotateX(Math.PI / 2);
  GEO.pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  GEO.bush = new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.35, 0);
  GEO.plane = new THREE.PlaneGeometry(1, 1);
  // 山（低ポリ、ふもとは緑・中腹は岩・てっぺんは雪）
  { const gm = new THREE.ConeGeometry(0.5, 1, 11, 5).translate(0, 0.5, 0); const pos = gm.attributes.position, col = [];
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k), x = pos.getX(k), z = pos.getZ(k), n = Math.sin(x * 37 + z * 23) * 0.5 + 0.5;
      if (y > 0.02 && y < 0.98) { pos.setX(k, x * (1 + (n - 0.5) * 0.35)); pos.setZ(k, z * (1 + (n - 0.5) * 0.35)); pos.setY(k, y + (n - 0.5) * 0.06); }
      const c = new THREE.Color(y > 0.78 ? 0xf4f6f8 : y > 0.5 ? (n > 0.5 ? 0x8a8478 : 0x6f7a5a) : (n > 0.5 ? 0x4f7d45 : 0x5f8f4a)); col.push(c.r, c.g, c.b); }
    gm.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gm.computeVertexNormals(); GEO.mtn = gm; }
}
// ---------- インスタンスのバッファ ----------
class Inst {
  constructor() { this.m = {}; }
  add(key, x, y, z, sx, sy, sz, color = 0xffffff, rot = 0) { (this.m[key] ||= []).push(x, y, z, sx, sy, sz, color, rot); }
  build(group) {
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (const key in this.m) {
      const a = this.m[key], n = a.length / 8;
      const [gk, mk] = KEYMAP[key];
      const im = new THREE.InstancedMesh(GEO[gk], mk === null ? MATS.sig[key.slice(1, 3) + key.slice(4)] : (typeof mk === 'string' ? MATS[mk] : mk), n);
      for (let k = 0; k < n; k++) {
        const b = k * 8;
        o.position.set(a[b], a[b + 1], a[b + 2]); o.scale.set(a[b + 3], a[b + 4], a[b + 5]); o.rotation.set(0, a[b + 7], 0); o.updateMatrix();
        im.setMatrixAt(k, o.matrix); im.setColorAt(k, c.setHex(a[b + 6]));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.userData.key = key;
      group.add(im);
    }
  }
}
const KEYMAP = {
  glass: ['box', 'glass'], office: ['box', 'office'], apart: ['box', 'apart'], house: ['box', 'house'], ware: ['box', 'ware'],
  plain: ['box', 'plain'], hbody: ['box', 'plain'], roof: ['roof', 'roof'], cyl: ['cyl', 'plain'], trunk: ['trunk', 'trunk'], crownA: ['crownA', 'crown'], crownB: ['crownB', 'crown'],
  lampPole: ['cyl', 'lampPole'], front: ['box', 'front'], bush: ['bush', 'bush'], beacon: ['sphere', 'beacon'], pool: ['pool', 'pool'], tri: ['tri', 'plain'], disk: ['disk', 'plain'], diskV: ['diskV', 'plain'], lampHead: ['box', 'lampHead'], neon: ['box', 'neon'], vend: ['box', 'vend'], ball: ['sphere', 'plain'],
  arr1: ['pool', 'arr1'], arr2: ['pool', 'arr2'], arr3: ['pool', 'arr3'], arr4: ['pool', 'arr4'], arr5: ['pool', 'arr5'], arr6: ['pool', 'arr6'], arr7: ['pool', 'arr7'], roadTxt: ['pool', 'roadTxt'], stopPlate: ['plane', 'stopPlate'], mtn: ['mtn', 'mtn'],
  sns_r: ['sphere', null], sns_y: ['sphere', null], sns_g: ['sphere', null], sew_r: ['sphere', null], sew_y: ['sphere', null], sew_g: ['sphere', null],
};

// ---------- 看板テクスチャ ----------
const signTex = {};
export function getSignTex(chain) { return getSign(chain); }
function getSign(chain, name) {
  const key = chain + (name || '');
  if (signTex[key]) return signTex[key];
  const c = { ...CHAINS[chain], n: name || CHAINS[chain].n };
  return signTex[key] = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = c.color; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 64; g.font = `bold ${fs}px sans-serif`;
    while (g.measureText(c.n).width > w - 40 && fs > 24) { fs -= 4; g.font = `bold ${fs}px sans-serif`; }
    g.fillText(c.n, w / 2, h / 2 - 8);
    g.font = '22px sans-serif'; g.globalAlpha = 0.9; g.fillText(c.sub || '', w / 2, h - 22);
  });
}

// ---------- 地面・道路 ----------
const zoneGround = zn => ({ [Z.DOWNTOWN]: COL.plaza, [Z.COMMERCIAL]: COL.concrete, [Z.RESIDENTIAL]: COL.lotRes, [Z.SUBURB]: COL.grass, [Z.FARM]: COL.soil, [Z.FOREST]: COL.forest, [Z.PARK]: COL.park, [Z.PORT]: COL.port, [Z.BEACH]: COL.sand, [Z.CAMP]: COL.camp, [Z.POND]: COL.park }[zn] ?? COL.grass);

// 高速道路：柱で支えた高架、ICのランプと料金所
function addHighway(gb, mk, inst, ci, cj) {
  const X0 = L(ci * CH), X1 = L(ci * CH + CH), Z0 = L(cj * CH), Z1 = L(cj * CH + CH), Y = G.HW_Y, H = G.HW_HALF, RP = G.RAMP;
  const inChunk = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1;
  G.HW_RUNS.forEach((r, ri) => {
    // 軸の座標 s と横の座標 p から、ワールド座標へ
    const W = (s, p) => r.vert ? [r.c + p, s] : [s, r.c + p];
    const Q = (a0, a1, o0, o1, y, col, m = gb) => r.vert ? m.quad(r.c + Math.min(o0, o1), Math.min(a0, a1), r.c + Math.max(o0, o1), Math.max(a0, a1), y, col, 0) : m.quad(Math.min(a0, a1), r.c + Math.min(o0, o1), Math.max(a0, a1), r.c + Math.max(o0, o1), y, col, 0);
    const B = (a0, a1, o, w, y, h, col) => { const lo = Math.min(a0, a1), hi = Math.max(a0, a1), [x, z] = W((lo + hi) / 2, o); inst.add('plain', x, y, z, r.vert ? w : hi - lo, h, r.vert ? hi - lo : w, col); };
    const lineIn = r.vert ? (r.c >= X0 && r.c < X1) : (r.c >= Z0 && r.c < Z1);
    const S0 = r.vert ? Z0 : X0, S1 = r.vert ? Z1 : X1;
    // 本線（ジャンクションでは、よこの高速がたての高速の上をこえる）
    if (lineIn) {
      const s0 = Math.max(r.a, S0), s1 = Math.min(r.b, S1);
      if (s1 > s0) {
        const yAt = (s) => G.runY(ri, s);
        const P4 = (sa, sb, oa, ob, dy) => { const a = W(sa, oa), b = W(sb, oa), c = W(sb, ob), d = W(sa, ob), ya = yAt(sa) + dy, yb = yAt(sb) + dy; return [[a[0], ya, a[1]], [b[0], yb, b[1]], [c[0], yb, c[1]], [d[0], ya, d[1]]]; };
        const DQ = (sa, sb, o0, o1, dy, col, m = gb) => { if (Math.abs(yAt(sa) - Y) < 0.01 && Math.abs(yAt(sb) - Y) < 0.01 && Math.abs(yAt((sa + sb) / 2) - Y) < 0.01) Q(sa, sb, o0, o1, Y + dy, col, m); else m.quad4(P4(sa, sb, o0, o1, dy), col); };
        const step = 12, cuts = [];
        for (let q = s0; q < s1; q += step) cuts.push([q, Math.min(s1, q + step)]);
        // つなぎ目（ランプとループ）のすきま
        const gapsOf = (sd) => {
          const g = G.HW_RAMPS.filter(rp => rp.run === ri && rp.sd === sd).map(rp => rp.slab);
          for (const lp of G.HW_LOOPS) {
            if (lp.a === ri && Math.sign(lp.qx) === sd) { const j = lp.j.z; g.push([Math.min(j + lp.qz * 13, j + lp.qz * 43), Math.max(j + lp.qz * 13, j + lp.qz * 43)]); }
            if (lp.b === ri && Math.sign(lp.qz) === sd) { const j = lp.j.x; g.push([Math.min(j + lp.qx * 13, j + lp.qx * 43), Math.max(j + lp.qx * 13, j + lp.qx * 43)]); }
          }
          return g.sort((a2, b2) => a2[0] - b2[0]);
        };
        const gp = { '-1': gapsOf(-1), '1': gapsOf(1) };
        const inGap = (sd, q) => gp[sd].some(([g0, g1]) => q > g0 && q < g1);
        for (const [sa, sb] of cuts) {
          const sm = (sa + sb) / 2, ym = yAt(sm);
          DQ(sa, sb, -H, H, 0, 0x55585e);
          B(sa, sb, 0, H * 2 + 0.6, ym - 1.2, 1.1, 0xa8a6a0);
          for (const sd of [-1, 1]) {
            if (!inGap(sd, sm)) B(sa, sb, sd * (H + 0.15), 0.3, ym, 1.0, 0xdcdad4);
            DQ(sa, sb, sd * (H - 0.5) - 0.08, sd * (H - 0.5) + 0.08, 0.02, 0xf0f0ec, mk);
          }
          DQ(sa, sb, -0.12, 0.12, 0.02, 0xe8c03a, mk);
        }
        for (let q = Math.ceil(s0 / 10) * 10; q < s1 - 4; q += 10) if (Math.round(q / 10) % 2 === 0) for (const o of [-3.6, 3.6]) DQ(q, q + 5, o - 0.08, o + 0.08, 0.02, 0xf0f0ec, mk);
        for (let q = Math.ceil(s0 / 40) * 40 + 20; q < s1; q += 40) { const [x, z] = W(q, 0); if (r.vert || !G.HW_JCTS.some(j => Math.abs(j.z - r.c) < 1 && Math.abs(j.x - q) < 11)) inst.add('plain', x, 0, z, 1.4, yAt(q) - 1.2, 1.4, 0xb8b6ae); }
        // 終点のかべ
        for (const e of [r.a, r.b]) if (e >= s0 && e <= s1) { const [x, z] = W(e, 0); inst.add('plain', x, yAt(e), z, r.vert ? H * 2 : 0.4, 1.2, r.vert ? 0.4 : H * 2, 0xe8a03a); }
      }
    }
    // ランプ
    for (const rp of G.HW_RAMPS) {
      if (rp.run !== ri) continue;
      const [cx, cz] = W((rp.g + rp.t) / 2, rp.o); if (!inChunk(cx, cz)) continue;
      const o = rp.o, hh = RP.HALF, y = (s) => Y * Math.abs(s - rp.g) / RP.LEN;
      const P4 = (sa, sb, oa, ob, ya, yb) => { const a = W(sa, oa), b = W(sb, oa), c = W(sb, ob), d = W(sa, ob); return [[a[0], ya, a[1]], [b[0], yb, b[1]], [c[0], yb, c[1]], [d[0], ya, d[1]]]; };
      const N = 8, st = (rp.t - rp.g) / N;
      for (let k = 0; k < N; k++) {
        const sa = rp.g + st * k, sb = sa + st, ya = y(sa) + 0.02, yb = y(sb) + 0.02;
        gb.quad4(P4(sa, sb, o - hh, o + hh, ya, yb), 0x55585e);
        // 側壁（上の面と内側だけ）
        for (const side of [-1, 1]) { const ow = o + side * (hh + 0.15); gb.quad4(P4(sa, sb, ow - 0.15, ow + 0.15, ya + 0.9, yb + 0.9), 0xdcdad4); gb.wall(...W(sa, ow), ...W(sb, ow), Math.min(ya, yb) - 0.6, Math.max(ya, yb) + 0.9, 0xcfcdc6); gb.wall(...W(sb, ow), ...W(sa, ow), Math.min(ya, yb) - 0.6, Math.max(ya, yb) + 0.9, 0xcfcdc6); }
        // 下の柱
        const sm = (sa + sb) / 2, ym = y(sm); if (ym > 2) { const [px, pz] = W(sm, o); inst.add('plain', px, 0, pz, 1.0, ym - 0.6, 1.0, 0xb8b6ae); }
      }
      // 本線とのあいだの平らな部分
      const [l0, l1] = rp.slab; const qi = H - 0.4, qo = RP.OFF + hh;
      Q(l0, l1, rp.sd * qi, rp.sd * qo, Y, 0x55585e);
      B(l0, l1, rp.sd * (qi + qo) / 2, qo - qi, Y - 1.2, 1.1, 0xa8a6a0);
      B(l0, l1, rp.sd * (qo + 0.15), 0.3, Y, 1.0, 0xdcdad4);
      { const [px, pz] = W((l0 + l1) / 2, rp.sd * RP.OFF); inst.add('plain', px, 0, pz, 1.2, Y - 1.2, 1.2, 0xb8b6ae); }
      // 料金所（出口のランプの下のほう）と入口の看板
      if (rp.kind === 'out') {
        const sb = rp.g + (rp.t - rp.g) * 0.12, [bx, bz] = W(sb, o + rp.sd * (hh + 1.2)), yb = y(sb);
        inst.add('plain', bx, yb, bz, 1.6, 2.4, 1.6, 0xf2efe6);
        inst.add('plain', bx, yb + 2.4, bz, r.vert ? 1.8 : 1.8, 0.25, 1.8, 0x1e8a4a);
        const [rx, rz] = W(sb, o); inst.add('plain', rx, yb + 4.2, rz, r.vert ? hh * 2 + 3 : 3, 0.4, r.vert ? 3 : hh * 2 + 3, 0x1e8a4a);
        for (const side of [-1, 1]) { const [px, pz] = W(sb, o + side * (hh + 0.4)); inst.add('plain', px, yb, pz, 0.3, 4.2, 0.3, 0xdcdad4); }
        const [gx, gz] = W(sb, o - rp.sd * 0.6); inst.add('plain', gx, yb + 0.9, gz, r.vert ? hh * 1.6 : 0.12, 0.12, r.vert ? 0.12 : hh * 1.6, 0xff5a3a);
      }
    }
  });
  // ジャンクションのループ
  for (const lp of G.HW_LOOPS) {
    if (!inChunk(lp.j.x, lp.j.z)) continue;
    const P = lp.pts, hw = G.LOOP_HALF;
    for (let k = 0; k < P.length - 1; k++) {
      const a = P[k], b = P[k + 1], dx = b[0] - a[0], dz = b[2] - a[2], L0 = Math.hypot(dx, dz) || 1, nx = -dz / L0, nz = dx / L0;
      const q = (o, y0, y1) => [[a[0] + nx * o, y0, a[2] + nz * o], [b[0] + nx * o, y1, b[2] + nz * o]];
      const [p1, p2] = q(-hw, a[1] + 0.03, b[1] + 0.03), [p3, p4] = q(hw, a[1] + 0.03, b[1] + 0.03);
      gb.quad4([p1, p2, p4, p3], 0x55585e);
      const leadIn = lp.cum[k] < lp.lead - 2, leadOut = lp.cum[k + 1] > lp.len - lp.lead + 2;
      for (const sd of [-1, 1]) {
        // 本線がわのかべは、つなぎ目ではつけない
        const inner = (leadIn || leadOut) && (() => { const ox = a[0] + nx * sd * hw - lp.j.x, oz = a[2] + nz * sd * hw - lp.j.z; return Math.min(Math.abs(ox), Math.abs(oz)) < 9; })();
        if (inner) continue;
        const [w1, w2] = q(sd * (hw + 0.15), a[1], b[1]);
        gb.wall(w1[0], w1[2], w2[0], w2[2], Math.min(a[1], b[1]) - 0.8, Math.max(a[1], b[1]) + 1.0, 0xdcdad4);
        gb.wall(w2[0], w2[2], w1[0], w1[2], Math.min(a[1], b[1]) - 0.8, Math.max(a[1], b[1]) + 1.0, 0xdcdad4);
      }
      // 下の厚み（箱）と柱
      inst.add('plain', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1.0, (a[2] + b[2]) / 2, hw * 2 + 0.4, 0.9, L0 + 0.6, 0xa8a6a0, Math.atan2(dx, dz));
      if (k % 4 === 2 && !leadIn && !leadOut) inst.add('plain', a[0], 0, a[2], 1.1, a[1] - 0.8, 1.1, 0xb8b6ae);
    }
  }
}
// ---------- 看板（道路の名前・交差点の名前・IC/JCT）----------
const SIGN = { cv: null, tex: null, cells: new Map(), n: 0, mat: null, CW: 256, CH: 56, COLS: 8 };
function signCell(text, bg) {
  const key = bg + '|' + text; if (SIGN.cells.has(key)) return SIGN.cells.get(key);
  if (!SIGN.cv) { SIGN.cv = document.createElement('canvas'); SIGN.cv.width = 2048; SIGN.cv.height = 2048; }
  const k = SIGN.n++, cx = (k % SIGN.COLS) * SIGN.CW, cy = Math.floor(k / SIGN.COLS) * SIGN.CH, g = SIGN.cv.getContext('2d');
  if (cy + SIGN.CH > 2048) return SIGN.cells.get([...SIGN.cells.keys()][0]);
  g.fillStyle = bg; g.fillRect(cx, cy, SIGN.CW, SIGN.CH);
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; g.strokeRect(cx + 4, cy + 4, SIGN.CW - 8, SIGN.CH - 8);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 34; g.font = `bold ${fs}px sans-serif`; while (g.measureText(text).width > SIGN.CW - 24 && fs > 14) { fs -= 2; g.font = `bold ${fs}px sans-serif`; }
  g.fillText(text, cx + SIGN.CW / 2, cy + SIGN.CH / 2 + 1);
  const c = { u0: cx / 2048, u1: (cx + SIGN.CW) / 2048, v1: 1 - cy / 2048, v0: 1 - (cy + SIGN.CH) / 2048 };
  SIGN.cells.set(key, c); if (SIGN.tex) SIGN.tex.needsUpdate = true; return c;
}
const BLUE = '#1f4fa8', GREEN = '#1e7a46';
function signMatAtlas() {
  if (!SIGN.mat) {
    for (const t of G.allSignTexts()) signCell(t, /IC|JCT/.test(t) ? GREEN : BLUE);
    SIGN.tex = new THREE.CanvasTexture(SIGN.cv); SIGN.tex.colorSpace = THREE.SRGBColorSpace; SIGN.tex.anisotropy = 4;
    SIGN.mat = new THREE.MeshBasicMaterial({ map: SIGN.tex });
  }
  return SIGN.mat;
}
// ジャンクションの大きな方面看板（左・まっすぐ・右）
const boardCache = new Map(); let boardBack = null;
function boardTex(spec) {
  const key = JSON.stringify(spec); if (boardCache.has(key)) { const e = boardCache.get(key); e.n++; return e.t; }
  const c = document.createElement('canvas'); c.width = 1024; c.height = 308; const g = c.getContext('2d');
  g.fillStyle = '#1e7a46'; g.fillRect(0, 0, 1024, 308); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, 1008, 292);
  const cols = [[0, 330, spec.L, -0.6], [330, 364, spec.C, 0], [694, 330, spec.R, 0.6]];
  g.lineWidth = 4; for (const x of [330, 694]) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x, 294); g.stroke(); }
  for (const [x0, w, [route, dest], ang] of cols) {
    // 路線名
    g.font = 'bold 26px sans-serif'; const rw = Math.min(w - 40, g.measureText(route).width + 24);
    g.fillStyle = '#fff'; g.fillRect(x0 + (w - rw) / 2, 26, rw, 40); g.fillStyle = '#1e7a46'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 26; while (g.measureText(route).width > rw - 12 && fs > 14) { fs -= 2; g.font = `bold ${fs}px sans-serif`; } g.fillText(route, x0 + w / 2, 47);
    // 矢印
    g.save(); g.translate(x0 + 70, 190); g.rotate(ang); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -78); g.lineTo(34, -30); g.lineTo(12, -30); g.lineTo(12, 70); g.lineTo(-12, 70); g.lineTo(-12, -30); g.lineTo(-34, -30); g.closePath(); g.fill(); g.restore();
    // 行き先
    g.fillStyle = '#fff'; g.textAlign = 'left'; fs = 60; g.font = `bold ${fs}px sans-serif`; while (g.measureText(dest).width > w - 150 && fs > 26) { fs -= 4; g.font = `bold ${fs}px sans-serif`; }
    g.fillText(dest, x0 + 130, 175); g.font = 'bold 22px sans-serif'; g.fillStyle = '#d8f0e0'; g.fillText(dest === '終点' ? '' : '方面', x0 + 132, 232);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  boardCache.set(key, { t, n: 1 }); return t;
}
function releaseBoard(spec) { const key = JSON.stringify(spec), e = boardCache.get(key); if (e && --e.n <= 0) { e.t.dispose(); boardCache.delete(key); } }
// 看板の板：中心(x,y,z)、正面の向き(fx,fz)、幅 w、高さ h
function pushSign(ctx, text, bg, x, y, z, fx, fz, w, h) {
  const c = signCell(text, bg), rx = fz, rz = -fx, hw = w / 2;
  const P = ctx.signs;
  const LB = [x - rx * hw, y - h / 2, z - rz * hw], RB = [x + rx * hw, y - h / 2, z + rz * hw], RT = [x + rx * hw, y + h / 2, z + rz * hw], LT = [x - rx * hw, y + h / 2, z - rz * hw];
  P.pos.push(...LB, ...RB, ...RT, ...LB, ...RT, ...LT);
  P.uv.push(c.u0, c.v0, c.u1, c.v0, c.u1, c.v1, c.u0, c.v0, c.u1, c.v1, c.u0, c.v1);
  // うら側の板
  const bx = x - fx * 0.06, bz = z - fz * 0.06;
  ctx.inst.add('plain', bx, y - h / 2 - 0.05, bz, Math.abs(rx) * (w + 0.1) + Math.abs(fx) * 0.05, h + 0.1, Math.abs(rz) * (w + 0.1) + Math.abs(fz) * 0.05, 0x6a6e74);
}
// 電車の線路（バラスト・まくら木・レール・架線）。高いところは高架橋
function addRail(ctx, ci, cj) {
  const R = G.RAIL; if (!R.pts.length) return;
  const x0 = L(ci * CH), z0 = L(cj * CH), x1 = x0 + CH * P, z1 = z0 + CH * P, inst = ctx.inst;
  for (let i = 1; i < R.pts.length; i++) {
    const a = R.pts[i - 1], b = R.pts[i];
    if (Math.max(a[0], b[0]) < x0 - 4 || Math.min(a[0], b[0]) > x1 + 4 || Math.max(a[1], b[1]) < z0 - 4 || Math.min(a[1], b[1]) > z1 + 4) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.5) continue;
    const ux = dx / len, uz = dz / len, rot = Math.atan2(dx, dz), STEP = 4, s0 = R.cum[i - 1];
    for (let s = 0; s < len; s += STEP) {
      const l = Math.min(STEP, len - s), m = s + l / 2, cx = a[0] + ux * m, cz = a[1] + uz * m;
      if (cx < x0 || cx >= x1 || cz < z0 || cz >= z1) continue;
      const y = a[2] + (b[2] - a[2]) * m / len, road = y < 0.5 && G.roadAt(cx, cz), wet = y < 0.5 && !road && G.blockedWater(cx, cz), base = road ? 0.02 : 0.2;
      if (y >= 0.5 || wet) { inst.add('plain', cx, y - 0.7 + (wet ? 1.2 : 0), cz, 4.4, 0.7, l + 0.05, 0xc8c4bc, rot); if (Math.floor((s0 + s) / 32) !== Math.floor((s0 + s + STEP) / 32)) inst.add('plain', cx, wet ? -2 : 0, cz, 1.4, Math.max(0.5, y + (wet ? 3.2 : 0) - 0.7), 1.4, 0xb8b4ac); }
      const yy = y + (wet ? 1.2 : 0);
      if (!road) inst.add('plain', cx, yy, cz, 3.2, 0.2, l + 0.05, 0x8a8478, rot);
      inst.add('plain', cx, yy + base, cz, 2.4, 0.09, 0.28, 0x6a5040, rot);
      if (l > 2.2) inst.add('plain', cx - ux * 1.6, yy + base, cz - uz * 1.6, 2.4, 0.09, 0.28, 0x6a5040, rot);
      for (const o of [-0.72, 0.72]) inst.add('plain', cx + uz * o, yy + base + 0.09, cz - ux * o, 0.08, 0.13, l + 0.02, 0xa0a0a8, rot);
      // 架線と電柱
      inst.add('plain', cx, yy + 5.1, cz, 0.03, 0.03, l, 0x2a2a2e, rot);
      if (!road && Math.floor((s0 + s) / 48) !== Math.floor((s0 + s + STEP) / 48)) { inst.add('plain', cx + uz * 2.4, yy, cz - ux * 2.4, 0.22, 5.6, 0.22, 0x8a8e94); inst.add('plain', cx + uz * 1.2, yy + 5.3, cz - ux * 1.2, 2.6, 0.12, 0.12, 0x8a8e94, rot); }
    }
  }
}
function addSigns(ctx, ci, cj) {
  const i0 = ci * CH, j0 = cj * CH, inst = ctx.inst;
  for (let i = i0; i < i0 + CH; i++) for (let j = j0; j < j0 + CH; j++) {
    const x = L(i), z = L(j);
    // 道路の名前（ブロックの真ん中あたり、両方向から読める）
    const kv = G.vRoad(i, j), kh = G.hRoad(j, i);
    if (kv && !G.nearHighway(x, z + 50, 9)) {
      const nm = G.streetName(true, i, kv), o = G.ROAD_HALF[kv] - 0.6, zz = z + 50;
      inst.add('plain', x + o, 0, zz, 0.12, 3.2, 0.12, 0x8a8e94);
      pushSign(ctx, nm, BLUE, x + o, 3.0, zz + 0.1, 0, 1, 1.9, 0.42); pushSign(ctx, nm, BLUE, x + o, 3.0, zz - 0.1, 0, -1, 1.9, 0.42);
    }
    if (kh && !G.nearHighway(x + 50, z, 9)) {
      const nm = G.streetName(false, j, kh), o = G.ROAD_HALF[kh] - 0.6, xx = x + 50;
      inst.add('plain', xx, 0, z + o, 0.12, 3.2, 0.12, 0x8a8e94);
      pushSign(ctx, nm, BLUE, xx + 0.1, 3.0, z + o, 1, 0, 1.9, 0.42); pushSign(ctx, nm, BLUE, xx - 0.1, 3.0, z + o, -1, 0, 1.9, 0.42);
    }
    // 信号のある交差点の名前（それぞれの入ってくる道から見える）
    if (G.nodeCtrl(i, j) === 2) {
      const nm = G.crossName(i, j), hf = G.nodeHalf(i, j);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = G.armK(i, j, dx, dz); if (!k) continue;
        // 入ってくる車の左がわに柱、道路の上に看板（日本は左側通行）
        const lx = -dz, lz = dx, edge = G.ROAD_HALF[k] - 0.5, mid = G.ROAD_HALF[k] * 0.42, bx = x + dx * (hf + 2.2), bz = z + dz * (hf + 2.2);
        inst.add('plain', bx + lx * edge, 0, bz + lz * edge, 0.22, 6.2, 0.22, 0x8a8e94);
        inst.add('plain', bx + lx * (edge + mid) / 2, 6.0, bz + lz * (edge + mid) / 2, Math.abs(lx) * (edge - mid) + 0.12, 0.12, Math.abs(lz) * (edge - mid) + 0.12, 0x8a8e94);
        pushSign(ctx, nm, BLUE, bx + lx * mid + dx * 0.08, 5.6, bz + lz * mid + dz * 0.08, dx, dz, 2.6, 0.55);
      }
    }
  }
  // 高速道路：IC の入口・出口、JCT
  const X0 = L(ci * CH), X1 = L(ci * CH + CH), Z0 = L(cj * CH), Z1 = L(cj * CH + CH), inC = (x, z) => x >= X0 && x < X1 && z >= Z0 && z < Z1, RP = G.RAMP;
  for (const rp of G.HW_RAMPS) {
    const r = G.HW_RUNS[rp.run], W2 = (s, p) => r.vert ? [r.c + p, s] : [s, r.c + p], dv = r.vert ? [0, rp.dir] : [rp.dir, 0];
    if (rp.kind === 'in') {
      const [x, z] = W2(rp.g - rp.dir * 1, rp.o); if (!inC(x, z)) continue;
      for (const sd of [-1, 1]) { const [px, pz] = W2(rp.g - rp.dir * 1, rp.o + sd * (RP.HALF + 0.3)); inst.add('plain', px, 0, pz, 0.25, 5.6, 0.25, 0x8a8e94); }
      const [bx, bz] = W2(rp.g - rp.dir * 1, rp.o); inst.add('plain', bx, 5.4, bz, r.vert ? RP.HALF * 2 + 0.8 : 0.25, 0.25, r.vert ? 0.25 : RP.HALF * 2 + 0.8, 0x8a8e94);
      pushSign(ctx, rp.ic.n + ' 入口', GREEN, x, 4.9, z, -dv[0], -dv[1], 4.6, 1.0);
    } else {
      // 本線の上：出口の予告（出口の少し手前）
      const sPre = rp.slab[rp.dir > 0 ? 0 : 1] - rp.dir * 120, [x, z] = W2(sPre, rp.sd * 3.6); if (inC(x, z)) {
        const y = G.runY(rp.run, sPre) + 6.2;
        for (const sd of [-1, 1]) { const [px, pz] = W2(sPre, sd * (G.HW_HALF + 0.3)); inst.add('plain', px, y - 6.2, pz, 0.3, 6.6, 0.3, 0x8a8e94); }
        const [gx, gz] = W2(sPre, 0); inst.add('plain', gx, y + 0.4, gz, r.vert ? G.HW_HALF * 2 + 0.6 : 0.3, 0.3, r.vert ? 0.3 : G.HW_HALF * 2 + 0.6, 0x8a8e94);
        pushSign(ctx, rp.ic.n + ' 出口', GREEN, x, y, z, -dv[0], -dv[1], 5.2, 1.1);
      }
      // 料金所の上
      const sb = rp.g + (rp.t - rp.g) * 0.12, [tx, tz] = W2(sb, rp.o); if (inC(tx, tz)) { const yb = G.HW_Y * Math.min(1, Math.abs(sb - rp.g) / RP.LEN); pushSign(ctx, rp.ic.n, GREEN, tx, yb + 4.9, tz, dv[0], dv[1], 3.6, 0.8); }
    }
  }
  for (const j of G.HW_JCTS) for (const ri of [j.r1, j.r2]) {
    const r = G.HW_RUNS[ri], js = r.vert ? j.z : j.x, oi = ri === j.r1 ? j.r2 : j.r1, o = G.HW_RUNS[oi], os = o.vert ? j.z : j.x;
    for (const dir of [1, -1]) {
      const s = js - dir * 320; if (s < r.a + 20 || s > r.b - 20) continue;
      const [x, z] = r.vert ? [r.c, s] : [s, r.c]; if (!inC(x, z)) continue;
      const y = G.runY(ri, s) + 6.6, f = r.vert ? [0, dir] : [dir, 0], left = [f[1], -f[0]];
      // 左のループ → ほかの高速を「左と反対」へ、右のループ → 「左」へ
      const oDir = (v) => o.vert ? Math.sign(v[1]) : Math.sign(v[0]);
      const dL = oDir([-left[0], -left[1]]), dR = oDir(left);
      const nm = (ic) => ic ? ic.n.replace(/IC$/, '') : '終点';
      const spec = { L: [G.hwName(oi), nm(G.nextIC(oi, os, dL)), dL], C: [G.hwName(ri), nm(G.nextIC(ri, js, dir)), 0], R: [G.hwName(oi), nm(G.nextIC(oi, os, dR)), dR], j: j.n };
      for (const q of [-1, 1]) { const [px, pz] = r.vert ? [r.c + q * (G.HW_HALF + 0.3), s] : [s, r.c + q * (G.HW_HALF + 0.3)]; inst.add('plain', px, y - 6.6, pz, 0.35, 8.6, 0.35, 0x8a8e94); }
      inst.add('plain', x, y + 1.9, z, r.vert ? G.HW_HALF * 2 + 0.8 : 0.35, 0.35, r.vert ? 0.35 : G.HW_HALF * 2 + 0.8, 0x8a8e94);
      ctx.boards.push({ spec, x: x - f[0] * 0.25, y, z: z - f[1] * 0.25, fx: -f[0], fz: -f[1], w: 13, h: 3.9 });
      pushSign(ctx, j.n, GREEN, x - f[0] * 0.3, y + 2.55, z - f[1] * 0.3, -f[0], -f[1], 3.2, 0.7);
    }
  }
}
let ctxMk = null;
function addRoads(gb, mk, inst, ci, cj) {
  const i0 = ci * CH, j0 = cj * CH;
  // 縦の道路（x = L(i)）
  for (let i = i0; i < i0 + CH; i++) for (let bj = j0; bj < j0 + CH; bj++) {
    const k = G.vRoad(i, bj); if (!k) continue;
    const x = L(i), hw = G.ROAD_HALF[k], cw = hw - G.WALK_W[k];
    const za = L(bj) + G.nodeHalf(i, bj), zb = L(bj + 1) - G.nodeHalf(i, bj + 1);
    if (zb <= za) continue;
    gb.quad(x - cw, za, x + cw, zb, 0, k === 1 ? COL.asphalt2 : COL.asphalt);
    if (G.WALK_W[k]) { gb.quad(x - hw, za, x - cw, zb, 0.14, COL.walk); gb.quad(x + cw, za, x + hw, zb, 0.14, COL.walk); gb.wall(x - cw, za, x - cw, zb, 0, 0.14, COL.curb); gb.wall(x + cw, zb, x + cw, za, 0, 0.14, COL.curb); }
    roadMarks(mk, k, true, x, za, zb, G.nodeCtrl(i, bj) ? 32 : 0, G.nodeCtrl(i, bj + 1) ? 32 : 0);
    if (G.isWaterZone(G.zoneAt(i - 1, bj)) && G.isWaterZone(G.zoneAt(i, bj))) bridgeDeck(gb, inst, true, x, L(bj), L(bj + 1), hw);
    roadside(inst, k, true, x, za, zb, i, bj);
  }
  // 横の道路（z = L(j)）
  for (let j = j0; j < j0 + CH; j++) for (let bi = i0; bi < i0 + CH; bi++) {
    const k = G.hRoad(j, bi); if (!k) continue;
    const z = L(j), hw = G.ROAD_HALF[k], cw = hw - G.WALK_W[k];
    const xa = L(bi) + G.nodeHalf(bi, j), xb = L(bi + 1) - G.nodeHalf(bi + 1, j);
    if (xb <= xa) continue;
    gb.quad(xa, z - cw, xb, z + cw, 0, k === 1 ? COL.asphalt2 : COL.asphalt);
    if (G.WALK_W[k]) { gb.quad(xa, z - hw, xb, z - cw, 0.14, COL.walk); gb.quad(xa, z + cw, xb, z + hw, 0.14, COL.walk); gb.wall(xb, z - cw, xa, z - cw, 0, 0.14, COL.curb); gb.wall(xa, z + cw, xb, z + cw, 0, 0.14, COL.curb); }
    roadMarks(mk, k, false, z, xa, xb, G.nodeCtrl(bi, j) ? 32 : 0, G.nodeCtrl(bi + 1, j) ? 32 : 0);
    if (G.isWaterZone(G.zoneAt(bi, j - 1)) && G.isWaterZone(G.zoneAt(bi, j))) bridgeDeck(gb, inst, false, z, L(bi), L(bi + 1), hw);
    roadside(inst, k, false, z, xa, xb, bi, j);
  }
  // 交差点
  for (let i = i0; i < i0 + CH; i++) for (let j = j0; j < j0 + CH; j++) {
    const deg = G.nodeDegree(i, j); if (!deg) continue;
    const h = G.nodeHalf(i, j), x = L(i), z = L(j);
    gb.quad(x - h, z - h, x + h, z + h, 0, COL.asphalt);
    const ctrl = G.nodeCtrl(i, j); if (!ctrl) continue;
    const urban = G.isUrban(G.zoneAt(i, j)) || G.isUrban(G.zoneAt(i - 1, j - 1));
    const sAx = ctrl === 1 ? G.stopAxis(i, j) : null;
    for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const k = G.armK(i, j, dx, dz); if (!k) continue;
      const cw = G.ROAD_HALF[k] - G.WALK_W[k];
      const lx = -dz, lz = dx;   // 入ってくる車の左側
      const Q = (s0, s1, o0, o1, col = COL.white) => {
        const ax = x + dx * s0 + lx * o0, bx = x + dx * s1 + lx * o1, az = z + dz * s0 + lz * o0, bz = z + dz * s1 + lz * o1;
        mk.quad(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), 0.03, col, 0);
      };
      const rot = Math.atan2(dx, dz);
      const put = (key, s0, o, w, l) => inst.add(key, x + dx * s0 + lx * o, 0.05, z + dz * s0 + lz * o, w, 1, l, 0xffffff, rot);
      const T = G.armTurns(i, j, dx, dz), mask = (T.L ? 1 : 0) | (T.S ? 2 : 0) | (T.R ? 4 : 0);
      const stopHere = ctrl === 2 || sAx === (dz ? 'v' : 'h');
      const pocket = G.armPocket(i, j, dx, dz);
      const oc = pocket ? -1.5 : 0;
      // 横断歩道（信号の交差点と、街なかの広めの交差点）
      if ((ctrl === 2 || urban) && h >= 7 && k >= 2) for (let sx = -cw + 0.6; sx < cw - 0.4; sx += 1.2) Q(h + 0.4, h + 4, sx, sx + 0.6);
      // 停止線
      Q(h + 4.5, h + 5.0, oc, cw);
      const sA = stopHere && ctrl === 1 ? [h + 15, h + 26] : [h + 10, h + 22];
      if (k === 3) {
        Q(h + 5, h + 32, 3.25, 3.4); Q(h + 5, h + 32, 6.55, 6.7);
        for (let s = h + 6; s < h + 32; s += 9) { Q(s, s + 5, -3.4, -3.25); Q(s, s + 5, -6.7, -6.55); }
        const l0 = T.R ? 4 : (T.S ? 2 : 1), l1 = T.S ? 2 : (T.L ? 1 : 4), l2 = (mask & 3) || 4;
        for (const s of sA) { put('arr' + l0, s, 1.65, 1.3, 4.6); put('arr' + l1, s, 4.95, 1.3, 4.6); put('arr' + l2, s, 8.2, 1.3, 4.6); }
      } else if (k === 2) {
        if (pocket) {
          Q(h + 5, h + 22, -1.6, -1.4); Q(ctrl === 1 && stopHere ? h + 11 : h + 5, h + 24, 1.4, 1.6);
          for (let t = 0; t < 20; t++) { const o = -1.5 + 1.5 * (t + 0.5) / 20; Q(h + 22 + t * 0.5, h + 22.5 + t * 0.5, o - 0.1, o + 0.1); }
          for (const s of sA) { put('arr4', s, 0, 1.2, 4.2); put('arr' + (mask & 3), s, 3.0, 1.2, 4.2); }
        } else {
          Q(h + 5, h + 32, -0.1, 0.1);
          put('arr' + mask, sA[0], 2.25, 1.2, 4.2);
        }
      }
      // 止まれ（路面の文字と標識）
      if (ctrl === 1 && stopHere) {
        put('roadTxt', h + 8.5, (oc + cw) / 2, Math.min(3.2, cw - oc - 0.6), 4.2);
        const px = x + dx * (h + 2.6) + lx * (cw + 1.1), pz = z + dz * (h + 2.6) + lz * (cw + 1.1);
        inst.add('plain', px, 0, pz, 0.08, 2.5, 0.08, 0x9a9a9a);
        inst.add('stopPlate', px + dx * 0.06, 2.3, pz + dz * 0.06, 0.95, 0.83, 1, 0xffffff, rot);
        inst.add('plain', px + dx * 0.02, 1.88, pz + dz * 0.02, dx ? 0.02 : 0.9, 0.8, dx ? 0.9 : 0.02, 0x8a8a8a);
      }
    }
    if (ctrl === 2) trafficLight(inst, x, z, h);
  }
}
// 橋：らんかん・橋げた・橋脚
function bridgeDeck(gb, inst, vertical, c, a, b, hw) {
  const len = b - a, mid = (a + b) / 2;
  for (const sd of [-1, 1]) {
    const o = c + sd * (hw + 0.15);
    inst.add('plain', vertical ? o : mid, 0, vertical ? mid : o, vertical ? 0.3 : len, 1.05, vertical ? len : 0.3, 0xe4e2dc);
    inst.add('plain', vertical ? o : mid, 1.05, vertical ? mid : o, vertical ? 0.4 : len, 0.12, vertical ? len : 0.4, 0xd8603a);
  }
  if (vertical) { gb.wall(c - hw - 0.3, a, c - hw - 0.3, b, -1.6, 0, 0x9a9890); gb.wall(c + hw + 0.3, b, c + hw + 0.3, a, -1.6, 0, 0x9a9890); }
  else { gb.wall(b, c - hw - 0.3, a, c - hw - 0.3, -1.6, 0, 0x9a9890); gb.wall(a, c + hw + 0.3, b, c + hw + 0.3, -1.6, 0, 0x9a9890); }
  const pz = a + 50;
  inst.add('plain', vertical ? c : pz, -9, vertical ? pz : c, vertical ? hw * 1.4 : 3, 7.6, vertical ? 3 : hw * 1.4, 0xb8b6ae);
}
function roadMarks(mk, k, vertical, c, a, b, ka = 0, kb = 0) {
  const q = (o0, o1, s0, s1, col) => vertical ? mk.quad(c + o0, s0, c + o1, s1, 0.03, col, 0) : mk.quad(s0, c + o0, s1, c + o1, 0.03, col, 0);
  if (k === 3) {
    q(-0.35, -0.15, a, b, COL.yellow); q(0.15, 0.35, a, b, COL.yellow);
    for (let s = a + 2 + ka; s < b - 4 - kb; s += 9) for (const o of [-6.6, -3.3, 3.3, 6.6]) q(o - 0.08, o + 0.08, s, s + 5, COL.white);
    const cw = G.ROAD_HALF[3] - G.WALK_W[3]; q(-cw + 0.3, -cw + 0.45, a, b, COL.white); q(cw - 0.45, cw - 0.3, a, b, COL.white);
  } else if (k === 2) {
    for (let s = a + 1 + ka; s < b - 3 - kb; s += 8) q(-0.08, 0.08, s, s + 4.5, COL.white);
    const cw = G.ROAD_HALF[2] - G.WALK_W[2]; q(-cw + 0.25, -cw + 0.38, a, b, COL.white); q(cw - 0.38, cw - 0.25, a, b, COL.white);
  }
}
// ランプの近く（街灯などを置かない）
function nearRamp(x, z) { for (const d of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) if (G.rampAt(x + d[0], z + d[1]) || G.slabAt(x + d[0], z + d[1])) return true; return false; }
// 街灯・電柱
function roadside(inst, k, vertical, c, a, b, li, lj) {
  if (k < 2) return;
  const urban = G.isUrban(G.zoneAt(vertical ? li : lj, vertical ? lj : li));
  const hw = G.ROAD_HALF[k];
  for (let s = a + 12; s < b - 6; s += k === 3 ? 30 : 36) {
    const side = (Math.floor(s / 36) % 2) ? 1 : -1, o = side * (hw - 0.6);
    const x = vertical ? c + o : s, z = vertical ? s : c + o;
    if (k === 3 && nearRamp(x, z) || G.nearParking(x, z)) continue;
    inst.add('lampPole', x, 0, z, 0.16, 7.5, 0.16, 0xffffff);
    const ax = vertical ? -side * 1.2 : 0, az = vertical ? 0 : -side * 1.2;
    inst.add('lampHead', x + ax, 7.3, z + az, vertical ? 1.8 : 0.4, 0.22, vertical ? 0.4 : 1.8, 0xffffff);
    inst.add('pool', x + ax * 2.5, 0.2, z + az * 2.5, 11, 1, 11, 0xffffff);
    // マンホール・植え込み
    const mo = -side * (hw - G.WALK_W[k]) * 0.45;
    if (Math.floor(s / 36) % 3 === 0) inst.add('disk', vertical ? c + mo : s + 6, 0, vertical ? s + 6 : c + mo, 0.9, 0.025, 0.9, 0x4a4a4e);
    if (urban && G.WALK_W[k] && !(k === 3 && nearRamp(vertical ? c - o : s + 14, vertical ? s + 14 : c - o))) inst.add('bush', vertical ? c - o : s + 14, 0.14, vertical ? s + 14 : c - o, 1.3, 0.9, 1.3, 0x4f8a3a);
  }
  // 制限速度の標識（区間に1つ）
  if (b - a > 40) {
    const o = hw - 0.4, x = vertical ? c + o : a + 18, z = vertical ? a + 18 : c - o;
    inst.add('plain', x, 0, z, 0.08, 2.6, 0.08, 0x9a9a9a);
    inst.add('diskV', x, 2.6, z, 0.62, 0.62, 0.05, 0xd83a3a, vertical ? 0 : Math.PI / 2);
    inst.add('diskV', x + (vertical ? 0 : 0.03), 2.6, z + (vertical ? 0.03 : 0), 0.46, 0.46, 0.05, 0xf4f4f4, vertical ? 0 : Math.PI / 2);
  }
  // 郊外の幹線はガードレール
  if (!urban && k === 3) for (const sd of [-1, 1]) {
    const o = sd * (hw - G.WALK_W[k] + 0.2), len = b - a - 8, mid = (a + b) / 2;
    if (G.nearParking(vertical ? c + o : mid, vertical ? mid : c + o, len / 2)) continue;
    inst.add('plain', vertical ? c + o : mid, 0.55, vertical ? mid : c + o, vertical ? 0.06 : len, 0.3, vertical ? len : 0.06, 0xf0f0ec);
    for (let q = a + 6; q < b - 4; q += 8) inst.add('plain', vertical ? c + o : q, 0, vertical ? q : c + o, 0.1, 0.75, 0.1, 0xb8b8b4);
  }
}
function trafficLight(inst, x, z, h) {
  // 4つの角に信号。NS（z方向に走る車用）と EW を別色で
  const o = h + 0.8;
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const px = x + sx * o, pz = z + sz * o;
    inst.add('lampPole', px, 0, pz, 0.18, 5.2, 0.18, 0x5a5d62);
    // z 方向から来る車に見える信号（腕は x 方向に伸びる）
    const hx = px - sx * 2.6, hz = pz;
    inst.add('plain', hx, 4.6, hz, 1.25, 0.45, 0.35, 0x2a2d32);
    for (let n = 0; n < 3; n++) inst.add('s' + 'ns_' + 'gyr'[n], hx + (n - 1) * 0.38 * -sx, 4.82, hz + sz * 0.2, 0.28, 0.28, 0.12, 0xffffff);
    const ex = px, ez = pz - sz * 2.6;
    inst.add('plain', ex, 4.6, ez, 0.35, 0.45, 1.25, 0x2a2d32);
    for (let n = 0; n < 3; n++) inst.add('s' + 'ew_' + 'gyr'[n], ex + sx * 0.2, 4.82, ez + (n - 1) * 0.38 * -sz, 0.12, 0.28, 0.28, 0xffffff);
    inst.add('plain', px - sx * 1.3, 5.1, pz, 2.6, 0.1, 0.1, 0x5a5d62);
    inst.add('plain', px, 5.1, pz - sz * 1.3, 0.1, 0.1, 2.6, 0x5a5d62);
  }
}
// 信号の状態（全交差点共通）：30秒周期
export function signalPhase(t) {
  const c = t % 30;
  return { ns: c < 12 ? 'g' : c < 15 ? 'y' : 'r', ew: c >= 15 && c < 27 ? 'g' : (c >= 27 ? 'y' : 'r') };
}

// ---------- ブロックの中身 ----------
const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
const WALLS = [0xf3efe6, 0xe9e2d0, 0xd9cfbd, 0xc8c8c4, 0xdfe6ea, 0xf0e4d4, 0xe2d6c6, 0xcfd8d4, 0xf5f0e8];
const ROOFS = [0x3a3d44, 0x5a4034, 0x2e3a52, 0xa0522d, 0x4a4a4a, 0x6b6b6b, 0x2f4f3f];
const OFFICE = [0xc9c6bf, 0xb8b4ab, 0xd8d4cc, 0x9a9690, 0xe4e0d8, 0xa8adb2, 0x8f949a];
const GLASS = [0x5a7a9a, 0x4d6b88, 0x6a8aa8, 0x3f5f7f, 0x7a9ab0, 0x56707e];
const NEONS = [0xff3a6a, 0x3affd0, 0xffd23a, 0x3a8aff, 0xff7a2a, 0xb03aff, 0x3aff6a];

function tree(inst, x, z, s, kind, color) {
  if (kind === 'K') { // ケヤキ：大きく広がる
    inst.add('trunk', x, 0, z, 0.6 * s, 3.4 * s, 0.6 * s, 0xffffff);
    inst.add('crownA', x, 4.6 * s, z, 3.8 * s, 1.9 * s, 3.8 * s, color);
  } else if (kind === 'P') { // 松：段になった深い緑
    inst.add('trunk', x, 0, z, 0.45 * s, 3 * s, 0.45 * s, 0xffffff);
    inst.add('crownA', x, 3.0 * s, z, 2.2 * s, 0.8 * s, 2.0 * s, 0x2f5a2a); inst.add('crownA', x + 0.5 * s, 4.2 * s, z, 1.6 * s, 0.7 * s, 1.5 * s, 0x2f5a2a);
  } else if (kind === 'G') { // いちょう：細長い
    inst.add('trunk', x, 0, z, 0.4 * s, 2.6 * s, 0.4 * s, 0xffffff);
    inst.add('crownA', x, 3.8 * s, z, 1.5 * s, 2.7 * s, 1.5 * s, SEASON === 'autumn' ? 0xf2c81d : SEASON === 'winter' ? 0x8a7a5a : 0x6aa84f);
  } else if (kind === 'B') { inst.add('trunk', x, 0, z, 0.5 * s, 2.2 * s, 0.5 * s, 0xffffff); inst.add('crownB', x, 1.6 * s, z, 2.2 * s, 5.5 * s, 2.2 * s, color); }
  else { inst.add('trunk', x, 0, z, 0.5 * s, 2.2 * s, 0.5 * s, 0xffffff); inst.add('crownA', x, 3.2 * s, z, 2.3 * s, 2.1 * s, 2.3 * s, color); }
}
const parkKind = (r) => r < 0.45 ? 'A' : r < 0.8 ? 'K' : 'P';
const forestKind = (r) => r < 0.35 ? 'B' : r < 0.6 ? 'A' : r < 0.8 ? 'P' : 'K';
function treeColor(r, zone, season) {
  if (season === 'autumn' && r < 0.7) return pick([0xd8662a, 0xe8b23a, 0xc8402a, 0xd88a2a], r * 7);
  if (season === 'spring' && (zone === Z.PARK || zone === Z.CAMP) && r < 0.55) return pick([0xf7c6d8, 0xf4b0c8, 0xfbd6e2], r * 5);
  if (season === 'winter' && r < 0.4) return 0x8a7a5a;
  return pick([0x4f8a3a, 0x5a9a40, 0x3f7a35, 0x6aa848, 0x46803a], r * 5);
}
let SEASON = 'summer';
export function setSeason(s) { SEASON = s; }

function rail(inst, x0, z0, x1, z1, y) {
  inst.add('plain', (x0 + x1) / 2, y, z0 + 0.2, x1 - x0, 1.0, 0.08, 0xa8a8a8); inst.add('plain', (x0 + x1) / 2, y, z1 - 0.2, x1 - x0, 1.0, 0.08, 0xa8a8a8);
  inst.add('plain', x0 + 0.2, y, (z0 + z1) / 2, 0.08, 1.0, z1 - z0, 0xa8a8a8); inst.add('plain', x1 - 0.2, y, (z0 + z1) / 2, 0.08, 1.0, z1 - z0, 0xa8a8a8);
}
function addBox(ctx, key, x0, z0, x1, z1, h, color, y0 = 0) {
  const w = x1 - x0, d = z1 - z0;
  ctx.inst.add(key, (x0 + x1) / 2, y0, (z0 + z1) / 2, w, h, d, color);
  if (y0 < 2) ctx.col.push({ x0, z0, x1, z1, h: y0 + h });
}

function blockContent(ctx, bi, bj) {
  const zn = G.zoneAt(bi, bj);
  const r = (s) => hash(bi, bj, s);
  const lr = G.lotRect(bi, bj);
  const { gb, inst } = ctx;
  const bx0 = L(bi), bz0 = L(bj), bx1 = bx0 + P, bz1 = bz0 + P;
  const hkey = bi + ',' + bj;
  // 電車の線路が通るブロック：建物なし（線路はチャンクごとにまとめて作る）
  if (G.RAIL_RES.has(hkey) && !G.isWaterZone(zn)) { gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.06, COL.grass); return; }
  // 水
  if (zn === Z.SEA) {
    // 陸との境目：砂浜はなだらかな波打ちぎわ、それ以外は護岸
    for (let [di, dj, ax, az, bx, bz] of [[-1, 0, bx0, bz1, bx0, bz0], [1, 0, bx1, bz0, bx1, bz1], [0, -1, bx0, bz0, bx1, bz0], [0, 1, bx1, bz1, bx0, bz1]]) {
      const nz = G.zoneAt(bi + di, bj + dj); if (G.isWaterZone(nz)) continue;
      const rk = di < 0 ? G.vRoad(bi, bj) : di > 0 ? G.vRoad(bi + 1, bj) : dj < 0 ? G.hRoad(bj, bi) : G.hRoad(bj + 1, bi);
      if (rk) { const o = G.ROAD_HALF[rk]; ax -= di * o; bx -= di * o; az -= dj * o; bz -= dj * o; }
      if (nz === Z.BEACH || nz === Z.CAMP) {
        const ox = -di * 38, oz = -dj * 38;
        gb.quad4([[ax, 0.04, az], [bx, 0.04, bz], [bx + ox, -2.4, bz + oz], [ax + ox, -2.4, az + oz]], COL.wetsand);
      } else gb.wall(ax, az, bx, bz, -3, 0.05, nz === Z.PORT ? 0x7a7a76 : 0x8a8a84);
    }
    return;
  }
  if (zn === Z.RIVER) {
    for (let [di, dj, ax, az, bx, bz] of [[-1, 0, bx0, bz1, bx0, bz0], [1, 0, bx1, bz0, bx1, bz1], [0, -1, bx0, bz0, bx1, bz0], [0, 1, bx1, bz1, bx0, bz1]]) {
      const nz = G.zoneAt(bi + di, bj + dj);
      if (!G.isWaterZone(nz)) {
        // 岸に道路が通っていたら、岸は道路の外側（川側）にずらして草むらは植えない
        const rk = di < 0 ? G.vRoad(bi, bj) : di > 0 ? G.vRoad(bi + 1, bj) : dj < 0 ? G.hRoad(bj, bi) : G.hRoad(bj + 1, bi);
        const off = rk ? G.ROAD_HALF[rk] : 0;
        ax -= di * off; bx -= di * off; az -= dj * off; bz -= dj * off;
        if (!rk) for (let q = 0.05; q < 1; q += 0.07) inst.add('bush', ax + (bx - ax) * q + di * 1.8, 0.05, az + (bz - az) * q + dj * 1.8, 1.4, 0.7, 1.4, 0x5f9a45);
        gb.wall(ax, az, bx, bz, -3, 0.05, 0x8a8a84); gb.quad(Math.min(ax, bx) - (di ? 0.6 : 0), Math.min(az, bz) - (dj ? 0.6 : 0), Math.max(ax, bx) + (di ? 0.6 : 0), Math.max(az, bz) + (dj ? 0.6 : 0), 0.06, 0x9a9890); }
    }
    return;
  }
  // 基本の地面
  let ground = zoneGround(zn);
  gb.quad(bx0, bz0, bx1, bz1, -0.2, COL.concrete, 0.02);
  // 売っている家（砂浜・森の区画でも家をたてる）
  { const hid0 = G.HOUSE_BLOCKS.get(hkey); if (hid0 && (zn === Z.BEACH || zn === Z.FOREST)) { ctx.houses.push(hid0); saleHouse(ctx, hid0, lr, bi, bj); if (zn === Z.BEACH) gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.105, COL.sand); return; } }
  // 山（森の区画にたくさん）
  if (zn === Z.FOREST && r(77) < 0.42) {
    const W = lr.x1 - lr.x0, D = lr.z1 - lr.z0, s = Math.min(W, D);
    gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.04, 0x4f7d45);
    inst.add('mtn', (lr.x0 + lr.x1) / 2, 0, (lr.z0 + lr.z1) / 2, s * 1.05, 30 + r(78) * 55, s * 1.05, 0xffffff, r(79) * 6.28);
    ctx.col.push({ x0: lr.x0 + 4, z0: lr.z0 + 4, x1: lr.x1 - 4, z1: lr.z1 - 4, h: 60 });
    for (let k = 0; k < 6; k++) { const a = r(k + 80) * 6.28, d = s * 0.47; tree(inst, (lr.x0 + lr.x1) / 2 + Math.cos(a) * d, (lr.z0 + lr.z1) / 2 + Math.sin(a) * d, 0.9 + r(k + 90) * 0.5, 'B', treeColor(r(k + 95), zn, SEASON)); }
    return;
  }
  if (zn === Z.POND) {
    const m = 14;
    gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.08, COL.park);
    // 池（地面に穴をあけるかわりに水面より下へ）
    gb.quad(bx0 + m, bz0 + m, bx1 - m, bz1 - m, 0.09, 0x4f7f6a, 0);
    gb.wall(bx0 + m, bz0 + m, bx1 - m, bz0 + m, -1, 0.1, 0x7a6a50); gb.wall(bx1 - m, bz1 - m, bx0 + m, bz1 - m, -1, 0.1, 0x7a6a50);
    ctx.ponds.push([bx0 + m, bz0 + m, bx1 - m, bz1 - m]);
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, rr = 40 + r(k) * 4; tree(inst, (bx0 + bx1) / 2 + Math.cos(a) * rr, (bz0 + bz1) / 2 + Math.sin(a) * rr, 0.8 + r(k + 40) * 0.5, 'A', treeColor(r(k + 60), Z.PARK, SEASON)); }
    return;
  }
  if (zn === Z.BEACH) {
    gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.05, COL.sand);
    // 海辺のお店（水族館・フェリー・釣具店・海の家など）
    const facB = G.facilityAt(bi, bj); if (facB) ctx.facilities.push(facB);
    // 波打ちぎわ（干潟）：海に面した辺に沿って
    const sea = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([di, dj]) => G.zoneAt(bi + di, bj + dj) === Z.SEA);
    for (const [di, dj] of sea) {
      const x0 = di > 0 ? bx1 - 30 : bx0, x1 = di < 0 ? bx0 + 30 : bx1, z0 = dj > 0 ? bz1 - 30 : bz0, z1 = dj < 0 ? bz0 + 30 : bz1;
      gb.quad(Math.max(x0, lr.x0), Math.max(z0, lr.z0), Math.min(x1, lr.x1), Math.min(z1, lr.z1), 0.06, COL.wetsand, 0.03);
      // 道路がない海側の辺は、砂浜を端まで
      const rk = di < 0 ? G.vRoad(bi, bj) : di > 0 ? G.vRoad(bi + 1, bj) : dj < 0 ? G.hRoad(bj, bi) : G.hRoad(bj + 1, bi);
      if (rk) continue;
      if (di) gb.quad(di < 0 ? bx0 : lr.x1, lr.z0, di < 0 ? lr.x0 : bx1, lr.z1, 0.05, COL.wetsand);
      else gb.quad(lr.x0, dj < 0 ? bz0 : lr.z1, lr.x1, dj < 0 ? lr.z0 : bz1, 0.05, COL.wetsand);
    }
    for (let k = 0; k < 5; k++) if (r(k + 10) < 0.6) {
      const x = lr.x0 + 8 + r(k + 20) * (lr.x1 - lr.x0 - 16), z = lr.z0 + 8 + r(k + 30) * (lr.z1 - lr.z0 - 16);
      if (G.seaEdgeDist(x, z) < 38) continue;
      if (facB && x > facB.box.x0 - 3 && x < facB.box.x1 + 3 && z > facB.box.z0 - 3 && z < facB.box.z1 + 3) continue;
      inst.add('cyl', x, 0, z, 0.08, 2.4, 0.08, 0xdddddd);
      inst.add('ball', x, 2.4, z, 3.2, 0.9, 3.2, pick([0xff6a5a, 0x3aa0ff, 0xffd23a, 0x5adfa0, 0xff9f2d], r(k + 50)));
    }
    if (r(3) < 0.25 && !facB) { const x = (lr.x0 + lr.x1) / 2, z = lr.z0 + 20; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) inst.add('plain', x + dx, 0, z + dz, 0.15, 3, 0.15, 0xf4f4f0); inst.add('plain', x, 3, z, 2.6, 1.4, 2.6, 0xe84a3a); }
    return;
  }
  if (G.HW_RES.has(hkey)) { gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.06, COL.grass); for (let k = 0; k < 6; k++) inst.add('bush', lr.x0 + 4 + r(k + 60) * (lr.x1 - lr.x0 - 8), 0, (k % 2 ? lr.z0 + 3 : lr.z1 - 3), 1.6, 1.0, 1.6, 0x4a8a3a); return; }
  if ([Z.PARK, Z.SUBURB, Z.FOREST, Z.CAMP, Z.RESIDENTIAL, Z.FARM].includes(zn)) { const n = 5, sw = (lr.x1 - lr.x0) / n, sd = (lr.z1 - lr.z0) / n; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) gb.quad(lr.x0 + a * sw, lr.z0 + b * sd, lr.x0 + (a + 1) * sw, lr.z0 + (b + 1) * sd, 0.06, ground, 0.16); }
  else gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.06, ground);
  const fac = G.facilityAt(bi, bj);
  if (fac) ctx.facilities.push(fac);
  const houseId = G.HOUSE_BLOCKS.get(hkey);
  if (houseId) { ctx.houses.push(houseId); saleHouse(ctx, houseId, lr, bi, bj); return; }
  // 施設がある区画は、その周りを避けて建てる
  const avoid = fac ? { x0: fac.box.x0 - 6, x1: fac.box.x1 + 6, z0: fac.box.z0 - 6, z1: fac.box.z1 + 6, f: fac } : null;
  if (avoid && fac.kind !== 'camp') {
    // 駐車場
    const pk = { S: [fac.box.x0 - 4, fac.box.z1, fac.box.x1 + 4, lr.z1], N: [fac.box.x0 - 4, lr.z0, fac.box.x1 + 4, fac.box.z0], E: [fac.box.x1, fac.box.z0 - 4, lr.x1, fac.box.z1 + 4], W: [lr.x0, fac.box.z0 - 4, fac.box.x0, fac.box.z1 + 4] }[fac.face];
    if (pk && Math.abs(pk[2] - pk[0]) > 2 && Math.abs(pk[3] - pk[1]) > 2) {
      gb.quad(pk[0], pk[1], pk[2], pk[3], 0.16, COL.asphalt2, 0.02);
      const vert = fac.face === 'S' || fac.face === 'N';
      if (vert) for (let x = pk[0] + 2; x < pk[2] - 1; x += 2.6) ctx.mk.quad(x, pk[1] + 1.5, x + 0.12, pk[1] + 6, 0.19, COL.white, 0);
      else for (let z = pk[1] + 2; z < pk[3] - 1; z += 2.6) ctx.mk.quad(pk[0] + 1.5, z, pk[0] + 6, z + 0.12, 0.19, COL.white, 0);
    }
    // 前が狭いお店は、建物の横にも駐車場
    const sl = G.shopSideLot(fac);
    if (sl) {
      const [x0, z0, x1, z1] = sl.lot; gb.quad(x0, z0, x1, z1, 0.16, COL.asphalt2, 0.02);
      for (const st of sl.stalls) { if (sl.vert) { ctx.mk.quad(st[0] - st[4] / 2, st[1] - 1.3, st[0] + st[4] / 2, st[1] - 1.18, 0.19, COL.white, 0); } else { ctx.mk.quad(st[0] - 1.3, st[1] - st[4] / 2, st[0] - 1.18, st[1] + st[4] / 2, 0.19, COL.white, 0); } }
      avoid.x0 = Math.min(avoid.x0, x0 - 1); avoid.x1 = Math.max(avoid.x1, x1 + 1); avoid.z0 = Math.min(avoid.z0, z0 - 1); avoid.z1 = Math.max(avoid.z1, z1 + 1);
    }
  }
  const free = (x0, z0, x1, z1) => !avoid || x1 < avoid.x0 || x0 > avoid.x1 || z1 < avoid.z0 || z0 > avoid.z1;
  const W_ = lr.x1 - lr.x0, D_ = lr.z1 - lr.z0;
  const d0 = Math.hypot((bx0 + 50), (bz0 + 50) + 800);

  if (zn === Z.DOWNTOWN || zn === Z.COMMERCIAL) {
    const dt = zn === Z.DOWNTOWN;
    const nx = dt ? (r(1) < 0.4 ? 1 : 2) : 3, nz = dt ? (r(2) < 0.4 ? 1 : 2) : 2;
    const pw = W_ / nx, pd = D_ / nz;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const s = a * 7 + b * 13;
      const x0 = lr.x0 + a * pw + 1.5, x1 = x0 + pw - 3, z0 = lr.z0 + b * pd + 1.5, z1 = z0 + pd - 3;
      if (!free(x0, z0, x1, z1)) continue;
      if (r(s + 3) < (dt ? 0.06 : 0.1)) { // 小さな広場
        gb.quad(x0, z0, x1, z1, 0.12, 0xb4aea4); tree(inst, (x0 + x1) / 2, (z0 + z1) / 2, 1, 'A', treeColor(r(s), zn, SEASON));
        inst.add('vend', x0 + 1, 0.1, z0 + 1, 1.0, 1.85, 0.75, pick([0xf4f4f4, 0xe83a3a, 0x2a6aff], r(s + 4))); continue;
      }
      let h;
      if (dt) { const k = Math.max(0, 1 - d0 / 2600); h = 30 + r(s + 4) * r(s + 5) * 230 * (0.35 + k) + r(s + 6) * 25; }
      else h = 10 + r(s + 4) * 32 + (r(s + 5) < 0.15 ? 40 : 0);
      const glassy = dt && r(s + 7) < 0.55;
      const key = glassy ? 'glass' : 'office';
      const col = glassy ? pick(GLASS, r(s + 8)) : pick(OFFICE, r(s + 8));
      if (dt && h > 60) {
        // ポディウム＋タワー（段々）
        addBox(ctx, 'office', x0, z0, x1, z1, 9, pick(OFFICE, r(s + 9)));
        const ins = Math.min(pw, pd) * 0.12;
        let tx0 = x0 + ins, tx1 = x1 - ins, tz0 = z0 + ins, tz1 = z1 - ins, y = 9, hh = h - 9;
        const tiers = r(s + 10) < 0.5 ? 1 : 2 + Math.floor(r(s + 11) * 2);
        for (let t = 0; t < tiers; t++) {
          const th = t === tiers - 1 ? hh : hh * (0.55 - t * 0.1);
          inst.add(key, (tx0 + tx1) / 2, y, (tz0 + tz1) / 2, tx1 - tx0, th, tz1 - tz0, col);
          y += th; hh -= th;
          const sh = (tx1 - tx0) * 0.1; tx0 += sh; tx1 -= sh; tz0 += sh; tz1 -= sh;
        }
        ctx.col.push({ x0, z0, x1, z1, h });
        // 屋上：ヘリポート / アンテナ / 設備
        const cx = (tx0 + tx1) / 2, cz = (tz0 + tz1) / 2;
        if (r(s + 12) < 0.35) { inst.add('plain', cx, y, cz, (tx1 - tx0) * 0.8, 0.4, (tz1 - tz0) * 0.8, 0x4a4d52); inst.add('plain', cx, y + 0.4, cz, 6, 0.05, 1, 0xffffff); }
        else { inst.add('plain', cx, y, cz, 0.4, 12 + r(s + 13) * 18, 0.4, 0xb0b0b0); inst.add('beacon', cx, y + 12 + r(s + 13) * 18, cz, 0.9, 0.9, 0.9, 0xffffff); }
        if (h > 100) for (const [qx, qz] of [[tx0, tz0], [tx1, tz1]]) inst.add('beacon', qx, y + 0.5, qz, 0.7, 0.7, 0.7, 0xffffff);
        for (let u = 0; u < 4; u++) inst.add('plain', tx0 + 2 + r(s + 20 + u) * (tx1 - tx0 - 4), y, tz0 + 2 + r(s + 30 + u) * (tz1 - tz0 - 4), 2.4, 1.6, 2.4, 0x9a9a98);
      } else {
        addBox(ctx, key, x0, z0, x1, z1, h, col);
        if (!glassy) { inst.add('front', (x0 + x1) / 2, 0.25, z1 + 0.05, (x1 - x0) * 0.9, 3.0, 0.1, 0xffffff); inst.add('front', x1 + 0.05, 0.25, (z0 + z1) / 2, 0.1, 3.0, (z1 - z0) * 0.9, 0xffffff); inst.add('plain', (x0 + x1) / 2, 3.25, z1 + 0.4, x1 - x0, 0.25, 0.8, 0x7a7a7a); }
        if (h < 50) rail(inst, x0, z0, x1, z1, h);
        for (let u = 0; u < 3; u++) inst.add('plain', x0 + 2 + r(s + 20 + u) * (x1 - x0 - 4), h, z0 + 2 + r(s + 30 + u) * (z1 - z0 - 4), 2, 1.4, 2, 0x9a9a98);
        if (r(s + 14) < 0.4) inst.add('cyl', x0 + 4, h, z0 + 4, 3, 2.5, 3, 0x8a9aa0);
        // 1階の店先（ネオン看板・縦看板）
        if (!dt || r(s + 15) < 0.6) {
          for (let u = 0; u < 3; u++) {
            const nc = pick(NEONS, r(s + 40 + u));
            const fx = r(s + 50 + u) < 0.5;
            if (fx) inst.add('neon', x0 + 3 + r(s + 60 + u) * (x1 - x0 - 6), 4 + r(s + 70 + u) * Math.min(12, h - 6), z1 + 0.4, 1.2, 4 + r(s + 80) * 4, 0.5, nc);
            else inst.add('neon', x1 + 0.4, 4 + r(s + 70 + u) * Math.min(12, h - 6), z0 + 3 + r(s + 60 + u) * (z1 - z0 - 6), 0.5, 4 + r(s + 80) * 4, 1.2, nc);
          }
          inst.add('neon', (x0 + x1) / 2, 3.2, z1 + 0.3, (x1 - x0) * 0.8, 0.8, 0.3, pick(NEONS, r(s + 90)));
        }
      }
    }
    // 街路樹
    for (let k = 0; k < 4; k++) { const x = lr.x0 + 6 + k * (W_ - 12) / 3; if (free(x - 2, lr.z1 - 2, x + 2, lr.z1 + 2)) tree(inst, x, lr.z1 + 0.5, 0.75, 'G', 0); }
    if (r(120) < 0.5) inst.add('vend', lr.x0 + 1, 0.1, lr.z1 - 1.5, 1.0, 1.85, 0.75, pick([0xf4f4f4, 0xe83a3a, 0x2a6aff, 0x3aaa5a], r(121)));
    return;
  }
  if (zn === Z.RESIDENTIAL || zn === Z.SUBURB) {
    const apt = zn === Z.RESIDENTIAL && r(1) < 0.45;
    if (apt) {
      const n = r(2) < 0.5 ? 1 : 2;
      for (let a = 0; a < n; a++) {
        const z0 = lr.z0 + 6 + a * D_ / n, z1 = z0 + Math.min(16, D_ / n - 10), x0 = lr.x0 + 8, x1 = lr.x1 - 8;
        if (!free(x0, z0, x1, z1)) continue;
        const h = 9 + Math.floor(r(a + 3) * 6) * 3;
        addBox(ctx, 'apart', x0, z0, x1, z1, h, pick(WALLS, r(a + 4)));
        // ベランダ（各階の横帯）
        for (let y = 3; y < h - 1; y += 3) { inst.add('plain', (x0 + x1) / 2, y, z1 + 0.6, x1 - x0, 0.15, 1.2, 0xe8e8e4); inst.add('plain', (x0 + x1) / 2, y + 0.15, z1 + 1.15, x1 - x0, 1.0, 0.08, 0xd8d4cc); }
        for (let x = x0 + 6; x < x1 - 1; x += 6) inst.add('plain', x, 0, z1 + 0.6, 0.12, h - 1, 1.2, 0xd0ccc4);
        inst.add('cyl', x1 - 4, h + 0.6, z0 + 4, 2.4, 2.2, 2.4, 0xc8ccd0); for (const dx of [-0.8, 0.8]) inst.add('plain', x1 - 4 + dx, h + 0.3, z0 + 4, 0.15, 0.5, 2, 0x8a8a8a);
        rail(inst, x0, z0, x1, z1, h + 0.6);
        inst.add('plain', (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 0.4, 0.6, z1 - z0 + 0.4, 0x8a8a8a);
      }
    } else {
      const n = zn === Z.SUBURB ? 2 : 3;
      const pw = W_ / n, pd = D_ / n;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const s = a * 11 + b * 17;
        if (zn === Z.SUBURB && r(s + 1) < 0.3) { gb.quad(lr.x0 + a * pw + 2, lr.z0 + b * pd + 2, lr.x0 + (a + 1) * pw - 2, lr.z0 + (b + 1) * pd - 2, 0.1, r(s + 2) < 0.5 ? COL.field : COL.paddy); continue; }
        const cx = lr.x0 + (a + 0.5) * pw, cz = lr.z0 + (b + 0.5) * pd;
        const w = Math.min(pw - 6, 8 + r(s + 3) * 4), d = Math.min(pd - 6, 7 + r(s + 4) * 3), h = r(s + 5) < 0.75 ? 6.2 : 3.4;
        const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
        if (!free(x0 - 2, z0 - 2, x1 + 2, z1 + 2)) continue;
        addBox(ctx, 'house', x0, z0, x1, z1, h, pick(WALLS, r(s + 6)));
        inst.add('plain', cx, 0.1, z1 + 0.04, 1.0, 2.1, 0.08, pick([0x6b4a2e, 0x3a2a20, 0xf4f0e8, 0x2a3a50], r(s + 14)));
        for (const wx of [-0.3, 0.3]) { inst.add('plain', cx + wx * w + (wx < 0 ? -0.4 : 0.4), 1.0, z1 + 0.04, 1.3, 1.1, 0.06, 0x2a3a50); if (h > 5) inst.add('plain', cx + wx * w, 3.9, z1 + 0.04, 1.2, 1.0, 0.06, 0x2a3a50); }
        for (const gx of [-1.1, 1.1]) inst.add('plain', cx + gx, 0, cz + pd / 2 - 1.2, 0.35, 1.5, 0.35, 0x9a948a);
        const rotRoof = r(s + 7) < 0.5;
        inst.add('roof', cx, h, cz, rotRoof ? d + 0.8 : w + 0.8, 2.4, rotRoof ? w + 0.8 : d + 0.8, pick(ROOFS, r(s + 8)), rotRoof ? Math.PI / 2 : 0);
        // 塀・植木・車庫
        gb.quad(cx - pw / 2 + 1.5, cz - pd / 2 + 1.5, cx + pw / 2 - 1.5, cz + pd / 2 - 1.5, 0.12, zn === Z.SUBURB ? COL.grass : 0x7aa260);
        for (const sd of [-1, 1]) inst.add('plain', cx + sd * (pw / 4 + 0.35), 0, cz + pd / 2 - 1.2, pw / 2 - 2.2, 1.1, 0.18, 0xbdb8ae);
        if (r(s + 9) < 0.6) tree(inst, cx + w / 2 + 1.8, cz - d / 2, 0.55, 'A', treeColor(r(s + 10), zn, SEASON));
        if (r(s + 11) < 0.35) ctx.parked.push([cx - w / 2 - 1.5, cz + d / 2 + 2.2, Math.PI / 2 * (r(s + 12) < 0.5 ? 0 : 2), r(s + 13)]);
      }
    }
    // 電柱と電線
    const poles = [];
    for (let x = lr.x0 + 4; x < lr.x1; x += 30) { inst.add('cyl', x, 0, lr.z1 + 0.7, 0.32, 9, 0.32, 0x9a9690); inst.add('plain', x, 8.2, lr.z1 + 0.7, 1.6, 0.12, 0.12, 0x6a6660); poles.push(x); }
    for (let k = 0; k < poles.length - 1; k++) for (const o of [-0.7, 0.7]) ctx.wires.push(poles[k] + o, 8.3, lr.z1 + 0.7, poles[k + 1] + o, 8.0, lr.z1 + 0.7);
    if (r(130) < 0.3) inst.add('vend', lr.x1 - 2, 0.1, lr.z1 - 1.2, 1.0, 1.85, 0.75, pick([0xf4f4f4, 0xe83a3a, 0x2a6aff], r(131)));
    return;
  }
  if (zn === Z.FARM) {
    // 畑の列（色の帯）
    const vertical = r(1) < 0.5;
    const nplots = 2 + Math.floor(r(2) * 2);
    for (let p = 0; p < nplots; p++) {
      const a0 = (vertical ? lr.x0 : lr.z0) + p * (vertical ? W_ : D_) / nplots + 1.5, a1 = a0 + (vertical ? W_ : D_) / nplots - 3;
      const kind = r(p + 3);
      const crop = kind < 0.35 ? COL.paddy : kind < 0.7 ? COL.field : 0x9a8a3a;
      for (let s = (vertical ? lr.z0 : lr.x0) + 1; s < (vertical ? lr.z1 : lr.x1) - 1.5; s += 2.4) {
        if (vertical) { gb.quad(a0, s, a1, s + 1.2, 0.15, crop, 0.08); gb.quad(a0, s + 1.2, a1, s + 2.4, 0.12, COL.soil, 0.05); }
        else { gb.quad(s, a0, s + 1.2, a1, 0.15, crop, 0.08); gb.quad(s + 1.2, a0, s + 2.4, a1, 0.12, COL.soil, 0.05); }
      }
    }
    if (r(4) < 0.3 && free(lr.x0 + 4, lr.z0 + 4, lr.x0 + 16, lr.z0 + 14)) {
      addBox(ctx, 'house', lr.x0 + 4, lr.z0 + 4, lr.x0 + 16, lr.z0 + 14, 5, 0xe8dcc8);
      inst.add('roof', lr.x0 + 10, 5, lr.z0 + 9, 13, 3, 11, 0x3a3a3a);
    }
    if (r(5) < 0.25) { // ビニールハウス
      const x0 = lr.x1 - 30, z0 = lr.z0 + 6;
      addBox(ctx, 'plain', x0, z0, x0 + 24, z0 + 8, 2.2, 0xe8f0f4);
      inst.add('cyl', x0 + 12, 2.2, z0 + 4, 8, 0.01, 8, 0xe8f0f4);
    }
    for (let k = 0; k < 3; k++) if (r(k + 20) < 0.4) tree(inst, lr.x0 + r(k + 30) * W_, lr.z1 - 1, 0.8, 'A', treeColor(r(k + 40), zn, SEASON));
    return;
  }
  if (zn === Z.FOREST) {
    const n = 80;
    for (let k = 0; k < n; k++) {
      const x = lr.x0 + r(k * 3 + 1) * W_, z = lr.z0 + r(k * 3 + 2) * D_;
      if (!free(x - 1, z - 1, x + 1, z + 1)) continue;
      const s = 0.8 + r(k * 3 + 3) * 0.9;
      tree(inst, x, z, s, forestKind(r(k + 500)), treeColor(r(k + 700), zn, SEASON));
      ctx.col.push({ x0: x - 0.4 * s, z0: z - 0.4 * s, x1: x + 0.4 * s, z1: z + 0.4 * s, h: 3 });
    }
    return;
  }
  if (zn === Z.PARK || zn === Z.CAMP) {
    const cx = (lr.x0 + lr.x1) / 2, cz = (lr.z0 + lr.z1) / 2;
    gb.quad(cx - 2, lr.z0, cx + 2, lr.z1, 0.12, COL.dirt); gb.quad(lr.x0, cz - 2, lr.x1, cz + 2, 0.125, COL.dirt);
    for (let k = 0; k < (zn === Z.CAMP ? 14 : 26); k++) {
      const x = lr.x0 + 4 + r(k * 3 + 1) * (W_ - 8), z = lr.z0 + 4 + r(k * 3 + 2) * (D_ - 8);
      if (Math.abs(x - cx) < 5 || Math.abs(z - cz) < 5) continue;
      if (!free(x - 1, z - 1, x + 1, z + 1)) continue;
      if (zn === Z.CAMP && Math.hypot(x - G.TENT_POS.x, z - G.TENT_POS.z) < 10) continue;
      tree(inst, x, z, 0.8 + r(k + 90) * 0.6, parkKind(r(k + 120)), treeColor(r(k + 300), zn, SEASON));
    }
    for (let k = 0; k < 14; k++) { const t = k / 14; inst.add('bush', cx + 3.2, 0.12, lr.z0 + 4 + t * (D_ - 8), 1.1, 0.8, 1.1, 0x4a8a3a); inst.add('bush', lr.x0 + 4 + t * (W_ - 8), 0.12, cz - 3.2, 1.1, 0.8, 1.1, 0x548f3e); }
    for (let k = 0; k < 6; k++) { // ベンチ
      const x = cx + (k % 2 ? 4 : -4), z = lr.z0 + 10 + k * (D_ - 20) / 6;
      inst.add('plain', x, 0.42, z, 0.6, 0.08, 1.8, 0x8a5a3a); inst.add('plain', x + (k % 2 ? 0.3 : -0.3), 0.5, z, 0.08, 0.5, 1.8, 0x8a5a3a); for (const dz of [-0.75, 0.75]) inst.add('plain', x, 0, z + dz, 0.5, 0.42, 0.08, 0x4a4a4e);
    }
    if (zn === Z.PARK && r(5) < 0.4) { // 遊具（すべり台）
      inst.add('plain', cx + 15, 0, cz + 15, 2, 2.4, 2, 0xff6a3a); const s = new THREE.Object3D();
      inst.add('plain', cx + 15, 1.2, cz + 18, 1, 0.1, 4, 0x3aa0ff);
    }
    if (zn === Z.PARK && bi === 109 && bj === 72) { // 噴水
      inst.add('cyl', cx, 0, cz - 20, 12, 0.6, 12, 0xcfcac0); inst.add('cyl', cx, 0.6, cz - 20, 1, 3, 1, 0xcfcac0);
    }
    if (zn === Z.CAMP) {
      for (let k = 0; k < 6; k++) {
        const x = lr.x0 + 12 + r(k + 5) * (W_ - 24), z = lr.z0 + 12 + r(k + 15) * (D_ - 24);
        if (Math.hypot(x - G.TENT_POS.x, z - G.TENT_POS.z) < 12 || Math.abs(x - cx) < 6 || Math.abs(z - cz) < 6) continue;
        ctx.tents.push([x, z, pick([0x3aa0ff, 0x5adf7a, 0xffd23a, 0xff6a8a, 0xb07aff], r(k + 25)), r(k + 35) * 6]);
      }
      inst.add('plain', G.TENT_POS.x + 5, 0.4, G.TENT_POS.z + 4, 1.8, 0.08, 0.9, 0x8a5a3a);
      inst.add('cyl', G.TENT_POS.x - 4, 0.1, G.TENT_POS.z + 4, 1.2, 0.3, 1.2, 0x6a6a6a);
      ctx.fires.push([G.TENT_POS.x - 4, G.TENT_POS.z + 4]);
    }
    return;
  }
  if (zn === Z.PORT) {
    // 海に面した側に、岸壁とクレーン
    for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (G.zoneAt(bi + di, bj + dj) !== Z.SEA || r(1 + di + dj * 3) > 0.55) continue;
      const ex = di ? (di > 0 ? lr.x1 : lr.x0) : (bx0 + bx1) / 2, ez = dj ? (dj > 0 ? lr.z1 : lr.z0) : (bz0 + bz1) / 2;
      const x = ex - di * 10, z = ez - dj * 10;
      for (const dx of [-6, 6]) for (const dz of [-5, 5]) inst.add('plain', x + dx, 0, z + dz, 1, 30, 1, 0xd84a2a);
      inst.add('plain', x + di * 14, 30, z + dj * 14, di ? 50 : 14, 3, di ? 14 : 50, 0xd84a2a);
      ctx.col.push({ x0: x - 7, z0: z - 6, x1: x + 7, z1: z + 6, h: 2 });
    }
    for (let k = 0; k < 6; k++) {
      const x0 = lr.x0 + 4 + (k % 3) * (W_ / 3), z0 = lr.z0 + 4 + Math.floor(k / 3) * (D_ / 2.2);
      const x1 = x0 + W_ / 3 - 8, z1 = z0 + D_ / 2.2 - 10;
      if (!free(x0, z0, x1, z1) || Math.min(G.seaEdgeDist(x0, z0), G.seaEdgeDist(x1, z1), G.seaEdgeDist(x0, z1), G.seaEdgeDist(x1, z0)) < 26) continue;
      if (r(k + 3) < 0.5) {
        addBox(ctx, 'ware', x0, z0, x1, z1, 8 + r(k + 4) * 6, pick([0xc8c4b8, 0xa8b0b8, 0xd8d0c0, 0x8aa0b0], r(k + 5)));
      } else {
        const cols = [0xd84a2a, 0x2a6ad8, 0x2aa85a, 0xe8a82a, 0x8a5aa8, 0xe8e8e8];
        for (let u = 0; u < 4; u++) for (let v = 0; v < 2; v++) for (let w = 0; w < 1 + Math.floor(r(k * 9 + u + v) * 3); w++)
          inst.add('plain', x0 + 1.5 + u * 3, w * 2.6, z0 + 3 + v * 6.5, 2.4, 2.55, 6.0, pick(cols, r(k * 31 + u * 7 + v * 3 + w)));
        ctx.col.push({ x0, z0, x1: x0 + 12, z1: z0 + 14, h: 3 });
      }
    }
    return;
  }
}

// ---------- 施設の建物 ----------
const facMat = {};
function fMat(color, opt = {}) { const k = color + '|' + (opt.e || '') + '|' + (opt.side || 0); return facMat[k] ||= new THREE.MeshStandardMaterial({ color, roughness: opt.r ?? 0.7, metalness: opt.m ?? 0, emissive: opt.e ?? 0, emissiveIntensity: opt.ei ?? 0.0, side: opt.side ?? THREE.FrontSide }); }
export const shopGlass = new THREE.MeshStandardMaterial({ color: 0x8fb8d0, roughness: 0.1, metalness: 0.5, emissive: 0xfff2d0, emissiveIntensity: 0.15, transparent: true, opacity: 0.55 });
function buildFacility(f) {
  const g = new THREE.Group();
  const c = CHAINS[f.chain];
  const col = new THREE.Color(c.color);
  const { w, d, h } = f;
  const wall = f.kind === 'cityhall' ? 0xe8e4dc : 0xf2f0ea;
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (f.kind === 'stadium') {
    // スタジアム：だ円のスタンド・緑のグラウンド・照明塔
    add(new THREE.BoxGeometry(w, 0.06, d), fMat(0x8a8c90), 0, 0.03, 0);
    const field = add(new THREE.CylinderGeometry(1, 1, 0.1, 40), fMat(0x3aa84a), 0, 0.12, 0); field.scale.set(w * 0.34, 1, d * 0.32);
    for (let k = 0; k < 4; k++) { const ring = add(new THREE.CylinderGeometry(1, 1, 3, 40, 1, true), fMat(k % 2 ? 0x2a5aa8 : 0xd8d8dc, { side: THREE.DoubleSide }), 0, 2 + k * 3.6, 0); const sc = 0.38 + k * 0.035; ring.scale.set(w * sc, 1, d * sc); }
    const out = add(new THREE.CylinderGeometry(1, 1, 16, 40, 1, true), fMat(0xe8e4dc, { side: THREE.DoubleSide }), 0, 8, 0); out.scale.set(w * 0.5, 1, d * 0.5);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { add(new THREE.BoxGeometry(0.8, 30, 0.8), fMat(0xb8bcc2), sx * w * 0.44, 15, sz * d * 0.44); add(new THREE.BoxGeometry(5, 3, 0.6), fMat(0xffffff, { e: 0xffffee, ei: 0.8 }), sx * w * 0.44, 30, sz * d * 0.44); }
    add(new THREE.BoxGeometry(14, 6, 0.6), fMat(0x1a1a1e, { e: 0x2a4a2a, ei: 0.4 }), 0, 19, -d * 0.48);
    const sign = add(new THREE.PlaneGeometry(16, 2.4), signMat(f.chain), 0, 17, d / 2 + 0.1); sign.userData.sign = true;
  } else if (f.kind === 'golf' || f.kind === 'batting') {
    // 打ちっぱなし・バッティング：手前に建物、奥に高いネット
    const bd = f.kind === 'golf' ? 10 : 9;
    add(new THREE.BoxGeometry(w, 0.06, d), fMat(f.kind === 'golf' ? 0x5ab84a : 0x6a8a5a), 0, 0.03, 0);
    add(new THREE.BoxGeometry(w, h, bd), fMat(col.getHex()), 0, h / 2, d / 2 - bd / 2); add(new THREE.BoxGeometry(w + 0.6, 0.5, bd + 0.6), fMat(0xf2f2f2), 0, h + 0.25, d / 2 - bd / 2);
    add(new THREE.BoxGeometry(w * 0.6, h * 0.55, 0.2), shopGlass, 0, h * 0.35, d / 2 + 0.05);
    const NH = f.kind === 'golf' ? 22 : 12, netM = new THREE.MeshBasicMaterial({ color: 0x2a3a2a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    for (const sx of [-1, 1]) { const n = add(new THREE.PlaneGeometry(d - bd, NH), netM, sx * w / 2, NH / 2, -bd / 2); n.rotation.y = Math.PI / 2; }
    add(new THREE.PlaneGeometry(w, NH), netM, 0, NH / 2, -d / 2);
    for (let k = 0; k <= 4; k++) for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.4, NH, 0.4), fMat(0x8a8e94), sx * w / 2, NH / 2, d / 2 - bd - k * (d - bd) / 4);
    if (f.kind === 'golf') for (let k = 1; k <= 3; k++) { add(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), fMat(0xeeeeee), (k - 2) * 8, 1.25, d / 2 - bd - k * 14); add(new THREE.BoxGeometry(1, 0.6, 0.03), fMat(0xe8402a), (k - 2) * 8 + 0.5, 2.2, d / 2 - bd - k * 14); }
    else { add(new THREE.CircleGeometry(2.2, 24), fMat(0xffd23a, { e: 0xffd23a, ei: 0.4, side: THREE.DoubleSide }), 0, 9, -d / 2 + 0.3); add(new THREE.BoxGeometry(2, 1.6, 1.4), fMat(0x3a3a40), 0, 0.8, -d / 2 + 8); }
    const sign = add(new THREE.PlaneGeometry(w - 4, 1.6), signMat(f.chain), 0, h + 1.4, d / 2 + 0.1); sign.userData.sign = true;
  } else if (f.kind === 'ski') {
    // スキー場：ロッジと大きな斜面・リフト（冬は雪、ほかの季節は草）
    const mo = new Date().getMonth() + 1, snow = true;
    add(new THREE.BoxGeometry(w, 0.06, d), fMat(0xeef2f6), 0, 0.03, 0);
    const slope = add(new THREE.BoxGeometry(w * 0.9, 1, d * 0.75), fMat(0xf4f8fc), 0, 11, -d * 0.1); slope.rotation.x = -0.36;
    add(new THREE.BoxGeometry(w * 0.9, 22, 2), fMat(0xe8eef4), 0, 11, -d * 0.48);
    for (let k = 0; k < 6; k++) { add(new THREE.CylinderGeometry(0.2, 0.25, 7, 6), fMat(0x5a5d62), w * 0.33, 3.5 + k * 3.4, d * 0.22 - k * 8); }
    for (let k = 0; k < 8; k++) { const t = add(new THREE.ConeGeometry(1.6, 5, 7), fMat(0x2a6a3a), -w * 0.42 + (k % 2) * 2.5, 2.5 + (k / 8) * 16, d * 0.25 - k * 6); }
    add(new THREE.BoxGeometry(18, 7, 10), fMat(0x8a5a3a), 0, 3.5, d / 2 - 5); const rf = add(new THREE.ConeGeometry(13, 4, 4), fMat(0x4a2a1a), 0, 9, d / 2 - 5); rf.rotation.y = Math.PI / 4;
    const sign = add(new THREE.PlaneGeometry(14, 1.6), signMat(f.chain), 0, 6.2, d / 2 + 0.1); sign.userData.sign = true;
  } else if (f.kind === 'coinpark') {
    // コインパーキング：アスファルト・白線・車止め・精算機・P看板（建物なし。車で入れる）
    add(new THREE.BoxGeometry(w, 0.06, d), fMat(0x4a4c52), 0, 0.03, 0);
    for (const row of [-1, 1]) for (let k = 0; k <= 6; k++) add(new THREE.BoxGeometry(0.12, 0.02, 5.4), fMat(0xf4f4f0), -w / 2 + 3 + k * 4, 0.07, row * (d / 2 - 3.2));
    for (const row of [-1, 1]) for (let k = 0; k < 6; k++) { add(new THREE.BoxGeometry(1.4, 0.14, 0.25), fMat(0xd8d4cc), -w / 2 + 5 + k * 4, 0.1, row * (d / 2 - 0.8)); add(new THREE.BoxGeometry(0.5, 0.08, 0.5), fMat(0x2a2a2e), -w / 2 + 5 + k * 4, 0.1, row * (d / 2 - 3.4)); }
    add(new THREE.BoxGeometry(0.8, 1.5, 0.5), fMat(0xf2b01d), w / 2 - 1.5, 0.75, d / 2 - 0.6); add(new THREE.BoxGeometry(0.5, 0.35, 0.05), fMat(0x2a2a2e, { e: 0x88ccff, ei: 0.4 }), w / 2 - 1.5, 1.2, d / 2 - 0.34);
    add(new THREE.BoxGeometry(0.3, 6, 0.3), fMat(0xcccccc), -w / 2 + 0.8, 3, d / 2 - 0.5);
    const pt = add(new THREE.PlaneGeometry(4, 1), signMat(f.chain, true), -w / 2 + 0.8, 6.2, d / 2 - 0.5); pt.userData.sign = true;
    add(new THREE.BoxGeometry(1.6, 1.6, 0.2), fMat(0x2a5ad8, { e: 0x2a5ad8, ei: 0.3 }), -w / 2 + 0.8, 4.8, d / 2 - 0.5);
  } else if (f.kind === 'evcharge') {
    // EV充電：屋根＋充電器4台
    add(new THREE.BoxGeometry(w, 0.06, d), fMat(0x50525a), 0, 0.03, 0);
    add(new THREE.BoxGeometry(w - 1, 0.5, d - 2), fMat(0xf4f4f4), 0, 4.6, 0); add(new THREE.BoxGeometry(w - 0.9, 0.3, d - 1.9), fMat(col.getHex(), { e: col.getHex(), ei: 0.25 }), 0, 4.25, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.3, 4.4, 0.3), fMat(0xdddddd), sx * (w / 2 - 1.5), 2.2, sz * (d / 2 - 1.5));
    for (let k = 0; k < 4; k++) { const x = -w / 2 + 3 + k * (w - 6) / 3; add(new THREE.BoxGeometry(0.8, 1.7, 0.5), fMat(0xf4f4f4), x, 0.85, -d / 2 + 2); add(new THREE.BoxGeometry(0.6, 0.4, 0.05), fMat(0x1a1a1a, { e: 0x3affc8, ei: 0.6 }), x, 1.3, -d / 2 + 2.27); add(new THREE.BoxGeometry(0.82, 0.25, 0.52), fMat(col.getHex()), x, 1.6, -d / 2 + 2); }
    const sign = add(new THREE.PlaneGeometry(w - 2, 1.0), signMat(f.chain), 0, 4.6, d / 2 - 0.98); sign.userData.sign = true;
  } else if (f.kind === 'gas') {
    // キャノピー＋給油機＋小さな売店
    add(new THREE.BoxGeometry(w + 6, 0.9, d + 4), fMat(0xf4f4f4), 0, 5.4, 2);
    add(new THREE.BoxGeometry(w + 6.1, 0.5, d + 4.1), fMat(col.getHex(), { e: col.getHex(), ei: 0.2 }), 0, 5.0, 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.4, 5, 0.4), fMat(0xdddddd), sx * w * 0.35, 2.5, 2 + sz * d * 0.3);
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(1.2, 1.8, 0.7), fMat(col.getHex()), sx * 3, 0.9, 2); add(new THREE.BoxGeometry(0.9, 0.5, 0.72), fMat(0x222222, { e: 0x88ff88, ei: 0.4 }), sx * 3, 1.45, 2); }
    add(new THREE.BoxGeometry(8, 4, 6), fMat(wall), 0, 2, -d / 2 - 1);
    const sign = add(new THREE.PlaneGeometry(w + 5, 1.2), signMat(f.chain), 0, 5.4, 2 + (d + 4) / 2 + 0.01);
    sign.userData.sign = true;
    const pole = add(new THREE.BoxGeometry(0.5, 9, 0.5), fMat(0xdddddd), w / 2 + 4, 4.5, d / 2 + 6);
    const pm = gasPM ||= new THREE.MeshStandardMaterial({ map: gasPriceTex(), emissive: 0xffffff, emissiveMap: gasPriceTex(), emissiveIntensity: 0.4 });
    const pp = add(new THREE.PlaneGeometry(2.6, 2.4), pm, w / 2 + 4, 5.2, d / 2 + 6.27); pp.userData.sign = true;
    const pt = add(new THREE.BoxGeometry(3, 3, 0.4), fMat(col.getHex(), { e: col.getHex(), ei: 0.3 }), w / 2 + 4, 8, d / 2 + 6);
  } else {
    // 本体
    // 本体（入口側は 2.6m 奥まで店内として空ける）
    const gh0 = Math.min(3.2, h * 0.55), inD = 2.6;
    add(new THREE.BoxGeometry(w, h, d - inD), fMat(wall, { r: 0.85 }), 0, h / 2, -inD / 2);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.3, h, inD), fMat(wall, { r: 0.85 }), sx * (w / 2 - 0.15), h / 2, d / 2 - inD / 2);
    add(new THREE.BoxGeometry(w, h - gh0 - 0.2, inD), fMat(wall, { r: 0.85 }), 0, gh0 + 0.2 + (h - gh0 - 0.2) / 2, d / 2 - inD / 2);
    add(new THREE.BoxGeometry(w - 0.6, 0.05, inD), fMat(0xd8d4cc), 0, 0.02, d / 2 - inD / 2);
    add(new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4), fMat(0x9a9a98), 0, h + 0.25, 0);
    // 正面ガラス
    const gh = Math.min(3.2, h * 0.55);
    add(new THREE.BoxGeometry(w * 0.86, gh, 0.2), shopGlass, 0, gh / 2 + 0.2, d / 2 + 0.05);
    add(new THREE.PlaneGeometry(w * 0.84, gh * 0.95), MATS.shopLight, 0, gh / 2 + 0.2, d / 2 - 2.4);
    if (!['dealer', 'cityhall', 'hotel', 'realty', 'firestation', 'kishodai', 'cleancenter', 'moving', 'school', 'hellowork', 'observ', 'onsen', 'takarakuji', 'rentacar', 'jinja'].includes(f.kind)) {
      const nS = Math.max(2, Math.floor(w * 0.84 / 2.4));
      for (let k = 0; k < nS; k++) { const sx = -w * 0.42 + (k + 0.5) * w * 0.84 / nS; if (Math.abs(sx) < 1.4) continue;
        add(new THREE.BoxGeometry(1.6, 1.5, 0.45), fMat(0xe8e8e4), sx, 0.75, d / 2 - 1.3);
        for (let q = 0; q < 3; q++) add(new THREE.BoxGeometry(1.5, 0.22, 0.05), fMat([0xe84a3a, 0x3a8ad8, 0xf2c23a, 0x3aaa5a, 0xff9f2d][(k + q) % 5]), sx, 0.35 + q * 0.45, d / 2 - 1.06); }
      add(new THREE.BoxGeometry(1.8, 0.95, 0.6), fMat(new THREE.Color(c.color).getHex()), w * 0.3, 0.48, d / 2 - 0.7);
      add(new THREE.BoxGeometry(0.35, 0.3, 0.3), fMat(0x2a2a2e), w * 0.3, 1.1, d / 2 - 0.7);
    }
    // 帯（チェーンカラー）と看板
    add(new THREE.BoxGeometry(w + 0.2, 0.6, d + 0.2), fMat(col.getHex()), 0, gh + 0.6, 0);
    const shh = Math.max(1.1, Math.min(Math.min(w * 0.8, 16) / 4, h - gh - 1.2)), sw = shh * 4;
    const sign = add(new THREE.PlaneGeometry(sw, shh), signMat(f.chain, false, f.name !== c.n ? f.name : undefined), 0, gh + 0.95 + shh / 2, d / 2 + 0.12);
    sign.userData.sign = true;
    // ひさし
    if (['cafe', 'diner', 'burger', 'book', 'tackle', 'bugshop', 'farmstand', 'kiosk', 'realty'].includes(f.kind)) {
      const aw = add(new THREE.BoxGeometry(w * 0.9, 0.12, 2.2), fMat(col.getHex()), 0, gh + 0.25, d / 2 + 1.1); aw.rotation.x = 0.25;
    }
    // 入口（自動ドアの光）
    add(new THREE.BoxGeometry(2.4, 2.4, 0.1), fMat(0xffffff, { e: 0xfff6dc, ei: 0.6 }), 0, 1.2, d / 2 + 0.16);
    add(new THREE.BoxGeometry(2.6, 0.12, 0.14), fMat(0x6a6a70, { m: 0.6, r: 0.4 }), 0, 2.46, d / 2 + 0.17);
    for (const dx of [-1.25, 0, 1.25]) add(new THREE.BoxGeometry(0.06, 2.4, 0.13), fMat(0x6a6a70, { m: 0.6, r: 0.4 }), dx, 1.2, d / 2 + 0.17);
    add(new THREE.BoxGeometry(2.6, 0.02, 1.2), fMat(0x3a3a40), 0, 0.01, d / 2 + 0.8);
    // のぼり旗
    if (['conv', 'super', 'diner', 'burger', 'cafe', 'drug', 'home', 'farmstand', 'recycle'].includes(f.kind)) for (const fx of [-w / 2 + 0.6, w / 2 - 0.6]) {
      add(new THREE.CylinderGeometry(0.025, 0.025, 3.2, 6), fMat(0xdddddd, { m: 0.5 }), fx, 1.6, d / 2 + 1.4);
      add(new THREE.BoxGeometry(0.55, 1.8, 0.02), fMat(new THREE.Color(c.color).getHex()), fx + 0.3, 2.0, d / 2 + 1.4);
      add(new THREE.BoxGeometry(0.55, 0.25, 0.025), fMat(0xffffff), fx + 0.3, 2.6, d / 2 + 1.4);
    }
    // 自転車置き場
    if (['conv', 'super', 'drug', 'book', 'home'].includes(f.kind)) {
      const bx = -w / 2 - 1.5;
      add(new THREE.BoxGeometry(0.06, 0.06, 4), fMat(0x8a8a90, { m: 0.7 }), bx, 0.5, d / 2 - 1);
      for (let k = 0; k < 3; k++) { const z = d / 2 - 2.5 + k * 1.2;
        for (const dx of [-0.5, 0.5]) { const t = add(new THREE.TorusGeometry(0.3, 0.03, 5, 16), fMat(0x1a1a1a), bx + dx, 0.33, z); t.rotation.y = Math.PI / 2; }
        add(new THREE.BoxGeometry(0.9, 0.05, 0.05), fMat([0x3a8ad8, 0xe84a3a, 0xf4f4f0][k]), bx, 0.6, z).rotation.z = 0.2; }
    }
    if (f.kind === 'cityhall') { for (let k = -3; k <= 3; k++) add(new THREE.CylinderGeometry(0.6, 0.6, 10, 10), fMat(0xf4f0e8), k * 6, 5, d / 2 + 3); add(new THREE.BoxGeometry(w * 0.9, 1, 6), fMat(0xe8e4dc), 0, 10.5, d / 2 + 3); add(new THREE.BoxGeometry(10, 10, 10), fMat(0xe8e4dc), 0, h + 5, 0); add(new THREE.CylinderGeometry(3, 3, 0.4, 20), fMat(0xffffff, { e: 0xffffff, ei: 0.2 }), 0, h + 7, 5.05).rotation.x = Math.PI / 2; }
    if (f.kind === 'dealer') { add(new THREE.BoxGeometry(w * 0.9, h * 0.8, 0.3), shopGlass, 0, h * 0.4, d / 2 + 0.1); }
    if (f.kind === 'jinja') {
      // 鳥居・お社
      const tx = 0, tz = d / 2 + 3;
      for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.35, 0.4, 6, 10), fMat(0xd8402a), tx + sx * 2.6, 3, tz);
      add(new THREE.BoxGeometry(7.6, 0.5, 0.6), fMat(0x1a1a1a), tx, 6.2, tz); add(new THREE.BoxGeometry(6.6, 0.35, 0.45), fMat(0xd8402a), tx, 5.2, tz);
      const rf = add(new THREE.ConeGeometry(Math.max(w, d) * 0.6, 4, 4), fMat(0x2a5a4a), 0, h + 2, 0); rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      add(new THREE.BoxGeometry(2.4, 1.2, 1.2), fMat(0x8a5a3a), 0, 0.6, d / 2 - 1.5); add(new THREE.CylinderGeometry(0.08, 0.08, 3, 6), fMat(0xe8d8a0), 0, h - 1.5, d / 2 + 0.3);
      for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.8, 2.2, 0.8), fMat(0xb8b4ac), sx * 5, 1.1, d / 2 + 8); add(new THREE.BoxGeometry(1.2, 0.5, 1.2), fMat(0xb8b4ac), sx * 5, 2.4, d / 2 + 8); }
    }
    if (f.kind === 'observ') {
      // スカイタワー：細い塔と展望デッキ（150m）・アンテナ
      add(new THREE.CylinderGeometry(3.2, 5, 140, 12), fMat(0xe8ecf0, { m: 0.3 }), 0, h + 70, 0);
      for (let k = 0; k < 7; k++) add(new THREE.CylinderGeometry(5.2 - k * 0.3, 5.2 - k * 0.3, 0.6, 12), fMat(0x3a7ad8), 0, h + 10 + k * 20, 0);
      add(new THREE.CylinderGeometry(11, 9, 12, 24), fMat(0xf4f6f8), 0, h + 146, 0); add(new THREE.CylinderGeometry(11.2, 11.2, 6, 24, 1, true), fMat(0x6ab0ff, { e: 0x3a6ab8, ei: 0.35, m: 0.4, side: THREE.DoubleSide }), 0, h + 148, 0);
      add(new THREE.CylinderGeometry(1.2, 2.6, 30, 8), fMat(0xd84a3a), 0, h + 167, 0); add(new THREE.SphereGeometry(0.6, 8, 6), fMat(0xff3a3a, { e: 0xff3a3a, ei: 1 }), 0, h + 183, 0);
    }
    if (f.kind === 'onsen') {
      // 和風の屋根・のれん・湯けむり
      const rf = add(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 6, 4), fMat(0x3a3a40), 0, h + 3, 0); rf.rotation.y = Math.PI / 4; rf.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      add(new THREE.BoxGeometry(5, 2.2, 0.06), fMat(0x2a3a8a), 0, 2.6, d / 2 + 0.2); add(new THREE.BoxGeometry(0.05, 1.6, 0.08), fMat(0xffffff), 0, 2.4, d / 2 + 0.25);
      const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
      for (let k = 0; k < 6; k++) { const s = add(new THREE.SphereGeometry(1.6 + k * 0.4, 8, 6), sm, w / 2 - 5 + Math.sin(k) * 1.5, h + 6 + k * 2.4, -d / 2 + 5); }
      for (let k = 0; k < 2; k++) { const l = add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), fMat(0xffe8c0, { e: 0xffb84a, ei: 0.7 }), (k ? 1 : -1) * 4, 2.2, d / 2 + 0.6); }
    }
    if (f.kind === 'takarakuji') { add(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4), fMat(0xe8402a), 0, h + 0.3, 0); add(new THREE.BoxGeometry(w - 1, 1, 0.1), fMat(0xfff0a0, { e: 0xffd23a, ei: 0.4 }), 0, h - 0.6, d / 2 + 0.06); }
    if (f.kind === 'rentacar') { for (let k = 0; k < 4; k++) { const cx = -w / 2 + 4 + k * 6.5; add(new THREE.BoxGeometry(2, 1.2, 4.2), fMat([0xf2f2f2, 0x2a6ad8, 0xd83a3a, 0x3a3a3e][k]), cx, 0.9, d / 2 + 6); add(new THREE.BoxGeometry(1.8, 0.8, 2.4), fMat(0x2a3a4a, { m: 0.4 }), cx, 1.8, d / 2 + 6.2); } }
    if (f.kind === 'firestation') {
      // 赤い車庫のシャッター・消防車・見はりの塔
      for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(5, 4.2, 0.2), fMat(0xd8302a), sx * (w / 2 - 4), 2.1, d / 2 + 0.06); for (let y = 0.5; y < 4; y += 0.5) add(new THREE.BoxGeometry(4.8, 0.05, 0.05), fMat(0xa82018), sx * (w / 2 - 4), y, d / 2 + 0.18); }
      const tr = (x) => { add(new THREE.BoxGeometry(2.4, 2.2, 6.5), fMat(0xe02a20), x, 1.5, d / 2 + 4.5); add(new THREE.BoxGeometry(2.3, 1.2, 1.8), fMat(0xe02a20), x, 3.0, d / 2 + 6.6); add(new THREE.BoxGeometry(2.2, 0.8, 0.05), shopGlass, x, 3.1, d / 2 + 7.52); add(new THREE.BoxGeometry(0.4, 0.3, 4.5), fMat(0xd8d8d8), x, 2.8, d / 2 + 3.6); for (const wz of [2.5, 6.5]) for (const wx of [-1.25, 1.25]) { const t = add(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 10), fMat(0x1a1a1a), x + wx, 0.5, d / 2 + wz); t.rotation.z = Math.PI / 2; } add(new THREE.BoxGeometry(1.4, 0.2, 0.3), fMat(0x2a6aff, { e: 0x2a6aff, ei: 1 }), x, 3.7, d / 2 + 6.8); };
      tr(-(w / 2 - 4));
      add(new THREE.BoxGeometry(3, h + 8, 3), fMat(0xe8e4dc), w / 2 - 2, (h + 8) / 2, -d / 2 + 2); add(new THREE.BoxGeometry(3.6, 0.4, 3.6), fMat(0xd8302a), w / 2 - 2, h + 8, -d / 2 + 2);
    }
    if (f.kind === 'kishodai') {
      // 白いドームとアンテナ・風向計
      const dm = add(new THREE.SphereGeometry(4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), fMat(0xf4f6f8), -w / 4, h + 0.5, -d / 4);
      add(new THREE.CylinderGeometry(0.08, 0.08, 8, 6), fMat(0xb8bcc2, { m: 0.6 }), w / 4, h + 4, -d / 4); add(new THREE.BoxGeometry(1.6, 0.08, 0.08), fMat(0xb8bcc2), w / 4, h + 7, -d / 4); add(new THREE.ConeGeometry(0.25, 0.8, 8), fMat(0xd84a3a), w / 4 + 0.8, h + 7.2, -d / 4).rotation.z = -Math.PI / 2;
      for (let k = 0; k < 3; k++) { const cup = add(new THREE.SphereGeometry(0.22, 8, 6), fMat(0xf4f4f4), w / 4 + Math.cos(k * 2.1) * 0.7, h + 6.2, -d / 4 + Math.sin(k * 2.1) * 0.7); }
      add(new THREE.BoxGeometry(1.4, 1.2, 1.0), fMat(0xffffff), -w / 2 + 2, 1.6, d / 2 + 3); add(new THREE.BoxGeometry(0.1, 1.0, 0.1), fMat(0xffffff), -w / 2 + 2, 0.5, d / 2 + 3);   // 百葉箱
    }
    if (f.kind === 'cleancenter') {
      add(new THREE.CylinderGeometry(1.4, 1.8, h + 22, 12), fMat(0xe8e4dc), w / 2 - 4, (h + 22) / 2, -d / 2 + 4); add(new THREE.CylinderGeometry(1.5, 1.5, 1.2, 12), fMat(0xd84a3a), w / 2 - 4, h + 20, -d / 2 + 4);
      for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(2.2, 1.6, 1.6), fMat([0x3a8ad8, 0x4a9a4a, 0xf2c21d][k]), -w / 2 + 3 + k * 2.6, 0.8, d / 2 + 2.5);
    }
    if (f.kind === 'moving') {
      for (const sx of [-1, 1]) { const x = sx * (w / 2 - 5); add(new THREE.BoxGeometry(2.4, 3, 6), fMat(0xf4f4f0), x, 1.9, d / 2 + 5); add(new THREE.BoxGeometry(2.4, 0.5, 6.05), fMat(col.getHex()), x, 2.2, d / 2 + 5); add(new THREE.BoxGeometry(2.3, 2.2, 1.8), fMat(col.getHex()), x, 1.5, d / 2 + 8.9); for (const wz of [3, 8.4]) for (const wx of [-1.2, 1.2]) { const t = add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10), fMat(0x1a1a1a), x + wx, 0.45, d / 2 + wz); t.rotation.z = Math.PI / 2; } }
    }
    if (f.kind === 'school') {
      // 教習コースの信号と坂道・ポール
      for (let k = 0; k < 6; k++) add(new THREE.CylinderGeometry(0.15, 0.15, 1, 8), fMat(k % 2 ? 0xffffff : 0xe8402a), -w / 2 + 3 + k * 2, 0.5, d / 2 + 6);
      add(new THREE.BoxGeometry(0.2, 4, 0.2), fMat(0x5a5d62), w / 2 - 2, 2, d / 2 + 5); add(new THREE.BoxGeometry(1.4, 0.5, 0.4), fMat(0x2a2a2e), w / 2 - 2, 4, d / 2 + 5); add(new THREE.SphereGeometry(0.15, 8, 6), fMat(0x3aff6a, { e: 0x3aff6a, ei: 1 }), w / 2 - 2.45, 4, d / 2 + 5.22);
    }
    if (f.kind === 'hotel') for (let y = 6; y < h - 2; y += 3.2) add(new THREE.BoxGeometry(w * 0.9, 1.4, 0.15), fMat(0x7a9ab4, { e: 0xffe8b0, ei: 0.02 }), 0, y, d / 2 + 0.05);
    if (f.kind === 'super' || f.kind === 'home') for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.8, 1.0, 1.4), fMat(0x9a9aa0, { m: 0.6, r: 0.4 }), -w / 2 - 2 + (k % 2) * 1.0, 0.5, d / 2 + 2 + Math.floor(k / 2) * 1.6);
    if (f.kind === 'conv' || f.kind === 'drug') { add(new THREE.BoxGeometry(1, 1.85, 0.75), MATS.vend, w / 2 - 1, 0.93, d / 2 + 0.6); add(new THREE.BoxGeometry(0.6, 0.9, 0.6), fMat(0x4a8a4a), -w / 2 + 1, 0.45, d / 2 + 0.6); }
    // 道路わきのポール看板（郊外型）
    if (['conv', 'super', 'home', 'drug', 'diner', 'burger', 'elec', 'recycle', 'dealer', 'farmstand', 'bugshop'].includes(f.kind) && G.zoneAt(f.bi, f.bj) !== Z.DOWNTOWN) {
      const px = w / 2 + 2, pz = d / 2 + 14;
      add(new THREE.BoxGeometry(0.4, 7, 0.4), fMat(0xcccccc), px, 3.5, pz);
      const pt = add(new THREE.PlaneGeometry(4.8, 1.2), signMat(f.chain, true), px, 6.6, pz);
      pt.userData.sign = true;
    }
  }
  // 自動販売機
  const vd = G.vendOf(f);
  if (vd) { const vm = add(new THREE.BoxGeometry(1.0, 1.85, 0.75), fMat(vd.col), vd.lx, 0.925, vd.lz); add(new THREE.BoxGeometry(0.82, 0.7, 0.03), fMat(0xffffff, { e: 0xfff8e0, ei: 0.6 }), vd.lx, 1.35, vd.lz + 0.39); for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.08, 0.16, 0.04), fMat([0xd84a3a, 0x3a8ad8, 0x4ac05a, 0xf2c21d, 0x8a5a3a, 0xff8a3a][k]), vd.lx - 0.3 + k * 0.12, 1.3, vd.lz + 0.41); add(new THREE.BoxGeometry(0.4, 0.14, 0.05), fMat(0x1a1a1a), vd.lx, 0.35, vd.lz + 0.39); }
  g.position.set(f.x, 0, f.z); g.rotation.y = f.rot;
  mergeGroup(g, (m) => m.userData.sign);
  return g;
}

let gasTex = null, gasPM = null;
const signMats = {};
function signMat(chain, dbl, name) { const k = chain + (dbl ? '2' : '') + (name || ''); return signMats[k] ||= new THREE.MeshStandardMaterial({ map: getSign(chain, name), emissive: 0xffffff, emissiveMap: getSign(chain, name), emissiveIntensity: 0.22, side: dbl ? THREE.DoubleSide : THREE.FrontSide }); }
// チャンクの中のお店を、素材ごとに1つのメッシュにまとめる（描画回数を大きく減らす）
function mergeFlat(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), byMat = new Map(), m4 = new THREE.Matrix4();
  group.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
  });
  group.clear();
  for (const [m, list] of byMat) { group.add(new THREE.Mesh(list.length === 1 ? list[0] : concatGeos(list), m)); if (list.length > 1) list.forEach(g => g.dispose()); }
}
function gasPriceTex() {
  return gasTex ||= canvasTex(256, 236, (g, w, h) => {
    g.fillStyle = '#16161a'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    [['レギュラー', '168', '#e84a3a'], ['ハイオク', '179', '#f2c23a'], ['軽油', '152', '#3aaa5a']].forEach(([n, v, col], i) => {
      const y = 40 + i * 76; g.fillStyle = col; g.fillRect(10, y - 28, 12, 56);
      g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.fillText(n, 30, y);
      g.fillStyle = '#ff9f2d'; g.font = 'bold 50px monospace'; g.textAlign = 'right'; g.fillText(v, w - 12, y); g.textAlign = 'left';
    });
  });
}
// 売り物の家（ブロックごと専用の建物）
function saleHouse(ctx, id, lr, bi, bj) {
  const { inst, gb } = ctx;
  const cx = (lr.x0 + lr.x1) / 2, cz = (lr.z0 + lr.z1) / 2;
  const lot = G.HOUSE_LOTS[id];
  gb.quad(lr.x0, lr.z0, lr.x1, lr.z1, 0.1, 0x7cb35a);
  // 家の正面（玄関の方）を +z にした、家の中だけの座標
  const f = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }[lot.face] || [0, 1];
  const a = Math.atan2(f[0], f[1]), ca = Math.cos(a), sa = Math.sin(a), turned = Math.abs(sa) > 0.5;
  const HL = Math.min(lr.x1 - lr.x0, lr.z1 - lr.z0) / 2, FZ = Math.hypot(lot.doorX - cx, lot.doorZ - cz);
  const T = (lx, lz) => [cx + lx * ca + lz * sa, cz - lx * sa + lz * ca];
  const BX = (key, lx, lz, w, h, d, col, y = 0, solid = false) => {
    const [x, z] = T(lx, lz); inst.add(key, x, y, z, w, h, d, col, a);
    if (solid) { const hw = (turned ? d : w) / 2, hd = (turned ? w : d) / 2; ctx.col.push({ x0: x - hw, z0: z - hd, x1: x + hw, z1: z + hd, h: y + h }); }
  };
  const CY = (lx, lz, r, h, col, y = 0) => { const [x, z] = T(lx, lz); inst.add('cyl', x, y, z, r * 2, h, r * 2, col); };
  const GQ = (lx0, lz0, lx1, lz1, y, col) => { const [ax, az] = T(lx0, lz0), [bx, bz] = T(lx1, lz1); gb.quad(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), y, col, 0); };
  const TR = (lx, lz, s, k, c) => { const [x, z] = T(lx, lz); tree(inst, x, z, s, k, c); };
  // 屋根：alongX=true なら棟が左右（x）方向
  const ROOF = (lx, lz, y, w, h, d, col, alongX = true) => { const [x, z] = T(lx, lz); if (alongX) inst.add('roof', x, y, z, d, h * 2, w, col, a + Math.PI / 2); else inst.add('roof', x, y, z, w, h * 2, d, col, a); };
  // 窓：side F(正面)/B/L/R、わくつき
  const WIN = (side, lx, lz, y, w, h, glass = 0x6f8fa8, frame = 0xf4f4f2) => {
    if (side === 'F' || side === 'B') { const s = side === 'F' ? 1 : -1; BX('plain', lx, lz + s * 0.02, w + 0.24, h + 0.24, 0.12, frame, y - 0.12); BX('plain', lx, lz + s * 0.07, w, h, 0.1, glass, y); BX('plain', lx, lz + s * 0.1, 0.07, h, 0.08, frame, y); }
    else { const s = side === 'R' ? 1 : -1; BX('plain', lx + s * 0.02, lz, 0.12, h + 0.24, w + 0.24, frame, y - 0.12); BX('plain', lx + s * 0.07, lz, 0.1, h, w, glass, y); BX('plain', lx + s * 0.1, lz, 0.08, h, 0.07, frame, y); }
  };
  // 正面の道：門から玄関まで
  const PATH = (z0, w = 2.4, col = 0xcfc8b8) => GQ(-w / 2, z0, w / 2, FZ + 2, 0.12, col);
  // 門と塀（正面）
  // 駐車場（正面の左はし・5台）
  const PK = G.parkLocal(lot), PKX1 = PK.x0 + G.PARK_N * G.PARK_W;
  if (id !== 'tent') {
    GQ(PK.x0 - 0.4, PK.z0 - 0.6, PKX1 + 0.4, HL + 0.2, 0.125, 0x5a5c60);
    for (let k = 0; k <= G.PARK_N; k++) BX('plain', PK.x0 + k * G.PARK_W, (PK.z0 + PK.z1) / 2 - 0.3, 0.12, 0.02, G.PARK_D - 0.6, 0xf4f4f0, 0.13);
    for (let k = 0; k < G.PARK_N; k++) BX('plain', PK.x0 + (k + 0.5) * G.PARK_W, PK.z0 + 0.3, 1.4, 0.14, 0.25, 0xd8d4cc, 0.13);   // 車止め
    BX('plain', PK.x0 - 0.3, HL - 1.4, 0.12, 2.6, 0.12, 0x8a8e94); BX('plain', PK.x0 - 0.3, HL - 1.4, 0.9, 0.9, 0.08, 0x2a5ad8, 2.6);   // P の看板
  }
  const FENCE = (col = 0xdedad2, h = 1.2, gap = 2.2) => { const z = HL - 1.2; { const xa = PKX1 + 0.6, xb = -gap / 2; BX('hbody', (xa + xb) / 2, z, xb - xa, h, 0.25, col, 0, true); } BX('hbody', (HL + gap / 2) / 2 + gap / 4, z, HL - gap / 2 - 1, h, 0.25, col, 0, true); for (const s of [-1, 1]) BX('hbody', s * (gap / 2 + 0.3), z, 0.6, h + 0.5, 0.6, 0x8a8a84, 0, true); };

  if (id === 'apt_1k') {
    // 2階建てのアパート（外廊下・階段つき）
    const W = 30, D = 10, H1 = 3.2;
    BX('hbody', 0, 0, W, H1 * 2 + 0.4, D, 0xf4e8d8, 0, true);
    BX('plain', 0, 0, W + 0.6, 0.5, D + 0.6, 0x8a7a6a, H1 * 2 + 0.4);
    BX('plain', 0, D / 2 + 0.8, W, 0.25, 1.6, 0xd8d0c4, H1);           // 2階の廊下
    BX('plain', 0, D / 2 + 1.55, W, 1.05, 0.1, 0xc8b8a4, H1 + 0.25);    // 手すり
    for (let k = 0; k < 6; k++) BX('plain', -W / 2 + 0.3 + k * (W - 0.6) / 5, D / 2 + 1.5, 0.18, H1, 0.18, 0xb8aa98);
    for (let k = 0; k < 5; k++) { const x = -12 + k * 6; for (const y of [0, H1 + 0.25]) { BX('plain', x, D / 2 + 0.05, 0.95, 2.05, 0.1, 0x7a5a42, y); BX('plain', x + 0.3, D / 2 + 0.12, 0.08, 0.08, 0.06, 0xd4b056, y + 1.0); WIN('F', x + 2.2, D / 2, y + 1.0, 1.2, 1.0); } }
    for (let k = 0; k < 4; k++) { WIN('B', -11 + k * 7.3, -D / 2, 1.0, 2.2, 1.6); WIN('B', -11 + k * 7.3, -D / 2, H1 + 1.2, 2.2, 1.6); BX('plain', -11 + k * 7.3, -D / 2 - 0.7, 3, 0.15, 1.4, 0xddd6cc, H1 + 0.2); BX('plain', -11 + k * 7.3, -D / 2 - 1.35, 3, 1.0, 0.1, 0xb8aa98, H1 + 0.35); }
    // 外階段
    for (let s = 0; s < 12; s++) BX('plain', W / 2 + 1.0, D / 2 + 1.5 - s * 0.45, 1.6, 0.25, 0.45, 0xbab2a6, s * H1 / 12);
    BX('plain', W / 2 + 1.85, D / 2 - 1.2, 0.08, H1 + 1.0, 6, 0xb8aa98);
    BX('plain', -W / 2 + 3, D / 2 + 3, 4, 2.2, 0.15, 0xa8a8a0); BX('plain', -W / 2 + 3, D / 2 + 3.6, 4.2, 0.1, 1.4, 0x8a8a84, 2.2);   // 自転車置き場
    GQ(-W / 2 - 2, D / 2, W / 2 + 3, D / 2 + 5, 0.11, 0xb8b2a6);
    PATH(D / 2 + 5); FENCE(0xd8d0c4, 1.0);
    for (const x of [-20, 20]) TR(x, -2, 1.0, 'A', 0x3f7a35);
  }
  if (id === 'kominka') {
    // 古民家：しっくいの壁・木の柱・かわら屋根・えんがわ
    const W = 18, D = 10, H = 3.4;
    BX('hbody', 0, 0, W, H, D, 0xece2c6, 0.4, true); BX('plain', 0, 0, W + 0.4, 0.45, D + 0.4, 0x8a7a66);
    for (let k = 0; k <= 6; k++) { const x = -W / 2 + k * W / 6; BX('plain', x, D / 2 + 0.02, 0.22, H, 0.22, 0x4a3424, 0.4); BX('plain', x, -D / 2 - 0.02, 0.22, H, 0.22, 0x4a3424, 0.4); }
    BX('plain', 0, D / 2 + 0.03, W, 0.22, 0.2, 0x4a3424, H + 0.2); BX('plain', 0, D / 2 + 0.03, W, 0.16, 0.2, 0x4a3424, 1.0);
    for (let k = 0; k < 6; k++) { const x = -W / 2 + W / 12 + k * W / 6; BX('plain', x, D / 2 + 0.06, W / 6 - 0.35, 2.2, 0.06, 0xf6f0de, 1.15); for (let s = -1; s <= 1; s++) BX('plain', x + s * 0.7, D / 2 + 0.1, 0.04, 2.2, 0.04, 0x6a4a32, 1.15); }
    BX('hbody', 0, D / 2 + 1.0, W, 0.18, 1.8, 0x9a7048, 0.45, true);   // えんがわ
    for (let k = 0; k <= 6; k++) BX('plain', -W / 2 + k * W / 6, D / 2 + 1.75, 0.18, 0.45, 0.18, 0x6a4a32);
    ROOF(0, 0, H + 0.4, W + 4.4, 3.6, D + 5.2, 0x3a4048);
    BX('plain', 0, 0, W + 2.6, 0.32, 0.5, 0x2a2e34, H + 0.4 + 3.4);   // 棟
    // 蔵・井戸・柿の木・石の道・竹の垣根
    BX('hbody', -W / 2 - 9, -3, 6, 5, 6, 0xf4f2ea, 0, true); BX('plain', -W / 2 - 9, -3, 6.2, 1.2, 6.2, 0x3a3a40); ROOF(-W / 2 - 9, -3, 5, 7.4, 2.0, 7.4, 0x3a4048, false);
    CY(W / 2 + 6, 4, 0.8, 0.8, 0x8a8a84); BX('plain', W / 2 + 6, 4, 2.2, 0.15, 0.3, 0x6a4a32, 2.2); for (const s of [-1, 1]) BX('plain', W / 2 + 6 + s * 1.0, 4, 0.12, 2.2, 0.12, 0x6a4a32);
    TR(W / 2 + 10, -2, 1.1, 'K', 0x5a8a3a); TR(-W / 2 - 4, 9, 0.9, 'P', 0x2f6a3a);
    for (let z = D / 2 + 2.2; z < FZ; z += 1.4) GQ(-0.7, z, 0.7, z + 0.9, 0.13, 0xa8a49a);
    FENCE(0xb8a46a, 1.5, 2.6);
  }
  if (id === 'cottage') {
    // 海辺のコテージ：板ばりの壁・ウッドデッキ・えんとつ
    const W = 14, D = 10, H = 4.0;
    BX('hbody', 0, 0, W, H, D, 0xd0a878, 0.6, true); BX('plain', 0, 0, W + 0.3, 0.6, D + 0.3, 0x8a7458);
    for (let y = 1.0; y < H; y += 0.45) { BX('plain', 0, D / 2 + 0.03, W, 0.05, 0.05, 0xa8845a, y + 0.6); BX('plain', 0, -D / 2 - 0.03, W, 0.05, 0.05, 0xa8845a, y + 0.6); BX('plain', W / 2 + 0.03, 0, 0.05, 0.05, D, 0xa8845a, y + 0.6); BX('plain', -W / 2 - 0.03, 0, 0.05, 0.05, D, 0xa8845a, y + 0.6); }
    ROOF(0, 0, H + 0.6, W + 1.6, 2.6, D + 2.0, 0x3a5a7a);
    BX('plain', W / 4, -1.5, 1.2, 3.4, 1.2, 0xb87a5a, H + 1.0);   // えんとつ
    BX('hbody', 0, D / 2 + 1.8, W + 2, 0.2, 3.6, 0xb08a5c, 0.55, true);   // デッキ
    for (let k = 0; k <= 8; k++) BX('plain', -W / 2 - 1 + k * (W + 2) / 8, D / 2 + 3.5, 0.12, 1.0, 0.12, 0xf4f0e8, 0.75);
    BX('plain', 0, D / 2 + 3.5, W + 2, 0.1, 0.14, 0xf4f0e8, 1.7);
    for (let s = 0; s < 3; s++) BX('plain', 0, D / 2 + 3.8 + s * 0.4, 2.2, 0.2, 0.4, 0xb08a5c, 0.4 - s * 0.18);
    BX('plain', -1.6, D / 2 + 0.05, 1.1, 2.2, 0.1, 0x2e5a7a, 0.75);
    for (const x of [-4.8, 2.0, 4.8]) { WIN('F', x, D / 2, 1.6, 1.5, 1.4); for (const s of [-1, 1]) BX('plain', x + s * 1.05, D / 2 + 0.08, 0.5, 1.5, 0.06, 0x3a6a8a, 1.55); }
    for (const z of [-2.5, 2.5]) { WIN('L', -W / 2, z, 1.6, 1.5, 1.4); WIN('R', W / 2, z, 1.6, 1.5, 1.4); }
    // ビーチチェアとパラソル
    for (const s of [-1, 1]) BX('plain', s * 4 + 8, D / 2 + 10, 0.7, 0.35, 1.8, 0xf4f0e8);
    CY(8, D / 2 + 9, 0.05, 2.4, 0xdddddd); BX('cyl', 8, D / 2 + 9, 3, 0.35, 3, 0xe84a3a, 2.3);
    for (const [x, z] of [[-14, 6], [14, -6], [-12, -10]]) TR(x, z, 1.0, 'P', 0x2f8a4a);
    PATH(D / 2 + 4, 2.2, 0xd8c8a0);
  }
  if (id === 'mansion_2ldk') {
    // 都心のマンション：ベランダつき、エントランスのひさし
    const W = 26, D = 20, H = 45;
    BX('apart', 0, 0, W, H, D, 0xd8d2c8, 0, true);
    for (let y = 3; y < H - 1; y += 3) { BX('plain', 0, D / 2 + 0.75, W, 0.2, 1.5, 0xe8e4dc, y); BX('plain', 0, D / 2 + 1.45, W, 1.0, 0.08, 0x9fc4d8, y + 0.2); for (let k = 1; k < 5; k++) BX('plain', -W / 2 + k * W / 5, D / 2 + 0.75, 0.12, 2.8, 1.5, 0xd0c8bc, y + 0.2); }
    BX('plain', 0, 0, W + 0.6, 1.2, D + 0.6, 0xb8b0a4, H);
    BX('plain', -6, -4, 4, 2.6, 4, 0x9aa4ae, H + 1.2); CY(6, 3, 1.6, 3.2, 0xc8ccd2, H + 1.2);
    BX('glass', 0, D / 2 + 0.1, 10, 3.2, 0.3, 0x7a9ab8);
    BX('plain', 0, D / 2 + 3, 9, 0.35, 5, 0x5a5d62, 3.4); for (const s of [-1, 1]) BX('plain', s * 4, D / 2 + 5, 0.3, 3.4, 0.3, 0x5a5d62);
    GQ(-14, D / 2, 14, D / 2 + 8, 0.11, 0xb8b2a6);
    for (const x of [-18, 18]) for (const z of [-6, 6]) TR(x, z, 1.0, 'G', 0x5a8a3a);
    PATH(D / 2 + 6, 4.0, 0xbcb6aa);
  }
  if (id === 'house') {
    // 一戸建て：2階建て・切妻屋根・ベランダ・カーポート
    const W = 12, D = 9;
    BX('hbody', 0, 0, W, 3.1, D, 0xf4f2ea, 0, true);
    BX('plain', 0.6, -0.4, W - 1.2, 2.9, D - 0.8, 0xf4f2ea, 3.1);
    BX('plain', 0, 0, W + 0.2, 0.2, D + 0.2, 0xd8d4cc, 3.0);
    ROOF(0.6, -0.4, 6.0, W + 0.4, 2.3, D + 0.8, 0x5a4034);
    BX('plain', -2.8, D / 2 + 0.05, 1.0, 2.2, 0.12, 0x6a4a32); BX('plain', -2.8, D / 2 + 0.7, 2.0, 0.15, 1.4, 0x8a7a6a, 2.5);   // 玄関とひさし
    BX('plain', -2.4, D / 2 + 0.14, 0.08, 0.08, 0.06, 0xd4b056, 1.0);
    for (const x of [0.8, 3.8]) WIN('F', x, D / 2, 0.9, 2.2, 1.6);
    WIN('F', -4.8, D / 2, 1.2, 0.8, 1.0);
    for (const x of [-2.6, 2.6]) WIN('F', x, D / 2 - 0.8, 3.9, 1.8, 1.4);
    BX('plain', 1.0, D / 2 + 0.2, 7, 0.18, 1.6, 0xe8e4dc, 3.1); BX('plain', 1.0, D / 2 + 0.95, 7, 1.0, 0.1, 0xd8d4cc, 3.28);   // ベランダ
    for (const z of [-2, 2]) { WIN('L', -W / 2, z, 1.0, 1.4, 1.2); WIN('R', W / 2, z, 1.0, 1.4, 1.2); WIN('L', -W / 2 + 0.6, z - 0.4, 3.9, 1.2, 1.1); WIN('R', W / 2 - 0.6, z - 0.4, 3.9, 1.2, 1.1); }
    for (const z of [-2, 2]) WIN('B', z * 2, -D / 2, 1.0, 1.6, 1.2);
    BX('plain', W / 2 + 0.4, 1.5, 0.7, 0.6, 0.3, 0xf4f4f2, 0.2);   // 室外機
    // カーポート
    BX('plain', W / 2 + 4.5, D / 2 - 1, 5.2, 0.15, 6, 0x9ab0c0, 2.5); for (const s of [-1, 1]) BX('plain', W / 2 + 6.9, D / 2 - 1 + s * 2.8, 0.15, 2.5, 0.15, 0x8a8a8a);
    GQ(W / 2 + 1.8, D / 2 - 4, W / 2 + 7.2, FZ + 2, 0.11, 0xa8a8a0);
    // 花だん・木
    GQ(-W / 2, D / 2 + 1.2, -1.2, D / 2 + 2.4, 0.13, 0x7a5a3a); for (let k = 0; k < 6; k++) BX('bush', -W / 2 + 0.8 + k * 0.9, D / 2 + 1.8, 0.8, 0.6, 0.8, [0xff8ab0, 0xffd23a, 0xff6a5a][k % 3], 0.1);
    TR(-10, -2, 1.0, 'A', 0x3f7a35); TR(-12, 8, 0.8, 'B', 0x4f8a3a); TR(10, -8, 0.9, 'A', 0x3f7a35);
    PATH(D / 2 + 1, 1.6); FENCE(0xe0dcd4, 1.1, 2.2);
  }
  if (id === 'tower') {
    // スカイタワー：低層部・ガラスのタワー・ヘリポート
    const W = 30, H = 200;
    BX('hbody', 0, 0, W + 14, 9, W + 14, 0xc8c4bc, 0, true);
    BX('glass', 0, W / 2 + 7.05, 24, 7.5, 0.2, 0x7a9ab8, 0.5);
    BX('glass', 0, 0, W, H, W, 0x5a7a9a, 9, true);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) BX('plain', sx * W / 2, sz * W / 2, 1.0, H, 1.0, 0xd8dce2, 9);
    for (let k = -2; k <= 2; k++) { BX('plain', k * 6, W / 2 + 0.3, 0.4, H, 0.5, 0xc8ccd2, 9); BX('plain', k * 6, -W / 2 - 0.3, 0.4, H, 0.5, 0xc8ccd2, 9); BX('plain', W / 2 + 0.3, k * 6, 0.5, H, 0.4, 0xc8ccd2, 9); BX('plain', -W / 2 - 0.3, k * 6, 0.5, H, 0.4, 0xc8ccd2, 9); }
    BX('glass', 0, 0, W - 8, 12, W - 8, 0x6a8aaa, H + 9);
    BX('plain', 0, 0, W - 6, 1.0, W - 6, 0x3a3d42, H + 21);
    BX('plain', 0, 0, 1.2, 0.05, 8, 0xffd23a, H + 22.02); BX('plain', 2.2, 0, 1.2, 0.05, 8, 0xffd23a, H + 22.02); BX('plain', 1.1, 0, 2.2, 0.05, 1.2, 0xffd23a, H + 22.02);
    CY(-8, -8, 0.4, 18, 0xc8ccd2, H + 22); inst.add('neon', ...T(-8, -8).flatMap((v, i) => i === 0 ? [v, H + 40] : [v]), 1, 1, 1, 0xff2a2a);
    BX('plain', 0, W / 2 + 12, 14, 0.4, 6, 0x5a5d62, 4.5); for (const s of [-1, 1]) BX('plain', s * 6.5, W / 2 + 14.5, 0.4, 4.5, 0.4, 0x5a5d62);
    CY(0, W / 2 + 24, 3.0, 0.7, 0xd8d4cc); CY(0, W / 2 + 24, 2.6, 0.72, 0x5ab8e8, 0.02); CY(0, W / 2 + 24, 0.3, 2.0, 0xd8d4cc);
    for (const x of [-16, -8, 8, 16]) TR(x, W / 2 + 30, 0.9, 'G', 0x5a8a3a);
    PATH(W / 2 + 7, 6, 0xbcb6aa);
  }
  if (id === 'villa') {
    // 丘の上の大豪邸：石の台・柱のある玄関・両側の棟・プール・噴水
    const W = 30, D = 16, H = 8, PH = 2.2;
    BX('hbody', 0, -2, 56, PH, 32, 0xc8bea8, 0, true);
    for (let s = 0; s < 6; s++) BX('plain', 0, 14 + s * 0.6, 10, PH - s * PH / 6, 0.6, 0xd8d0bc);
    BX('hbody', 0, -2, W, H, D, 0xfaf6ee, PH, true);
    for (const s of [-1, 1]) { BX('hbody', s * (W / 2 + 6), -2, 12, H - 1.5, 14, 0xf6f0e4, PH, true); BX('plain', s * (W / 2 + 6), -2, 12.6, 0.5, 14.6, 0xd8d0bc, PH + H - 1.5); for (const x of [-3.5, 0, 3.5]) { WIN('F', s * (W / 2 + 6) + x, 5, PH + 1.0, 1.4, 2.0, 0x5a7a98, 0xe8e0cc); WIN('F', s * (W / 2 + 6) + x, 5, PH + 4.0, 1.4, 1.6, 0x5a7a98, 0xe8e0cc); } }
    BX('plain', 0, -2, W + 0.8, 0.6, D + 0.8, 0xd8d0bc, PH + H);
    for (let k = 0; k < 16; k++) BX('plain', -W / 2 + 0.6 + k * (W - 1.2) / 15, D / 2 - 2 + 0.1, 0.25, 0.9, 0.25, 0xe8e0cc, PH + H + 0.6);
    BX('plain', 0, D / 2 - 2 + 0.1, W, 0.15, 0.3, 0xe8e0cc, PH + H + 1.5);
    for (let k = 0; k < 7; k++) { const x = -W / 2 + 2.5 + k * (W - 5) / 6; if (Math.abs(x) < 4) continue; WIN('F', x, D / 2 - 2, PH + 1.0, 1.6, 2.4, 0x5a7a98, 0xe8e0cc); WIN('F', x, D / 2 - 2, PH + 5.0, 1.6, 2.0, 0x5a7a98, 0xe8e0cc); }
    // 柱の玄関（ポルティコ）と三角の飾り
    for (let k = 0; k < 6; k++) CY(-6.25 + k * 2.5, D / 2 + 1.2, 0.38, H, 0xfdfbf4, PH);
    BX('plain', 0, D / 2 + 1.2, 15, 0.8, 4.2, 0xf4eee0, PH + H);
    ROOF(0, D / 2 + 1.2, PH + H + 0.8, 15.6, 1.4, 4.6, 0xf0e8d8);
    BX('plain', 0, D / 2 - 2 + 0.06, 2.6, 3.4, 0.12, 0x5a3a24, PH);
    // プール・噴水・生け垣・ヤシ
    GQ(-22, 18, -6, 30, PH > 0 ? 0.13 : 0.13, 0xe8e0d0); GQ(-21, 19, -7, 29, 0.15, 0x3ac0e8);
    CY(12, 24, 3.2, 0.6, 0xd8d0bc); CY(12, 24, 2.8, 0.62, 0x5ab8e8, 0.02); CY(12, 24, 0.5, 2.4, 0xd8d0bc); CY(12, 24, 1.2, 0.2, 0xd8d0bc, 2.2);
    for (let k = 0; k < 10; k++) { BX('bush', -26 + k * 2.6, 34, 2.2, 1.2, 1.4, 0x3f7a35); BX('bush', 3 + k * 2.6, 34, 2.2, 1.2, 1.4, 0x3f7a35); }
    for (const [x, z] of [[-30, -18], [30, -18], [-34, 8], [34, 8], [-20, 38], [20, 38]]) TR(x, z, 1.1, 'P', 0x2f8a4a);
    { const xa = PKX1 + 0.6, xb = HL - 3; BX('plain', (xa + xb) / 2, HL - 1.2, xb - xa, 2.0, 0.5, 0xc8bea8, 0, false); }
    for (const s of [-1, 1]) { BX('hbody', s * 3, HL - 1.2, 1.2, 3.2, 1.2, 0xd8d0bc, 0, true); BX('ball', s * 3, HL - 1.2, 0.6, 0.6, 0.6, 0xe8e0cc, 3.3); }
    PATH(14, 3.0, 0xd8d0bc);
  }
  if (id === 'tent') return;
}

// ---------- チャンク ----------
const chunks = new Map();
let scene, root;
const pending = [];
export function chunkKey(ci, cj) { return ci + ',' + cj; }
function buildChunk(ci, cj) {
  const gb = new GB(), mk = new GB(), inst = new Inst();
  const ctx = { gb, mk, inst, col: [], facilities: [], houses: [], parked: [], wires: [], tents: [], fires: [], ponds: [], signs: { pos: [], uv: [] }, boards: [] };
  for (let bj = cj * CH; bj < cj * CH + CH; bj++) for (let bi = ci * CH; bi < ci * CH + CH; bi++) blockContent(ctx, bi, bj);
  ctxMk = mk; addRoads(gb, mk, inst, ci, cj);
  addHighway(gb, mk, inst, ci, cj);
  addSigns(ctx, ci, cj);
  addRail(ctx, ci, cj);
  const group = new THREE.Group();
  const detail = new THREE.Group(); group.add(detail);
  if (ctx.signs.pos.length) { const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(ctx.signs.pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(ctx.signs.uv, 2)); sg.computeBoundingSphere(); group.add(new THREE.Mesh(sg, signMatAtlas())); }
  for (const bd of ctx.boards) { const m = new THREE.Mesh(new THREE.PlaneGeometry(bd.w, bd.h), new THREE.MeshBasicMaterial({ map: boardTex(bd.spec) })); m.position.set(bd.x, bd.y, bd.z); m.rotation.y = Math.atan2(bd.fx, bd.fz); m.userData.board = bd.spec; group.add(m); const back = new THREE.Mesh(new THREE.BoxGeometry(bd.w + 0.2, bd.h + 0.2, 0.1), (boardBack ||= new THREE.MeshStandardMaterial({ color: 0x6a6e74 }))); back.position.set(bd.x - bd.fx * 0.08, bd.y, bd.z - bd.fz * 0.08); back.rotation.y = m.rotation.y; group.add(back); }
  const facs = new THREE.Group(); group.add(facs);
  const gm = new THREE.Mesh(gb.build(), MATS.ground); gm.receiveShadow = true; group.add(gm);
  if (mk.v) { const mm = new THREE.Mesh(mk.build(), MATS.mark); mm.receiveShadow = true; detail.add(mm); }
  inst.build(group);
  // 小物は遠いと隠す
  group.children.forEach(o => { const k = o.userData.key; if (['lampPole', 'lampHead', 'vend', 'ball', 'trunk', 'cyl', 'plain', 'bush', 'pool', 'tri', 'disk', 'diskV'].includes(k) || (k && k.startsWith('s'))) { group.remove(o); detail.add(o); } });
  if (ctx.wires.length) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(ctx.wires, 3)); detail.add(new THREE.LineSegments(lg, MATS.wire)); }
  for (const f of ctx.facilities) { const m = buildFacility(f); facs.add(m); { const vd = G.vendOf(f); if (vd) ctx.col.push({ x0: vd.x - 0.6, z0: vd.z - 0.6, x1: vd.x + 0.6, z1: vd.z + 0.6, h: 1.9 }); } if (f.kind !== 'coinpark' && f.kind !== 'evcharge') ctx.col.push(f.kind === 'golf' || f.kind === 'batting' || f.kind === 'ski' ? { x0: f.box.x0, z0: f.box.z0, x1: f.box.x1, z1: f.box.z1, h: f.h, fac: f.id } : { x0: f.box.x0, z0: f.box.z0, x1: f.box.x1, z1: f.box.z1, h: f.h, fac: f.id }); }
  if (facs.children.length) mergeFlat(facs);
  for (const [x, z, c, rot] of ctx.tents) { const t = buildTent(c); t.position.set(x, 0, z); t.rotation.y = rot; t.scale.setScalar(0.9); detail.add(t); ctx.col.push({ x0: x - 1.6, z0: z - 1.6, x1: x + 1.6, z1: z + 1.6, h: 2 }); }
  for (const [x, z] of ctx.fires) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); f.position.set(x, 0.6, z); f.userData.fire = true; detail.add(f); }
  // 駐車中の車（シンプル版）
  for (const [x, z, rot, rr] of ctx.parked) {
    const types = ['kei', 'compact', 'minivan', 'sedan', 'kei', 'suv'];
    const car = buildCar(types[Math.floor(rr * types.length)], [0xf4f4f2, 0x1b1b1f, 0xc8ccd2, 0xd22f2f, 0x1f5fbf, 0x7fd8d0][Math.floor(rr * 37) % 6], { simple: true });
    car.position.set(x, 0, z); car.rotation.y = rot; detail.add(car);
    ctx.col.push({ x0: x - 1.2, z0: z - 1.2, x1: x + 1.2, z1: z + 1.2, h: 1.5 });
  }
  // 信号のマテリアルを割り当て
  detail.children.forEach(o => { const k = o.userData.key; if (k && /^s(ns|ew)_[ryg]$/.test(k)) o.material = MATS.sig[k.slice(1, 3) + k.slice(4)]; });
  // 当たり判定をブロックごとに
  const cols = new Map();
  for (const b of ctx.col) {
    const i0 = G.blockOf(b.x0), i1 = G.blockOf(b.x1), j0 = G.blockOf(b.z0), j1 = G.blockOf(b.z1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = i + ',' + j; if (!cols.has(k)) cols.set(k, []); cols.get(k).push(b); }
  }
  return { group, detail, facs, cols, facilities: ctx.facilities, houses: ctx.houses, ponds: ctx.ponds, ci, cj };
}
function disposeChunk(c) {
  root.remove(c.group);
  c.group.children.forEach(o => { if (o.userData.board) { releaseBoard(o.userData.board); o.material.dispose(); } });
  c.group.traverse(o => { if (o.isMesh || o.isLineSegments || o.isInstancedMesh) { if (o.geometry && !Object.values(GEO).includes(o.geometry) && !o.geometry.userData.shared) o.geometry.dispose(); } });
}
export function initWorld(sc) {
  scene = sc; initMats(); initGeo();
  root = new THREE.Group(); scene.add(root);
}
let viewDist = 950;
export function setViewDist(v) { viewDist = v; }
// 毎フレーム呼ぶ：近いチャンクを作り、遠いチャンクを消す
export function updateChunks(px, pz, budget = 1, force = false) {
  const pci = Math.floor((px + G.HALF) / (CH * P)), pcj = Math.floor((pz + G.HALF) / (CH * P));
  const R = Math.ceil(viewDist / (CH * P)) + 1;
  const want = [];
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
    const ci = pci + di, cj = pcj + dj; if (ci < 0 || cj < 0 || ci >= NC || cj >= NC) continue;
    const cx = (ci + 0.5) * CH * P - G.HALF, cz = (cj + 0.5) * CH * P - G.HALF;
    const d = Math.hypot(cx - px, cz - pz);
    if (d < viewDist + 380) want.push([d, ci, cj]);
  }
  want.sort((a, b) => a[0] - b[0]);
  let built = 0;
  const keep = new Set();
  for (const [d, ci, cj] of want) {
    const k = chunkKey(ci, cj); keep.add(k);
    let c = chunks.get(k);
    if (!c && (built < budget || force)) { c = buildChunk(ci, cj); chunks.set(k, c); root.add(c.group); built++; facList = null; }
    if (c) { c.detail.visible = d < 470; c.facs.visible = d < 480; }
  }
  for (const [k, c] of chunks) if (!keep.has(k)) { const cx = (c.ci + 0.5) * CH * P - G.HALF, cz = (c.cj + 0.5) * CH * P - G.HALF; if (Math.hypot(cx - px, cz - pz) > viewDist + 700) { disposeChunk(c); chunks.delete(k); facList = null; } }
  return built;
}
export function chunksReady(px, pz) {
  const ci = Math.floor((px + G.HALF) / (CH * P)), cj = Math.floor((pz + G.HALF) / (CH * P));
  return chunks.has(chunkKey(ci, cj));
}
export function rebuildAll() { for (const [k, c] of chunks) disposeChunk(c); chunks.clear(); facList = null; }
// 近くの当たり判定ボックス
export const extraCols = [];
export function collidersNear(x, z, r = 6) {
  const out = [];
  for (const b of extraCols) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) out.push(b);
  const i0 = G.blockOf(x - r), i1 = G.blockOf(x + r), j0 = G.blockOf(z - r), j1 = G.blockOf(z + r);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const ci = Math.floor(i / CH), cj = Math.floor(j / CH);
    const c = chunks.get(chunkKey(ci, cj)); if (!c) continue;
    const a = c.cols.get(i + ',' + j); if (a) for (const b of a) if (!out.includes(b)) out.push(b);
  }
  return out;
}
let facList = null;
export function loadedFacilities() { if (!facList) { facList = []; for (const c of chunks.values()) facList.push(...c.facilities); } return facList; }

// ---------- 空・水・光 ----------
export const env = {};
export function initSky(scene, renderer) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a7bd5) }, hor: { value: new THREE.Color(0xbfdcf0) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff2c8) }, stars: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float stars; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){ float y = max(vD.y, 0.0); vec3 c = mix(hor, top, pow(y, 0.55));
        float s = max(dot(vD, sunDir), 0.0); c += sunCol * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.25);
        if (stars > 0.01 && vD.y > 0.05) { vec3 q = floor(vD * 420.0); float st = step(0.9975, h(q)); c += vec3(st) * stars * (0.6 + 0.4 * h(q + 1.0)); }
        if (vD.y < 0.0) c = mix(hor, hor * 0.7, min(-vD.y * 4.0, 1.0));
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = -10; scene.add(sky); env.sky = sky;
  // 遠くの山なみ
  const mg = new THREE.BufferGeometry(); const pos = [], idx = [];
  const NS = 160;
  for (let k = 0; k <= NS; k++) {
    const a = k / NS * Math.PI * 2, r = 2400;
    const hh = 90 + 160 * G.fbm(k * 0.15, 3.3, 5) + 120 * Math.max(0, Math.sin(a * 2 + 1));
    pos.push(Math.cos(a) * r, -40, Math.sin(a) * r, Math.cos(a) * r, hh, Math.sin(a) * r);
    if (k < NS) idx.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3);
  }
  mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setIndex(idx);
  const mt = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0x8aa0b8, fog: false, side: THREE.DoubleSide }));
  mt.renderOrder = -9; scene.add(mt); env.mount = mt;
  // 水面
  const wm = new THREE.ShaderMaterial({
    fog: true, transparent: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, deep: { value: new THREE.Color(0x1f5a7a) }, skyc: { value: new THREE.Color(0xbfdcf0) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, dark: { value: 0 } }]),
    vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <fog_pars_vertex>/, '\n#include <fog_pars_vertex>\n').replace(/#include <fog_vertex>/, '\n#include <fog_vertex>\n'),
    fragmentShader: `uniform float t; uniform vec3 deep; uniform vec3 skyc; uniform vec3 sunDir; uniform float dark; varying vec3 vW;
      #include <fog_pars_fragment>
      void main(){
        vec2 p = vW.xz;
        float w1 = sin(p.x * 0.08 + t * 1.1) * cos(p.y * 0.07 - t * 0.9);
        float w2 = sin(p.x * 0.31 - p.y * 0.27 + t * 2.3) * 0.5 + sin(p.x * 0.7 + p.y * 0.9 + t * 3.1) * 0.25;
        vec3 n = normalize(vec3(w1 * 0.12 + w2 * 0.08, 1.0, w2 * 0.1 - w1 * 0.05));
        vec3 v = normalize(cameraPosition - vW);
        float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 c = mix(deep, skyc, 0.25 + fr * 0.65);
        vec3 r = reflect(-v, n); float sp = pow(max(dot(r, sunDir), 0.0), 120.0);
        c += vec3(1.0, 0.95, 0.85) * sp * (1.0 - dark) * 1.5;
        c *= 1.0 - dark * 0.55;
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), wm);
  water.rotation.x = -Math.PI / 2; water.position.y = -0.55; water.renderOrder = -1; scene.add(water); env.water = water;
  // ライト
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x5a6a4a, 0.9); scene.add(hemi); env.hemi = hemi;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 400; sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.08;
  scene.add(sun); scene.add(sun.target); env.sun = sun;
  scene.fog = new THREE.Fog(0xbfdcf0, 200, 1100); env.fog = scene.fog;
  // 映り込み用の環境マップ（昼・夕・夜）
  const pm = new THREE.PMREMGenerator(renderer);
  const mk = (top, hor, gr) => {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(hor) }, c: { value: new THREE.Color(gr) } }, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d; void main(){ vec3 col = d.y > 0.0 ? mix(b, a, pow(d.y, 0.5)) : mix(b, c, min(-d.y * 3.0, 1.0)); gl_FragColor = vec4(col, 1.0);}' })));
    return pm.fromScene(s, 0.02).texture;
  };
  env.maps = { day: mk(0x4a8ae0, 0xe0f0ff, 0x55605a), dusk: mk(0x3a3a7a, 0xffa060, 0x3a3030), night: mk(0x0a0f22, 0x1a2440, 0x101014) };
  scene.environment = env.maps.day;
}
const C = (h) => new THREE.Color(h);
const SKY_KEYS = [
  // [時刻, 天頂, 地平線, 太陽色, 明るさ]
  [0, C(0x050a1a), C(0x101a33), C(0x6a7aaa), 0.06],
  [4.5, C(0x0a1430), C(0x2a3050), C(0x8a8ab0), 0.1],
  [5.5, C(0x3a5a9a), C(0xffa070), C(0xffb070), 0.45],
  [7, C(0x4a8ae0), C(0xcfe4f5), C(0xfff0d0), 0.9],
  [12, C(0x3a7bd5), C(0xbfdcf0), C(0xffffff), 1.0],
  [16.5, C(0x4a85d8), C(0xd8e4ee), C(0xfff0d8), 0.9],
  [18, C(0x3a4a8a), C(0xff9050), C(0xff9050), 0.5],
  [19.2, C(0x101a3a), C(0x3a3050), C(0x8a7aaa), 0.14],
  [24, C(0x050a1a), C(0x101a33), C(0x6a7aaa), 0.06],
];
const tc1 = new THREE.Color(), tc2 = new THREE.Color(), tc3 = new THREE.Color();
export function updateSky(hour, cam, focus, weather = 0, t = 0, fireworks = false) {
  let a = SKY_KEYS[0], b = SKY_KEYS[1];
  for (let k = 0; k < SKY_KEYS.length - 1; k++) if (hour >= SKY_KEYS[k][0] && hour <= SKY_KEYS[k + 1][0]) { a = SKY_KEYS[k]; b = SKY_KEYS[k + 1]; break; }
  const f = (hour - a[0]) / (b[0] - a[0] || 1);
  tc1.copy(a[1]).lerp(b[1], f); tc2.copy(a[2]).lerp(b[2], f); tc3.copy(a[3]).lerp(b[3], f);
  let bright = a[4] + (b[4] - a[4]) * f;
  // 雨・くもり
  const gray = new THREE.Color(0x7a828c).multiplyScalar(Math.max(0.15, bright));
  tc1.lerp(gray, weather * 0.75); tc2.lerp(gray, weather * 0.6);
  bright *= 1 - weather * 0.35;
  const su = env.sky.material.uniforms;
  su.top.value.copy(tc1); su.hor.value.copy(tc2); su.sunCol.value.copy(tc3).multiplyScalar(1 - weather);
  const ang = (hour - 6) / 12 * Math.PI;
  const sd = new THREE.Vector3(Math.cos(ang) * 0.75, Math.sin(ang), -0.45).normalize();
  const md = sd.clone().multiplyScalar(-1);
  su.sunDir.value.copy(sd);
  su.stars.value = Math.max(0, 1 - bright * 4) * (1 - weather);
  env.sky.position.copy(cam.position);
  env.mount.position.set(cam.position.x, 0, cam.position.z);
  env.mount.material.color.copy(tc2).lerp(new THREE.Color(0x3a4a5a), 0.45).multiplyScalar(0.55 + bright * 0.35);
  env.fog.color.copy(tc2);
  env.fog.near = 120 - weather * 60; env.fog.far = (env.fogFar || 1100) * (1 - weather * 0.4);
  const day = sd.y > -0.05;
  const L = day ? sd : md;
  env.sun.position.set(focus.x + L.x * 150, Math.max(15, L.y * 150), focus.z + L.z * 150);
  env.sun.target.position.set(focus.x, 0, focus.z);
  env.sun.intensity = day ? 2.4 * Math.max(0, Math.min(1, sd.y * 3)) * (1 - weather * 0.6) : 0.25;
  env.sun.color.copy(day ? tc3 : new THREE.Color(0x8a9ad0));
  env.hemi.intensity = 0.55 + bright * 0.7;
  env.hemi.color.copy(tc1).lerp(new THREE.Color(0xffffff), 0.7);
  env.hemi.groundColor.setHex(0x4a4a40).multiplyScalar(0.4 + bright);
  const wu = env.water.material.uniforms;
  wu.t.value = t; wu.skyc.value.copy(tc2); wu.sunDir.value.copy(sd); wu.dark.value = 1 - Math.min(1, bright * 1.3);
  env.water.position.set(Math.round(cam.position.x / 50) * 50, -0.55, Math.round(cam.position.z / 50) * 50);
  // 夜の灯り
  const n = Math.max(0, Math.min(1, (0.55 - bright) * 2.2));
  night.value = n;
  MATS.lampHead.emissiveIntensity = n * 2.2;
  MATS.neon.emissiveIntensity = 0.12 + n * 1.6;
  MATS.vend.emissiveIntensity = 0.15 + n * 0.9;
  MATS.pool.opacity = n * 0.75;
  MATS.front.emissiveIntensity = 0.08 + n * 0.8;
  MATS.shopLight.color.setScalar(0.55 + n * 0.45);
  MATS.beacon.color.setHex(n > 0.2 ? ((Math.floor(t * 1.1) % 2) ? 0xff2a1a : 0x401010) : 0xc83a2a);
  shopGlass.emissiveIntensity = 0.12 + n * 0.9;
  for (const k in facMat) if (facMat[k].emissiveIntensity > 0 || facMat[k].emissive.getHex()) { /* keep */ }
  scene.environment = bright > 0.6 ? env.maps.day : bright > 0.2 ? env.maps.dusk : env.maps.night;
  // 信号
  const ph = signalPhase(t);
  for (const d of ['ns', 'ew']) for (const c of ['r', 'y', 'g']) MATS.sig[d + c].emissiveIntensity = ph[d] === c ? 2.5 : 0.04;
  return { bright, night: n, sunDir: sd };
}
