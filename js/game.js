// ゲームの状態とルール（3D 以外）
import { ITEMS, CHAINS, CARS, HOUSES, BILLS, EVENTS, FISH, BUGS, CLAMS, CROPS, RECIPES, FUEL_PRICE, CAR_COLORS, FORAGE, ING_ALT } from './data.js';
import { DEFAULT_FURN, FURN_BY_ID, POWER } from './furniture.js';
import { makeLayout } from './houselayout.js';
import * as G from './worldgen.js';

export const BASE_DATE = new Date(2027, 3, 1); // ゲームは 4月1日 から
export function newGame(name = 'プレイヤー') {
  return {
    v: 1, created: Date.now(), profileName: name,
    money: 500000, min: 8 * 60, timeRate: { real: 1, game: 1 },
    stats: { hunger: 75, sleep: 15, mood: 70, hyg: 85 },
    inv: { fishing_set: 1, umbrella: 1, origami: 1, onigiri_sake: 2, tea: 1 }, uses: {},
    cars: [], curCar: null, carPos: null,
    houses: ['tent'], rent: {}, home: 'tent',
    furn: { tent: DEFAULT_FURN.tent.map(([id, x, z, r]) => ({ id, x, z, r })) }, dev: { tent: [] }, acTemp: {},
    outfit: { top: 0xff9f2d, bottom: 0x23345e, hat: null, shoes: 0xf4f4f0, style: 'basic', hair: 0x3a2a20 },
    clothes: [], notes: [{ id: 1, t: Date.now(), text: 'まずは魚を釣って、魚市場で売ってみよう。\n中古車ならお金で買えるかも。' }],
    npc: {}, field: null, jobs: { shifts: 0, earned: 0, deliveries: 0 },
    bills: { kwh: 0, water: 0, gas: 0, history: [], lastMonth: 4 },
    fishLog: {}, bugLog: {}, clamLog: {}, cropLog: {},
    friends: [], status: '', mailRead: 0, hands: { L: null, R: null },
    settings: { quality: 'mid', viewDist: 950, sens: 1, invertY: false, master: 0.8, sfx: 0.8, engine: 0.6, bgm: 0.35, bgmOn: true, hud: 1, topPad: 0, shadows: true, fps: false, minimapRotate: true, autoLights: true, speedUnit: 'kmh', cam: 0, npcCount: 'mid', joySide: 'left', steerMode: 'slider', autosave: '60', vibrate: true, clock24: true },
    pos: { x: G.START_POS.x, z: G.START_POS.z, h: G.START_POS.rot, mode: 'walk' },
    log: [], achievements: {}, totalEarned: 0, played: 0,
  };
}
export let S = null;
export function setState(s) { S = migrate(s); }
function migrate(s) {
  for (const c of s.cars || []) if (c.id === 'poko' && c.plate === '12-34' && c.starter === undefined && !(s.cars.some(x => x !== c && x.starter))) c.starter = true;
  const d = newGame(s.profileName);
  for (const k in d) if (s[k] === undefined) s[k] = d[k];
  for (const k in d.settings) if (s.settings[k] === undefined) s.settings[k] = d.settings[k];
  for (const k in d.stats) if (s.stats[k] === undefined) s.stats[k] = d.stats[k];
  return s;
}

