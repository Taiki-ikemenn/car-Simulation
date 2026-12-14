// 毎日の目標と成長：デイリーミッション・レベル・ログインボーナス・バイトの昇進・図鑑のごほうび・新聞
import * as GM from './game.js';
import { ITEMS, FISH, BUGS, CLAMS, FORAGE, CROPS, CHAINS, ANIMALS } from './data.js';

const S = () => GM.S;
let notify = () => {}, onLevel = () => {};
export function setNotify(fn, lv) { notify = fn; if (lv) onLevel = lv; }

// ---------- 機能のオン／オフ ----------
export const FEATURES = [
  ['missions', 'デイリーミッション', '毎日3つの目標。クリアするとごほうび'],
  ['missionHud', 'ミッションを画面に出す', '左がわに、今日のミッションの進みぐあいを表示'],
  ['login', 'ログインボーナス', '毎日はじめて遊んだときにもらえるごほうび'],
  ['paper', '毎朝の新聞を自動で開く', 'オフでもスマートウォッチの「新聞」で読めます'],
  ['levelUp', 'レベルアップのお知らせ', 'レベルが上がったときの大きなお知らせ'],
  ['xpToast', '経験値の小さなお知らせ', '経験値がもらえるたびに小さく表示'],
  ['requests', 'まちの人のおねがいごと', '話しかけたときに、おねがいされることがある'],
  ['friendMail', 'なかよしの手紙', '仲良くなった人から、ときどきポストに手紙がとどく'],
  ['birthday', '誕生日のおいわい', '自分の誕生日にケーキとプレゼントがとどく'],
  ['pet', 'ペットを表示する', 'オフにするとペットがついてこなくなります（データは残ります）'],
  ['guide', 'はじめてガイド', '左上に、つぎにやることを表示（ぜんぶクリアすると消える）'],
  ['sleepNav', '眠いとき宿を案内', 'とても眠くなったら、近くの家やホテルにナビをセット'],
  ['gather', '木を切る・石をほる', '森や公園の木（黄色い印）と岩（光る石つき）。5分たつとまたとれる'],
  ['secret', 'かくしスポット', '神社・洞くつ・ひみつの家。新聞にうわさが出る'],
  ['treasure', '宝の地図', '5日に1回くらいポストに宝の地図がとどく'],
  ['odai', '写真のおだい', '1日1つ、写真のテーマが出る'],
  ['bank', '銀行の利子', '銀行に預けたお金に毎日0.2%の利子がつく'],
  ['fuku', 'ふくびき', '1日1回むりょう。お買い物3,000円ごとに1回ふえる'],
  ['myshop', 'マイショップ', 'キャンプ場の屋台で自分のお店を開いて、売れたら通知'],
  ['hobby', 'しゅみのボーナス', '料理・畑のレベルでもう1つできる、など'],
  ['ta', 'タイムアタック', 'スタート地点で車をとめると、タイムアタックがはじめられる'],
  ['stamp', 'スタンプラリー', '7つの島の名所にあるスタンプ台'],
  ['rides', 'のりもの遊覧', 'キャンプ場から観光バス・モノレール・ヘリ、海辺から遊覧船'],
  ['dirt', '車のよごれ', '走ると車がだんだんよごれる（洗車できれいになる）'],
  ['sales', '週替わりセール', '毎週3つのお店が10〜30%オフ'],
  ['tour', '週末の大会', '土曜は釣り大会、日曜は虫取り大会（9時〜16時）'],
  ['animals', '生きもの', 'シカ・タヌキ・イルカなどが出てくる。写真をとると図鑑に入る'],
  ['sky', '空のできごと', '月・流れ星・虹・オーロラ・台風のゆれ'],
  ['decor', '季節のかざりと花火', 'ハロウィン・クリスマス・お正月・夏祭りのかざり、夏の花火'],
];
export function feat(k) { const f = S().settings.feat ||= {}; return f[k] !== false; }
export function setFeat(k, v) { (S().settings.feat ||= {})[k] = !!v; }

function P() { return S().prog ||= { xp: 0, lvl: 1, day: -1, missions: [], allClaimed: false, login: null, streak: 0, loginTotal: 0, dex: {}, jobsBy: {}, paperDay: -1, km: { drive: 0, walk: 0 }, islands: {}, seed: Math.floor(Math.random() * 1e6) }; }

