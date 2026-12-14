// なぞとみんな：かくしスポット（山の上の神社・洞くつ・森のひみつの家）、宝の地図、写真のおだい、家コンテスト、協力ミッション、ランキング用データ
import * as THREE from 'three';
import * as GM from './game.js';
import * as G from './worldgen.js';
import { ITEMS } from './data.js';
import { FURN_BY_ID } from './furniture.js';
import { extraCols } from './worldrender.js';
import { feat } from './progress.js';

const S = () => GM.S;
let scene, notify = () => {}, sfx = () => {};
const hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.8, flatShading: !!o.flat, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.op, opacity: o.op ?? 1, side: o.ds ? THREE.DoubleSide : THREE.FrontSide });
function add(g, geo, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
function col(x, z, hw, hd, h = 4) { extraCols.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, h }); }
function pickBlock(x, z, zones, isl) {
  const bi0 = G.blockOf(x), bj0 = G.blockOf(z);
  for (const zs of zones) for (let r = 0; r < 20; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const bi = bi0 + di, bj = bj0 + dj;
    if (G.zoneAt(bi, bj) !== zs || G.HOUSE_BLOCKS.has(bi + ',' + bj)) continue;
    const lr = G.lotRect(bi, bj); if (isl && G.islandOf((lr.x0 + lr.x1) / 2, (lr.z0 + lr.z1) / 2) !== isl) continue;
    return lr;
  }
  return null;
}