// ---------- 時間 ----------
export function dateOf(min = S.min) {
  const day = Math.floor(min / 1440);
  const d = new Date(BASE_DATE.getTime() + day * 86400000);
  const m = Math.floor(min % 1440);
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), wd: d.getDay(), h: Math.floor(m / 60), mi: m % 60, day: day + 1, hour: m / 60 };
}
export const WD = ['日', '月', '火', '水', '木', '金', '土'];
export function season(mo) { return mo >= 3 && mo <= 5 ? 1 : mo >= 6 && mo <= 8 ? 2 : mo >= 9 && mo <= 11 ? 3 : 4; }
export const SEASON_NAMES = ['', '春', '夏', '秋', '冬'];
export function seasonKey(mo) { return ['', 'spring', 'summer', 'autumn', 'winter'][season(mo)]; }
export function fmtTime(h, mi, c24 = true) { if (c24) return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; const ap = h < 12 ? '午前' : '午後'; return `${ap}${h % 12 || 12}:${String(mi).padStart(2, '0')}`; }
export function gameMinPerSec() { return S.timeRate.game / Math.max(0.1, S.timeRate.real); }
export function activeEvents(dt = dateOf()) { return EVENTS.filter(e => (e.m === 0 || e.m === dt.mo) && dt.d >= e.d1 && dt.d <= e.d2); }
export function outsideTemp(dt = dateOf()) {
  const base = [0, 6, 7, 10, 15, 20, 23, 27, 28, 25, 19, 13, 8][dt.mo];
  return base + Math.sin((dt.hour - 9) / 24 * Math.PI * 2) * 4;
}
// 天気（日ごとに決まる）
// 月（30日でひとまわり）と台風
export function moonPhase(day = dateOf().day) { return ((day + 7) % 30) / 30; }
export function fullMoonNight(dt = dateOf()) { return Math.abs(moonPhase(dt.day) - 0.5) < 0.034 && (dt.h >= 19 || dt.h < 5); }
export function isTyphoon(dt = dateOf()) { return (dt.mo === 8 || dt.mo === 9) && G.hash(dt.day, 31, 97) < 0.07; }
export function weatherOf(dt = dateOf()) {
  if (isTyphoon(dt)) return 'rain';
  const r = G.hash(dt.day, 7, 99);
  const rainy = dt.mo === 6 ? 0.45 : dt.mo === 9 ? 0.3 : 0.16;
  const hr = G.hash(dt.day, Math.floor(dt.hour / 6), 98);
  if (r < rainy && hr < 0.7) return dt.mo === 1 || dt.mo === 2 ? (r < 0.05 ? 'snow' : 'rain') : 'rain';
  return r < rainy + 0.2 ? 'cloud' : 'sun';
}
export const WEATHER_NAMES = { sun: '晴れ', cloud: 'くもり', rain: '雨', snow: '雪' };

// ---------- 気分など ----------
export function tickStats(dmin, ctx) {
  const s = S.stats;
  const k = dmin;
  // 1分（ゲーム内）あたりの変化。1日＝1440分
  // おなか：朝・昼・夜に1食ずつ食べてちょうどいいくらい（寝ている間はゆっくり）
  s.hunger = Math.max(0, s.hunger - (ctx.sleeping ? 0.025 : 0.07) * k * (ctx.working ? 1.2 : 1));
  // 眠気：1日（24時間）寝ないで起きているとMAX
  if (!ctx.sleeping) s.sleep = Math.min(100, s.sleep + (100 / 1440) * k * (ctx.working ? 1.15 : 1));
  // おふろ：1日1回入れば大丈夫
  s.hyg = Math.max(0, s.hyg - 0.045 * k * (ctx.working ? 1.3 : 1));
  // 気分：ほうっておくと少しずつ下がる。1日に1回楽しいことをすればOK（バイト中は変わらない）
  if (ctx.working) return;
  let d = ctx.sleeping ? 0 : -0.008;
  if (s.hunger < 25) d -= (25 - s.hunger) * 0.004;
  if (s.sleep > 75) d -= (s.sleep - 75) * 0.004;
  if (s.hyg < 25) d -= (25 - s.hyg) * 0.003;
  if ((ctx.weather === 'rain' || ctx.weather === 'snow') && !ctx.indoor && !ctx.driving && S.hands?.L !== 'umbrella' && S.hands?.R !== 'umbrella') d -= S.inv?.bousai ? 0.008 : 0.02;   // 防災セットがあると下がりにくい
  if (ctx.comfort) d += Math.min(0.02, ctx.comfort * 0.001);
  if (ctx.driving) d += S.inv.earphones ? 0.015 : 0.008;
  if (ctx.event) d += 0.01;
  if (ctx.pet && !ctx.sleeping) d += 0.006;
  if (d < 0 && S.built && S.built.fountain) d *= 0.7;
  s.mood = Math.max(0, Math.min(100, s.mood + d * k));
}
export function moodLevel(m = S.stats.mood) { return m >= 65 ? 2 : m >= 35 ? 1 : 0; }
export const MOOD_NAMES = ['しょんぼり', 'ふつう', 'ごきげん'];

