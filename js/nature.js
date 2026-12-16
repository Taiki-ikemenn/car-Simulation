// イベントと自然：季節のかざり・花火・大会・セール・めずらしい天気（台風・虹・オーロラ・流れ星）・月・生きもの
import * as THREE from 'three';
import * as GM from './game.js';
import * as G from './worldgen.js';
import { CHAINS, ANIMALS } from './data.js';
import { feat } from './progress.js';

const S = () => GM.S;
let scene, notify = () => {}, sfx = () => {};
export function N() { return S().nature ||= { seen: {}, tour: {}, animalLog: {} }; }
const rnd = Math.random;
const hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- 月 ----------
export const moonPhase = GM.moonPhase;   // 0=新月 0.5=満月
export function isFullMoon(d = GM.dateOf()) { const p = moonPhase(d.day); return Math.abs(p - 0.5) < 0.034; }
export function moonName(day) { const p = moonPhase(day); return p < 0.04 || p > 0.96 ? '新月' : Math.abs(p - 0.5) < 0.04 ? '満月' : p < 0.5 ? (p < 0.27 && p > 0.22 ? '上弦の月' : p < 0.25 ? '三日月' : 'ふくらむ月') : (p > 0.73 && p < 0.78 ? '下弦の月' : 'かける月'); }
export function isNight(d = GM.dateOf()) { return d.h >= 19 || d.h < 5; }

// ---------- 台風（夏の終わりのめずらしい日） ----------
export const isTyphoon = GM.isTyphoon;

// ---------- 週替わりセール ----------
export function weeklySales(day = GM.dateOf().day) {
  const wk = Math.floor(day / 7), ids = Object.keys(CHAINS).filter(k => (CHAINS[k].buy || []).length > 3);
  const out = []; for (let k = 0; k < 3; k++) { const id = ids[Math.floor(hash(wk, k + 1) * ids.length)]; if (!out.find(o => o.id === id)) out.push({ id, off: [0.9, 0.8, 0.7][Math.floor(hash(wk, k + 9) * 3)] }); }
  return feat('sales') ? out : [];
}
GM.setPriceHook((chainId, p) => { const s = weeklySales().find(o => o.id === chainId); return s ? p * s.off : p; });

// ---------- 大会（土曜：釣り、日曜：虫取り、9時〜16時） ----------
export function tourToday(d = GM.dateOf()) { if (!feat('tour')) return null; return d.wd === 6 ? 'fish' : d.wd === 0 ? 'bug' : null; }
export function tourOpen(d = GM.dateOf()) { return tourToday(d) && d.h >= 9 && d.h < 16; }
function tourRec() { const d = GM.dateOf(), t = N().tour; if (t.day !== d.day) { N().tour = { day: d.day, kind: tourToday(d), best: 0, count: 0, done: false, started: false }; } return N().tour; }
function npcScores(kind, day) { return [0, 1, 2, 3].map(i => kind === 'fish' ? +(28 + hash(day, i + 40) * 38).toFixed(1) : 2 + Math.floor(hash(day, i + 50) * 7)).sort((a, b) => b - a); }
export const TOUR_NAMES = { fish: '釣り大会', bug: '虫取り大会' };
export function tourStatus() { const t = tourRec(); return { ...t, npc: t.kind ? npcScores(t.kind, t.day) : [], open: tourOpen() }; }
function tourFinish(onResult) {
  const t = tourRec(); if (t.done || !t.kind) return; t.done = true;
  const me = t.kind === 'fish' ? t.best : t.count; if (!me) return;
  const npc = npcScores(t.kind, t.day), rank = 1 + npc.filter(v => v > me).length;
  const prize = rank === 1 ? 10000 : rank === 2 ? 5000 : rank === 3 ? 2000 : 300;
  GM.addMoney(prize, `${TOUR_NAMES[t.kind]} ${rank}位`); GM.emit('tour', { rank });
  if (rank === 1) GM.achieve('tour1_' + t.kind, `${TOUR_NAMES[t.kind]} 優勝`);
  onResult && onResult(t.kind, rank, me, prize, npc);
}