// =====================================================================
// かくしスポット
// =====================================================================
export const SPOTS = [
  { id: 'shrine', n: '山の上の神社', isl: 'みどり島', rumor: 'みどり島の森のどこかに、赤い鳥居が立っているらしい。その先の石段は雲の上までつづいているとか…' },
  { id: 'cave', n: 'ひかる洞くつ', isl: 'ほしぞら島', rumor: 'ほしぞら島の岩山に、青く光る洞くつがあるといううわさ。中には宝箱があるらしい' },
  { id: 'hut', n: '森のひみつの家', isl: 'こもれび島', rumor: 'こもれび島の森の奥に、だれが住んでいるのかわからない小さな家があるらしい' },
];
const SCN = { shrine: { x: 9600, z: 9300, r: 26 }, cave: { x: 9300, z: 9650, r: 20 } };
export const spot = { on: null, back: null };
export const entrances = {};
export function found() { return S().secrets ||= {}; }
function buildTorii(g) {
  const red = M(0xd8402a);
  for (const x of [-2.2, 2.2]) add(g, Cy(0.28, 0.32, 5, 12), red, x, 2.5, 0);
  add(g, B(6.6, 0.45, 0.6), M(0x2a2a2e), 0, 5.3, 0); add(g, B(5.6, 0.35, 0.45), red, 0, 4.6, 0);
  add(g, B(0.4, 0.9, 0.2), M(0x2a2a2e), 0, 4.95, 0.3);
}
function buildShrineScene() {
  const g = new THREE.Group(), { x, z, r } = SCN.shrine; g.position.set(x, 0, z); scene.add(g);
  add(g, Cy(r, r - 2, 3, 28), M(0x6a7a5a, { flat: true }), 0, -1.5, 0);
  add(g, Cy(r - 0.5, r - 0.5, 0.1, 28), M(0x7aa05a), 0, 0.02, 0).castShadow = false;
  add(g, B(4, 0.08, r), M(0xc8c0b0), 0, 0.08, r / 2).castShadow = false;   // 参道
  const t = new THREE.Group(); t.position.set(0, 0, r - 4); g.add(t); buildTorii(t);
  // 本殿
  const hall = new THREE.Group(); hall.position.set(0, 0, -10); g.add(hall);
  add(hall, B(9, 0.8, 7), M(0x8a8a86), 0, 0.4, 0); add(hall, B(7, 3.4, 5), M(0xb0482a), 0, 2.5, 0);
  for (const [w, y, d] of [[9.6, 4.4, 7.4], [8, 5.1, 6], [5.4, 5.7, 4]]) add(hall, B(w, 0.6, d), M(0x3a3a3e), 0, y, 0);
  add(hall, B(2.4, 1.6, 0.1), M(0x2a1a10), 0, 1.6, 2.52); add(hall, B(1.6, 0.6, 0.6), M(0x8a5a30), 0, 1.1, 3.4);   // さいせん箱
  add(hall, Cy(0.35, 0.35, 0.5, 10), M(0xd8b040), 0, 3.6, 2.8);   // 鈴
  col(x, z - 10, 4.6, 3.6, 5);
  // 灯ろう・木
  for (const sx of [-4, 4]) for (const zz of [4, 12]) { const l = new THREE.Group(); l.position.set(sx, 0, zz); g.add(l); add(l, B(0.7, 0.3, 0.7), M(0x9a9a96), 0, 0.15, 0); add(l, B(0.25, 1.2, 0.25), M(0x9a9a96), 0, 0.9, 0); add(l, B(0.7, 0.6, 0.7), M(0xffe8a0, { e: 0xffc860, ei: 0.5 }), 0, 1.8, 0); add(l, new THREE.ConeGeometry(0.65, 0.5, 4).rotateY(Math.PI / 4), M(0x9a9a96), 0, 2.35, 0); col(x + sx, z + zz, 0.4, 0.4, 2); }
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3, rr = r - 3; if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) > 0) continue; add(g, Cy(0.4, 0.5, 4, 8), M(0x6a4a30), Math.sin(a) * rr, 2, Math.cos(a) * rr); add(g, new THREE.ConeGeometry(2.6, 7, 9), M(0x2a6a3a, { flat: true }), Math.sin(a) * rr, 6.5, Math.cos(a) * rr); col(x + Math.sin(a) * rr, z + Math.cos(a) * rr, 0.5, 0.5, 4); }
  // 雲の海と遠くの山
  const c = document.createElement('canvas'); c.width = c.height = 256; const cg = c.getContext('2d'); cg.fillStyle = '#ffffff'; cg.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 300; k++) { cg.fillStyle = `rgba(200,210,230,${Math.random() * 0.25})`; cg.beginPath(); cg.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 24, 0, 7); cg.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(12, 12);
  const cloud = new THREE.Mesh(new THREE.RingGeometry(SCN.shrine.r - 1, 900, 48, 1), new THREE.MeshStandardMaterial({ map: tx, roughness: 1 })); cloud.rotation.x = -Math.PI / 2; cloud.position.y = -0.3; cloud.receiveShadow = true; g.add(cloud);
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, d = 220 + hash(k, 3) * 200; add(g, new THREE.ConeGeometry(60 + hash(k) * 50, 120 + hash(k, 5) * 90, 7), M(0x5a7a6a, { flat: true }), Math.sin(a) * d, 20, Math.cos(a) * d).castShadow = false; }
}
function buildCaveScene() {
  const g = new THREE.Group(), { x, z, r } = SCN.cave; g.position.set(x, 0, z); scene.add(g);
  const rock = M(0x3a3a48, { flat: true, r: 1 });
  add(g, Cy(r + 6, r + 6, 0.4, 24), M(0x2a2a34, { flat: true }), 0, -0.2, 0).castShadow = false;
  for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.15) continue; add(g, new THREE.DodecahedronGeometry(4 + hash(k, 7) * 2, 0), rock, Math.cos(a) * (r + 2), 2 + hash(k) * 3, Math.sin(a) * (r + 2)); }
  add(g, new THREE.SphereGeometry(r + 4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x2a2a36, { flat: true, ds: true }), 0, 0, 0).castShadow = true;
  const crys = [];
  for (let k = 0; k < 14; k++) { const a = hash(k, 11) * Math.PI * 2, d = 5 + hash(k, 12) * (r - 7); const c = add(g, new THREE.OctahedronGeometry(0.5 + hash(k, 13) * 0.7, 0).scale(0.6, 1.8, 0.6), M([0x6ad8ff, 0xb08aff, 0x8affd8][k % 3], { e: [0x2a9ad8, 0x7a4ad8, 0x2ad8a0][k % 3], ei: 1.2 }), Math.cos(a) * d, 0.8, Math.sin(a) * d); c.rotation.z = hash(k, 14) - 0.5; crys.push(c); }
  for (const [px, pz, c] of [[-5, -3, 0x6ad8ff], [5, 3, 0xb08aff]]) { const L = new THREE.PointLight(c, 30, 26, 1.6); L.position.set(px, 3, pz); g.add(L); }
  // 宝箱
  const chest = new THREE.Group(); chest.position.set(0, 0, -r + 9); g.add(chest);
  add(chest, B(1.4, 0.8, 0.9), M(0x8a5a2a), 0, 0.4, 0); add(chest, B(1.45, 0.3, 0.95), M(0xd8a030), 0, 0.95, 0); add(chest, B(0.2, 0.3, 0.1), M(0xf2d060), 0, 0.7, 0.48);
  col(x, z - r + 9, 0.8, 0.6, 1);
  g.userData.crys = crys;
}
function buildHut(g) {
  add(g, B(4.4, 2.6, 3.6), M(0x7a5a3a, { flat: true }), 0, 1.3, 0);
  add(g, new THREE.ConeGeometry(3.6, 2.4, 4).rotateY(Math.PI / 4).scale(1.1, 1, 0.95), M(0x4a7a3a, { flat: true }), 0, 3.8, 0);
  add(g, B(0.9, 1.8, 0.08), M(0x3a2a1a), 0, 0.9, 1.82); add(g, B(0.9, 0.7, 0.08), M(0xffe8a0, { e: 0xffc860, ei: 0.6 }), 1.4, 1.5, 1.82);
  add(g, Cy(0.25, 0.25, 1.2, 8), M(0x6a6a6a), 1.3, 4.5, -0.6);
  for (let k = 0; k < 6; k++) add(g, new THREE.IcosahedronGeometry(0.5 + hash(k, 21) * 0.4, 0), M(0x3a7a3a, { flat: true }), -2.6 + hash(k, 22) * 5.2, 0.4, 2.3 + hash(k, 23) * 0.6);
}

