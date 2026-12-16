// プラグイン：スクラッチのようなブロックで、ゲームに機能を足せる
// 設定 →「プラグイン」で 新規作成・ON/OFF・編集・複製・削除・書き出し/読み込み
import { S } from './game.js';
import * as GM from './game.js';
import * as G from './worldgen.js';
import * as AU from './audio.js';
import { icon } from './icons.js';
import { openPanel, closePanel, closeAll, toast, dialog, searchPlaces } from './ui.js';
import { ITEMS } from './data.js';

let api = null;
export function init(a) { api = a; if (!S.plugins) S.plugins = []; S.plugins.forEach(p => { if (p.on) startPlugin(p); }); }

// ---------- ブロックの一覧 ----------
// 引数：n=数・式 / t=文字（{変数}が使える）/ c=条件式 / s=えらぶ / v=変数 / k=キー / L=長い文字
const CATS = [
  ['ev', 'イベント', '#e6a020'], ['ctl', '制御', '#e8862a'], ['var', '変数', '#ff7a1a'], ['op', '計算・調べる', '#40b860'],
  ['me', 'プレイヤー・移動', '#4c97ff'], ['car', '車・運転', '#0fa880'], ['money', 'お金・もちもの', '#c858c8'],
  ['time', '時間・のりもの', '#3aa6d0'], ['ui', '画面・音', '#8a5cf0'], ['adv', '上級（JavaScript）', '#5a6070'],
];
const KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map(c => [c, c]).concat([['Space', 'スペース'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowLeft', '←'], ['ArrowRight', '→'], ['Enter', 'Enter']]);
const SFX = ['coin', 'bell', 'horn', 'level', 'click', 'error', 'beep', 'boom', 'door', 'switch', 'stamp', 'shutter', 'splash', 'catch'];
const B = {
  // イベント（ハット）
  h_start: { cat: 'ev', hat: 1, text: 'プラグインがONになったとき' },
  h_every: { cat: 'ev', hat: 1, text: '%n 秒ごと', a: { n: 5 } },
  h_key: { cat: 'ev', hat: 1, text: '%k キーが押されたとき', a: { k: 'Space' } },
  h_btn: { cat: 'ev', hat: 1, text: 'ボタン %t が押されたとき', a: { t: 'ボタン' } },
  h_enter: { cat: 'ev', hat: 1, text: '車に乗ったとき' },
  h_exit: { cat: 'ev', hat: 1, text: '車から降りたとき' },
  h_hw: { cat: 'ev', hat: 1, text: '高速道路に乗ったとき' },
  h_time: { cat: 'ev', hat: 1, text: 'ゲームの時刻が %h 時 %m 分になったとき', a: { h: 7, m: 0 } },
  h_cond: { cat: 'ev', hat: 1, text: '%c になったとき', a: { c: '{スピード} > 100' } },
  h_msg: { cat: 'ev', hat: 1, text: 'メッセージ %t を受け取ったとき', a: { t: 'メッセージ1' } },
  // 制御
  wait: { cat: 'ctl', text: '%n 秒待つ', a: { n: 1 } },
  repeat: { cat: 'ctl', c: 1, text: '%n 回くりかえす', a: { n: 10 } },
  forever: { cat: 'ctl', c: 1, end: 1, text: 'ずっと' },
  if: { cat: 'ctl', c: 1, text: 'もし %c なら', a: { c: '{お金} > 1000' } },
  ifelse: { cat: 'ctl', c: 2, text: 'もし %c なら', text2: 'でなければ', a: { c: '{車に乗っている} = 1' } },
  waituntil: { cat: 'ctl', text: '%c まで待つ', a: { c: '{スピード} < 5' } },
  until: { cat: 'ctl', c: 1, text: '%c までくりかえす', a: { c: '{x} > 0' } },
  stop: { cat: 'ctl', end: 1, text: '%s を止める', a: { s: 'このスクリプト' }, opts: { s: ['このスクリプト', 'このプラグインの全部'] } },
  send: { cat: 'ctl', text: 'メッセージ %t を送る', a: { t: 'メッセージ1' } },
  // 変数
  setv: { cat: 'var', text: '%v を %n にする', a: { v: '', n: 0 } },
  chv: { cat: 'var', text: '%v を %n ずつ変える', a: { v: '', n: 1 } },
  setvt: { cat: 'var', text: '%v を 文字 %t にする', a: { v: '', t: 'こんにちは' } },
  showv: { cat: 'var', text: '%v をお知らせで見せる', a: { v: '' } },
  // 計算・調べる（結果を変数に入れる）
  calc: { cat: 'op', text: '%v = %n（計算した答えを入れる）', a: { v: '', n: '1 + 2 * 3' } },
  rand: { cat: 'op', text: '%v に %n から %n2 までの乱数を入れる', a: { v: '', n: 1, n2: 10 } },
  sense: { cat: 'op', text: '%v に %s を入れる', a: { v: '', s: 'スピード' }, opts: { s: () => Object.keys(SENSE) } },
  // プレイヤー・移動
  warp: { cat: 'me', text: 'x %n z %n2 へワープ', a: { n: 0, n2: 0 } },
  warpq: { cat: 'me', text: '%t をさがしてワープ', a: { t: 'コンビニ' } },
  fwd: { cat: 'me', text: '前へ %n m 進む', a: { n: 10 } },
  turn: { cat: 'me', text: '向きを %n 度まわす', a: { n: 90 } },
  nav: { cat: 'me', text: '%t へナビをセット', a: { t: '駅' } },
  navxz: { cat: 'me', text: 'x %n z %n2 へナビをセット', a: { n: 0, n2: 0 } },
  navoff: { cat: 'me', text: 'ナビを消す' },
  view: { cat: 'me', text: '視点を %s にする', a: { s: '一人称' }, opts: { s: ['一人称', '三人称'] } },
  escape: { cat: 'me', text: '脱出する（中にいたら外へ）' },
  // 車・運転
  getin: { cat: 'car', text: '近くの自分の車に乗る' },
  getout: { cat: 'car', text: '車から降りる' },
  gear: { cat: 'car', text: 'ギアを %s にする', a: { s: 'D' }, opts: { s: ['P', 'R', 'D', 'S', 'L', 'B', 'M'] } },
  auto: { cat: 'car', text: '自動運転を %s', a: { s: 'ON' }, opts: { s: ['ON', 'OFF'] } },
  cruise: { cat: 'car', text: 'クルーズを %n km/h にする（0で切る）', a: { n: 60 } },
  carspd: { cat: 'car', text: '車のスピードを %n km/h にする', a: { n: 100 } },
  blink: { cat: 'car', text: 'ウインカーを %s', a: { s: '左' }, opts: { s: ['左', '右', 'ハザード', '消す'] } },
  lights: { cat: 'car', text: 'ライトを %s', a: { s: 'つける' }, opts: { s: ['つける', '消す'] } },
  horn: { cat: 'car', text: 'クラクションを鳴らす' },
  park: { cat: 'car', text: '自動駐車をはじめる' },
  etc: { cat: 'car', text: 'ETCカードを %s', a: { s: '挿入' }, opts: { s: ['挿入', 'ぬく'] } },
  fuel: { cat: 'car', text: 'ガソリン（電池）を満タンにする' },
  // お金・もちもの
  money: { cat: 'money', text: 'お金を %n 円ふやす（マイナスでへらす）', a: { n: 1000 } },
  give: { cat: 'money', text: '%t を %n こもらう', a: { t: 'おにぎり', n: 1 } },
  take: { cat: 'money', text: '%t を %n こ使う', a: { t: 'おにぎり', n: 1 } },
  stat: { cat: 'money', text: '%s を %n 変える', a: { s: '気分', n: 10 }, opts: { s: ['気分', 'おなか', 'ねむけ', 'せいけつ'] } },
  // 時間・のりもの
  ff: { cat: 'time', text: '時間を %n 分進める', a: { n: 60 } },
  rate: { cat: 'time', text: '時間の速さを %n 倍にする', a: { n: 1 } },
  train: { cat: 'time', text: '電車の最高速度を %n km/h にする', a: { n: 300 } },
  // 画面・音
  toast: { cat: 'ui', text: '%t とお知らせする', a: { t: 'こんにちは！' } },
  say: { cat: 'ui', text: '%t と %n 秒 大きく表示する', a: { t: 'スタート！', n: 2 } },
  ask: { cat: 'ui', text: '%t と聞いて、はい=1 いいえ=0 を %v に入れる', a: { t: 'つづける？', v: '' } },
  input: { cat: 'ui', text: '%t と質問して、答え（文字）を %v に入れる', a: { t: 'あなたの名前は？', v: '' } },
  sfx: { cat: 'ui', text: '効果音 %s を鳴らす', a: { s: 'coin' }, opts: { s: SFX } },
  btn: { cat: 'ui', text: '画面にボタン %t を出す', a: { t: 'ボタン' } },
  btnoff: { cat: 'ui', text: 'ボタン %t を消す', a: { t: 'ボタン' } },
  app: { cat: 'ui', text: 'アプリ %s を開く', a: { s: 'map' }, opts: { s: ['map', 'bag', 'recipe', 'escape', 'hwfare', 'warp', 'calc', 'timer', 'weather', 'bank'] } },
  // 上級
  js: { cat: 'adv', text: 'JavaScript を実行 %L', a: { L: "// game.S（データ）, game.api, vars（変数）が使えます\ngame.api.toast('JSから！');" } },
  jsv: { cat: 'adv', text: '%v = JavaScript の答え %L', a: { v: '', L: 'Math.round(Math.random() * 100)' } },
};
// 調べられるもの（式の中で {名前} で使える）
const SENSE = {
  'お金': () => S.money, 'スピード': () => Math.round(api.curVeh ? api.curVeh.speedKmh : (api.P.speed || 0) * 3.6),
  '時': () => GM.dateOf().h, '分': () => GM.dateOf().mi, '日': () => GM.dateOf().d, '月': () => GM.dateOf().mo,
  'x': () => Math.round(api.P.x), 'z': () => Math.round(api.P.z), '車に乗っている': () => api.curVeh ? 1 : 0,
  '高速': () => api.curVeh && api.curVeh.lvl === 'h' ? 1 : 0, 'ギア': () => api.curVeh ? api.curVeh.shift : '',
  '気分': () => Math.round(S.stats.mood), 'おなか': () => Math.round(S.stats.hunger), 'ねむけ': () => Math.round(S.stats.sleep),
  '場所': () => G.areaName(api.P.x, api.P.z).replace(/（.*）/, ''), '天気': () => ({ clear: '晴れ', sunny: '晴れ', cloudy: 'くもり', rain: '雨', snow: '雪', storm: '嵐' }[GM.weatherOf(GM.dateOf())] || GM.weatherOf(GM.dateOf())),
  '自動運転中': () => api.curVeh && api.curVeh.auto ? 1 : 0, '電車の最高速度': () => +(S.settings.trainSpeed || 250),
};

// ---------- 式（計算・条件） ----------
function tokenize(s) {
  const t = []; let i = 0; s = String(s);
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '{') { const j = s.indexOf('}', i); t.push(['id', s.slice(i + 1, j < 0 ? s.length : j)]); i = j < 0 ? s.length : j + 1; continue; }
    if (c === '"' || c === '「') { const e = c === '"' ? '"' : '」', j = s.indexOf(e, i + 1); t.push(['str', s.slice(i + 1, j < 0 ? s.length : j)]); i = j < 0 ? s.length : j + 1; continue; }
    const m = /^(\d+(\.\d+)?)/.exec(s.slice(i)); if (m) { t.push(['num', +m[1]]); i += m[1].length; continue; }
    const op = ['>=', '<=', '!=', '==', '≠', '≧', '≦', '=', '<', '>', '+', '-', '*', '/', '%', '(', ')', ',', '×', '÷'].find(o => s.startsWith(o, i));
    if (op) { t.push(['op', op]); i += op.length; continue; }
    const w = /^[A-Za-z_぀-ヿ一-鿿]+/.exec(s.slice(i)); if (w) { t.push(['w', w[0]]); i += w[0].length; continue; }
    throw new Error(`式がよめません：「${c}」`);
  }
  return t;
}
const FN = { random: (a, b) => Math.floor(a + Math.random() * (b - a + 1)), 乱数: (a, b) => Math.floor(a + Math.random() * (b - a + 1)), round: Math.round, 四捨五入: Math.round, floor: Math.floor, 切り捨て: Math.floor, abs: Math.abs, 絶対値: Math.abs, max: Math.max, min: Math.min, sqrt: Math.sqrt };
export function evalExpr(src, vars) {
  if (typeof src === 'number') return src;
  const t = tokenize(src); let p = 0;
  const peek = () => t[p], is = (k, v) => t[p] && t[p][0] === k && (v === undefined || (Array.isArray(v) ? v.includes(t[p][1]) : t[p][1] === v));
  const val = (name) => { if (vars && name in vars) return vars[name]; if (SENSE[name]) return SENSE[name](); throw new Error(`「${name}」という変数はありません`); };
  const prim = () => {
    if (is('num') || is('str')) return t[p++][1];
    if (is('id')) return val(t[p++][1]);
    if (is('op', '(')) { p++; const v = or(); if (is('op', ')')) p++; return v; }
    if (is('op', '-')) { p++; return -prim(); }
    if (is('w')) {
      const w = t[p++][1];
      if (w === 'true' || w === 'はい') return 1; if (w === 'false' || w === 'いいえ') return 0;
      if (is('op', '(') && FN[w]) { p++; const args = []; while (!is('op', ')') && p < t.length) { args.push(or()); if (is('op', ',')) p++; } p++; return FN[w](...args.map(Number)); }
      return val(w);
    }
    throw new Error('式のおわりがへんです');
  };
  const mul = () => { let v = prim(); while (is('op', ['*', '/', '%', '×', '÷'])) { const o = t[p++][1], r = prim(); v = o === '*' || o === '×' ? v * r : o === '%' ? v % r : v / r; } return v; };
  const add = () => { let v = mul(); while (is('op', ['+', '-'])) { const o = t[p++][1], r = mul(); v = o === '+' ? (typeof v === 'string' || typeof r === 'string' ? `${v}${r}` : v + r) : v - r; } return v; };
  const cmp = () => { let v = add(); while (is('op', ['>', '<', '>=', '<=', '=', '==', '!=', '≠', '≧', '≦'])) { const o = t[p++][1], r = add(); v = o === '>' ? v > r : o === '<' ? v < r : o === '>=' || o === '≧' ? v >= r : o === '<=' || o === '≦' ? v <= r : o === '!=' || o === '≠' ? v != r : v == r; v = v ? 1 : 0; } return v; };   // eslint-disable-line eqeqeq
  const not = () => { if (is('w', ['ではない', 'not'])) { p++; return not() ? 0 : 1; } let v = cmp(); if (is('w', 'ではない')) { p++; v = v ? 0 : 1; } return v; };
  const and = () => { let v = not(); while (is('w', ['かつ', 'and'])) { p++; const r = not(); v = v && r ? 1 : 0; } return v; };
  const or = () => { let v = and(); while (is('w', ['または', 'or'])) { p++; const r = and(); v = v || r ? 1 : 0; } return v; };
  const v = or(); if (p < t.length) throw new Error('式のおわりに よけいなものがあります'); return v;
}
const fillText = (s, vars) => String(s ?? '').replace(/\{([^}]+)\}/g, (_, n) => { try { return evalExpr(`{${n}}`, vars); } catch { return `{${n}}`; } });
const num = (x, vars) => { const v = evalExpr(x === '' || x == null ? 0 : x, vars); return Number(v) || 0; };