// ---------- 生きもの ----------
export { ANIMALS };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.8, flatShading: true, emissive: o.e || 0, emissiveIntensity: o.ei ?? 1 });
const box = (g, w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
const sph = (g, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
function buildAnimal(id) {
  const g = new THREE.Group(), legs = [];
  const quad = (body, w, h, len, legH, col, head) => {
    sph(g, 0.5, M(col), 0, legH + h / 2, 0, w, h, len);
    for (const [x, z] of [[-w * 0.3, len * 0.3], [w * 0.3, len * 0.3], [-w * 0.3, -len * 0.3], [w * 0.3, -len * 0.3]]) { const l = box(g, 0.08 * (w + 0.4), legH, 0.08 * (w + 0.4), M(col), x, legH / 2, z); legs.push(l); }
    return head;
  };
  if (id === 'deer') { quad(0, 0.55, 0.6, 1.2, 0.8, 0xb07a48); const n = box(g, 0.2, 0.6, 0.2, M(0xb07a48), 0, 1.5, 0.55); n.rotation.x = -0.4; sph(g, 0.2, M(0xb07a48), 0, 1.85, 0.75, 1, 0.9, 1.4); for (const s of [-1, 1]) { const a = box(g, 0.04, 0.45, 0.04, M(0x6a4a2a), s * 0.12, 2.15, 0.65); a.rotation.z = s * 0.4; } sph(g, 0.1, M(0xffffff), 0, 1.2, -0.6); }
  else if (id === 'tanuki' || id === 'fox') { const c = id === 'fox' ? 0xd8782a : 0x7a6a58; quad(0, 0.45, 0.4, 0.8, 0.25, c); sph(g, 0.24, M(c), 0, 0.6, 0.48); sph(g, 0.09, M(id === 'fox' ? 0xffffff : 0x2a2420), 0, 0.56, 0.7); for (const s of [-1, 1]) box(g, 0.1, 0.16, 0.06, M(id === 'fox' ? 0x2a2420 : 0x4a3a2a), s * 0.12, 0.85, 0.45); const t = sph(g, 0.18, M(c), 0, 0.45, -0.55, 0.8, 0.8, 1.6); t.rotation.x = 0.5; if (id === 'tanuki') for (const s of [-1, 1]) sph(g, 0.07, M(0x2a2420), s * 0.1, 0.63, 0.66); }
  else if (id === 'gull') { sph(g, 0.22, M(0xf4f4f2), 0, 0, 0, 0.8, 0.8, 1.6); sph(g, 0.13, M(0xf4f4f2), 0, 0.12, 0.3); box(g, 0.05, 0.04, 0.14, M(0xf4c040), 0, 0.1, 0.45); for (const s of [-1, 1]) { const w = box(g, 0.7, 0.03, 0.26, M(0xb8bcc4), s * 0.42, 0.05, 0); legs.push(w); } }
  else if (id === 'turtle') { sph(g, 0.5, M(0x4a6a3a), 0, 0.22, 0, 1, 0.45, 1.2); sph(g, 0.15, M(0x8a9a6a), 0, 0.2, 0.68); for (const [x, z] of [[-0.45, 0.35], [0.45, 0.35], [-0.35, -0.4], [0.35, -0.4]]) legs.push(box(g, 0.32, 0.05, 0.16, M(0x8a9a6a), x, 0.12, z)); }
  else if (id === 'dolphin') { sph(g, 0.5, M(0x7a8aa0), 0, 0, 0, 0.7, 0.7, 2.6); sph(g, 0.2, M(0x7a8aa0), 0, -0.05, 1.35, 0.6, 0.5, 1.2); const f = box(g, 0.06, 0.4, 0.3, M(0x6a7a90), 0, 0.42, -0.1); f.rotation.x = -0.4; box(g, 0.6, 0.05, 0.25, M(0x6a7a90), 0, 0, -1.3); }
  else if (id === 'heron') { sph(g, 0.25, M(0xf4f4f2), 0, 1.0, 0, 0.7, 0.8, 1.4); const n = box(g, 0.06, 0.5, 0.06, M(0xf4f4f2), 0, 1.35, 0.25); n.rotation.x = 0.3; sph(g, 0.09, M(0xf4f4f2), 0, 1.6, 0.35); box(g, 0.03, 0.03, 0.25, M(0xe8b030), 0, 1.6, 0.52); for (const s of [-1, 1]) legs.push(box(g, 0.03, 0.85, 0.03, M(0x3a3a30), s * 0.08, 0.42, 0)); }
  else if (id === 'owl') { sph(g, 0.28, M(0x8a6a48), 0, 0.3, 0, 1, 1.3, 0.9); for (const s of [-1, 1]) { sph(g, 0.08, M(0xffe060, { e: 0xffc020, ei: 0.6 }), s * 0.1, 0.48, 0.22); sph(g, 0.04, M(0x111111), s * 0.1, 0.48, 0.29); } box(g, 0.05, 0.08, 0.06, M(0xd8a030), 0, 0.38, 0.27); }
  g.userData.legs = legs; g.userData.id = id;
  return g;
}
const ZN = () => Object.fromEntries(Object.entries(G.Z).map(([k, v]) => [v, k]));
const animals = []; let spawnT = 0, zoneNames = null;
function spawnAnimal(px, pz) {
  zoneNames ||= ZN();
  const d = GM.dateOf(), night = isNight(d);
  for (let tries = 0; tries < 6; tries++) {
    const a = rnd() * Math.PI * 2, r = 40 + rnd() * 90, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
    const zn = zoneNames[G.zoneAtPos(x, z)], isl = G.islandOf(x, z);
    const cand = ANIMALS.filter(A => A.zones.includes(zn) && (A.time === 'any' || (A.time === 'night') === night) && (!A.island || (isl && isl.n === A.island)));
    if (!cand.length) continue;
    const A = cand[Math.floor(rnd() * cand.length)];
    if (A.id !== 'dolphin' && A.id !== 'gull' && A.id !== 'owl' && (G.roadAt(x, z) || G.blockedWater(x, z))) continue;
    if (A.id === 'dolphin' && G.seaEdgeDist && G.zoneAtPos(x, z) !== G.Z.SEA) continue;
    const m = buildAnimal(A.id); scene.add(m);
    const o = { A, m, x, z, h: rnd() * 6.28, t: rnd() * 5, tx: x, tz: z, hx: x, hz: z, life: 90 + rnd() * 60 };
    animals.push(o); return o;
  }
}
function updateAnimals(dt, px, pz) {
  if (!feat('animals')) { for (const o of animals) scene.remove(o.m); animals.length = 0; return; }
  spawnT -= dt; if (spawnT <= 0 && animals.length < 5) { spawnT = 4; spawnAnimal(px, pz); }
  for (let i = animals.length - 1; i >= 0; i--) {
    const o = animals[i], m = o.m, id = o.A.id; o.t += dt; o.life -= dt;
    const dp = Math.hypot(o.x - px, o.z - pz);
    if (dp > 220 || o.life <= 0) { scene.remove(m); animals.splice(i, 1); continue; }
    let y = 0, moving = false;
    if (id === 'gull') { o.h += dt * 0.5; o.x = o.hx + Math.cos(o.h) * 14; o.z = o.hz + Math.sin(o.h) * 14; y = 9 + Math.sin(o.t) * 1.5; m.rotation.set(0, -o.h, Math.sin(o.t * 2) * 0.2); m.userData.legs.forEach((w, k) => w.rotation.z = Math.sin(o.t * 8) * 0.5 * (k ? 1 : -1)); }
    else if (id === 'dolphin') { const ph = (o.t % 6) / 6; o.x += Math.sin(o.h) * dt * 6; o.z += Math.cos(o.h) * dt * 6; y = ph < 0.35 ? Math.sin(ph / 0.35 * Math.PI) * 3 - 0.6 : -2; m.rotation.set(ph < 0.35 ? -Math.cos(ph / 0.35 * Math.PI) * 0.8 : 0, o.h, 0); if (G.zoneAtPos(o.x, o.z) !== G.Z.SEA) o.h += Math.PI; }
    else if (id === 'owl') { y = 4.5; m.rotation.y = o.h + Math.sin(o.t * 0.7) * 0.8; }
    else {
      // 近づくとにげる（タヌキ・シカ・キツネ）、ふだんはうろうろ
      const shy = id === 'deer' || id === 'fox' || id === 'tanuki' || id === 'heron';
      if (shy && dp < 9) { const a = Math.atan2(o.x - px, o.z - pz); o.tx = o.x + Math.sin(a) * 25; o.tz = o.z + Math.cos(a) * 25; }
      else if (Math.hypot(o.tx - o.x, o.tz - o.z) < 0.5 && rnd() < dt * 0.3) { o.tx = o.x + (rnd() - 0.5) * 16; o.tz = o.z + (rnd() - 0.5) * 16; }
      const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz);
      if (d > 0.4) { const sp = (id === 'turtle' ? 0.5 : shy && dp < 12 ? 7 : 1.4) * dt; const nx = o.x + dx / d * Math.min(sp, d), nz = o.z + dz / d * Math.min(sp, d); if (!G.roadAt(nx, nz) || id === 'turtle') { o.x = nx; o.z = nz; } else { o.tx = o.x; o.tz = o.z; } o.h = Math.atan2(dx, dz); moving = true; }
      m.rotation.set(0, o.h, 0);
      m.userData.legs.forEach((l, k) => l.rotation.x = moving ? Math.sin(o.t * (id === 'turtle' ? 3 : 12) + k * Math.PI) * 0.5 : 0);
    }
    m.position.set(o.x, y, o.z);
  }
}
// 写真にうつった生きもの → 図鑑
export function photoAnimals(cam) {
  const got = []; const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  for (const o of animals) {
    const v = new THREE.Vector3(o.x, o.m.position.y + 0.5, o.z).sub(cam.position), d = v.length(); if (d > 60) continue;
    if (v.normalize().dot(fwd) < 0.82) continue;
    const L = (S().animalLog ||= {}), first = !L[o.A.id]; L[o.A.id] = (L[o.A.id] || 0) + 1;
    got.push({ n: o.A.n, first }); GM.emit('animal', { id: o.A.id, first });
  }
  return got;
}

// ---------- 空：月・流れ星・虹・オーロラ・花火 ----------
let moon, moonTex, moonPh = -1, rainbow, aurora, starLine, star = null, starT = 8, fwPts = [], fwT = 0;
function moonCanvas(ph) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(220,210,180,0.5)'; for (const [x, y, r] of [[44, 50, 10], [78, 70, 14], [60, 88, 7]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  // かげ
  g.globalCompositeOperation = 'destination-out';
  const k = Math.cos(ph * Math.PI * 2); g.beginPath();
  if (ph < 0.5) { g.arc(64, 64, 57, Math.PI / 2, Math.PI * 1.5); g.ellipse(64, 64, Math.abs(k) * 57, 57, 0, Math.PI * 1.5, Math.PI / 2, k < 0); }
  else { g.arc(64, 64, 57, -Math.PI / 2, Math.PI / 2); g.ellipse(64, 64, Math.abs(k) * 57, 57, 0, Math.PI / 2, -Math.PI / 2, k < 0); }
  if (Math.abs(ph - 0.5) > 0.03) g.fill();
  return c;
}
function makeRainbow() {
  const geo = new THREE.TorusGeometry(900, 26, 6, 64, Math.PI), cols = [], pos = geo.attributes.position;
  const band = [0xff3a3a, 0xff9a2a, 0xffe83a, 0x4ad86a, 0x3a9aff, 0x6a4aff, 0xb04aff];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const r = Math.hypot(x, y) - 900; const t = Math.max(0, Math.min(0.999, (r + 26) / 52 + z * 0)); const c = new THREE.Color(band[Math.floor(t * band.length)]); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  m.scale.z = 0.05; m.visible = false; m.renderOrder = 2; return m;
}
function makeAurora() {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; uniform float t; void main(){ vUv=uv; vec3 p=position; p.z += sin(p.x*0.004+t*0.3)*60.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float t; void main(){ float a = smoothstep(0.0,0.25,vUv.y)*(1.0-vUv.y); a *= 0.55+0.45*sin(vUv.x*30.0+t*1.3); vec3 c = mix(vec3(0.2,1.0,0.5), vec3(0.6,0.3,1.0), vUv.y); gl_FragColor = vec4(c, a*0.7); }' });
  for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2600, 420, 40, 1), mat); p.position.set((k - 1) * 300, 520 + k * 60, -1400 - k * 200); p.rotation.x = 0.25; g.add(p); }
  g.userData.mat = mat; g.visible = false; return g;
}
function fireworkBurst(cx, cy, cz) {
  const n = 90, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); vel.push([Math.cos(a) * s * 38, u * 38, Math.sin(a) * s * 38]); pos.set([cx, cy, cz], i * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const col = new THREE.Color().setHSL(rnd(), 1, 0.62);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size: 6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  scene.add(pts); fwPts.push({ pts, vel, t: 0 });
  sfx('boom');
}