// =====================================================================
// 宝の地図
// =====================================================================
export function treasure() { return S().treasure ||= { active: false, x: 0, z: 0, n: 0, lastDay: 0 }; }
export function newTreasure() {
  const zs = [G.Z.PARK, G.Z.FOREST, G.Z.BEACH, G.Z.FARM, G.Z.CAMP];
  const isls = [G.MAIN_ISLAND, ...G.ISLANDS];
  for (let tries = 0; tries < 40; tries++) {
    const isl = isls[Math.floor(Math.random() * isls.length)], a = Math.random() * 6.28, d = Math.random() * (isl.r || 5000) * 0.6;
    const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d, zn = G.zoneAtPos(x, z);
    if (!zs.includes(zn) || G.roadAt(x, z) || G.blockedWater(x, z)) continue;
    const t = treasure(); t.active = true; t.x = x; t.z = z; t.isl = isl.n; return t;
  }
  return null;
}
export function giveMap(from = 'なぞの人') {
  if (treasure().active || !newTreasure()) return false;
  GM.give('treasure_map', 1);
  (S().post ||= []).unshift({ id: 'tm' + Date.now(), kind: 'gift', from, title: `${from}からの手紙`, text: 'この地図の×じるしをほってごらん。いいものがうまっているよ…', item: { id: 'treasure_map', n: '宝の地図', ic: 'map' }, got: true, read: false, at: Date.now() });
  return true;
}
export function dig() {
  const t = treasure(); if (!t.active) return null;
  t.active = false; t.n++; GM.take('treasure_map', 99);
  const r = Math.random(), money = r < 0.05 ? 50000 : r < 0.25 ? 15000 : r < 0.6 ? 6000 : 2500;
  GM.addMoney(money, '宝物'); if (Math.random() < 0.35) GM.give('crystal', 1);
  GM.emit('treasure'); if (t.n === 1) GM.achieve('treasure1', 'はじめての宝物'); sfx('fanfare');
  return money;
}

