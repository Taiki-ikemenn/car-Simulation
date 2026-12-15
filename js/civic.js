// くらしに役立つ建物のしくみ（教習所・パーキング・ハローワーク・気象台・市役所の手続きなど）
import * as G from './worldgen.js';
import * as GM from './game.js';
import { S } from './game.js';
import { CHAINS, ITEMS } from './data.js';

const today = () => GM.dateOf().day;

// ---------- 免許（自動車教習所） ----------
export const LIC = ['免許なし', '仮免許', '普通免許', '中級ドライバー', '上級ドライバー', 'ゴールド免許'];
export const licRank = () => S.lic || 0;
export const licDisc = () => Math.min(0.3, licRank() * 0.06);           // 高速料金・ガソリン・充電の割引
export const LESSON_FEE = 800;
// ランクごとの教習：まわるブロックの大きさ・周回数・制限速度
export const LESSONS = [
  { n: '仮免許の教習', size: 1, laps: 1, limit: 40 },
  { n: '普通免許の教習', size: 1, laps: 2, limit: 40 },
  { n: '中級の教習', size: 2, laps: 1, limit: 50 },
  { n: '上級の教習', size: 2, laps: 2, limit: 50 },
  { n: 'ゴールド免許の教習', size: 3, laps: 1, limit: 60 },
];
export const QUIZ = [
  ['赤信号のときは？', ['止まる', '急いで渡る', 'クラクションを鳴らす'], 0],
  ['日本の車は道路のどちら側を走る？', ['左側', '右側', 'まんなか'], 0],
  ['「止まれ」の標識の形は？', ['逆三角形', '丸', '四角'], 0],
  ['曲がる前に出すのは？', ['ウインカー', 'ハザード', 'ワイパー'], 0],
  ['横断歩道に人がいたら？', ['止まってゆずる', 'スピードを上げる', 'よけて通る'], 0],
  ['黄色信号は？', ['止まれる時は止まる', '加速する', '必ず進む'], 0],
  ['雨の日の運転は？', ['スピードを落とす', 'いつもより速く', 'ライトを消す'], 0],
  ['夜に走るときは？', ['ライトをつける', 'ライトを消す', 'ハザードをつける'], 0],
  ['高速道路のおりかたは？', ['出口のランプからおりる', '路肩でUターン', 'どこでもおりられる'], 0],
  ['車をおりるときは？', ['まわりを見てからドアを開ける', 'すぐドアを開ける', 'エンジンをかけたまま'], 0],
];

// ---------- コインパーキング ----------
export const PARK_RATE = 100, PARK_MAX = 1000;                         // 1時間100円・1日最大1,000円
export function parkFee(p) { const h = Math.max(1, Math.ceil((S.min - p.since) / 60)), days = Math.floor(h / 24); return days * PARK_MAX + Math.min(PARK_MAX, (h % 24) * PARK_RATE); }
// パーキングの区画（12台）を世界の座標で
export function parkStalls(f) {
  const out = [], c = Math.cos(f.rot), s = Math.sin(f.rot);
  for (const row of [-1, 1]) for (let k = 0; k < 6; k++) {
    const lx = -f.w / 2 + 5 + k * 4, lz = row * (f.d / 2 - 3.4), h = f.rot + (row > 0 ? 0 : Math.PI);
    out.push([f.x + lx * c + lz * s, f.z - lx * s + lz * c, h]);
  }
  return out;
}