// ---------- レベル ----------
let pendXp = 0, pendT = 0;
export function needXp(l) { return 120 + (l - 1) * 80; }
export const UNLOCKS = { 2: '新聞のうわさ話がふえる', 3: 'ミッションのごほうびが少しアップ', 5: 'ログインボーナスに家具チケット（予定）', 8: 'バイトの昇進がはやくなる', 10: '称号「まちの人気者」' };
export function addXp(n, why = '') {
  const p = P(); if (n <= 0) return;
  if (S().built && S().built.library) n = Math.round(n * 1.25);
  p.xp += n;
  if (feat('xpToast')) { pendXp += n; clearTimeout(pendT); pendT = setTimeout(() => { if (pendXp >= 5) notify(`+${pendXp} 経験値`, '', 'star'); pendXp = 0; }, 1200); }
  while (p.xp >= needXp(p.lvl)) {
    p.xp -= needXp(p.lvl); p.lvl++;
    const bonus = p.lvl * 300; GM.addMoney(bonus, `レベル${p.lvl}のごほうび`);
    if (feat('levelUp')) onLevel(p.lvl, bonus, UNLOCKS[p.lvl]);
    else notify(`レベル${p.lvl}になりました（ごほうび ${GM.yen(bonus)}）`, 'gold', 'crown');
  }
}
const XP = { gather: 4, build: 100, treasure: 30, odai: 20, secret: 50, pray: 5, contest: 20, coop: 50, visit: 10, fuku: 5, art: 15, garden: 10, land: 20, ta: 40, wash: 10, ride: 20, stamp: 30, custom: 5, catch: 15, forage: 6, cook: 12, eat: 3, job: 40, highway: 15, photo: 5, talk: 4, gift: 10, origami: 8, mini: 5, sleep: 5, buy: 2 };

// ---------- デイリーミッション ----------
const POOL = [
  { id: 'fish', t: 'catch', k: 'fish', n: [2, 3, 5], txt: '魚を{n}匹つる', ic: 'fish' },
  { id: 'bug', t: 'catch', k: 'bug', n: [2, 3, 4], txt: '虫を{n}匹つかまえる', ic: 'bug' },
  { id: 'clam', t: 'catch', k: 'clam', n: [3, 5], txt: '貝を{n}こほる', ic: 'shell' },
  { id: 'forage', t: 'catch', k: 'forage', n: [2, 4], txt: '森の幸を{n}こひろう', ic: 'leaf' },
  { id: 'crop', t: 'catch', k: 'crop', n: [1, 2], txt: '畑で{n}回しゅうかくする', ic: 'sprout' },
  { id: 'sell', t: 'sellMoney', n: [1000, 3000], txt: 'ものを売って{n}円かせぐ', ic: 'yen' },
  { id: 'job', t: 'job', n: [1, 2], txt: 'バイトを{n}回する', ic: 'briefcase' },
  { id: 'drive', t: 'drive', n: [2, 5, 8], txt: '車で{n}km走る', ic: 'car' },
  { id: 'walk', t: 'walk', n: [1, 2], txt: '{n}km歩く', ic: 'walk' },
  { id: 'hw', t: 'highway', n: [1, 2], txt: '高速道路に{n}回のる', ic: 'route' },
  { id: 'island', t: 'island', n: [1], txt: '本島じゃない島に行く', ic: 'map' },
  { id: 'photo', t: 'photo', n: [2, 3], txt: '写真を{n}枚とる', ic: 'camera' },
  { id: 'cook', t: 'cook', n: [1, 2], txt: '料理を{n}回つくる', ic: 'pot' },
  { id: 'talk', t: 'talk', n: [3, 5], txt: 'まちの人と{n}回話す', ic: 'chat' },
  { id: 'gift', t: 'gift', n: [1], txt: 'まちの人にプレゼントする', ic: 'gift' },
  { id: 'origami', t: 'origami', n: [1], txt: '折り紙の作品を作る', ic: 'sparkle' },
  { id: 'mini', t: 'mini', n: [1, 2], txt: 'おこづかいゲームで{n}回あそぶ', ic: 'gamepad' },
  { id: 'gather', t: 'gather', n: [3, 5], txt: '木を切るか石をほるのを{n}回する', ic: 'leaf', f: 'gather' },
  { id: 'odai', t: 'odai', n: [1], txt: '写真のおだいをクリアする', ic: 'camera', f: 'odai' },
  { id: 'fuku', t: 'fuku', n: [1], txt: 'ふくびきをひく', ic: 'ticket', f: 'fuku' },
  { id: 'art', t: 'art', n: [1], txt: 'おえかきで絵をかく', ic: 'palette', f: 'hobby' },
  { id: 'ta', t: 'ta', n: [1], txt: 'タイムアタックを完走する', ic: 'flag', f: 'ta' },
  { id: 'wash', t: 'wash', n: [1], txt: '車を洗車する', ic: 'drop', f: 'dirt' },
  { id: 'ride', t: 'ride', n: [1], txt: 'のりもので遊覧する', ic: 'boat', f: 'rides' },
];
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export function ensureMissions() {
  const p = P(), day = GM.dateOf().day;
  if (p.day === day && p.missions.length) return p.missions;
  p.day = day; p.allClaimed = false;
  const r = rng(day * 7919 + p.seed), pool = POOL.filter(m => !m.f || feat(m.f)), out = [];
  while (out.length < 3 && pool.length) {
    const m = pool.splice(Math.floor(r() * pool.length), 1)[0], di = Math.floor(r() * m.n.length), need = m.n[di];
    const lvB = Math.min(1.5, 1 + (p.lvl - 1) * 0.03);
    out.push({ id: m.id, t: m.t, k: m.k, need, have: 0, txt: m.txt.replace('{n}', need.toLocaleString()), ic: m.ic, money: Math.round((400 + di * 450) * lvB / 10) * 10, xp: 40 + di * 20, done: false, claimed: false });
  }
  p.missions = out;
  return out;
}
function bump(t, k, v = 1) {
  if (!feat('missions')) return;
  for (const m of ensureMissions()) {
    if (m.done || m.t !== t || (m.k && m.k !== k)) continue;
    m.have = Math.min(m.need, m.have + v);
    if (m.have >= m.need) { m.done = true; notify(`ミッションクリア：${m.txt}（ウォッチの「目標」で受け取れます）`, 'gold', 'target'); }
  }
}
export function claimMission(i) {
  const m = ensureMissions()[i]; if (!m || !m.done || m.claimed) return false;
  m.claimed = true; GM.addMoney(m.money, 'ミッションのごほうび'); addXp(m.xp, 'ミッション');
  return true;
}
export function claimAll() {
  const p = P(), ms = ensureMissions(); if (p.allClaimed || !ms.every(m => m.claimed)) return false;
  p.allClaimed = true; GM.addMoney(1500, 'ミッション全部クリア'); addXp(100, '全部クリア'); return true;
}