// =====================================================================
// 写真のおだい（1日1つ）
// =====================================================================
export const ODAI = [
  { id: 'night', n: '夜の写真', hint: '夜（19時〜4時）にとる' },
  { id: 'sea', n: '海が写った写真', hint: '海や浜辺の近くでとる' },
  { id: 'animal', n: '生きものの写真', hint: 'シカやカモメなどを写す' },
  { id: 'land', n: '名所の写真', hint: 'スタンプラリーの名所を写す' },
  { id: 'rain', n: '雨や雪の日の写真', hint: '雨か雪の日にとる' },
  { id: 'isl', n: 'ほかの島の写真', hint: '本島じゃない島でとる' },
  { id: 'car', n: '車といっしょの写真', hint: '自分の車を写す' },
  { id: 'sunset', n: '夕やけの写真', hint: '16時半〜18時半の晴れた日にとる' },
  { id: 'high', n: '高いところからの写真', hint: '高速道路・モノレール・ヘリ・山の上などからとる' },
  { id: 'shop', n: 'お店の前の写真', hint: 'お店の入口の近くでとる' },
];
export function odaiToday() { const d = GM.dateOf().day; return ODAI[Math.floor(hash(d, 77) * ODAI.length)]; }
export function odaiDone() { return (S().odai || {}).day === GM.dateOf().day; }
export function checkPhoto(cam, ctx) {
  if (!feat('odai') || odaiDone()) return null;
  const o = odaiToday(), d = GM.dateOf(), w = GM.weatherOf(), p = cam.position, fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  const inView = (x, y, z, r) => { const v = new THREE.Vector3(x, y, z).sub(p), L = v.length(); return L < r && v.normalize().dot(fwd) > 0.8; };
  let ok = false;
  if (o.id === 'night') ok = d.h >= 19 || d.h < 4;
  else if (o.id === 'sea') { for (let k = 0; k < 8 && !ok; k++) { const a = k / 8 * 6.28, zn = G.zoneAtPos(p.x + Math.cos(a) * 80, p.z + Math.sin(a) * 80); ok = zn === G.Z.SEA || zn === G.Z.BEACH; } }
  else if (o.id === 'animal') ok = ctx.animals > 0;
  else if (o.id === 'land') ok = (ctx.landmarks || []).some(l => inView(l.lx, 6, l.lz, 140));
  else if (o.id === 'rain') ok = w === 'rain' || w === 'snow';
  else if (o.id === 'isl') { const i = G.islandOf(p.x, p.z); ok = !!i && i.n !== '本島'; }
  else if (o.id === 'car') ok = (ctx.cars || []).some(c => inView(c.x, 0.8, c.z, 40));
  else if (o.id === 'sunset') ok = d.hour >= 16.5 && d.hour <= 18.5 && w !== 'rain' && w !== 'snow';
  else if (o.id === 'high') ok = p.y > 9;
  else if (o.id === 'shop') ok = !!ctx.nearShop;
  if (!ok) return false;
  S().odai = { day: d.day, n: ((S().odai || {}).n || 0) + 1 };
  GM.addMoney(1500, '写真のおだい'); GM.emit('odai');
  return o;
}