// ---------- 実行 ----------
const running = new Map();   // plugin id -> { p, vars, threads:Set, timers }
let frameWait = [], btnBar = null;
const nextFrame = () => new Promise(r => frameWait.push(r));
function startPlugin(p) {
  stopPlugin(p);
  const ctx = { p, vars: Object.fromEntries((p.vars || []).map(n => [n, 0])), threads: new Set(), every: new Map(), condWas: new Map(), lastMin: -1 };
  running.set(p.id, ctx);
  p.scripts.forEach((sc, i) => { if (sc.hat && sc.hat.type === 'h_start') runScript(ctx, sc, i); if (sc.hat && sc.hat.type === 'h_btn') addBtn(fillText(sc.hat.a.t, ctx.vars)); });
}
function stopPlugin(p) { const ctx = running.get(p.id); if (!ctx) return; ctx.threads.forEach(th => th.stop = true); running.delete(p.id); refreshBtns(); }
function runScript(ctx, sc, key) {
  for (const th of ctx.threads) if (th.key === key) th.stop = true;   // おなじスクリプトはやりなおし
  const th = { key, stop: false, ops: 0 }; ctx.threads.add(th);
  runList(ctx, th, sc.body).catch(e => { if (e !== STOP) { toast(`プラグイン「${ctx.p.name}」でエラー：${e.message || e}`, 'bad', 'warn'); console.warn(e); } }).finally(() => ctx.threads.delete(th));
}
const STOP = Symbol('stop');
async function runList(ctx, th, list) {
  for (const b of list || []) { if (th.stop) throw STOP; await runBlock(ctx, th, b); if (++th.ops % 400 === 0) await nextFrame(); }
}
const waitSec = async (th, sec) => { const end = performance.now() + sec * 1000; while (performance.now() < end) { if (th.stop) throw STOP; await nextFrame(); } };
const askDialog = (title, text, opts) => new Promise(res => dialog(title, text, opts.map(([n, v]) => [n, () => res(v)]), () => res(opts[opts.length - 1][1])));
async function runBlock(ctx, th, b) {
  const a = b.a || {}, V = ctx.vars, v = api.curVeh, P = api.plug;
  const N = (k) => num(a[k], V), T = (k) => fillText(a[k], V), C = (k) => !!evalExpr(a[k] || 0, V);
  switch (b.type) {
    case 'wait': return waitSec(th, N('n'));
    case 'repeat': { const n = N('n'); for (let i = 0; i < n; i++) { await runList(ctx, th, b.sub); await nextFrame(); } return; }
    case 'forever': for (;;) { await runList(ctx, th, b.sub); await nextFrame(); }
    case 'if': if (C('c')) await runList(ctx, th, b.sub); return;
    case 'ifelse': await runList(ctx, th, C('c') ? b.sub : b.sub2); return;
    case 'waituntil': while (!C('c')) { if (th.stop) throw STOP; await nextFrame(); } return;
    case 'until': while (!C('c')) { await runList(ctx, th, b.sub); await nextFrame(); } return;
    case 'stop': if (a.s === 'このプラグインの全部') ctx.threads.forEach(t => t.stop = true); th.stop = true; throw STOP;
    case 'send': emit('msg', T('t')); return;
    case 'setv': if (a.v) V[a.v] = evalExpr(a.n ?? 0, V); return;
    case 'chv': if (a.v) V[a.v] = (Number(V[a.v]) || 0) + N('n'); return;
    case 'setvt': if (a.v) V[a.v] = T('t'); return;
    case 'showv': toast(`${a.v} = ${V[a.v]}`, '', 'info'); return;
    case 'calc': if (a.v) V[a.v] = evalExpr(a.n ?? 0, V); return;
    case 'rand': if (a.v) { const lo = N('n'), hi = num(a.n2, V); V[a.v] = Math.floor(lo + Math.random() * (hi - lo + 1)); } return;
    case 'sense': if (a.v && SENSE[a.s]) V[a.v] = SENSE[a.s](); return;
    case 'warp': P.warpTo(N('n'), num(a.n2, V), 'プラグイン', 0); return waitSec(th, 1.2);
    case 'warpq': { const h = searchOne(T('t')); if (h) { P.warpTo(h.x, h.z, h.n, 0); return waitSec(th, 1.2); } toast(`「${T('t')}」が見つかりません`, 'bad', 'search'); return; }
    case 'fwd': { const d = N('n'); if (v) { v.place(v.x + Math.sin(v.h) * d, v.z + Math.cos(v.h) * d, v.h); } else { api.P.x += Math.sin(api.P.h) * d; api.P.z += Math.cos(api.P.h) * d; } return; }
    case 'turn': { const r = N('n') * Math.PI / 180; if (v) v.place(v.x, v.z, v.h + r); else api.P.h += r; return; }
    case 'nav': { const h = searchOne(T('t')); if (h) api.setNav(h.x, h.z, h.n); else toast(`「${T('t')}」が見つかりません`, 'bad', 'search'); return; }
    case 'navxz': api.setNav(N('n'), num(a.n2, V), 'プラグインの目的地'); return;
    case 'navoff': P.clearNav(); return;
    case 'view': if ((a.s === '一人称') !== !!P.isFP()) P.toggleFP(); return;
    case 'escape': api.escapeInside(); return;
    case 'getin': P.enterNearest(); return;
    case 'getout': P.exitCar(); return;
    case 'gear': if (v) P.setShift(a.s); return;
    case 'auto': if (v && (!!v.auto) !== (a.s === 'ON')) P.toggleAuto(); return;
    case 'cruise': if (v) v.cruise = N('n') / 3.6; return;
    case 'carspd': if (v) { const s = N('n') / 3.6; v.vf = s; v.vx = Math.sin(v.h) * s; v.vz = Math.cos(v.h) * s; } return;
    case 'blink': if (v) v.blinker = { 左: 'L', 右: 'R', ハザード: 'H', 消す: '' }[a.s]; return;
    case 'lights': if (v) { v.lightsOn = a.s === 'つける'; v._manual = true; } return;
    case 'horn': AU.sfx('horn'); return;
    case 'park': P.park(); return;
    case 'etc': if (v && (!!v.data.etc) !== (a.s === '挿入')) P.press('etcCard'); return;
    case 'fuel': if (v) P.refuel(); return;
    case 'money': GM.addMoney(N('n'), `プラグイン「${ctx.p.name}」`); return;
    case 'give': { const id = itemId(T('t')); if (id) GM.give(id, Math.max(1, N('n'))); else toast(`「${T('t')}」というアイテムはありません`, 'bad', 'bag'); return; }
    case 'take': { const id = itemId(T('t')); if (id) GM.take(id, Math.max(1, N('n'))); return; }
    case 'stat': { const k = { 気分: 'mood', おなか: 'hunger', ねむけ: 'sleep', せいけつ: 'hyg' }[a.s]; if (k) S.stats[k] = Math.max(0, Math.min(100, S.stats[k] + N('n'))); return; }
    case 'ff': P.fastForward(Math.max(0, N('n'))); return;
    case 'rate': S.timeRate.game = Math.max(0.05, N('n')) * (S.timeRate.real || 1); return;
    case 'train': S.settings.trainSpeed = Math.max(25, N('n')); return;
    case 'toast': toast(T('t'), '', 'sparkle'); return;
    case 'say': { bigText(T('t')); await waitSec(th, N('n')); bigText(''); return; }
    case 'ask': { const r = await askDialog(ctx.p.name, T('t'), [['はい', 1], ['いいえ', 0]]); if (a.v) V[a.v] = r; return; }
    case 'input': { const r = window.prompt(T('t')) ?? ''; if (a.v) V[a.v] = isNaN(+r) || r === '' ? r : +r; return; }
    case 'sfx': AU.sfx(a.s); return;
    case 'btn': addBtn(T('t')); return;
    case 'btnoff': removeBtn(T('t')); return;
    case 'app': { const UI = await import('./ui.js'); UI.openApp(a.s); return; }
    case 'js': { const f = new Function('game', 'vars', 'S', a.L || ''); const r = f(window.__game, V, S); if (r && r.then) await r; return; }
    case 'jsv': { const f = new Function('game', 'vars', 'S', `return (${a.L || 'undefined'});`); let r = f(window.__game, V, S); if (r && r.then) r = await r; if (a.v) V[a.v] = r; return; }
  }
}
function itemId(t) { t = String(t).trim(); const it = ITEMS || {}; if (it[t]) return t; for (const k in it) if (it[k].n === t) return k; return null; }
function searchOne(q) { const h = searchPlaces(q, api.P.x, api.P.z); return h[0] || null; }
let bigEl = null;
function bigText(t) { if (!bigEl) { bigEl = document.createElement('div'); bigEl.id = 'plugBig'; document.body.appendChild(bigEl); } bigEl.textContent = t; bigEl.classList.toggle('hidden', !t); }
// 画面のボタン
const btns = new Set();
function addBtn(label) { btns.add(label); refreshBtns(); }
function removeBtn(label) { btns.delete(label); refreshBtns(); }
function refreshBtns() {
  if (!btnBar) { btnBar = document.createElement('div'); btnBar.id = 'plugBar'; document.body.appendChild(btnBar); }
  // ONのプラグインの「ボタンが押されたとき」のボタンも出す
  const all = new Set(btns); for (const ctx of running.values()) for (const sc of ctx.p.scripts) if (sc.hat && sc.hat.type === 'h_btn') all.add(fillText(sc.hat.a.t, ctx.vars));
  if (!running.size) all.clear();
  btnBar.innerHTML = [...all].map(l => `<button data-pb="${esc(l)}">${esc(l)}</button>`).join('');
  btnBar.querySelectorAll('[data-pb]').forEach(e => e.onclick = (ev) => { ev.stopPropagation(); AU.sfx('click'); emit('btn', e.dataset.pb); });
}
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// イベントを送る
export function emit(type, arg) {
  for (const ctx of running.values()) ctx.p.scripts.forEach((sc, i) => {
    const h = sc.hat; if (!h) return;
    if (type === 'enter' && h.type === 'h_enter' || type === 'exit' && h.type === 'h_exit' || type === 'hw' && h.type === 'h_hw') runScript(ctx, sc, i);
    else if (type === 'key' && h.type === 'h_key' && h.a.k === arg) runScript(ctx, sc, i);
    else if (type === 'btn' && h.type === 'h_btn' && fillText(h.a.t, ctx.vars) === arg) runScript(ctx, sc, i);
    else if (type === 'msg' && h.type === 'h_msg' && fillText(h.a.t, ctx.vars) === arg) runScript(ctx, sc, i);
  });
}
// 毎フレーム
export function tick(dt) {
  const w = frameWait; frameWait = []; w.forEach(r => r());
  if (!running.size) return;
  const d = GM.dateOf();
  for (const ctx of running.values()) ctx.p.scripts.forEach((sc, i) => {
    const h = sc.hat; if (!h) return;
    try {
      if (h.type === 'h_every') { const t = (ctx.every.get(i) || 0) + dt, n = Math.max(0.1, num(h.a.n, ctx.vars)); if (t >= n) { ctx.every.set(i, t - n); runScript(ctx, sc, i); } else ctx.every.set(i, t); }
      else if (h.type === 'h_time') { const k = d.h * 60 + d.mi; if (k !== ctx.lastMin && d.h === num(h.a.h, ctx.vars) && d.mi === num(h.a.m, ctx.vars)) runScript(ctx, sc, i); }
      else if (h.type === 'h_cond') { const now = !!evalExpr(h.a.c || 0, ctx.vars), was = ctx.condWas.get(i); if (now && !was) runScript(ctx, sc, i); ctx.condWas.set(i, now); }
    } catch (e) { /* 式がまちがっているときは何もしない */ }
  });
  for (const ctx of running.values()) ctx.lastMin = d.h * 60 + d.mi;
}
document.addEventListener('keydown', (e) => {
  if (!running.size || e.repeat || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
  const k = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5) : e.code;
  emit('key', k);
});