// ---------- ハローワーク：1日だけの特別な仕事 ----------
const SPECIAL = [
  { n: '引っ越しのお手伝い', pay: 9000, jt: 'sort', desc: 'ダンボールを正しい部屋に運びます' },
  { n: 'イベント会場の設営', pay: 8500, jt: 'sort', desc: 'いすやテーブルを並べます' },
  { n: 'お祭りの屋台', pay: 8000, jt: 'recipe', desc: '注文どおりに焼きそばを作ります' },
  { n: '駅前のティッシュくばり', pay: 6000, jt: 'register', desc: '通る人にていねいに渡します' },
  { n: 'デパートの売り場応援', pay: 7500, jt: 'register', desc: 'お客さんの会計をします' },
  { n: '料理教室のアシスタント', pay: 7800, jt: 'recipe', desc: '先生の言う順番で材料を入れます' },
  { n: '倉庫のたなおろし', pay: 7200, jt: 'sort', desc: '商品をかぞえて並べます' },
  { n: '洗車場のお手伝い', pay: 7000, jt: 'fuel', desc: '車をピカピカにして、ガソリンも入れます' },
  { n: 'スタジアムの売り子', pay: 8800, jt: 'register', desc: 'ジュースとおかしを売ります' },
  { n: 'パン工場のライン', pay: 7600, jt: 'recipe', desc: '決まった順番でパンを作ります' },
];
const JT_CHAIN = { sort: 'super_a', recipe: 'famires', register: 'conv_a', fuel: 'gas_a' };
export function specialJobs(day = today()) {
  const out = [], used = new Set();
  for (let k = 0; out.length < 3 && k < 30; k++) { const i = Math.floor(G.hash(day, k, 331) * SPECIAL.length); if (used.has(i)) continue; used.add(i); out.push({ ...SPECIAL[i], idx: i, chain: JT_CHAIN[SPECIAL[i].jt] }); }
  return out;
}
export const jobDone = (idx) => (S.hwDone && S.hwDone.day === today() && S.hwDone.list.includes(idx));
export function markJob(idx) { if (!S.hwDone || S.hwDone.day !== today()) S.hwDone = { day: today(), list: [] }; S.hwDone.list.push(idx); }
export function topWages(n = 6) { return Object.entries(CHAINS).filter(([, c]) => c.job && c.wage).sort((a, b) => b[1].wage - a[1].wage).slice(0, n).map(([id, c]) => ({ id, c })); }

// ---------- 引っ越しセンター ----------
export function moveFurniture(from, to, swap) {
  const hf = GM.houseDef(from), ht = GM.houseDef(to); if (!hf || !ht) return 0;
  const fit = (list, h) => list.map(p => ({ ...p, x: Math.max(-h.room[0] / 2 + 0.5, Math.min(h.room[0] / 2 - 0.5, p.x)), z: Math.max(-h.room[1] / 2 + 0.4, Math.min(h.room[1] / 2 - 0.4, p.z)) }));
  const a = S.furn[from] || [], b = S.furn[to] || [];
  if (swap) { S.furn[to] = fit(a, ht); S.furn[from] = fit(b, hf); }
  else { S.furn[to] = b.concat(fit(a, ht)); S.furn[from] = []; }
  if (S.dev) { S.dev[from] = []; S.dev[to] = []; }
  return a.length;
}

// ---------- クリーンセンター（エコポイント） ----------
const KEEP = new Set(['lost_wallet', 'kippu', 'lib_book', 'origami', 'bousai']);
export function trashable() { return Object.entries(S.inv || {}).filter(([id, n]) => n > 0 && ITEMS[id] && !KEEP.has(id) && !ITEMS[id].nosell); }
export function trashOne(id, n = 1) {
  if (!GM.take(id, n)) return 0;
  const it = ITEMS[id], pt = (it.p >= 1000 ? 3 : it.p >= 300 ? 2 : 1) * n;
  S.eco = (S.eco || 0) + pt; return pt;
}