// =====================================================================
// 家コンテスト（1週間ごと）
// =====================================================================
const KIND_BONUS = { tent: 0, apt: 5, kominka: 9, cottage: 9, mansion: 8, house: 11, tower: 13, villa: 15 };
export function houseScore() {
  const h = GM.houseDef(S().home); if (!h) return { total: 0 };
  const items = (S().furn || {})[S().home] || [], defs = items.map(p => FURN_BY_ID[p.id]).filter(Boolean);
  const cats = new Set(defs.map(d => d.cat)), cols = new Set(items.map(p => p.c ?? p.color ?? FURN_BY_ID[p.id]?.col));
  const room = h.room ? h.room[0] * h.room[1] : 30, dens = defs.length / Math.max(10, room / 4);
  const parts = { 家具の数: Math.min(35, defs.length * 0.9), しゅるい: Math.min(25, cats.size * 3), 色のくみあわせ: Math.min(15, cols.size * 1.5), 部屋のバランス: dens > 1.6 ? 8 : Math.min(10, dens * 8), 家のりっぱさ: KIND_BONUS[h.kind] ?? 6 };
  return { parts, total: Math.round(Object.values(parts).reduce((a, b) => a + b, 0)) };
}
export const weekOf = (day = GM.dateOf().day) => Math.floor((day - 1) / 7);
export function contest() { const c = S().contest ||= { week: -1, score: 0, award: null }; return c; }
export function enterContest() {
  const c = contest(), w = weekOf(); if (c.week === w) return null;
  const sc = houseScore().total, award = sc >= 85 ? ['金賞', 20000] : sc >= 65 ? ['銀賞', 8000] : sc >= 45 ? ['銅賞', 3000] : ['参加賞', 500];
  c.week = w; c.score = sc; c.award = award[0]; GM.addMoney(award[1], `家コンテスト ${award[0]}`); GM.emit('contest');
  if (award[0] === '金賞') GM.achieve('contest_gold', '家コンテスト金賞');
  return { sc, award };
}

// =====================================================================
// 協力ミッション（フレンドといっしょに、1週間ごと）
// =====================================================================
export const COOP = [
  { k: 'fish', n: 'みんなで魚を60匹つろう', goal: 60, unit: '匹' },
  { k: 'bug', n: 'みんなで虫を40匹つかまえよう', goal: 40, unit: '匹' },
  { k: 'drive', n: 'みんなで車で100km走ろう', goal: 100, unit: 'km' },
  { k: 'photo', n: 'みんなで写真を30枚とろう', goal: 30, unit: '枚' },
];
export function coopNow() { return COOP[weekOf() % COOP.length]; }
export function coop() { const c = S().coop ||= { week: -1, n: 0, claimed: false }; if (c.week !== weekOf()) { c.week = weekOf(); c.n = 0; c.claimed = false; c.acc = 0; } return c; }
GM.onEvent((ev, d) => {
  const k = coopNow().k, c = coop();
  if (ev === 'catch' && d.kind === k) c.n++;
  if (ev === 'photo' && k === 'photo') c.n++;
  if (ev === 'move' && d.mode === 'drive' && k === 'drive') { c.acc = (c.acc || 0) + d.d; while (c.acc >= 1000) { c.acc -= 1000; c.n++; } }
});
// ランキングとフレンドに見せる情報（プロフィールにのせる）
export function profileExtra(st) {
  const p = st.prog || {}, dex = ['fishLog', 'bugLog', 'clamLog', 'cropLog', 'animalLog'].reduce((a, k) => a + Object.keys(st[k] || {}).length, 0);
  const h = (st.furn || {})[st.home] || [];
  const c = st.coop || {};
  const out = { lvl: p.lvl || 1, dex, hs: houseScore().total || 0, hsw: weekOf(), cw: c.week ?? -1, cn: c.n || 0, homeId: st.home || '', house: JSON.stringify(h.slice(0, 160).map(q => [q.id, +q.x.toFixed(2), +q.z.toFixed(2), +(q.r || 0).toFixed(2)])) };
  const ta = (st.ta || {}).camp; if (ta && ta.best) out.ta_camp = ta.best;
  return out;
}