// ---------- インベントリ ----------
export function has(id, n = 1) { return (S.inv[id] || 0) >= n; }
export function give(id, n = 1) {
  S.inv[id] = (S.inv[id] || 0) + n;
  const it = ITEMS[id];
  if (it && it.uses && S.uses[id] === undefined) S.uses[id] = it.uses;
  if (id === 'bait' && S.uses.bait === undefined) S.uses.bait = 10;
  if (id === 'detergent' && S.uses.detergent === undefined) S.uses.detergent = 20;
}
export function take(id, n = 1) { if (!has(id, n)) return false; S.inv[id] -= n; if (S.inv[id] <= 0) delete S.inv[id]; return true; }
// 「回数つき」の消耗品を1回使う
export function useOnce(id, per = { bait: 10, detergent: 20 }) {
  if (!has(id)) return false;
  const max = per[id] || (ITEMS[id] && ITEMS[id].uses) || 1;
  if (S.uses[id] === undefined) S.uses[id] = max;
  S.uses[id]--;
  if (S.uses[id] <= 0) { take(id); if (has(id)) S.uses[id] = max; else delete S.uses[id]; }
  return true;
}
// 所得税の対象にしないお金（銀行・ローン・返金など自分のお金の移動）
const NOT_INCOME = /銀行から引き出|ローン|借り|返金|給付金|おつり/;
export function addMoney(v, why = '') {
  S.money += v; if (v > 0) S.totalEarned += v;
  if (v > 0 && S.bills && !NOT_INCOME.test(why)) S.bills.income = (S.bills.income || 0) + v;
  S.log.unshift({ t: S.min, v, why }); if (S.log.length > 80) S.log.length = 80;
}

// ---------- 店 ----------
export function priceOf(chainId, itemId) {
  const c = CHAINS[chainId], it = ITEMS[itemId]; if (!it) return 0;
  let p = it.p;
  if (c && c.disc) p *= c.disc;
  if (c && c.prem) p *= c.prem;
  const ev = activeEvents();
  p = priceHook(chainId, p);
  for (const e of ev) { if (e.sale && c && c.kind === 'super') p *= e.sale; if (e.convSale && c && c.kind === 'conv') p *= e.convSale; if (e.m === 2 && itemId === 'choco') p *= 0.5; }
  return Math.max(1, Math.round(p));
}
let priceHook = (c, p) => p;
export function setPriceHook(f) { priceHook = f; }
export function shopItems(chainId) { const c = CHAINS[chainId]; return (c.buy || []).filter(id => ITEMS[id]); }
export function sellPrice(chainId, itemId) {
  const c = CHAINS[chainId], it = ITEMS[itemId]; if (!it || it.nosell) return 0;
  let p = it.sell ?? Math.round(it.p * 0.3);
  if (c.sellBonus) p *= c.sellBonus;
  if ((it.cat === 'fish') && S.inv.cooler) p *= 1.2;
  if (S.built && S.built.market) p *= 1.1;
  for (const e of activeEvents()) { if (e.fishBonus && it.cat === 'fish' && c.kind === 'fishmarket') p *= e.fishBonus; if (e.bugBonus && it.cat === 'bug' && c.kind === 'bugshop') p *= e.bugBonus; }
  return Math.max(0, Math.round(p));
}
export function sellable(chainId) {
  const c = CHAINS[chainId]; if (!c.sellCat) return [];
  return Object.keys(S.inv).filter(id => ITEMS[id] && c.sellCat.includes(ITEMS[id].cat) && !ITEMS[id].nosell && !(ITEMS[id].cat === 'tool' && id === 'fishing_set'));
}
export function buy(chainId, itemId, n = 1) {
  const p = priceOf(chainId, itemId) * n;
  if (S.money < p) return { ok: false, msg: 'お金が足りません' };
  addMoney(-p, `${CHAINS[chainId].n}で${ITEMS[itemId].n}`);
  if (ITEMS[itemId].cat === 'clothes') { if (!S.clothes.includes(itemId)) S.clothes.push(itemId); }
  else give(itemId, n);
  emit('buy', { id: itemId, n, money: p });
  return { ok: true, msg: `${ITEMS[itemId].n} を買いました（${yen(p)}）` };
}
export function sell(chainId, itemId, n = 1) {
  if (!has(itemId, n)) return { ok: false, msg: '持っていません' };
  const p = sellPrice(chainId, itemId) * n;
  take(itemId, n); addMoney(p, `${ITEMS[itemId].n}を売却`); emit('sell', { id: itemId, n, money: p });
  return { ok: true, msg: `${ITEMS[itemId].n} を ${yen(p)} で売りました` };
}
export function yen(v) { return (v < 0 ? '-' : '') + '¥' + Math.abs(Math.round(v)).toLocaleString('ja-JP'); }
// 食べる・飲む
export function eat(itemId) {
  const it = ITEMS[itemId]; if (!it || !take(itemId)) return null;
  const s = S.stats;
  s.hunger = Math.min(100, s.hunger + (it.eat || 0));
  s.mood = Math.min(100, s.mood + (it.mood || 0));
  if (it.sleep) s.sleep = Math.max(0, Math.min(100, s.sleep + it.sleep));
  emit('eat', { id: itemId });
  return it;
}
// 材料を持っているか（畑でとれた作物でも代わりになる）
export function hasIng(id, n = 1) {
  if (id === 'anyfish') return Object.keys(S.inv).some(k => ITEMS[k] && ITEMS[k].cat === 'fish' && !FISH.find(f => 'f_' + f.id === k && f.junk));
  return has(id, n) || (ING_ALT[id] && has(ING_ALT[id], n));
}
export function canCook(r) {
  for (const [id, n] of Object.entries(r.need)) {
    if (!hasIng(id, n)) return false;
  }
  return true;
}
export function cook(r) {
  if (!canCook(r)) return false;
  for (const [id, n] of Object.entries(r.need)) {
    if (id === 'anyfish') { const k = Object.keys(S.inv).find(k => ITEMS[k] && ITEMS[k].cat === 'fish' && !FISH.find(f => 'f_' + f.id === k && f.junk)); take(k); continue; }
    const it = ITEMS[id];
    if (!has(id, n) && ING_ALT[id]) { take(ING_ALT[id], n); continue; }   // 畑の作物を使う
    if (it && it.uses) { useOnce(id, { [id]: it.uses }); } else take(id, n);
  }
  S.stats.hunger = Math.min(100, S.stats.hunger + r.eat); S.stats.mood = Math.min(100, S.stats.mood + r.mood);
  S.bills.gas += 1;
  emit('cook', { id: r.id });
  return true;
}
export { RECIPES };