// ---------- ログインボーナス（現実の日にち） ----------
export const LOGIN_REWARDS = [
  { money: 500 }, { money: 1000 }, { item: 'onigiri_mentai', n: 3 }, { money: 2000 }, { item: 'cake', n: 2 }, { money: 3000 }, { money: 6000, item: 'wagyu', n: 1 },
];
const ymd = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function checkLogin() {
  if (!feat('login')) return null;
  const p = P(), now = new Date(), today = ymd(now);
  if (p.login === today) return null;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  p.streak = p.login === ymd(y) ? p.streak + 1 : 1; p.login = today; p.loginTotal++;
  const idx = (p.streak - 1) % 7, rw = LOGIN_REWARDS[idx];
  if (rw.money) GM.addMoney(rw.money, 'ログインボーナス');
  if (rw.item && ITEMS[rw.item]) GM.give(rw.item, rw.n || 1);
  addXp(20, 'ログイン');
  return { idx, streak: p.streak, rw };
}

// ---------- バイトの昇進 ----------
export const RANKS = [['アルバイト', 0, 1.0], ['リーダー', 8, 1.15], ['副店長', 20, 1.3], ['店長', 40, 1.5]];
export function rankOf(chain) { const n = P().jobsBy[chain] || 0, fast = P().lvl >= 8 ? 0.8 : 1; let r = 0; RANKS.forEach((x, i) => { if (n >= Math.round(x[1] * fast)) r = i; }); return { i: r, n: RANKS[r][0], mult: RANKS[r][2], count: n, next: RANKS[r + 1] ? Math.round(RANKS[r + 1][1] * fast) : null }; }
export function wageOf(chain) { const c = CHAINS[chain]; return Math.round((c?.wage || 1000) * rankOf(chain).mult / 10) * 10; }