// =====================================================================
// 初期化・毎フレーム
// =====================================================================
export function initMystery(sc, opts) {
  scene = sc; notify = opts.notify || notify; sfx = opts.sfx || sfx;
  buildShrineScene(); buildCaveScene();
  // 入口
  const isl = (n) => G.ISLANDS.find(i => i.n === n);
  const a = pickBlock(isl('みどり島').x + 500, isl('みどり島').z + 400, [G.Z.FOREST, G.Z.PARK, G.Z.SUBURB], isl('みどり島'));
  if (a) { const g = new THREE.Group(); g.position.set(a.x0 + 8, 0, a.z0 + 3); g.rotation.y = 0; buildTorii(g); scene.add(g); for (const sx of [-2.2, 2.2]) col(a.x0 + 8 + sx, a.z0 + 3, 0.35, 0.35, 5); for (let k = 0; k < 5; k++) add(g, B(3.6, 0.25, 0.9), M(0x9a9a96), 0, 0.12 + k * 0.25, -1.2 - k * 0.9); entrances.shrine = { x: a.x0 + 8, z: a.z0 + 3.8 }; }
  const b = pickBlock(isl('ほしぞら島').x - 400, isl('ほしぞら島').z - 300, [G.Z.FOREST, G.Z.PARK, G.Z.SUBURB, G.Z.BEACH], isl('ほしぞら島'));
  if (b) { const g = new THREE.Group(); g.position.set(b.x0 + 9, 0, b.z0 + 6); scene.add(g); const rk = M(0x6a6a72, { flat: true }); for (let k = 0; k < 7; k++) { const an = Math.PI * (k / 6); add(g, new THREE.DodecahedronGeometry(2.2, 0), rk, Math.cos(an) * 3.6, Math.sin(an) * 3.4, -1.5); } add(g, new THREE.CircleGeometry(2.6, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0a0a14 }), 0, 0, -0.6); add(g, new THREE.OctahedronGeometry(0.4, 0).scale(0.6, 1.6, 0.6), M(0x6ad8ff, { e: 0x2a9ad8, ei: 1.4 }), 1.6, 0.6, -0.3); col(b.x0 + 9 - 3.6, b.z0 + 4.5, 1.4, 1.4, 4); col(b.x0 + 9 + 3.6, b.z0 + 4.5, 1.4, 1.4, 4); entrances.cave = { x: b.x0 + 9, z: b.z0 + 6.8 }; }
  const c = pickBlock(isl('こもれび島').x + 300, isl('こもれび島').z + 500, [G.Z.FOREST, G.Z.PARK, G.Z.SUBURB], isl('こもれび島'));
  if (c) { const g = new THREE.Group(); g.position.set(c.x1 - 9, 0, c.z1 - 8); scene.add(g); buildHut(g); col(c.x1 - 9, c.z1 - 8, 2.3, 1.9, 3); entrances.hut = { x: c.x1 - 9, z: c.z1 - 8 + 2.9 }; }
}
export function inScene() { return !!spot.on; }
export function near(x, z) { const s = SCN[spot.on]; return !!s && Math.hypot(x - s.x, z - s.z) < s.r + 40; }
export function clamp(x, z) { const s = SCN[spot.on]; if (!s) return [x, z]; const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), lim = s.r - (spot.on === 'cave' ? 7 : 1.2); return d > lim ? [s.x + dx / d * lim, s.z + dz / d * lim] : [x, z]; }
let teleport = () => {}, onFind = () => {};
export function setHooks(h) { teleport = h.teleport; onFind = h.onFind; }
function firstVisit(id) { const f = found(); if (f[id]) return false; f[id] = GM.dateOf().day; GM.emit('secret', { id }); GM.achieve('secret_' + id, `かくしスポット「${SPOTS.find(s => s.id === id).n}」発見`); onFind(SPOTS.find(s => s.id === id)); return true; }
export function enter(id) {
  const s = SCN[id], on = () => { spot.on = id; };
  if (id === 'shrine') teleport(s.x, s.z + s.r - 2, Math.PI, on); else teleport(s.x, s.z + s.r - 9, Math.PI, on);
  if (firstVisit(id)) GM.addMoney(id === 'cave' ? 3000 : 5000, 'かくしスポット発見');
}
export function leave() { const id = spot.on; spot.on = null; const e = entrances[id]; if (e) teleport(e.x, e.z + 1.5, 0); }
export const OMIKUJI = [['大吉', 0.12], ['中吉', 0.2], ['小吉', 0.22], ['吉', 0.26], ['末吉', 0.14], ['凶', 0.06]];
function pray() {
  const day = GM.dateOf().day, f = found();
  if (f.prayDay === day) return { again: true };
  f.prayDay = day; S().stats.mood = Math.min(100, S().stats.mood + 25);
  let r = Math.random(), k = OMIKUJI[OMIKUJI.length - 1][0]; for (const [n, p] of OMIKUJI) { if (r < p) { k = n; break; } r -= p; }
  if (k === '大吉') { const fk = S().fuku ||= {}; fk.extra = (fk.extra || 0) + 1; }
  GM.emit('pray'); sfx('bell'); return { kuji: k };
}
let onPray = () => {}, onCave = () => {}, onHut = () => {};
export function setDialogs(d) { onPray = d.pray; onCave = d.cave; onHut = d.hut; }
export function walkPrompt(x, z) {
  if (spot.on === 'shrine') {
    const s = SCN.shrine;
    if (Math.hypot(x - s.x, z - (s.z - 6)) < 3) return ['お参りする（1日1回・おみくじつき）', () => onPray(pray())];
    if (Math.hypot(x - s.x, z - (s.z + s.r - 2)) < 3) return ['石段をおりる', () => leave()];
    return null;
  }
  if (spot.on === 'cave') {
    const s = SCN.cave, f = found();
    if (Math.hypot(x - s.x, z - (s.z - s.r + 10.5)) < 2.2) return [f.chest ? '宝箱（からっぽ）' : '宝箱をあける', () => { if (f.chest) return onCave('empty'); f.chest = true; GM.addMoney(20000, '洞くつの宝箱'); GM.give('crystal', 2); sfx('fanfare'); onCave('chest'); }];
    if (f.crysDay !== GM.dateOf().day && Math.hypot(x - s.x, z - s.z) < s.r - 2) for (const c of [[5, 0], [-6, 4], [2, -6]]) if (Math.hypot(x - s.x - c[0], z - s.z - c[1]) < 2.5) return ['光る石をひろう（1日1回）', () => { f.crysDay = GM.dateOf().day; GM.give('crystal', 1); sfx('catch'); onCave('crys'); }];
    if (Math.hypot(x - s.x, z - (s.z + s.r - 9)) < 3) return ['洞くつから出る', () => leave()];
    return null;
  }
  if (!feat('secret')) return null;
  for (const [id, e] of Object.entries(entrances)) if (Math.hypot(x - e.x, z - e.z) < 3) {
    if (id === 'shrine') return ['石段をのぼる（どこへつづいている…？）', () => enter('shrine')];
    if (id === 'cave') return ['洞くつに入ってみる', () => enter('cave')];
    if (id === 'hut') return ['ひみつの家のドアをノックする', () => { const first = firstVisit('hut'); if (first) { GM.addMoney(5000, 'かくしスポット発見'); giveMap('森の住人'); } onHut(first); }];
  }
  const t = treasure();
  if (t.active && GM.has('treasure_map') && Math.hypot(x - t.x, z - t.z) < 6) return ['×じるしのところをほる', () => opts2.dug(dig())];
  return null;
}
const opts2 = { dug: () => {} };
export function setDug(f) { opts2.dug = f; }
export function rumor(day) { const s = SPOTS[day % SPOTS.length]; return found()[s.id] ? null : s.rumor; }
let mapT = 0;
export function tick(dt) {
  // 5日に1回、宝の地図がとどく
  mapT += dt; if (mapT < 3) return; mapT = 0;
  if (!feat('treasure')) return;
  const t = treasure(), day = GM.dateOf().day;
  if (!t.active && day - (t.lastDay || 0) >= 5) { t.lastDay = day; if (giveMap()) notify('ポストに「なぞの人」から宝の地図がとどきました', 'gold', 'map'); }
}
export function animate(dt, t) { /* 洞くつの石をきらきら */ }