// ---------- 車 ----------
let carUid = 1;
export function buyCar(defId, colorIdx = 0) {
  const def = CARS.find(c => c.id === defId); if (!def) return { ok: false };
  if (S.money < def.p) return { ok: false, msg: 'お金が足りません' };
  addMoney(-def.p, `${def.n} を購入`);
  const uid = 'c' + Date.now().toString(36) + (carUid++);
  const plate = String(10 + Math.floor(Math.random() * 89)) + '-' + String(10 + Math.floor(Math.random() * 89));
  S.cars.push({ uid, id: defId, color: CAR_COLORS[colorIdx % CAR_COLORS.length], fuel: def.fuel ? def.fuel * (def.used ? 0.5 : 0.9) : 0, cond: def.used ? 75 : 100, plate, odo: def.used ? 60000 + Math.floor(Math.random() * 40000) : 0 });
  return { ok: true, uid, msg: `${def.n} を買いました。お店の前に置いてあります` };
}
export function giveCar(defId, colorIdx = 0) {
  const def = CARS.find(c => c.id === defId);
  const uid = 'c' + Date.now().toString(36) + (carUid++);
  S.cars.push({ uid, id: defId, color: CAR_COLORS[colorIdx % CAR_COLORS.length], fuel: def.fuel, cond: 100, plate: '12-34', odo: 0, ac: { on: false, temp: 24 }, win: false, locked: false, starter: true });
  return { uid };
}
export const carDef = (car) => CARS.find(c => c.id === car.id);
export function curCarObj() { return S.cars.find(c => c.uid === S.curCar) || null; }