// ---------- 設定 →「プラグイン」の一覧 ----------
const uid = () => 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
export function renderPluginList(b) {
  const L = S.plugins ||= [];
  b.innerHTML = `<div class="note">${icon('layers', 16)} スクラッチのようにブロックを組み合わせて、ゲームに自分の機能を足せます。ONにするとすぐ動きます（セーブにも入ります）。</div>
    <div style="display:flex;gap:8px;margin:10px 0"><button class="btn primary big" id="plNew">${icon('plus', 18)} プラグインを新規作成</button><button class="btn" id="plImp">${icon('download', 16)} 読み込み</button></div>
    <div class="list">${L.length ? L.map((p, i) => `<div class="li"><div class="grow"><b>${esc(p.name)}</b><small>スクリプト ${p.scripts.length}こ・ブロック ${countBlocks(p)}こ${p.vars.length ? `・変数 ${p.vars.length}こ` : ''}</small></div>
      <button class="toggle ${p.on ? 'on' : ''}" data-pon="${i}"></button>
      <button class="btn small" data-ped="${i}">${icon('pencil', 14)} 編集</button><button class="btn small" data-pdup="${i}">複製</button><button class="btn small" data-pex="${i}">書き出し</button><button class="btn small danger" data-pdel="${i}">${icon('trash', 14)}</button></div>`).join('') : `<div class="empty">${icon('layers', 30)}まだプラグインがありません。「新規作成」から作ってみよう</div>`}</div>`;
  const re = () => renderPluginList(b);
  b.querySelector('#plNew').onclick = () => { const p = { id: uid(), name: `プラグイン${L.length + 1}`, on: false, vars: [], scripts: [{ hat: { type: 'h_start', a: {} }, body: [{ type: 'toast', a: { t: 'プラグインが動いたよ！' } }] }] }; L.push(p); openEditor(p, re); };
  b.querySelector('#plImp').onclick = () => { const t = window.prompt('書き出したプラグインの文字を貼りつけてください'); if (!t) return; try { const p = JSON.parse(t); if (!p.scripts) throw 0; p.id = uid(); p.on = false; p.vars ||= []; L.push(p); toast(`「${p.name}」を読み込みました`, 'good', 'download'); re(); } catch { toast('読み込めませんでした（文字がこわれています）', 'bad', 'warn'); } };
  b.querySelectorAll('[data-pon]').forEach(e => e.onclick = () => { const p = L[+e.dataset.pon]; p.on = !p.on; if (p.on) { startPlugin(p); toast(`「${p.name}」をONにしました`, 'good', 'layers'); } else { stopPlugin(p); toast(`「${p.name}」をOFFにしました`, '', 'layers'); } AU.sfx('switch'); re(); });
  b.querySelectorAll('[data-ped]').forEach(e => e.onclick = () => openEditor(L[+e.dataset.ped], re));
  b.querySelectorAll('[data-pdup]').forEach(e => e.onclick = () => { const p = JSON.parse(JSON.stringify(L[+e.dataset.pdup])); p.id = uid(); p.on = false; p.name += '（コピー）'; L.splice(+e.dataset.pdup + 1, 0, p); re(); });
  b.querySelectorAll('[data-pex]').forEach(e => e.onclick = () => { const p = { ...L[+e.dataset.pex] }; delete p.on; const t = JSON.stringify(p); navigator.clipboard?.writeText(t).then(() => toast('コピーしました。「読み込み」で貼りつけると使えます', 'good', 'download'), () => window.prompt('この文字をコピーしてください', t)); });
  b.querySelectorAll('[data-pdel]').forEach(e => e.onclick = () => { const p = L[+e.dataset.pdel]; dialog('プラグインを削除', `「${p.name}」を削除しますか？`, [['削除する', () => { stopPlugin(p); L.splice(L.indexOf(p), 1); re(); }], ['やめる', null]]); });
}
function countBlocks(p) { let n = 0; const walk = (l) => (l || []).forEach(b => { n++; walk(b.sub); walk(b.sub2); }); p.scripts.forEach(s => { if (s.hat) n++; walk(s.body); }); return n; }