// ---------- 図鑑のごほうび ----------
export const DEX = [['fish', '魚', 'fishLog', FISH], ['bug', '虫', 'bugLog', BUGS], ['clam', '貝', 'clamLog', CLAMS], ['crop', '野菜・くだもの', 'cropLog', Object.values(CROPS)], ['animal', '生きもの', 'animalLog', ANIMALS]];
const DEX_STEPS = [[3, 500], [10, 2000], [20, 5000], [9999, 15000]];
export function dexStatus() {
  return DEX.map(([k, n, log, list]) => { const got = Object.keys(S()[log] || {}).length, total = list.length; const steps = []; for (const [c, m] of DEX_STEPS) { const cc = Math.min(c, total); const ex = steps.find(x => x.c === cc); if (ex) ex.m = Math.max(ex.m, m); else steps.push({ c: cc, m, done: !!(P().dex[k] || {})[cc] }); } return { k, n, got, total, steps }; });
}
function checkDex() {
  for (const d of dexStatus()) for (const st of d.steps) if (!st.done && d.got >= st.c) {
    (P().dex[d.k] ||= {})[st.c] = true; GM.addMoney(st.m, `${d.n}図鑑のごほうび`); addXp(30, '図鑑');
    notify(`${d.n}図鑑 ${st.c >= d.total ? 'コンプリート！' : st.c + '種類'}：ごほうび ${GM.yen(st.m)}`, 'gold', 'book');
  }
}

// ---------- 新聞 ----------
const RUMORS = [
  '{i}の近くの海で、大きな魚が見られたらしい', '森の中で、めずらしいキノコを見たという人がいる', '最近、高速道路を使う人がふえているらしい',
  'コンビニの新しいおにぎりがおいしいと話題', '夜の海ぞいのドライブがきれいだと評判', '{i}の名物を食べに行く人がふえている',
  'まちのネコが、また新しい子ネコを産んだらしい', '山のてっぺんに、雪がつもり始めたらしい', '折り紙の作品を高く買う人がいるらしい',
];
export function paperData() {
  const d = GM.dateOf(), r = rng(d.day * 131 + P().seed), isl = ['みどり島', 'はたけ島', 'こもれび島', 'サンゴ島', 'ほしぞら島', 'みなと島'];
  const tom = GM.dateOf(GM.S.min + 1440);
  const rumors = []; const pool = RUMORS.slice(0, P().lvl >= 2 ? RUMORS.length : 5);
  for (let k = 0; k < 2; k++) rumors.push(pool.splice(Math.floor(r() * pool.length), 1)[0].replace('{i}', isl[Math.floor(r() * isl.length)]));
  const fish = FISH[Math.floor(r() * FISH.length)];
  return { d, w: GM.weatherOf(d), w2: GM.weatherOf(tom), temp: Math.round(GM.outsideTemp()), rumors, fish, missions: feat('missions') ? ensureMissions() : [] };
}
export function paperDue() { const d = GM.dateOf(); return feat('paper') && d.h >= 6 && P().paperDay !== d.day; }
export function paperRead() { P().paperDay = GM.dateOf().day; }

// ---------- イベントを受けとる ----------
let lastIsland = null;
GM.onEvent((ev, d) => {
  const p = P();
  switch (ev) {
    case 'animal': if (d.first) addXp(25, '生きもの図鑑'); checkDex(); break;
    case 'shootingStar': case 'rainbow': case 'aurora': addXp(15); break;
    case 'tour': addXp(d.rank === 1 ? 120 : 50, '大会'); break;
    case 'catch': addXp(d.kind === 'forage' ? XP.forage : XP.catch); bump('catch', d.kind); checkDex(); break;
    case 'sell': addXp(Math.min(30, Math.round(d.money / 100))); bump('sellMoney', null, d.money); break;
    case 'job': p.jobsBy[d.chain] = (p.jobsBy[d.chain] || 0) + 1; addXp(XP.job, 'バイト'); bump('job');
      { const before = rankOf(d.chain); p.jobsBy[d.chain]--; const was = rankOf(d.chain).i; p.jobsBy[d.chain]++; if (before.i > was) notify(`昇進！ ${CHAINS[d.chain]?.n || ''}で「${before.n}」になりました（時給 ${Math.round(before.mult * 100)}%）`, 'gold', 'medal'); }
      break;
    case 'move': {
      p.km[d.mode] = (p.km[d.mode] || 0) + d.d;
      const key = d.mode === 'drive' ? '_dk' : '_wk'; p[key] = (p[key] || 0) + d.d;
      while (p[key] >= 1000) { p[key] -= 1000; addXp(d.mode === 'drive' ? 4 : 10); bump(d.mode, null, 1); }
      break;
    }
    case 'island': if (d.n && d.n !== lastIsland) { lastIsland = d.n; if (d.n !== '本島') { bump('island'); const day = GM.dateOf().day; if (p.islands[d.n] !== day) { p.islands[d.n] = day; addXp(30, d.n); } } } break;
    default: if (XP[ev]) addXp(XP[ev]); bump(ev); break;
  }
});
