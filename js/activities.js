// 釣り・潮干狩り・虫取り・畑
import * as THREE from 'three';
import * as G from './worldgen.js';
import * as GM from './game.js';
import { S } from './game.js';
import { ITEMS, CROPS, BUGS } from './data.js';
import { icon } from './icons.js';
import { sfx } from './audio.js';

let scene, api;
const ui = () => document.getElementById('actUI');
export const act = { mode: null };
export function initActivities(sc, a) { scene = sc; api = a; }

// ---------- 釣り ----------
let bobber, line;
export function canFishAt(x, z, h) {
  for (const d of [2.5, 4, 6]) {
    const px = x + Math.sin(h) * d, pz = z + Math.cos(h) * d;
    const wk = G.waterKind(px, pz);
    if (wk && (G.blockedWater(px, pz) || G.zoneAtPos(px, pz) === G.Z.POND && pondWater(px, pz))) return { wk, px, pz };
  }
  return null;
}
function pondWater(x, z) { const bi = G.blockOf(x), bj = G.blockOf(z), m = 14; return x > G.L(bi) + m && x < G.L(bi + 1) - m && z > G.L(bj) + m && z < G.L(bj + 1) - m; }
export function pondBlocked(x, z) { return G.zoneAtPos(x, z) === G.Z.POND && pondWater(x, z); }
export function startFishing(spot, player) {
  act.mode = 'fish'; act.spot = spot; act.phase = 'wait';
  const bait = GM.has('bait');
  act.wait = (bait ? 2.5 : 4) + Math.random() * (bait ? 5 : 9);
  if (bait) GM.useOnce('bait');
  if (!bobber) {
    bobber = new THREE.Group();
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff3a2a })); bobber.add(a);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff })); bobber.add(b);
    line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xeeeeee }));
  }
  bobber.position.set(spot.px, -0.45, spot.pz); scene.add(bobber); scene.add(line);
  sfx('splash');
  ui().classList.remove('hidden');
  ui().innerHTML = `<h3>${icon('rod', 22)} 釣りをしています</h3><div class="bobber" id="bob">ウキを見ていてね…${bait ? '（エサつき）' : ''}</div><button class="btn big primary big-act" id="fishBtn">${icon('hand', 20)} 引く</button><button class="btn small" id="fishQuit" style="margin-top:8px">${icon('close', 16)} やめる</button>`;
  document.getElementById('fishBtn').onclick = () => fishPress();
  document.getElementById('fishQuit').onclick = () => endActivity();
}
function fishPress() {
  if (act.mode !== 'fish') return;
  if (act.phase === 'wait') { document.getElementById('bob').textContent = 'まだかかっていません。ウキが沈んだら引こう'; act.wait += 1.5; sfx('click'); return; }
  if (act.phase === 'bite') { startReel(); return; }
  if (act.phase === 'reel') reelPress();
}
function startReel() {
  act.phase = 'reel'; act.hits = 0; act.miss = 0; act.cur = 0; act.dir = 1;
  act.fish = GM.rollFish(act.spot.wk);
  const hard = Math.min(0.85, 0.3 + (act.fish.sell || 0) / 6000);
  act.zoneW = 0.32 - hard * 0.18; act.zone = Math.random() * (1 - act.zoneW); act.spd = 0.9 + hard * 1.2; act.need = act.fish.junk ? 1 : 3;
  ui().querySelector('h3').innerHTML = `${icon('fish', 22)} かかった！タイミングよく引こう`;
  document.getElementById('bob').innerHTML = `<div class="reel"><div class="zone" id="rz"></div><div class="cursor" id="rc"></div></div><div>あと <b id="rn">${act.need}</b> 回　・　ミス <b id="rm">0</b>/3</div>`;
  sfx('bite');
}
function reelPress() {
  const inZone = act.cur >= act.zone && act.cur <= act.zone + act.zoneW;
  if (inZone) { act.hits++; sfx('click'); act.zone = Math.random() * (1 - act.zoneW); api.vibrate(30); }
  else { act.miss++; sfx('error'); }
  document.getElementById('rn').textContent = Math.max(0, act.need - act.hits);
  document.getElementById('rm').textContent = act.miss;
  if (act.hits >= act.need) catchFish();
  else if (act.miss >= 3) { api.toast('逃げられちゃった…', 'bad', 'fish'); restartWait(); }
}
function restartWait() {
  act.phase = 'wait'; act.wait = 3 + Math.random() * 8;
  ui().querySelector('h3').innerHTML = `${icon('rod', 22)} 釣りをしています`;
  document.getElementById('bob').textContent = 'もう一度ウキを見ていてね…';
}
function catchFish() {
  const f = act.fish;
  GM.give('f_' + f.id);
  const first = GM.logCatch('fishLog', f.id, f.size);
  sfx('catch');
  api.toast(`${f.n}${f.size ? `（${f.size}cm）` : ''} を釣った！ 売値の目安 ${GM.yen(f.sell)}${first ? '　図鑑に登録' : ''}`, 'gold', 'fish');
  if (GM.achieve('fish1', 'はじめての釣り')) api.toast('実績：はじめての釣り', 'gold', 'trophy');
  if (f.id === 'maguro' && GM.achieve('maguro', '伝説のマグロ')) api.toast('実績：伝説のマグロ！', 'gold', 'trophy');
  S.stats.mood = Math.min(100, S.stats.mood + 3);
  restartWait();
}
// ---------- 潮干狩り ----------
export function startClam() {
  act.mode = 'clam'; act.digging = 0;
  ui().classList.remove('hidden');
  const tool = GM.has('shovel') ? 'スコップ' : '熊手';
  ui().innerHTML = `<h3>${icon('shell', 22)} 潮干狩り（${tool}）</h3><div class="bobber" id="clamMsg">砂をほって貝をさがそう</div><div class="prog"><i id="clamProg"></i></div><button class="btn big primary big-act" id="digBtn">${icon('shovel', 20)} ほる</button><button class="btn small" id="clamQuit" style="margin-top:8px">${icon('close', 16)} やめる</button>`;
  document.getElementById('digBtn').onclick = () => { if (act.digging > 0) return; act.digging = 1.1; sfx('dig'); api.playerAnim('dig'); };
  document.getElementById('clamQuit').onclick = () => endActivity();
}
function finishDig() {
  const n = GM.has('shovel') ? 1 + Math.floor(Math.random() * 3) : 1;
  const got = [];
  for (let k = 0; k < n; k++) { if (Math.random() < 0.7) { const c = GM.rollClam(); GM.give('c_' + c.id); GM.logCatch('clamLog', c.id); got.push(c.n); } }
  const msg = got.length ? `${got.join('・')} が見つかった！` : '何も見つからなかった…';
  document.getElementById('clamMsg').textContent = msg;
  if (got.length) { sfx('coin'); if (GM.achieve('clam1', 'はじめての潮干狩り')) api.toast('実績：はじめての潮干狩り', 'gold', 'trophy'); }
  S.stats.hyg = Math.max(0, S.stats.hyg - 1.5);
}
// ---------- 虫 ----------
const bugs = [];
const bugGeo = {};
function bugMesh(b) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.4, metalness: 0.2 });
  if (b.k === 'butterfly' || b.k === 'dragonfly') {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, b.k === 'dragonfly' ? 0.18 : 0.08, 4, 6), new THREE.MeshStandardMaterial({ color: 0x222222 })); body.rotation.x = Math.PI / 2; g.add(body);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(b.k === 'dragonfly' ? 0.09 : 0.08, 10), new THREE.MeshStandardMaterial({ color: b.k === 'dragonfly' ? 0xddeeff : b.col, side: THREE.DoubleSide, transparent: true, opacity: b.k === 'dragonfly' ? 0.5 : 0.95 })); w.scale.set(b.k === 'dragonfly' ? 1.8 : 1, b.k === 'dragonfly' ? 0.4 : 1, 1); w.position.x = s * 0.07; w.rotation.x = -Math.PI / 2; w.userData.wing = s; g.add(w); }
  } else if (b.k === 'firefly') {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd8ff6a })); g.add(l); g.userData.glow = l;
  } else {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), m); body.scale.set(1, 0.6, 1.4); g.add(body);
    if (b.k === 'beetle') { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.09, 6), m); horn.position.set(0, 0.04, 0.09); horn.rotation.x = 0.9; g.add(horn); }
    if (b.k === 'stag') for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.08), m); j.position.set(s * 0.025, 0, 0.1); j.rotation.y = -s * 0.3; g.add(j); }
    if (b.k === 'ladybug') for (let k = 0; k < 4; k++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 })); d.position.set((k % 2 - 0.5) * 0.05, 0.035, (Math.floor(k / 2) - 0.5) * 0.06); g.add(d); }
    if (b.k === 'cicada' || b.k === 'grasshopper' || b.k === 'mantis') for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.14), new THREE.MeshStandardMaterial({ color: b.k === 'cicada' ? 0xccddcc : b.col, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); w.rotation.x = -Math.PI / 2; w.position.set(s * 0.03, 0.03, -0.02); g.add(w); }
  }
  // 見つけやすいようにキラキラ
  const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); sp.position.y = 0.35; sp.userData.spark = true; g.add(sp);
  g.scale.setScalar(1.6);
  return g;
}
let bugTimer = 0;
export function updateBugs(dt, px, pz, t) {
  bugTimer -= dt;
  if (bugTimer <= 0) {
    bugTimer = 2;
    for (let k = bugs.length - 1; k >= 0; k--) if (Math.hypot(bugs[k].x - px, bugs[k].z - pz) > 70) { scene.remove(bugs[k].m); bugs.splice(k, 1); }
    if (bugs.length < 5) {
      const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 30;
      const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      const zone = G.bugZone(x, z);
      if (zone && !G.roadAt(x, z) && !G.blockedWater(x, z)) {
        const b = GM.rollBug(zone);
        if (b) { const m = bugMesh(b); const y = b.k === 'butterfly' || b.k === 'dragonfly' || b.k === 'firefly' ? 1.2 + Math.random() : (b.z === 'forest' ? 1.0 + Math.random() * 0.8 : 0.15); m.position.set(x, y, z); scene.add(m); bugs.push({ b, m, x, z, y, ph: Math.random() * 6, fly: y > 0.5 && (b.k === 'butterfly' || b.k === 'dragonfly' || b.k === 'firefly') }); }
      }
    }
  }
  for (const bg of bugs) {
    bg.ph += dt;
    if (bg.fly) { bg.m.position.x = bg.x + Math.sin(bg.ph * 0.7) * 1.5; bg.m.position.z = bg.z + Math.cos(bg.ph * 0.5) * 1.5; bg.m.position.y = bg.y + Math.sin(bg.ph * 2.3) * 0.3; bg.m.rotation.y = bg.ph * 0.7; }
    bg.m.children.forEach(c => { if (c.userData.wing) c.rotation.y = c.userData.wing * Math.sin(bg.ph * 25) * 0.8; if (c.userData.spark) { c.rotation.y += dt * 3; c.material.opacity = 0.5 + Math.sin(bg.ph * 4) * 0.4; } });
    if (bg.m.userData.glow) bg.m.userData.glow.material.color.setScalar(0.4 + Math.abs(Math.sin(bg.ph * 2)) * 0.6);
  }
}
export function nearestBug(px, pz) {
  let best = null, bd = 3;
  for (const bg of bugs) { const d = Math.hypot(bg.m.position.x - px, bg.m.position.z - pz); if (d < bd) { bd = d; best = bg; } }
  return best;
}
export function catchBug(bg) {
  scene.remove(bg.m); bugs.splice(bugs.indexOf(bg), 1);
  GM.give('b_' + bg.b.id); const first = GM.logCatch('bugLog', bg.b.id);
  sfx('catch'); api.playerAnim('net');
  api.toast(`${bg.b.n} を捕まえた！ 売値の目安 ${GM.yen(bg.b.sell)}${first ? '　図鑑に登録' : ''}`, 'gold', 'bug');
  if (GM.achieve('bug1', 'はじめての虫取り')) api.toast('実績：はじめての虫取り', 'gold', 'trophy');
  S.stats.mood = Math.min(100, S.stats.mood + 2);
}
// ---------- 森の幸（地面に生える） ----------
export const forage = [];
function forageMesh(f) {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (f.k === 'mush') {
    for (let k = 0; k < 3; k++) { const s = 0.7 + k * 0.25, dx = (k - 1) * 0.12, dz = (k % 2) * 0.1;
      add(new THREE.CylinderGeometry(0.025 * s, 0.035 * s, 0.12 * s, 8), M(f.id === 'enoki' ? 0xf4f0e0 : 0xf2ead8), dx, 0.06 * s, dz);
      const cap = add(new THREE.SphereGeometry(f.id === 'enoki' ? 0.03 : 0.09 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(f.col), dx, 0.11 * s, dz); cap.scale.y = 0.7;
      if (f.poison) for (let d = 0; d < 4; d++) add(new THREE.SphereGeometry(0.012, 5, 4), M(0xffffff), dx + Math.cos(d * 1.6) * 0.05 * s, 0.15 * s, dz + Math.sin(d * 1.6) * 0.05 * s); }
  } else if (f.k === 'berry' || f.k === 'fruit') {
    add(new THREE.SphereGeometry(0.22, 8, 6), M(0x3f7a35, { flatShading: true }), 0, 0.15, 0).scale.y = 0.6;
    for (let k = 0; k < (f.k === 'fruit' ? 2 : 7); k++) add(new THREE.SphereGeometry(f.k === 'fruit' ? 0.06 : 0.035, 8, 6), M(f.col), Math.cos(k * 2.4) * 0.15, 0.2 + (k % 3) * 0.04, Math.sin(k * 2.4) * 0.15).scale.y = f.k === 'fruit' ? 1.6 : 1;
  } else if (f.k === 'nut') {
    for (let k = 0; k < 3; k++) add(new THREE.IcosahedronGeometry(f.id === 'kuri' ? 0.06 : 0.03, 0), M(f.id === 'kuri' ? 0x6a8a3a : f.col, { flatShading: true }), (k - 1) * 0.1, 0.04, (k % 2) * 0.08);
  } else {
    for (let k = 0; k < 4; k++) { const c = add(new THREE.ConeGeometry(0.04, f.id === 'takenoko' ? 0.3 : 0.18, 6), M(f.col, { flatShading: true }), (k - 1.5) * 0.07, f.id === 'takenoko' ? 0.15 : 0.09, (k % 2) * 0.06); }
  }
  const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.8 })); sp.position.y = 0.55; sp.userData.spark = true; g.add(sp);
  g.scale.setScalar(1.5);
  return g;
}
let forTimer = 0;
export function updateForage(dt, px, pz) {
  forTimer -= dt;
  if (forTimer <= 0) {
    forTimer = 2.5;
    for (let k = forage.length - 1; k >= 0; k--) if (Math.hypot(forage[k].x - px, forage[k].z - pz) > 80) { scene.remove(forage[k].m); forage.splice(k, 1); }
    if (forage.length < 6) {
      const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * 35;
      const x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      const bz = G.bugZone(x, z), zone = bz === 'river' ? 'field' : bz;
      if (zone && !G.roadAt(x, z) && !G.blockedWater(x, z)) { const f = GM.rollForage(zone); if (f) { const m = forageMesh(f); m.position.set(x, 0.05, z); scene.add(m); forage.push({ f, m, x, z }); } }
    }
  }
  for (const it of forage) it.m.children.forEach(c => { if (c.userData.spark) { c.rotation.y += dt * 2.5; c.position.y = 0.55 + Math.sin(performance.now() / 400) * 0.05; } });
}
export function nearestForage(px, pz) { let best = null, bd = 2.4; for (const it of forage) { const d = Math.hypot(it.x - px, it.z - pz); if (d < bd) { bd = d; best = it; } } return best; }
export function pickForage(it) {
  scene.remove(it.m); forage.splice(forage.indexOf(it), 1);
  GM.give('g_' + it.f.id); GM.emit('catch', { kind: 'forage', id: it.f.id }); sfx('catch'); api.playerAnim('dig');
  api.toast(`${it.f.n} をひろった！${it.f.poison ? '（毒キノコ！食べちゃダメ）' : it.f.eat ? '（そのまま食べられる）' : it.f.grill ? '（焼くと食べられる）' : ''}　売値の目安 ${GM.yen(it.f.sell)}`, it.f.sell >= 1000 ? 'gold' : 'good', it.f.k === 'mush' ? 'leaf' : 'apple');
  if (it.f.id === 'matsutake' && GM.achieve('matsutake', 'マツタケ発見')) api.toast('実績：マツタケ発見！', 'gold', 'trophy');
}
export function clearBugs() { for (const b of bugs) scene.remove(b.m); bugs.length = 0; }