// ---------- ブロックエディター ----------
function newBlock(type) { const d = B[type]; const b = { type, a: JSON.parse(JSON.stringify(d.a || {})) }; if (d.c) b.sub = []; if (d.c === 2) b.sub2 = []; return b; }
export function openEditor(orig, onDone) {
  const p = JSON.parse(JSON.stringify(orig)); let dirty = false, cat = 'ev', sel = null, menu = null;
  const st = { el: null };
  // パス： [si, 'body', i, 'sub', j, ...]（リスト）
  const listAt = (path) => { let o = p.scripts[path[0]]; let l = o[path[1]]; for (let i = 2; i < path.length; i += 2) l = l[path[i]][path[i + 1]]; return l; };
  const P2S = (a) => a.join('.'), S2P = (s) => s.split('.').map(x => /^\d+$/.test(x) ? +x : x);
  const save = () => { const i = S.plugins.findIndex(q => q.id === p.id); p.on = i >= 0 ? S.plugins[i].on : false; if (i >= 0) S.plugins[i] = JSON.parse(JSON.stringify(p)); else S.plugins.push(JSON.parse(JSON.stringify(p))); const np = S.plugins.find(q => q.id === p.id); if (np.on) startPlugin(np); dirty = false; toast(`「${p.name}」を保存しました${np.on ? '（すぐ反映）' : ''}`, 'good', 'check'); };
  const argHtml = (b, path, k, type, d) => {
    const v = b.a[k] ?? '', key = `${path}|${k}`;
    if (type === 'k') return `<select class="ba" data-arg="${key}">${KEYS.map(([c, n]) => `<option value="${c}" ${v === c ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    if (type === 'v') return `<select class="ba var" data-arg="${key}"><option value="">変数</option>${p.vars.map(n => `<option ${v === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    if (type === 's') { const o = typeof d.opts.s === 'function' ? d.opts.s() : d.opts.s; return `<select class="ba" data-arg="${key}">${o.map(x => `<option ${v === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`; }
    if (type === 'L') return `<textarea class="ba code" data-arg="${key}" rows="3">${esc(v)}</textarea>`;
    return `<input class="ba ${type === 'c' ? 'cond' : type === 'n' || type === 'h' || type === 'm' || type === 'n2' ? 'num' : ''}" data-arg="${key}" value="${esc(v)}" size="${Math.max(2, String(v).length + 1)}">`;
  };
  const blockText = (b, path, text) => { const d = B[b.type]; return esc(text).replace(/%(n2|[a-zA-Z])/g, (_, k) => argHtml(b, path, k, k, d)); };
  const catColor = (t) => (CATS.find(c => c[0] === B[t].cat) || [0, 0, '#888'])[2];
  const renderList = (list, path) => `<div class="pl-list" data-drop="in:${P2S(path)}:0">${list.map((b, i) => renderBlock(b, [...path, i])).join('')}${list.length ? '' : '<div class="pl-empty" data-drop="in:' + P2S(path) + ':0">ここにブロック</div>'}</div>`;
  const renderBlock = (b, bp) => {
    const d = B[b.type]; if (!d) return '';
    const ps = P2S(bp), lp = bp.slice(0, -1), idx = bp[bp.length - 1];
    let h = `<div class="pl-b ${d.c ? 'c' : ''} ${sel === ps ? 'sel' : ''}" style="--bc:${catColor(b.type)}" data-bp="${ps}" data-drop="at:${P2S(lp)}:${idx + 1}"><div class="pl-row"><span class="grip" data-grip="${ps}">⠿</span>${blockText(b, ps, d.text)}<button class="pl-m" data-menu="${ps}">⋯</button></div>`;
    if (d.c) h += `<div class="pl-sub">${renderList(b.sub, [...bp, 'sub'])}</div>`;
    if (d.c === 2) h += `<div class="pl-row">${esc(d.text2)}</div><div class="pl-sub">${renderList(b.sub2, [...bp, 'sub2'])}</div>`;
    if (d.c) h += `<div class="pl-foot"></div>`;
    return h + '</div>';
  };
  const renderScript = (sc, si) => {
    const hd = sc.hat ? B[sc.hat.type] : null, hp = `${si}.hat`;
    return `<div class="pl-script" data-si="${si}">${sc.hat ? `<div class="pl-hat ${sel === hp ? 'sel' : ''}" style="--bc:${catColor(sc.hat.type)}" data-bp="${hp}" data-drop="in:${si}.body:0"><div class="pl-row"><span class="grip" data-grip="${hp}">⠿</span>${blockText(sc.hat, hp, hd.text)}<button class="pl-m" data-menu="${hp}">⋯</button></div></div>` : `<div class="pl-loose">ハットがないので動きません（⋯ →「ハットブロックに変換」）</div>`}${renderList(sc.body, [si, 'body'])}</div>`;
  };
  const getBlock = (ps) => { const a = S2P(ps); if (a[1] === 'hat') return p.scripts[a[0]].hat; return listAt(a.slice(0, -1))[a[a.length - 1]]; };
  const removeAt = (ps) => { const a = S2P(ps); if (a[1] === 'hat') { const h = p.scripts[a[0]].hat; p.scripts[a[0]].hat = null; return h; } const l = listAt(a.slice(0, -1)); return l.splice(a[a.length - 1], 1)[0]; };
  const cleanup = () => { p.scripts = p.scripts.filter(s => s.hat || s.body.length); };
  const draw = (b) => {
    st.el = b;
    b.innerHTML = `<div class="pe"><div class="pe-top"><input id="peName" value="${esc(p.name)}" class="inp"><button class="btn primary" id="peSave">${icon('check', 16)} 保存</button><button class="btn" id="peTidy">整理</button><button class="btn" id="peVar">変数</button><button class="btn" id="peNewS">＋スクリプト</button><button class="btn" id="peHelp">？</button><button class="btn danger" id="peDel">${icon('trash', 14)}</button></div>
      <div class="pe-main"><div class="pe-cats">${CATS.map(([k, n, c]) => `<button class="${cat === k ? 'on' : ''}" data-cat="${k}" style="--bc:${c}"><i></i>${n}</button>`).join('')}</div>
      <div class="pe-pal">${cat === 'var' ? `<button class="btn small" id="peVar2" style="margin-bottom:6px">＋ 変数を作る</button>${p.vars.map(n => `<div class="pl-vchip">{${esc(n)}}</div>`).join('')}` : ''}${cat === 'op' ? `<div class="pe-tip">式の書き方：<code>{お金} + 100</code>　<code>{スピード} > 80 かつ {高速} = 1</code>　<code>乱数(1, 6)</code>。{ } の中は変数か「調べられるもの」：${Object.keys(SENSE).map(k => `<code>{${k}}</code>`).join(' ')}</div>` : ''}${Object.entries(B).filter(([, d]) => d.cat === cat).map(([t, d]) => `<div class="pl-b pal ${d.hat ? 'hat' : ''} ${d.c ? 'c' : ''}" style="--bc:${catColor(t)}" data-new="${t}"><div class="pl-row">${esc(d.text.replace(/%(n2|[a-zA-Z])/g, '○'))}</div></div>`).join('')}</div>
      <div class="pe-ws" id="peWs">${p.scripts.map(renderScript).join('')}<div class="pe-hint">パレットのブロックを<b>タップ</b>で、えらんだブロックの下（えらんでいなければ最後のスクリプト）に追加。<b>ドラッグ</b>で好きな所へ。⋯で 複製・削除・ハットに変換。</div></div></div></div>`;
    const $ = (id) => b.querySelector('#' + id);
    $('peName').oninput = (e) => { p.name = e.target.value || 'プラグイン'; dirty = true; };
    $('peSave').onclick = () => save();
    $('peTidy').onclick = () => { cleanup(); p.scripts.sort((x, y) => (x.hat ? 0 : 1) - (y.hat ? 0 : 1)); dirty = true; toast('スクリプトを整理しました（空のものを消して、ならべかえ）', '', 'check'); draw(b); };
    const addVar = () => { const n = (window.prompt('変数の名前') || '').trim(); if (!n) return; if (/[{}]/.test(n) || p.vars.includes(n)) return toast('その名前は使えません', 'bad', 'warn'); p.vars.push(n); dirty = true; draw(b); };
    $('peVar').onclick = () => dialog('変数', p.vars.length ? `いまの変数：${p.vars.join('、')}` : 'まだ変数がありません', [['＋ 変数を作る', addVar], ...(p.vars.length ? [['変数を消す', () => { const n = window.prompt(`消す変数の名前（${p.vars.join('、')}）`); const i = p.vars.indexOf(n); if (i >= 0) { p.vars.splice(i, 1); dirty = true; draw(b); } }]] : []), ['とじる', null]]);
    if ($('peVar2')) $('peVar2').onclick = addVar;
    $('peNewS').onclick = () => { p.scripts.push({ hat: { type: 'h_start', a: {} }, body: [] }); dirty = true; draw(b); };
    $('peHelp').onclick = () => dialog('ブロックの使い方', '1. 左のカテゴリーからブロックをえらんで、タップかドラッグで置く\n2. ハット（イベント）ブロックの下につないだブロックが、そのイベントのときに動く\n3. 入れる所には数・式・文字が書ける。{お金} のように { } で変数や調べられるものが使える\n4. ⋯ で 複製・削除・上へ/下へ・ハットに変換\n5. 「保存」で反映。一覧のスイッチで ON / OFF', [['とじる', null]]);
    $('peDel').onclick = () => dialog('プラグインを削除', `「${p.name}」を削除しますか？`, [['削除する', () => { const i = S.plugins.findIndex(q => q.id === p.id); if (i >= 0) { stopPlugin(S.plugins[i]); S.plugins.splice(i, 1); } dirty = false; closePanel(); onDone && onDone(); }], ['やめる', null]]);
    b.querySelectorAll('[data-cat]').forEach(e => e.onclick = () => { cat = e.dataset.cat; draw(b); });
    b.querySelectorAll('[data-arg]').forEach(e => { const [ps, k] = e.dataset.arg.split('|'); const fn = () => { const bl = getBlock(ps); bl.a[k] = e.value; dirty = true; if (e.tagName === 'INPUT') e.size = Math.max(2, e.value.length + 1); }; e.oninput = fn; e.onchange = fn; e.onpointerdown = (ev) => ev.stopPropagation(); });
    b.querySelectorAll('[data-menu]').forEach(e => e.onclick = (ev) => { ev.stopPropagation(); blockMenu(e.dataset.menu); });
    b.querySelectorAll('[data-bp]').forEach(e => e.addEventListener('click', (ev) => { if (ev.target.closest('[data-arg],[data-menu]')) return; ev.stopPropagation(); sel = sel === e.dataset.bp ? null : e.dataset.bp; draw(b); }));
    // パレット：タップで追加、ドラッグで置く
    b.querySelectorAll('[data-new]').forEach(e => setupDrag(e, { type: e.dataset.new }));
    b.querySelectorAll('[data-grip]').forEach(e => setupDrag(e, { from: e.dataset.grip }));
  };
  const insertNew = (t, target) => {
    const d = B[t];
    if (d.hat) { const blk = { type: t, a: JSON.parse(JSON.stringify(d.a || {})) }; if (target && target.si != null && !p.scripts[target.si].hat) p.scripts[target.si].hat = blk; else p.scripts.push({ hat: blk, body: [] }); }
    else {
      const nb = newBlock(t);
      if (target) { const l = listAt(target.list); l.splice(target.i, 0, nb); }
      else if (sel && sel.endsWith('.hat')) { p.scripts[+sel.split('.')[0]].body.unshift(nb); }
      else if (sel) { const a = S2P(sel), l = listAt(a.slice(0, -1)); const blk = l[a[a.length - 1]]; if (B[blk.type].c) blk.sub.push(nb); else l.splice(a[a.length - 1] + 1, 0, nb); }
      else { if (!p.scripts.length) p.scripts.push({ hat: { type: 'h_start', a: {} }, body: [] }); p.scripts[p.scripts.length - 1].body.push(nb); }
    }
    dirty = true; AU.sfx('click');
  };
  // ドラッグ
  const setupDrag = (el, what) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-arg],[data-menu]')) return;
      e.preventDefault(); const x0 = e.clientX, y0 = e.clientY; let ghost = null;
      const mv = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 7) { const src = what.from ? st.el.querySelector(`[data-bp="${what.from}"]`) : el; ghost = (src || el).cloneNode(true); ghost.classList.add('pl-ghost'); document.body.appendChild(ghost); }
        if (ghost) { ghost.style.left = ev.clientX + 6 + 'px'; ghost.style.top = ev.clientY + 6 + 'px'; st.el.querySelectorAll('.drop-hi').forEach(x => x.classList.remove('drop-hi')); const t = dropAt(ev); if (t && t.el) t.el.classList.add('drop-hi'); }
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
        if (!ghost) { if (what.type) { insertNew(what.type, null); draw(st.el); } return; }
        ghost.remove(); const t = dropAt(ev);
        if (what.type) {
          if (t && t.kind === 'hat') insertNew(what.type, { si: t.si });
          else if (t && !B[what.type].hat) insertNew(what.type, t);
          else if (B[what.type].hat) insertNew(what.type, null);
          else { const nb = newBlock(what.type); p.scripts.push({ hat: null, body: [nb] }); dirty = true; }   // ハットなしで置く
        } else if (t) {
          const src = what.from; if (t.list && P2S(t.list).startsWith(src + '.')) return draw(st.el);   // 自分の中には入れない
          const a = S2P(src); let ti = t.i;
          if (a[1] === 'hat') { if (t.kind === 'hat') { const h = removeAt(src); if (!p.scripts[t.si].hat) p.scripts[t.si].hat = h; else p.scripts.push({ hat: h, body: [] }); } }
          else {
            const sameList = t.list && P2S(t.list) === P2S(a.slice(0, -1)) && a[a.length - 1] < ti;
            const blk = removeAt(src); if (sameList) ti--;
            if (t.kind === 'hat') p.scripts[t.si].body.unshift(blk); else listAt(t.list).splice(ti, 0, blk);
          }
          cleanup(); dirty = true;
        } else if (what.from && !what.from.endsWith('.hat')) { const blk = removeAt(what.from); p.scripts.push({ hat: null, body: [blk] }); cleanup(); dirty = true; }
        sel = null; draw(st.el);
      };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    });
  };
  const dropAt = (ev) => {
    const el = document.elementFromPoint(ev.clientX, ev.clientY); if (!el || !st.el.contains(el)) return null;
    const hat = el.closest('.pl-hat'); if (hat) { const si = +hat.closest('.pl-script').dataset.si; return { kind: 'hat', si, el: hat }; }
    const d = el.closest('[data-drop]'); if (!d) return null;
    const [k, lp, i] = d.dataset.drop.split(':'); return { kind: k, list: S2P(lp), i: +i, el: d };
  };
  const blockMenu = (ps) => {
    const isHat = ps.endsWith('.hat'), a = S2P(ps);
    const opts = [['複製', () => { if (isHat) { const sc = JSON.parse(JSON.stringify(p.scripts[a[0]])); p.scripts.splice(a[0] + 1, 0, sc); } else { const l = listAt(a.slice(0, -1)); l.splice(a[a.length - 1] + 1, 0, JSON.parse(JSON.stringify(l[a[a.length - 1]]))); } dirty = true; draw(st.el); }],
      ['削除', () => { if (isHat) p.scripts.splice(a[0], 1); else removeAt(ps); cleanup(); sel = null; dirty = true; draw(st.el); }]];
    if (!isHat) {
      const l = listAt(a.slice(0, -1)), i = a[a.length - 1];
      if (i > 0) opts.push(['上へ', () => { [l[i - 1], l[i]] = [l[i], l[i - 1]]; dirty = true; draw(st.el); }]);
      if (i < l.length - 1) opts.push(['下へ', () => { [l[i + 1], l[i]] = [l[i], l[i + 1]]; dirty = true; draw(st.el); }]);
      opts.push(['ハットブロックに変換（ここから下を新しいスクリプトに）', () => pickHat((hat) => { const moved = l.splice(i); p.scripts.push({ hat, body: moved }); cleanup(); dirty = true; draw(st.el); })]);
    } else opts.push(['ハットを変える', () => pickHat((hat) => { p.scripts[a[0]].hat = hat; dirty = true; draw(st.el); })], ['スクリプトごと削除', () => { p.scripts.splice(a[0], 1); dirty = true; draw(st.el); }]);
    if (!isHat && a[1] === 'body' && a.length === 3 && !p.scripts[a[0]].hat) opts.push(['このスタックにハットをつける', () => pickHat((hat) => { p.scripts[a[0]].hat = hat; dirty = true; draw(st.el); })]);
    opts.push(['とじる', null]);
    dialog('ブロック', B[getBlock(ps).type].text.replace(/%(n2|[a-zA-Z])/g, '○'), opts);
  };
  const pickHat = (cb) => dialog('どのイベントで動かす？', 'ハットブロックをえらんでね', [...Object.entries(B).filter(([, d]) => d.hat).map(([t, d]) => [d.text.replace(/%(n2|[a-zA-Z])/g, '○'), () => cb({ type: t, a: JSON.parse(JSON.stringify(d.a || {})) })]), ['やめる', null]]);
  openPanel({ title: 'プラグインを作る', icon: 'layers', color: '#8a5cf0', cls: 'plug-ed', render: draw, onClose: () => { if (dirty) dialog('保存しますか？', `「${p.name}」の変更を保存しますか？`, [['保存する', () => { save(); onDone && onDone(); }], ['保存しない', () => onDone && onDone()]]); else onDone && onDone(); } });
}
export { closeAll as _closeAll };