// ---------- 家 ----------
export function houseDef(id) { return HOUSES.find(h => h.id === id); }
// 家具のテンプレートで部屋をまるごと入れかえる（上書き）
export function applyTemplate(id, ti) {
  const h = houseDef(id); if (!h || h.kind === 'tent') return false;
  const [w, d] = h.room;
  S.furn[id] = makeLayout(h.kind, w, d, ti).map(([fid, x, z, r]) => ({ id: fid, x, z, r })).filter(p => FURN_BY_ID[p.id]);
  S.dev[id] = []; (S.layoutTpl ||= {})[id] = ti;
  return true;
}
// 前のバージョンの初期配置のままの家は、新しい間取りの配置にする
// 釣りセットを持っていない人に、ポストでプレゼント
export function rodGift() {
  const held = S.hands && (S.hands.L === 'fishing_set' || S.hands.R === 'fishing_set');
  if (has('fishing_set') || held) return false;
  if ((S.post || []).some(p => p.item && p.item.id === 'fishing_set' && !p.got)) return false;
  (S.post ||= []).unshift({ id: 'rod' + Date.now(), kind: 'gift', from: 'つりぐのウミネコ', title: 'つりぐのウミネコから釣りセットのプレゼント', text: '釣りセットをなくしちゃった人へ。新しい釣りセットをどうぞ！海や川、池で釣りを楽しんでね', item: { id: 'fishing_set', n: ITEMS.fishing_set.n, ic: 'rod' }, got: false, read: false, at: Date.now() });
  trimPost(); return true;
}
export function migrateLayouts() {
  if (S.layoutV2) return; S.layoutV2 = true;
  for (const id of S.houses) {
    const h = houseDef(id); if (!h || h.kind === 'tent' || !S.furn[id]) continue;
    const old = (DEFAULT_FURN[h.kind] || DEFAULT_FURN.apt).map(a => a[0]).filter(f => FURN_BY_ID[f]).sort().join();
    const cur = S.furn[id].map(p => p.id).sort().join();
    if (old === cur) applyTemplate(id, 0);
  }
}
export function buyHouse(id, rent = false) {
  const h = houseDef(id); if (!h || S.houses.includes(id)) return { ok: false, msg: 'すでに持っています' };
  const cost = rent ? h.rent * 2 : h.p;   // 賃貸は敷金として2か月分
  if (S.money < cost) return { ok: false, msg: 'お金が足りません' };
  addMoney(-cost, rent ? `${h.n} を賃貸契約` : `${h.n} を購入`);
  S.houses.push(id); if (rent) S.rent[id] = true;
  const [w, d] = h.room;
  const df = h.kind === 'tent' ? DEFAULT_FURN.tent : makeLayout(h.kind, w, d, 0);
  (S.layoutTpl ||= {})[id] = 0;
  S.furn[id] = df.map(([fid, x, z, r]) => ({ id: fid, x: Math.max(-w / 2 + 0.5, Math.min(w / 2 - 0.5, x)), z: Math.max(-d / 2 + 0.4, Math.min(d / 2 - 0.4, z)), r })).filter(p => FURN_BY_ID[p.id]);
  S.dev[id] = [];
  S.home = id;
  if (h.field && !S.field) S.field = { loc: { x: G.HOUSE_LOTS[id].x + 18, z: G.HOUSE_LOTS[id].z - 18 }, own: true, tiles: Array.from({ length: 9 }, () => ({})) };
  return { ok: true, msg: rent ? `${h.n} を借りました。毎月 ${yen(h.rent)} です` : `${h.n} を買いました。今日からここが家です` };
}