// ---------- 畑 ----------
let fieldGroup = null;
export const TILE = 2.6;
export function fieldTiles() {
  if (!S.field) return [];
  const { x, z } = S.field.loc;
  return S.field.tiles.map((t, i) => ({ t, i, x: x + ((i % 3) - 1) * TILE, z: z + (Math.floor(i / 3) - 1) * TILE }));
}
export function rebuildField() {
  if (fieldGroup) { scene.remove(fieldGroup); fieldGroup = null; }
  if (!S.field) return;
  fieldGroup = new THREE.Group();
  const soil = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 1 }), dry = new THREE.MeshStandardMaterial({ color: 0x9a7a5a, roughness: 1 }), wet = new THREE.MeshStandardMaterial({ color: 0x4a321e, roughness: 0.9 });
  const fence = new THREE.MeshStandardMaterial({ color: 0x9a7a5a });
  const { x, z } = S.field.loc;
  const base = new THREE.Mesh(new THREE.BoxGeometry(TILE * 3 + 1, 0.12, TILE * 3 + 1), dry); base.position.set(x, 0.12, z); fieldGroup.add(base);
  for (const s of [-1, 1]) { const f1 = new THREE.Mesh(new THREE.BoxGeometry(TILE * 3 + 1.4, 0.5, 0.08), fence); f1.position.set(x, 0.35, z + s * (TILE * 1.5 + 0.7)); fieldGroup.add(f1); const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, TILE * 3 + 1.4), fence); f2.position.set(x + s * (TILE * 1.5 + 0.7), 0.35, z); fieldGroup.add(f2); }
  for (const { t, x: tx, z: tz } of fieldTiles()) {
    if (t.tilled) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(TILE - 0.3, 0.1, TILE - 0.3), t.watered ? wet : soil); m.position.set(tx, 0.22, tz); fieldGroup.add(m);
      for (let r = 0; r < 3; r++) { const ridge = new THREE.Mesh(new THREE.BoxGeometry(TILE - 0.4, 0.08, 0.25), t.watered ? wet : soil); ridge.position.set(tx, 0.3, tz - 0.75 + r * 0.75); fieldGroup.add(ridge); }
    }
    if (t.crop) {
      const c = CROPS[t.crop], pr = Math.min(1, (t.grow || 0) / c.days), ripe = pr >= 1;
      for (let k = 0; k < 6; k++) {
        const px = tx - 0.8 + (k % 3) * 0.8, pz = tz - 0.4 + Math.floor(k / 3) * 0.8;
        const h = 0.1 + pr * 0.6;
        const stem = new THREE.Mesh(new THREE.ConeGeometry(0.12 + pr * 0.18, h, 6), new THREE.MeshStandardMaterial({ color: 0x4f9a3a, flatShading: true })); stem.position.set(px, 0.3 + h / 2, pz); fieldGroup.add(stem);
        if (ripe) { const fr = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ color: c.color })); fr.position.set(px + 0.06, 0.3 + h * 0.7, pz + 0.05); fieldGroup.add(fr); }
      }
      if (ripe) { const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), new THREE.MeshBasicMaterial({ color: 0xffe36a })); sp.position.set(tx, 1.4, tz); sp.userData.spark = true; fieldGroup.add(sp); }
    }
  }
  scene.add(fieldGroup);
}
export function animateField(dt) { if (fieldGroup) fieldGroup.children.forEach(c => { if (c.userData.spark) c.rotation.y += dt * 2; }); }
export function nearestTile(px, pz) {
  let best = null, bd = 1.9;
  for (const tt of fieldTiles()) { const d = Math.hypot(tt.x - px, tt.z - pz); if (d < bd) { bd = d; best = tt; } }
  return best;
}
// タイルに対してできること
export function tileAction(tt) {
  const t = tt.t;
  if (!t.tilled) return { label: 'たがやす（クワ）', need: 'hoe', fn: () => { t.tilled = true; sfx('dig'); api.playerAnim('dig'); rebuildField(); } };
  if (!t.crop) return { label: '種をまく', need: 'seed', fn: () => api.chooseSeed(tt) };
  if (GM.cropReady(t)) return { label: '収穫する', fn: () => harvest(tt) };
  if (!t.watered) return { label: '水をあげる（じょうろ）', need: 'can', fn: () => { t.watered = true; sfx('water'); rebuildField(); } };
  if (!t.fert && GM.has('fertilizer')) return { label: '肥料をあげる', fn: () => { GM.take('fertilizer'); t.fert = true; sfx('click'); api.toast('肥料をあげました。成長が早くなります', 'good', 'sprout'); } };
  const c = CROPS[t.crop];
  return { label: `${c.n}：あと${Math.max(0, Math.ceil(c.days - (t.grow || 0)))}日（今日は水やり済み）`, info: true };
}
export function plant(tt, seedId) {
  if (!GM.take(seedId)) return;
  tt.t.crop = seedId; tt.t.grow = 0; tt.t.watered = false; tt.t.fert = false;
  sfx('click'); rebuildField();
  api.toast(`${CROPS[seedId].n}の種をまきました。毎日水をあげよう`, 'good', 'seed');
}
function harvest(tt) {
  const c = CROPS[tt.t.crop], id = tt.t.crop.replace('_s', '_c');
  GM.give(id, c.yield); GM.logCatch('cropLog', tt.t.crop);
  sfx('catch');
  api.toast(`${c.n} を ${c.yield}こ 収穫しました！`, 'gold', 'sprout');
  if (GM.achieve('farm1', 'はじめての収穫')) api.toast('実績：はじめての収穫', 'gold', 'trophy');
  Object.assign(tt.t, { crop: null, grow: 0, watered: false, fert: false, tilled: false });
  rebuildField();
}

