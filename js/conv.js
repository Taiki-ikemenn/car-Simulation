// 便利機能：ワープ・ピン・最近行った場所・アラーム・おしらせ・はじめての人ガイド・セーブ枠
import * as GM from './game.js';
import * as G from './worldgen.js';
import { feat } from './progress.js';

const S = () => GM.S;
let notify = () => {}, sfx = () => {};
export function initConv(o) { notify = o.notify || notify; sfx = o.sfx || sfx; }

// ---------- お気に入りピン ----------
export function pins() { return S().pins ||= []; }
export function addPin(x, z, n) { const p = pins(); p.unshift({ x: Math.round(x), z: Math.round(z), n: (n || 'ピン').slice(0, 16), at: GM.dateOf().day }); if (p.length > 20) p.length = 20; }
export function removePin(i) { pins().splice(i, 1); }

// ---------- 最近行った場所 ----------
export function recent() { return S().recent ||= []; }
let recT = 0;
export function trackRecent(dt, x, z, indoor) {
  recT += dt; if (recT < 4 || indoor) return; recT = 0;
  const n = G.areaName(x, z); if (!n || n.includes('（海）')) return;
  const r = recent(); if (r[0] && r[0].n === n) { r[0].x = Math.round(x); r[0].z = Math.round(z); return; }
  const i = r.findIndex(q => q.n === n); if (i >= 0) r.splice(i, 1);
  r.unshift({ n, x: Math.round(x), z: Math.round(z) }); if (r.length > 12) r.length = 12;
}

// ---------- ワープ（ファストトラベル） ----------
export const WARP_FEE = 300;

// ---------- アラーム（ゲームの時間） ----------
export function alarms() { return S().alarms ||= []; }
let lastMin = null, onAlarm = () => {};
export function setOnAlarm(f) { onAlarm = f; }
function checkAlarms() {
  const d = GM.dateOf(), m = d.h * 60 + d.mi;
  if (lastMin === null) { lastMin = m; return; }
  if (m === lastMin) return;
  const passed = (a) => { const t = a.h * 60 + a.m; return lastMin < m ? t > lastMin && t <= m : t > lastMin || t <= m; };
  for (const a of alarms()) if (a.on && passed(a)) { sfx('bell'); onAlarm(a); if (a.once) a.on = false; }
  lastMin = m;
}

// ---------- おしらせ（通知のまとめ） ----------
export const notes = [];
export function logNote(msg, type, ic) {
  if (!msg) return; const d = GM.S ? GM.dateOf() : null;
  if (notes[0] && notes[0].msg === msg) { notes[0].n = (notes[0].n || 1) + 1; return; }
  notes.unshift({ msg, type, ic, t: d ? `${d.mo}/${d.d} ${String(d.h).padStart(2, '0')}:${String(d.mi).padStart(2, '0')}` : '' }); if (notes.length > 80) notes.length = 80;
}

// ---------- はじめての人ガイド ----------
export const GUIDE = [
  { id: 'walk', n: '100m歩いてみる', hint: 'スティックやWASDで歩こう' },
  { id: 'watch', n: 'スマートウォッチをひらく', hint: '画面下の時計をタップ' },
  { id: 'fish', n: '魚を1匹つる', hint: '川や海の近くで「釣りをする」' },
  { id: 'sell', n: 'お店でものを売る', hint: '魚は魚市場や釣具店で売れる' },
  { id: 'eat', n: '何か食べる', hint: 'もちもの → 食べる' },
  { id: 'buy', n: 'お店で買い物する', hint: 'コンビニやスーパーに入ってレジへ' },
  { id: 'drive', n: '車で1km走る', hint: 'テントのとなりの車で「乗る」' },
  { id: 'nav', n: 'ナビをつかう', hint: 'マップで場所をえらんで「ナビ」' },
  { id: 'job', n: 'バイトを1回する', hint: 'お店の「従業員用ドア」から' },
  { id: 'sleep', n: 'ねむる', hint: 'テントや家のベッド・寝袋で' },
];
export function guide() { return S().guide ||= { done: {}, finished: false }; }
export function guideNext() { const g = guide(); if (g.finished || !feat('guide')) return null; return GUIDE.find(s => !g.done[s.id]) || null; }
export function guideMark(id) {
  const g = guide(); if (g.done[id] || g.finished) return;
  if (!GUIDE.find(s => s.id === id)) return;
  g.done[id] = true; GM.addMoney(300, 'はじめてガイド');
  const s = GUIDE.find(q => q.id === id); notify(`ガイドクリア：「${s.n}」 +300円`, 'good', 'check');
  if (GUIDE.every(q => g.done[q.id])) { g.finished = true; GM.addMoney(5000, 'はじめてガイドぜんぶクリア'); notify('はじめてガイドをぜんぶクリア！ ごほうび 5,000円', 'gold', 'trophy'); sfx('fanfare'); }
}
let walkAcc = 0, driveAcc = 0;
GM.onEvent((ev, d) => {
  if (!GM.S || guide().finished) return;
  if (ev === 'move') { if (d.mode === 'walk') { walkAcc += d.d; if (walkAcc > 100) guideMark('walk'); } else { driveAcc += d.d; if (driveAcc > 1000) guideMark('drive'); } }
  if (ev === 'catch' && d.kind === 'fish') guideMark('fish');
  if (ev === 'sell') guideMark('sell');
  if (ev === 'eat' || ev === 'cook') guideMark('eat');
  if (ev === 'buy') guideMark('buy');
  if (ev === 'job') guideMark('job');
  if (ev === 'sleep') guideMark('sleep');
});

// ---------- セーブ枠 ----------
const SLOT_KEY = (i) => `carsim_slot_${i}`;
export function slotInfo(i) { try { const s = localStorage.getItem(SLOT_KEY(i)); if (!s) return null; const d = JSON.parse(s); return { name: d.profileName, money: d.money, day: GM.dateOf(d.min || 0).day, at: d._slotAt }; } catch { return null; } }
export function saveSlot(i, data) { try { localStorage.setItem(SLOT_KEY(i), JSON.stringify({ ...data, _slotAt: Date.now() })); return true; } catch { return false; } }
export function loadSlot(i) { try { return JSON.parse(localStorage.getItem(SLOT_KEY(i))); } catch { return null; } }

export function tick(dt, x, z, indoor) { checkAlarms(); trackRecent(dt, x, z, indoor); }
