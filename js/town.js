// まちの人：おねがいごと・仲良し度・なかよしの手紙・誕生日・日記・ペット
import * as GM from './game.js';
import * as G from './worldgen.js';
import { ITEMS, FISH, FORAGE, CHAINS, NPC_SPECIES } from './data.js';
import { feat } from './progress.js';

const S = () => GM.S;
export function T() { return S().town ||= { reqs: [], today: null, lastDay: -1, gifts: {} }; }
const rnd = Math.random;
const pick = (a) => a[Math.floor(rnd() * a.length)];

// ---------- 仲良し度 ----------
export const hearts = (f) => Math.min(5, Math.floor((f || 0) / 4));
export const heartStr = (f) => '♥'.repeat(hearts(f)) + '♡'.repeat(5 - hearts(f));
export const FRIEND_RANK = ['しりあい', 'ちょっと知ってる', 'ともだち', 'なかよし', 'しんゆう', '大親友'];
// NPC の誕生日（名前からきまる）
export function npcBday(key) { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { m: 1 + (h % 12), d: 1 + ((h >> 4) % 28) }; }
export function isNpcBday(key) { const b = npcBday(key), d = GM.dateOf(); return b.m === d.mo && b.d === d.d; }
export function isMyBday() { const b = S().bday, d = GM.dateOf(); return !!b && b.m === d.mo && b.d === d.d; }

// 仲良しのお礼（1日1回、ハート3以上でときどき）
const SMALL_GIFTS = ['melonpan', 'choco', 'pudding', 'tea', 'onigiri_sake', 'dorayaki', 'apple', 'mikan', 'cafe_latte'];
export function friendGift(rec) {
  const d = GM.dateOf().day;
  if (hearts(rec.f) < 3 || rec.giftDay === d || rnd() > 0.3) return null;
  rec.giftDay = d; const id = pick(SMALL_GIFTS.filter(i => ITEMS[i])); GM.give(id, 1); return id;
}

// ---------- おねがいごと ----------
const ITEM_WANTS = () => [...FISH.filter(f => !f.junk && (f.rare || 0) < 2).slice(0, 10).map(f => 'f_' + f.id), ...FORAGE.slice(0, 8).map(f => 'g_' + f.id), 'melonpan', 'onigiri_tuna', 'apple', 'tomato', 'egg', 'milk'].filter(id => ITEMS[id]);
export function activeReqs() { const t = T(), day = GM.dateOf().day; t.reqs = t.reqs.filter(r => !r.done && day - r.day <= 3); return t.reqs; }
export function reqOf(key) { return activeReqs().find(r => r.key === key); }
export function makeRequest(ped, px, pz) {
  if (!feat('requests') || activeReqs().length >= 3 || reqOf(ped.key)) return null;
  const type = pick(['deliver', 'deliver', 'item', 'item', 'cat']), day = GM.dateOf().day;
  const r = { id: 'r' + Date.now(), key: ped.key, name: ped.name, spn: ped.sp.n, x: +ped.x.toFixed(1), z: +ped.z.toFixed(1), type, day, done: false };
  if (type === 'deliver') {
    const list = G.nearestFacilities(px, pz, f => f.chain && CHAINS[f.chain] && f._dd !== 0, 30, 18).filter(f => f._d > 350 && f._d < 1800);
    if (!list.length) return null;
    const f = pick(list); r.fac = { n: f.name, x: f.doorX, z: f.doorZ }; r.money = Math.round((500 + f._d * 0.6) / 10) * 10;
    r.txt = `この荷物を「${f.name}」までとどけてくれない？`;
  } else if (type === 'item') {
    const id = pick(ITEM_WANTS()); r.item = id; r.money = Math.round(((ITEMS[id].p || 200) * 2 + 300) / 10) * 10;
    r.txt = `${ITEMS[id].n}がほしいなあ…。持ってきてくれたら、お礼するよ！（ここで待ってるね）`;
  } else {
    let cx = 0, cz = 0;
    for (let k = 0; k < 20; k++) { const a = rnd() * Math.PI * 2, d = 140 + rnd() * 220; cx = px + Math.cos(a) * d; cz = pz + Math.sin(a) * d; if (!G.blockedWater(cx, cz) && !G.isWaterZone(G.zoneAtPos(cx, cz))) break; }
    r.cat = { x: +cx.toFixed(1), z: +cz.toFixed(1), carry: false }; r.money = 1500;
    r.txt = 'うちのネコがいなくなっちゃった…。このへんにいると思うんだけど、さがしてくれない？（ここで待ってるね）';
  }
  return r;
}
export function acceptRequest(r) { T().reqs.push(r); return r; }
export function cancelRequest(id) { const t = T(); t.reqs = t.reqs.filter(r => r.id !== id); }
// 終わったとき
export function completeRequest(r) {
  r.done = true;
  const rec = S().npc[r.key] || (S().npc[r.key] = { f: 0, met: 1, last: -1 });
  rec.f += r.type === 'cat' ? 4 : 3;
  GM.addMoney(r.money, `${r.name}のおねがい`);
  GM.emit('request', { type: r.type });
  dayLog('req', r.name);
  return rec;
}