// ---------- 共通 ----------
export function updateActivity(dt, player) {
  if (act.mode === 'fish' && bobber) {
    const t = performance.now() / 1000;
    if (act.phase === 'wait') { act.wait -= dt; bobber.position.y = -0.45 + Math.sin(t * 2) * 0.03; if (act.wait <= 0) { act.phase = 'bite'; act.biteT = 1.6; sfx('bite'); api.vibrate(80); const b = document.getElementById('bob'); b.textContent = 'ウキが沈んだ！今だ！'; b.classList.add('bite'); } }
    else if (act.phase === 'bite') { act.biteT -= dt; bobber.position.y = -0.65 + Math.sin(t * 25) * 0.06; if (act.biteT <= 0) { const b = document.getElementById('bob'); b.classList.remove('bite'); api.toast('エサだけとられた…', 'bad', 'fish'); restartWait(); } }
    else if (act.phase === 'reel') {
      act.cur += act.dir * act.spd * dt; if (act.cur > 1) { act.cur = 1; act.dir = -1; } if (act.cur < 0) { act.cur = 0; act.dir = 1; }
      const rz = document.getElementById('rz'), rc = document.getElementById('rc');
      if (rz) { rz.style.left = act.zone * 100 + '%'; rz.style.width = act.zoneW * 100 + '%'; rc.style.left = `calc(${act.cur * 100}% - 3px)`; }
      bobber.position.y = -0.6 + Math.sin(t * 12) * 0.08;
      bobber.position.x += (player.x - bobber.position.x) * dt * 0.05; bobber.position.z += (player.z - bobber.position.z) * dt * 0.05;
    }
    if (document.getElementById('bob') && act.phase !== 'bite') document.getElementById('bob').classList.remove('bite');
    const tip = new THREE.Vector3(player.x + Math.sin(player.h) * 1.4, 2.2, player.z + Math.cos(player.h) * 1.4);
    line.geometry.setFromPoints([tip, bobber.position.clone()]);
  }
  if (act.mode === 'clam' && act.digging > 0) {
    act.digging -= dt; const p = document.getElementById('clamProg'); if (p) p.style.width = (1 - act.digging / 1.1) * 100 + '%';
    if (act.digging <= 0) finishDig();
  }
}
export function activityPress() { if (act.mode === 'fish') fishPress(); else if (act.mode === 'clam') document.getElementById('digBtn')?.click(); }
export function endActivity() {
  if (bobber) { scene.remove(bobber); scene.remove(line); }
  act.mode = null; ui().classList.add('hidden'); ui().innerHTML = '';
}