// ---------- 携帯ショップ ----------
export const WATCH_THEMES = [
  { id: 'black', n: 'ブラック（さいしょ）', bg: '#000', strap: 'linear-gradient(90deg, #3a2a20, #5a4030, #3a2a20)', p: 0 },
  { id: 'navy', n: 'ミッドナイト', bg: 'linear-gradient(160deg, #0a1a3a, #1a2a5a)', strap: 'linear-gradient(90deg, #1a2a4a, #2a3a6a, #1a2a4a)', p: 800 },
  { id: 'sakura', n: 'さくら', bg: 'linear-gradient(160deg, #3a1a2a, #6a2a4a)', strap: 'linear-gradient(90deg, #d87a9a, #f2a6b8, #d87a9a)', p: 800 },
  { id: 'forest', n: 'フォレスト', bg: 'linear-gradient(160deg, #0a2a1a, #1a4a2a)', strap: 'linear-gradient(90deg, #2a4a2a, #4a6a3a, #2a4a2a)', p: 800 },
  { id: 'sunset', n: 'サンセット', bg: 'linear-gradient(160deg, #3a1a0a, #8a3a1a)', strap: 'linear-gradient(90deg, #c8642a, #f29a3a, #c8642a)', p: 1200 },
  { id: 'gold', n: 'ゴールド', bg: 'linear-gradient(160deg, #2a2210, #5a4a1a)', strap: 'linear-gradient(90deg, #a8863a, #e8c86a, #a8863a)', p: 3000 },
];
export const WATCH_APPS = [
  { id: 'radar', n: 'お店レーダー', ic: 'search', p: 1500, desc: '近くのお店を近い順に表示して、すぐナビできる' },
  { id: 'stopwatch', n: 'ストップウォッチ', ic: 'hourglass', p: 500, desc: 'ラップもはかれるストップウォッチ' },
  { id: 'steps', n: '歩数計', ic: 'walk', p: 1000, desc: '今日の歩数とカロリーがわかる' },
];
export const hasApp = (id) => (S.watchApps || []).includes(id);
export function applyWatchTheme() {
  const t = WATCH_THEMES.find(x => x.id === (S.watchTheme || 'black')) || WATCH_THEMES[0];
  const sc = document.querySelector('.watch-screen'); if (sc) sc.style.background = t.bg;
  document.querySelectorAll('.watch-strap').forEach(e => e.style.background = t.strap);
}

// ---------- 気象台：7日間の予報 ----------
export function forecast(days = 7) {
  const d0 = GM.dateOf(), base = (d0.day - 1) * 1440, out = [];
  for (let k = 0; k < days; k++) {
    const st = base + k * 1440, at = (h) => GM.dateOf(st + h * 60);
    const ws = [6, 12, 18, 23].map(h => GM.weatherOf(at(h)));
    const main = ws[1] === 'rain' || ws[2] === 'rain' ? (ws.includes('snow') ? 'snow' : 'rain') : ws.includes('snow') ? 'snow' : ws[1];
    const d = at(12), ev = [];
    if (GM.isTyphoon(d)) ev.push(['wind', '台風が来ます']);
    const night = at(22), clearNight = !['rain', 'snow'].includes(GM.weatherOf(night)) && GM.weatherOf(night) !== 'cloud';
    if (Math.abs(GM.moonPhase(d.day) - 0.5) < 0.034) ev.push(['moon', '満月の夜（めずらしい魚・虫が出るかも）']);
    if (clearNight) ev.push(['star', '夜は晴れ：流れ星が見えるかも']);
    if (clearNight && [11, 12, 1, 2].includes(d.mo)) ev.push(['sparkle', 'ほしぞら島でオーロラが見えるかも']);
    if ((ws[0] === 'rain' || ws[1] === 'rain') && ws[2] !== 'rain' && ws[2] !== 'snow') ev.push(['rain', '雨のあとに虹が出るかも']);
    if (d.mo === 8 && d.d <= 20 && clearNight) ev.push(['fireworks', '夜に花火が上がります']);
    for (const e of GM.activeEvents(d)) ev.push(['event', e.n]);
    out.push({ d, main, temp: Math.round(GM.outsideTemp(at(14))), low: Math.round(GM.outsideTemp(at(4))), ev });
  }
  return out;
}

// ---------- 市役所の手続き ----------
export const cityDone = (k, per = 'day') => { const r = (S.city || {})[k]; return per === 'once' ? !!r : r === today(); };
export function markCity(k) { (S.city ||= {})[k] = today(); }
export const cityCard = () => !!(S.city && S.city.card);
export const cardDisc = (p) => cityCard() ? Math.round(p * 0.8) : p;   // マイナンバーカードで市の施設が2割引
export const hwPassToday = () => S.hwPass === today();
export const flightFee = (base) => S.city && S.city.passport ? Math.round(base / 2) : base;