// ---------- なかよしの手紙・誕生日（1日1回） ----------
const LETTERS = ['この前はありがとう！また会おうね', '新しいカフェを見つけたよ。こんど行こう！', '今日は海がきれいだったよ', 'つくりすぎたから、おすそわけ！', 'いつも話しかけてくれてうれしいな', '雨の日は家でのんびりしてるよ'];
export function dailyTown(onMail) {
  const t = T(), d = GM.dateOf();
  if (t.lastDay === d.day) return; t.lastDay = d.day;
  closeDiary();
  const npcs = Object.entries(S().npc || {});
  if (feat('friendMail')) for (const [key, rec] of npcs) {
    if (rec.f < 8 || rnd() > 0.15) continue;
    const name = key.split('_')[0], withGift = rnd() < 0.5, gid = withGift ? pick(SMALL_GIFTS.filter(i => ITEMS[i])) : null;
    (S().post ||= []).unshift({ id: 'n' + Date.now() + key, kind: gid ? 'gift' : 'letter', from: name, title: gid ? `${name}さんからのおすそわけ` : `${name}さんからの手紙`, text: pick(LETTERS), item: gid ? { id: gid, n: ITEMS[gid].n, ic: ITEMS[gid].ic } : null, got: false, read: false, at: Date.now() });
    onMail && onMail(name);
  }
  // 自分の誕生日
  if (feat('birthday') && isMyBday() && S().bdayYear !== d.y) {
    S().bdayYear = d.y;
    GM.give('cake', 1); S().stats.mood = Math.min(100, S().stats.mood + 30);
    for (const [key, rec] of npcs) if (rec.f >= 8) (S().post ||= []).unshift({ id: 'b' + Date.now() + key, kind: 'gift', from: key.split('_')[0], title: `${key.split('_')[0]}さんから誕生日プレゼント`, text: 'おたんじょうびおめでとう！すてきな1年になりますように', item: { id: 'gift_sweets', n: ITEMS.gift_sweets ? ITEMS.gift_sweets.n : 'おかし', ic: 'gift' }, got: false, read: false, at: Date.now() });
    return 'bday';
  }
}