// ---------- 光熱費 ----------
export function tickUtilities(dmin) {
  // 家電の電気（全部の家）
  let kw = 0;
  for (const hid of S.houses) {
    const list = S.furn[hid] || [], dev = S.dev[hid] || [];
    list.forEach((p, i) => {
      const def = FURN_BY_ID[p.id]; if (!def || !def.act) return;
      const st = dev[i] || {};
      if (def.act === 'fridge') kw += POWER.fridge;
      else if (def.act === 'washer' && st.run) kw += POWER.washer;
      else if (st.on && POWER[def.act]) kw += POWER[def.act];
    });
  }
  S.bills.kwh += kw * dmin / 60;
}
// 所得税：1か月の収入から基礎控除 2万円を引いて、5% / 10% / 20% の3段階
export const INCOME_DED = 20000;
export function incomeTaxOf(inc) {
  const t = Math.max(0, inc - INCOME_DED); let tax = 0;
  tax += Math.min(t, 50000) * 0.05; tax += Math.max(0, Math.min(t, 200000) - 50000) * 0.10; tax += Math.max(0, t - 200000) * 0.20;
  return Math.round(tax / 10) * 10;
}
export function monthlyBills() {
  const b = S.bills;
  const itax = incomeTaxOf(b.income || 0);
  const elec = BILLS.elecBase + Math.round(b.kwh * BILLS.elecPerKwh);
  const water = BILLS.waterBase + Math.round(b.water * BILLS.waterPerUse);
  const gas = BILLS.gasBase + Math.round(b.gas * BILLS.gasPerUse);
  const tax = BILLS.residentTax;
  let prop = 0, rent = 0;
  for (const hid of S.houses) { const h = houseDef(hid); if (S.rent[hid]) rent += h.rent; else prop += Math.round(h.p * BILLS.propertyRate); }
  const car = S.cars.filter(c => carDef(c).type !== 'bicycle').length * BILLS.carTax;
  const camp = S.houses.includes('tent') && S.home === 'tent' ? BILLS.campFee : 0;
  const field = S.field && !S.field.own ? BILLS.fieldRent : 0;
  const onlyTent = S.houses.length === 1 && S.home === 'tent';
  const sol = S.built && S.built.solar ? 0.5 : 1;
  const lines = [['電気代', onlyTent ? 0 : Math.round(elec * sol)], ['水道代', onlyTent ? 0 : Math.round(water * sol)], ['ガス代', onlyTent ? 0 : Math.round(gas * sol)], ['住民税', tax], ['所得税', itax], ['固定資産税', prop], ['家賃', rent], ['自動車税', car], ['キャンプ場利用料', camp], ['畑のレンタル料', field]].filter(l => l[1] > 0);
  return { lines, total: lines.reduce((a, l) => a + l[1], 0), kwh: b.kwh, income: b.income || 0 };
}
// 請求書をポストに届ける（払うのはポストから）
export function issueBill(mo) {
  const r = monthlyBills();
  S.bills.kwh = 0; S.bills.water = 0; S.bills.gas = 0; S.bills.income = 0;
  if (r.total <= 0) return null;
  const day = dateOf().day;
  const bill = { id: 'b' + Date.now(), kind: 'bill', mo, from: 'まちの役所・電力ガス水道', title: `${mo}月分の生活費の請求書`, lines: r.lines, amount: r.total, kwh: +r.kwh.toFixed(1), due: day + 10, paid: false, read: false, at: Date.now() };
  (S.post ||= []).unshift(bill); trimPost();
  return bill;
}
export function payBill(b, late = false) {
  if (b.paid) return false;
  const total = late ? Math.round(b.amount * 1.1) : b.amount;
  addMoney(-total, `${b.mo}月の生活費${late ? '（延滞金つき）' : ''}`);
  b.paid = true; b.read = true; b.paidTotal = total;
  S.bills.history.unshift({ mo: b.mo, total, lines: b.lines, kwh: b.kwh });
  if (S.bills.history.length > 24) S.bills.history.length = 24;
  return true;
}
// 期限切れの請求書は延滞金（10%）つきで自動で引き落とし
export function checkOverdue() {
  const day = dateOf().day, done = [];
  for (const b of S.post || []) if (b.kind === 'bill' && !b.paid && day > b.due) { payBill(b, true); done.push(b); }
  return done;
}
export function unreadPost() { return (S.post || []).filter(m => !m.read || (m.kind === 'bill' && !m.paid) || (m.kind === 'gift' && !m.got)).length; }
export function trimPost() { if (S.post.length > 60) { const keep = S.post.filter((m, i) => i < 60 || (m.kind === 'bill' && !m.paid) || (m.kind === 'gift' && !m.got)); S.post = keep; } }
export function payMonthly(mo) {
  const r = monthlyBills();
  addMoney(-r.total, `${mo}月の生活費（光熱費・税金など）`);
  S.bills.history.unshift({ mo, total: r.total, lines: r.lines, kwh: +S.bills.kwh.toFixed(1) });
  if (S.bills.history.length > 24) S.bills.history.length = 24;
  S.bills.kwh = 0; S.bills.water = 0; S.bills.gas = 0; S.bills.income = 0;
  return r;
}