// ---------- 季節のかざり（近くのお店の前） ----------
let decor = null, decorT = 0, decorKind = '';
export function seasonDecor(d = GM.dateOf()) {
  if (!feat('decor')) return '';
  if (d.mo === 10 && d.d >= 20) return 'halloween';
  if (d.mo === 12 && d.d >= 10 && d.d <= 25) return 'xmas';
  if (d.mo === 1 && d.d <= 7) return 'newyear';
  if (d.mo === 8 && d.d <= 20) return 'summer';
  return '';
}
function buildDecor(kind) {
  const g = new THREE.Group(), parts = [];
  const add = (geo, mat, n) => { const im = new THREE.InstancedMesh(geo, mat, n); im.count = 0; im.frustumCulled = false; g.add(im); parts.push(im); return im; };
  if (kind === 'halloween') { add(new THREE.IcosahedronGeometry(0.45, 1).scale(1.2, 0.85, 1.2).translate(0, 0.38, 0), M(0xff7a1a, { e: 0xff5a00, ei: 0.35 }), 60); add(new THREE.BoxGeometry(0.4, 0.08, 0.05).translate(0, 0.42, 0.5), new THREE.MeshBasicMaterial({ color: 0xffe060 }), 60); add(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 5).translate(0, 0.85, 0), M(0x3a6a2a), 60); }
  else if (kind === 'xmas') { add(new THREE.ConeGeometry(1.1, 3.2, 8).translate(0, 1.9, 0), M(0x1f6a3a), 40); add(new THREE.IcosahedronGeometry(0.18, 0).translate(0, 3.6, 0), new THREE.MeshBasicMaterial({ color: 0xffe060 }), 40); add(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: 0xff4a4a }), 400); }
  else if (kind === 'newyear') { add(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8).translate(0, 0.8, 0), M(0x6aa03a), 120); add(new THREE.CylinderGeometry(0.45, 0.5, 0.5, 10).translate(0, 0.25, 0), M(0xc8a060), 40); }
  else if (kind === 'summer') { add(new THREE.CylinderGeometry(0.28, 0.28, 0.6, 10).translate(0, 2.6, 0), new THREE.MeshBasicMaterial({ color: 0xff5a3a }), 80); add(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 4).translate(0, 1.2, 0), M(0x5a3a24), 80); }
  g.userData.parts = parts; return g;
}
function placeDecor(px, pz, facs) {
  const kind = seasonDecor();
  if (kind !== decorKind) { if (decor) scene.remove(decor); decor = kind ? buildDecor(kind) : null; if (decor) scene.add(decor); decorKind = kind; }
  if (!decor) return;
  const near = facs.filter(f => Math.hypot(f.doorX - px, f.doorZ - pz) < 260).slice(0, 36), P = decor.userData.parts, mt = new THREE.Matrix4();
  P.forEach(p => p.count = 0);
  const put = (im, x, y, z, s = 1) => { if (im.count >= im.instanceMatrix.count) return; mt.makeScale(s, s, s).setPosition(x, y, z); im.setMatrixAt(im.count++, mt); };
  for (const f of near) {
    const fx = f.doorX - f.x, fz = f.doorZ - f.z, L = Math.hypot(fx, fz) || 1, sx = -fz / L * 3.2, sz = fx / L * 3.2;
    for (const s of [-1, 1]) {
      const x = f.doorX + sx * s + fx / L * 1.5, z = f.doorZ + sz * s + fz / L * 1.5;
      if (decorKind === 'halloween') { put(P[0], x, 0, z); put(P[1], x, 0, z); put(P[2], x, 0, z); }
      else if (decorKind === 'xmas') { if (s > 0) { put(P[0], x, 0, z); put(P[1], x, 0, z); for (let k = 0; k < 10; k++) { const a = k * 2.4, h = 0.6 + k * 0.28, r = 1.05 * (1 - h / 3.4); put(P[2], x + Math.cos(a) * r, h, z + Math.sin(a) * r); } } }
      else if (decorKind === 'newyear') { put(P[1], x, 0, z); for (let k = 0; k < 3; k++) put(P[0], x + (k - 1) * 0.22, 0, z + (k % 2) * 0.15, 1 + (k === 1 ? 0.25 : 0)); }
      else if (decorKind === 'summer') { for (let k = 0; k < 2; k++) { put(P[1], x + k * 0.8 * s, 0, z); put(P[0], x + k * 0.8 * s, 0, z); } }
    }
  }
  P.forEach(p => p.instanceMatrix.needsUpdate = true);
}

