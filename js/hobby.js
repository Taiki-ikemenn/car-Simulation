// お金と趣味：銀行・土地・ふくびき・マイショップ・しゅみレベル（料理・畑・ピアノ・絵・ガーデニング）
import * as THREE from 'three';
import * as GM from './game.js';
import * as G from './worldgen.js';
import { ITEMS } from './data.js';
import { extraCols } from './worldrender.js';
import { feat } from './progress.js';

const S = () => GM.S;
let scene, notify = () => {}, sfx = () => {};
const hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.75, side: o.ds ? THREE.DoubleSide : THREE.FrontSide });
function add(g, geo, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function textTex(lines, bg, fg = '#fff', w = 512, h = 192) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => { g.font = `bold ${i ? h * 0.2 : h * 0.32}px sans-serif`; g.fillText(t, w / 2, h * (lines.length === 1 ? 0.5 : 0.38 + i * 0.36)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// =====================================================================
// しゅみレベル
// =====================================================================
export const HOBBIES = [
  { id: 'cook', n: '料理', ic: 'pot', perk: (l) => `料理を作ると ${l * 5}% の確率でもう1つできる` },
  { id: 'farm', n: '畑', ic: 'sprout', perk: (l) => `しゅうかくのとき ${l * 5}% の確率で1つ多くとれる` },
  { id: 'piano', n: 'ピアノ', ic: 'music', perk: (l) => `ひくと気分が ${1 + Math.floor(l / 3)} ずつ上がる` },
  { id: 'art', n: '絵', ic: 'palette', perk: (l) => l >= 8 ? '名画が描ける（3,200円で売れる）' : l >= 4 ? '風景画が描ける（900円で売れる）' : 'らくがき風の絵が描ける' },
  { id: 'garden', n: 'ガーデニング', ic: 'flower', perk: (l) => `にじいろの花がさく確率 ${2 + l * 2}%` },
];
function Hb() { return S().hobby ||= {}; }
export function hLevel(id) { const xp = Hb()[id] || 0; return Math.min(10, 1 + Math.floor(Math.sqrt(xp / 25))); }
export function hProg(id) { const xp = Hb()[id] || 0, l = hLevel(id); if (l >= 10) return 1; const a = 25 * (l - 1) ** 2, b = 25 * l ** 2; return (xp - a) / (b - a); }
export function hAdd(id, xp) {
  const before = hLevel(id); Hb()[id] = (Hb()[id] || 0) + xp; const after = hLevel(id);
  if (after > before) { const h = HOBBIES.find(x => x.id === id); notify(`しゅみ「${h.n}」がレベル${after}になった！`, 'gold', h.ic); sfx('level'); }
}
GM.onEvent((ev, d) => {
  if (ev === 'cook') { hAdd('cook', 10); if (feat('hobby') && d.id && ITEMS[d.id] && Math.random() < hLevel('cook') * 0.05) { GM.give(d.id, 1); notify('料理の腕がいいので、もう1つできた！', 'good', 'pot'); } }
  if (ev === 'catch' && d.kind === 'crop') { hAdd('farm', 6); if (feat('hobby') && d.id && ITEMS[d.id] && Math.random() < hLevel('farm') * 0.05) { GM.give(d.id, 1); notify('畑の腕がいいので、1つ多くとれた！', 'good', 'sprout'); } }
});
let pianoN = 0;
export function pianoNote() { if (++pianoN % 8 === 0) { hAdd('piano', 2); return 1 + Math.floor(hLevel('piano') / 3); } return 0; }
export function finishArt(strokes) {
  if (strokes < 15) return null;
  const l = hLevel('art'), id = l >= 8 ? 'art_3' : l >= 4 ? 'art_2' : 'art_1';
  GM.give(id, 1); hAdd('art', 10 + Math.min(15, Math.floor(strokes / 20)));
  S().stats.mood = Math.min(100, S().stats.mood + 8); GM.emit('art');
  return id;
}
// ガーデニング（家の植木ばち6つ）
export const FLOWERS = [['fl_tulip', 0xff6a8a], ['fl_rose', 0xd8203a], ['fl_lily', 0xf6f2e8]];
export function garden() { const g = S().garden ||= []; while (g.length < 6) g.push(null); return g; }
export function plant(i) { if (!GM.has('seed_flower')) return false; GM.take('seed_flower', 1); garden()[i] = { g: 0, w: -1, day: GM.dateOf().day, f: null }; sfx('dig'); return true; }
export function water(i) { const p = garden()[i]; if (!p) return false; const day = GM.dateOf().day; if (p.w === day) return 'done'; p.w = day; sfx('water'); return true; }
export function pick(i) {
  const p = garden()[i]; if (!p || p.g < 3) return null;
  const id = p.f; garden()[i] = null; GM.give(id, 1); hAdd('garden', 12); GM.emit('garden'); return id;
}
function growGarden(day) {
  for (const p of garden()) {
    if (!p || p.g >= 3) continue;
    if (p.w === day - 1 || p.w === day) { p.g++; if (p.g >= 3) p.f = Math.random() < (2 + hLevel('garden') * 2) / 100 ? 'fl_rainbow' : FLOWERS[Math.floor(Math.random() * 3)][0]; }
  }
}

// =====================================================================
// 銀行
// =====================================================================
export const BANK_RATE = 0.002;   // 1日 0.2%
export function bank() { return S().bank ||= { bal: 0, interest: 0 }; }
export function deposit(v) { v = Math.floor(v); if (v <= 0 || S().money < v) return false; GM.addMoney(-v, '銀行に預けた'); bank().bal += v; sfx('coin'); return true; }
export function withdraw(v) { v = Math.floor(v); const b = bank(); if (v <= 0 || b.bal < v) return false; b.bal -= v; GM.addMoney(v, '銀行から引き出した'); sfx('coin'); return true; }
function payInterest() { const b = bank(); const v = Math.floor(Math.min(b.bal, 10000000) * BANK_RATE); if (v > 0) { b.bal += v; b.interest += v; } return v; }

// =====================================================================
// 土地
// =====================================================================
export const LANDS = [];
const LAND_DEF = [
  ['本島', 'さくら台の土地', 900, 700, 120000], ['本島', 'みずべの土地', -1800, -2400, 160000], ['みどり島', 'もりの土地', 300, 300, 60000],
  ['はたけ島', 'はたけの土地', -300, 300, 50000], ['こもれび島', 'さとやまの土地', 300, -300, 70000], ['サンゴ島', 'うみべの土地', -300, -300, 140000],
  ['ほしぞら島', 'ほしみの土地', 300, -200, 90000], ['みなと島', 'みなとの土地', -250, -300, 110000],
];
export function landPrice(k, day = GM.dateOf().day) {
  const L = LANDS[k]; if (!L) return 0;
  const f = 1 + 0.28 * Math.sin(day / 8 + k * 1.7) + 0.12 * Math.sin(day / 3.1 + k) + (hash(day, k + 30) - 0.5) * 0.1 + Math.min(0.6, day * 0.0015);
  return Math.round(L.base * f / 100) * 100;
}
export function lands() { return S().lands ||= {}; }
export function buyLand(k) { if (!LANDS[k]) return false; const p = landPrice(k); if (S().money < p || lands()[k]) return false; GM.addMoney(-p, `${LANDS[k].n}を買った`); lands()[k] = { paid: p, day: GM.dateOf().day }; refreshLand(k); sfx('buy'); GM.emit('land'); return true; }
export function sellLand(k) { const r = lands()[k]; if (!r) return false; const p = Math.round(landPrice(k) * 0.95); GM.addMoney(p, `${LANDS[k].n}を売った`); delete lands()[k]; refreshLand(k); sfx('coin'); return p - r.paid; }
const landSigns = [];
function refreshLand(k) {
  const s = landSigns[k]; if (!s) return;
  const own = !!lands()[k];
  s.material.map?.dispose(); s.material.map = textTex(own ? [`${S().profileName || 'わたし'}の土地`, LANDS[k].n] : ['売り地', LANDS[k].n], own ? '#2a8a5a' : '#c8402a'); s.material.needsUpdate = true;
}

// =====================================================================
// ふくびき
// =====================================================================
export const FUKU = [
  { k: 'gold', n: '特賞', col: '#f2c21d', p: 0.01, money: 30000 },
  { k: 'red', n: '1等', col: '#e8402a', p: 0.04, money: 10000 },
  { k: 'blue', n: '2等', col: '#2a7ad8', p: 0.10, item: 'flower_bouquet' },
  { k: 'green', n: '3等', col: '#2fa85a', p: 0.25, money: 1000 },
  { k: 'white', n: '参加賞', col: '#f4f4f0', p: 0.60, money: 100 },
];
export function fuku() { const f = S().fuku ||= { day: -1, used: 0, extra: 0, buys: 0 }; const d = GM.dateOf().day; if (f.day !== d) { f.day = d; f.used = 0; f.buys = 0; } return f; }
export function fukuLeft() { const f = fuku(); return Math.max(0, 1 - f.used) + f.extra; }
export function drawFuku() {
  const f = fuku(); if (fukuLeft() <= 0) return null;
  if (f.used < 1) f.used++; else f.extra--;
  let r = Math.random(), pr = FUKU[FUKU.length - 1];
  for (const x of FUKU) { if (r < x.p) { pr = x; break; } r -= x.p; }
  if (pr.money) GM.addMoney(pr.money, `ふくびき ${pr.n}`); if (pr.item) GM.give(pr.item, 1);
  GM.emit('fuku', { k: pr.k });
  return pr;
}
GM.onEvent((ev, d) => {
  if (ev !== 'buy' || !feat('fuku')) return;
  const f = fuku(); f.buys = (f.buys || 0) + (d.money || 0);
  while (f.buys >= 3000) { f.buys -= 3000; if (f.extra < 5) { f.extra++; notify('お買い物3,000円ごとに、ふくびき券を1まいもらった', 'good', 'ticket'); } }
});

// =====================================================================
// マイショップ
// =====================================================================
export const SHOP_PRICE = 30000;
export function shop() { return S().myshop ||= { open: false, name: '', slots: [], till: 0, sold: 0, hour: -1 }; }
export function shopSlots() { return 4 + Math.min(4, Math.floor(shop().sold / 25)); }
export function baseValue(id) { const it = ITEMS[id]; if (!it) return 0; return Math.max(20, Math.round(it.sell ? it.sell * 1.6 : it.p * 0.8)); }
export function canStock(id) { const it = ITEMS[id]; return it && !it.nosell && it.cat !== 'clothes' && id !== 'fishing_set' && baseValue(id) > 0; }
export function openShop(name) { if (S().money < SHOP_PRICE) return false; GM.addMoney(-SHOP_PRICE, 'マイショップを開いた'); const s = shop(); s.open = true; s.name = name || `${S().profileName || 'わたし'}のお店`; refreshStall(); sfx('fanfare'); GM.achieve('myshop', 'お店を開いた'); return true; }
export function stock(id, n, price) {
  const s = shop(); if (!GM.has(id, n)) return false;
  let sl = s.slots.find(x => x.id === id);
  if (!sl) { if (s.slots.length >= shopSlots()) return 'full'; sl = { id, n: 0, price }; s.slots.push(sl); }
  GM.take(id, n); sl.n += n; sl.price = price; return true;
}
export function unstock(i) { const s = shop(), sl = s.slots[i]; if (!sl) return; if (sl.n) GM.give(sl.id, sl.n); s.slots.splice(i, 1); }
export function collect() { const s = shop(), v = s.till; if (v > 0) { GM.addMoney(v, 'マイショップの売上'); s.till = 0; sfx('coin'); } return v; }
export function buyChance(sl) { const r = sl.price / baseValue(sl.id); return Math.max(0.02, Math.min(0.9, 0.5 * (1.7 - r))); }
function shopHour(h) {
  const s = shop(); if (!s.open || h < 9 || h >= 20) return;
  let got = 0;
  for (const sl of s.slots) {
    if (!sl.n) continue;
    const tries = 1 + Math.floor(Math.random() * 2);
    for (let t = 0; t < tries && sl.n; t++) if (Math.random() < buyChance(sl)) { sl.n--; s.till += sl.price; s.sold++; got += sl.price; }
  }
  s.slots = s.slots.filter(x => x.n > 0);
  if (got && feat('myshop')) notify(`マイショップで ${got.toLocaleString()}円 売れた！（レジにたまっています）`, 'good', 'store');
}
let stall = null, stallSign = null;
export const STALL = { x: 0, z: 0 };
function buildStall() {
  const g = new THREE.Group();
  add(g, B(4.2, 0.9, 1.4), M(0x8a5a3a), 0, 0.45, 0); add(g, B(4.3, 0.08, 1.5), M(0xb08a5a), 0, 0.94, 0);
  for (const x of [-2, 2]) for (const z of [-0.6, 0.6]) add(g, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), M(0x6a4a30), x, 1.3, z);
  for (let k = 0; k < 6; k++) { const s = add(g, B(0.72, 0.06, 1.9), M(k % 2 ? 0xffffff : 0xe8402a), -1.8 + k * 0.72, 2.7, 0.1); s.rotation.x = 0.25; }
  add(g, B(4.2, 1.4, 0.1), M(0x8a5a3a), 0, 1.6, -0.7);
  for (let k = 0; k < 5; k++) add(g, B(0.4, 0.3, 0.4), M([0xe8a020, 0x6ac040, 0xd84a6a, 0x3a8ad8, 0xf2c21d][k]), -1.6 + k * 0.8, 1.1, 0.2);
  stallSign = add(g, new THREE.PlaneGeometry(3.4, 1.1), new THREE.MeshBasicMaterial({ map: textTex(['お店のあきスペース', '30,000円でお店が開ける'], '#6a6a70') }), 0, 3.5, 0.6);
  return g;
}
function refreshStall() {
  if (!stallSign) return; const s = shop();
  stallSign.material.map?.dispose(); stallSign.material.map = textTex(s.open ? [s.name, 'マイショップ'] : ['お店のあきスペース', '30,000円でお店が開ける'], s.open ? '#e8402a' : '#6a6a70'); stallSign.material.needsUpdate = true;
}

// =====================================================================
// 初期化・毎フレーム（0.5秒ごと）
// =====================================================================
function pickBlock(x, z, isl) {
  const bi0 = G.blockOf(x), bj0 = G.blockOf(z);
  for (const zs of [G.Z.SUBURB, G.Z.FARM, G.Z.BEACH, G.Z.FOREST, G.Z.PARK, G.Z.RESIDENTIAL]) for (let r = 0; r < 30; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const bi = bi0 + di, bj = bj0 + dj;
    if (G.zoneAt(bi, bj) !== zs || G.HOUSE_BLOCKS.has(bi + ',' + bj)) continue;
    const lr = G.lotRect(bi, bj); if (isl && G.islandOf((lr.x0 + lr.x1) / 2, (lr.z0 + lr.z1) / 2) !== isl) continue;
    return lr;
  }
  return null;
}
export function initHobby(sc, opts) {
  scene = sc; notify = opts.notify || notify; sfx = opts.sfx || sfx;
  // 土地の看板
  LAND_DEF.forEach(([iname, n, dx, dz, base], k) => {
    const isl = iname === '本島' ? G.MAIN_ISLAND : G.ISLANDS.find(i => i.n === iname);
    const lr = pickBlock(isl.x + dx, isl.z + dz, isl); if (!lr) return;
    const x = lr.x0 + 4, z = lr.z0 + 4;
    LANDS[k] = { n, isl: iname, base, x, z };
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI / 4; scene.add(g);
    for (const sx of [-0.9, 0.9]) add(g, new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), M(0x6a6a70), sx, 1.2, 0);
    landSigns[k] = add(g, new THREE.PlaneGeometry(2.2, 0.85), new THREE.MeshBasicMaterial({ map: textTex(['売り地', n], '#c8402a'), side: THREE.DoubleSide }), 0, 2.0, 0.02);
    refreshLand(k);
  });
  // マイショップの屋台（キャンプ場）
  const base = G.L(G.CAMP.bi), baseZ = G.L(G.CAMP.bj);
  STALL.x = base + 128; STALL.z = baseZ + 40;
  stall = buildStall(); stall.position.set(STALL.x, 0, STALL.z); stall.rotation.y = Math.PI / 2; scene.add(stall);
  extraCols.push({ x0: STALL.x - 0.75, x1: STALL.x + 0.75, z0: STALL.z - 2.2, z1: STALL.z + 2.2, h: 2 });
  STALL.px = STALL.x + 1.9; STALL.pz = STALL.z;
  refreshStall();
}
let lastDay = null, lastHour = null;
export function tick() {
  const d = GM.dateOf(), hk = d.day * 24 + d.h;
  if (lastDay === null) { lastDay = S().hobbyDay ?? d.day; lastHour = S().hobbyHour ?? hk; }
  if (hk !== lastHour) {
    for (let h = lastHour + 1; h <= hk && h - lastHour <= 48; h++) shopHour(h % 24);
    lastHour = hk; S().hobbyHour = hk;
  }
  if (d.day !== lastDay) {
    let tot = 0;
    for (let dd = lastDay + 1; dd <= d.day && dd - lastDay <= 30; dd++) { if (feat('bank')) tot += payInterest(); growGarden(dd); }
    if (tot > 0) notify(`銀行の利子 ${tot.toLocaleString()}円 がつきました`, '', 'bank');
    lastDay = d.day; S().hobbyDay = d.day;
  }
}
export function reset() { lastDay = null; lastHour = null; refreshStall(); LANDS.forEach((_, k) => refreshLand(k)); }
export function walkPrompt(x, z, openShopUI) {
  if (!feat('myshop')) return null;
  if (Math.hypot(x - STALL.px, z - STALL.pz) < 2.6) return [shop().open ? `${shop().name}（お店の管理）` : 'お店のあきスペースを見る', openShopUI];
  return null;
}