// ---------- 釣り・虫・貝 ----------
function weighted(list) { let t = Math.random() * list.reduce((a, x) => a + x.w, 0); for (const x of list) { t -= x.w; if (t <= 0) return x; } return list[0]; }
export function rollFish(water) {
  const dt = dateOf(), se = season(dt.mo), isNight = dt.h < 5 || dt.h >= 19;
  const moon = fullMoonNight(dt);
  const list = FISH.filter(f => (f.w === water || f.w === 'any') && (f.t === 'any' || (f.t === 'night') === isNight) && (!f.moon || moon)).map(f => {
    let w = f.r; if (f.s && f.s !== se) w *= 0.25; if (S.inv.lure && f.sell >= 800) w *= 1.6; return { f, w };
  });
  const pick = weighted(list).f;
  const cm = pick.cm ? +(pick.cm[0] + Math.random() * Math.random() * (pick.cm[1] - pick.cm[0])).toFixed(1) : 0;
  return { ...pick, size: cm };
}
export function rollClam() {
  const se = season(dateOf().mo);
  const pick = weighted(CLAMS.map(c => ({ c, w: c.r * (se === 1 || se === 2 ? 1 : 0.6) }))).c;
  return pick;
}
export function bugCandidates(zone) {
  const dt = dateOf(), se = season(dt.mo), isNight = dt.h < 5 || dt.h >= 19;
  const moon = fullMoonNight(dt);
  return BUGS.filter(b => b.z === zone && (b.t === 'any' || (b.t === 'night') === isNight) && (!b.moon || moon)).map(b => ({ b, w: b.r * (b.s && b.s !== se ? (se === 4 ? 0.05 : 0.2) : 1) * (isNight && S.inv.lantern ? 1.4 : 1) }));
}
export function rollBug(zone) { const c = bugCandidates(zone); return c.length ? weighted(c).b : null; }
export function logCatch(kind, id, size) {
  const L = S[kind]; const e = L[id] || (L[id] = { n: 0, max: 0 });
  e.n++; if (size && size > e.max) e.max = size;
  emit('catch', { kind: kind.replace('Log', ''), id, size });
  return e.n === 1;
}
// ---------- できごとの通知（ミッション・レベルなどが受けとる） ----------
const _ls = [];
export function onEvent(f) { _ls.push(f); }
export function emit(ev, d = {}) { for (const f of _ls) { try { f(ev, d); } catch (e) { console.warn(e); } } }

// ---------- 畑 ----------
export function fieldDailyGrowth() {
  if (!S.field) return;
  for (const t of S.field.tiles) {
    if (!t.crop) continue;
    if (t.watered) { t.grow = (t.grow || 0) + (t.fert ? 1.5 : 1); }
    t.watered = false;
  }
}
export function cropReady(t) { return t.crop && (t.grow || 0) >= CROPS[t.crop].days; }

// ---------- 実績 ----------
export function achieve(key, name) { if (S.achievements[key]) return false; S.achievements[key] = { n: name, t: S.min }; return true; }

// ---------- 焼いて食べる（魚・貝・作物） ----------
export function grillable() {
  return Object.keys(S.inv).filter(id => {
    const it = ITEMS[id]; if (!it) return false;
    if (it.cat === 'fish') return !FISH.find(f => 'f_' + f.id === id && f.junk);
    if (it.cat === 'clam') return id !== 'c_stone';
    if (it.cat === 'crop') return id !== 'sunflower_c';
    if (it.cat === 'forage') return !!it.grill || !!it.eat;
    return false;
  });
}
export function grillEffect(id) {
  const it = ITEMS[id], v = it.sell || 50;
  if (it.cat === 'fish') return { eat: Math.round(Math.max(12, Math.min(60, 12 + v / 40))), mood: Math.round(Math.min(25, 4 + v / 250)) };
  if (it.cat === 'clam') return { eat: 6 + Math.round(Math.min(10, v / 30)), mood: 3 };
  if (it.cat === 'forage') return { eat: (it.grill || it.eat || 5) + 4, mood: 5 + Math.round(Math.min(20, v / 300)) };
  return { eat: Math.round(Math.max(8, Math.min(40, 8 + v / 25))), mood: 4 };
}
export function grillEat(id) {
  if (!take(id)) return null;
  const e = grillEffect(id);
  S.stats.hunger = Math.min(100, S.stats.hunger + e.eat); S.stats.mood = Math.min(100, S.stats.mood + e.mood);
  S.bills.gas += 0.3;
  return { n: ITEMS[id].n, ...e };
}

export function rollForage(zone) {
  const se = season(dateOf().mo);
  const c = FORAGE.filter(f => f.z === zone).map(f => ({ f, w: f.r * (f.s && f.s !== se ? 0.12 : 1) }));
  if (!c.length) return null;
  let t = Math.random() * c.reduce((a, x) => a + x.w, 0); for (const x of c) { t -= x.w; if (t <= 0) return x.f; } return c[0].f;
}