// ---------- 日記 ----------
function today() { const t = T(), d = GM.dateOf(); if (!t.today || t.today.day !== d.day) { closeDiary(); t.today = { day: d.day, mo: d.mo, d: d.d, wd: d.wd, c: {} }; } return t.today; }
export function dayLog(k, v = 1) { const c = today().c; if (typeof v === 'number') c[k] = (c[k] || 0) + v; else (c[k] ||= []).includes(v) || c[k].push(v); }
function diaryText(c) {
  const L = [];
  if (c.fish) L.push(`魚を${c.fish}匹つった`); if (c.bug) L.push(`虫を${c.bug}匹つかまえた`); if (c.clam) L.push(`貝を${c.clam}こほった`); if (c.forage) L.push(`森の幸を${c.forage}こひろった`); if (c.crop) L.push(`畑で${c.crop}回しゅうかくした`);
  if (c.job) L.push(`バイトを${c.job}回がんばった`); if (c.earned) L.push(`${GM.yen(c.earned)}かせいだ`);
  if (c.drive >= 100) L.push(`車で${(c.drive / 1000).toFixed(1)}km走った`); if (c.walk >= 100) L.push(`${(c.walk / 1000).toFixed(1)}km歩いた`);
  if (c.island) L.push(`${c.island.join('・')}に行った`); if (c.highway) L.push(`高速道路に${c.highway}回のった`);
  if (c.talk) L.push(`まちの人と${c.talk}回話した`); if (c.gift) L.push(`プレゼントを${c.gift}回あげた`); if (c.req) L.push(`${c.req.join('さん・')}さんのおねがいをかなえた`);
  if (c.cook) L.push(`料理を${c.cook}回つくった`); if (c.photo) L.push(`写真を${c.photo}枚とった`); if (c.pet) L.push('ペットとあそんだ'); if (c.lvl) L.push(`レベル${c.lvl}になった`);
  return L;
}
export function closeDiary() {
  const t = T(); if (!t.today) return;
  const lines = diaryText(t.today.c); if (lines.length || t.today.note) {
    const D = S().diary ||= []; const ex = D.find(e => e.day === t.today.day);
    const e = ex || { day: t.today.day, mo: t.today.mo, d: t.today.d, wd: t.today.wd }; e.lines = lines; e.note = t.today.note || e.note || '';
    if (!ex) D.unshift(e); if (D.length > 90) D.length = 90;
  }
  t.today = null;
}
export function diaryList() { const t = T(), cur = today(); return [{ day: cur.day, mo: cur.mo, d: cur.d, wd: cur.wd, lines: diaryText(cur.c), note: cur.note || '', now: true }, ...(S().diary || []).filter(e => e.day !== cur.day)]; }
export function setNote(day, text) { const cur = today(); if (cur.day === day) cur.note = text; else { const e = (S().diary || []).find(x => x.day === day); if (e) e.note = text; } }

// ---------- ペット ----------
export const PET_KINDS = [['inu', 'いぬ', 0xc89a6a], ['neko', 'ねこ', 0xf4d8a8], ['usagi', 'うさぎ', 0xf8f4f0], ['hiyoko', 'ひよこ', 0xffe06a], ['pengin', 'ペンギン', 0x3a4a6a], ['risu', 'りす', 0xd89050]].filter(([k]) => NPC_SPECIES.find(s => s.k === k));
export function pet() { return S().pet || null; }
export function adoptPet(kind, name) { S().pet = { kind, name: name || PET_KINDS.find(p => p[0] === kind)[1] + 'ちゃん', hunger: 80, love: 20, born: GM.dateOf().day, walk: 0, petDay: -1 }; GM.give('petfood', 3); return S().pet; }
export function tickPet(dmin, walking, d) {
  const p = pet(); if (!p) return;
  p.hunger = Math.max(0, p.hunger - dmin * 0.045);
  if (p.hunger < 20) p.love = Math.max(0, p.love - dmin * 0.01);
  if (walking && d > 0) { p.walk += d; while (p.walk >= 1000) { p.walk -= 1000; p.love = Math.min(100, p.love + 5); dayLog('pet'); } }
}
export function feedPet() { const p = pet(); if (!p || !GM.take('petfood')) return false; p.hunger = Math.min(100, p.hunger + 45); p.love = Math.min(100, p.love + 3); dayLog('pet'); return true; }
export function petPet() { const p = pet(); if (!p) return false; const d = GM.dateOf(); const k = d.day * 24 + d.h; if (p.petHour === k) return false; p.petHour = k; p.love = Math.min(100, p.love + 2); S().stats.mood = Math.min(100, S().stats.mood + 3); dayLog('pet'); return true; }

// できごと → 日記
GM.onEvent((ev, d) => {
  if (ev === 'catch') dayLog(d.kind);
  else if (ev === 'job') { dayLog('job'); dayLog('earned', d.pay || 0); }
  else if (ev === 'move') dayLog(d.mode, d.d);
  else if (ev === 'island' && d.n && d.n !== '本島') dayLog('island', d.n);
  else if (['highway', 'talk', 'gift', 'cook', 'photo'].includes(ev)) dayLog(ev);
});
export function noteLevel(l) { today().c.lvl = l; }