// ---------- 初期化と毎フレーム ----------
export function initNature(sc, opts) {
  scene = sc; notify = opts.notify || notify; sfx = opts.sfx || sfx;
  moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })); moon.visible = false; moon.renderOrder = 2; scene.add(moon);
  rainbow = makeRainbow(); scene.add(rainbow); aurora = makeAurora(); scene.add(aurora);
  starLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, fog: false })); starLine.visible = false; scene.add(starLine);
}
let lastHourKey = -1;
export function updateNature(dt, cam, px, pz, weather, facs, indoor, onTour) {
  const d = GM.dateOf(), night = isNight(d), clear = weather === 'sun' || weather === 'cloud';
  // 月
  const ph = moonPhase(d.day);
  if (Math.abs(ph - moonPh) > 0.001) { moonPh = ph; if (moonTex) moonTex.dispose(); moonTex = new THREE.CanvasTexture(moonCanvas(ph)); moon.material.map = moonTex; moon.material.needsUpdate = true; }
  const mh = night ? ((d.hour + 24 - 19) % 24) / 10 : 0;
  moon.visible = feat('sky') && night && clear && Math.abs(ph - 0) > 0.04 && Math.abs(ph - 1) > 0.04;
  if (moon.visible) { const a = mh * Math.PI; moon.position.set(cam.position.x + Math.cos(a) * 1500, cam.position.y + 110 + Math.sin(a) * 560, cam.position.z - 900); moon.scale.setScalar(isFullMoon(d) ? 150 : 120); moon.lookAt(cam.position); }
  // 流れ星
  starT -= dt;
  if (feat('sky') && night && clear && !indoor && starT <= 0) {
    starT = 25 + rnd() * 30;
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    const c = cam.position.clone().addScaledVector(fwd, 1200); c.y = cam.position.y + 500 + rnd() * 200;
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x); star = { a: c.clone().addScaledVector(side, -300), b: c.clone().addScaledVector(side, 300).add(new THREE.Vector3(0, -140, 0)), t: 0 };
    if (!N().seen['star' + d.day]) { N().seen['star' + d.day] = 1; S().stats.mood = Math.min(100, S().stats.mood + 5); notify('流れ星！ねがいごとをしよう', 'gold', 'star'); GM.emit('shootingStar'); }
  }
  if (star) {
    star.t += dt * 1.6; const t = star.t;
    if (t > 1.3) { star = null; starLine.visible = false; }
    else { const p1 = star.a.clone().lerp(star.b, Math.min(1, t)), p0 = star.a.clone().lerp(star.b, Math.max(0, t - 0.25)); starLine.geometry.setFromPoints([p0, p1]); starLine.material.opacity = 1 - Math.max(0, t - 1) * 3; starLine.visible = true; }
  }
  // 虹（雨がやんだあとの昼間）
  const prev = GM.weatherOf(GM.dateOf(S().min - 120));
  const showBow = feat('sky') && !night && d.h >= 7 && d.h < 17 && (prev === 'rain') && weather !== 'rain' && weather !== 'snow';
  rainbow.visible = showBow;
  if (showBow) {
    const sunA = (d.hour - 6) / 12 * Math.PI; const dir = new THREE.Vector3(-Math.cos(sunA), 0, -0.6).normalize();
    rainbow.position.set(cam.position.x + dir.x * 1700, -80, cam.position.z + dir.z * 1700); rainbow.lookAt(cam.position.x, -80, cam.position.z);
    const key = 'bow' + d.day + Math.floor(d.h / 6); if (!N().seen[key]) { N().seen[key] = 1; notify('虹が出ている！', 'gold', 'sparkle'); GM.emit('rainbow'); }
  }
  // オーロラ（冬の夜、ほしぞら島のあたり）
  const isl = G.islandOf(px, pz);
  const showAur = feat('sky') && night && clear && [11, 12, 1, 2].includes(d.mo) && isl && isl.n === 'ほしぞら島';
  aurora.visible = showAur;
  if (showAur) { aurora.position.set(cam.position.x, 0, cam.position.z); aurora.userData.mat.uniforms.t.value += dt; const key = 'aur' + d.day; if (!N().seen[key]) { N().seen[key] = 1; S().stats.mood = Math.min(100, S().stats.mood + 10); notify('オーロラが見える！', 'gold', 'sparkle'); GM.emit('aurora'); } }
  // 花火（夏祭りの夜）
  const taikai = d.mo === 8 && d.d === 15, nenmatsu = d.mo === 1 && d.d === 1 && d.h === 0;
  if (feat('decor') && ((d.mo === 8 && d.d <= 20 && d.h >= 19 && d.h < 22) || nenmatsu) && !indoor && (clear || taikai)) {
    fwT -= dt; if (fwT <= 0) { fwT = taikai || nenmatsu ? 0.12 + rnd() * 0.3 : 0.8 + rnd() * 1.6; /* 花火大会・年越しはたくさん */ const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); const c = cam.position.clone().addScaledVector(fwd, 500 + rnd() * 300); fireworkBurst(c.x + (rnd() - 0.5) * 300, cam.position.y + 70 + rnd() * 70, c.z + (rnd() - 0.5) * 300); }
    const key = 'fw' + d.day; if (!N().seen[key]) { N().seen[key] = 1; S().stats.mood = Math.min(100, S().stats.mood + 8); notify('花火が上がっている！', 'gold', 'sparkle'); }
  }
  for (let i = fwPts.length - 1; i >= 0; i--) {
    const f = fwPts[i]; f.t += dt; const pa = f.pts.geometry.attributes.position;
    for (let k = 0; k < f.vel.length; k++) { const v = f.vel[k]; v[1] -= 9 * dt; pa.setXYZ(k, pa.getX(k) + v[0] * dt, pa.getY(k) + v[1] * dt, pa.getZ(k) + v[2] * dt); v[0] *= 0.985; v[1] *= 0.985; v[2] *= 0.985; }
    pa.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.t / 2.2);
    if (f.t > 2.2) { scene.remove(f.pts); f.pts.geometry.dispose(); fwPts.splice(i, 1); }
  }
  // かざり
  decorT -= dt; if (decorT <= 0) { decorT = 2.5; placeDecor(px, pz, facs || []); }
  // 生きもの
  updateAnimals(dt, px, pz);
  // 大会
  const hk = d.day * 24 + d.h;
  if (hk !== lastHourKey) {
    lastHourKey = hk; const t = tourRec();
    if (t.kind && d.h >= 9 && d.h < 16 && !t.started) { t.started = true; notify(`今日は${TOUR_NAMES[t.kind]}！16時までに${t.kind === 'fish' ? 'いちばん大きい魚' : 'たくさんの虫'}をつかまえよう`, 'gold', 'trophy'); }
    if (t.kind && d.h >= 16 && !t.done) tourFinish(onTour);
  }
}
// 台風のときの気分・ゆれ
export function typhoonShake() { return isTyphoon() && feat('sky') ? 0.04 : 0; }

GM.onEvent((ev, d) => {
  if (ev !== 'catch' || !tourOpen()) return;
  const t = tourRec();
  if (t.kind === 'fish' && d.kind === 'fish') { if ((d.size || 0) > t.best) { t.best = d.size || 0; notify(`釣り大会：いまの記録 ${t.best}cm`, '', 'trophy'); } }
  if (t.kind === 'bug' && d.kind === 'bug') { t.count++; notify(`虫取り大会：いま ${t.count}匹`, '', 'trophy'); }
});
