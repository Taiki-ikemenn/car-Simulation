// 画面（タイトル・ポーズ・ショップ・マップ・ヘルプ・スマートウォッチのアプリ）
import { CHANGELOG } from './changelog.js';
import * as G from './worldgen.js';
import * as GM from './game.js';
import { S } from './game.js';
import { ITEMS, CHAINS, CARS, HOUSES, CAR_COLORS, CROPS, FISH, BUGS, CLAMS, EVENTS, JOB_TYPES, FUEL_PRICE, CLOTHES, RECIPES } from './data.js';
import { FURNITURE, FURN_BY_ID, CAT_GROUPS, CAT_NAMES, POWER } from './furniture.js';
import { icon, hydrateIcons } from './icons.js';
import { drawMap, KIND_COLOR, KIND_NAMES, SELL_NAMES, routeLength, findRoute as findRouteUI, routeLength as routeLenUI } from './mapdraw.js';
import { runJob } from './jobs.js';
import * as SV from './save.js';
import * as AU from './audio.js';
import { templatesOf } from './houselayout.js';
import * as PR from './progress.js';
import * as TW from './town.js';
import * as NT from './nature.js';
import * as D from './drive.js';
import * as H from './hobby.js';
import * as MY from './mystery.js';
import * as GA from './gather.js';
import * as PL from './places.js';
import * as CV from './conv.js';
import * as CI from './civic.js';
import * as TR from './transit.js';
import { HELP_TABS } from './help.js';
import { registerPrint } from './furniture.js';

export const APP_VERSION = '3.27.1';   // バージョン（ここだけ変えればOK）
let api;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yen = (v) => GM.yen(v);
export function initUI(a) {
  api = a;
  $('panelClose').onclick = () => closePanel();
  $('panelBack').onclick = () => backPanel();
  $('watchClose').onclick = () => closeWatch();
  $('watch').addEventListener('pointerdown', (e) => { if (e.target.id === 'watch') closeWatch(); });
}

// ---------- 通知 ----------
export function toast(msg, type = '', ic = 'info') {
  try { CV.logNote(msg, type, ic); } catch {}
  const box = $('toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + type;
  el.innerHTML = icon(ic, 20) + `<span>${esc(msg)}</span>`;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3400);
}

// ---------- パネル ----------
let stack = [];
export function isPauseMenu() { const t = stack[stack.length - 1]; return !!(t && t.cls === 'pause-sheet' && !$('panel').classList.contains('hidden')); }
export function isBlocking() { return !$('panel').classList.contains('hidden') || !$('watch').classList.contains('hidden') || !$('dialog').classList.contains('hidden'); }
export function openPanel(cfg) { stack.push(cfg); showPanel(cfg); AU.sfx('open'); }
function showPanel(cfg) {
  const p = $('panel'); p.classList.remove('hidden');
  p.querySelector('.panel-box').className = 'panel-box ' + (cfg.cls || '');
  $('panelTitle').textContent = cfg.title;
  $('panelIcon').innerHTML = icon(cfg.icon || 'info', 22);
  $('panelIcon').style.background = cfg.color || 'var(--acc)';
  $('panelBack').style.visibility = stack.length > 1 ? 'visible' : 'hidden';
  $('panelMoney').textContent = S ? yen(S.money) : '';
  const tabs = $('panelTabs'); tabs.innerHTML = '';
  if (cfg.tabs) {
    if (!cfg.tab) cfg.tab = cfg.tabs[0][0];
    for (const [k, label, ic] of cfg.tabs) {
      const b = document.createElement('button'); b.className = 'tab' + (k === cfg.tab ? ' on' : ''); b.innerHTML = (ic ? icon(ic, 16) : '') + label;
      b.onclick = () => { cfg.tab = k; AU.sfx('click'); showPanel(cfg); }; tabs.appendChild(b);
    }
  }
  const body = $('panelBody'); body.innerHTML = ''; body.scrollTop = 0;
  cfg.render(body, cfg.tab, () => { const st = body.scrollTop; showPanel(cfg); $('panelBody').scrollTop = st; });
  hydrateIcons(body);
}
export function refreshPanel() { if (stack.length) { const st = $('panelBody').scrollTop; showPanel(stack[stack.length - 1]); $('panelBody').scrollTop = st; } }
function backPanel() { const c = stack.pop(); if (c && c.onClose) c.onClose(); if (stack.length) showPanel(stack[stack.length - 1]); else $('panel').classList.add('hidden'); AU.sfx('close'); }
export function closePanel() { while (stack.length) { const c = stack.pop(); if (c.onClose) c.onClose(); } $('panel').classList.add('hidden'); AU.sfx('close'); }
export function closeAll() { closePanel(); closeWatch(); closeDialog(); }
const h = (html) => html;
function itemCard(o) {
  return `<div class="item">${o.own ? `<span class="own">${esc(o.own)}</span>` : ''}<div class="row"><div class="ic" ${o.icStyle ? `style="${o.icStyle}"` : ''}>${icon(o.ic || 'box', 24)}</div><div><div class="nm">${esc(o.name)}</div>${o.price != null ? `<div class="pr">${o.price}</div>` : ''}</div></div>${o.desc ? `<div class="ds">${o.desc}</div>` : ''}<div class="acts">${o.acts || ''}</div></div>`;
}
function effectText(it) {
  const a = [];
  if (it.eat) a.push(`おなか +${it.eat}`); if (it.mood) a.push(`気分 +${it.mood}`); if (it.sleep) a.push(`眠気 ${it.sleep}`);
  if (it.uses) a.push(`${it.uses}回分`); if (it.desc) a.push(it.desc);
  return a.join('　');
}
const bind = (root, sel, fn) => root.querySelectorAll(sel).forEach(el => el.onclick = (e) => fn(el, e));

// ---------- 会話 ----------
let dlgClose = null;
export function dialog(name, text, opts = [['とじる', null]], onClose) {
  $('dialog').classList.remove('hidden');
  $('dlgName').textContent = name; $('dlgText').textContent = text;
  const o = $('dlgOpts'); o.innerHTML = '';
  dlgClose = onClose || null;
  opts.forEach(([label, fn, primary], i) => {
    const b = document.createElement('button'); b.className = 'btn' + (primary || i === 0 && opts.length > 1 ? ' primary' : ''); b.textContent = label;
    b.onclick = () => { closeDialog(true); if (fn) fn(); };
    o.appendChild(b);
  });
  AU.sfx('open');
}
export function closeDialog(silent) { if ($('dialog').classList.contains('hidden')) return; $('dialog').classList.add('hidden'); const c = dlgClose; dlgClose = null; if (c) c(); }
export function talkNPC(ped) {
  ped.talking = true; GM.emit('talk');
  const rec = S.npc[ped.key] || (S.npc[ped.key] = { f: 0, met: 0, last: -1 });
  const d = GM.dateOf();
  const night = d.h >= 19 || d.h < 5;
  const pool = ped.mood === 2 ? (night ? 'night' : 'happy') : ped.mood === 0 ? 'sad' : (Math.random() < 0.4 ? 'hint' : 'normal');
  import('./data.js').then(({ NPC_LINES }) => {
    const lines = NPC_LINES[pool];
    let text = lines[Math.floor(Math.random() * lines.length)];
    if (rec.met === 0) text = `はじめまして！${ped.name}だよ。${text}`;
    if (rec.f >= 10) text = `${S.profileName}さん！会えてうれしい！ ` + text;
    if (d.mo === 10 && d.d === 31 && Math.random() < 0.5) { text = 'ハッピーハロウィン！お菓子をどうぞ'; GM.give('choco'); }
    const bday = TW.isNpcBday(ped.key);
    if (bday) text = `じつは今日、わたしの誕生日なんだ！ ${text}`;
    rec.met++;
    const title = `${ped.name}（${ped.sp.n}）　${TW.heartStr(rec.f)}　${TW.FRIEND_RANK[TW.hearts(rec.f)]}`;
    const req = TW.reqOf(ped.key);
    const acts = [];
    if (req) {
      if (req.type === 'item' && GM.has(req.item)) acts.push([`${ITEMS[req.item].n}をわたす`, () => { GM.take(req.item); TW.completeRequest(req); AU.sfx('fanfare'); dialog(title, `わあ、${ITEMS[req.item].n}！ありがとう！これ、お礼だよ（${yen(req.money)}）`, [['どういたしまして', null]], () => ped.talking = false); }]);
      else if (req.type === 'cat' && req.cat.carry) acts.push(['ネコをかえす', () => { TW.completeRequest(req); AU.sfx('fanfare'); api.clearNav(); dialog(title, `ミケ！よかったあ…ほんとうにありがとう！お礼だよ（${yen(req.money)}）`, [['よかったね', null]], () => ped.talking = false); }]);
      else text = `${req.type === 'item' ? `${ITEMS[req.item].n}、見つかったら持ってきてね` : 'ネコ、見つかったかな…？'}　${text}`;
    }
    acts.push(['おしゃべりする', () => {
      if (rec.last !== d.day) { rec.last = d.day; rec.f += 1; S.stats.mood = Math.min(100, S.stats.mood + 4); api.setPedMood(ped, 2); }
      const gid = TW.friendGift(rec);
      import('./data.js').then(({ NPC_LINES }) => {
        const all = [...NPC_LINES.happy, ...NPC_LINES.hint]; let t2 = all[Math.floor(Math.random() * all.length)];
        if (gid) t2 = `いつもありがとう！これ、よかったらどうぞ（${ITEMS[gid].n}をもらった）`;
        const next = [['またね', null]];
        const nr = !req && rec.met > 1 && Math.random() < 0.35 ? TW.makeRequest(ped, api.P.x, api.P.z) : null;
        if (nr) { t2 += '　…あのね、ちょっとおねがいがあるんだけど、きいてくれる？'; next.unshift(['きく', () => dialog(title, nr.txt, [['ひきうける', () => { TW.acceptRequest(nr); AU.sfx('open'); toast(`おねがいをひきうけました（ごほうび ${yen(nr.money)}）`, 'good', 'heart'); if (nr.type === 'deliver') api.setNav(nr.fac.x, nr.fac.z, `とどけ先：${nr.fac.n}`); ped.talking = false; }], ['ごめんね', null]], () => ped.talking = false)]); }
        dialog(`${ped.name}（${ped.sp.n}）`, t2, next, () => ped.talking = false);
      });
    }]);
    acts.push(['プレゼントする', () => giftMenu(ped, rec)], ['じゃあね', null]);
    dialog(title, text, acts, () => { ped.talking = false; });
  });
}
function giftMenu(ped, rec) {
  const gifts = Object.keys(S.inv).filter(id => ITEMS[id] && (['food', 'crop', 'fish', 'bug', 'clam'].includes(ITEMS[id].cat) || id === 'flower_bouquet' || id === 'gift_sweets'));
  if (!gifts.length) { dialog(ped.name, 'プレゼントできるものを持っていません（食べ物・花束・菓子折りなど）', [['とじる', null]], () => ped.talking = false); return; }
  dialog(ped.name, '何をあげる？', [...gifts.slice(0, 8).map(id => [ITEMS[id].n, () => {
    GM.take(id); GM.emit('gift', { id }); const big = id === 'flower_bouquet' || id === 'gift_sweets';
    const bd = TW.isNpcBday(ped.key); rec.f += (big ? 3 : 1) + (bd ? 3 : 0); api.setPedMood(ped, 2); AU.sfx('catch');
    dialog(ped.name, bd ? '誕生日プレゼント！？ おぼえててくれたの？ ほんとうにありがとう！' : big ? 'わあ！ほんとうにうれしい！大切にするね' : 'ありがとう！うれしいな', [['どういたしまして', null]], () => ped.talking = false);
    if (rec.f >= 20 && GM.achieve('friend_' + ped.key, `${ped.name}と大親友`)) toast(`${ped.name}と大親友になりました！`, 'gold', 'heart');
  }]), ['やめる', null]], () => ped.talking = false);
}

// ---------- タイトル ----------
export function refreshTitle() {
  const menu = $('titleMenu'); if (!menu) return;
  document.querySelector('.title-foot').textContent = `v.${APP_VERSION}　・　たいアカウント対応`;
  const local = SV.loadLocal();
  const d = local ? GM.dateOf(local.min) : null;
  menu.innerHTML = `
    ${local ? `<button class="btn primary" id="tContinue">${icon('play', 22)} つづきから<small>${d.day}日目・${yen(local.money)}</small></button>` : ''}
    <button class="btn ${local ? '' : 'primary'}" id="tNew">${icon('sparkle', 22)} はじめから<small>テント・釣りセット・50万円</small></button>
    <button class="btn" id="tAcc">${icon('user', 22)} たいアカウント<small>${SV.cloud.user ? 'ログイン中' : 'ログインでクラウド保存'}</small></button>
    <button class="btn" id="tSet">${icon('gear', 22)} 設定</button>
    <button class="btn" id="tHelp">${icon('help', 22)} ヘルプ・遊び方</button>`;
  $('titleAcc').innerHTML = SV.cloud.user ? `${icon('cloudup', 18)} ${esc(SV.cloud.name)} さんでログイン中（たいアカウント）` : `${icon('info', 18)} ${esc(SV.cloud.error || 'ゲストで遊んでいます（端末内に自動保存）')}`;
  const cont = $('tContinue');
  if (cont) cont.onclick = async () => {
    AU.initAudio(); AU.sfx('click');
    let data = local;
    if (SV.cloud.user) { const c = await SV.loadCloud(); if (c && (!local || (c.savedAt || 0) > (local.savedAt || 0))) { data = c; toast('たいアカウントのセーブデータを読みこみました', 'good', 'cloudup'); } }
    api.startGame(data);
  };
  $('tNew').onclick = () => { AU.initAudio(); AU.sfx('click'); newGameForm(); };
  $('tAcc').onclick = () => { AU.initAudio(); openLogin(); };
  $('tSet').onclick = () => { AU.initAudio(); openApp('settings'); };
  $('tHelp').onclick = () => { AU.initAudio(); openHelp(); };
}
async function newGameForm() {
  openPanel({ title: 'はじめから', icon: 'sparkle', render(b) {
    b.innerHTML = `<div class="login-form"><div class="note">${icon('tent', 18)} 最初は <b>テント</b>・<b>釣りセット</b>・<b>500,000円</b> を持ってスタートします。<br>キャンプ場のテントが最初の家です。</div>
      <label>なまえ<input id="ngName" maxlength="12" value="${esc(SV.cloud.name || 'プレイヤー')}"></label>
      ${SV.loadLocal() ? `<div class="note" style="color:#ffb3b3">${icon('warn', 16)} この端末のセーブデータは上書きされます</div>` : ''}
      <button class="btn primary big" id="ngGo">${icon('play', 20)} この内容ではじめる</button></div>`;
    $('ngGo').onclick = async () => {
      const name = $('ngName').value.trim() || 'プレイヤー';
      if (SV.cloud.user) { const c = await SV.loadCloud(); if (c && !confirm('たいアカウントに保存されているデータがあります。新しく始めると、次の保存で上書きされます。よろしいですか？')) return; }
      closePanel(); api.startGame(GM.newGame(name));
    };
  } });
}
export function openLogin() {
  openPanel({ title: 'たいアカウント', icon: 'user', render(b, t, re) {
    if (SV.cloud.user) {
      b.innerHTML = `<div class="login-form"><div class="note">${icon('check', 18)} <b>${esc(SV.cloud.name)}</b> さんでログインしています。<br>${esc(SV.cloud.user.email || '')}</div>
        <div class="note">セーブデータ（お金・持ち物・家・家具・車・設定など全部）は、たいアカウントに保存されます。<br>使用量を抑えるため、自動保存は「変更があったときだけ・3分に1回まで」です。</div>
        <div class="kv"><span>フレンドコード</span><b>${SV.friendCode(SV.cloud.user.uid)}</b><span>このセッションの書き込み回数</span><b>${SV.cloud.writes}</b></div>
        <button class="btn danger" id="lgOut">${icon('logout', 18)} ログアウト</button></div>`;
      $('lgOut').onclick = async () => { await SV.logout(); toast('ログアウトしました', '', 'logout'); re(); refreshTitle(); };
      return;
    }
    b.innerHTML = `<div class="login-form"><div class="note">たいアカウントセンターと同じアカウントでログインできます。<br>ログインすると、どの端末からでも続きを遊べます。</div>
      <input id="lgMail" type="email" placeholder="メールアドレス" autocomplete="email">
      <input id="lgPass" type="password" placeholder="パスワード（6文字以上）" autocomplete="current-password">
      <div class="err" id="lgErr">${esc(SV.cloud.error && SV.cloud.ready ? SV.cloud.error : '')}</div>
      <button class="btn primary big" id="lgIn">${icon('login', 20)} ログイン</button>
      <button class="btn" id="lgNew">${icon('plus', 20)} 新しく登録する</button>
      <button class="btn" id="lgG">${icon('globe', 20)} Google でログイン</button></div>`;
    const go = async (create) => { $('lgErr').textContent = ''; try { await SV.loginEmail($('lgMail').value.trim(), $('lgPass').value, create); toast('ログインしました', 'good', 'user'); setTimeout(() => { re(); refreshTitle(); }, 600); } catch (e) { $('lgErr').textContent = e.message; } };
    $('lgIn').onclick = () => go(false); $('lgNew').onclick = () => go(true);
    $('lgG').onclick = async () => { try { await SV.loginGoogle(); setTimeout(() => { re(); refreshTitle(); }, 800); } catch (e) { $('lgErr').textContent = e.message; } };
  } });
}

// ---------- ポーズ ----------
export function openPause() {
  openPanel({ title: 'ポーズ', icon: 'pause', cls: 'pause-sheet', render(b) {
    const d = GM.dateOf();
    b.innerHTML = `<div class="pause-list">
      <button class="btn big primary" data-a="resume">${icon('play', 22)} ゲームにもどる</button>
      <button class="btn big" data-a="save">${icon('cloudup', 22)} セーブする</button>
      <button class="btn big" data-a="watch">${icon('watch', 22)} スマートウォッチ</button>
      <button class="btn big" data-a="map">${icon('map', 22)} マップ</button>
      <button class="btn big" data-a="settings">${icon('gear', 22)} 設定</button>
      <button class="btn big" data-a="help">${icon('help', 22)} ヘルプ</button>
      <button class="btn big" data-a="stats">${icon('chart', 22)} きろく</button>
      <button class="btn big" data-a="reload">${icon('rotate', 22)} 再読み込み（最新版にする）</button>
      <button class="btn big danger" data-a="title">${icon('title', 22)} タイトルに戻る</button></div>
      <div class="sec">${icon('info', 16)} いまの状態</div>
      <div class="kv"><span>日付</span><b>${d.y}年${d.mo}月${d.d}日（${GM.WD[d.wd]}） ${GM.fmtTime(d.h, d.mi)}　${d.day}日目</b><span>場所</span><b>${esc(G.areaName(api.P.x, api.P.z))}</b><span>気分</span><b>${GM.MOOD_NAMES[GM.moodLevel()]}（${Math.round(S.stats.mood)}）</b><span>バージョン</span><b>v.${APP_VERSION}</b></div>`;
    bind(b, '[data-a]', (el) => {
      const a = el.dataset.a;
      if (a === 'resume') closePanel(); if (a === 'save') api.saveNow(); if (a === 'watch') { closePanel(); openWatch(); }
      if (a === 'map') { closePanel(); openMap(); } if (a === 'settings') openApp('settings'); if (a === 'help') openHelp(); if (a === 'stats') openStats();
      if (a === 'reload') api.reload();
      if (a === 'title') { api.autosave(true); closePanel(); setTimeout(() => api.toTitle(), 200); }
    });
  } });
}
function openStats() {
  openPanel({ title: 'きろく', icon: 'chart', render(b) {
    const a = Object.values(S.achievements);
    b.innerHTML = `<div class="kv"><span>プレイ時間</span><b>${Math.floor(S.played / 3600)}時間${Math.floor(S.played % 3600 / 60)}分</b><span>今までにかせいだお金</span><b>${yen(S.totalEarned)}</b><span>バイトの回数</span><b>${S.jobs.shifts}回 / 配達 ${S.jobs.deliveries}件</b><span>持っている家</span><b>${S.houses.map(h => GM.houseDef(h).n).join('、')}</b><span>持っている車</span><b>${S.cars.length}台</b><span>釣った魚の種類</span><b>${Object.keys(S.fishLog).length} / ${FISH.filter(f => !f.junk).length}</b><span>捕まえた虫の種類</span><b>${Object.keys(S.bugLog).length} / ${BUGS.length}</b></div>
      <div class="sec">${icon('trophy', 16)} 実績（${a.length}）</div><div class="list">${a.length ? a.map(x => `<div class="li">${icon('trophy', 20)}<div class="grow">${esc(x.n)}</div></div>`).join('') : '<div class="note">まだありません</div>'}</div>`;
  } });
}

// ---------- スマートウォッチ ----------
const APPS = [
  ['shop', 'ショップ', 'bag', '#ff9f2d'], ['map', 'マップ', 'map', '#3a9aff'], ['camera', 'カメラ', 'camera', '#4a4a52'], ['outfit', 'コーデ', 'shirt', '#e84a8a'],
  ['friends', 'フレンド', 'users', '#2fbf7a'], ['online', 'オンライン', 'globe', '#16a38a'], ['home', 'ホーム', 'smarthome', '#f2a81d'], ['event', 'イベント', 'event', '#9a6aff'], ['note', 'メモ帳', 'note', '#e8c22a'],
  ['album', 'アルバム', 'image', '#ff6a5a'], ['job', 'バイト', 'briefcase', '#2a7ad8'], ['bag', 'もちもの', 'box', '#9a7a5a'], ['car', 'マイカー', 'car', '#e8452a'], ['garage', '車庫', 'key', '#5a6a7a'],
  ['money', '家計簿', 'wallet', '#2aa85a'], ['book', '図鑑', 'book', '#8a5a4a'], ['taxi', 'タクシー', 'nav', '#d8b020'], ['weather', '天気', 'sun', '#3ab0f0'],
  ['nav', 'ナビ', 'route', '#1a8ad8'], ['save', 'セーブ', 'cloudup', '#3a6ad8'], ['help', 'ヘルプ', 'help', '#6a7a8a'], ['settings', '設定', 'gear', '#6a6a72'],
  ['goals', '目標', 'target', '#e8a020'], ['town', 'まちの人', 'users', '#e84a8a'], ['pet', 'ペット', 'paw', '#d89050'], ['paper', '新聞', 'news', '#7a7064'], ['music', '音楽', 'music', '#e8476a'], ['minigame', 'おこづかいゲーム', 'gamepad', '#7a5ad8'], ['points', 'あるいてポイント', 'walk', '#2fbf7a'], ['calc', '電卓', 'grid', '#5a6a7a'], ['timer', 'タイマー', 'hourglass', '#d8a020'], ['flash', 'ライト', 'bulb', '#e8c020'],
  ['warp', 'ワープ', 'sparkle', '#7a4ad8'], ['notice', 'おしらせ', 'bell', '#d8802a'], ['guide', 'はじめてガイド', 'check', '#2fa85a'], ['minna', 'なぞとみんな', 'search', '#5a4ad8'], ['bank', '銀行', 'bank', '#2a7a5a'], ['fuku', 'ふくびき', 'ticket', '#e8a020'], ['hobby', 'しゅみ', 'palette', '#d84a8a'], ['myshop', 'マイショップ', 'store', '#e8402a'],
  ['recipe', 'レシピ', 'food', '#ff7a3a'], ['escape', '脱出', 'door', '#e8402a'], ['hwfare', '高速料金', 'ticket', '#1e8a4a'], ['rail', '路線図', 'route', '#2a8a4a'], ['radar', 'お店レーダー', 'search', '#2a8ad8', 'radar'], ['stopwatch', 'ストップウォッチ', 'hourglass', '#e8a020', 'stopwatch'], ['steps', '歩数計', 'walk', '#2fbf7a', 'steps'], ['ta', 'タイムアタック', 'flag', '#e8452a'], ['stamp', 'スタンプラリー', 'ticket', '#c84a3a'], ['ride', 'のりもの', 'boat', '#1a8ad8'],
  ['title', 'タイトルへ', 'title', '#c84a4a'],
];
let watchTimer = null;
export function openWatch() {
  $('watch').classList.remove('hidden'); AU.sfx('open'); try { CV.guideMark('watch'); } catch {}
  CI.applyWatchTheme();
  $('watchApps').innerHTML = APPS.filter(a => !a[4] || CI.hasApp(a[4])).map(([k, n, ic, c]) => `<button class="wapp" data-k="${k}"><span class="wi" style="background:${c}">${icon(ic, 26)}</span>${n}</button>`).join('');
  bind($('watchApps'), '[data-k]', (el) => { const k = el.dataset.k; AU.sfx('click'); closeWatch(); if (k === 'map') openMap(); else if (k === 'help') openHelp(); else if (k === 'title') { api.autosave(true); api.toTitle(); } else if (k === 'save') openSaveMenu(); else openApp(k); });
  const upd = () => {
    const now = new Date(), d = GM.dateOf();
    $('wReal').textContent = GM.fmtTime(now.getHours(), now.getMinutes(), S.settings.clock24);
    $('wGame').textContent = GM.fmtTime(d.h, d.mi, S.settings.clock24);
    $('wGameDate').textContent = `ゲーム内 ${d.mo}月${d.d}日（${GM.WD[d.wd]}）${GM.SEASON_NAMES[GM.season(d.mo)]}　${S.timeRate.real}秒で${S.timeRate.game}分`;
    const w = GM.weatherOf(d);
    $('wWeather').innerHTML = icon({ sun: 'sun', cloud: 'cloud', rain: 'rain', snow: 'snow' }[w], 14) + GM.WEATHER_NAMES[w];
    $('wTemp').innerHTML = icon('thermo', 14) + Math.round(GM.outsideTemp(d)) + '℃';
    $('wMood').innerHTML = icon(['frown', 'meh', 'smile'][GM.moodLevel()], 14) + GM.MOOD_NAMES[GM.moodLevel()];
  };
  upd(); clearInterval(watchTimer); watchTimer = setInterval(upd, 1000);
}
function closeWatch() { if ($('watch').classList.contains('hidden')) return; $('watch').classList.add('hidden'); clearInterval(watchTimer); }

export function openApp(k) {
  const fn = APP_FN[k]; if (fn) fn();
}
const APP_FN = {
  shop: openOnlineShop, camera: openCamera, outfit: openOutfit, friends: openFriends, home: openSmartHome, event: openEvents, note: openNotes,
  album: openAlbum, job: openJobs, bag: openBag, garage: openGarage, money: openMoney, book: openBook, taxi: openTaxi, weather: openWeather,
  settings: openSettings, nav: openNav, car: openCarApp, online: openOnline,
  warp: openWarp, escape: openEscape, hwfare: () => openHwFare(), recipe: openRecipes, rail: () => openRouteMap(null), radar: openRadar, stopwatch: openStopwatch, steps: openSteps, notice: openNotice, guide: openGuide, savemenu: openSaveMenu, minna: () => openMinna(), ta: openTA, stamp: openStamps, ride: openRides, bank: openBank, fuku: openFuku, hobby: openHobby, myshop: () => openMyShop(true),
  goals: () => openGoals(), town: () => openTown(), pet: openPet, paper: openPaper, music: openMusic, minigame: openMiniGames, points: openPoints, calc: openCalc, timer: openTimer, flash: openFlashlight,
};

// ---------- お店 ----------
export function openShop(f, startTab) {
  const c = CHAINS[f.chain];
  const tabs = [];
  if (c.buy && c.buy.length) tabs.push(['buy', '買う', 'cart']);
  if (c.sellCat) tabs.push(['sell', '売る', 'sell']);
  if (c.kind === 'gas') tabs.unshift(['gas', '給油・洗車', 'fuel']);
  if (c.kind === 'dealer') { tabs.unshift(['cars', '車を買う', 'car']); tabs.splice(1, 0, ['custom', 'カスタム', 'palette']); }
  if (c.kind === 'realty') tabs.unshift(['houses', '家を買う・借りる', 'house']);
  if (c.kind === 'cityhall') { tabs.unshift(['tax', '税金と料金', 'receipt']); tabs.unshift(['build', 'まちづくり', 'house']); tabs.unshift(['city', '手続き・サービス', 'receipt2']); }
  if (c.kind === 'sento') tabs.unshift(['sento', 'お風呂', 'bath']);
  const PT = { hospital: ['clinic', '診察', 'pill'], post: ['postoffice', '窓口', 'mail'], bank: ['bankdesk', '窓口', 'bank'], library: ['library', '本を読む', 'book'], salon: ['salon', 'カット', 'sparkle'], koban: ['koban', '交番', 'user'], cinema: ['cinema', '映画を見る', 'eye'], arcade: ['crane', 'クレーンゲーム', 'gamepad'], karaoke: ['karaoke', 'うたう', 'music'], bowling: ['bowling', 'ボウリング', 'target'], aquarium: ['aquarium', '水族館', 'fish'], zoo: ['zoo', '動物園', 'paw'], amusement: ['amuse', 'のりもの', 'star'], pool: ['sports', 'プール・ジム', 'drop'], petshop: ['petadopt', 'ペットをむかえる', 'paw'], airport: ['flight', '飛行機', 'wind'], ferry: ['ferry', 'フェリー', 'boat'], school: ['school', '教習', 'car'], coinpark: ['coinpark', 'パーキング', 'parking'], evcharge: ['evc', '急速充電', 'bolt'], laundry: ['laundry', '洗濯', 'washer'], hellowork: ['hellowork', 'お仕事', 'briefcase'], moving: ['moving', '引っ越し', 'truck'], cleancenter: ['clean', 'ゴミを出す', 'trash'], mobile: ['mobile', 'アップグレード', 'phone'], photostudio: ['photo', 'プリント', 'camera'], firestation: ['fire', '消防署', 'flame'], kishodai: ['forecast', '予報', 'cloud'], jinja: ['jinja', 'お参り', 'gift'], rentacar: ['rentacar', 'レンタカー', 'car'], onsen: ['onsen', '温泉', 'bath'], takarakuji: ['lotto', '宝くじ', 'ticket'], observ: ['observ', '展望台', 'eye'], stadium: ['stadium', '観戦', 'trophy'], golf: ['golf', '打ちっぱなし', 'flag'], ski: ['ski', 'スキー', 'snow'], batting: ['batting', 'バッティング', 'target'] }[c.kind];
  if (PT) tabs.unshift(PT);
  if (c.kind === 'hotel') tabs.unshift(['hotel', '泊まる', 'bed']);
  if (c.kind === 'farmstand') tabs.push(['field', '畑を借りる', 'sprout']);
  if (c.kind === 'camp') tabs.unshift(['camp', 'キャンプ場', 'tent']);
  if (c.job) tabs.push(['job', 'バイト', 'briefcase']);
  if (!tabs.length) tabs.push(['info', '案内', 'info']);
  openPanel({ title: c.n, icon: c.ic, color: c.color, tabs, tab: tabs.some(x => x[0] === startTab) ? startTab : undefined, render(b, t, re) { SHOP_TABS[t](b, f, c, re); } });
}
const SHOP_TABS = {
  build(b, f, c, re) {
    const w = S.inv.lumber || 0, st = S.inv.stoneblk || 0;
    b.innerHTML = `<div class="bankCard"><small>まちづくり</small><b>あたらしい建物を建てよう</b><small>持っている材料：木材 ${w}こ ・ 石材 ${st}こ　（森や公園で木を切る・石をほるとあつまります）</small></div>`
      + GA.BUILDINGS.map(x => { const done = GA.has(x.id), ok = GA.canBuild(x); return `<div class="li">${icon(x.ic, 28)}<div class="grow"><b>${esc(x.n)}${done ? '（完成）' : ''}</b><small>${esc(x.perk)}</small><small>木材 <b style="color:${w >= x.wood ? '#7ae0a8' : '#ff8a7a'}">${x.wood}</b>・石材 <b style="color:${st >= x.stone ? '#7ae0a8' : '#ff8a7a'}">${x.stone}</b>・${yen(x.money)}</small></div>${done ? `<span class="tag">${icon('check', 14)} 完成</span>` : `<button class="btn ${ok ? 'primary' : ''}" data-bd="${x.id}">建てる</button>`}</div>`; }).join('')
      + `<div class="note">${icon('info', 16)} 建てた建物は、市役所の近くの公園にできます。マップでも見られます</div>`;
    bind(b, '[data-bd]', (el) => { const x = GA.BUILDINGS.find(q => q.id === el.dataset.bd); if (!GA.canBuild(x)) return toast(`材料かお金が足りません（木材${x.wood}・石材${x.stone}・${yen(x.money)}）`, 'bad', 'warn'); dialog('まちづくり', `${x.n}を建てますか？\n${x.perk}`, [['建てる', () => { if (GA.build(x.id)) { toast(`${x.n}が完成しました！ ${x.perk}`, 'gold', x.ic); re(); } }], ['やめる', null]]); });
  },
  custom(b, f, c, re) {
    const near = nearCar(30);
    if (!near) { b.innerHTML = `<div class="empty">${icon('car', 40)}車がありません<div class="note">カスタムしたい車をお店の近く（30m以内）に止めてから入ってください</div></div>`; return; }
    const cd = near.data, def = near.def;
    if (def.type === 'bicycle') { b.innerHTML = `<div class="empty">${icon('wheel', 40)}自転車はカスタムできません</div>`; return; }
    const cu = cd.custom || {}, hx = (n) => '#' + n.toString(16).padStart(6, '0');
    const sec = (slot, title, ic, list, cur, sw) => `<div class="sec">${icon(ic, 16)} ${title}（${yen(D.CUSTOM_PRICE[slot])}）</div><div class="cuGrid">${list.map((x, i) => `<button class="cuBtn ${i === cur ? 'on' : ''}" data-s="${slot}" data-i="${i}">${sw(x, i)}<small>${esc(x[0])}</small></button>`).join('')}</div>`;
    const dot = (col) => `<span class="cuDot" style="background:${col}"></span>`;
    b.innerHTML = `<div class="li" style="margin-bottom:8px">${icon('car', 26)}<div class="grow"><b>${esc(def.n)}</b><small>えらぶとすぐにぬりかえ・取りつけします（お金がかかります）</small></div></div>`
      + sec('paint', 'ボディの色', 'palette', D.PAINTS, D.PAINTS.findIndex(p => p[1] === cd.color), (x) => dot(hx(x[1])))
      + sec('rim', 'ホイール', 'wheel', D.RIMS, cu.rim || 0, (x) => dot(x[1] == null ? 'linear-gradient(135deg,#eef,#999)' : hx(x[1])))
      + sec('light', 'ライトの色', 'headlight', D.LIGHTS, cu.light || 0, (x) => dot(hx(x[1])))
      + sec('sticker', 'ステッカー', 'star', D.STICKERS, cu.sticker || 0, (x) => icon({ '': 'close', star: 'star', heart: 'heart', flame: 'flame', stripe: 'menu', bolt: 'bolt', flower: 'flower', num: 'flag' }[x[1]], 22))
      + sec('neon', 'ネオン（車の下が光る）', 'bulb', D.NEONS, cu.neon || 0, (x) => dot(x[1] == null ? '#444' : hx(x[1])));
    bind(b, '[data-s]', (el) => {
      const slot = el.dataset.s, i = +el.dataset.i;
      const curI = slot === 'paint' ? D.PAINTS.findIndex(p => p[1] === cd.color) : (cu[slot] || 0);
      if (i === curI) return;
      if (!D.buyCustom(cd, slot, i)) return toast('お金が足りません', 'bad', 'warn');
      AU.sfx('buy'); toast('カスタムしました！', 'good', 'sparkle'); re();
    });
  },
  info(b, f, c) { b.innerHTML = `<div class="note">${esc(c.sub)}</div>`; },
  buy(b, f, c, re) {
    const items = GM.shopItems(f.chain);
    setTimeout(() => { if (!b.querySelector('#memoOpen')) { const d = document.createElement('div'); d.className = 'acts'; d.style.margin = '0 0 10px'; d.innerHTML = `<button class="btn" id="memoOpen">${icon('note', 18)} メモを見ながら買う</button>`; b.prepend(d); $('memoOpen').onclick = () => openMemoFloat(); } }, 0);
    const sale = GM.activeEvents().filter(e => e.sale || e.convSale); const ws = NT.weeklySales().find(o => o.id === f.chain);
    b.innerHTML = (ws ? `<div class="note" style="margin-bottom:10px;border-color:#ff6a5a">${icon('tag', 16)} 今週はセール！ 全部 ${Math.round((1 - ws.off) * 100)}%オフ</div>` : '') + (sale.length ? `<div class="note" style="margin-bottom:10px">${icon('tag', 16)} ${sale.map(e => e.n).join('・')} 開催中！</div>` : '') +
      `<div class="grid">${items.map(id => { const it = ITEMS[id]; const own = it.cat === 'clothes' ? (S.clothes.includes(id) ? '持っている' : '') : (S.inv[id] ? `${S.inv[id]}こ持っている` : '');
        const sw = it.cat === 'clothes' ? `background:#${it.col.toString(16).padStart(6, '0')};color:${it.col > 0xaaaaaa ? '#222' : '#fff'}` : '';
        return itemCard({ name: it.n, ic: it.ic, icStyle: sw, price: yen(GM.priceOf(f.chain, id)), desc: effectText(it), own, acts: `<button class="btn small primary" data-b="${id}" data-n="1">${it.cat === 'food' && ['diner', 'cafe', 'burger'].includes(c.kind) ? '注文して店で食べる' : '買う'}</button>${['food', 'ingredient', 'seed', 'tool'].includes(it.cat) && it.cat !== 'clothes' && !['hoe', 'can', 'bugnet', 'rake', 'shovel', 'lure', 'cooler', 'lantern', 'game_console', 'earphones', 'camera_lens', 'sleepingbag', 'bugcage', 'bucket', 'fish_book', 'bug_book'].includes(id) ? `<button class="btn small" data-b="${id}" data-n="5">5こ</button>` : ''}` }); }).join('')}</div>`;
    bind(b, '[data-b]', (el) => {
      const id = el.dataset.b, n = +el.dataset.n, it = ITEMS[id];
      if (['hoe', 'can', 'bugnet', 'rake', 'shovel', 'lure', 'cooler', 'lantern', 'game_console', 'earphones', 'camera_lens', 'sleepingbag', 'bugcage', 'fish_book', 'bug_book'].includes(id) && GM.has(id)) { toast('もう持っています', '', 'info'); return; }
      if (it.cat === 'clothes' && S.clothes.includes(id)) { toast('もう持っています', '', 'info'); return; }
      const r = GM.buy(f.chain, id, n); toast(r.msg, r.ok ? 'good' : 'bad', r.ok ? 'bag' : 'warn'); AU.sfx(r.ok ? 'buy' : 'error');
      const eatIn = ['diner', 'cafe', 'burger'].includes(c.kind), takeHome = ['conv', 'super'].includes(c.kind) || c.kind === 'farmstand' || c.kind === 'fishmarket';
      if (r.ok && it.cat === 'food' && eatIn && n === 1) { if (api.eatIn(id)) return; }
      if (r.ok && it.cat === 'food' && takeHome) { toast(`${it.n} をレジ袋に入れました。家に持って帰って食べよう`, 'good', 'bag'); re(); return; }
      if (r.ok && it.cat === 'food' && n === 1 && !['coffee_s'].includes(id)) setTimeout(() => dialog('レジ', `${it.n} を今すぐ食べますか？`, [['食べる', () => { GM.eat(id); AU.sfx('eat'); toast(`${it.n} を食べました`, 'good', 'food'); }], ['あとで', null]]), 150);
      re();
    });
  },
  sell(b, f, c, re) {
    const ids = GM.sellable(f.chain);
    if (!ids.length) { b.innerHTML = `<div class="empty">${icon('sell', 40)}売れるものを持っていません<div class="note">${c.n} は ${c.sellCat.map(k => SELL_NAMES[k]).join('・')} を買い取ります</div></div>`; return; }
    const total = ids.reduce((a, id) => a + GM.sellPrice(f.chain, id) * S.inv[id], 0);
    b.innerHTML = `<div class="li" style="margin-bottom:10px">${icon('sell', 24)}<div class="grow"><b>全部売ると ${yen(total)}</b><small>${S.inv.cooler ? 'クーラーボックスのおかげで魚が2割高く売れます' : 'クーラーボックスがあると魚が高く売れます'}</small></div><button class="btn primary" id="sellAll">全部売る</button></div>
      <div class="list">${ids.map(id => { const it = ITEMS[id], p = GM.sellPrice(f.chain, id); return `<div class="li"><div class="ic" style="width:40px;height:40px;border-radius:10px;display:grid;place-items:center;background:rgba(255,159,45,.15)">${icon(it.ic, 22)}</div><div class="grow"><b>${esc(it.n)}</b> ×${S.inv[id]}<small>1こ ${yen(p)}</small></div><button class="btn small" data-s="${id}" data-n="1">1こ売る</button><button class="btn small primary" data-s="${id}" data-n="all">全部</button></div>`; }).join('')}</div>`;
    bind(b, '[data-s]', (el) => { const id = el.dataset.s, n = el.dataset.n === 'all' ? S.inv[id] : 1; const r = GM.sell(f.chain, id, n); toast(r.msg, r.ok ? 'good' : 'bad', 'yen'); AU.sfx('coin'); re(); });
    $('sellAll').onclick = () => { let sum = 0; for (const id of ids) { sum += GM.sellPrice(f.chain, id) * S.inv[id]; GM.sell(f.chain, id, S.inv[id]); } toast(`全部で ${yen(sum)} になりました`, 'gold', 'yen'); AU.sfx('coin'); re(); };
  },
  job(b, f, c, re) {
    const jt = JOB_TYPES[c.job];
    if (c.job === 'drive') {
      b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('truck', 24)}</div><div><div class="nm">${jt.n}</div><div class="pr">1件 ${yen(Math.round(c.wage * 0.5))} ＋ 距離ボーナス</div></div></div><div class="ds">${jt.desc}。マップの青い光の場所まで、制限時間内に車（自転車でもOK）で届けます。遅れると半額になります。</div>
        <div class="acts">${api.job.active ? `<button class="btn danger" id="jobCancel">配達をやめる</button>` : `<button class="btn primary big" id="jobGo">${icon('play', 20)} 配達をはじめる</button>`}</div></div>`;
      if ($('jobGo')) $('jobGo').onclick = () => { closePanel(); api.startDelivery(f); };
      if ($('jobCancel')) $('jobCancel').onclick = () => { api.cancelDelivery(); re(); };
      return;
    }
    const hours = 4;
    b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon(jt.ic, 24)}</div><div><div class="nm">${jt.n}のアルバイト</div><div class="pr">時給 ${yen(PR.wageOf(f.chain))}（${PR.rankOf(f.chain).n}・${hours}時間で ${yen(PR.wageOf(f.chain) * hours)}〜）</div></div></div>
      <div class="ds">${jt.desc}。上手にできると最大 ${yen(Math.round(PR.wageOf(f.chain) * hours * 1.25))} もらえます。${PR.rankOf(f.chain).next ? `あと${PR.rankOf(f.chain).next - PR.rankOf(f.chain).count}回で昇進！` : '最高の役職です'}<br>シフトに入ると、${hours}時間分のお給料なのにゲーム内の時間は1時間しか進みません。気分は変わりません（おなかは少しすいて、少し眠くなります）。</div>
      <div class="acts"><button class="btn primary big" id="jobGo">${icon('play', 20)} シフトに入る</button></div></div>
      <div class="note" style="margin-top:10px">いまの状態：おなか ${Math.round(S.stats.hunger)}　眠気 ${Math.round(S.stats.sleep)}</div>`;
    $('jobGo').onclick = () => {
      if (S.stats.sleep > 90) { toast('眠すぎて働けません。先に寝よう', 'bad', 'zzz'); return; }
      runJob(b, f.chain, (pct) => {
        const pay = Math.round(PR.wageOf(f.chain) * hours * (0.75 + 0.5 * pct) / 10) * 10;
        api.fastForward(60, { working: true });   // 4時間分のお給料、時間は1時間だけ進む
        GM.addMoney(pay, `${c.n}のバイト`); S.jobs.shifts++; S.jobs.earned += pay; GM.emit('job', { chain: f.chain, pay });
        AU.sfx('fanfare');
        b.innerHTML = `<div class="empty">${icon('yen', 48)}<h2>おつかれさまでした！</h2><div>できばえ ${Math.round(pct * 100)}%</div><div class="pr" style="font-size:28px;color:var(--acc2)">${yen(pay)}</div><button class="btn primary big" id="jobOk">とじる</button></div>`;
        if (GM.achieve('job1', 'はじめてのバイト')) toast('実績：はじめてのバイト', 'gold', 'trophy');
        $('jobOk').onclick = () => re();
      });
    };
  },
  gas(b, f, c, re) {
    const near = nearCar(25);
    if (!near) { b.innerHTML = `<div class="empty">${icon('car', 40)}車がありません<div class="note">車をスタンドの近く（25m以内）に止めてから入ってください</div></div>`; return; }
    const def = near.def, cd = near.data;
    if (def.type === 'bicycle') { b.innerHTML = `<div class="empty">${icon('wheel', 40)}自転車は給油いりません<div class="note">空気入れは無料です。どうぞ！</div></div>`; return; }
    const type = def.ev ? 'ev' : (def.type === 'sports' || def.type === 'super' || def.type === 'luxury' ? 'high' : 'regular');
    const ppl = Math.round(FUEL_PRICE[type] * (1 - CI.licDisc())), room = def.fuel - cd.fuel;
    const fill = (liters) => { liters = Math.min(liters, def.fuel - cd.fuel); const cost = Math.round(liters * ppl); if (cost <= 0) { toast('もう満タンです', '', 'fuel'); return; } if (S.money < cost) { toast('お金が足りません', 'bad', 'warn'); return; } GM.addMoney(-cost, def.ev ? '充電' : '給油'); cd.fuel += liters; AU.sfx('beep'); toast(`${liters.toFixed(1)}${def.ev ? 'kWh 充電' : 'L 給油'}しました（${yen(cost)}）`, 'good', 'fuel'); re(); };
    b.innerHTML = `<div class="li">${icon('car', 26)}<div class="grow"><b>${esc(def.n)}</b><small>${def.ev ? 'バッテリー' : '燃料'} ${cd.fuel.toFixed(1)} / ${def.fuel}${def.ev ? 'kWh' : 'L'}　調子 ${Math.round(cd.cond ?? 100)}%</small><div class="prog"><i style="width:${cd.fuel / def.fuel * 100}%"></i></div></div></div>
      <div class="sec">${icon('fuel', 16)} ${def.ev ? '充電（' + ppl + '円/kWh）' : (type === 'high' ? 'ハイオク' : 'レギュラー') + '（' + ppl + '円/L）'}</div>
      <div class="grid"><button class="btn big primary" data-l="full">満タン（${yen(Math.round(room * ppl))}）</button><button class="btn big" data-l="1000">1,000円分</button><button class="btn big" data-l="3000">3,000円分</button></div>
      <div class="sec">${icon('wrench', 16)} メンテナンス</div>
      <div class="grid"><button class="btn big" id="gWash">${icon('drop', 18)} 洗車 ${yen(800)}</button><button class="btn big" id="gOil">${icon('wrench', 18)} オイル交換 ${yen(3500)}</button><button class="btn big" id="gFix">${icon('hammer', 18)} 修理 ${yen(Math.round((100 - (cd.cond ?? 100)) * 300))}</button></div>`;
    bind(b, '[data-l]', (el) => { const v = el.dataset.l; fill(v === 'full' ? room : +v / ppl); });
    $('gWash').onclick = () => { if (S.money < 800) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-800, '洗車'); D.washCar(cd); S.stats.mood = Math.min(100, S.stats.mood + 4); AU.sfx('water'); toast('ピカピカになりました', 'good', 'sparkle'); re(); };
    $('gOil').onclick = () => { if (S.money < 3500) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-3500, 'オイル交換'); cd.cond = Math.min(100, (cd.cond ?? 100) + 15); toast('エンジンの調子がよくなりました', 'good', 'wrench'); re(); };
    $('gFix').onclick = () => { const cost = Math.round((100 - (cd.cond ?? 100)) * 300); if (!cost) return toast('どこもこわれていません', '', 'check'); if (S.money < cost) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-cost, '車の修理'); cd.cond = 100; toast('修理しました', 'good', 'hammer'); re(); };
  },
  cars(b, f, c, re) {
    const sel = SHOP_TABS._col || (SHOP_TABS._col = {});
    const bar = (v, max) => `<div class="prog"><i style="width:${Math.min(100, v / max * 100)}%"></i></div>`;
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} 買った車はお店の前に置かれます。自動車税は1台あたり月${yen(800)}（自転車は0円）。</div><div class="grid wide">${CARS.map(d => {
      const ci = sel[d.id] || 0;
      return itemCard({ name: d.n, ic: d.type === 'bicycle' ? 'wheel' : d.type.includes('truck') || d.type === 'van' ? 'truck' : 'car', price: yen(d.p), own: S.cars.some(x => x.id === d.id) ? '持っている' : '',
        desc: `<b>${esc(d.maker)}</b>　${esc(d.desc)}<br>最高速 ${d.spd}km/h ${bar(d.spd, 330)}加速 ${d.acc}秒 ${bar(14 - d.acc, 12)}${d.fuel ? `燃費 ${d.eff}km/${d.ev ? 'kWh' : 'L'}・タンク ${d.fuel}${d.ev ? 'kWh' : 'L'}` : '燃料いらず'}・${d.seats}人乗り
          <div class="colors" style="margin-top:8px">${CAR_COLORS.map((col, i) => `<button class="color-dot ${i === ci ? 'on' : ''}" data-car="${d.id}" data-ci="${i}" style="background:#${col.toString(16).padStart(6, '0')}"></button>`).join('')}</div>`,
        acts: `<button class="btn primary" data-buy="${d.id}">${icon('key', 16)} 買う</button>` });
    }).join('')}</div>`;
    bind(b, '[data-ci]', (el) => { sel[el.dataset.car] = +el.dataset.ci; re(); });
    bind(b, '[data-buy]', (el) => {
      const d = CARS.find(x => x.id === el.dataset.buy);
      dialog(c.n, `${d.n} を ${yen(d.p)} で買いますか？`, [['買う', () => {
        const r = GM.buyCar(d.id, sel[d.id] || 0); toast(r.msg, r.ok ? 'gold' : 'bad', 'car'); AU.sfx(r.ok ? 'fanfare' : 'error');
        if (r.ok) { api.placeNewCar(r.uid, f); if (GM.achieve('car1', 'はじめてのマイカー')) toast('実績：はじめてのマイカー', 'gold', 'trophy'); closePanel(); }
      }], ['やめる', null]]);
    });
  },
  houses(b, f, c, re) { housesList(b, re); },
  tax(b, f, c, re) {
    const m = GM.monthlyBills();
    b.innerHTML = `<div class="note">この街の税金と光熱費はとても安く設定されています。毎月1日に家のポストへ請求書がとどくので、10日以内にポストから払ってね（すぎると延滞金10%つきで自動引き落とし）。</div>
      <div class="li">${icon('yen', 24)}<div class="grow"><b>所得税</b><small>1か月にかせいだお金（バイト・売ったお金・ごほうびなど）から ${yen(GM.INCOME_DED)} を引いて、5万円までは5%・20万円までは10%・それより上は20%</small></div></div>
      <div class="li"><div class="grow">今月の収入<small>あとでかかる所得税 ${yen(GM.incomeTaxOf(m.income))}</small></div><b>${yen(m.income)}</b></div>
      <div class="sec">${icon('receipt', 16)} 今月の見こみ（${GM.dateOf().mo}月）</div>
      <div class="list">${m.lines.map(([n, v]) => `<div class="li"><div class="grow">${n}</div><b>${yen(v)}</b></div>`).join('') || '<div class="note">今のところ0円です</div>'}<div class="li"><div class="grow"><b>合計</b><small>使った電気 ${m.kwh.toFixed(1)}kWh</small></div><b style="color:var(--acc2)">${yen(m.total)}</b></div></div>
      <div class="sec">${icon('house', 16)} 住所（帰る家）</div>
      <div class="list">${S.houses.map(hid => `<div class="li">${icon(hid === 'tent' ? 'tent' : 'house', 22)}<div class="grow">${esc(GM.houseDef(hid).n)}${S.rent[hid] ? '<small>賃貸</small>' : ''}</div>${S.home === hid ? '<span class="chip acc">いまの住所</span>' : `<button class="btn small" data-home="${hid}">ここにする</button>`}</div>`).join('')}</div>`;
    bind(b, '[data-home]', (el) => { S.home = el.dataset.home; toast('住所を変更しました', 'good', 'house'); re(); });
  },
  sento(b, f, c, re) {
    const SP = CI.cardDisc(520);
    b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('bath', 24)}</div><div><div class="nm">大きなお風呂</div><div class="pr">${yen(SP)}</div></div></div><div class="ds">清潔が満タンになり、気分も上がります（40分）</div><div class="acts"><button class="btn primary big" id="sento">入る</button></div></div>`;
    $('sento').onclick = () => { if (S.money < SP) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-SP, '銭湯'); closePanel(); api.fade(() => { api.fastForward(40); S.stats.hyg = 100; S.stats.mood = Math.min(100, S.stats.mood + 14); toast('ああ、いいお湯だった', 'good', 'bath'); }); };
  },
  hotel(b, f, c, re) {
    const price = f.chain === 'capsule' ? 3500 : 12000;
    b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('bed', 24)}</div><div><div class="nm">${f.chain === 'capsule' ? 'カプセル' : 'ツインルーム'}に泊まる</div><div class="pr">${yen(price)}</div></div></div><div class="ds">朝7時までぐっすり眠れます。${f.chain === 'capsule' ? '' : '朝ごはんつき（おなか +40）'}</div><div class="acts"><button class="btn primary big" id="stay">泊まる</button></div></div>`;
    $('stay').onclick = () => { if (S.money < price) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-price, c.n); closePanel(); api.sleep(1); if (f.chain !== 'capsule') setTimeout(() => { S.stats.hunger = Math.min(100, S.stats.hunger + 40); S.stats.hyg = 100; }, 900); };
  },
  field(b, f, c, re) {
    if (S.field) { b.innerHTML = `<div class="note">${icon('sprout', 16)} あなたの畑はもうあります（${S.field.own ? '古民家の畑' : '月' + yen(1000) + 'のレンタル'}）。</div><button class="btn big" id="fNav" style="margin-top:10px">${icon('route', 18)} 畑へ行く</button>${!S.field.own ? `<button class="btn danger" id="fEnd" style="margin-top:10px">レンタルをやめる</button>` : ''}`; $('fNav').onclick = () => { api.setNav(S.field.loc.x, S.field.loc.z, 'マイ畑'); closePanel(); }; if ($('fEnd')) $('fEnd').onclick = () => { S.field = null; api.rebuildField(); toast('畑のレンタルをやめました', '', 'sprout'); re(); }; return; }
    b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('sprout', 24)}</div><div><div class="nm">畑のレンタル（9マス）</div><div class="pr">月 ${yen(1000)}</div></div></div><div class="ds">この直売所のうらにある畑を借りられます。<br>クワでたがやす → 種をまく → 毎日じょうろで水やり → 収穫！<br>クワ・じょうろ・種はホームセンターで買えます。</div><div class="acts"><button class="btn primary big" id="fRent">借りる</button></div></div>`;
    $('fRent').onclick = () => {
      const bx = Math.sin(f.rot), bz = Math.cos(f.rot);
      S.field = { loc: { x: f.x - bx * (f.d / 2 + 9), z: f.z - bz * (f.d / 2 + 9) }, own: false, tiles: Array.from({ length: 9 }, () => ({})) };
      api.rebuildField(); toast('畑を借りました！お店のうらにあります', 'good', 'sprout'); re();
    };
  },
  camp(b, f, c, re) {
    b.innerHTML = `<div class="note">${icon('tent', 16)} かわらキャンプ場へようこそ！あなたのテントは管理棟の近くに張ってあります。<br>利用料は月 ${yen(2000)}（テントに住んでいる間だけ）。すぐそばの川で釣りができます。</div>`;
  },
};
function nearCar(r) {
  if (api.curVeh) return api.curVeh;
  let best = null, bd = r;
  for (const v of api.vehicles.values()) { const d = Math.hypot(v.x - api.P.x, v.z - api.P.z); if (d < bd) { bd = d; best = v; } }
  return best;
}
function housesList(b, re) {
  b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} 家を買うと固定資産税（とても安い）、借りると毎月の家賃がかかります。家具は全部無料で置けます。</div><div class="grid wide">${HOUSES.filter(x => x.id !== 'tent').map(hd => {
    const lot = G.HOUSE_LOTS[hd.id]; const own = S.houses.includes(hd.id);
    const dist = lot ? Math.round(Math.hypot(lot.doorX - api.P.x, lot.doorZ - api.P.z) / 100) / 10 : 0;
    return itemCard({ name: hd.n, ic: hd.kind === 'tower' || hd.kind === 'mansion' ? 'building' : 'house', price: yen(hd.p) + (hd.rent ? `　/ 賃貸 月${yen(hd.rent)}` : ''), own: own ? (S.rent[hd.id] ? '借りている' : '持っている') : '',
      desc: `${esc(hd.desc)}<br>部屋の広さ ${hd.room[0]}m × ${hd.room[1]}m　場所：${lot ? esc(G.areaName(lot.x, lot.z)) : ''}（ここから約${dist}km）`,
      acts: own ? `<button class="btn" data-nav="${hd.id}">${icon('route', 16)} 行く</button>` : `<button class="btn primary" data-buyh="${hd.id}">買う</button>${hd.rent ? `<button class="btn" data-renth="${hd.id}">借りる</button>` : ''}<button class="btn" data-nav="${hd.id}">${icon('route', 16)}</button>` });
  }).join('')}</div>`;
  bind(b, '[data-nav]', (el) => { const l = G.HOUSE_LOTS[el.dataset.nav]; api.setNav(l.doorX, l.doorZ, GM.houseDef(el.dataset.nav).n); toast('ナビをセットしました', 'good', 'route'); closePanel(); });
  const deal = (id, rent) => { const hd = GM.houseDef(id); dialog('すまいる不動産', rent ? `${hd.n} を借りますか？（敷金 ${yen(hd.rent * 2)}・家賃 月${yen(hd.rent)}）` : `${hd.n} を ${yen(hd.p)} で買いますか？`, [['契約する', () => { const r = GM.buyHouse(id, rent); toast(r.msg, r.ok ? 'gold' : 'bad', 'house'); AU.sfx(r.ok ? 'fanfare' : 'error'); if (r.ok) { api.rebuildHouseMarks(); if (GM.achieve('house1', 'はじめてのマイホーム')) toast('実績：はじめてのマイホーム', 'gold', 'trophy'); if (GM.houseDef(id).field) api.rebuildField(); } re(); }], ['やめる', null]]); };
  bind(b, '[data-buyh]', (el) => deal(el.dataset.buyh, false));
  bind(b, '[data-renth]', (el) => deal(el.dataset.renth, true));
}
export function openHouseInfo(hid) { openPanel({ title: '物件のご案内', icon: 'house', render(b, t, re) { housesList(b, re); } }); }

// ---------- マップ ----------
export function openMap(pick) {
  const st = { x: api.curVeh ? api.curVeh.x : api.P.x, z: api.curVeh ? api.curVeh.z : api.P.z, scale: 0.12, filter: null, sel: null };
  openPanel({ title: 'マップ', icon: 'map', color: '#3a9aff', render(b) {
    b.style.padding = '8px';
    b.innerHTML = `<div class="map-wrap" id="mapWrap"><canvas id="mapC"></canvas>
      <div class="map-filter" id="mapF"></div>
      <div class="map-tools"><button class="ibtn" id="mZin">${icon('plus')}</button><button class="ibtn" id="mZout">${icon('minus')}</button><button class="ibtn" id="mMe">${icon('nav')}</button><button class="ibtn" id="mAll">${icon('globe')}</button><button class="ibtn" id="mFare" title="高速料金">${icon('ticket')}</button><button class="ibtn" id="mGuide" title="どこで売れる？">${icon('sell')}</button></div>
      <div class="map-search"><div class="ms-row">${icon('search', 16)}<input id="mQ" placeholder="場所をさがす（例：コンビニ、ひまわり駅、病院）" autocomplete="off"><button class="ibtn small hidden" id="mQx">${icon('close', 14)}</button></div><div class="ms-res hidden" id="mRes"></div></div>
      <button class="mapHw b3 ${S.settings.navAutoStart ? 'on' : ''}" id="mAuto">${icon('nav', 16)} 自動運転：${S.settings.navAutoStart ? 'ナビを決めたら自動で開始' : '自分で開始'}</button>
      <button class="mapHw b2 ${S.settings.navAutoPark ? 'on' : ''}" id="mPark">${icon('parking', 16)} 目的地で：${S.settings.navAutoPark ? '駐車場があれば駐車する' : '駐車しない'}</button>
      <button class="mapHw ${S.settings.navHighway ? 'on' : ''}" id="mHw">${icon('route', 16)} 高速：${S.settings.navHighway ? 'できるだけ使う' : '使わない'}</button><div class="hwBadge map ${api.nav.target && api.nav.hw ? '' : 'hidden'}" id="mHwB">高速利用</div>
      <div class="map-legend">${[[3, '都心'], [4, '商業地'], [5, '住宅街'], [7, '農地'], [8, '森'], [9, '公園'], [2, '砂浜'], [10, '港']].map(([z, n]) => `<span><i style="background:${G.ZONE_COLORS[z]}"></i>${n}</span>`).join('')}</div>
      <div class="map-info hidden" id="mapInfo" style="top:auto;bottom:44px"></div></div>`;
    const wrap = $('mapWrap'), cv = $('mapC'), ctx = cv.getContext('2d');
    const kinds = ['station', 'conv', 'super', 'home', 'gas', 'dealer', 'realty', 'fishmarket', 'tackle', 'farmstand', 'bugshop', 'delivery', 'sento', 'hotel', 'cloth', 'diner', 'hospital', 'post', 'bank', 'library', 'salon', 'koban', 'cinema', 'arcade', 'karaoke', 'bowling', 'aquarium', 'zoo', 'amusement', 'pool', 'petshop', 'florist', 'airport', 'ferry', 'cityhall', 'school', 'coinpark', 'evcharge', 'laundry', 'hellowork', 'moving', 'cleancenter', 'mobile', 'photostudio', 'firestation', 'kishodai', 'jinja', 'rentacar', 'onsen', 'takarakuji', 'observ', 'stadium', 'golf', 'ski', 'batting'];
    const fb = $('mapF');
    fb.innerHTML = `<button data-k="" class="on">すべて</button>` + kinds.map(k => `<button data-k="${k}"><i style="width:8px;height:8px;border-radius:50%;background:${KIND_COLOR[k]};display:inline-block"></i>${KIND_NAMES[k]}</button>`).join('');
    bind(fb, '[data-k]', (el) => { st.filter = el.dataset.k || null; fb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === el)); draw(); });
    let W0 = 0, H0 = 0;
    const draw = () => {
      const r = wrap.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio);
      if (r.width !== W0 || r.height !== H0) { W0 = r.width; H0 = r.height; cv.width = W0 * dpr; cv.height = H0 * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const R = Math.hypot(W0, H0) / 2 / st.scale;
      const facs = st.scale > 0.035 ? G.facilitiesIn(G.blockOf(st.x - R), G.blockOf(st.z - R), G.blockOf(st.x + R), G.blockOf(st.z + R)) : [];
      const marks = [];
      for (const hid of S.houses) { const l = G.HOUSE_LOTS[hid]; marks.push([l.doorX, l.doorZ, '#3ad68a', 'house', 10, hid === 'tent' ? 'テント' : '家']); }
      for (const hd of HOUSES) if (!S.houses.includes(hd.id) && hd.id !== 'tent') { const l = G.HOUSE_LOTS[hd.id]; if (l) marks.push([l.doorX, l.doorZ, '#ffd38a', 'house', 7, st.scale > 0.1 ? '販売中' : '']); }
      for (const v of api.vehicles.values()) if (v !== api.curVeh) marks.push([v.x, v.z, '#ffbd6b', 'square', 6, st.scale > 0.2 ? 'マイカー' : '']);
      if (S.field) marks.push([S.field.loc.x, S.field.loc.z, '#8a5a3a', 'square', 7, '畑']);
      for (const s of GA.SITES) { const bd = GA.BUILDINGS.find(x => x.id === s.id); marks.push([s.x, s.z, GA.has(s.id) ? '#2fa85a' : '#9a9aa0', 'square', 7, st.scale > 0.08 ? (GA.has(s.id) ? bd.n : '建設予定地') : '']); }
      marks.push(...api.reqMarks(true));
      for (const pn of CV.pins()) marks.push([pn.x, pn.z, '#e84a8a', 'pin', 9, st.scale > 0.05 ? pn.n : '']);
      if (api.nav.target) marks.push([api.nav.target[0], api.nav.target[1], '#2a8aff', 'pin', 11, api.nav.label]);
      const px = api.curVeh ? api.curVeh.x : api.P.x, pz = api.curVeh ? api.curVeh.z : api.P.z;
      marks.push([px, pz, '#ff9f2d', 'circle', 9, 'いまここ']);
      if (st.sel) marks.push([st.sel[0], st.sel[1], '#ff3a6a', 'pin', 10]);
      drawMap(ctx, st.x, st.z, st.scale, W0, H0, 0, { route: api.navDisp(), facilities: facs, filter: st.filter ? (f) => f.kind === st.filter : null, marks, labels: true, jamT: api.nowT() });
      st.facs = facs;
    };
    requestAnimationFrame(draw);
    // 操作
    const pts = new Map(); let moved = false, p0 = 0;
    wrap.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); wrap.setPointerCapture(e.pointerId); moved = false; if (pts.size === 2) { const [a, c] = [...pts.values()]; p0 = Math.hypot(a[0] - c[0], a[1] - c[1]); } });
    wrap.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, c] = [...pts.values()]; const d = Math.hypot(a[0] - c[0], a[1] - c[1]); st.scale = Math.max(0.012, Math.min(3, st.scale * d / (p0 || d))); p0 = d; moved = true; draw(); return; }
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
      st.x -= dx / st.scale; st.z -= dy / st.scale; draw();
    });
    wrap.addEventListener('pointerup', (e) => {
      const was = pts.has(e.pointerId); pts.delete(e.pointerId);
      if (!was || moved || e.target.closest('button')) return;
      const r = wrap.getBoundingClientRect(); const wx = st.x + (e.clientX - r.left - r.width / 2) / st.scale, wz = st.z + (e.clientY - r.top - r.height / 2) / st.scale;
      // 施設をタップ？
      let hit = null, hd = 14 / st.scale;
      for (const f of st.facs || []) { if (st.filter && f.kind !== st.filter) continue; const d = Math.hypot(f.x - wx, f.z - wz); if (d < hd) { hd = d; hit = f; } }
      showInfo(hit, wx, wz);
    });
    wrap.addEventListener('wheel', (e) => { st.scale = Math.max(0.012, Math.min(3, st.scale * (e.deltaY > 0 ? 0.85 : 1.18))); draw(); }, { passive: true });
    $('mAuto').onclick = () => { S.settings.navAutoStart = !S.settings.navAutoStart; AU.sfx('switch'); const el = $('mAuto'); el.classList.toggle('on', S.settings.navAutoStart); el.innerHTML = `${icon('nav', 16)} 自動運転：${S.settings.navAutoStart ? 'ナビを決めたら自動で開始' : '自分で開始'}`; toast(S.settings.navAutoStart ? '車に乗っているときにナビを決めると、自動運転がすぐ始まります（さいしょの車・自転車はのぞく）' : '自動運転は、カーナビのボタンで始めます', '', 'nav'); };
    $('mPark').onclick = () => { S.settings.navAutoPark = !S.settings.navAutoPark; AU.sfx('switch'); const el = $('mPark'); el.classList.toggle('on', S.settings.navAutoPark); el.innerHTML = `${icon('parking', 16)} 目的地で：${S.settings.navAutoPark ? '駐車場があれば駐車する' : '駐車しない'}`; toast(S.settings.navAutoPark ? '目的地に着いたら、近くの空いている駐車場に自動で駐車します' : '目的地に着いても自動で駐車しません', '', 'parking'); };
    $('mHw').onclick = () => {
      S.settings.navHighway = !S.settings.navHighway; AU.sfx('switch');
      const el = $('mHw'); el.classList.toggle('on', S.settings.navHighway); el.innerHTML = `${icon('route', 16)} 高速：${S.settings.navHighway ? 'できるだけ使う' : '使わない'}`;
      if (api.nav.target) { api.setNav(api.nav.target[0], api.nav.target[1], api.nav.label, S.settings.navHighway); toast(api.nav.hw ? `高速道路をつかうルートにしました` : (S.settings.navHighway ? '近いので一般道路のルートです' : '一般道路だけのルートにしました'), '', 'route'); }
      else toast(S.settings.navHighway ? 'これからのナビは、できるだけ高速道路を使います' : 'これからのナビは、高速道路を使いません', '', 'route');
      $('mHwB').classList.toggle('hidden', !(api.nav.target && api.nav.hw)); draw();
    };
    $('mZin').onclick = () => { st.scale = Math.min(3, st.scale * 1.5); draw(); };
    $('mZout').onclick = () => { st.scale = Math.max(0.012, st.scale / 1.5); draw(); };
    $('mMe').onclick = () => { st.x = api.curVeh ? api.curVeh.x : api.P.x; st.z = api.curVeh ? api.curVeh.z : api.P.z; st.scale = 0.3; draw(); };
    $('mGuide').onclick = () => {
      const box = $('mapInfo'); box.classList.remove('hidden');
      const G2 = [['魚・貝を売る', ['fishmarket', 'tackle'], 'fish'], ['虫を売る', ['bugshop'], 'bug'], ['作物・森の幸を売る', ['farmstand', 'super'], 'sprout'], ['なんでも売る（安め）', ['recycle'], 'sell'], ['食べ物を買う', ['conv', 'super'], 'onigiri'], ['道具・種を買う', ['home'], 'hammer'], ['車を買う', ['dealer'], 'car'], ['家を買う・借りる', ['realty'], 'house'], ['服を買う', ['cloth'], 'shirt'], ['ガソリン', ['gas'], 'fuel']];
      box.innerHTML = `<b>${icon('sell', 16)} どこで売れる？ 買える？</b>` + G2.map(([n, ks, ic], i) => { const f = G.nearestFacilities(api.P.x, api.P.z, f => ks.includes(f.kind), 1, 50)[0]; return `<div style="display:flex;align-items:center;gap:6px">${icon(ic, 15)}<span style="flex:1">${n}<small style="color:var(--tx2);display:block">${f ? esc(f.name) + '（' + (f._d / 1000).toFixed(1) + 'km）' : 'ちかくにありません'}</small></span>${f ? `<button class="btn small" data-g="${i}">ナビ</button>` : ''}</div>`; }).join('');
      box.style.maxHeight = '70%'; box.style.overflowY = 'auto';
      bind(box, '[data-g]', (el) => { const [n, ks] = G2[+el.dataset.g]; const f = G.nearestFacilities(api.P.x, api.P.z, f => ks.includes(f.kind), 1, 50)[0]; api.setNav(f.doorX, f.doorZ, f.name); closePanel(); toast(`${f.name} へ案内します`, 'good', 'route'); });
    };
    $('mFare').onclick = () => openHwFare();
    $('mAll').onclick = () => { st.x = 0; st.z = 0; st.scale = Math.min(W0, H0) / 20500; draw(); };
    // 検索
    { const q = $('mQ'), res = $('mRes'), x = $('mQx'); let hits = [];
      const run = () => { const t = q.value.trim(); x.classList.toggle('hidden', !t); if (!t) { res.classList.add('hidden'); return; } hits = searchPlaces(t, api.P.x, api.P.z); res.classList.remove('hidden'); res.innerHTML = hits.length ? hits.map((h, i) => `<div class="li" data-h="${i}">${icon(h.ic, 18)}<div class="grow"><b>${esc(h.n)}</b><small>${esc(h.sub)}　約${(h.d / 1000).toFixed(1)}km</small></div></div>`).join('') : `<div class="empty" style="padding:14px">見つかりませんでした</div>`; bind(res, '[data-h]', (el) => { const h = hits[+el.dataset.h]; res.classList.add('hidden'); q.blur(); st.x = h.x; st.z = h.z; st.scale = Math.max(st.scale, 0.45); draw(); showInfo(h.f || null, h.x, h.z); }); };
      q.oninput = run; q.onfocus = run; x.onclick = () => { q.value = ''; run(); };
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && hits[0]) res.querySelector('[data-h]')?.dispatchEvent(new Event('click')); }); }
    const showInfo = (f, wx, wz) => {
      const box = $('mapInfo'); box.classList.remove('hidden');
      const tx = f ? f.doorX : wx, tz = f ? f.doorZ : wz;
      const dist = Math.hypot(tx - api.P.x, tz - api.P.z);
      st.sel = [tx, tz]; draw();
      const fare = taxiFare(dist);
      const c = f && CHAINS[f.chain];
      const shopInfo = c ? `${(c.buy || []).length ? `<small>${icon('cart', 13)} 買える：${(c.buy || []).slice(0, 6).map(id => ITEMS[id] ? ITEMS[id].n.replace(/^.*の/, '') : '').filter(Boolean).join('、')}${c.buy.length > 6 ? ` ほか${c.buy.length - 6}品` : ''}</small>` : ''}${c.sellCat ? `<small style="color:#8af0b8">${icon('sell', 13)} 買い取り：${c.sellCat.map(k => SELL_NAMES[k]).join('・')}</small>` : ''}${c.job ? `<small>${icon('briefcase', 13)} バイト：${JOB_TYPES[c.job].n}（時給 ${yen(c.wage)}）</small>` : ''}` : '';
      box.innerHTML = `<b>${f ? esc(f.name) : '選んだ場所'}</b><small style="color:var(--tx2)">${f ? KIND_NAMES[f.kind] + '　' : ''}${esc(G.areaName(tx, tz))}　約${(dist / 1000).toFixed(1)}km</small>${shopInfo}
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn small primary" id="miGo">${icon('route', 16)} ナビ</button><button class="btn small" id="miPin">${icon('pin', 16)} ピン</button><button class="btn small" id="miTaxi">${icon('nav', 16)} タクシー ${yen(fare)}</button>${api.nav.target ? `<button class="btn small" id="miClear">ナビを消す</button>` : ''}</div>`;
      const goNav = (hw) => { api.setNav(tx, tz, f ? f.name : '目的地', hw ?? !!S.settings.navHighway); closePanel(); toast(`ナビ：${f ? f.name : '目的地'}${api.nav.hw ? '（高速道路をつかう）' : `（約${(routeLength(api.nav.route || [[0, 0]]) / 1000).toFixed(1)}km）`}`, 'good', 'route'); };
      $('miGo').onclick = () => { if (G.nearHighway(tx, tz) && G.roadAt(tx, tz)) dialog('ナビ', '高速道路と一般道路が重なっています。どっちでナビする？', [['高速道路', () => goNav(true)], ['一般道路', () => goNav(false)]]); else goNav(); };
      $('miTaxi').onclick = () => taxiTo(tx, tz, f ? f.name : '目的地');
      $('miPin').onclick = () => { const n = prompt('ピンの名前', f ? f.name : G.areaName(tx, tz)); if (n === null) return; CV.addPin(tx, tz, n || 'ピン'); toast('お気に入りの場所にピンを立てました（ワープアプリから行けます）', 'good', 'pin'); draw(); };
      if ($('miClear')) $('miClear').onclick = () => { api.clearNav(); draw(); showInfo(f, wx, wz); };
    };
  } });
}
// ---------- 場所の検索（地図アプリ・カーナビ） ----------
let SEARCH_IDX = null;
const normQ = (t) => String(t).toLowerCase().replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[\s　・]/g, '');
function searchIndex() {
  if (SEARCH_IDX) return SEARCH_IDX;
  const out = [];
  for (const f of G.facilitiesIn(0, 0, G.N - 1, G.N - 1)) out.push({ n: f.name, sub: `${KIND_NAMES[f.kind] || ''}　${G.areaName(f.doorX, f.doorZ).replace(/（.*）/, '')}`, x: f.doorX, z: f.doorZ, f, ic: f.kind === 'station' ? 'train' : 'store', key: normQ(f.name + (KIND_NAMES[f.kind] || '') + (f.kind === 'station' ? 'えき駅' : '')) });
  for (const ln of TR.LINES) for (const st of ln.stops) { const n = TR.nameOf(st); out.push({ n: `バス停 ${n}`, sub: `${ln.id}番 循環バス`, x: st.sx, z: st.sz, ic: 'bus', key: normQ('バス停ばすてい' + n) }); }
  for (const ic of G.HW_ICS) out.push({ n: ic.n, sub: '高速道路のインターチェンジ', x: ic.x, z: ic.z, ic: 'route', key: normQ(ic.n + 'IC インター 高速') });
  for (const I of G.ISLANDS) out.push({ n: I.n, sub: '島', x: I.x, z: I.z, ic: 'anchor', key: normQ(I.n + 'しま島') });
  const seen = new Set();
  for (let j = 2; j < G.N - 1; j += 4) for (let i = 2; i < G.N - 1; i += 4) { const x = G.L(i), z = G.L(j); if (!G.islandOf(x, z)) continue; const a = G.areaName(x, z).replace(/（.*）/, ''); if (!a || seen.has(a)) continue; seen.add(a); out.push({ n: a, sub: 'まちの名前', x, z, ic: 'map', key: normQ(a) }); }
  return SEARCH_IDX = out;
}
export function searchPlaces(q, px, pz) {
  const k = normQ(q); if (!k) return [];
  const extra = [];
  for (const hid of S.houses) { const l = G.HOUSE_LOTS[hid]; if (l) extra.push({ n: hid === 'tent' ? 'テント' : (GM.houseDef(hid)?.n || '家'), sub: '自分の家', x: l.doorX, z: l.doorZ, ic: 'house', key: normQ('家いえうちじぶん自分 ' + (hid === 'tent' ? 'テント' : GM.houseDef(hid)?.n || '')) }); }
  for (const pn of CV.pins()) extra.push({ n: pn.n, sub: 'ピン（お気に入り）', x: pn.x, z: pn.z, ic: 'pin', key: normQ(pn.n + 'ぴん') });
  for (const v of api.vehicles.values()) if (v !== api.curVeh) extra.push({ n: GM.carDef(v.data)?.n || 'マイカー', sub: '自分の車', x: v.x, z: v.z, ic: 'car', key: normQ('くるま車マイカー' + (GM.carDef(v.data)?.n || '')) });
  const hits = [...extra, ...searchIndex()].filter(h => h.key.includes(k)).map(h => ({ ...h, d: Math.hypot(h.x - px, h.z - pz) }));
  hits.sort((a, b) => (a.key.startsWith(k) ? 0 : 1) - (b.key.startsWith(k) ? 0 : 1) || a.d - b.d);
  return hits.slice(0, 60);
}
// ---------- 高速料金の計算：入口と出口をえらぶだけ ----------
export function openHwFare(from, to) {
  const ics = [...G.HW_ICS].sort((a, b) => a.n.localeCompare(b.n, 'ja'));
  const near = G.nearestIC(api.P.x, api.P.z), st = { a: from || near, b: to || (api.navExit && api.navExit()) || null };
  const draw = (b) => {
    const opt = (sel) => ics.map((ic, i) => `<option value="${i}" ${ic === sel ? 'selected' : ''}>${esc(ic.n)}</option>`).join('');
    const f = st.a && st.b && st.a !== st.b ? G.hwFare(st.a, st.b) : null, disc = CI.licDisc();
    b.innerHTML = `<div class="note">${icon('info', 16)} 料金はとてもかんたん：<b>通ったICの数 × ${G.FARE_IC}円</b>（ETCなら <b>× ${G.FARE_IC_ETC}円</b>）。入った所と出た所のICもかぞえます。とちゅうの本線料金所では、それまでの分を先に払います。${disc ? `免許割引 ${Math.round(disc * 100)}%。` : ''}${CI.hwPassToday() ? '今日は1日パスで無料！' : ''}</div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:8px;margin:10px 0"><label>入口<select id="fA" class="inp" style="width:100%"><option value="">えらぶ</option>${opt(st.a)}</select></label><label>出口<select id="fB" class="inp" style="width:100%"><option value="">えらぶ</option>${opt(st.b)}</select></label></div>
      ${f ? `<div class="kv"><span>通るIC</span><b>${f.n}こ</b><span>道のり</span><b>約${(f.dist / 1000).toFixed(1)}km</b><span>一般レーン</span><b>${GM.yen(Math.max(1, Math.round(f.yen * (1 - disc))))}</b><span>ETCレーン</span><b>${GM.yen(Math.max(1, Math.round(f.etc * (1 - disc))))}</b></div>
        <button class="btn primary big" id="fNav" style="margin-top:10px">${icon('route', 18)} ${esc(st.b.n)} までナビ（高速を使う）</button>` : st.a && st.b && st.a === st.b ? '<div class="empty">入口と出口がおなじです</div>' : st.a && st.b ? '<div class="empty">その2つのICは高速道路でつながっていません</div>' : '<div class="empty">入口と出口のICをえらんでね</div>'}`;
    $('fA').onchange = (e) => { st.a = ics[+e.target.value] || null; draw(b); };
    $('fB').onchange = (e) => { st.b = ics[+e.target.value] || null; draw(b); };
    if ($('fNav')) $('fNav').onclick = () => { closeAll(); api.setNav(st.b.x, st.b.z, st.b.n, true); };
  };
  openPanel({ title: '高速料金けいさん', icon: 'ticket', color: '#1e8a4a', render: draw });
}
export function openSearch(onPick) {
  openPanel({ title: '場所をさがす', icon: 'search', color: '#3a9aff', render(b) {
    b.innerHTML = `<div class="ms-row big">${icon('search', 18)}<input id="sQ" placeholder="お店・駅・バス停・まちの名前など" autocomplete="off"></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${['コンビニ', 'ガソリン', 'スーパー', '駅', '病院', '駐車場', 'レストラン', '自分の家'].map(w => `<button class="btn small" data-w="${w}">${w}</button>`).join('')}</div><div id="sRes" style="display:flex;flex-direction:column;gap:6px"></div>`;
    let hits = [];
    const run = () => { const t = $('sQ').value.trim(); if (!t) { $('sRes').innerHTML = `<div class="empty">${icon('search', 30)}ことばを入れると、近い順に出てきます</div>`; return; } hits = searchPlaces(t, api.P.x, api.P.z); $('sRes').innerHTML = hits.length ? hits.map((h, i) => `<div class="li" data-h="${i}">${icon(h.ic, 20)}<div class="grow"><b>${esc(h.n)}</b><small>${esc(h.sub)}　約${(h.d / 1000).toFixed(1)}km</small></div><button class="btn small primary">${icon('route', 15)} ここへ</button></div>`).join('') : `<div class="empty">${icon('search', 30)}見つかりませんでした</div>`; bind($('sRes'), '[data-h]', (el) => { const h = hits[+el.dataset.h]; closePanel(); onPick(h.x, h.z, h.n, h.f); }); };
    $('sQ').oninput = run; bind(b, '[data-w]', (el) => { $('sQ').value = el.dataset.w === 'ガソリン' ? 'ガソリンスタンド' : el.dataset.w === 'レストラン' ? '食堂' : el.dataset.w === '駐車場' ? 'パーキング' : el.dataset.w; run(); });
    run(); setTimeout(() => $('sQ')?.focus(), 60);
  } });
}
function taxiFare(dist) { return Math.round((500 + Math.max(0, dist - 1000) / 1000 * 400) / 10) * 10; }
function taxiTo(x, z, name) {
  // 道路でつながっていて6kmまでなら、本当に走っていく（メーターつき）
  { const r = findRouteUI(api.P.x, api.P.z, x, z), len = r ? routeLenUI(r) : 0; if (r && len < 6000 && G.islandOf(x, z) === G.islandOf(api.P.x, api.P.z)) { const f2 = TR.taxiFare(len); if (S.money < f2) { toast('お金が足りません', 'bad', 'warn'); return; } dialog('タクシー', `${name} まで だいたい ${yen(f2)}（${(len / 1000).toFixed(1)}km）です。乗りますか？\nタクシーが道路を走って連れていってくれます`, [['乗る', () => { closeAll(); toast('タクシーをよびました。少し待ってね', '', 'taxi'); api.taxiGo(x, z); }], ['やめる', null]]); return; } }
  const dist = Math.hypot(x - api.P.x, z - api.P.z), fare = taxiFare(dist);
  if (S.money < fare) { toast('お金が足りません', 'bad', 'warn'); return; }
  dialog('タクシー', `${name} まで ${yen(fare)} です。乗りますか？（${Math.max(5, Math.round(dist / 500))}分くらい）`, [['乗る', () => {
    GM.addMoney(-fare, 'タクシー'); closePanel();
    api.fade(() => {
      let tx = x, tz = z;
      for (let r = 0; r < 40; r += 2) { let ok = false; for (let a = 0; a < 8; a++) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!G.blockedWater(px, pz) && !hitBox(px, pz)) { tx = px; tz = pz; ok = true; break; } } if (ok) break; }
      api.teleport(tx, tz); api.fastForward(Math.max(5, Math.round(dist / 500)));
      toast(`${name} に着きました`, 'good', 'nav');
    });
  }], ['やめる', null]]);
}
function hitBox(x, z) { return false; }

// ---------- ヘルプ ----------
export function openHelp(tab) {
  const T = {
    start: `<h3>${icon('sparkle', 20)} ようこそ、まちライフ ドライブへ！</h3><p>20km四方の大きな街で、自由にくらすゲームです。最初は <b>テント</b>・<b>釣りセット</b>・<b>50万円</b> だけ。</p>
      <ol><li>まずはキャンプ場の目の前の <b>川で釣り</b>（水の近くで「釣りをする」）。</li><li>釣った魚は <b>魚市場</b> や <b>釣具店</b> で売れます。</li><li>おなかがすいたら <b>コンビニ</b> でごはん。眠くなったら <b>テントで寝る</b>。</li><li>お金がたまったら <b>カーディーラー</b> で車（中古車なら38万円〜、自転車は1万9800円）。</li><li>いろいろなお店で <b>バイト</b> したり、<b>家</b> を買って <b>家具（全部無料）</b> を置いたり。</li></ol>
      <p>画面下の <b>スマートウォッチ</b> から、マップ・ナビ・ショップ・家電の遠隔操作などができます。</p>`,
    ctrl: `<h3>${icon('gamepad', 20)} 操作方法</h3><div class="kv"><span>移動・ハンドル</span><b>左のスティック / WASD / 矢印キー / コントローラーの左スティック</b><span>視点</span><b>画面をドラッグ / 右スティック / 2本指でズーム</b><span>アクセル・ブレーキ</span><b>右のペダル / W・S / ZR・ZL</b><span>ギア（シフトレバー）</span><b>右下のレバーで P・R・D・S・L・B・M（くわしくは「車の運転」）。R キーで D ⇔ R、T キーで順番に</b><span>バック</span><b>R に入れてアクセル。D のまま止まってブレーキを押し続けてもバックできます</b><span>サイドブレーキ（ドリフト）</span><b>サイド / スペース / R</b><span>調べる・入る・話す</span><b>白いボタン / E キー / A ボタン</b><span>乗る・降りる</span><b>オレンジのボタン / F キー / X ボタン</b><span>ライト・ホーン・カメラ切替</span><b>小さいボタン / L・H・C キー</b><span>マップ</span><b>M キー</b><span>スマートウォッチ</span><b>画面下の時計 / Q・Tab キー / − ボタン</b><span>ポーズ</span><b>P・Esc キー / ＋ ボタン</b></div>`,
    life: `<h3>${icon('wallet', 20)} お金とくらし</h3><ul><li>お金は日本円。バイト・釣り・虫取り・潮干狩り・畑で稼げます。</li><li><b>おなか</b>：食べ物で回復。0に近いと走れません。</li><li><b>眠気</b>：寝ると回復（家のベッド、テントの寝袋、ホテル）。</li><li><b>清潔</b>：お風呂（家・銭湯）と洗濯で回復。</li><li><b>気分</b>：ほうっておくと少しずつ下がります。1日に1回楽しいこと（テレビ・おふろ・ドライブなど）をすればOK。NPCにも気分があります。</li><li>毎月1日に <b>電気・水道・ガス代、税金、家賃</b> の請求書が家のポストにとどきます（とても安め）。10日以内にポストで払ってね。ポストからフレンドに手紙やプレゼントも送れます。</li><li>ゲーム内の時間は、最初は <b>現実の1秒 = ゲームの1分</b>。設定で変えられます。</li></ul>`,
    outdoor: `<h3>${icon('fish', 20)} 釣り・虫取り・潮干狩り・畑</h3><ul><li><b>釣り</b>：川・海・池の近くで水の方を向いて「釣りをする」。ウキが沈んだら「引く」、緑のゾーンでタイミングよくタップ。季節と時間で釣れる魚が変わります（全${FISH.filter(f => !f.junk).length}種）。エサ・ルアー・クーラーボックスがあると有利。</li><li><b>虫取り</b>：森・公園・田んぼ・川の近くで、キラキラ光る虫に近づいて「捕まえる」（虫取り網が必要。かんたんに捕まえられます）。夜はカブトムシやクワガタ（全${BUGS.length}種）。</li><li><b>潮干狩り</b>：海辺の砂浜の波打ちぎわで、熊手（またはスコップ）を持って「潮干狩りをする」。</li><li><b>森の幸</b>：森・公園・野原の地面に、いちご・くり・キノコ・タケノコなどがキラキラ光って生えています。近づいて「ひろう」。いちご類はそのまま、キノコなどは焼くと食べられます（毒キノコに注意）。直売所・スーパーで売れます。</li><li><b>畑</b>：直売所で畑を借りる（月1,000円）か古民家を買う。クワ → 種 → 毎日水やり → 収穫。</li><li>売り先：魚・貝は魚市場（高い）や釣具店、虫は昆虫ショップ、作物は直売所やスーパー。</li></ul>`,
    house: `<h3>${icon('house', 20)} 家と家具</h3><ul><li>不動産屋で家を買う・借りる。買った家の玄関で「家に入る」。</li><li>家の中で「家具をおく・動かす」→ カタログから選んで「置く」。家具は <b>${FURNITURE.length}種類以上、全部無料</b>。</li><li>電気・ベッド・エアコン・洗濯機・テレビ・冷蔵庫・コンロ・お風呂・ピアノ・水槽など、ほとんどの家具が実際に使えます。</li><li>スマートウォッチの <b>ホーム</b> アプリで、外からエアコンや電気を操作できます。</li><li>家電をつけっぱなしにすると電気代が少し上がります。</li></ul>`,
    job: `<h3>${icon('briefcase', 20)} バイト</h3><ul><li>ほとんどのお店で働けます（お店に入って「バイト」タブ）。</li><li>レジ打ち・品出し・調理・給油は、ミニゲームのできばえでお給料が変わります（4時間のシフト）。</li><li>宅配やピザの <b>配達</b> は、車や自転車で実際に届けます。距離が長いほど高い！</li><li>スマートウォッチの <b>バイト</b> アプリで、近くの働ける場所がわかります。</li></ul>`,
    acc: `<h3>${icon('user', 20)} たいアカウントとセーブ</h3><ul><li>タイトル画面の「たいアカウント」からログイン（たいアカウントセンターと同じアカウント）。</li><li>お金・持ち物・家・家具の配置・車・設定・メモなど、全部がクラウドに保存されます。</li><li>自動保存：端末内は30秒ごと。クラウドは使用量を抑えるため、変更があるときだけ3分に1回まで（ポーズ画面の「セーブする」ですぐ保存）。</li><li>写真（アルバム）は容量を使わないよう、この端末の中に保存されます。</li><li>フレンドアプリでフレンドコードを交換すると、おたがいの様子が見られます。</li></ul>`,
    ipad: `<h3>${icon('phone', 20)} ホーム画面に追加</h3><p>Safari の共有ボタン → 「ホーム画面に追加」で、アプリのように遊べます（アイコンつき）。</p><p>ステージマネージャで上の方が見にくいときは、設定 → 画面 → <b>上の余白</b> で調整できます。</p>`,
  };
  const NAMES = { start: 'はじめに', ctrl: '操作', life: 'くらし', outdoor: '釣り・虫・畑', house: '家と家具', job: 'バイト', acc: 'アカウント', ipad: 'iPad' };
  for (const [id, n, , fn] of HELP_TABS) { T[id] = fn(); NAMES[id] = n; }
  openPanel({ title: 'ヘルプ', icon: 'help', color: '#6a7a8a', tab: tab || 'start', tabs: [['start', 'はじめに', 'sparkle'], ['ctrl', '操作', 'gamepad'], ...HELP_TABS.slice(0, 2).map(([id, n, ic]) => [id, n, ic]), ['life', 'くらし', 'wallet'], ...HELP_TABS.slice(2).map(([id, n, ic]) => [id, n, ic]), ['outdoor', '釣り・虫・畑', 'fish'], ['house', '家と家具', 'house'], ['job', 'バイト', 'briefcase'], ['acc', 'アカウント', 'user'], ['ipad', 'iPad', 'phone'], ['find', 'さがす', 'search']], render(b, t) {
    if (t === 'find') {
      b.innerHTML = `<input id="hq" placeholder="さがしたいことば（例：釣り、高速、ナビ、セーブ）" style="width:100%;margin-bottom:10px"><div id="hres"></div>`;
      const box = document.createElement('div'), run = () => { const q = $('hq').value.trim(); if (!q) { $('hres').innerHTML = ''; return; } const out = []; for (const [k, html] of Object.entries(T)) { box.innerHTML = html; box.querySelectorAll('li, p, .kv > *').forEach(el => { const tx = el.textContent; if (tx.includes(q)) out.push(`<div class="li"><div class="grow"><small>${esc(NAMES[k] || k)}</small><div>${esc(tx).replaceAll(esc(q), `<mark>${esc(q)}</mark>`)}</div></div></div>`); }); } $('hres').innerHTML = out.length ? out.slice(0, 40).join('') : `<div class="empty">${icon('search', 30)}見つかりませんでした</div>`; };
      $('hq').oninput = run; setTimeout(() => $('hq')?.focus(), 50); return;
    }
    b.innerHTML = `<div class="note" style="font-size:14.5px;line-height:1.85">${T[t]}</div>`; } });
}

// ---------- アプリ：ネットショップ ----------
function openOnlineShop() {
  const all = {};
  for (const [cid, c] of Object.entries(CHAINS)) for (const id of (c.buy || [])) if (ITEMS[id] && !all[id] && ['food', 'ingredient', 'tool', 'seed'].includes(ITEMS[id].cat)) all[id] = cid;
  const cats = [['food', '食べ物', 'food'], ['ingredient', '食材', 'kitchen'], ['tool', '道具', 'wrench'], ['seed', '種', 'seed']];
  openPanel({ title: 'ネットショップ', icon: 'bag', tabs: cats, render(b, t, re) {
    const ids = Object.keys(all).filter(id => ITEMS[id].cat === t);
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('truck', 16)} 注文するとすぐに届きます（送料 ${yen(300)}）。お店で買うより少し高めです。</div><div class="grid">${ids.map(id => { const it = ITEMS[id], p = Math.round(GM.priceOf(all[id], id) * 1.1); return itemCard({ name: it.n, ic: it.ic, price: yen(p), desc: effectText(it), own: S.inv[id] ? `${S.inv[id]}こ` : '', acts: `<button class="btn small primary" data-o="${id}" data-p="${p}">注文</button>` }); }).join('')}</div>`;
    bind(b, '[data-o]', (el) => { const p = +el.dataset.p + 300; if (S.money < p) { toast('お金が足りません', 'bad', 'warn'); return; } GM.addMoney(-p, 'ネットショップ'); GM.give(el.dataset.o); AU.sfx('buy'); toast(`${ITEMS[el.dataset.o].n} が届きました`, 'good', 'truck'); re(); });
  } });
}
// ---------- カメラ ----------
function openCamera() {
  closeAll();
  const hud = $('hud'); hud.style.opacity = '0';
  const bar = document.createElement('div'); bar.style.cssText = 'position:fixed;left:50%;bottom:calc(var(--bottom) + 20px);transform:translateX(-50%);z-index:25;display:flex;gap:10px';
  const FL = [['なし', ''], ['セピア', 'sepia(0.85)'], ['モノクロ', 'grayscale(1)'], ['あざやか', 'saturate(1.6) contrast(1.08)'], ['ふんわり', 'brightness(1.12) saturate(0.85) contrast(0.9)'], ['夕方', 'sepia(0.35) saturate(1.4) hue-rotate(-12deg)']]; let flt = '';
  document.body.classList.add('photomode');
  bar.innerHTML = `<div class="phFl">${FL.map(([n, f], i) => `<button class="tab ${i ? '' : 'on'}" data-fl="${i}">${n}</button>`).join('')}</div><button class="btn big primary" id="shot">${icon('camera', 24)} 撮る</button><button class="btn big" id="shotEnd">${icon('close', 22)} おわる</button>`;
  document.body.appendChild(bar);
  toast('画面をドラッグして構図を決めてね', '', 'camera');
  bar.querySelectorAll('[data-fl]').forEach(el => el.onclick = () => { flt = FL[+el.dataset.fl][1]; document.getElementById('c').style.filter = flt; bar.querySelectorAll('[data-fl]').forEach(x => x.classList.toggle('on', x === el)); });
  $('shot').onclick = () => { api.takePhoto(flt); toast('アルバムに保存しました', 'good', 'image'); };
  $('shotEnd').onclick = () => { bar.remove(); hud.style.opacity = '1'; document.getElementById('c').style.filter = ''; document.body.classList.remove('photomode'); };
}
// ---------- コーデ ----------
function openOutfit() {
  const HAIR = [0x3a2a20, 0x1a1a1a, 0x8a5a3a, 0xd8b070, 0xf4e0b0, 0xc84a3a, 0x7a5ab0, 0x5ab0c8];
  const SK = { top: 'style', bottom: 'bottomStyle', hat: 'hatStyle', shoes: 'shoesStyle' };
  let filter = 'all';
  openPanel({ title: 'コーデ', icon: 'shirt', color: '#e84a8a', tabs: [['top', 'トップス', 'shirt'], ['bottom', 'ボトムス', 'layers'], ['hat', 'ぼうし', 'hat'], ['shoes', 'くつ', 'walk'], ['hair', '髪の色', 'palette']], render(b, t, re) {
    const apply = () => { api.rebuildPlayer(); AU.sfx('click'); re(); };
    if (t === 'hair') { b.innerHTML = `<div class="colors">${HAIR.map(c => `<button class="color-dot ${S.outfit.hair === c ? 'on' : ''}" data-c="${c}" style="width:52px;height:52px;background:#${c.toString(16).padStart(6, '0')}"></button>`).join('')}</div>`; bind(b, '[data-c]', (el) => { S.outfit.hair = +el.dataset.c; apply(); }); return; }
    const owned = CLOTHES.filter(c => c.slot === t && S.clothes.includes(c.id));
    const def = t === 'top' ? [{ id: 'def', n: 'いつものオレンジT', col: 0xff9f2d, style: 'basic', label: 'Tシャツ' }] : t === 'bottom' ? [{ id: 'def', n: 'いつものネイビーパンツ', col: 0x23345e, style: 'basic', label: 'パンツ' }] : t === 'shoes' ? [{ id: 'def', n: 'いつもの白スニーカー', col: 0xf4f4f0, style: 'basic', label: 'スニーカー' }] : [{ id: 'none', n: 'かぶらない', col: null, style: 'basic', label: 'なし' }];
    const styles = [...new Set(owned.map(c => c.label))];
    if (filter !== 'all' && !styles.includes(filter)) filter = 'all';
    const list = [...def, ...owned].filter(c => filter === 'all' || c.label === filter || c.id === 'def' || c.id === 'none');
    const total = CLOTHES.filter(c => c.slot === t).length;
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} 持っている服 ${owned.length} / ${total}種類（全部で${CLOTHES.length}種類）。服は「ゆるっとウェア」「STREET PARADE」で買えます。家の鏡やクローゼットからも着がえられます。</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"><button class="tab ${filter === 'all' ? 'on' : ''}" data-f="all">すべて</button>${styles.map(st => `<button class="tab ${filter === st ? 'on' : ''}" data-f="${st}">${st}</button>`).join('')}</div>
      <div class="grid">${list.map(c => { const on = S.outfit[t] === c.col && (S.outfit[SK[t]] || 'basic') === (c.style || 'basic'); return `<button class="item" data-id="${c.id}" style="${on ? 'border-color:var(--acc)' : ''}"><div class="row"><div class="ic" style="background:${c.col == null ? '#333' : '#' + c.col.toString(16).padStart(6, '0')};color:${c.col > 0xaaaaaa ? '#222' : '#fff'}">${icon(t === 'hat' ? 'hat' : t === 'shoes' ? 'walk' : t === 'bottom' ? 'layers' : 'shirt', 22)}</div><div class="nm">${esc(c.n)}</div></div>${on ? '<span class="own">着ている</span>' : ''}</button>`; }).join('')}</div>`;
    bind(b, '[data-f]', (el) => { filter = el.dataset.f; re(); });
    bind(b, '[data-id]', (el) => { const c = list.find(x => x.id === el.dataset.id); S.outfit[t] = c.col; S.outfit[SK[t]] = c.style || 'basic'; apply(); });
  } });
}
// ---------- フレンド ----------
function openFriends() {
  openPanel({ title: 'フレンド', icon: 'users', color: '#2fbf7a', tabs: [['list', 'フレンド', 'users'], ['add', '追加', 'plus'], ['mail', 'メッセージ', 'chat']], render(b, t, re) {
    if (!SV.cloud.user) { b.innerHTML = `<div class="empty">${icon('user', 40)}フレンド機能を使うには、たいアカウントでログインしてください<button class="btn primary" id="frLogin">ログイン</button></div>`; $('frLogin').onclick = () => openLogin(); return; }
    const code = SV.friendCode(SV.cloud.user.uid);
    if (t === 'add') {
      b.innerHTML = `<div class="note">あなたのフレンドコード：<b style="font-size:22px;letter-spacing:3px;color:var(--acc2)">${code}</b><br>（一度セーブすると、フレンドに見つけてもらえるようになります）</div>
        <div class="login-form" style="margin-top:12px"><input id="frCode" maxlength="6" placeholder="相手のフレンドコード（6文字）" style="text-transform:uppercase"><button class="btn primary" id="frFind">${icon('search', 18)} さがす</button><div class="err" id="frErr"></div></div>
        <div class="sec">あなたのひとこと</div><div class="login-form"><input id="frStatus" maxlength="40" value="${esc(S.status || '')}" placeholder="例：釣りにハマってます"><button class="btn" id="frSaveSt">保存</button></div>`;
      $('frFind').onclick = async () => { $('frErr').textContent = ''; try { const f = await SV.findFriend($('frCode').value.trim()); if (!f) { $('frErr').textContent = '見つかりませんでした'; return; } if (f.uid === SV.cloud.user.uid) { $('frErr').textContent = 'それはあなたのコードです'; return; } if (!S.friends.some(x => x.uid === f.uid)) S.friends.push({ uid: f.uid, name: f.name }); toast(`${f.name} さんをフレンドに追加しました`, 'good', 'users'); api.autosave(); } catch (e) { $('frErr').textContent = e.message; } };
      $('frSaveSt').onclick = () => { S.status = $('frStatus').value; toast('保存しました（次のセーブで反映）', 'good', 'check'); };
      return;
    }
    if (t === 'mail') {
      b.innerHTML = `<div class="empty">${icon('chat', 30)}読みこみ中…</div>`;
      SV.readMail().then(list => { b.innerHTML = list.length ? `<div class="list">${list.map(m => `<div class="li">${icon('chat', 22)}<div class="grow"><b>${esc(m.name)}</b><small>${new Date(m.at).toLocaleString('ja-JP')}</small><div>${esc(m.text)}</div></div></div>`).join('')}</div>` : `<div class="empty">${icon('chat', 40)}メッセージはありません</div>`; });
      return;
    }
    if (!S.friends.length) { b.innerHTML = `<div class="empty">${icon('users', 40)}まだフレンドがいません<div class="note">「追加」タブでフレンドコードを入れてね。あなたのコード：<b>${code}</b></div></div>`; return; }
    b.innerHTML = `<div class="empty">${icon('users', 30)}読みこみ中…</div>`;
    SV.getProfiles(S.friends.map(f => f.uid)).then(ps => {
      b.innerHTML = `<div class="list">${S.friends.map(fr => { const p = ps.find(x => x.uid === fr.uid) || {}; return `<div class="li">${icon('user', 26)}<div class="grow"><b>${esc(p.name || fr.name)}</b><small>${p.days ? p.days + '日目' : ''}　${esc(p.car || '車なし')}　${esc(p.home || '')}　${p.money != null ? yen(p.money) : ''}</small>${p.status ? `<small>「${esc(p.status)}」</small>` : ''}</div>${p.homeId && p.homeId !== 'tent' ? `<button class="btn small primary" data-vis="${fr.uid}">${icon('house', 16)} 家へ</button>` : ''}<button class="btn small" data-m="${fr.uid}">${icon('chat', 16)}</button><button class="btn small danger" data-d="${fr.uid}">${icon('trash', 16)}</button></div>`; }).join('')}</div>`;
      bind(b, '[data-m]', (el) => { const text = prompt('メッセージ（120文字まで）'); if (text) SV.sendMail(el.dataset.m, text).then(() => toast('送りました', 'good', 'chat')).catch(e => toast(e.message, 'bad', 'warn')); });
      bind(b, '[data-d]', (el) => { S.friends = S.friends.filter(f => f.uid !== el.dataset.d); re(); });
      bind(b, '[data-vis]', (el) => { const p = ps.find(x => x.uid === el.dataset.vis); if (p) { closeAll(); api.visitFriend(p); } });
    });
  } });
}
// ---------- スマートホーム ----------
function openSmartHome() {
  const houses = S.houses;
  openPanel({ title: 'ホーム（スマートホーム）', icon: 'smarthome', color: '#f2a81d', tabs: houses.map(hid => [hid, GM.houseDef(hid).n.replace(/（.*）/, ''), hid === 'tent' ? 'tent' : 'house']), render(b, hid, re) {
    const list = S.furn[hid] || [], dev = S.dev[hid] || (S.dev[hid] = []);
    if (hid === 'tent') { b.innerHTML = `<div class="empty">${icon('tent', 40)}テントには電気がきていません<div class="note">ランタンは電池式です。家を買うと、エアコンや電気を外から操作できます。</div><button class="btn primary" data-cam="tent">${icon('camera', 16)} 見守りカメラを見る</button></div>`; bind(b, '[data-cam]', () => api.openSecCam('tent')); return; }
    const inside = api.interior.active && api.interior.house === hid;
    const rows = [];
    list.forEach((p, i) => { const d = FURN_BY_ID[p.id]; if (!d || !['light', 'ac', 'tv', 'fan', 'heater', 'kotatsu', 'music', 'washer', 'bath', 'aquarium', 'pc'].includes(d.act)) return; rows.push([i, d]); });
    const st = (i) => dev[i] || (dev[i] = {});
    const temp = S.acTemp[hid] || 24;
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('wifi', 16)} ${inside ? '家の中にいます' : '外から家電を操作できます'}。外の気温 ${Math.round(GM.outsideTemp())}℃</div>
      <div class="li" style="margin-bottom:8px">${icon('camera', 24)}<div class="grow"><b>見守りカメラ（360度）</b><small>家のまわりを、玄関・屋根の上・庭から見られます</small></div><button class="btn small primary" data-cam="${hid}">見る</button></div>
      <div class="li" style="margin-bottom:8px">${icon('bulb', 24)}<div class="grow"><b>部屋の電気（天井）</b></div><button class="toggle ${dev.main ? 'on' : ''}" data-main="1"></button></div>
      <div class="list">${rows.map(([i, d]) => { const s = st(i); let ctl = '';
        if (d.act === 'washer') ctl = s.run ? `<span class="chip acc">洗濯中 あと${Math.ceil(s.left || 0)}分</span>` : `<button class="btn small" data-wash="${i}">スタート</button>`;
        else if (d.act === 'bath') ctl = s.full ? '<span class="chip acc">わいています</span>' : `<button class="btn small" data-bath="${i}">お湯はり</button>`;
        else if (d.act === 'ac') ctl = `<button class="btn small" data-t="-1">${icon('minus', 14)}</button><b>${temp}℃</b><button class="btn small" data-t="1">${icon('plus', 14)}</button><button class="toggle ${s.on ? 'on' : ''}" data-tg="${i}"></button>`;
        else ctl = `<button class="toggle ${s.on ? 'on' : ''}" data-tg="${i}"></button>`;
        return `<div class="li">${icon({ light: 'lamp', ac: 'ac', tv: 'tv', fan: 'fan', heater: 'flame', kotatsu: 'flame', music: 'music', washer: 'washer', bath: 'bath', aquarium: 'fish', pc: 'phone' }[d.act], 22)}<div class="grow"><b>${esc(d.n.replace(/^.*の/, ''))}</b><small>${esc(d.n)}${POWER[d.act] ? `　${POWER[d.act]}kW` : ''}</small></div>${ctl}</div>`; }).join('') || '<div class="note">操作できる家電がありません。家具カタログから置いてね</div>'}</div>`;
    const sync = (i) => { if (inside && api.interior.items[i]) { api.interior.items[i].state = dev[i]; api.applyState(api.interior.items[i]); } };
    bind(b, '[data-tg]', (el) => { const i = +el.dataset.tg; st(i).on = !st(i).on; sync(i); AU.sfx('switch'); re(); });
    bind(b, '[data-cam]', (el) => api.openSecCam(el.dataset.cam));
    bind(b, '[data-main]', () => { dev.main = !dev.main; if (inside) { api.interior.mainOn = dev.main; } AU.sfx('switch'); re(); });
    bind(b, '[data-t]', (el) => { S.acTemp[hid] = Math.max(16, Math.min(30, temp + +el.dataset.t)); AU.sfx('click'); re(); });
    bind(b, '[data-wash]', (el) => { const i = +el.dataset.wash; Object.assign(st(i), { run: true, left: 45, det: GM.useOnce('detergent') }); S.bills.water += 1; sync(i); toast('洗濯をスタートしました', 'good', 'washer'); re(); });
    bind(b, '[data-bath]', (el) => { const i = +el.dataset.bath; st(i).full = true; S.bills.water += 1; S.bills.gas += 1; sync(i); toast('お風呂をわかしました', 'good', 'bath'); re(); });
  } });
}
export function openAC(hid, it) {
  openPanel({ title: 'エアコン', icon: 'ac', render(b, t, re) {
    const temp = S.acTemp[hid] || 24, s = it.state;
    b.innerHTML = `<div class="empty" style="padding:20px">${icon('ac', 56)}<div style="font-size:48px;font-weight:300">${temp}℃</div><div class="note">部屋の温度 ${api.interior.roomTemp.toFixed(1)}℃　外 ${Math.round(GM.outsideTemp())}℃</div>
      <div style="display:flex;gap:10px"><button class="btn big" id="acDn">${icon('minus', 22)}</button><button class="btn big ${s.on ? 'danger' : 'primary'}" id="acPw">${icon('power', 22)} ${s.on ? '止める' : 'つける'}</button><button class="btn big" id="acUp">${icon('plus', 22)}</button></div>
      <div class="note">${s.on ? '運転中（自動）。快適な温度だと気分が上がります。' : '止まっています'}　消費電力 ${POWER.ac}kW</div></div>`;
    $('acDn').onclick = () => { S.acTemp[hid] = Math.max(16, temp - 1); AU.sfx('beep'); re(); };
    $('acUp').onclick = () => { S.acTemp[hid] = Math.min(30, temp + 1); AU.sfx('beep'); re(); };
    $('acPw').onclick = () => { s.on = !s.on; api.applyState(it); api.saveDevices(); AU.sfx('beep'); re(); };
  } });
}
export function sleepMenu(q) {
  dialog('ねる', q < 0.7 ? '寝袋だと少し体がいたいかも…（ホームセンターの高級寝袋があると快適）' : 'どのくらい寝ますか？', [['朝まで寝る', () => api.sleep(q)], ['2時間だけ仮眠', () => api.sleep(q, 2)], ['8時間寝る', () => api.sleep(q, 8)], ['やめる', null]]);
}
export function openFridge(micro) {
  openPanel({ title: micro ? '電子レンジ' : '冷蔵庫', icon: micro ? 'bento' : 'fridge', render(b, t, re) {
    const foods = Object.keys(S.inv).filter(id => ITEMS[id] && ITEMS[id].cat === 'food');
    b.innerHTML = foods.length ? `<div class="grid">${foods.map(id => itemCard({ name: ITEMS[id].n, ic: ITEMS[id].ic, own: `${S.inv[id]}こ`, desc: effectText(ITEMS[id]) + (micro ? '　温めると気分 +3' : ''), acts: `<button class="btn small primary" data-e="${id}">${micro ? '温めて食べる' : '食べる'}</button>` })).join('')}</div>` : `<div class="empty">${icon('fridge', 40)}食べ物がありません<div class="note">コンビニやスーパーで買ってこよう</div></div>`;
    bind(b, '[data-e]', (el) => { const it = GM.eat(el.dataset.e); if (it) { if (micro) S.stats.mood = Math.min(100, S.stats.mood + 3); AU.sfx('eat'); toast(`${it.n} を食べました`, 'good', 'food'); } re(); });
  } });
}
export function openCook(it) {
  openPanel({ title: '料理', icon: 'chef', render(b, t, re) {
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} スーパーで食材を買って、手作りごはん！外食より安くて、おなかも気分もたっぷり回復します。</div><div class="bagBar"><button class="tab ${S.settings.cookOnly ? 'on' : ''}" id="ckOnly">${icon('check', 14)} 今作れる料理だけ</button></div><div class="grid wide">${RECIPES.filter(r => !S.settings.cookOnly || GM.canCook(r)).map(r => { const ok = GM.canCook(r); return itemCard({ name: r.n, ic: 'chef', price: `おなか +${r.eat}　気分 +${r.mood}`, desc: '材料：' + Object.keys(r.need).map(id => id === 'anyfish' ? `<span class="chip ${Object.keys(S.inv).some(k => ITEMS[k] && ITEMS[k].cat === 'fish') ? 'acc' : ''}">釣った魚</span>` : `<span class="chip ${GM.has(id) ? 'acc' : ''}">${ITEMS[id].n}</span>`).join(' ') + `<br>${r.min}分`, acts: `<button class="btn small ${ok ? 'primary' : ''}" data-r="${r.id}" ${ok ? '' : 'disabled'}>作る</button>` }); }).join('')}</div>`;
    const gr = GM.grillable();
    b.innerHTML = `<div class="sec">${icon('flame', 16)} 焼いて食べる（釣った魚・貝・作物）</div>` + (gr.length ? `<div class="grid">${gr.map(id => { const e = GM.grillEffect(id); return itemCard({ name: ITEMS[id].n + 'の塩焼き'.replace(/の塩焼き$/, ITEMS[id].cat === 'crop' ? 'のグリル' : 'の塩焼き'), ic: ITEMS[id].ic, own: `${S.inv[id]}こ`, price: `おなか +${e.eat}　気分 +${e.mood}`, acts: `<button class="btn small primary" data-g="${id}">${icon('flame', 14)} 焼いて食べる</button>` }); }).join('')}</div>` : `<div class="note">焼けるものがありません。魚を釣ったり、潮干狩りや畑でとってこよう</div>`) + `<div class="sec">${icon('chef', 16)} レシピ</div>` + b.innerHTML;
    bind(b, '[data-g]', (el) => { const r = GM.grillEat(el.dataset.g); if (!r) return; it.state.on = true; api.applyState(it); AU.sfx('eat'); api.fastForward(10); setTimeout(() => { it.state.on = false; api.applyState(it); }, 2000); api.attachHands(); toast(`${r.n} を焼いて食べました。おいしい！（おなか +${r.eat}）`, 'gold', 'flame'); re(); });
    if ($('ckOnly')) $('ckOnly').onclick = () => { S.settings.cookOnly = !S.settings.cookOnly; re(); };
    bind(b, '[data-r]', (el) => { const r = RECIPES.find(x => x.id === el.dataset.r); if (!GM.cook(r)) return; it.state.on = true; api.applyState(it); AU.sfx('eat'); api.fastForward(r.min); setTimeout(() => { it.state.on = false; api.applyState(it); }, 2500); toast(`${r.n} を作って食べました。おいしい！`, 'gold', 'chef'); re(); });
  } });
}
export function openPiano() {
  let n = 0;
  openPanel({ title: 'ピアノ', icon: 'music', render(b) {
    const W = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
    b.innerHTML = `<div style="display:flex;justify-content:center;gap:3px;padding:20px 0;touch-action:none">${W.map(k => `<button data-n="${k}" style="width:44px;height:180px;background:#fafaf6;border-radius:0 0 8px 8px;color:#222;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;font-size:11px">${['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'][W.indexOf(k) % 7]}</button>`).join('')}</div><div class="note">けんばんをタップして演奏しよう。気分が上がります。</div>`;
    b.querySelectorAll('[data-n]').forEach(el => el.onpointerdown = () => { AU.pianoNote(+el.dataset.n); el.style.background = '#ffd38a'; setTimeout(() => el.style.background = '#fafaf6', 150); { n++; const pb = H.pianoNote(); if (pb) S.stats.mood = Math.min(100, S.stats.mood + pb); } });
  } });
}
export function openCatalog(cb) {
  let q = '', cat = null;
  openPanel({ title: `家具カタログ（${FURNITURE.length}種類・全部無料）`, icon: 'sofa', tabs: CAT_GROUPS.map(([n], i) => [String(i), n]), render(b, t, re) {
    const g = CAT_GROUPS[+t];
    if (!cat || !g[1].includes(cat)) cat = g[1][0];
    b.innerHTML = `<input id="catQ" placeholder="さがす（例：北欧 ソファ、ピンク、エアコン）" value="${esc(q)}" style="width:100%;margin-bottom:10px"><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px" id="catC">${g[1].map(c => `<button class="tab ${c === cat && !q ? 'on' : ''}" data-c="${c}">${CAT_NAMES[c]}</button>`).join('')}</div><div class="grid" id="catG"></div>`;
    const fill = () => {
      let list;
      if (q) { const ws = q.split(/\s+/).filter(Boolean); list = FURNITURE.filter(f => ws.every(w => f.n.includes(w))).slice(0, 150); }
      else list = FURNITURE.filter(f => f.cat === cat);
      $('catG').innerHTML = list.map(f => itemCard({ name: f.n, ic: catIcon(f), icStyle: f.col ? `background:#${f.col.toString(16).padStart(6, '0')};color:${f.col > 0xaaaaaa ? '#222' : '#fff'}` : '', price: '無料', desc: `${f.w}×${f.d}m　高さ${f.h}m${f.act ? '　<span class="chip acc">使える</span>' : ''}`, acts: `<button class="btn small primary" data-f="${f.id}">これを置く</button>` })).join('') || '<div class="note">見つかりませんでした</div>';
      bind($('catG'), '[data-f]', (el) => { closePanel(); cb(FURN_BY_ID[el.dataset.f]); });
    };
    fill();
    bind(b, '[data-c]', (el) => { cat = el.dataset.c; q = ''; re(); });
    $('catQ').oninput = (e) => { q = e.target.value.trim(); fill(); };
  } });
}
function catIcon(f) { return { light: 'lamp', sleep: 'bed', tv: 'tv', fridge: 'fridge', cook: 'stove', washer: 'washer', ac: 'ac', fan: 'fan', heater: 'flame', bath: 'bath', sit: 'chair', piano: 'music', aquarium: 'fish', music: 'music', pc: 'phone', water: 'leaf', clock: 'clock' }[f.act] || (f.cat.includes('table') ? 'grid' : f.cat.includes('rug') ? 'layers' : 'sofa2'); }
export function chooseSeed(tt) {
  const seeds = Object.keys(S.inv).filter(id => ITEMS[id] && ITEMS[id].cat === 'seed');
  if (!seeds.length) { toast('種を持っていません（ホームセンターで買えます）', 'bad', 'seed'); return; }
  dialog('畑', 'どの種をまく？', [...seeds.map(id => [`${ITEMS[id].n}（${CROPS[id].days}日）`, () => api.plant(tt, id)]), ['やめる', null]]);
}
// ---------- イベント ----------
function openEvents() {
  openPanel({ title: 'イベント', icon: 'event', color: '#9a6aff', render(b) {
    const d = GM.dateOf(); const act = GM.activeEvents(d);
    const up = [];
    for (let k = 1; k < 90; k++) { const dd = GM.dateOf(S.min + k * 1440); for (const e of GM.activeEvents(dd)) if (e.d1 === dd.d && !up.some(u => u.e === e && u.mo === dd.mo)) up.push({ e, mo: dd.mo, d: dd.d, k }); }
    b.innerHTML = `<div class="sec">${icon('star', 16)} 開催中</div><div class="list">${act.length ? act.map(e => `<div class="li">${icon(e.ic, 24)}<div class="grow"><b>${e.n}</b><small>${e.desc}</small></div><span class="chip acc">開催中</span></div>`).join('') : '<div class="note">今日はイベントがありません</div>'}</div>
      <div class="sec">${icon('calendar', 16)} これから</div><div class="list">${up.slice(0, 12).map(u => `<div class="li">${icon(u.e.ic, 24)}<div class="grow"><b>${u.e.n}</b><small>${u.mo}月${u.d}日〜（あと${u.k}日）　${u.e.desc}</small></div></div>`).join('')}</div>`;
  } });
}
// ---------- メモ帳 ----------
function openNotes() {
  openPanel({ title: 'メモ帳', icon: 'note', color: '#e8c22a', render(b, t, re) {
    b.innerHTML = `<button class="btn primary" id="nNew">${icon('plus', 18)} 新しいメモ</button><div class="list" style="margin-top:10px">${S.notes.map(n => `<div class="li" data-n="${n.id}">${icon('note', 22)}<div class="grow"><b>${esc((n.text.split('\n')[0] || '（空のメモ）').slice(0, 30))}</b><small>${new Date(n.t).toLocaleString('ja-JP')}</small></div>${icon('next', 18)}</div>`).join('')}</div>`;
    $('nNew').onclick = () => { const n = { id: Date.now(), t: Date.now(), text: '' }; S.notes.unshift(n); editNote(n); };
    bind(b, '[data-n]', (el) => editNote(S.notes.find(n => n.id == el.dataset.n)));
  } });
  const editNote = (n) => openPanel({ title: 'メモを書く', icon: 'pencil', onClose: () => { refreshPanel(); }, render(b) {
    b.innerHTML = `<textarea id="nTx" style="width:100%;height:60vh;resize:none;line-height:1.7">${esc(n.text)}</textarea><div style="display:flex;gap:8px;margin-top:8px"><button class="btn danger" id="nDel">${icon('trash', 18)} 削除</button></div>`;
    $('nTx').oninput = (e) => { n.text = e.target.value; n.t = Date.now(); };
    $('nDel').onclick = () => { S.notes = S.notes.filter(x => x !== n); backPanel(); };
  } });
}
// ---------- アルバム ----------
function openAlbum() {
  openPanel({ title: 'アルバム', icon: 'image', color: '#ff6a5a', render(b, t, re) {
    b.innerHTML = `<div class="empty">${icon('image', 30)}読みこみ中…</div>`;
    SV.listPhotos().then(ps => {
      if (!ps.length) { b.innerHTML = `<div class="empty">${icon('camera', 40)}写真がありません<div class="note">カメラアプリで撮影できます（写真はこの端末の中に保存されます）</div></div>`; return; }
      b.innerHTML = `<div class="grid">${ps.map(p => `<button class="item" data-p="${p.id}" style="padding:6px"><img src="${p.dataUrl}" style="width:100%;border-radius:10px;aspect-ratio:16/9;object-fit:cover"><div class="ds">${esc(p.date || '')}　${esc((p.place || '').replace(/（.*）/, ''))}</div></button>`).join('')}</div>`;
      bind(b, '[data-p]', (el) => { const p = ps.find(x => x.id == el.dataset.p); openPanel({ title: '写真', icon: 'image', render(bb) { bb.innerHTML = `<img src="${p.dataUrl}" style="width:100%;border-radius:14px"><div class="note" style="margin:8px 0">${esc(p.date)}　${esc(p.place)}</div><div style="display:flex;gap:8px"><a class="btn primary" download="machi-drive-${p.id}.jpg" href="${p.dataUrl}">${icon('download', 18)} 保存</a><button class="btn danger" id="pDel">${icon('trash', 18)} 削除</button></div>`; $('pDel').onclick = async () => { await SV.deletePhoto(p.id); backPanel(); re(); }; } }); });
    });
  } });
}
// ---------- バイト ----------
function openJobs() {
  openPanel({ title: 'バイトさがし', icon: 'briefcase', color: '#2a7ad8', tabs: Object.entries(JOB_TYPES).map(([k, j]) => [k, j.n, j.ic]), render(b, t) {
    const list = G.nearestFacilities(api.P.x, api.P.z, f => CHAINS[f.chain].job === t, 12, 30);
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon(JOB_TYPES[t].ic, 16)} ${JOB_TYPES[t].desc}　これまで：${S.jobs.shifts}回・配達${S.jobs.deliveries}件・合計 ${yen(S.jobs.earned)}</div><div class="list">${list.map(f => `<div class="li"><span style="width:12px;height:12px;border-radius:50%;background:${CHAINS[f.chain].color}"></span><div class="grow"><b>${esc(f.name)}</b><small>時給 ${yen(CHAINS[f.chain].wage)}　約${(f._d / 1000).toFixed(1)}km　${esc(G.areaName(f.x, f.z).replace(/（.*）/, ''))}</small></div><button class="btn small" data-x="${f.doorX}" data-z="${f.doorZ}" data-n="${esc(f.name)}">${icon('route', 16)} ナビ</button></div>`).join('') || '<div class="note">近くにありません</div>'}</div>`;
    bind(b, '[data-x]', (el) => { api.setNav(+el.dataset.x, +el.dataset.z, el.dataset.n); closePanel(); toast(`ナビ：${el.dataset.n}`, 'good', 'route'); });
  } });
}
// ---------- もちもの ----------
function openBag() {
  const cats = [['all', 'すべて', 'grid'], ['food', '食べ物', 'food'], ['ingredient', '食材', 'kitchen'], ['tool', '道具', 'wrench'], ['seed', '種', 'seed'], ['fish', '魚', 'fish'], ['clam', '貝', 'shell'], ['bug', '虫', 'bug'], ['crop', '作物', 'sprout'], ['forage', '森の幸', 'leaf']];
  const ORDER = cats.map(c => c[0]);
  openPanel({ title: 'バックパック', icon: 'bag', tabs: cats, render(b, t, re) {
    const srt = S.settings.bagSort || 'cat';
    const ids = Object.keys(S.inv).filter(id => ITEMS[id] && S.inv[id] > 0 && (t === 'all' || ITEMS[id].cat === t)).sort((a, c) => srt === 'name' ? ITEMS[a].n.localeCompare(ITEMS[c].n, 'ja') : srt === 'many' ? S.inv[c] - S.inv[a] : srt === 'value' ? (ITEMS[c].sell ?? ITEMS[c].p * 0.3) - (ITEMS[a].sell ?? ITEMS[a].p * 0.3) : ORDER.indexOf(ITEMS[a].cat) - ORDER.indexOf(ITEMS[c].cat));
    const atHome = api.interior.active && !api.interior.visiting && S.houses.includes(api.interior.house);
    const bagBar = `<div class="bagBar"><span>${icon('sliders', 16)} ならびかえ</span>${[['cat', 'しゅるい'], ['name', '名前'], ['many', '多い順'], ['value', '高い順']].map(([k, n]) => `<button class="tab ${srt === k ? 'on' : ''}" data-bs="${k}">${n}</button>`).join('')}${atHome ? `<button class="btn small primary" id="bagStore">${icon('box', 14)} 家の倉庫</button>` : ''}</div>`;
    // テントは「キャンプ場に張ってある」ことを表示
    const tentCard = (t === 'all' || t === 'tool') ? itemCard({ name: 'テント', ic: 'tent', own: 'キャンプ場に設置中', desc: `いまは かわらキャンプ場 に張ってあります（最初の家）。テントの入口で「テントに入る」と中に入れます。`, acts: `<button class="btn small primary" data-tent="1">${icon('route', 14)} テントへナビ</button>` }) : '';
    if (!ids.length && !tentCard) { b.innerHTML = `<div class="empty">${icon('box', 40)}何も持っていません</div>`; return; }
    const hands = S.hands || {};
    setTimeout(() => { if (!b.querySelector('.bagBar')) b.insertAdjacentHTML('afterbegin', bagBar); bind(b, '[data-bs]', (el) => { S.settings.bagSort = el.dataset.bs; re(); }); if ($('bagStore')) $('bagStore').onclick = () => openStorage(); }, 0);
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('hand', 16)} 右手：<b>${hands.R ? esc(ITEMS[hands.R]?.n || '') : 'なし'}</b>　左手：<b>${hands.L ? esc(ITEMS[hands.L]?.n || '') : 'なし'}</b>　（画面下の手のボタンからも持ちかえられます）${hands.R || hands.L ? `<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">${hands.R ? '<button class="btn small" data-unhold="R">右手の持つのをやめる</button>' : ''}${hands.L ? '<button class="btn small" data-unhold="L">左手の持つのをやめる</button>' : ''}${hands.R && hands.L ? '<button class="btn small danger" data-unhold="B">両手とも持つのをやめる</button>' : ''}</div>` : ''}</div><div class="grid">${tentCard}${ids.map(id => { const it = ITEMS[id]; const uses = S.uses[id] != null ? `（のこり${S.uses[id]}回）` : '';
      let acts = '';
      if (it.cat === 'food') acts = `<button class="btn small primary" data-eat="${id}">食べる</button>`;
      if (GM.grillable().includes(id) && !(it.cat === 'forage' && it.eat)) acts = `<button class="btn small primary" data-grill="${id}">${icon('flame', 14)} 焼いて食べる</button>`;
      if (it.cat === 'forage' && it.eat) acts = `<button class="btn small primary" data-eat="${id}">食べる</button>`;
      if (id === 'toolkit') acts = `<button class="btn small primary" data-kit="1">車をなおす</button>`;
      if (id === 'origami') acts = `<button class="btn small primary" data-ori="1">折る</button>`;
      else if (id === 'treasure_map') acts = `<button class="btn small primary" data-tmap="1">見る</button>`;
      else if (['novel', 'magazine', 'game_console', 'lib_book'].includes(id)) acts = `<button class="btn small primary" data-fun="${id}">使う</button>`;
      acts += (hands.R === id || hands.L === id) ? `<button class="btn small danger" data-unhold="${hands.R === id ? 'R' : 'L'}">持つのをやめる</button>` : `<button class="btn small" data-hold="${id}" data-side="R">右手</button><button class="btn small" data-hold="${id}" data-side="L">左手</button>`;
      const held = [hands.R === id ? '右手' : '', hands.L === id ? '左手' : ''].filter(Boolean).join('・');
      return itemCard({ name: it.n, ic: it.ic, own: `${S.inv[id]}こ${uses}${held ? '・' + held : ''}`, desc: effectText(it) || (it.sell ? `売値の目安 ${yen(it.sell)}` : ''), acts }); }).join('')}</div>`;
    bind(b, '[data-grill]', (el) => {
      const stove = api.sub === 'interior' && api.interior.items.find(x => x.def.act === 'cook');
      if (!stove) return toast('家のコンロか、テントのバーナーで焼けます（家の中で使ってね）', 'bad', 'flame');
      const r = GM.grillEat(el.dataset.grill); if (!r) return; AU.sfx('eat'); api.fastForward(10); api.attachHands(); toast(`${r.n} を焼いて食べました。おいしい！（おなか +${r.eat}）`, 'gold', 'flame'); re(); });
    bind(b, '[data-tent]', () => { const l = G.HOUSE_LOTS.tent; api.setNav(l.doorX, l.doorZ, 'テント'); closePanel(); toast('テントへの道を案内します', 'good', 'tent'); });
    bind(b, '[data-tmap]', () => openTreasureMap());
    bind(b, '[data-eat]', (el) => { const it = GM.eat(el.dataset.eat); if (it) { AU.sfx('eat'); toast(`${it.n} を食べました`, 'good', 'food'); } api.attachHands(); re(); });
    bind(b, '[data-kit]', () => { const v = nearCar(10); if (!v) return toast('近くに車がありません', 'bad', 'car'); v.data.cond = Math.min(100, (v.data.cond ?? 100) + 20); GM.take('toolkit'); toast('車を少しなおしました', 'good', 'wrench'); re(); });
    bind(b, '[data-fun]', (el) => { if (el.dataset.fun === 'game_console' && api.sub !== 'interior') return toast('ゲーム機は家の中で遊べます', '', 'gamepad'); api.fastForward(60); S.stats.mood = Math.min(100, S.stats.mood + (el.dataset.fun === 'game_console' ? 18 : 10)); if (el.dataset.fun !== 'game_console') GM.take(el.dataset.fun); toast('楽しい時間をすごした', 'good', 'smile'); re(); });
    bind(b, '[data-ori]', () => openOrigami());
    bind(b, '[data-hold]', (el) => { holdItem(el.dataset.side, el.dataset.hold); re(); });
    bind(b, '[data-unhold]', (el) => { const s2 = el.dataset.unhold; if (s2 === 'B') { S.hands.R = null; holdItem('L', null); } else holdItem(s2, null); re(); });
  } });
}
function holdItem(side, id) {
  const hands = S.hands || (S.hands = { L: null, R: null });
  const other = side === 'R' ? 'L' : 'R';
  if (id && hands[other] === id && (S.inv[id] || 0) < 2) hands[other] = null;   // 1こしかないときは持ちかえ
  hands[side] = id;
  api.attachHands(); AU.sfx('click');
  toast(id ? `${side === 'R' ? '右手' : '左手'}に ${ITEMS[id].n} を持ちました` : `${side === 'R' ? '右手' : '左手'}をあけました`, '', 'hand');
}
export function openHand(side) {
  const name = side === 'R' ? '右手' : '左手';
  openPanel({ title: `${name}に持つ`, icon: 'hand', tabs: [['tool', '道具', 'wrench'], ['food', '食べ物', 'food'], ['other', 'そのほか', 'box']], render(b, t, re) {
    const cur = (S.hands || {})[side];
    const ids = Object.keys(S.inv).filter(id => ITEMS[id] && (t === 'tool' ? ITEMS[id].cat === 'tool' : t === 'food' ? ['food', 'ingredient'].includes(ITEMS[id].cat) : !['tool', 'food', 'ingredient'].includes(ITEMS[id].cat)));
    b.innerHTML = `<div class="li" style="margin-bottom:10px">${icon(cur ? ITEMS[cur].ic : 'hand', 26)}<div class="grow"><b>いま${name}に持っているもの：${cur ? esc(ITEMS[cur].n) : 'なし'}</b><small>持っている道具は、キャラクターの手に表示されます</small></div>${cur && ITEMS[cur].cat === 'food' ? `<button class="btn small primary" id="hEat">食べる</button>` : ''}${cur ? `<button class="btn small" id="hEmpty">しまう</button>` : ''}</div>
      <div class="grid">${ids.map(id => itemCard({ name: ITEMS[id].n, ic: ITEMS[id].ic, own: `${S.inv[id]}こ`, desc: effectText(ITEMS[id]), acts: `<button class="btn small ${id === cur ? '' : 'primary'}" data-h="${id}">${id === cur ? '持っています' : '持つ'}</button>` })).join('') || `<div class="note">${t === 'tool' ? '道具を持っていません（ホームセンターなどで買えます）' : 'ありません'}</div>`}</div>`;
    if ($('hEat')) $('hEat').onclick = () => { const it = GM.eat(cur); if (it) { AU.sfx('eat'); toast(`${it.n} を食べました`, 'good', 'food'); } api.attachHands(); re(); };
    if ($('hEmpty')) $('hEmpty').onclick = () => { holdItem(side, null); re(); };
    bind(b, '[data-h]', (el) => { holdItem(side, el.dataset.h); closePanel(); });
  } });
}
// ---------- オンライン（フレンドと同じ街で遊ぶ） ----------
function openOnline() {
  openPanel({ title: 'オンライン', icon: 'globe', color: '#16a38a', render(b, t, re) {
    if (!SV.cloud.user) { b.innerHTML = `<div class="empty">${icon('globe', 40)}オンラインで遊ぶには、たいアカウントでログインしてください<button class="btn primary" id="onLogin">ログイン</button></div>`; $('onLogin').onclick = () => openLogin(); return; }
    const my = SV.friendCode(SV.cloud.user.uid), room = SV.room;
    if (room.code) {
      const list = [...room.players.entries()].filter(([, p]) => Date.now() - (p.t || 0) < 60000);
      b.innerHTML = `<div class="li" style="margin-bottom:10px">${icon('wifi', 26)}<div class="grow"><b>部屋 ${room.code} に入っています</b><small>${room.code === my ? 'あなたの部屋です。フレンドに「' + my + '」を伝えてね' : 'フレンドの部屋です'}</small></div><button class="btn danger" id="onLeave">退出</button></div>
        <div class="sec">${icon('users', 16)} いっしょにいる人（${list.length}人）</div>
        <div class="list">${list.length ? list.map(([uid, p]) => { const d = Math.round(Math.hypot(p.x - api.P.x, p.z - api.P.z)); return `<div class="li">${icon(p.mode === 'drive' ? 'car' : 'user', 22)}<div class="grow"><b>${esc(p.name)}</b><small>${esc(G.areaName(p.x, p.z))}　${d}m先　${p.mode === 'drive' ? '運転中' : p.mode === 'interior' ? '家の中' : '歩いている'}</small></div><button class="btn small" data-go="${uid}">${icon('route', 14)} ナビ</button><button class="btn small" data-taxi="${uid}">${icon('nav', 14)} すぐ行く</button></div>`; }).join('') : '<div class="note">まだだれもいません。フレンドが入ってくるのを待ってね</div>'}</div>
        <div class="sec">${icon('chat', 16)} メッセージ</div>
        <div class="grid">${['こんにちは！', 'いっしょに行こう', 'ここに来て！', 'ありがとう！', 'すごい！', 'またね'].map(m => `<button class="btn" data-m="${m}">${m}</button>`).join('')}</div>
        <div class="login-form" style="margin-top:8px;flex-direction:row;max-width:none"><input id="onTx" maxlength="40" placeholder="メッセージを書く" style="flex:1"><button class="btn primary" id="onSend">送る</button></div>
        <div class="note" style="margin-top:10px">${icon('info', 16)} 使用量を抑えるため、位置は1秒おき（止まっているときは15秒おき）に送っています。</div>`;
      $('onLeave').onclick = async () => { await SV.leaveRoom(); toast('部屋から出ました', '', 'logout'); re(); };
      bind(b, '[data-m]', (el) => { api.sendMsg(el.dataset.m); toast('送りました：' + el.dataset.m, 'good', 'chat'); });
      $('onSend').onclick = () => { const v = $('onTx').value.trim(); if (v) { api.sendMsg(v); $('onTx').value = ''; toast('送りました', 'good', 'chat'); } };
      bind(b, '[data-go]', (el) => { const p = room.players.get(el.dataset.go); api.setNav(p.x, p.z, p.name); closePanel(); });
      bind(b, '[data-taxi]', (el) => { const p = room.players.get(el.dataset.taxi); closePanel(); api.fade(() => { api.teleport(p.x + 3, p.z + 3); toast(`${p.name} のところに来ました`, 'good', 'users'); }); });
      return;
    }
    b.innerHTML = `<div class="note">${icon('globe', 16)} フレンドと<b>同じ部屋</b>に入ると、同じ街でいっしょに遊べます（おたがいのキャラや車が見えて、メッセージも送れます）。</div>
      <div class="grid wide" style="margin-top:12px"><button class="btn big primary" id="onMine">${icon('house', 20)} 自分の部屋をひらく（${my}）</button></div>
      <div class="sec">${icon('users', 16)} フレンドの部屋に入る</div>
      <div class="list">${S.friends.map(f => `<div class="li">${icon('user', 22)}<div class="grow"><b>${esc(f.name)}</b></div><button class="btn small primary" data-join="${f.uid}">入る</button></div>`).join('') || '<div class="note">フレンドがいません（フレンドアプリで追加できます）</div>'}</div>
      <div class="login-form" style="margin-top:8px;flex-direction:row;max-width:none"><input id="onCode" maxlength="6" placeholder="部屋コード（フレンドコード）" style="flex:1;text-transform:uppercase"><button class="btn" id="onJoin">入る</button></div><div class="err" id="onErr"></div>`;
    const join = async (code) => { $('onErr').textContent = ''; try { await SV.joinRoom(code, () => { if (stack.length && stack[stack.length - 1].title === 'オンライン') refreshPanel(); }); toast(`部屋 ${code.toUpperCase()} に入りました`, 'good', 'globe'); re(); } catch (e) { $('onErr').textContent = e.message; } };
    $('onMine').onclick = () => join(my);
    $('onJoin').onclick = () => { const c = $('onCode').value.trim(); if (c.length === 6) join(c); else $('onErr').textContent = '6文字のコードを入れてね'; };
    bind(b, '[data-join]', async (el) => { const f = (await SV.getProfiles([el.dataset.join]))[0]; join(f ? f.code : SV.friendCode(el.dataset.join)); });
  } });
}
// ---------- マイカー（リモコン） ----------
function openCarApp() {
  if (!S.cars.length) { openGarage(); return; }
  openPanel({ title: 'マイカー', icon: 'car', color: '#e8452a', tabs: S.cars.map(c => [c.uid, GM.carDef(c).n.replace(/（.*）/, ''), 'car']), tab: S.curCar || S.cars[0].uid, render(b, uid, re) {
    const c = S.cars.find(x => x.uid === uid), d = GM.carDef(c), v = api.vehicles.get(uid);
    c.ac = c.ac || { on: false, temp: 24 };
    const dist = v ? Math.round(Math.hypot(v.x - api.P.x, v.z - api.P.z)) : 0;
    const where = v ? G.areaName(v.x, v.z) : '';
    const tile = (id, ic, label, sub, on, cls = '') => `<button class="btn big ${on ? 'primary' : ''} ${cls}" id="${id}" style="flex-direction:column;min-height:96px;gap:4px">${icon(ic, 26)}<b>${label}</b><small style="opacity:.75;font-weight:500">${sub}</small></button>`;
    b.innerHTML = `<div class="li" style="margin-bottom:10px"><span class="color-dot" style="background:#${c.color.toString(16).padStart(6, '0')}"></span><div class="grow"><b>${esc(d.n)}</b><small>${esc(where)}　ここから${dist}m　${d.fuel ? `${d.ev ? 'バッテリー' : '燃料'} ${Math.round(c.fuel / d.fuel * 100)}%` : ''}　調子 ${Math.round(c.cond ?? 100)}%</small></div></div>
      ${d.type !== 'bicycle' ? `<div class="li" style="margin-bottom:10px">${icon('drop', 22)}<div class="grow"><b>よごれ ${Math.round(c.dirt || 0)}%</b><div class="prog"><i style="width:${Math.round(c.dirt || 0)}%;background:#a08a60"></i></div><small>ガソリンスタンドで洗車できます。カスタムは車屋さんで</small></div></div>` : ''}
      <div class="grid">
        ${S.parked && S.parked[uid] ? tile('caPark', 'parking', 'パーキングからよぶ', `${esc(S.parked[uid].name)}・いま ${yen(CI.parkFee(S.parked[uid]))}`, false, 'primary') : ''}
        ${tile('caSummon', 'nav', '自動運転でむかえ', '自分のところまで走ってきます', false, S.parked && S.parked[uid] ? '' : 'primary')}
        ${tile('caReset', 'house', '家のとなりにリセット', GM.houseDef(S.home).n, false)}
        ${tile('caNow', 'truck', 'すぐにとどける', '近くの道路へ 500円', false)}
        ${tile('caLock', 'lock', c.locked ? 'ロック中' : 'ロック解除中', 'タップで切りかえ', c.locked)}
        ${tile('caAC', 'ac', c.ac.on ? `エアコン ${c.ac.temp}℃` : 'エアコン OFF', '乗ったときに快適', c.ac.on)}
        ${tile('caWin', 'wind', c.win ? '窓 あいてる' : '窓 しまってる', '晴れの日は気持ちいい', c.win)}
        ${tile('caFind', 'horn', 'クラクション', 'ライトが光って場所がわかる', false)}
      </div>
      ${c.ac.on ? `<div style="display:flex;gap:10px;justify-content:center;margin-top:12px;align-items:center"><button class="btn" id="caTd">${icon('minus', 18)}</button><b style="font-size:22px">${c.ac.temp}℃</b><button class="btn" id="caTu">${icon('plus', 18)}</button></div>` : ''}
      <div class="note" style="margin-top:12px">${icon('info', 16)} 自動運転は道路にそって走ってきます（6kmより遠いときは近くまで運んでもらいます）。エアコンをつけると燃費が少し悪くなります。</div>`;
    if ($('caPark')) $('caPark').onclick = () => { if (api.curVeh && api.curVeh.uid === uid) return; if (api.parkedCall(uid)) closePanel(); };
    $('caSummon').onclick = () => { if (api.summonCar(uid)) closePanel(); };
    $('caReset').onclick = () => { api.resetCar(uid); re(); };
    $('caNow').onclick = () => { if (api.curVeh && api.curVeh.uid === uid) return toast('いま乗っています', '', 'car'); if (S.money < 500) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-500, '車をとどけてもらった'); api.callCar(uid); closePanel(); };
    $('caLock').onclick = () => { c.locked = !c.locked; AU.sfx('beep'); api.flashCar(uid); toast(c.locked ? 'ロックしました' : 'ロックを解除しました', '', 'lock'); re(); };
    $('caAC').onclick = () => { c.ac.on = !c.ac.on; AU.sfx('beep'); re(); };
    $('caWin').onclick = () => { c.win = !c.win; api.setCarWindow(uid, c.win); AU.sfx('click'); re(); };
    $('caFind').onclick = () => { AU.sfx('horn'); api.flashCar(uid); };
    if ($('caTd')) { $('caTd').onclick = () => { c.ac.temp = Math.max(16, c.ac.temp - 1); re(); }; $('caTu').onclick = () => { c.ac.temp = Math.min(30, c.ac.temp + 1); re(); }; }
  } });
}
// ---------- 車庫 ----------
function openGarage() {
  openPanel({ title: '車庫', icon: 'car', color: '#5a6a7a', render(b, t, re) {
    if (!S.cars.length) { b.innerHTML = `<div class="empty">${icon('car', 40)}車を持っていません<div class="note">カーディーラーで買えます（自転車 19,800円、中古の軽自動車 380,000円〜）</div><button class="btn" id="gDealer">${icon('route', 18)} 近くのディーラーへナビ</button></div>`; $('gDealer').onclick = () => { const f = G.nearestFacilities(api.P.x, api.P.z, f => f.kind === 'dealer', 1, 40)[0]; if (f) { api.setNav(f.doorX, f.doorZ, f.name); closePanel(); } }; return; }
    b.innerHTML = `<div class="list">${S.cars.map(c => { const d = GM.carDef(c); const v = api.vehicles.get(c.uid); const dist = v ? Math.hypot(v.x - api.P.x, v.z - api.P.z) : 0;
      return `<div class="li"><span class="color-dot" style="background:#${c.color.toString(16).padStart(6, '0')}"></span><div class="grow"><b>${esc(d.n)}</b>${S.curCar === c.uid ? ' <span class="chip acc">いつもの車</span>' : ''}<small>${d.fuel ? `${d.ev ? 'バッテリー' : '燃料'} ${Math.round(c.fuel / d.fuel * 100)}%　` : ''}調子 ${Math.round(c.cond ?? 100)}%　走行 ${Math.round((c.odo || 0) / 1000).toLocaleString()}km　ナンバー 越谷500 さ ${c.plate}　ここから${Math.round(dist)}m</small></div>
        <button class="btn small" data-call="${c.uid}">${icon('nav', 14)} 呼ぶ ${yen(1000)}</button>${d.fuel ? `<button class="btn small" data-fuel="${c.uid}">${icon('fuel', 14)} 出張給油</button>` : ''}<button class="btn small" data-paint="${c.uid}">${icon('palette', 14)}</button><button class="btn small danger" data-sell="${c.uid}">売る</button></div>`; }).join('')}</div>
      <div class="note" style="margin-top:10px">「呼ぶ」で近くの道路まで車を持ってきてもらえます。「出張給油」は半分まで給油（スタンドより5割高い）。</div>`;
    bind(b, '[data-call]', (el) => { if (S.money < 1000) return toast('お金が足りません', 'bad', 'warn'); if (api.curVeh) return toast('運転中は呼べません', 'bad', 'car'); GM.addMoney(-1000, '車の呼び出し'); api.callCar(el.dataset.call); closePanel(); });
    bind(b, '[data-fuel]', (el) => { const c = S.cars.find(x => x.uid === el.dataset.fuel), d = GM.carDef(c); const need = Math.max(0, d.fuel * 0.5 - c.fuel); if (need <= 0) return toast('半分以上入っています', '', 'fuel'); const cost = Math.round(need * (d.ev ? FUEL_PRICE.ev : FUEL_PRICE.regular) * 1.5); if (S.money < cost) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-cost, '出張給油'); c.fuel += need; toast(`${yen(cost)} で給油しました`, 'good', 'fuel'); re(); });
    bind(b, '[data-paint]', (el) => { const c = S.cars.find(x => x.uid === el.dataset.paint); openPanel({ title: '色をぬる（30,000円）', icon: 'palette', render(bb) { bb.innerHTML = `<div class="colors">${CAR_COLORS.map((col, i) => `<button class="color-dot ${c.color === col ? 'on' : ''}" data-c="${i}" style="width:56px;height:56px;background:#${col.toString(16).padStart(6, '0')}"></button>`).join('')}</div>`; bind(bb, '[data-c]', (e2) => { if (S.money < 30000) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-30000, '車の塗装'); c.color = CAR_COLORS[+e2.dataset.c]; api.refreshCar(c.uid); toast('ぬりかえました', 'good', 'palette'); backPanel(); re(); }); } }); });
    bind(b, '[data-sell]', (el) => { const c = S.cars.find(x => x.uid === el.dataset.sell), d = GM.carDef(c); const price = Math.round(d.p * (d.used ? 0.5 : 0.6) * ((c.cond ?? 100) / 100)); dialog('車を売る', `${d.n} を ${yen(price)} で売りますか？`, [['売る', () => { api.removeCar(c.uid); S.cars = S.cars.filter(x => x !== c); if (S.curCar === c.uid) S.curCar = null; GM.addMoney(price, `${d.n} を売却`); toast(`${yen(price)} で売りました`, 'good', 'yen'); re(); }], ['やめる', null]]); });
  } });
}
// ---------- 家計簿 ----------
function openMoney() {
  openPanel({ title: '家計簿', icon: 'wallet', color: '#2aa85a', tabs: [['now', '今月', 'receipt'], ['graph', 'グラフ', 'chart'], ['hist', 'これまで', 'calendar'], ['log', '出入り', 'yen']], render(b, t) {
    if (t === 'graph') {
      const today = GM.dateOf().day, days = 14, inc = new Array(days).fill(0), out = new Array(days).fill(0);
      for (const l of S.log) { const d = today - GM.dateOf(l.t).day; if (d < 0 || d >= days) continue; if (l.v > 0) inc[days - 1 - d] += l.v; else out[days - 1 - d] -= l.v; }
      b.innerHTML = `<canvas id="mgCv" width="640" height="300" style="width:100%;border-radius:12px;background:rgba(255,255,255,.04)"></canvas><div class="mgLeg"><span><i style="background:#3ad68a"></i>入ったお金</span><span><i style="background:#ff7a6a"></i>使ったお金</span></div><div class="grid2"><div class="stat"><b>${yen(inc.reduce((a, c) => a + c, 0))}</b><small>14日間で入った</small></div><div class="stat"><b>${yen(out.reduce((a, c) => a + c, 0))}</b><small>14日間で使った</small></div></div><div class="note">${icon('info', 16)} 出入りの記録（さいきんの80件）から作っています</div>`;
      const g = $('mgCv').getContext('2d'), mx = Math.max(1000, ...inc, ...out), W = 640, Hh = 300, bw = (W - 40) / days;
      g.strokeStyle = 'rgba(255,255,255,.15)'; g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '12px sans-serif';
      for (let k = 0; k <= 4; k++) { const y = Hh - 30 - k * (Hh - 50) / 4; g.beginPath(); g.moveTo(34, y); g.lineTo(W, y); g.stroke(); g.fillText(Math.round(mx * k / 4 / 1000) + 'k', 2, y + 4); }
      for (let i = 0; i < days; i++) { const x = 40 + i * bw, h1 = inc[i] / mx * (Hh - 50), h2 = out[i] / mx * (Hh - 50); g.fillStyle = '#3ad68a'; g.fillRect(x + 3, Hh - 30 - h1, bw / 2 - 4, h1); g.fillStyle = '#ff7a6a'; g.fillRect(x + bw / 2, Hh - 30 - h2, bw / 2 - 4, h2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(String(today - days + 1 + i), x + bw / 2 - 8, Hh - 10); }
      return;
    }
    if (t === 'now') { const m = GM.monthlyBills(); b.innerHTML = `<div class="li"><div class="grow"><small>いまのお金</small><b style="font-size:28px;color:var(--acc2)">${yen(S.money)}</b></div></div><div class="sec">${icon('receipt', 16)} 来月1日に払う予定（見こみ）</div><div class="list">${m.lines.map(([n, v]) => `<div class="li"><div class="grow">${n}</div><b>${yen(v)}</b></div>`).join('') || '<div class="note">0円です</div>'}<div class="li"><div class="grow"><b>合計</b><small>電気 ${m.kwh.toFixed(1)}kWh 使用中</small></div><b>${yen(m.total)}</b></div></div>`; }
    if (t === 'hist') b.innerHTML = S.bills.history.length ? `<div class="list">${S.bills.history.map(hh => `<div class="li">${icon('receipt', 22)}<div class="grow"><b>${hh.mo}月分 ${yen(hh.total)}</b><small>${hh.lines.map(l => l[0] + ' ' + yen(l[1])).join('　')}</small></div></div>`).join('')}</div>` : `<div class="empty">${icon('receipt', 40)}まだ支払いはありません</div>`;
    if (t === 'log') b.innerHTML = `<div class="list">${S.log.slice(0, 60).map(l => { const d = GM.dateOf(l.t); return `<div class="li"><div class="grow">${esc(l.why)}<small>${d.mo}/${d.d} ${GM.fmtTime(d.h, d.mi)}</small></div><b style="color:${l.v >= 0 ? 'var(--good)' : 'var(--bad)'}">${l.v >= 0 ? '+' : ''}${yen(l.v)}</b></div>`; }).join('')}</div>`;
  } });
}
// ---------- 図鑑 ----------
function openBook() {
  openPanel({ title: '図鑑', icon: 'book', color: '#8a5a4a', tabs: [['fish', '魚', 'fish'], ['bug', '虫', 'bug'], ['clam', '貝', 'shell'], ['crop', '作物', 'sprout']], render(b, t) {
    const L = { fish: [FISH.filter(f => !f.junk), S.fishLog, 'fish_book'], bug: [BUGS, S.bugLog, 'bug_book'], clam: [CLAMS, S.clamLog], crop: [Object.entries(CROPS).map(([id, c]) => ({ id, n: c.n, sell: c.sell })), S.cropLog] }[t];
    const [list, log, bk] = L;
    const W = { sea: '海', river: '川', pond: '池', forest: '森', park: '公園', field: '野原', any: 'どこでも' }, T = { day: '昼', night: '夜', any: 'いつでも' }, SS = ['通年', '春', '夏', '秋', '冬'];
    b.innerHTML = `<div class="note" style="margin-bottom:10px">見つけた数 ${Object.keys(log).length} / ${list.length}${bk && !GM.has(bk) ? `　（${ITEMS[bk].n}があると、まだ見つけていないもののヒントが見られます）` : ''}</div><div class="grid">${list.map(x => { const e = log[x.id]; const hint = bk && GM.has(bk); return itemCard({ name: e || hint ? x.n : '？？？', ic: t === 'crop' ? 'sprout' : t === 'clam' ? 'shell' : t, own: e ? `${e.n}回` : '', desc: e || hint ? `${x.w ? W[x.w] + '・' : x.z ? W[x.z] + '・' : ''}${x.t ? T[x.t] + '・' : ''}${x.s != null ? SS[x.s] : ''}　売値 ${yen(x.sell)}${e && e.max ? `<br>最大 ${e.max}cm` : ''}` : 'まだ見つけていません' }); }).join('')}</div>`;
  } });
}
// ---------- タクシー ----------
function openTaxi() {
  openPanel({ title: 'タクシーをよぶ', icon: 'nav', color: '#d8b020', render(b) {
    const dests = [];
    for (const hid of S.houses) { const l = G.HOUSE_LOTS[hid]; dests.push([GM.houseDef(hid).n, l.doorX + 3, l.doorZ + 3, hid === 'tent' ? 'tent' : 'house']); }
    for (const v of api.vehicles.values()) dests.push([`マイカー（${v.def.n}）`, v.x + 3, v.z + 3, 'car']);
    if (api.nav.target) dests.push([`ナビの目的地：${api.nav.label}`, api.nav.target[0], api.nav.target[1], 'flag']);
    if (S.field) dests.push(['マイ畑', S.field.loc.x + 6, S.field.loc.z + 6, 'sprout']);
    for (const k of ['fishmarket', 'dealer', 'realty', 'cityhall', 'home', 'bugshop']) { const f = G.nearestFacilities(api.P.x, api.P.z, f => f.kind === k, 1, 60)[0]; if (f) dests.push([f.name, f.doorX, f.doorZ, CHAINS[f.chain].ic]); }
    b.innerHTML = `<div class="note" style="margin-bottom:10px">近く（6kmまで）はタクシーが本当に走って連れていってくれます（はじめの1km 500円、そのあと300mごとに100円）。遠くや島へは今までどおりすぐ着きます。</div><div class="acts" style="margin-bottom:10px"><button class="btn primary" id="txMap">${icon('map', 18)} 地図で行き先をえらぶ</button></div><div class="list">${dests.map((d, i) => { const dist = Math.hypot(d[1] - api.P.x, d[2] - api.P.z); return `<div class="li">${icon(d[3], 22)}<div class="grow"><b>${esc(d[0])}</b><small>約${(dist / 1000).toFixed(1)}km</small></div><button class="btn small primary" data-i="${i}">${yen(taxiFare(dist))}</button></div>`; }).join('')}</div>`;
    bind(b, '[data-i]', (el) => { const d = dests[+el.dataset.i]; taxiTo(d[1], d[2], d[0]); });
    $('txMap').onclick = () => openTaxiMap();
  } });
}
// ---------- 天気 ----------
function openWeather() {
  openPanel({ title: '天気', icon: 'sun', color: '#3ab0f0', render(b) {
    const out = [];
    for (let k = 0; k < 7; k++) { const d = GM.dateOf(S.min + k * 1440); const d12 = GM.dateOf(Math.floor((S.min + k * 1440) / 1440) * 1440 + 720); const w = GM.weatherOf(d12); out.push(`<div class="li">${icon({ sun: 'sun', cloud: 'cloud', rain: 'rain', snow: 'snow' }[w], 28)}<div class="grow"><b>${k === 0 ? '今日' : k === 1 ? 'あした' : `${d.mo}/${d.d}（${GM.WD[d.wd]}）`}　${GM.WEATHER_NAMES[w]}</b><small>最高 ${Math.round(GM.outsideTemp({ ...d, hour: 14 }))}℃　最低 ${Math.round(GM.outsideTemp({ ...d, hour: 3 }))}℃</small></div></div>`); }
    b.innerHTML = `<div class="list">${out.join('')}</div>`;
  } });
}
// ---------- ナビ ----------
function openNav() {
  openPanel({ title: 'ナビ', icon: 'route', color: '#1a8ad8', render(b) {
    const kinds = ['conv', 'super', 'home', 'gas', 'fishmarket', 'tackle', 'dealer', 'realty', 'farmstand', 'bugshop', 'sento', 'hotel', 'delivery', 'cloth', 'elec', 'drug', 'cafe', 'diner', 'cityhall'];
    b.innerHTML = `${api.nav.target ? `<div class="li" style="margin-bottom:10px">${icon('flag', 22)}<div class="grow"><b>案内中：${esc(api.nav.label)}</b><small>のこり約 ${(routeLength(api.nav.route || [[api.P.x, api.P.z], api.nav.target]) / 1000).toFixed(1)}km</small></div><button class="btn small danger" id="navX">終了</button></div>` : ''}
      <div class="sec">${icon('house', 16)} 家</div><div class="list">${S.houses.map(hid => `<div class="li">${icon(hid === 'tent' ? 'tent' : 'house', 22)}<div class="grow">${esc(GM.houseDef(hid).n)}</div><button class="btn small" data-hn="${hid}">案内</button></div>`).join('')}</div>
      <div class="sec">${icon('store', 16)} いちばん近いお店</div><div class="grid">${kinds.map(k => `<button class="btn" data-k="${k}"><i style="width:10px;height:10px;border-radius:50%;background:${KIND_COLOR[k]};display:inline-block"></i>${KIND_NAMES[k]}</button>`).join('')}</div>`;
    if ($('navX')) $('navX').onclick = () => { api.clearNav(); closePanel(); };
    bind(b, '[data-hn]', (el) => { const l = G.HOUSE_LOTS[el.dataset.hn]; api.setNav(l.doorX, l.doorZ, GM.houseDef(el.dataset.hn).n); closePanel(); });
    bind(b, '[data-k]', (el) => { const f = G.nearestFacilities(api.P.x, api.P.z, f => f.kind === el.dataset.k, 1, 60)[0]; if (!f) return toast('近くに見つかりません', 'bad', 'search'); api.setNav(f.doorX, f.doorZ, f.name); closePanel(); toast(`${f.name} へ案内します（約${(f._d / 1000).toFixed(1)}km）`, 'good', 'route'); });
  } });
}
// ---------- 設定 ----------
function openSettings() {
  openPanel({ title: '設定', icon: 'gear', color: '#6a6a72', tabs: [['time', '時間', 'clock'], ['gfx', '画面', 'image'], ['sound', '音', 'volume'], ['ctrl', '操作', 'gamepad'], ['feat', '機能', 'layers'], ['data', 'データ', 'cloudup'], ['plugin', 'プラグイン', 'layers'], ['log', 'アップデート', 'sparkle']], render(b, t, re) {
    if (t === 'plugin') { import('./plugins.js').then(m => m.renderPluginList(b)); return; }
    if (t === 'log') { b.innerHTML = `<div class="note">${icon('sparkle', 16)} いままでのアップデートの記録です（新しい順）。いまのバージョンは v.${APP_VERSION}</div>` + CHANGELOG.map((e, i) => `<div class="li" style="align-items:flex-start"><div class="grow"><b>v.${e.v}</b>${i === 0 ? ' <span class="tag">NEW</span>' : ''} <small style="display:inline">${e.d.replace(/^\d+-/, '').replace('-', '/')}</small><div style="margin-top:4px;line-height:1.6">${esc(e.t)}</div></div></div>`).join(''); return; }
    const st = S.settings;
    const row = (label, sub, ctl) => `<div class="set-row"><label>${label}${sub ? `<small>${sub}</small>` : ''}</label>${ctl}</div>`;
    const tg = (k) => `<button class="toggle ${st[k] ? 'on' : ''}" data-tg="${k}"></button>`;
    const rg = (k, min, max, step) => `<input type="range" min="${min}" max="${max}" step="${step}" value="${st[k]}" data-rg="${k}">`;
    const seg = (k, opts) => `<div class="seg">${opts.map(([v, n]) => `<button class="${st[k] === v ? 'on' : ''}" data-seg="${k}" data-v="${v}">${n}</button>`).join('')}</div>`;
    if (t === 'time') b.innerHTML = `<div class="note">ゲーム内の時間の進み方を決めます。デフォルトは「現実の1秒 = ゲームの1分」（1日 = 現実の24分）。</div>
      ${row('現実の', '秒', `<input type="number" id="trR" min="0.1" max="60" step="0.1" value="${S.timeRate.real}" style="width:90px">`)}
      ${row('ゲームの', '分 進む', `<input type="number" id="trG" min="0.1" max="60" step="0.1" value="${S.timeRate.game}" style="width:90px">`)}
      <div class="grid" style="margin-top:10px"><button class="btn" data-pre="1,1">1秒で1分（標準）</button><button class="btn" data-pre="2,1">2秒で1分（ゆっくり）</button><button class="btn" data-pre="1,2">1秒で2分（はやい）</button><button class="btn" data-pre="60,1">1分で1分（リアル）</button></div>
      ${row('24時間表示', '', tg('clock24'))}
      ${row('電車の最高速度', 'km/h（いくらでも。電車の中のディスプレイの ＋ － でも変えられます）', `<input type="number" id="trSpd" min="25" step="25" value="${S.settings.trainSpeed || 250}" style="width:110px">`)}
      ${row('画面を開いているあいだ時間を止める', 'オフ：スマートウォッチやお店の画面を見ていても時間が進みます（ポーズ画面のときは止まります）', tg('pauseOnUI'))}`;
    if (t === 'gfx') b.innerHTML = `${row('画質', '低いほど軽くなります', seg('quality', [['low', '低'], ['mid', '中'], ['high', '高']]))}${row('文字の大きさ', 'パネルやお知らせの文字', seg('uiSize', [['s', '小'], ['m', 'ふつう'], ['l', '大'], ['xl', '特大']]))}
      ${row('見える距離', `${st.viewDist}m（短いほど軽い）`, rg('viewDist', 500, 1600, 50))}
      ${row('影', '', tg('shadows'))}
      ${row('街の人と車の数', '（次に起動したときに反映）', seg('npcCount', [['low', '少'], ['mid', '中'], ['high', '多']]))}
      ${row('HUD の大きさ', '', rg('hud', 0.7, 1.3, 0.05))}
      ${row('上の余白', `${st.topPad}px　ステージマネージャやホーム画面アプリで上が見にくいときに`, rg('topPad', 0, 80, 2))}
      ${row('ミニマップを回転', '', tg('minimapRotate'))}
      ${row('速度の単位', '', seg('speedUnit', [['kmh', 'km/h'], ['mph', 'mph']]))}
      ${row('FPS を表示', `いま ${Math.round(api.fps)} fps`, tg('fps'))}`;
    if (t === 'sound') b.innerHTML = `${row('全体の音量', '', rg('master', 0, 1, 0.05))}${row('効果音', '', rg('sfx', 0, 1, 0.05))}${row('エンジン音', '', rg('engine', 0, 1, 0.05))}${row('BGM の音量', '', rg('bgm', 0, 1, 0.05))}${row('BGM', '', tg('bgmOn'))}`;
    if (t === 'ctrl') b.innerHTML = `${row('視点の感度', '', rg('sens', 0.3, 2.5, 0.1))}${row('上下を反転', '', tg('invertY'))}${row('スティックの位置', '', seg('joySide', [['left', '左'], ['right', '右']]))}${row('運転ボタンの位置', 'アクセル・ブレーキなど', seg('pedalSide', [['right', '右'], ['left', '左']]))}${row('ショートカット', '右上にならべるアプリ（3つまで）', `<div class="scPick">${SC_APPS.map(k => { const a = APPS.find(x => x[0] === k); return `<button class="tab ${(st.shortcuts || []).includes(k) ? 'on' : ''}" data-sc="${k}">${a[1]}</button>`; }).join('')}</div>`)}${row('ナビで高速道路をつかう', '遠いところへ行くとき（ICは1回10円）', tg('navHighway'))}${row('運転のハンドル', 'タッチ操作のとき', seg('steerMode', [['slider', 'スライダー'], ['stick', 'スティック']]))}${row('ヘッドライト自動', '暗くなると自動でつきます', tg('autoLights'))}${row('振動', '対応している端末のみ', tg('vibrate'))}
      <div class="note" style="margin-top:10px">${icon('gamepad', 16)} Switch のプロコン・ジョイコンなどのコントローラーにも対応しています（左スティック：移動、ZR：アクセル、ZL：ブレーキ、A：調べる、X：乗る/降りる、＋：ポーズ、−：ウォッチ）。</div>`;
    if (t === 'feat') { b.innerHTML = `<div class="note">${icon('info', 16)} いつも使わない機能は、ここでオン／オフを切りかえられます。</div>${PR.FEATURES.map(([k, n, sub]) => row(n, sub, `<button class="toggle ${PR.feat(k) ? 'on' : ''}" data-ft="${k}"></button>`)).join('')}`; bind(b, '[data-ft]', (el) => { PR.setFeat(el.dataset.ft, !PR.feat(el.dataset.ft)); AU.sfx('switch'); re(); }); return; }
    if (t === 'data') b.innerHTML = `${row('オートセーブ', 'この間かくで自動でセーブします', seg('autosave', [['0', 'オフ'], ['30', '30秒'], ['60', '1分'], ['180', '3分'], ['300', '5分'], ['600', '10分']]))}<div class="note">${SV.cloud.user ? `${icon('cloudup', 16)} たいアカウント（${esc(SV.cloud.name)}）に保存されます。` : `${icon('info', 16)} ゲストです。端末の中に保存されています。`}</div>
      <div class="grid" style="margin-top:10px"><button class="btn big primary" id="dSave">${icon('cloudup', 18)} 今すぐセーブ</button><button class="btn big" id="dLogin">${icon('user', 18)} たいアカウント</button><button class="btn big" id="dExport">${icon('download', 18)} データを書き出す</button><button class="btn big" id="dImport">${icon('cloudup', 18)} データを読みこむ</button><button class="btn big" id="dReload">${icon('rotate', 18)} 再読み込み（最新版）</button><button class="btn big danger" id="dReset">${icon('trash', 18)} この端末のデータを消す</button></div>`;
    bind(b, '[data-sc]', (el) => { const L = st.shortcuts ||= [], k = el.dataset.sc, i = L.indexOf(k); if (i >= 0) L.splice(i, 1); else { if (L.length >= 3) L.shift(); L.push(k); } renderShortcuts(); re(); });
    bind(b, '[data-tg]', (el) => { st[el.dataset.tg] = !st[el.dataset.tg]; api.applySettings(); if (el.dataset.tg === 'bgmOn') AU.bgm(st.bgmOn); re(); });
    bind(b, '[data-seg]', (el) => { st[el.dataset.seg] = el.dataset.v; api.applySettings(); re(); });
    b.querySelectorAll('[data-rg]').forEach(el => { el.oninput = () => { st[el.dataset.rg] = +el.value; api.applySettings(); const s = el.closest('.set-row').querySelector('small'); if (el.dataset.rg === 'viewDist') s.textContent = `${st.viewDist}m（短いほど軽い）`; if (el.dataset.rg === 'topPad') s.textContent = `${st.topPad}px　ステージマネージャやホーム画面アプリで上が見にくいときに`; }; });
    if ($('trSpd')) $('trSpd').onchange = () => { S.settings.trainSpeed = Math.max(25, +$('trSpd').value || 250); toast(`電車の最高速度を ${S.settings.trainSpeed} km/h にしました`, 'good', 'train'); };
    if ($('trR')) { const upd = () => { S.timeRate.real = Math.max(0.1, +$('trR').value || 1); S.timeRate.game = Math.max(0.1, +$('trG').value || 1); }; $('trR').onchange = upd; $('trG').onchange = upd; bind(b, '[data-pre]', (el) => { const [r, g] = el.dataset.pre.split(','); S.timeRate = { real: +r, game: +g }; toast(`現実の${r}秒でゲームの${g}分にしました`, 'good', 'clock'); re(); }); }
    if ($('dSave')) {
      $('dSave').onclick = () => api.saveNow(); $('dReload').onclick = () => api.reload(); $('dLogin').onclick = () => openLogin();
      $('dExport').onclick = () => { const data = JSON.stringify(api.collectSave()); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = 'machi-drive-save.json'; a.click(); };
      $('dImport').onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.onchange = async () => { try { const data = JSON.parse(await inp.files[0].text()); SV.saveLocal(data); toast('読みこみました。タイトルからつづきを選んでください', 'good', 'check'); closePanel(); api.toTitle(); } catch { toast('読みこめませんでした', 'bad', 'warn'); } }; inp.click(); };
      $('dReset').onclick = () => { if (confirm('この端末のセーブデータを消しますか？（たいアカウントのデータは消えません）')) { SV.clearLocal(); toast('消しました', '', 'trash'); closePanel(); api.toTitle(); } };
    }
  } });
}

// ---------- ポスト（家の前） ----------
export async function syncPost() {
  if (!SV.cloud.user) return 0;
  const list = await SV.readMail(); let n = 0;
  for (const m of list.slice().reverse()) {
    if (!m.at || m.at <= (S.postSeen || 0)) continue;
    S.postSeen = m.at; n++;
    S.post.unshift({ id: 'm' + m.at, kind: m.item ? 'gift' : 'letter', from: m.name || 'フレンド', fromUid: m.from, title: m.item ? `${m.name}さんからのプレゼント` : `${m.name}さんからの手紙`, text: m.text || '', item: m.item || null, got: false, read: false, at: m.at });
  }
  if (n) GM.trimPost();
  return n;
}
export function openPost() {
  openPanel({ title: 'ポスト', icon: 'mailbox', color: '#e8603a', tabs: [['in', 'とどいたもの', 'mail'], ['send', '手紙・プレゼントを送る', 'gift']], render(b, t, re) {
    if (t === 'send') return postSend(b, re);
    const list = S.post || [];
    const day = GM.dateOf().day;
    const card = (m, i) => {
      const ic = m.kind === 'bill' ? 'receipt' : m.kind === 'gift' ? 'gift' : 'mail';
      let body = '', acts = '';
      if (m.kind === 'bill') {
        body = `<div class="bill">${m.lines.map(([n, v]) => `<div><span>${esc(n)}</span><b>${yen(v)}</b></div>`).join('')}<div class="sum"><span>合計</span><b>${yen(m.amount)}</b></div></div>`;
        if (m.paid) body += `<small style="color:#8af0b8">${icon('check', 13)} 支払いずみ（${yen(m.paidTotal || m.amount)}）</small>`;
        else { body += `<small style="color:${day > m.due - 3 ? '#ff8a7a' : '#cfd3da'}">支払い期限：あと${Math.max(0, m.due - day)}日（すぎると延滞金10%つきで自動引き落とし）</small>`; acts = `<button class="btn small primary" data-pay="${i}">${icon('yen', 14)} ${yen(m.amount)} を払う</button>`; }
      } else {
        body = m.text ? `<div class="letter">${esc(m.text).replace(/\n/g, '<br>')}</div>` : '';
        if (m.kind === 'gift' && m.item) { body += `<small>${icon(m.item.ic || 'gift', 13)} プレゼント：${esc(m.item.n)}</small>`; if (!m.got) acts = `<button class="btn small primary" data-get="${i}">${icon('gift', 14)} 受け取る</button>`; }
      }
      const done = (m.kind === 'bill' && m.paid) || (m.kind === 'gift' && m.got) || m.kind === 'letter';
      if (done) acts += `<button class="btn small" data-del="${i}">${icon('trash', 14)}</button>`;
      return `<div class="post-card ${m.read ? '' : 'new'}"><div class="ph">${icon(ic, 22)}<div class="grow"><b>${esc(m.title)}</b><small>${esc(m.from)}　${new Date(m.at).toLocaleDateString('ja-JP')}</small></div>${m.read ? '' : '<span class="chip acc">NEW</span>'}</div>${body}<div class="acts">${acts}</div></div>`;
    };
    b.innerHTML = `${SV.cloud.user ? '' : `<div class="note">${icon('info', 16)} たいアカウントでログインすると、フレンドからの手紙やプレゼントもとどきます</div>`}${list.length ? `<div class="post-list">${list.map(card).join('')}</div>` : `<div class="empty">${icon('mailbox', 40)}ポストはからっぽです<div class="note">毎月の電気代などの請求書や、フレンドからの手紙がここにとどきます</div></div>`}`;
    list.forEach(m => { if (m.kind === 'letter') m.read = true; });
    bind(b, '[data-pay]', (el) => { const m = list[+el.dataset.pay]; if (S.money < m.amount) { toast('お金が足りません', 'bad', 'yen'); return; } GM.payBill(m); AU.sfx('coin'); toast(`${yen(m.amount)} を支払いました`, 'good', 'receipt'); re(); });
    bind(b, '[data-get]', (el) => { const m = list[+el.dataset.get]; if (m.got) return; m.got = true; m.read = true; if (ITEMS[m.item.id]) GM.give(m.item.id, 1); AU.sfx('buy'); toast(`${m.item.n} を受け取りました`, 'good', 'gift'); re(); });
    bind(b, '[data-del]', (el) => { list.splice(+el.dataset.del, 1); re(); });
    if (SV.cloud.user && !b._synced) { b._synced = true; syncPost().then(n => { if (n) re(); }); }
  } });
}
function postSend(b, re) {
  if (!SV.cloud.user) { b.innerHTML = `<div class="empty">${icon('user', 40)}手紙を送るには、たいアカウントでログインしてね<button class="btn primary" id="poLogin">ログイン</button></div>`; $('poLogin').onclick = () => openLogin(); return; }
  if (!S.friends.length) { b.innerHTML = `<div class="empty">${icon('users', 40)}まだフレンドがいません<div class="note">スマートウォッチの「フレンド」アプリで追加してね</div></div>`; return; }
  const inv = Object.keys(S.inv).filter(id => ITEMS[id] && S.inv[id] > 0 && id !== 'rod');
  b.innerHTML = `<div class="login-form">
    <label>だれに送る？</label><select id="poTo">${S.friends.map(f => `<option value="${esc(f.uid)}">${esc(f.name)}</option>`).join('')}</select>
    <label>手紙（200文字まで）</label><textarea id="poText" maxlength="200" rows="4" placeholder="例：きのう大きい魚が釣れたよ！"></textarea>
    <label>プレゼント（もちものから1こ）</label><select id="poItem"><option value="">なし（手紙だけ）</option>${inv.map(id => `<option value="${id}">${esc(ITEMS[id].n)}（${S.inv[id]}こ）</option>`).join('')}</select>
    <button class="btn primary big" id="poGo">${icon('mail', 18)} 送る</button><div class="err" id="poErr"></div></div>`;
  $('poGo').onclick = async () => {
    const to = $('poTo').value, text = $('poText').value.trim(), iid = $('poItem').value;
    if (!text && !iid) { $('poErr').textContent = '手紙かプレゼントを入れてね'; return; }
    let item = null;
    if (iid) { if (!GM.take(iid, 1)) { $('poErr').textContent = 'もちものにありません'; return; } item = { id: iid, n: ITEMS[iid].n, ic: ITEMS[iid].ic }; }
    $('poGo').disabled = true;
    try { await SV.sendPost(to, text, item); AU.sfx('buy'); toast(item ? `${item.n} を送りました` : '手紙を送りました', 'good', 'mail'); re(); }
    catch (e) { if (item) GM.give(iid, 1); $('poErr').textContent = '送れませんでした：' + e.message; $('poGo').disabled = false; }
  };
}

// ---------- 折り紙 ----------
const ORI_COLS = ['#ff6a8a', '#ff9f2d', '#ffd23a', '#5adfa0', '#3aa0ff', '#b07aff', '#f4f4f0'];
function openOrigami() {
  let col = ORI_COLS[0], polys, folds = 0, gain = 0;
  const reset = () => { polys = [{ pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]], back: true }]; folds = 0; };
  reset();
  openPanel({ title: '折り紙', icon: 'sparkle', color: '#ff6a8a', render(b) {
    b.innerHTML = `<div class="note">${icon('info', 16)} 紙の上で、動かしたいところから重ねたいところへドラッグすると、そこで折れます。折るたびに気分が少し上がります。</div>
      <div style="display:flex;gap:8px;justify-content:center;margin:8px 0">${ORI_COLS.map(c => `<button class="btn small" data-oc="${c}" style="background:${c};width:34px;height:34px;border-radius:50%;${c === col ? 'outline:3px solid #fff' : ''}"></button>`).join('')}</div>
      <canvas id="oriCv" width="520" height="520" style="width:min(80vw,52vh);aspect-ratio:1;display:block;margin:0 auto;touch-action:none;background:#2a2d32;border-radius:16px"></canvas>
      <div style="text-align:center;margin:6px 0" id="oriInfo"></div>
      <div style="display:flex;gap:10px;justify-content:center"><button class="btn" id="oriReset">${icon('rotate', 16)} はじめから</button><button class="btn primary" id="oriDone">${icon('check', 16)} 完成</button></div>`;
    const cv = $('oriCv'), g = cv.getContext('2d'), S2 = 200, O = 260;
    const toP = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * 520 - O) / S2, ((e.clientY - r.top) / r.height * 520 - O) / S2]; };
    const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
    let drag = null;
    const draw = () => {
      g.clearRect(0, 0, 520, 520);
      polys.forEach((p, k) => { g.beginPath(); p.pts.forEach(([x, y], i) => i ? g.lineTo(O + x * S2, O + y * S2) : g.moveTo(O + x * S2, O + y * S2)); g.closePath(); g.fillStyle = p.back ? '#f8f6f0' : shade(col, 1 - k * 0.02); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.stroke(); });
      if (drag && drag.b) { g.strokeStyle = '#fff'; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(O + drag.a[0] * S2, O + drag.a[1] * S2); g.lineTo(O + drag.b[0] * S2, O + drag.b[1] * S2); g.stroke(); g.setLineDash([]); }
      $('oriInfo').textContent = `折った回数：${folds}回`;
    };
    const fold = (a, c) => {
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, nx = c[0] - a[0], ny = c[1] - a[1], L = Math.hypot(nx, ny); if (L < 0.08) return;
      const ux = nx / L, uy = ny / L, sd = (p) => (p[0] - mx) * ux + (p[1] - my) * uy;  // <0 が動かす側
      const out = [], moved = [];
      for (const p of polys) {
        const keep = [], mv = [], n = p.pts.length;
        for (let i = 0; i < n; i++) { const P1 = p.pts[i], P2 = p.pts[(i + 1) % n], d1 = sd(P1), d2 = sd(P2);
          if (d1 >= 0) keep.push(P1); if (d1 < 0) mv.push(P1);
          if ((d1 < 0) !== (d2 < 0)) { const t = d1 / (d1 - d2), X = [P1[0] + (P2[0] - P1[0]) * t, P1[1] + (P2[1] - P1[1]) * t]; keep.push(X); mv.push(X); } }
        if (keep.length > 2) out.push({ pts: keep, back: p.back });
        if (mv.length > 2) moved.push({ pts: mv.map(q => { const d = sd(q); return [q[0] - 2 * d * ux, q[1] - 2 * d * uy]; }).reverse(), back: !p.back });
      }
      if (!moved.length) return;
      polys = out.concat(moved.reverse()); folds++;
      S.stats.mood = Math.min(100, S.stats.mood + 34); gain += 34;   // 3回折ると気分MAX
      AU.sfx('switch');
    };
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); drag = { a: toP(e) }; };
    cv.onpointermove = (e) => { if (drag) { drag.b = toP(e); draw(); } };
    cv.onpointerup = () => { if (drag && drag.b) fold(drag.a, drag.b); drag = null; draw(); };
    bind(b, '[data-oc]', (el) => { col = el.dataset.oc; openOrigamiRe(); });
    const openOrigamiRe = () => { const cur = cfgRe; cur(); };
    let cfgRe = () => { b.querySelectorAll('[data-oc]').forEach(el => el.style.outline = el.dataset.oc === col ? '3px solid #fff' : ''); draw(); };
    $('oriReset').onclick = () => { reset(); draw(); };
    $('oriDone').onclick = () => {
      if (!folds) { toast('まずは1回折ってみよう', '', 'sparkle'); return; }
      const id = folds >= 6 ? 'ori_3' : folds >= 3 ? 'ori_2' : 'ori_1';
      GM.give(id, 1); GM.emit('origami'); AU.sfx('buy'); toast(`${ITEMS[id].n} ができた！もちものに入れました（${folds}回折り）`, 'good', 'sparkle'); reset(); draw();
    };
    draw();
  } });
}

// ---------- 音楽アプリ ----------
function openMusic() {
  let tm = null;
  openPanel({ title: '音楽', icon: 'music', color: '#e8476a', render(b, t, re) {
    const M = AU.music, cur = AU.SONGS[M.idx];
    b.innerHTML = `<div class="mus-now"><div class="mus-art" style="background:linear-gradient(135deg,hsl(${M.idx * 36},70%,58%),hsl(${M.idx * 36 + 60},70%,40%))">${icon('music', 46)}</div>
      <div class="grow"><b>${esc(cur.n)}</b><small>${esc(cur.a)}　テンポ ${cur.bpm}</small><div class="mus-bar"><i id="musBar"></i></div>
      <div class="mus-ctl"><button class="btn" id="mPrev">${icon('back', 18)}</button><button class="btn primary big" id="mPlay">${icon(M.on ? 'pause' : 'play', 22)} ${M.on ? 'とめる' : '再生'}</button><button class="btn" id="mNext">${icon('next', 18)}</button><button class="btn ${M.shuffle ? 'primary' : ''}" id="mShuf">${icon('dice', 18)} シャッフル</button></div>
      <div class="mus-vol">${icon('volume', 16)}<input type="range" id="mVol" min="0" max="1" step="0.05" value="${AU.vol.music}"></div></div></div>
      <div class="list">${AU.SONGS.map((s, i) => `<div class="li ${i === M.idx ? 'sel' : ''}" data-song="${i}">${icon(i === M.idx && M.on ? 'volume' : 'music', 20)}<div class="grow"><b>${esc(s.n)}</b><small>${esc(s.a)}</small></div></div>`).join('')}</div>
      <div class="note">${icon('info', 14)} 音楽は、アプリを閉じても流れつづけます。車の中でも歩いていても聞けます。</div>`;
    $('mPlay').onclick = () => { if (M.on) AU.musicStop(); else AU.musicPlay(); re(); };
    $('mPrev').onclick = () => { AU.musicPlay(M.idx - 1); re(); };
    $('mNext').onclick = () => { AU.musicPlay(M.idx + 1); re(); };
    $('mShuf').onclick = () => { M.shuffle = !M.shuffle; re(); };
    $('mVol').oninput = (e) => { AU.vol.music = +e.target.value; S.settings.volMusic = AU.vol.music; AU.applyVol(); };
    bind(b, '[data-song]', (el) => { AU.musicPlay(+el.dataset.song); toast(`再生中：${AU.SONGS[+el.dataset.song].n}`, '', 'music'); re(); });
    clearInterval(tm); tm = setInterval(() => { const bar = $('musBar'); if (!bar) { clearInterval(tm); return; } bar.style.width = (AU.musicPos() * 100) + '%'; }, 300);
  } });
}

// ---------- おこづかいゲーム（1日 3,000円まで） ----------
const MINI_CAP = 3000;
function miniLeft() { const day = GM.dateOf().day; if (S.mini?.day !== day) S.mini = { day, got: 0 }; return MINI_CAP - S.mini.got; }
function miniPay(n, why) { const pay = Math.max(0, Math.min(n, miniLeft())); if (pay > 0) { S.mini.got += pay; GM.addMoney(pay, why); AU.sfx('coin'); } return pay; }
function openMiniGames() {
  let timer = null;
  openPanel({ title: 'おこづかいゲーム', icon: 'gamepad', color: '#7a5ad8', tabs: [['calc', 'たし算チャレンジ', 'plus'], ['stop', 'ぴったりストップ', 'hand']], render(b, t, re) {
    clearInterval(timer);
    const head = `<div class="note">${icon('coin', 16)} ゲームでおこづかいがもらえます。今日はあと <b>${yen(miniLeft())}</b> までもらえます（ゲーム内の1日 ${yen(MINI_CAP)} まで）</div>`;
    if (t === 'calc') {
      let left = 30, score = 0, q = null, playing = false;
      b.innerHTML = head + `<div class="mg-box"><div class="mg-top"><span id="mgT">30秒</span><span id="mgS">0問せいかい</span></div><div class="mg-q" id="mgQ">30秒で、たし算をどんどんとこう！<br>1問 20円</div><div class="mg-ans" id="mgA"></div><button class="btn primary big" id="mgGo">${icon('play', 18)} スタート</button></div>`;
      const nextQ = () => { const a = 2 + Math.floor(Math.random() * 48), c = 2 + Math.floor(Math.random() * 48), ans = a + c; const opts = new Set([ans]); while (opts.size < 4) opts.add(ans + Math.floor(Math.random() * 21) - 10); q = { ans }; $('mgQ').textContent = `${a} ＋ ${c} ＝ ？`; $('mgA').innerHTML = [...opts].sort(() => Math.random() - 0.5).map(v => `<button class="btn big" data-v="${v}">${v}</button>`).join(''); bind($('mgA'), '[data-v]', (el) => { if (!playing) return; if (+el.dataset.v === q.ans) { score++; AU.sfx('click'); $('mgS').textContent = `${score}問せいかい`; } else AU.sfx('close'); nextQ(); }); };
      $('mgGo').onclick = () => { if (playing) return; GM.emit('mini'); playing = true; score = 0; left = 30; $('mgGo').classList.add('hidden'); nextQ();
        timer = setInterval(() => { if (!$('mgT')) { clearInterval(timer); playing = false; return; } left--; $('mgT').textContent = `${left}秒`; if (left <= 0) { clearInterval(timer); playing = false; const got = miniPay(score * 20, 'たし算チャレンジ'); $('mgQ').innerHTML = `おわり！ ${score}問せいかい<br>${got ? `${yen(got)} もらったよ` : '今日のおこづかいは、もうおしまい'}`; $('mgA').innerHTML = ''; $('mgGo').classList.remove('hidden'); $('mgGo').innerHTML = `${icon('rotate', 18)} もう1回`; } }, 1000); };
    } else {
      let tries = 5, total = 0, pos = 0, dirn = 1, run = false, spd = 1.4;
      b.innerHTML = head + `<div class="mg-box"><div class="mg-top"><span id="mgT">のこり 5回</span><span id="mgS">0円</span></div><div class="mg-q" id="mgQ">動くバーを、まんなかの金色のところでとめよう！<br>ぴったり 100円・おしい 30円</div><div class="mg-track"><i class="z1"></i><i class="z2"></i><em id="mgP"></em></div><button class="btn primary big" id="mgGo">${icon('play', 18)} スタート</button></div>`;
      const draw = () => { $('mgP').style.left = (pos * 100) + '%'; };
      timer = setInterval(() => { if (!run) return; pos += dirn * spd * 0.016; if (pos > 1) { pos = 1; dirn = -1; } if (pos < 0) { pos = 0; dirn = 1; } const el = $('mgP'); if (!el) { clearInterval(timer); return; } draw(); }, 16);
      $('mgGo').onclick = () => {
        if (!run) { if (tries <= 0 || tries === 5) GM.emit('mini'); if (tries <= 0) { tries = 5; total = 0; } run = true; spd = 1.2 + Math.random() * 0.8; $('mgGo').innerHTML = `${icon('hand', 18)} ストップ！`; $('mgT').textContent = `のこり ${tries}回`; return; }
        run = false; tries--; const d = Math.abs(pos - 0.5); const win = d < 0.035 ? 100 : d < 0.1 ? 30 : 0;
        const got = miniPay(win, 'ぴったりストップ'); total += got; AU.sfx(win ? 'coin' : 'close');
        $('mgQ').innerHTML = win === 100 ? `ぴったり！ ${yen(got)}` : win ? `おしい！ ${yen(got)}` : 'ざんねん…'; $('mgS').textContent = yen(total); $('mgT').textContent = `のこり ${tries}回`;
        $('mgGo').innerHTML = tries > 0 ? `${icon('play', 18)} つぎ` : `${icon('rotate', 18)} もう1回（5回）`;
      };
      draw();
    }
  } });
}

// ---------- あるいてポイント（進んだ距離でポイント） ----------
function openPoints() {
  openPanel({ title: 'あるいてポイント', icon: 'walk', color: '#2fbf7a', render(b, t, re) {
    const p = S.poi || {}, day = GM.dateOf().day, td = p.day === day ? p : { tw: 0, td: 0 };
    b.innerHTML = `<div class="poi-card"><small>いまのポイント</small><b>${(p.pts || 0).toLocaleString()} pt</b><small>1pt = 50円 で交換できます</small></div>
      <div class="grid2"><div class="stat">${icon('walk', 22)}<b>${((td.tw || 0) / 1000).toFixed(2)} km</b><small>今日あるいた</small></div><div class="stat">${icon('car', 22)}<b>${((td.td || 0) / 1000).toFixed(1)} km</b><small>今日運転した</small></div>
      <div class="stat">${icon('walk', 22)}<b>${((p.walk || 0) / 1000).toFixed(1)} km</b><small>これまであるいた</small></div><div class="stat">${icon('car', 22)}<b>${((p.drive || 0) / 1000).toFixed(0)} km</b><small>これまで運転した</small></div></div>
      <div class="note">${icon('info', 14)} 歩く・走る：10mごとに 1pt（1kmで5,000円）　／　車・自転車：100mごとに 1pt</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${[10, 50, 100].map(n => `<button class="btn ${(p.pts || 0) >= n ? 'primary' : ''}" data-ex="${n}">${n}pt → ${yen(n * 50)}</button>`).join('')}<button class="btn ${(p.pts || 0) > 0 ? 'primary' : ''}" data-ex="all">ぜんぶ交換</button></div>`;
    bind(b, '[data-ex]', (el) => { const n = el.dataset.ex === 'all' ? (p.pts || 0) : +el.dataset.ex; if (!n || (p.pts || 0) < n) { toast('ポイントが足りません', 'bad', 'walk'); return; } p.pts -= n; GM.addMoney(n * 50, 'あるいてポイント交換'); AU.sfx('coin'); toast(`${n}pt を ${yen(n * 50)} に交換しました`, 'good', 'coin'); re(); });
  } });
}

// ---------- 電卓 ----------
function openCalc() {
  let expr = '';
  openPanel({ title: '電卓', icon: 'grid', color: '#5a6a7a', render(b) {
    const keys = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '＋', '0', '.', '⌫', '＝'];
    b.innerHTML = `<div class="calc"><div class="calc-d" id="cD">0</div><div class="calc-k">${keys.map(k => `<button class="btn big ${'÷×−＋＝'.includes(k) ? 'primary' : ''}" data-k="${k}">${k}</button>`).join('')}</div></div>`;
    const show = () => { $('cD').textContent = expr || '0'; };
    bind(b, '[data-k]', (el) => { const k = el.dataset.k; AU.sfx('click');
      if (k === 'C') expr = ''; else if (k === '⌫') expr = expr.slice(0, -1);
      else if (k === '＝') { try { const js = expr.replace(/÷/g, '/').replace(/×/g, '*').replace(/−/g, '-').replace(/＋/g, '+'); if (!/^[0-9+\-*/(). ]+$/.test(js)) throw 0; const v = Function(`return (${js})`)(); expr = Number.isFinite(v) ? String(+v.toFixed(10)) : 'エラー'; } catch { expr = 'エラー'; } }
      else { if (expr === 'エラー') expr = ''; expr += k; }
      show(); });
    show();
  } });
}

// ---------- タイマー・ストップウォッチ ----------
const tmr = { sw: 0, swOn: false, swAt: 0, end: 0, alarm: null };
function openTimer() {
  let iv = null;
  openPanel({ title: 'タイマー', icon: 'hourglass', color: '#d8a020', tabs: [['sw', 'ストップウォッチ', 'clock'], ['tm', 'タイマー', 'hourglass'], ['al', 'アラーム', 'bell']], render(b, t, re) {
    clearInterval(iv);
    if (t === 'al') {
      const al = CV.alarms();
      b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} ゲームの中の時間で鳴るアラームです（毎日くりかえし）</div>${al.map((a, i) => `<div class="li">${icon('bell', 22)}<div class="grow"><b style="font-size:22px">${String(a.h).padStart(2, '0')}:${String(a.m).padStart(2, '0')}</b><small>${esc(a.n || 'アラーム')}</small></div><button class="toggle ${a.on ? 'on' : ''}" data-ao="${i}"></button><button class="btn small danger" data-ad="${i}">${icon('trash', 14)}</button></div>`).join('')}
        <div class="sec">${icon('plus', 16)} アラームを追加</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><select id="alH">${Array.from({ length: 24 }, (_, h) => `<option>${h}</option>`).join('')}</select>時<select id="alM">${[0, 10, 15, 20, 30, 40, 45, 50].map(m => `<option>${m}</option>`).join('')}</select>分<input id="alN" placeholder="名前（バイト・ねる など）" style="flex:1;min-width:120px"><button class="btn primary" id="alAdd">追加</button></div>`;
      bind(b, '[data-ao]', (el) => { const a = al[+el.dataset.ao]; a.on = !a.on; re(); });
      bind(b, '[data-ad]', (el) => { al.splice(+el.dataset.ad, 1); re(); });
      $('alAdd').onclick = () => { al.push({ h: +$('alH').value, m: +$('alM').value, n: $('alN').value.slice(0, 16), on: true }); AU.sfx('click'); re(); };
      return;
    }
    const fmt = (ms) => { const s = Math.max(0, ms) / 1000; return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}.${String(Math.floor((s * 10) % 10))}`; };
    if (t === 'sw') {
      b.innerHTML = `<div class="tm-big" id="tmD">00:00.0</div><div style="display:flex;gap:10px;justify-content:center"><button class="btn primary big" id="tmGo">${tmr.swOn ? 'とめる' : 'スタート'}</button><button class="btn big" id="tmRs">リセット</button></div>`;
      const now = () => tmr.sw + (tmr.swOn ? performance.now() - tmr.swAt : 0);
      iv = setInterval(() => { const d = $('tmD'); if (!d) { clearInterval(iv); return; } d.textContent = fmt(now()); }, 100);
      $('tmGo').onclick = () => { if (tmr.swOn) { tmr.sw = now(); tmr.swOn = false; } else { tmr.swOn = true; tmr.swAt = performance.now(); } re(); };
      $('tmRs').onclick = () => { tmr.sw = 0; tmr.swOn = false; re(); };
    } else {
      b.innerHTML = `<div class="tm-big" id="tmD">--:--</div><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${[1, 3, 5, 10, 15, 30].map(m => `<button class="btn" data-m="${m}">${m}分</button>`).join('')}<button class="btn" id="tmStop">とめる</button></div><div class="note">${icon('info', 14)} 現実の時間ではかります。時間になると音とお知らせで教えます。</div>`;
      iv = setInterval(() => { const d = $('tmD'); if (!d) { clearInterval(iv); return; } d.textContent = tmr.end ? fmt(tmr.end - Date.now()).slice(0, 5) : '--:--'; }, 250);
      bind(b, '[data-m]', (el) => { const m = +el.dataset.m; tmr.end = Date.now() + m * 60000; clearTimeout(tmr.alarm); tmr.alarm = setTimeout(() => { tmr.end = 0; AU.sfx('bell'); setTimeout(() => AU.sfx('bell'), 600); toast(`タイマー：${m}分たちました`, 'gold', 'hourglass'); }, m * 60000); toast(`${m}分のタイマーをセットしました`, 'good', 'hourglass'); re(); });
      $('tmStop').onclick = () => { clearTimeout(tmr.alarm); tmr.end = 0; re(); };
    }
  } });
}

// ---------- ライト ----------
function openFlashlight() { S.flash = !S.flash; api.applyFlash(); AU.sfx('switch'); toast(S.flash ? 'ライトをつけました（夜に前を照らします）' : 'ライトを消しました', '', 'bulb'); }

// ---------- 家具のテンプレート ----------
export function openTemplates(kind, cur, onPick) {
  const names = templatesOf(kind);
  openPanel({ title: '家具のテンプレート', icon: 'layers', color: '#c8843a', render(b) {
    b.innerHTML = `<div class="note">${icon('warn', 16)} テンプレートをえらぶと、いまの家具は全部しまわれて、テンプレートの家具に入れかわります（上書き）。家具はいつでも無料です。</div>
      <div class="grid">${names.map((n, i) => `<div class="item"><div class="row"><div class="ic">${icon('sofa', 24)}</div><div><div class="nm">${esc(n)}</div><div class="pr">${i === cur ? 'いまの部屋' : 'テンプレート ' + (i + 1)}</div></div></div><div class="ds">${esc(TPL_DESC[n] || '')}</div><div class="acts"><button class="btn small ${i === cur ? '' : 'primary'}" data-t="${i}">${icon('layers', 14)} この部屋にする</button></div></div>`).join('')}</div>`;
    bind(b, '[data-t]', (el) => { const ti = +el.dataset.t; dialog('テンプレート', `「${names[ti]}」にしますか？いまの家具は全部入れかわります。`, [['入れかえる', () => { closePanel(); onPick(ti); }], ['やめる', () => {}]]); });
  } });
}
const TPL_DESC = { 'ナチュラル': '木のぬくもりがある、やさしい部屋', '北欧': '白と明るい木で、すっきり明るい部屋', 'モダン': '黒とグレーで、かっこいい都会の部屋', 'レトロ': 'まるいフォルムの、なつかしい部屋', '和風': 'たたみとこたつの、落ちつく和の部屋', 'ゴージャス': 'ゴールドとウォルナットの、ごうかな部屋' };

// ---------- 目標（ミッション・レベル・図鑑・昇進・ログインボーナス） ----------
export function openGoals(startTab) {
  openPanel({ title: '目標', icon: 'target', color: '#e8a020', tab: startTab, tabs: [['m', 'ミッション', 'target'], ['lv', 'レベル', 'crown'], ['dex', '図鑑', 'book'], ['rank', '昇進', 'medal'], ['login', 'ログボ', 'calendar']], render(b, t, re) {
    const p = S.prog || {};
    if (t === 'm') {
      if (!PR.feat('missions')) { b.innerHTML = `<div class="empty">${icon('target', 40)}デイリーミッションはオフになっています<div class="note">設定の「機能」でオンにできます</div></div>`; return; }
      const ms = PR.ensureMissions(), all = ms.every(m => m.claimed);
      b.innerHTML = `<div class="note">${icon('info', 16)} ミッションはゲームの中の1日ごとに3つ出ます。クリアしたら「受け取る」を押してね。</div>
        <div class="list">${ms.map((m, i) => `<div class="li mis ${m.claimed ? 'got' : m.done ? 'done' : ''}">${icon(m.ic, 26)}<div class="grow"><b>${esc(m.txt)}</b><div class="mis-bar"><i style="width:${Math.round(m.have / m.need * 100)}%"></i></div><small>${m.have.toLocaleString()} / ${m.need.toLocaleString()}　ごほうび ${yen(m.money)}・${m.xp}経験値</small></div>${m.claimed ? `<span class="chip">${icon('check', 14)} 受け取りずみ</span>` : `<button class="btn small ${m.done ? 'primary' : ''}" data-cl="${i}" ${m.done ? '' : 'disabled'}>受け取る</button>`}</div>`).join('')}</div>
        <div class="li" style="margin-top:8px">${icon('trophy', 26)}<div class="grow"><b>3つ全部クリア</b><small>ボーナス ${yen(1500)}・100経験値</small></div>${p.allClaimed ? `<span class="chip">${icon('check', 14)} 受け取りずみ</span>` : `<button class="btn small ${all ? 'primary' : ''}" id="clAll" ${all ? '' : 'disabled'}>受け取る</button>`}</div>`;
      bind(b, '[data-cl]', (el) => { if (PR.claimMission(+el.dataset.cl)) { AU.sfx('fanfare'); toast('ごほうびを受け取りました', 'gold', 'gift'); } re(); });
      if ($('clAll')) $('clAll').onclick = () => { if (PR.claimAll()) { AU.sfx('fanfare'); toast('全部クリアのボーナス！', 'gold', 'trophy'); } re(); };
    } else if (t === 'lv') {
      const need = PR.needXp(p.lvl || 1);
      b.innerHTML = `<div class="lv-card"><small>いまのレベル</small><b>Lv.${p.lvl || 1}</b><div class="mis-bar big"><i style="width:${Math.round((p.xp || 0) / need * 100)}%"></i></div><small>つぎのレベルまで ${need - (p.xp || 0)} 経験値</small></div>
        <div class="note">${icon('info', 16)} 魚つり・バイト・ドライブ・写真・料理・まちの人と話す、など、何をしても経験値がもらえます。レベルが上がるとお金のごほうび（レベル×300円）がもらえます。</div>
        <div class="list">${Object.entries(PR.UNLOCKS).map(([l, txt]) => `<div class="li ${(p.lvl || 1) >= +l ? 'lvok' : ''}">${icon((p.lvl || 1) >= +l ? 'check' : 'lock', 20)}<div class="grow"><b>Lv.${l}</b><small>${esc(txt)}</small></div></div>`).join('')}</div>`;
    } else if (t === 'dex') {
      b.innerHTML = `<div class="list">${PR.dexStatus().map(d => `<div class="li">${icon({ fish: 'fish', bug: 'bug', clam: 'shell', crop: 'sprout', animal: 'paw' }[d.k], 26)}<div class="grow"><b>${d.n}図鑑　${d.got} / ${d.total}</b><div class="mis-bar"><i style="width:${Math.round(d.got / d.total * 100)}%"></i></div><small>${d.steps.map(s => `${s.done ? '済' : '　'} ${s.c >= d.total ? 'コンプ' : s.c + '種'}：${yen(s.m)}`).join('　')}</small></div></div>`).join('')}</div>
        <div class="note">${icon('info', 16)} 新しい種類をつかまえると、図鑑がうまります。区切りの数になると自動でごほうびがもらえます。</div>`;
    } else if (t === 'rank') {
      const chains = Object.entries(CHAINS).filter(([, c]) => c.job && c.job !== 'drive');
      b.innerHTML = `<div class="note">${icon('info', 16)} 同じお店でバイトを続けると昇進して、時給が上がります。アルバイト → リーダー（1.15倍）→ 副店長（1.3倍）→ 店長（1.5倍）</div>
        <div class="list">${chains.map(([id, c]) => { const r = PR.rankOf(id); return `<div class="li">${icon(c.ic || 'store', 22)}<div class="grow"><b>${esc(c.n)}　<span class="chip ${r.i ? 'acc' : ''}">${r.n}</span></b><small>${r.count}回　時給 ${yen(PR.wageOf(id))}${r.next ? `　あと${r.next - r.count}回で昇進` : '　最高の役職'}</small></div></div>`; }).join('')}</div>`;
    } else {
      const st = p.streak || 0, idx = st ? (st - 1) % 7 : -1;
      b.innerHTML = `<div class="note">${icon('calendar', 16)} 毎日（現実の日にち）はじめて遊ぶと、ごほうびがもらえます。続けるほどいいものに。いま ${st}日れんぞく・合計 ${p.loginTotal || 0}日</div>
        <div class="lb-grid">${PR.LOGIN_REWARDS.map((r, i) => `<div class="lb ${i <= idx ? 'got' : ''} ${i === idx ? 'today' : ''}"><small>${i + 1}日目</small>${icon(r.item ? 'gift' : 'coin', 26)}<b>${r.money ? yen(r.money) : ''}${r.item && ITEMS[r.item] ? `<br>${esc(ITEMS[r.item].n)}×${r.n}` : ''}</b></div>`).join('')}</div>`;
    }
  } });
}
export function showLoginBonus(res) {
  const r = res.rw;
  dialog('ログインボーナス', `${res.streak}日れんぞくログイン！ ${[r.money ? yen(r.money) : '', r.item && ITEMS[r.item] ? `${ITEMS[r.item].n}×${r.n}` : ''].filter(Boolean).join(' と ')} をもらいました。あしたも遊ぶと、もっといいものがもらえるよ。`, [['受け取る', () => { AU.sfx('fanfare'); }], ['ほかの日を見る', () => openGoals('login')]]);
}
export function showLevelUp(lvl, bonus, unlock) {
  AU.sfx('fanfare');
  const el = document.createElement('div'); el.className = 'lvup';
  el.innerHTML = `<div>${icon('crown', 44)}<small>LEVEL UP</small><b>Lv.${lvl}</b><span>ごほうび ${yen(bonus)}</span>${unlock ? `<em>${esc(unlock)}</em>` : ''}</div>`;
  document.body.appendChild(el); setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3200);
}
// ---------- 新聞 ----------
export function openPaper() {
  PR.paperRead();
  const N = PR.paperData(), d = N.d, wname = { sun: '晴れ', cloud: 'くもり', rain: '雨', snow: '雪' };
  const ev = EVENTS.filter(e => e.m === d.mo && d.d >= e.d1 && d.d <= e.d2);
  openPanel({ title: '新聞', icon: 'news', color: '#7a7064', render(b) {
    b.innerHTML = `<div class="paper"><div class="pp-head"><b>まちライフ新聞</b><small>${d.mo}月${d.d}日（${'日月火水木金土'[d.wd] || ''}）　第${d.day}号</small></div>
      <div class="pp-cols">
        <section><h3>${icon('sun', 18)} 今日の天気</h3><p>今日は<b>${wname[N.w] || N.w}</b>、気温は${N.temp}℃くらい。あしたは${wname[N.w2] || N.w2}の予報です。${N.w === 'rain' ? '傘を手に持って出かけよう。' : ''}</p></section>
        ${ev.length ? `<section><h3>${icon('calendar', 18)} 今日のイベント</h3><p>${ev.map(e => esc(e.n)).join('、')}</p></section>` : ''}
        ${N.missions.length ? `<section><h3>${icon('target', 18)} 今日のミッション</h3><ul>${N.missions.map(m => `<li>${esc(m.txt)}（${yen(m.money)}）</li>`).join('')}</ul></section>` : ''}
        ${GM.isTyphoon(d) ? `<section><h3>${icon('warn', 18)} 台風が来ています</h3><p>今日は台風で、強い雨と風です。外に出るときは気をつけて。</p></section>` : ''}
        ${NT.weeklySales().length ? `<section><h3>${icon('tag', 18)} 今週のセール</h3><ul>${NT.weeklySales().map(o => `<li>${esc(CHAINS[o.id].n)}：${Math.round((1 - o.off) * 100)}%オフ</li>`).join('')}</ul></section>` : ''}
        ${NT.tourToday(d) ? `<section><h3>${icon('trophy', 18)} 今日は${NT.TOUR_NAMES[NT.tourToday(d)]}</h3><p>9時から16時まで。${NT.tourToday(d) === 'fish' ? 'いちばん大きい魚' : 'つかまえた虫の数'}で勝負！ 優勝は1万円。</p></section>` : ''}
        ${MY.rumor(d.day) ? `<section><h3>${icon('search', 18)} まちのうわさ</h3><p>${esc(MY.rumor(d.day))}</p></section>` : ''}
        <section><h3>${icon('moon', 18)} 今夜の月</h3><p>${NT.moonName(d.day)}。${NT.isFullMoon(d) ? '満月の夜は、めずらしい魚や虫が出るといわれています。' : ''}</p></section>
        <section><h3>${icon('fish', 18)} つり情報</h3><p>今日は「${esc(N.fish.n)}」がよくつれているらしい。</p></section>
        <section><h3>${icon('chat', 18)} まちのうわさ</h3><ul>${N.rumors.map(r => `<li>${esc(r)}</li>`).join('')}</ul></section>
      </div></div>`;
  } });
}

// ---------- まちの人（おねがい・なかよし・日記） ----------
function openTown(startTab) {
  openPanel({ title: 'まちの人', icon: 'users', color: '#e84a8a', tab: startTab, tabs: [['req', 'おねがい', 'heart'], ['friends', 'なかよし', 'users'], ['diary', '日記', 'book']], render(b, t, re) {
    if (t === 'req') {
      const rs = TW.activeReqs(), day = GM.dateOf().day;
      b.innerHTML = `<div class="note">${icon('info', 16)} まちの人に話しかけると、ときどき「おねがい」をされます。かなえるとお礼がもらえて、なかよしになれます（3日たつと消えます）。</div>
        ${rs.length ? `<div class="list">${rs.map(r => `<div class="li">${icon(r.type === 'deliver' ? 'truck' : r.type === 'cat' ? 'paw' : 'gift', 26)}<div class="grow"><b>${esc(r.name)}（${esc(r.spn)}）</b><small>${esc(r.type === 'deliver' ? `「${r.fac.n}」に荷物をとどける` : r.type === 'cat' ? (r.cat.carry ? 'ネコをつれて、待っている所へ' : 'まいごのネコをさがす（マップのピンクの丸のあたり）') : `${ITEMS[r.item].n}を持っていく${GM.has(r.item) ? '（持ってる！）' : ''}`)}　お礼 ${yen(r.money)}　あと${Math.max(0, 3 - (day - r.day))}日</small></div><button class="btn small primary" data-go="${r.id}">${icon('route', 14)} ナビ</button><button class="btn small" data-cx="${r.id}">やめる</button></div>`).join('')}</div>` : `<div class="empty">${icon('heart', 40)}いま、ひきうけているおねがいはありません</div>`}`;
      bind(b, '[data-go]', (el) => { const r = rs.find(x => x.id === el.dataset.go); if (r.type === 'deliver') api.setNav(r.fac.x, r.fac.z, `とどけ先：${r.fac.n}`); else if (r.type === 'cat' && !r.cat.carry) api.setNav(r.cat.x + 30, r.cat.z - 20, 'ネコがいそうな所'); else api.setNav(r.x, r.z, `${r.name}（おねがい）`); closePanel(); toast('ナビをセットしました', 'good', 'route'); });
      bind(b, '[data-cx]', (el) => { TW.cancelRequest(el.dataset.cx); re(); });
    } else if (t === 'friends') {
      const list = Object.entries(S.npc || {}).filter(([, r]) => r.met > 0).sort((a, b) => b[1].f - a[1].f);
      const bd = S.bday;
      b.innerHTML = `<div class="li" style="margin-bottom:10px">${icon('cake', 26)}<div class="grow"><b>自分の誕生日</b><small>${bd ? `${bd.m}月${bd.d}日（その日にケーキとプレゼントがとどきます）` : 'まだ決めていません'}</small></div><select id="bdM">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${bd && bd.m === i + 1 ? 'selected' : ''}>${i + 1}月</option>`).join('')}</select><select id="bdD">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${bd && bd.d === i + 1 ? 'selected' : ''}>${i + 1}日</option>`).join('')}</select><button class="btn small primary" id="bdSet">決める</button></div>
        ${list.length ? `<div class="list">${list.map(([k, r]) => { const nb = TW.npcBday(k), name = k.split('_')[0]; return `<div class="li">${icon('user', 24)}<div class="grow"><b>${esc(name)}　<span style="color:#ff6a8a">${TW.heartStr(r.f)}</span></b><small>${TW.FRIEND_RANK[TW.hearts(r.f)]}　話した回数 ${r.met}　誕生日 ${nb.m}月${nb.d}日${TW.isNpcBday(k) ? '（今日！）' : ''}</small></div></div>`; }).join('')}</div>` : `<div class="empty">${icon('users', 40)}まだ、まちの人と話していません<div class="note">歩いている人やどうぶつに近づいて話しかけてみよう</div></div>`}
        <div class="note">${icon('info', 16)} 毎日話す・プレゼント・おねがいをかなえると、なかよし度が上がります。ハート3つ以上だとお礼をくれたり、手紙をくれたりします。誕生日にプレゼントすると、とても喜びます。</div>`;
      $('bdSet').onclick = () => { S.bday = { m: +$('bdM').value, d: +$('bdD').value }; AU.sfx('click'); toast(`誕生日を${S.bday.m}月${S.bday.d}日にしました`, 'good', 'cake'); re(); };
    } else {
      const D = TW.diaryList();
      b.innerHTML = `<div class="list">${D.map(e => `<div class="diary"><div class="dh"><b>${e.mo}月${e.d}日（${'日月火水木金土'[e.wd] || ''}）</b><small>${e.day}日目${e.now ? '・今日' : ''}</small></div>${e.lines.length ? `<p>今日は、${e.lines.join('。')}。</p>` : '<p class="muted">（まだ何も書かれていません）</p>'}<textarea data-note="${e.day}" rows="2" placeholder="ひとことメモ">${esc(e.note || '')}</textarea></div>`).join('')}</div>`;
      b.querySelectorAll('[data-note]').forEach(el => el.onchange = () => TW.setNote(+el.dataset.note, el.value.slice(0, 200)));
    }
  } });
}
// ---------- ペット ----------
function openPet() {
  openPanel({ title: 'ペット', icon: 'paw', color: '#d89050', render(b, t, re) {
    const p = TW.pet();
    if (!p) {
      b.innerHTML = `<div class="note">${icon('paw', 16)} ペットをむかえると、いっしょにおさんぽしたり、家でくつろいだりできます。むかえるのに ${yen(3000)}（ペットフード3つつき）。ペットフードはスーパーとホームセンターで買えます。</div>
        <div class="grid">${TW.PET_KINDS.map(([k, n]) => `<div class="item"><div class="row"><div class="ic">${icon('paw', 24)}</div><div><div class="nm">${n}</div></div></div><div class="acts"><button class="btn small primary" data-ad="${k}">むかえる</button></div></div>`).join('')}</div>
        <label style="display:block;margin-top:10px">名前（あとからは変えられません）</label><input id="petName" maxlength="10" placeholder="例：ポチ" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.08);color:inherit;font:inherit">`;
      bind(b, '[data-ad]', (el) => { if (S.money < 3000) { toast('お金が足りません', 'bad', 'yen'); return; } GM.addMoney(-3000, 'ペットをむかえる'); const pt = TW.adoptPet(el.dataset.ad, $('petName').value.trim()); AU.sfx('fanfare'); toast(`${pt.name}が家族になりました！`, 'gold', 'paw'); re(); });
      return;
    }
    const bar = (v, c) => `<div class="mis-bar big"><i style="width:${Math.round(v)}%;background:${c}"></i></div>`;
    b.innerHTML = `<div class="lv-card" style="background:linear-gradient(135deg,#d89050,#b8683a)"><small>${esc(TW.PET_KINDS.find(k => k[0] === p.kind)?.[1] || '')}</small><b>${esc(p.name)}</b><small>家族になって ${GM.dateOf().day - p.born}日</small></div>
      <div class="li">${icon('food', 22)}<div class="grow"><b>おなか ${Math.round(p.hunger)}</b>${bar(p.hunger, '#ffbd6b')}</div></div>
      <div class="li">${icon('heart', 22)}<div class="grow"><b>なかよし ${Math.round(p.love)}</b>${bar(p.love, '#ff6a8a')}<small>いっしょに歩く（1kmごと）・ごはん・なでる・おもちゃで上がります。なかよし40以上だと、近くにいるだけで気分が少しずつ上がります</small></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn primary" id="pFeed">${icon('food', 16)} ごはん（ペットフード ${S.inv.petfood || 0}こ）</button><button class="btn" id="pPet">${icon('heart', 16)} なでる</button><button class="btn" id="pToy">${icon('paw', 16)} おもちゃであそぶ（${S.inv.pettoy || 0}こ）</button></div>
      ${p.hunger < 25 ? `<div class="note" style="margin-top:10px">${icon('warn', 16)} ${esc(p.name)}がおなかをすかせています。ごはんをあげてね</div>` : ''}`;
    $('pFeed').onclick = () => { if (TW.feedPet()) { AU.sfx('catch'); toast(`${p.name}がおいしそうに食べた！`, 'good', 'paw'); } else toast('ペットフードがありません（スーパー・ホームセンターで買えます）', 'bad', 'paw'); re(); };
    $('pPet').onclick = () => { if (TW.petPet()) { AU.sfx('catch'); toast(`${p.name}がうれしそう！`, 'good', 'heart'); } else toast('少したってから、またなでてね', '', 'paw'); re(); };
    $('pToy').onclick = () => { if (!GM.take('pettoy')) { toast('おもちゃがありません（スーパー・ホームセンターで買えます）', 'bad', 'paw'); return; } p.love = Math.min(100, p.love + 12); S.stats.mood = Math.min(100, S.stats.mood + 8); AU.sfx('fanfare'); toast(`${p.name}と思いっきりあそんだ！`, 'gold', 'heart'); re(); };
  } });
}

export function showTourResult(kind, rank, me, prize, npc) {
  dialog(`${NT.TOUR_NAMES[kind]}の結果`, `あなたの記録：${kind === 'fish' ? me + 'cm' : me + '匹'}　${rank}位！ 賞金 ${yen(prize)}（1位の人：${kind === 'fish' ? npc[0] + 'cm' : npc[0] + '匹'}）`, [['やったね', null]]);
}

// ---------- タイムアタック ----------
const MEDAL = [['金', '#e8b020'], ['銀', '#a8b0bc'], ['銅', '#c07a4a']];
function openTA() {
  if (!PR.feat('ta')) return toast('タイムアタックは設定でオフになっています', '', 'flag');
  openPanel({ title: 'タイムアタック', icon: 'flag', color: '#e8452a', render(b) {
    const rec = D.taRec();
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} スタート地点に車で行って止まると「タイムアタックをはじめる」ボタンが出ます。光るゲートを順番にくぐってゴール！ 初完走 ${yen(1000)}、メダルをとるとボーナス</div>` + D.COURSES.map(c0 => {
      const c = D.courseOf(c0.id), r = rec[c0.id] || {}, m = r.medal ?? 3;
      return `<div class="li">${icon(c0.hw ? 'route' : 'flag', 26)}<div class="grow"><b>${esc(c0.n)}</b><small>${esc(c0.desc)}　${c ? (c.len / 1000).toFixed(1) + 'km' : ''}</small>
        <small>ベスト ${D.fmtTime(r.best)}　${m < 3 ? `<b style="color:${MEDAL[m][1]}">${MEDAL[m][0]}メダル</b>` : 'メダルなし'}　（金 ${c ? D.fmtTime(c.medal[0]) : '-'}／銀 ${c ? D.fmtTime(c.medal[1]) : '-'}／銅 ${c ? D.fmtTime(c.medal[2]) : '-'}）</small></div>
        <button class="btn" data-ta="${c0.id}">${icon('nav', 16)} スタートへ</button></div>`;
    }).join('');
    bind(b, '[data-ta]', (el) => { const c = D.courseOf(el.dataset.ta); if (!c) return; api.setNav(c.start.x, c.start.z, `${c.n} スタート`, !!c.hw); closeAll(); toast('スタート地点にナビをセットしました', '', 'nav'); });
  } });
}
export function showTAResult(r) {
  const m = r.medal < 3 ? `${MEDAL[r.medal][0]}メダル！` : 'メダルなし（つぎはがんばろう）';
  dialog('ゴール！', `${r.c.n}　タイム ${D.fmtTime(r.t)}${r.newBest ? '（ベスト更新！）' : ''}\n${m}　ごほうび ${yen(r.prize)}`, [['やったね', null]]);
}
// ---------- スタンプラリー ----------
function openStamps() {
  if (!PR.feat('stamp')) return toast('スタンプラリーは設定でオフになっています', '', 'ticket');
  openPanel({ title: 'スタンプラリー', icon: 'ticket', color: '#c84a3a', render(b) {
    const st = S.stamps || {}, n = Object.keys(st).length;
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} 7つの島の名所にスタンプ台があります。1つ ${yen(500)}、ぜんぶあつめると ${yen(30000)}！（${n} / ${D.STAMPS.length}）</div>
      <div class="stampGrid">${D.STAMPS.map(s => { const sp = D.stampSpots.find(q => q.id === s.id); const got = st[s.id]; return `<div class="stampCard ${got ? 'got' : ''}"><div class="stampMark" style="${got ? `border-color:${s.col};color:${s.col}` : ''}">${got ? icon(s.ic, 34) : '？'}</div><b>${esc(s.n)}</b><small>${esc(s.isl)}${got ? `　${got}日目` : ''}</small>${!got && sp ? `<button class="btn" data-st="${s.id}">${icon('nav', 14)} ナビ</button>` : ''}</div>`; }).join('')}</div>`;
    bind(b, '[data-st]', (el) => { const s = D.stampSpots.find(q => q.id === el.dataset.st); api.setNav(s.x, s.z, s.n); closeAll(); toast(`${s.n}にナビをセットしました`, '', 'nav'); });
  } });
}
export function showStamp(s, isNew, n) {
  if (!isNew) return toast(`${s.n}のスタンプはもうおしてあるよ`, '', 'ticket');
  dialog('スタンプをおした！', `${s.n}（${s.isl}）　${n} / ${D.STAMPS.length}こめ\nごほうび ${yen(500)}${n >= D.STAMPS.length ? '\nぜんぶあつまった！ ごほうび ' + yen(30000) : ''}`, [['やったね', null]]);
}
// ---------- のりもの ----------
function openRides() {
  if (!PR.feat('rides')) return toast('のりもの遊覧は設定でオフになっています', '', 'boat');
  openPanel({ title: 'のりもの遊覧', icon: 'boat', color: '#1a8ad8', render(b) {
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} のりばに行って乗ると、景色を見ながらぐるっと回れます。乗ると気分が上がるよ。とちゅうでおりるとのりばにもどります</div>` + D.RIDES.map(r => `<div class="li">${icon(r.ic, 26)}<div class="grow"><b>${esc(r.n)}　${yen(r.price)}</b><small>${esc(r.desc)}</small></div>${D.rideSpots[r.id] ? `<button class="btn" data-rd="${r.id}">${icon('nav', 16)} のりばへ</button>` : ''}</div>`).join('');
    bind(b, '[data-rd]', (el) => { const s = D.rideSpots[el.dataset.rd], r = D.RIDES.find(q => q.id === el.dataset.rd); api.setNav(s.x, s.z, `${r.n}のりば`); closeAll(); toast(`${r.n}のりばにナビをセットしました`, '', 'nav'); });
  } });
}

// ---------- 銀行と土地 ----------
function openBank() {
  openPanel({ title: 'たいよう銀行', icon: 'bank', color: '#2a7a5a', tabs: [['dep', '預金', 'bank'], ['land', '土地', 'map']], render(b, t, re) {
    if (t === 'dep') {
      const bk = H.bank();
      b.innerHTML = `<div class="bankCard"><small>預金残高</small><b>${yen(bk.bal)}</b><small>これまでの利子 ${yen(bk.interest)}　・　1日 ${(H.BANK_RATE * 100).toFixed(1)}% の利子${PR.feat('bank') ? '' : '（設定でオフ）'}</small></div>
        <div class="sec">${icon('download', 16)} 預ける（さいふ ${yen(S.money)}）</div><div class="grid">${[1000, 10000, 50000].map(v => `<button class="btn big" data-dep="${v}">${yen(v)}</button>`).join('')}<button class="btn big primary" data-dep="all">ぜんぶ</button></div>
        <div class="sec">${icon('cloudup', 16)} 引き出す</div><div class="grid">${[1000, 10000, 50000].map(v => `<button class="btn big" data-wd="${v}">${yen(v)}</button>`).join('')}<button class="btn big" data-wd="all">ぜんぶ</button></div>
        <div class="note" style="margin-top:10px">${icon('info', 16)} 銀行に預けたお金は、毎日少しずつふえます（1,000万円までに利子がつきます）。いつでも引き出せます</div>`;
      bind(b, '[data-dep]', (el) => { const v = el.dataset.dep === 'all' ? S.money : +el.dataset.dep; if (!H.deposit(v)) return toast('お金が足りません', 'bad', 'warn'); toast(`${yen(Math.floor(v))} を預けました`, 'good', 'bank'); re(); });
      bind(b, '[data-wd]', (el) => { const v = el.dataset.wd === 'all' ? H.bank().bal : +el.dataset.wd; if (!H.withdraw(v)) return toast('預金が足りません', 'bad', 'warn'); toast(`${yen(Math.floor(v))} を引き出しました`, 'good', 'bank'); re(); });
    } else {
      const own = H.lands();
      b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} 土地のねだんは毎日かわります。安いときに買って、高いときに売ろう（売るときは手数料5%）</div>` + H.LANDS.map((L, k) => {
        if (!L) return ''; const p = H.landPrice(k), y = H.landPrice(k, GM.dateOf().day - 1), r = own[k], diff = p - y;
        return `<div class="li">${icon('map', 26)}<div class="grow"><b>${esc(L.n)}</b><small>${esc(L.isl)}　いま ${yen(p)}　<span style="color:${diff >= 0 ? '#5adf7a' : '#ff7a6a'}">${diff >= 0 ? '+' : ''}${diff.toLocaleString()}</span>${r ? `　買った値段 ${yen(r.paid)}` : ''}</small></div>
          <button class="btn" data-ln="${k}">${icon('nav', 14)}</button>${r ? `<button class="btn primary" data-sl="${k}">売る</button>` : `<button class="btn" data-by="${k}">買う</button>`}</div>`;
      }).join('');
      bind(b, '[data-by]', (el) => { if (!H.buyLand(+el.dataset.by)) return toast('お金が足りません', 'bad', 'warn'); toast('土地を買いました', 'good', 'map'); re(); });
      bind(b, '[data-sl]', (el) => { const k = +el.dataset.sl, L = H.LANDS[k]; dialog('土地を売る', `${L.n}を ${yen(Math.round(H.landPrice(k) * 0.95))} で売りますか？`, [['売る', () => { const g = H.sellLand(k); toast(g >= 0 ? `${yen(g)} のもうけ！` : `${yen(-g)} のそん…`, g >= 0 ? 'good' : '', 'yen'); re(); }], ['やめる', null]]); });
      bind(b, '[data-ln]', (el) => { const L = H.LANDS[+el.dataset.ln]; api.setNav(L.x, L.z, L.n); closeAll(); toast(`${L.n}にナビをセットしました`, '', 'nav'); });
    }
  } });
}
// ---------- ふくびき ----------
function openFuku() {
  if (!PR.feat('fuku')) return toast('ふくびきは設定でオフになっています', '', 'ticket');
  let spinning = false;
  openPanel({ title: 'ふくびき', icon: 'ticket', color: '#e8a020', render(b, t, re) {
    const left = H.fukuLeft();
    b.innerHTML = `<div class="fukuWrap"><div class="garapon" id="gara"><div class="garaIn"></div></div><div class="fukuBall" id="fball"></div><div class="fukuRes" id="fres"></div>
      <button class="btn big primary" id="fgo" ${left ? '' : 'disabled'}>${icon('rotate', 18)} まわす（のこり ${left}回）</button></div>
      <div class="fukuList">${H.FUKU.map(x => `<div><span class="cuDot" style="background:${x.col};width:18px;height:18px;display:inline-block;vertical-align:middle"></span> ${x.n}：${x.money ? yen(x.money) : ITEMS[x.item].n}</div>`).join('')}</div>
      <div class="note">${icon('info', 16)} 1日1回むりょう。お店で3,000円お買い物するごとに、もう1回ひけます</div>`;
    $('fgo').onclick = () => {
      if (spinning) return; const pr = H.drawFuku(); if (!pr) return; spinning = true;
      $('gara').classList.add('spin'); AU.sfx('tick');
      let k = 0; const iv = setInterval(() => { AU.sfx(k++ % 2 ? 'tick' : 'tock'); if (k > 12) clearInterval(iv); }, 110);
      setTimeout(() => { $('gara')?.classList.remove('spin'); const bl = $('fball'); if (!bl) { spinning = false; return; } bl.style.background = pr.col; bl.classList.add('show'); AU.sfx(pr.k === 'white' ? 'coin' : 'fanfare');
        $('fres').innerHTML = `<b>${pr.n}！</b> ${pr.money ? yen(pr.money) : ITEMS[pr.item].n + ' をもらった'}`; setTimeout(() => { spinning = false; if ($('fgo')) re(); }, 1800); }, 1500);
    };
  } });
}
// ---------- しゅみ ----------
const ART_COLS = ['#1a1a1e', '#ffffff', '#e8402a', '#ff8a2a', '#f2c21d', '#4ac05a', '#2a8ad8', '#7a4ad8', '#f28ab8', '#8a5a3a'];
function openHobby(tab) {
  openPanel({ title: 'しゅみ', icon: 'palette', color: '#d84a8a', tabs: [['lv', 'レベル', 'star'], ['art', 'おえかき', 'palette'], ['garden', 'ガーデニング', 'flower'], ['piano', 'ピアノ', 'music']], tab, render(b, t, re) {
    if (t === 'lv') {
      b.innerHTML = H.HOBBIES.map(h => { const l = H.hLevel(h.id); return `<div class="li">${icon(h.ic, 26)}<div class="grow"><b>${h.n}　Lv.${l}${l >= 10 ? '（MAX）' : ''}</b><div class="prog"><i style="width:${Math.round(H.hProg(h.id) * 100)}%"></i></div><small>${esc(h.perk(l))}</small></div></div>`; }).join('') + `<div class="note">${icon('info', 16)} 料理を作る・畑でしゅうかく・ピアノをひく・絵をかく・花を育てると、それぞれのレベルが上がります</div>`;
    } else if (t === 'art') {
      b.innerHTML = `<div class="artBar">${ART_COLS.map((c, i) => `<button class="artCol ${i ? '' : 'on'}" data-c="${c}" style="background:${c}"></button>`).join('')}<button class="btn" data-sz="3">細</button><button class="btn" data-sz="8">中</button><button class="btn" data-sz="18">太</button><button class="btn" id="aClr">${icon('trash', 16)}</button></div>
        <canvas id="artCv" width="640" height="400" class="artCv"></canvas><button class="btn big primary" id="aDone" style="width:100%;margin-top:8px">${icon('check', 18)} かんせい（アルバムに保存して、絵がもらえる）</button>`;
      const cv = $('artCv'), g = cv.getContext('2d'); g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 640, 400); g.lineCap = g.lineJoin = 'round';
      let col = ART_COLS[0], sz = 8, down = false, last = null, strokes = 0, segs = 0;
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 640 / r.width, (e.clientY - r.top) * 400 / r.height]; };
      cv.onpointerdown = (e) => { down = true; last = pos(e); strokes++; cv.setPointerCapture(e.pointerId); g.fillStyle = col; g.beginPath(); g.arc(last[0], last[1], sz / 2, 0, 7); g.fill(); };
      cv.onpointermove = (e) => { if (!down) return; const p = pos(e); g.strokeStyle = col; g.lineWidth = sz; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; if (++segs % 12 === 0) strokes++; };
      cv.onpointerup = cv.onpointercancel = () => { down = false; };
      bind(b, '[data-c]', (el) => { col = el.dataset.c; b.querySelectorAll('.artCol').forEach(x => x.classList.toggle('on', x === el)); });
      bind(b, '[data-sz]', (el) => { sz = +el.dataset.sz; });
      $('aClr').onclick = () => { g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 640, 400); strokes = 0; segs = 0; };
      $('aDone').onclick = () => {
        const id = H.finishArt(strokes); if (!id) return toast('もうちょっと描いてみよう', '', 'palette');
        const d = GM.dateOf(); SV.addPhoto(cv.toDataURL('image/jpeg', 0.85), { place: 'おえかき', date: `${d.mo}/${d.d} ${GM.fmtTime(d.h, d.mi)}` });
        AU.sfx('fanfare'); toast(`「${ITEMS[id].n}」ができた！アルバムにも保存しました`, 'good', 'palette'); re();
      };
    } else if (t === 'garden') {
      const gd = H.garden(), day = GM.dateOf().day, FC = Object.fromEntries(H.FLOWERS.map(([id, c]) => [id, '#' + c.toString(16).padStart(6, '0')]));
      b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} 家の植木ばちで花を育てよう。花のたね（ホームセンター ${yen(120)}）を植えて、毎日水をあげると3日でさきます。（たね ${S.inv.seed_flower || 0}こ）</div>
        <div class="potGrid">${gd.map((p, i) => {
          const fc = p && p.f ? (p.f === 'fl_rainbow' ? 'conic-gradient(#ff5a5a,#ffd21a,#4ad86a,#3a9aff,#b04aff,#ff5a5a)' : FC[p.f]) : '';
          const vis = !p ? '' : p.g >= 3 ? `<div class="potFl" style="background:${fc}"></div><div class="potStem" style="height:46px"></div>` : `<div class="potStem" style="height:${8 + p.g * 14}px"></div>${p.g ? '<div class="potLeaf"></div>' : ''}`;
          const st = !p ? 'あいてる' : p.g >= 3 ? ITEMS[p.f].n + ' がさいた！' : `${p.g}/3　${p.w === day ? '水やりずみ' : '水がほしい'}`;
          const btn = !p ? `<button class="btn" data-pl="${i}">${icon('seed', 14)} 植える</button>` : p.g >= 3 ? `<button class="btn primary" data-pk="${i}">${icon('hand', 14)} つむ</button>` : `<button class="btn ${p.w === day ? '' : 'primary'}" data-wt="${i}">${icon('drop', 14)} 水やり</button>`;
          return `<div class="pot"><div class="potArea">${vis}<div class="potBody"></div></div><small>${st}</small>${btn}</div>`;
        }).join('')}</div>`;
      bind(b, '[data-pl]', (el) => { if (!H.plant(+el.dataset.pl)) return toast('花のたねがありません（ホームセンターで買えます）', 'bad', 'seed'); re(); });
      bind(b, '[data-wt]', (el) => { const r = H.water(+el.dataset.wt); if (r === 'done') toast('今日はもう水をあげたよ', '', 'drop'); re(); });
      bind(b, '[data-pk]', (el) => { const id = H.pick(+el.dataset.pk); if (id) { AU.sfx('catch'); toast(`${ITEMS[id].n} をつんだ！`, 'good', 'flower'); } re(); });
    } else {
      b.innerHTML = `<div class="empty">${icon('music', 40)}ピアノをひくと、しゅみ「ピアノ」のレベルが上がります<button class="btn big primary" id="hpi" style="margin-top:12px">${icon('music', 18)} けんばんをひらく</button></div>`;
      $('hpi').onclick = () => openPiano();
    }
  } });
}
// ---------- マイショップ ----------
export function openMyShop(remote) {
  const sh = H.shop();
  if (!sh.open) {
    if (remote) return toast('キャンプ場の屋台で、お店を開けます（30,000円）', '', 'store');
    dialog('お店のあきスペース', `ここで自分のお店を開けます（${yen(H.SHOP_PRICE)}）。持ちものをならべておくと、9時〜20時にお客さんが買っていきます`, [['お店を開く', () => { if (!H.openShop()) return toast('お金が足りません', 'bad', 'warn'); toast(`「${H.shop().name}」を開店しました！`, 'good', 'store'); setTimeout(() => openMyShop(), 300); }], ['やめる', null]]);
    return;
  }
  openPanel({ title: sh.name, icon: 'store', color: '#e8402a', tabs: [['shelf', 'たな', 'store'], ['add', 'ならべる', 'plus']], render(b, t, re) {
    if (t === 'shelf') {
      b.innerHTML = `<div class="bankCard"><small>レジの売上</small><b>${yen(sh.till)}</b><small>これまでに ${sh.sold}こ売れた　・　たな ${sh.slots.length}/${H.shopSlots()}（25こ売れるごとにふえる）</small><button class="btn primary" id="msCol" style="margin-top:8px">${icon('yen', 16)} 売上をうけとる</button></div>`
        + (sh.slots.length ? sh.slots.map((sl, i) => `<div class="li">${icon(ITEMS[sl.id].ic || 'box', 24)}<div class="grow"><b>${esc(ITEMS[sl.id].n)} ×${sl.n}</b><small>${yen(sl.price)}（めやす ${yen(H.baseValue(sl.id))}）　売れやすさ ${Math.round(H.buyChance(sl) * 100)}%</small></div><button class="btn" data-pd="${i}">${icon('minus', 14)}</button><button class="btn" data-pu="${i}">${icon('plus', 14)}</button><button class="btn" data-un="${i}">もどす</button></div>`).join('') : `<div class="empty">${icon('store', 36)}たなが空っぽです<div class="note">「ならべる」から持ちものをならべよう</div></div>`)
        + `<div class="note">${icon('info', 16)} 9時〜20時の間、1時間ごとにお客さんが来ます。安くするほど売れやすく、高くすると売れにくくなります${remote ? '。屋台から遠くても管理できます' : ''}</div>`;
      $('msCol').onclick = () => { const v = H.collect(); if (v) toast(`${yen(v)} うけとりました`, 'good', 'yen'); re(); };
      bind(b, '[data-pd]', (el) => { const sl = sh.slots[+el.dataset.pd]; sl.price = Math.max(10, Math.round(sl.price * 0.9 / 10) * 10); re(); });
      bind(b, '[data-pu]', (el) => { const sl = sh.slots[+el.dataset.pu]; sl.price = Math.round(sl.price * 1.1 / 10) * 10 + 10; re(); });
      bind(b, '[data-un]', (el) => { H.unstock(+el.dataset.un); re(); });
    } else {
      const ids = Object.keys(S.inv).filter(id => S.inv[id] > 0 && H.canStock(id));
      b.innerHTML = ids.length ? ids.map(id => `<div class="li">${icon(ITEMS[id].ic || 'box', 24)}<div class="grow"><b>${esc(ITEMS[id].n)}</b><small>${S.inv[id]}こ持ってる　めやす ${yen(H.baseValue(id))}</small></div><button class="btn" data-a1="${id}">1こ</button><button class="btn primary" data-aa="${id}">ぜんぶ</button></div>`).join('') : `<div class="empty">${icon('box', 36)}ならべられる持ちものがありません</div>`;
      const put = (id, n) => { const r = H.stock(id, n, H.baseValue(id)); if (r === 'full') return toast('たながいっぱいです', 'bad', 'warn'); if (r) { AU.sfx('buy'); toast(`${ITEMS[id].n} をならべました`, 'good', 'store'); } re(); };
      bind(b, '[data-a1]', (el) => put(el.dataset.a1, 1));
      bind(b, '[data-aa]', (el) => put(el.dataset.aa, S.inv[el.dataset.aa]));
    }
  } });
}

// ---------- なぞとみんな ----------
export function showSecret(s) { AU.sfx('fanfare'); dialog('かくしスポット発見！', `「${s.n}」を見つけた！\nごほうび ${yen(s.id === 'cave' ? 3000 : 5000)}`, [['やったね', null]]); }
export function showPray(r) {
  if (r.again) return dialog('山の上の神社', '今日はもうお参りしたよ。またあした来てね', [['とじる', null]]);
  const msg = { 大吉: 'すごい！ いいことがいっぱいありそう。ふくびき券を1まいもらった', 中吉: 'いい1日になりそう', 小吉: 'ちいさな幸せが見つかるかも', 吉: 'おだやかな1日になりそう', 末吉: 'あとからいいことがあるかも', 凶: 'きょうは気をつけてね。でも気分はすっきり！' }[r.kuji];
  dialog('おみくじ', `${r.kuji}\n${msg}\n（お参りして気分が上がった）`, [['ありがとう', null]]);
}
export function showCave(k) {
  if (k === 'chest') dialog('宝箱', `宝箱の中には ${yen(20000)} と光る石が2こ入っていた！`, [['やったね', null]]);
  else if (k === 'crys') toast('光る石をひろった（売ると1,500円）', 'good', 'sparkle');
  else toast('宝箱はもうからっぽ', '', 'box');
}
export function showHut(first) {
  dialog('森のひみつの家', first ? 'コンコン…「おや、よくここを見つけたね。ごほうびに、これをあげよう」\nなぞの住人から宝の地図と5,000円をもらった！' : 'だれもいないみたい…。テーブルの上に「また来てね」と書いたメモがある', [['とじる', null]]);
}
export function showTreasure(m) { if (m == null) return; dialog('宝物を見つけた！', `ほってみると、宝箱が出てきた！ ${yen(m)}${S.inv.crystal ? '' : ''}`, [['やったね', null]]); }
function openTreasureMap() {
  const t = MY.treasure();
  if (!t.active) return toast('この地図の宝物は、もうほり出したみたい', '', 'map');
  openPanel({ title: '宝の地図', icon: 'map', color: '#a8783a', render(b) {
    b.innerHTML = `<canvas id="tmCv" width="560" height="380" class="tmCv"></canvas><div class="note">${icon('info', 16)} ${esc(t.isl || '')}のどこか。×じるしの場所に行くと「ほる」ボタンが出ます</div>`;
    const cv = $('tmCv'), g = cv.getContext('2d');
    drawMap(g, t.x + (((t.x * 7) % 90) - 45), t.z + (((t.z * 3) % 70) - 35), 0.55, 560, 380, 0, { labels: false });
    g.fillStyle = 'rgba(200,160,90,0.45)'; g.fillRect(0, 0, 560, 380);
    const ox = 280 - (((t.x * 7) % 90) - 45) * 0.55, oy = 190 - (((t.z * 3) % 70) - 35) * 0.55;
    g.strokeStyle = '#c82a1a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(ox - 14, oy - 14); g.lineTo(ox + 14, oy + 14); g.moveTo(ox + 14, oy - 14); g.lineTo(ox - 14, oy + 14); g.stroke();
  } });
}
function rankTable(list, val, me) { return list.length ? `<div class="list">${list.map((p, i) => `<div class="li ${p.uid === me ? 'meRow' : ''}"><b class="rk">${i + 1}</b><div class="grow"><b>${esc(p.name || '？')}</b></div><b>${val(p)}</b></div>`).join('')}</div>` : `<div class="empty">${icon('trophy', 30)}まだだれもいません</div>`; }
function openMinna(tab) {
  openPanel({ title: 'なぞとみんな', icon: 'search', color: '#5a4ad8', tabs: [['odai', 'おだい', 'camera'], ['secret', 'かくし', 'search'], ['coop', '協力', 'users'], ['rank', 'ランキング', 'trophy'], ['contest', '家コンテスト', 'house']], tab, render(b, t, re) {
    if (t === 'odai') {
      const o = MY.odaiToday(), done = MY.odaiDone();
      b.innerHTML = `<div class="bankCard"><small>今日の写真のおだい</small><b>${esc(o.n)}</b><small>${esc(o.hint)}　・　ごほうび ${yen(1500)}</small></div>${done ? `<div class="note">${icon('check', 16)} 今日のおだいはクリアしました！ あしたも新しいおだいが出ます</div>` : `<div class="note">${icon('info', 16)} カメラアプリで写真をとると、おだいに合っているか自動でチェックします</div><button class="btn big primary" id="odCam" style="width:100%;margin-top:8px">${icon('camera', 18)} カメラをひらく</button>`}`;
      if ($('odCam')) $('odCam').onclick = () => { closeAll(); openApp('camera'); };
    } else if (t === 'secret') {
      const f = MY.found(), tr = MY.treasure();
      b.innerHTML = MY.SPOTS.map(s => `<div class="li">${icon(f[s.id] ? 'sparkle' : 'help', 26)}<div class="grow"><b>${f[s.id] ? esc(s.n) : '？？？'}</b><small>${f[s.id] ? `${esc(s.isl)}　${f[s.id]}日目に発見` : 'うわさ：' + esc(s.rumor)}</small></div>${f[s.id] && MY.entrances[s.id] ? `<button class="btn" data-sn="${s.id}">${icon('nav', 14)}</button>` : ''}</div>`).join('')
        + `<div class="sec">${icon('map', 16)} 宝の地図</div><div class="note">${tr.active ? `宝の地図を持っています（${esc(tr.isl || '')}）。もちものから「見る」で場所をたしかめよう` : '5日に1回くらい、ポストに宝の地図がとどきます'}　・　これまでに見つけた宝物 ${tr.n || 0}こ</div>`
        + (tr.active ? `<button class="btn big primary" id="tmOpen" style="width:100%">${icon('map', 18)} 宝の地図を見る</button>` : '');
      bind(b, '[data-sn]', (el) => { const e = MY.entrances[el.dataset.sn]; api.setNav(e.x, e.z, MY.SPOTS.find(s => s.id === el.dataset.sn).n); closeAll(); });
      if ($('tmOpen')) $('tmOpen').onclick = () => openTreasureMap();
    } else if (t === 'coop') {
      const c = MY.coop(), m = MY.coopNow(), wk = MY.weekOf();
      b.innerHTML = `<div class="empty">${icon('users', 30)}読みこみ中…</div>`;
      const show = (ps) => {
        const rows = [{ name: 'あなた', n: c.n }, ...ps.filter(p => p.cw === wk).map(p => ({ name: p.name, n: p.cn || 0 }))], tot = rows.reduce((a, r) => a + r.n, 0);
        b.innerHTML = `<div class="bankCard"><small>今週の協力ミッション</small><b>${esc(m.n)}</b><div class="prog" style="width:100%"><i style="width:${Math.min(100, tot / m.goal * 100)}%"></i></div><small>みんなで ${tot} / ${m.goal}${m.unit}　・　達成すると ${yen(8000)}</small></div>`
          + `<div class="list">${rows.map(r => `<div class="li">${icon('user', 22)}<div class="grow"><b>${esc(r.name)}</b></div><b>${r.n}${m.unit}</b></div>`).join('')}</div>`
          + (c.claimed ? `<div class="note">${icon('check', 16)} 今週のごほうびはもらいました</div>` : tot >= m.goal && rows.length > 1 ? `<button class="btn big primary" id="cpGet" style="width:100%">${icon('gift', 18)} ごほうびをもらう</button>` : `<div class="note">${icon('info', 16)} フレンドといっしょに目標をめざそう。フレンドの記録は、セーブ（クラウド）のときに反映されます${S.friends.length ? '' : '。まずはフレンドを追加してね'}</div>`);
        if ($('cpGet')) $('cpGet').onclick = () => { c.claimed = true; GM.addMoney(8000, '協力ミッション'); GM.emit('coop'); AU.sfx('fanfare'); toast('協力ミッション達成！', 'gold', 'users'); re(); };
      };
      if (!S.friends.length || !SV.cloud.user) show([]); else SV.getProfiles(S.friends.map(f => f.uid)).then(show).catch(() => show([]));
    } else if (t === 'rank') {
      const kinds = [['lvl', 'レベル', 'desc', p => 'Lv.' + (p.lvl || 1)], ['money', 'お金', 'desc', p => yen(p.money || 0)], ['dex', '図鑑', 'desc', p => (p.dex || 0) + '種'], ['ta_camp', 'タイムアタック', 'asc', p => D.fmtTime(p.ta_camp)], ['hs', '家の点数', 'desc', p => (p.hs || 0) + '点']];
      const cur = openMinna._rk || 'lvl', k = kinds.find(x => x[0] === cur);
      b.innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${kinds.map(x => `<button class="tab ${x[0] === cur ? 'on' : ''}" data-rk="${x[0]}">${x[1]}</button>`).join('')}</div><div id="rkBody"><div class="empty">${icon('trophy', 30)}読みこみ中…</div></div><div class="note">${icon('info', 16)} 全国のプレイヤーの上位20人です（たいアカウントでセーブすると、あなたも入ります）</div>`;
      bind(b, '[data-rk]', (el) => { openMinna._rk = el.dataset.rk; re(); });
      SV.topProfiles(k[0], k[2]).then(list => { if ($('rkBody')) $('rkBody').innerHTML = rankTable(list, k[3], SV.myUid()); }).catch(e => { if ($('rkBody')) $('rkBody').innerHTML = `<div class="empty">${icon('warn', 30)}${esc(e.message)}</div>`; });
    } else {
      const hs = MY.houseScore(), c = MY.contest(), wk = MY.weekOf();
      b.innerHTML = `<div class="bankCard"><small>あなたの家（${esc(GM.houseDef(S.home)?.n || '')}）の点数</small><b>${hs.total}点</b><small>金賞 85点〜（${yen(20000)}）・銀賞 65点〜（${yen(8000)}）・銅賞 45点〜（${yen(3000)}）</small></div>`
        + (hs.parts ? Object.entries(hs.parts).map(([k, v]) => `<div class="li"><div class="grow"><b>${k}</b></div><b>${Math.round(v)}</b></div>`).join('') : '')
        + (c.week === wk ? `<div class="note">${icon('check', 16)} 今週は ${c.score}点で「${c.award}」でした。来週また出せます</div>` : `<button class="btn big primary" id="ctGo" style="width:100%;margin-top:8px">${icon('trophy', 18)} 今週のコンテストに出す</button>`)
        + `<div class="note">${icon('info', 16)} 家具の数・しゅるい・色のくみあわせ・部屋のバランス・家のりっぱさで点数がきまります（1週間に1回）</div>`;
      if ($('ctGo')) $('ctGo').onclick = () => { if (S.home === 'tent') return toast('テントではコンテストに出られません。家を買おう', '', 'tent'); const r = MY.enterContest(); if (r) { AU.sfx('fanfare'); dialog('家コンテストの結果', `${r.sc}点で「${r.award[0]}」！ ごほうび ${yen(r.award[1])}`, [['やったね', null]]); } re(); };
    }
  } });
}

// ---------- 便利機能 ----------
const SC_APPS = ['map', 'warp', 'nav', 'shop', 'camera', 'car', 'goals', 'minna', 'notice', 'bag', 'music', 'timer'];
export function renderShortcuts() {
  const box = document.querySelector('.hud-tr'); if (!box) return;
  let bar = $('scBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'scBar'; box.prepend(bar); }
  const L = (S && S.settings && S.settings.shortcuts) || [];
  bar.innerHTML = L.map(k => { const a = APPS.find(x => x[0] === k); return a ? `<button class="rbtn sc" data-sk="${k}" title="${a[1]}" style="color:${a[3]}">${icon(a[2], 22)}</button>` : ''; }).join('');
  bar.querySelectorAll('[data-sk]').forEach(el => el.onclick = () => { AU.sfx('click'); const k = el.dataset.sk; if (k === 'map') openMap(); else openApp(k); });
}
export function showAlarm(a) { dialog('アラーム', `${String(a.h).padStart(2, '0')}:${String(a.m).padStart(2, '0')} になりました${a.n ? `\n「${a.n}」` : ''}`, [['とめる', null]]); }
// ---------- 脱出：中にいたら外へ。外なら半径500m（直径1km）の好きな場所へ ----------
function openEscape() {
  const where = api.escapeInside();
  if (where) { closeAll(); toast(`${where}から脱出しました`, 'good', 'door'); AU.sfx('door'); return; }
  const R = 500, px = api.curVeh ? api.curVeh.x : api.P.x, pz = api.curVeh ? api.curVeh.z : api.P.z, st = { sel: null };
  openPanel({ title: '脱出', icon: 'door', color: '#e8402a', render(b) {
    b.innerHTML = `<div class="note">${icon('info', 16)} 地図をタップして、行きたい場所をえらんでね（いまいる場所から 500m 以内・直径1km）。お店や家の中で使うと、すぐ外に出られます。</div>
      <div id="escWrap" style="position:relative;width:100%;aspect-ratio:1/1;max-height:62vh;margin:8px auto;border-radius:14px;overflow:hidden"><canvas id="escCv" style="width:100%;height:100%;touch-action:none"></canvas></div>
      <div style="display:flex;gap:8px;align-items:center"><div class="grow" id="escInfo" style="flex:1">場所をえらんでください</div><button class="btn primary big" id="escGo" disabled>${icon('door', 20)} ここへ行く</button></div>`;
    const cv = $('escCv'), wrap = $('escWrap'), ctx = cv.getContext('2d');
    let W0 = 0, scale = 1;
    const draw = () => {
      const r = wrap.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio); W0 = Math.min(r.width, r.height);
      cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = W0 / (R * 2 * 1.08);
      const RR = Math.hypot(r.width, r.height) / 2 / scale, facs = G.facilitiesIn(G.blockOf(px - RR), G.blockOf(pz - RR), G.blockOf(px + RR), G.blockOf(pz + RR));
      const marks = [[px, pz, '#ff9f2d', 'circle', 9, 'いまここ']]; if (st.sel) marks.push([st.sel[0], st.sel[1], '#ff3a6a', 'pin', 12, '脱出先']);
      drawMap(ctx, px, pz, scale, r.width, r.height, 0, { facilities: facs, marks, labels: true });
      // 500m の円の外を暗く
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.rect(0, 0, r.width, r.height); ctx.arc(r.width / 2, r.height / 2, R * scale, 0, Math.PI * 2, true); ctx.fill('evenodd');
      ctx.strokeStyle = '#ff9f2d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.width / 2, r.height / 2, R * scale, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    };
    requestAnimationFrame(draw);
    cv.onpointerdown = (e) => {
      const r = cv.getBoundingClientRect(), x = px + (e.clientX - r.left - r.width / 2) / scale, z = pz + (e.clientY - r.top - r.height / 2) / scale, d = Math.hypot(x - px, z - pz);
      if (d > R) { toast('500m より遠くには行けません', 'bad', 'warn'); return; }
      st.sel = [x, z]; $('escInfo').innerHTML = `<b>${esc(G.areaName(x, z))}</b><br><small>ここから ${Math.round(d)}m</small>`; $('escGo').disabled = false; draw(); AU.sfx('click');
    };
    $('escGo').onclick = () => { if (!st.sel) return; if (api.escapeTo(st.sel[0], st.sel[1])) closeAll(); };
  } });
}
function openWarp() {
  const fee = GA.warpFee(CV.WARP_FEE);
  openPanel({ title: 'ワープ', icon: 'sparkle', color: '#7a4ad8', tabs: [['home', '家・のりば', 'house'], ['pin', 'ピン', 'pin'], ['recent', '最近', 'clock'], ['spot', '名所', 'flag']], render(b, t, re) {
    let list = [];
    if (t === 'home') {
      for (const hid of S.houses) { const l = G.HOUSE_LOTS[hid]; if (l) list.push([hid === 'tent' ? 'テント（キャンプ場）' : GM.houseDef(hid).n, l.doorX + (l.face === 'E' ? 2 : l.face === 'W' ? -2 : 0), l.doorZ + (l.face === 'S' ? 2 : l.face === 'N' ? -2 : 0), 0, 'house']); }
      for (const r of D.RIDES) { const s = D.rideSpots[r.id]; if (s) list.push([r.n + 'のりば', s.x, s.z, fee, r.ic]); }
      if (H.STALL.px) list.push(['マイショップの屋台', H.STALL.px, H.STALL.pz, fee, 'store']);
    } else if (t === 'pin') list = CV.pins().map((p, i) => [p.n, p.x, p.z, fee, 'pin', i]);
    else if (t === 'recent') list = CV.recent().map(r => [r.n, r.x, r.z, fee, 'clock']);
    else { const st = S.stamps || {}; for (const s of D.stampSpots) if (st[s.id]) list.push([s.n + '（' + s.isl + '）', s.x, s.z, fee, s.ic]); const f = MY.found(); for (const [id, e] of Object.entries(MY.entrances)) if (f[id]) list.push([MY.SPOTS.find(q => q.id === id).n + 'の入口', e.x, e.z, fee, 'search']); }
    b.innerHTML = `<div class="note" style="margin-bottom:10px">${icon('info', 16)} えらんだ場所にすぐ行けます。自分の家へは無料、ほかは ${yen(fee)}。車に乗っていると車ごとワープします</div>`
      + (list.length ? list.map((x, i) => `<div class="li">${icon(x[4], 24)}<div class="grow"><b>${esc(x[0])}</b><small>${esc(G.areaName(x[1], x[2]))}　${(Math.hypot(x[1] - api.P.x, x[2] - api.P.z) / 1000).toFixed(1)}km</small></div>${t === 'pin' ? `<button class="btn small" data-pd="${x[5]}">${icon('trash', 14)}</button>` : ''}<button class="btn small" data-wn="${i}">${icon('route', 14)}</button><button class="btn small primary" data-wp="${i}">${x[3] ? yen(x[3]) : '無料'}</button></div>`).join('')
        : `<div class="empty">${icon(t === 'pin' ? 'pin' : 'map', 36)}${t === 'pin' ? 'マップで場所をえらんで「ピン」をおすと、ここに出ます' : t === 'recent' ? 'まだどこにも行っていません' : 'スタンプやかくしスポットを見つけると、ここに出ます'}</div>`);
    bind(b, '[data-wp]', (el) => { const x = list[+el.dataset.wp]; closeAll(); api.warpTo(x[1], x[2], x[0], x[3]); });
    bind(b, '[data-wn]', (el) => { const x = list[+el.dataset.wn]; api.setNav(x[1], x[2], x[0]); closeAll(); toast(`${x[0]}にナビをセットしました`, '', 'nav'); });
    bind(b, '[data-pd]', (el) => { CV.removePin(+el.dataset.pd); re(); });
  } });
}
function openNotice() {
  openPanel({ title: 'おしらせ', icon: 'bell', color: '#d8802a', render(b, t, re) {
    b.innerHTML = CV.notes.length ? `<div class="list">${CV.notes.map(n => `<div class="li ${n.type === 'bad' ? 'ntBad' : n.type === 'gold' ? 'ntGold' : ''}">${icon(n.ic || 'info', 20)}<div class="grow"><div>${esc(n.msg)}${n.n > 1 ? ` <small>×${n.n}</small>` : ''}</div><small>${n.t}</small></div></div>`).join('')}</div><button class="btn" id="ntClr" style="margin-top:8px">${icon('trash', 14)} ぜんぶ消す</button>` : `<div class="empty">${icon('bell', 36)}おしらせはありません</div>`;
    if ($('ntClr')) $('ntClr').onclick = () => { CV.notes.length = 0; re(); };
  } });
}
function openGuide() {
  openPanel({ title: 'はじめてガイド', icon: 'check', color: '#2fa85a', render(b, t, re) {
    const g = CV.guide(), n = Object.keys(g.done).length;
    b.innerHTML = `<div class="bankCard"><small>はじめての人のための10ステップ</small><b>${n} / ${CV.GUIDE.length}</b><small>1つクリアで ${yen(300)}、ぜんぶで ${yen(5000)}${g.finished ? '（ぜんぶクリア！）' : ''}</small></div>` + CV.GUIDE.map((s, i) => `<div class="li ${g.done[s.id] ? 'lvok' : ''}">${icon(g.done[s.id] ? 'check' : 'target', 22)}<div class="grow"><b>${i + 1}. ${esc(s.n)}</b><small>${esc(s.hint)}</small></div>${g.done[s.id] ? '<b style="color:#5adf7a">OK</b>' : ''}</div>`).join('') + `<div class="note">${icon('info', 16)} 画面左上の目標の上にも、つぎにやることが出ます（設定の「機能」でオフにできます）</div>`;
  } });
}
function openStorage() {
  const st = S.storage ||= {};
  openPanel({ title: '家の倉庫', icon: 'box', color: '#9a7a5a', tabs: [['in', 'しまう', 'download'], ['out', 'とりだす', 'cloudup']], render(b, t, re) {
    const src = t === 'in' ? S.inv : st, ids = Object.keys(src).filter(id => ITEMS[id] && src[id] > 0 && !(t === 'in' && ['fishing_set', 'umbrella', 'origami'].includes(id)));
    b.innerHTML = `<div class="note" style="margin-bottom:8px">${icon('info', 16)} バッグがいっぱいのときは、家の倉庫にしまっておけます（倉庫に入れたものは家の中でだけ取り出せます）</div>` + (ids.length ? ids.map(id => `<div class="li">${icon(ITEMS[id].ic || 'box', 24)}<div class="grow"><b>${esc(ITEMS[id].n)}</b><small>${src[id]}こ</small></div><button class="btn small" data-s1="${id}">1こ</button><button class="btn small primary" data-sa="${id}">ぜんぶ</button></div>`).join('') : `<div class="empty">${icon('box', 36)}${t === 'in' ? 'しまえるものがありません' : '倉庫はからっぽです'}</div>`);
    const mv = (id, n) => { if (t === 'in') { if (!GM.take(id, n)) return; st[id] = (st[id] || 0) + n; } else { st[id] -= n; if (st[id] <= 0) delete st[id]; GM.give(id, n); } AU.sfx('click'); re(); };
    bind(b, '[data-s1]', (el) => mv(el.dataset.s1, 1));
    bind(b, '[data-sa]', (el) => mv(el.dataset.sa, src[el.dataset.sa]));
  } });
}
function openSaveMenu() {
  openPanel({ title: 'セーブ', icon: 'cloudup', color: '#3a6ad8', render(b, t, re) {
    b.innerHTML = `<button class="btn big primary" id="svNow" style="width:100%">${icon('cloudup', 20)} いまのデータをセーブ${SV.cloud.user ? '（たいアカウント）' : ''}</button>
      <div class="sec">${icon('layers', 16)} セーブ枠（この端末の中）</div>${[1, 2, 3].map(i => { const s = CV.slotInfo(i); return `<div class="li">${icon('box', 24)}<div class="grow"><b>枠 ${i}</b><small>${s ? `${esc(s.name || '')}　${s.day}日目　${yen(s.money || 0)}　${s.at ? new Date(s.at).toLocaleString('ja-JP') : ''}` : 'からっぽ'}</small></div><button class="btn small primary" data-ss="${i}">保存</button>${s ? `<button class="btn small" data-sl="${i}">読みこむ</button>` : ''}</div>`; }).join('')}
      <div class="note">${icon('info', 16)} 枠に保存しておくと、あとでその時点にもどれます。バックアップの書き出し・読みこみは「設定 → データ」からできます</div>`;
    $('svNow').onclick = () => { api.saveNow(); };
    bind(b, '[data-ss]', (el) => { const i = +el.dataset.ss, go = () => { if (CV.saveSlot(i, api.collectSave())) { toast(`枠 ${i} に保存しました`, 'good', 'check'); AU.sfx('buy'); } else toast('保存できませんでした（容量がいっぱいかも）', 'bad', 'warn'); re(); }; if (CV.slotInfo(i)) dialog('セーブ枠', `枠 ${i} に上書きしますか？`, [['上書き', go], ['やめる', null]]); else go(); });
    bind(b, '[data-sl]', (el) => { const i = +el.dataset.sl; dialog('セーブ枠', `枠 ${i} のデータを読みこみますか？（いまのデータは、先にセーブしておくと安心です）`, [['読みこむ', () => { const d = CV.loadSlot(i); if (!d) return; delete d._slotAt; SV.saveLocal(d); closeAll(); api.toTitle(); toast('読みこみました。「つづきから」で遊べます', 'good', 'check'); }], ['やめる', null]]); });
  } });
}

// =====================================================================
// あたらしい建物の中
// =====================================================================
const dayKey = (k) => { const d = GM.dateOf().day, o = S.placeDay ||= {}; return [o[k] === d, () => { o[k] = d; }]; };
const statUp = (o) => { const s = S.stats; for (const [k, v] of Object.entries(o)) s[k] = Math.max(0, Math.min(100, (s[k] ?? 0) + v)); };
const nearestOf = (kind) => G.nearestFacilities(api.P.x, api.P.z, f => f.kind === kind, 1, 120)[0];
Object.assign(SHOP_TABS, {
  clinic(b, f, c, re) {
    const st = S.stats;
    b.innerHTML = `<div class="bankCard"><small>けんこうチェック（無料）</small><b>気分 ${Math.round(st.mood)}%</b><small>おなか ${Math.round(st.hunger)}・ねむけ ${Math.round(st.sleep)}・清潔さ ${Math.round(st.hyg)}</small></div>
      <div class="li">${icon('pill', 26)}<div class="grow"><b>診察を受ける ${yen(3000)}</b><small>先生に見てもらうと、気分 +30・ねむけ -30・清潔さ +10（30分）</small></div><button class="btn primary" id="clGo">受ける</button></div>
      <div class="note">${icon('info', 16)} つかれたときや、気分が下がったときにどうぞ</div>`;
    $('clGo').onclick = () => { if (S.money < 3000) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-3000, '診察'); api.fastForward(30); statUp({ mood: 30, sleep: -30, hyg: 10 }); AU.sfx('bell'); GM.emit('clinic'); toast('診察が終わりました。すっきり！', 'good', 'pill'); re(); };
  },
  postoffice(b, f, c, re) {
    if (GM.dateOf().mo === 12) setTimeout(() => { if (b.querySelector('#ngBtn')) return; const d = document.createElement('div'); d.className = 'li'; d.style.border = '2px solid #e8402a'; d.innerHTML = `${icon('mail', 26)}<div class="grow"><b>年賀状を出す（1まい ${yen(85)}）</b><small>仲よしの人に出すと、1月1日にお返事の年賀状がとどきます（お年玉くじつき）</small></div><button class="btn primary" id="ngBtn">書く</button>`; b.prepend(d); $('ngBtn').onclick = () => openNenga(); }, 0);
    const got = ['kitte_1', 'kitte_2', 'kitte_3', 'kitte_4', 'kitte_5'].filter(id => S.inv[id] || (S.kitteSeen || {})[id]);
    b.innerHTML = `<div class="li">${icon('mail', 26)}<div class="grow"><b>手紙・プレゼントを送る</b><small>フレンドに手紙やアイテムを送れます（たいアカウント）</small></div><button class="btn primary" id="poSend">送る</button></div>
      <div class="li">${icon('mail', 26)}<div class="grow"><b>切手コレクション ${got.length} / 5</b><small>「買う」タブで切手が買えます。ぜんぶ集めると記念品</small></div></div>
      ${got.length >= 5 && !S.kitteDone ? `<button class="btn big primary" id="kitteDone" style="width:100%">${icon('gift', 18)} 記念品をもらう</button>` : ''}`;
    $('poSend').onclick = () => { closeAll(); openPost(); };
    if ($('kitteDone')) $('kitteDone').onclick = () => { S.kitteDone = true; GM.addMoney(5000, '切手コレクション'); GM.give('flower_bouquet', 1); AU.sfx('fanfare'); toast('切手コレクション達成！ 5,000円と花束をもらった', 'gold', 'mail'); re(); };
  },
  bankdesk(b, f, c, re) {
    const bk = H.bank(), L = S.loan ||= { bal: 0 };
    b.innerHTML = `<div class="bankCard"><small>預金</small><b>${yen(bk.bal)}</b><small>さいふ ${yen(S.money)}　・　ローン残高 ${yen(L.bal)}（1日0.3%の利子）</small></div>
      <div class="sec">${icon('bank', 16)} 預金</div><div class="grid">${[10000, 50000].map(v => `<button class="btn big" data-dp="${v}">${yen(v)} 預ける</button>`).join('')}${[10000, 50000].map(v => `<button class="btn big" data-wd="${v}">${yen(v)} 引き出す</button>`).join('')}</div>
      <div class="sec">${icon('yen', 16)} ローン（お金を借りる・最大 ${yen(500000)}）</div><div class="grid">${[50000, 100000, 300000].map(v => `<button class="btn big" data-ln="${v}">${yen(v)} 借りる</button>`).join('')}<button class="btn big primary" id="lnPay" ${L.bal ? '' : 'disabled'}>返す</button></div>`;
    bind(b, '[data-dp]', (el) => { if (!H.deposit(+el.dataset.dp)) return toast('お金が足りません', 'bad', 'warn'); re(); });
    bind(b, '[data-wd]', (el) => { if (!H.withdraw(+el.dataset.wd)) return toast('預金が足りません', 'bad', 'warn'); re(); });
    bind(b, '[data-ln]', (el) => { const v = +el.dataset.ln; if (L.bal + v > 500000) return toast('借りられるのは50万円までです', 'bad', 'warn'); L.bal += v; GM.addMoney(v, 'ローン'); AU.sfx('coin'); toast(`${yen(v)} 借りました。早めに返そうね`, '', 'bank'); re(); });
    $('lnPay').onclick = () => { const v = Math.min(L.bal, S.money); if (v <= 0) return toast('お金が足りません', 'bad', 'warn'); L.bal -= v; GM.addMoney(-v, 'ローン返済'); AU.sfx('coin'); toast(L.bal ? `${yen(v)} 返しました（のこり ${yen(L.bal)}）` : 'ローンをぜんぶ返しました！', 'good', 'bank'); re(); };
  },
  library(b, f, c, re) {
    const [read, mark] = dayKey('lib');
    b.innerHTML = `<div class="li">${icon('book', 26)}<div class="grow"><b>本を読む（30分）</b><small>気分 +10${read ? '' : '・今日はじめてなら経験値 +30'}</small></div><button class="btn primary" id="lbRead">読む</button></div>
      <div class="li">${icon('book', 26)}<div class="grow"><b>本を借りる（無料）</b><small>家でもちものから「読む」と気分が上がります（1さつまで）</small></div><button class="btn" id="lbBorrow" ${S.inv.lib_book ? 'disabled' : ''}>${S.inv.lib_book ? '借りています' : '借りる'}</button></div>`;
    $('lbRead').onclick = () => { api.fastForward(30); statUp({ mood: 10 }); if (!read) { mark(); PR.addXp(30, '読書'); } AU.sfx('click'); toast('本を読みました。おもしろかった！', 'good', 'book'); re(); };
    $('lbBorrow').onclick = () => { GM.give('lib_book', 1); toast('本を借りました', 'good', 'book'); re(); };
  },
  salon(b, f, c, re) {
    const o = S.outfit, styles = [['short', 'ショート'], ['long', 'ロング'], ['bob', 'ボブ'], ['bun', 'おだんご'], ['twin', 'ツインテール'], ['pony', 'ポニーテール'], ['spiky', 'ツンツン']];
    const cols = [0x1a1a1a, 0x3a2a20, 0x6a4a2a, 0x9a6a3a, 0xc8a060, 0xe8d8a8, 0xd84a3a, 0xe88ab8, 0x3a6ad8, 0x6ac0a0, 0xa8a8b0, 0xf4f4f4];
    const hx = (n) => '#' + n.toString(16).padStart(6, '0');
    b.innerHTML = `<div class="sec">${icon('sparkle', 16)} 髪型（${yen(2500)}）</div><div class="cuGrid">${styles.map(([k, n]) => `<button class="cuBtn ${(o.hairStyle || 'short') === k ? 'on' : ''}" data-hs="${k}"><small>${n}</small></button>`).join('')}</div>
      <div class="sec">${icon('palette', 16)} 髪の色（${yen(2000)}）</div><div class="cuGrid">${cols.map(c2 => `<button class="cuBtn ${o.hair === c2 ? 'on' : ''}" data-hc="${c2}"><span class="cuDot" style="background:${hx(c2)}"></span></button>`).join('')}</div>`;
    const pay = (v, fn) => { if (S.money < v) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-v, '美容院'); fn(); api.rebuildPlayer(); AU.sfx('buy'); statUp({ mood: 8 }); toast('すてきになりました！', 'good', 'sparkle'); re(); };
    bind(b, '[data-hs]', (el) => { if ((o.hairStyle || 'short') !== el.dataset.hs) pay(2500, () => { o.hairStyle = el.dataset.hs; }); });
    bind(b, '[data-hc]', (el) => { if (o.hair !== +el.dataset.hc) pay(2000, () => { o.hair = +el.dataset.hc; }); });
  },
  koban(b, f, c, re) {
    const ks = [['station', '駅'], ['hospital', '病院'], ['bank', '銀行'], ['post', '郵便局'], ['conv', 'コンビニ'], ['super', 'スーパー'], ['gas', 'ガソリンスタンド'], ['hotel', 'ホテル'], ['cityhall', '市役所'], ['airport', '空港']];
    b.innerHTML = `${S.inv.lost_wallet ? `<div class="li">${icon('wallet', 26)}<div class="grow"><b>落とし物をとどける</b><small>落とし主からお礼がもらえるかも</small></div><button class="btn primary" id="kbLost">とどける</button></div>` : ''}
      <div class="sec">${icon('nav', 16)} 道を聞く（いちばん近いところにナビ）</div><div class="grid">${ks.map(([k, n]) => `<button class="btn big" data-kb="${k}">${n}</button>`).join('')}</div>
      <div class="note">${icon('info', 16)} 落とし物のさいふは、歩いているとたまに見つかります</div>`;
    if ($('kbLost')) $('kbLost').onclick = () => { GM.take('lost_wallet', 1); GM.addMoney(3000, '落とし物のお礼'); statUp({ mood: 10 }); AU.sfx('fanfare'); dialog('交番', 'おまわりさん「ありがとう！ 落とし主からお礼をあずかっています」\n3,000円もらった', [['よかった', null]]); re(); };
    bind(b, '[data-kb]', (el) => { const t = nearestOf(el.dataset.kb); if (!t) return toast('近くに見つかりませんでした', '', 'warn'); api.setNav(t.doorX, t.doorZ, t.name); closeAll(); toast(`おまわりさん「${t.name}はこっちだよ」ナビをセットしました`, 'good', 'nav'); });
  },
  cinema(b, f, c, re) {
    b.innerHTML = `<div class="li">${icon('eye', 26)}<div class="grow"><b>映画を見る ${yen(1800)}</b><small>今日の上映：「まちライフ・ストーリー」（2時間・気分 +40）</small></div><button class="btn primary" id="cnGo">チケットを買う</button></div>`;
    $('cnGo').onclick = () => { if (S.money < 1800) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-1800, '映画'); playMovie(b, () => { api.fastForward(120); statUp({ mood: 40 }); GM.emit('movie'); toast('おもしろかった！ 気分 +40', 'gold', 'eye'); re(); }); };
  },
  crane(b, f, c, re) { craneGame(b, re); },
  karaoke(b, f, c, re) { karaokeGame(b, re); },
  bowling(b, f, c, re) { bowlingGame(b, re); },
  aquarium(b, f, c, re) { aquariumView(b, re); },
  zoo(b, f, c, re) { zooView(b, re); },
  amuse(b, f, c, re) {
    b.innerHTML = `<div class="li">${icon('star', 26)}<div class="grow"><b>観覧車 ${yen(800)}</b><small>ゆっくり1周。町がよく見えるよ（気分 +20）</small></div><button class="btn primary" data-am="ferris">乗る</button></div>
      <div class="li">${icon('star', 26)}<div class="grow"><b>ジェットコースター ${yen(1200)}</b><small>スリル満点！（気分 +30）</small></div><button class="btn primary" data-am="coaster">乗る</button></div>`;
    bind(b, '[data-am]', (el) => { const k = el.dataset.am, p = k === 'ferris' ? 800 : 1200; if (S.money < p) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-p, k === 'ferris' ? '観覧車' : 'ジェットコースター'); statUp({ mood: k === 'ferris' ? 20 : 30 }); closeAll(); api.rideCustom(() => k === 'ferris' ? PL.rideFerris(f) : PL.rideCoaster(f)); });
  },
  sports(b, f, c, re) {
    b.innerHTML = `<div class="li">${icon('drop', 26)}<div class="grow"><b>プールで泳ぐ ${yen(CI.cardDisc(600))}</b><small>30分・気分 +15・清潔さ +15・おなか -10</small></div><button class="btn primary" data-sp="swim">泳ぐ</button></div>
      <div class="li">${icon('run', 26)}<div class="grow"><b>ジムでトレーニング ${yen(CI.cardDisc(800))}</b><small>45分・気分 +12・おなか -15・ねむけ +5</small></div><button class="btn primary" data-sp="gym">やる</button></div>`;
    bind(b, '[data-sp]', (el) => { const sw = el.dataset.sp === 'swim', p = CI.cardDisc(sw ? 600 : 800); if (S.money < p) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-p, sw ? 'プール' : 'ジム'); api.fastForward(sw ? 30 : 45); statUp(sw ? { mood: 15, hyg: 15, hunger: -10 } : { mood: 12, hunger: -15, sleep: 5 }); AU.sfx('splash'); GM.emit('sports'); toast(sw ? 'いっぱい泳いだ！' : 'いい汗かいた！', 'good', sw ? 'drop' : 'run'); re(); });
  },
  petadopt(b, f, c, re) {
    b.innerHTML = `<div class="li">${icon('paw', 26)}<div class="grow"><b>ペットをむかえる</b><small>${S.pet ? `いまは ${esc(S.pet.name)} といっしょにくらしています` : 'いぬ・ねこ・うさぎ など、えらんでむかえられます'}</small></div><button class="btn primary" id="paGo">ペットアプリをひらく</button></div><div class="note">${icon('info', 16)} 「買う」タブでペットのごはんとおもちゃが買えます</div>`;
    $('paGo').onclick = () => openApp('pet');
  },
  flight(b, f, c, re) {
    const fl = PL.flights(f);
    b.innerHTML = `<div class="note" style="margin-bottom:8px">${icon('info', 16)} 飛行機で、ほかの島の空港までひとっとび（${yen(CI.flightFee(PL.FLIGHT_FEE))}）。車はここに置いていきます</div>` + fl.map((a, i) => `<div class="li">${icon('wind', 26)}<div class="grow"><b>${esc(a.isl)}行き</b><small>${esc(a.f.name)}</small></div><button class="btn primary" data-fl="${i}">乗る</button></div>`).join('');
    bind(b, '[data-fl]', (el) => { const to = fl[+el.dataset.fl]; if (S.money < CI.flightFee(PL.FLIGHT_FEE)) return toast('お金が足りません', 'bad', 'warn'); closeAll(); api.rideCustom(() => PL.fly(f, to)); });
  },
  ferry(b, f, c, re) {
    const fe = PL.ferries(f);
    const car = [...api.vehicles.values()].filter(v => v.def.type !== 'bicycle').map(v => [v, Math.hypot(v.x - f.x, v.z - f.z)]).filter(x => x[1] < 90).sort((a, b2) => a[1] - b2[1])[0];
    b.innerHTML = `<div class="note" style="margin-bottom:8px">${icon('info', 16)} フェリーで島へ（${yen(PL.FERRY_FEE)}）。${car ? `近くにある「${esc(car[0].def.n)}」もいっしょに運びます` : '近く（90m以内）に車を止めておくと、車ごと運べます'}</div>` + fe.map((a, i) => `<div class="li">${icon('boat', 26)}<div class="grow"><b>${esc(a.isl)}行き</b><small>${esc(a.f.name)}</small></div><button class="btn primary" data-fe="${i}">乗る</button></div>`).join('');
    bind(b, '[data-fe]', (el) => { const to = fe[+el.dataset.fe]; if (S.money < PL.FERRY_FEE) return toast('お金が足りません', 'bad', 'warn'); closeAll(); api.rideCustom(() => PL.sail(f, to, car && car[0].uid)); });
  },
});
// ---------- 駅：券売機 ----------
// 2つの駅のあいだの近いほうの向きと駅の数
function stationHop(from, to) { const N = PL.STATIONS.length, fw = ((to - from) % N + N) % N; return fw <= N - fw ? { n: fw, dir: 1 } : { n: N - fw, dir: -1 }; }
// 駅名でさがす（ひらがな・カタカナどちらでも）
const kanaNorm = (s) => (s || '').replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/駅$/, '').toLowerCase();
function searchStations(q, limit = 12) { const k = kanaNorm(q.trim()); if (!k) return []; return PL.STATIONS.filter(s => kanaNorm(s.name).includes(k) || kanaNorm(s.isl).includes(k)).slice(0, limit); }
function stationSearchHtml(id) { return `<div class="set-row" style="margin:6px 0"><input id="${id}" type="search" placeholder="駅名でさがす（例：さくら・みなと・丘の上）" style="width:100%"></div><div class="list" id="${id}Res"></div>`; }
function bindStationSearch(id, from, onPick) {
  const inp = $(id), res = $(id + 'Res'); if (!inp) return;
  inp.oninput = () => { const r = searchStations(inp.value); res.innerHTML = r.length ? r.map(s => { const h = stationHop(from, s.idx); return `<button class="li" data-ss="${s.idx}" ${s.idx === from ? 'disabled' : ''}>${icon('ticket', 22)}<div class="grow"><b>${esc(s.name)}</b><small>${esc(s.isl)}・${s.idx === from ? 'いまいる駅' : `${h.dir > 0 ? '下り' : '上り'}で ${h.n}駅・${yen(PL.FARE * h.n)}`}</small></div></button>`; }).join('') : (inp.value.trim() ? '<div class="note">見つかりませんでした</div>' : ''); bind(res, '[data-ss]', (el) => onPick(+el.dataset.ss)); };
}
export function openTicket(f, preTo) {
  const st = PL.stationOf(f); if (!st) return;
  const N = PL.STATIONS.length, sel = { n: 1, dir: 1 };
  if (preTo != null && preTo !== st.idx) Object.assign(sel, stationHop(st.idx, preTo));
  openPanel({ title: `${st.name}　券売機`, icon: 'ticket', color: '#2a6a3a', render(b, t, re) {
    const to = PL.destOf(st.idx, sel.n, sel.dir), price = PL.FARE * sel.n;
    const list = []; for (let k = 1; k <= 8; k++) { const d = PL.destOf(st.idx, k, sel.dir); list.push(`<button class="li tkRow ${k === sel.n ? 'on' : ''}" data-k="${k}"><b class="rk">${k}</b><div class="grow"><b>${esc(d.name)}</b><small>${esc(d.isl)}</small></div><b>${yen(PL.FARE * k)}</b></button>`); }
    b.innerHTML = `<div class="tkMachine"><div class="tkScreen"><small>まちライフ鉄道（全${N}駅）　${sel.dir > 0 ? '下り' : '上り'}</small><b>${esc(to.name)}</b><small>${esc(to.isl)}　・　${sel.n}駅先</small><div class="tkPrice">${yen(price)}</div></div>
      <div class="tkRow2"><button class="btn ${sel.dir > 0 ? 'primary' : ''}" data-dir="1">下り</button><button class="btn ${sel.dir < 0 ? 'primary' : ''}" data-dir="-1">上り</button></div>
      <div class="tkRow2"><button class="btn big" data-n="-10">-10</button><button class="btn big" data-n="-1">-1</button><input id="tkN" type="number" min="1" max="${N - 1}" value="${sel.n}"><span>駅</span><button class="btn big" data-n="1">+1</button><button class="btn big" data-n="10">+10</button></div>
      <button class="btn big primary" id="tkBuy" style="width:100%">${icon('ticket', 18)} きっぷを買う（${yen(price)}）</button></div>
      <div class="sec">${icon('search', 16)} 駅をさがす</div>${stationSearchHtml('tkQ')}
      <div class="acts" style="margin:6px 0"><button class="btn" id="tkMap">${icon('route', 18)} 路線図を見る</button></div>
      <div class="sec">${icon('route', 16)} ${sel.dir > 0 ? '下り' : '上り'}の駅（タップでえらべます）</div><div class="list">${list.join('')}</div>
      <div class="note">${icon('info', 16)} 1駅 ${yen(PL.FARE)}。きっぷを買ったら、改札にきっぷを入れると、その駅まで行けます</div>`;
    const setN = (n) => { sel.n = Math.max(1, Math.min(N - 1, Math.floor(n) || 1)); re(); };
    bind(b, '[data-n]', (el) => setN(sel.n + +el.dataset.n));
    bind(b, '[data-k]', (el) => setN(+el.dataset.k));
    bind(b, '[data-dir]', (el) => { sel.dir = +el.dataset.dir; re(); });
    $('tkN').onchange = () => setN(+$('tkN').value);
    bindStationSearch('tkQ', st.idx, (to) => { Object.assign(sel, stationHop(st.idx, to)); re(); });
    $('tkMap').onclick = () => openRouteMap(f);
    $('tkBuy').onclick = () => { const d = PL.buyTicket(st.idx, sel.n, sel.dir); if (!d) return toast('お金が足りません', 'bad', 'warn'); closeAll(); toast(`${d.name}までのきっぷを買いました。改札に入れてね`, 'good', 'ticket'); };
  } });
}
// ---------- 映画 ----------
function playMovie(b, done) {
  b.innerHTML = `<canvas id="mvCv" width="640" height="360" class="artCv" style="background:#000"></canvas><div class="note" id="mvTx" style="text-align:center;min-height:24px"></div>`;
  const cv = $('mvCv'), g = cv.getContext('2d'), T0 = performance.now(), LEN = 16000;
  const lines = [[0, 'ある朝、小さな町で…'], [3500, '車に乗って、海までドライブ'], [7000, '夕やけの空に、ひとつの星'], [10500, 'みんなで見上げた夜空は'], [13500, 'いつまでもかがやいていた。　おわり']];
  AU.musicPlay && AU.musicPlay(1);
  const draw = () => {
    if (!$('mvCv')) { AU.musicStop && AU.musicStop(); return; }
    const t = performance.now() - T0, p = t / LEN;
    const sky = p < 0.4 ? `hsl(${200 - p * 100},70%,${70 - p * 40}%)` : p < 0.6 ? `hsl(${20},80%,${50 - (p - 0.4) * 100}%)` : `hsl(240,60%,${12}%)`;
    g.fillStyle = sky; g.fillRect(0, 0, 640, 360);
    if (p > 0.55) for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(k * 7 + t / 400))})`; g.fillRect((k * 97) % 640, (k * 53) % 200, 2, 2); }
    g.fillStyle = p < 0.55 ? '#ffd860' : '#f6f2e0'; g.beginPath(); g.arc(520 - p * 300, 220 - Math.sin(p * Math.PI) * 160, 28, 0, 7); g.fill();
    g.fillStyle = '#2a6aa8'; g.fillRect(0, 250, 640, 110); g.fillStyle = '#4a8a3a'; g.beginPath(); g.moveTo(0, 260); for (let x = 0; x <= 640; x += 40) g.lineTo(x, 240 - Math.sin(x / 70) * 20); g.lineTo(640, 360); g.lineTo(0, 360); g.fill();
    const cx = (t / 18) % 760 - 60; g.fillStyle = '#e84a3a'; g.fillRect(cx, 255, 60, 18); g.fillRect(cx + 12, 243, 34, 14); g.fillStyle = '#222'; g.beginPath(); g.arc(cx + 14, 274, 7, 0, 7); g.arc(cx + 46, 274, 7, 0, 7); g.fill();
    const ln = lines.filter(l => l[0] <= t).pop(); if ($('mvTx')) $('mvTx').textContent = ln ? ln[1] : '';
    if (t < LEN) requestAnimationFrame(draw); else { AU.musicStop && AU.musicStop(); done(); }
  };
  requestAnimationFrame(draw);
}
// ---------- クレーンゲーム ----------
function craneGame(b, re) {
  const PR2 = [['plush_bear', '#c89a6a', 0.55], ['plush_cat', '#f4d8a8', 0.55], ['plush_car', '#e84a3a', 0.5], ['plush_big', '#e86ab8', 0.25]];
  b.innerHTML = `<canvas id="crCv" width="560" height="320" class="artCv" style="background:#1a1a2e"></canvas><div class="tkRow2"><button class="btn big primary" id="crGo">${icon('gamepad', 18)} 100円で遊ぶ</button><button class="btn big" id="crDrop" disabled>おろす！</button></div><div class="note" id="crTx">ツメが左右に動きます。景品の上で「おろす」をおしてね</div>`;
  const cv = $('crCv'), g = cv.getContext('2d'), items = PR2.map((p, i) => ({ id: p[0], col: p[1], ch: p[2], x: 90 + i * 125 }));
  let st = { on: false, x: 40, dir: 1, y: 30, drop: false, got: null };
  const draw = () => {
    if (!$('crCv')) return;
    g.fillStyle = '#1a1a2e'; g.fillRect(0, 0, 560, 320); g.fillStyle = '#2a2a4e'; g.fillRect(0, 270, 560, 50);
    for (const it of items) { if (it.gone) continue; g.fillStyle = it.col; g.beginPath(); g.arc(it.x, 250, it.id === 'plush_big' ? 30 : 22, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(it.x - 8, 243, 4, 4); g.fillRect(it.x + 4, 243, 4, 4); }
    if (st.on && !st.drop) { st.x += st.dir * 3.2; if (st.x > 520 || st.x < 40) st.dir *= -1; }
    if (st.drop) { st.y += st.got ? -4 : 5; if (st.y >= 225 && !st.got) { const it = items.find(i => !i.gone && Math.abs(i.x - st.x) < 24); st.got = it && Math.random() < it.ch ? it : 'miss'; if (st.got !== 'miss') st.got.gone = true; } if (st.got && st.y <= 30) { finish(); return; } }
    g.strokeStyle = '#ccc'; g.lineWidth = 3; g.beginPath(); g.moveTo(st.x, 0); g.lineTo(st.x, st.y); g.stroke();
    g.fillStyle = '#ddd'; g.fillRect(st.x - 16, st.y, 32, 8); g.fillRect(st.x - 18, st.y + 8, 5, 16); g.fillRect(st.x + 13, st.y + 8, 5, 16);
    if (st.got && st.got !== 'miss') { g.fillStyle = st.got.col; g.beginPath(); g.arc(st.x, st.y + 30, 20, 0, 7); g.fill(); }
    requestAnimationFrame(draw);
  };
  const finish = () => { const w = st.got !== 'miss' && st.got; st = { on: false, x: 40, dir: 1, y: 30, drop: false, got: null }; $('crDrop').disabled = true; $('crGo').disabled = false; if (w) { GM.give(w.id, 1); statUp({ mood: 10 }); AU.sfx('fanfare'); $('crTx').textContent = `やった！「${ITEMS[w.id].n}」をゲット！`; items.forEach(i => i.gone = false); } else { AU.sfx('tock'); $('crTx').textContent = 'ざんねん…もう1回？'; } requestAnimationFrame(draw); };
  $('crGo').onclick = () => { if (S.money < 100) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-100, 'クレーンゲーム'); st.on = true; $('crGo').disabled = true; $('crDrop').disabled = false; AU.sfx('click'); requestAnimationFrame(draw); };
  $('crDrop').onclick = () => { if (!st.on || st.drop) return; st.drop = true; $('crDrop').disabled = true; AU.sfx('click'); };
  requestAnimationFrame(draw);
}
// ---------- カラオケ ----------
function karaokeGame(b, re) {
  b.innerHTML = `<div class="note" style="margin-bottom:8px">${icon('music', 16)} 1曲 ${yen(300)}。音楽に合わせて、線にきたときにボタンをタップ！</div><div class="list">${AU.SONGS.slice(0, 8).map((s, i) => `<button class="li" data-song="${i}">${icon('music', 22)}<div class="grow"><b>${esc(s.n)}</b><small>${esc(s.a)}</small></div><span class="btn small primary">うたう</span></button>`).join('')}</div>`;
  bind(b, '[data-song]', (el) => {
    if (S.money < 300) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-300, 'カラオケ');
    const i = +el.dataset.song, sg = AU.SONGS[i], beat = 60 / sg.bpm * 1000;
    b.innerHTML = `<canvas id="kaCv" width="560" height="200" class="artCv" style="background:#2a1a3e"></canvas><button class="btn big primary" id="kaTap" style="width:100%;height:70px;font-size:22px">${icon('music', 22)} タップ！</button><div class="note" id="kaTx" style="text-align:center">${esc(sg.n)}</div>`;
    AU.musicPlay(i); const T0 = performance.now(), LEN = 20000, notes = []; for (let t = 1500; t < LEN - 500; t += beat * 2) notes.push({ t, hit: false });
    let hits = 0;
    $('kaTap').onpointerdown = () => { const t = performance.now() - T0; const n = notes.find(n2 => !n2.hit && Math.abs(n2.t - t) < 200); if (n) { n.hit = true; hits++; AU.sfx('tick'); } };
    const cv = $('kaCv'), g = cv.getContext('2d');
    const draw = () => {
      if (!$('kaCv')) { AU.musicStop(); return; }
      const t = performance.now() - T0;
      g.fillStyle = '#2a1a3e'; g.fillRect(0, 0, 560, 200); g.fillStyle = '#ffd21a'; g.fillRect(100, 0, 4, 200);
      for (const n of notes) { const x = 100 + (n.t - t) * 0.25; if (x < -20 || x > 580) continue; g.fillStyle = n.hit ? '#5adf7a' : '#ff6ab8'; g.beginPath(); g.arc(x, 100, 16, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.fillText(`${hits} / ${notes.length}`, 460, 30);
      if (t < LEN) requestAnimationFrame(draw);
      else { AU.musicStop(); const sc = Math.round(hits / notes.length * 100); statUp({ mood: 10 + Math.round(sc / 5) }); AU.sfx(sc >= 80 ? 'fanfare' : 'coin'); GM.emit('karaoke'); dialog('カラオケの点数', `${sg.n}　${sc}点！${sc >= 90 ? ' すばらしい！' : sc >= 60 ? ' じょうず！' : ''}\n気分 +${10 + Math.round(sc / 5)}`, [['もう1曲', () => re()], ['おわる', null]]); }
    };
    requestAnimationFrame(draw);
  });
}
// ---------- ボウリング ----------
function bowlingGame(b, re) {
  b.innerHTML = `<div class="li">${icon('target', 26)}<div class="grow"><b>1ゲーム（3フレーム）${yen(500)}</b><small>矢印が真ん中にきたときに投げるとストライク！</small></div><button class="btn primary" id="bwGo">遊ぶ</button></div>`;
  $('bwGo').onclick = () => {
    if (S.money < 500) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-500, 'ボウリング');
    b.innerHTML = `<canvas id="bwCv" width="360" height="420" class="artCv" style="background:#3a2a1a;max-width:360px;margin:0 auto"></canvas><button class="btn big primary" id="bwThrow" style="width:100%">${icon('target', 18)} 投げる！</button><div class="note" id="bwTx" style="text-align:center">フレーム 1 / 3</div>`;
    const cv = $('bwCv'), g = cv.getContext('2d'); let frame = 0, total = 0, aim = 0, dir = 1, ball = null, pins = 10, fallen = [];
    const pinPos = []; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) pinPos.push([180 + (k - r / 2) * 34, 90 - r * 26]);
    const draw = () => {
      if (!$('bwCv')) return;
      g.fillStyle = '#c8a070'; g.fillRect(0, 0, 360, 420); g.fillStyle = '#b08858'; for (let k = 0; k < 360; k += 24) g.fillRect(k, 0, 2, 420); g.fillStyle = '#6a4a2a'; g.fillRect(0, 0, 30, 420); g.fillRect(330, 0, 30, 420);
      pinPos.forEach((p, i) => { if (fallen.includes(i)) return; g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], 11, 0, 7); g.fill(); g.fillStyle = '#d83a2a'; g.fillRect(p[0] - 8, p[1] - 2, 16, 3); });
      if (!ball) { aim += dir * 0.025; if (Math.abs(aim) > 1) dir *= -1; g.strokeStyle = '#2a6ad8'; g.lineWidth = 5; g.beginPath(); g.moveTo(180, 380); g.lineTo(180 + aim * 120, 250); g.stroke(); }
      else { ball.y -= 7; ball.x += ball.vx; if (ball.y < 120 && !ball.done) { ball.done = true; const q = Math.abs(ball.aim); const n = q < 0.12 ? 10 : Math.max(0, Math.round(10 - q * 11 - Math.random() * 2)); const idx = [...pinPos.keys()].sort((a, b2) => Math.abs(pinPos[a][0] - ball.x) - Math.abs(pinPos[b2][0] - ball.x)).slice(0, n); fallen = idx; total += n; AU.sfx('boom'); $('bwTx').textContent = n === 10 ? 'ストライク！' : `${n}本たおれた`; setTimeout(next, 1100); } }
      if (ball) { g.fillStyle = '#2a2a6a'; g.beginPath(); g.arc(ball.x, ball.y, 14, 0, 7); g.fill(); }
      requestAnimationFrame(draw);
    };
    const next = () => { frame++; ball = null; fallen = []; if (frame >= 3) { statUp({ mood: 10 + Math.round(total / 3) }); GM.emit('bowling'); dialog('ボウリングの結果', `${total}本 / 30本！${total >= 25 ? ' すごい！' : ''}\n気分 +${10 + Math.round(total / 3)}`, [['もう1回', () => re()], ['おわる', null]]); if ($('bwThrow')) $('bwThrow').disabled = true; return; } $('bwTx').textContent = `フレーム ${frame + 1} / 3（合計 ${total}本）`; };
    $('bwThrow').onclick = () => { if (ball) return; ball = { x: 180, y: 380, vx: aim * 1.9, aim }; AU.sfx('click'); };
    requestAnimationFrame(draw);
  };
}
// ---------- 水族館 ----------
function aquariumView(b, re) {
  const [paid, mark] = dayKey('aqua'), aq = S.aqua ||= {};
  if (!paid) { b.innerHTML = `<div class="li">${icon('fish', 26)}<div class="grow"><b>入館料 ${yen(1500)}（今日はなんどでも）</b><small>大きな水そうで魚が泳いでいます。釣った魚を寄付すると展示されるよ</small></div><button class="btn primary" id="aqIn">入る</button></div>`; $('aqIn').onclick = () => { if (S.money < 1500) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-1500, '水族館'); mark(); statUp({ mood: 15 }); re(); }; return; }
  const fishInv = Object.keys(S.inv).filter(id => ITEMS[id] && ITEMS[id].cat === 'fish' && S.inv[id] > 0);
  b.innerHTML = `<canvas id="aqCv" width="640" height="300" class="artCv" style="background:#0a3a6a"></canvas><div class="note">${icon('fish', 16)} 展示中の魚 ${Object.keys(aq).length}しゅるい。新しい魚を寄付すると ${yen(500)} もらえます</div>`
    + (fishInv.length ? `<div class="list">${fishInv.map(id => `<div class="li">${icon('fish', 22)}<div class="grow"><b>${esc(ITEMS[id].n)}</b><small>${aq[id] ? '展示中' : 'まだ展示されていない！'}</small></div><button class="btn ${aq[id] ? '' : 'primary'}" data-don="${id}">寄付する</button></div>`).join('')}</div>` : `<div class="empty">${icon('fish', 30)}持っている魚はありません</div>`);
  bind(b, '[data-don]', (el) => { const id = el.dataset.don, first = !aq[id]; GM.take(id, 1); aq[id] = 1; if (first) { GM.addMoney(500, '水族館への寄付'); AU.sfx('fanfare'); toast(`${ITEMS[id].n}が展示されました！`, 'gold', 'fish'); } else toast('ありがとう！', 'good', 'fish'); re(); });
  const cv = $('aqCv'), g = cv.getContext('2d'), ids = Object.keys(aq), fish = [];
  const n = Math.max(6, ids.length * 2); for (let k = 0; k < n; k++) fish.push({ x: Math.random() * 640, y: 40 + Math.random() * 220, v: (0.6 + Math.random()) * (Math.random() < 0.5 ? -1 : 1), s: 10 + Math.random() * 16, c: `hsl(${(k * 47) % 360},70%,60%)`, n: ids.length ? ITEMS[ids[k % ids.length]].n : '' });
  const draw = () => {
    if (!$('aqCv')) return; const t = performance.now() / 1000;
    const gr = g.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, '#1a6aa8'); gr.addColorStop(1, '#0a2a4a'); g.fillStyle = gr; g.fillRect(0, 0, 640, 300);
    for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(k * 90 + Math.sin(t + k) * 20, 0, 30, 300); }
    g.fillStyle = '#c8b88a'; g.fillRect(0, 280, 640, 20); for (let k = 0; k < 10; k++) { g.strokeStyle = '#2a8a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(k * 70 + 20, 290); g.quadraticCurveTo(k * 70 + 20 + Math.sin(t + k) * 12, 250, k * 70 + 26, 210 + (k % 3) * 15); g.stroke(); }
    for (const f of fish) { f.x += f.v; if (f.x < -30) f.x = 670; if (f.x > 670) f.x = -30; const y = f.y + Math.sin(t * 2 + f.x / 50) * 4; g.fillStyle = f.c; g.beginPath(); g.ellipse(f.x, y, f.s, f.s * 0.5, 0, 0, 7); g.fill(); g.beginPath(); const tx = f.x - Math.sign(f.v) * f.s; g.moveTo(tx, y); g.lineTo(tx - Math.sign(f.v) * f.s * 0.7, y - f.s * 0.5); g.lineTo(tx - Math.sign(f.v) * f.s * 0.7, y + f.s * 0.5); g.fill(); }
    for (let k = 0; k < 12; k++) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc((k * 53) % 640, 300 - ((t * 40 + k * 70) % 300), 3, 0, 7); g.fill(); }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
// ---------- 動物園 ----------
function zooView(b, re) {
  const [paid, mark] = dayKey('zoo');
  if (!paid) { b.innerHTML = `<div class="li">${icon('paw', 26)}<div class="grow"><b>入園料 ${yen(1200)}（今日はなんどでも）</b><small>ゾウ・キリン・ペンギン・ライオン・パンダがいるよ</small></div><button class="btn primary" id="zoIn">入る</button></div>`; $('zoIn').onclick = () => { if (S.money < 1200) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-1200, '動物園'); mark(); statUp({ mood: 15 }); re(); }; return; }
  const A = [['ゾウ', '#9a9aa8'], ['キリン', '#e8c050'], ['ペンギン', '#2a2a3a'], ['ライオン', '#d8983a'], ['パンダ', '#f4f4f4']];
  let cur = S.zooSel || 0;
  b.innerHTML = `<div class="tkRow2" style="flex-wrap:wrap">${A.map((a, i) => `<button class="btn ${i === cur ? 'primary' : ''}" data-an="${i}">${a[0]}</button>`).join('')}</div><canvas id="zoCv" width="640" height="320" class="artCv"></canvas><button class="btn big primary" id="zoShot" style="width:100%">${icon('camera', 18)} 写真をとる（アルバムに保存）</button>`;
  bind(b, '[data-an]', (el) => { S.zooSel = +el.dataset.an; re(); });
  const cv = $('zoCv'), g = cv.getContext('2d');
  const draw = () => {
    if (!$('zoCv')) return; const t = performance.now() / 1000, [nm, col] = A[cur];
    g.fillStyle = '#9ad0f0'; g.fillRect(0, 0, 640, 320); g.fillStyle = '#7ab05a'; g.fillRect(0, 220, 640, 100);
    for (let k = 0; k < 5; k++) { g.fillStyle = '#3a8a3a'; g.beginPath(); g.arc(60 + k * 140, 200, 40, 0, 7); g.fill(); }
    const x = 320 + Math.sin(t * 0.6) * 120, y = 230 + Math.abs(Math.sin(t * 3)) * -4, s = Math.sin(t * 0.6) > 0 ? 1 : -1;
    g.save(); g.translate(x, y); g.scale(s, 1); g.fillStyle = col;
    if (cur === 0) { g.beginPath(); g.ellipse(0, -50, 70, 50, 0, 0, 7); g.fill(); g.beginPath(); g.arc(70, -70, 35, 0, 7); g.fill(); g.fillRect(85, -60, 14, 60); for (const lx of [-45, -15, 20, 45]) g.fillRect(lx, -15, 18, 25); }
    else if (cur === 1) { g.beginPath(); g.ellipse(0, -70, 55, 35, 0, 0, 7); g.fill(); g.save(); g.rotate(-0.25); g.fillRect(40, -200, 18, 130); g.restore(); g.beginPath(); g.ellipse(90, -190, 22, 14, 0, 0, 7); g.fill(); for (const lx of [-40, -15, 20, 40]) g.fillRect(lx, -40, 10, 50); g.fillStyle = '#9a6a2a'; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(-40 + (k % 4) * 25, -80 + Math.floor(k / 4) * 20, 6, 0, 7); g.fill(); } }
    else if (cur === 2) { g.beginPath(); g.ellipse(0, -40, 26, 42, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(6, -36, 16, 32, 0, 0, 7); g.fill(); g.fillStyle = '#f2a020'; g.fillRect(22, -70, 14, 5); g.fillRect(-14, 0, 12, 4); g.fillRect(4, 0, 12, 4); }
    else if (cur === 3) { g.beginPath(); g.ellipse(0, -45, 65, 35, 0, 0, 7); g.fill(); g.fillStyle = '#a8682a'; g.beginPath(); g.arc(65, -65, 38, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(68, -63, 24, 0, 7); g.fill(); for (const lx of [-45, -20, 20, 45]) g.fillRect(lx, -20, 14, 25); }
    else { g.beginPath(); g.ellipse(0, -45, 55, 42, 0, 0, 7); g.fill(); g.beginPath(); g.arc(50, -80, 30, 0, 7); g.fill(); g.fillStyle = '#1a1a1a'; for (const [ex, ey, r] of [[38, -102, 9], [62, -102, 9], [42, -82, 7], [60, -82, 7]]) { g.beginPath(); g.arc(ex, ey, r, 0, 7); g.fill(); } for (const lx of [-40, -15, 15, 40]) g.fillRect(lx, -15, 16, 18); }
    g.fillStyle = '#111'; g.beginPath(); g.arc(cur === 1 ? 96 : cur === 2 ? 14 : 72, cur === 1 ? -194 : cur === 2 ? -64 : -72, 4, 0, 7); g.fill();
    g.restore(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(10, 10, 120, 34); g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.fillText(nm, 22, 34);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  $('zoShot').onclick = () => { const d = GM.dateOf(); SV.addPhoto(cv.toDataURL('image/jpeg', 0.85), { place: `動物園（${A[cur][0]}）`, date: `${d.mo}/${d.d} ${GM.fmtTime(d.h, d.mi)}` }); AU.sfx('shutter'); statUp({ mood: 3 }); GM.emit('photo'); toast(`${A[cur][0]}の写真をアルバムに保存しました`, 'good', 'camera'); };
}

// =====================================================================
// くらしに役立つ建物（v3.18.0）と市役所の手続き
// =====================================================================
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const navTo = (f, msg) => { if (!f) return toast('近くに見つかりませんでした', '', 'warn'); api.setNav(f.doorX, f.doorZ, f.name); closeAll(); toast(msg || `${f.name} へナビをセットしました`, 'good', 'nav'); };
const nearestChain = (id) => G.nearestFacilities(api.P.x, api.P.z, f => f.chain === id, 1, 120)[0];
const WX_IC = { sun: 'sun', cloud: 'cloud', rain: 'rain', snow: 'snow' };
Object.assign(SHOP_TABS, {
  // ---- 自動車教習所 ----
  school(b, f, c, re) {
    const r = CI.licRank(), L = CI.LESSONS[r];
    b.innerHTML = `<div class="bankCard"><small>あなたの免許</small><b>${CI.LIC[r]}</b><small>高速道路・ガソリン・充電が ${Math.round(CI.licDisc() * 100)}% 引き（ランクが上がるごとに +6%・最大30%）</small></div>
      ${L ? `<div class="item"><div class="row"><div class="ic">${icon('car', 24)}</div><div><div class="nm">つぎ：${L.n}</div><div class="pr">${yen(CI.LESSON_FEE)}</div></div></div>
        <div class="ds">① 学科テスト（3問ぜんぶ正解で合格）<br>② 実技：自分の車で教習所のまわり（${L.size}×${L.size}ブロック）を ${L.laps}周。ゲートを順番に通ってね。<b>制限速度 ${L.limit}km/h</b> をこえ続けると不合格</div>
        <div class="acts"><button class="btn primary big" id="scQuiz">${icon('pencil', 20)} 学科テストを受ける</button></div></div>` : `<div class="empty">${icon('trophy', 44)}ゴールド免許です！<div class="note">いちばん上のランクです。安全運転でね</div></div>`}
      <div class="note">${icon('info', 16)} 実技は、教習所の近く（60m以内）にとめた自分の車で走ります（自転車はだめ）</div>`;
    if (!$('scQuiz')) return;
    $('scQuiz').onclick = () => {
      const qs = shuffle(CI.QUIZ).slice(0, 3); let i = 0, ok = 0;
      const ask = () => {
        if (i >= qs.length) {
          if (ok < 3) { b.innerHTML = `<div class="empty">${icon('frown', 44)}<h2>不合格…（${ok} / 3）</h2><button class="btn primary big" id="scRe">もう一回</button></div>`; $('scRe').onclick = () => re(); AU.sfx('error'); return; }
          b.innerHTML = `<div class="empty">${icon('check', 44)}<h2>学科は合格！</h2><div>つぎは実技です（${yen(CI.LESSON_FEE)}）</div><button class="btn primary big" id="scGo">${icon('car', 20)} 車で実技へ</button></div>`; AU.sfx('fanfare');
          $('scGo').onclick = () => { if (S.money < CI.LESSON_FEE) return toast('お金が足りません', 'bad', 'warn'); closeAll(); if (api.startLesson(f)) GM.addMoney(-CI.LESSON_FEE, '教習料'); };
          return;
        }
        const [q, opts, ans] = qs[i], order = shuffle(opts.map((t, k) => [t, k]));
        b.innerHTML = `<div class="sec">${icon('pencil', 16)} 学科テスト ${i + 1} / 3</div><h3 style="margin:10px 0 14px">${esc(q)}</h3><div class="list">${order.map(([t, k]) => `<button class="btn big" data-qa="${k}" style="width:100%;margin-bottom:8px">${esc(t)}</button>`).join('')}</div>`;
        bind(b, '[data-qa]', (el) => { const good = +el.dataset.qa === ans; if (good) ok++; AU.sfx(good ? 'coin' : 'error'); toast(good ? '正解！' : `ざんねん。正解は「${opts[ans]}」`, good ? 'good' : 'bad', good ? 'check' : 'close'); i++; ask(); });
      };
      ask();
    };
  },
  // ---- コインパーキング ----
  coinpark(b, f, c, re) {
    const list = Object.entries(S.parked || {});
    b.innerHTML = `<div class="bankCard"><small>${esc(f.name)}</small><b>1時間 ${yen(CI.PARK_RATE)}</b><small>1日の最大料金 ${yen(CI.PARK_MAX)}・あずけた車はマイカーアプリからすぐよべます</small></div>
      <div class="acts" style="margin:10px 0"><button class="btn primary big" id="cpPark">${icon('parking', 20)} 近くの自分の車をあずける</button></div>
      <div class="sec">${icon('car', 16)} あずけている車</div>
      ${list.length ? list.map(([uid, p]) => { const cr = S.cars.find(x => x.uid === uid); return `<div class="li">${icon('parking', 24)}<div class="grow"><b>${esc(cr ? GM.carDef(cr).n : '車')}</b><small>${esc(p.name)}・いまの料金 ${yen(CI.parkFee(p))}</small></div><button class="btn primary" data-cp="${uid}">よぶ</button></div>`; }).join('') : `<div class="note">あずけている車はありません。車で入口に来て「パーキングに車をあずける」でもOK</div>`}`;
    $('cpPark').onclick = () => { closeAll(); api.parkNear(f); };
    bind(b, '[data-cp]', (el) => { if (api.parkedCall(el.dataset.cp)) closeAll(); });
  },
  // ---- EV急速充電 ----
  evc(b, f, c, re) {
    const near = nearCar(25), ppk = Math.round(20 * (1 - CI.licDisc()));
    if (!near || !near.def.ev) { b.innerHTML = `<div class="empty">${icon('bolt', 44)}電気自動車がありません<div class="note">ここは電気自動車（EV）専用の急速充電です。電気自動車をスタンドの近く（25m以内）にとめてね。<br>カーディーラーで「ピコEV」「ボルテ」「サンダーGT」が買えます</div></div>`; return; }
    const def = near.def, cd = near.data, need = def.fuel - cd.fuel, cost = Math.max(0, Math.round(need * ppk));
    b.innerHTML = `<div class="li">${icon('bolt', 26)}<div class="grow"><b>${esc(def.n)}</b><small>バッテリー ${cd.fuel.toFixed(1)} / ${def.fuel}kWh</small><div class="prog"><i style="width:${cd.fuel / def.fuel * 100}%"></i></div></div></div>
      <div class="item"><div class="row"><div class="ic">${icon('bolt', 24)}</div><div><div class="nm">急速充電（満タンまで・15分）</div><div class="pr">${yen(cost)}</div></div></div><div class="ds">1kWh ${yen(ppk)}（ガソリンスタンドの充電より安い${CI.licDisc() ? `・免許割引${Math.round(CI.licDisc() * 100)}%` : ''}）</div><div class="acts"><button class="btn primary big" id="evGo" ${need < 0.1 ? 'disabled' : ''}>${need < 0.1 ? 'もう満タン' : '充電する'}</button></div></div>`;
    if ($('evGo')) $('evGo').onclick = () => { if (S.money < cost) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-cost, 'EV急速充電'); closePanel(); api.fade(() => { api.fastForward(15); cd.fuel = def.fuel; toast('満タンになりました！', 'good', 'bolt'); AU.sfx('beep'); }); };
  },
  // ---- コインランドリー ----
  laundry(b, f, c, re) {
    const opts = [['wash', '洗濯だけ', CI.cardDisc(400), 30, 45, 3], ['dry', '洗濯＋乾燥', CI.cardDisc(700), 50, 70, 6], ['full', 'ふわふわコース（柔軟剤つき）', CI.cardDisc(1000), 60, 100, 10]];
    b.innerHTML = opts.map(([k, n, p, m, h, md]) => `<div class="li">${icon('washer', 26)}<div class="grow"><b>${n} ${yen(p)}</b><small>${m}分・清潔 +${h}・気分 +${md}</small></div><button class="btn primary" data-ld="${k}">回す</button></div>`).join('') + `<div class="note">${icon('info', 16)} 待っているあいだにマンガを読んでのんびり。${CI.cityCard() ? 'マイナンバーカードで2割引中' : '市役所のマイナンバーカードで2割引'}</div>`;
    bind(b, '[data-ld]', (el) => { const o = opts.find(x => x[0] === el.dataset.ld); if (S.money < o[2]) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-o[2], 'コインランドリー'); closePanel(); api.fade(() => { api.fastForward(o[3]); statUp({ hyg: o[4], mood: o[5] }); toast(`${o[1]}おわり！服がきれいになった`, 'good', 'washer'); AU.sfx('bell'); }); });
  },
  // ---- ハローワーク ----
  hellowork(b, f, c, re) {
    const js = CI.specialJobs();
    b.innerHTML = `<div class="sec">${icon('star', 16)} 今日だけの特別なお仕事（1日1回ずつ・1時間で終わる・気分は変わらない）</div>
      ${js.map(j => `<div class="li">${icon('briefcase', 26)}<div class="grow"><b>${esc(j.n)}　〜${yen(Math.round(j.pay * 1.3 / 10) * 10)}</b><small>${esc(j.desc)}</small></div>${CI.jobDone(j.idx) ? '<span class="chip">今日はおわり</span>' : `<button class="btn primary" data-hj="${j.idx}">はたらく</button>`}</div>`).join('')}
      <div class="sec" style="margin-top:12px">${icon('yen', 16)} 時給の高いバイト</div>
      ${CI.topWages().map(({ id, c: cc }) => `<div class="li">${icon(cc.ic || 'store', 24)}<div class="grow"><b>${esc(cc.n)}</b><small>時給 ${yen(PR.wageOf ? PR.wageOf(id) : cc.wage)}・${esc(JOB_TYPES[cc.job] ? JOB_TYPES[cc.job].n : '')}</small></div><button class="btn" data-hn="${id}">ナビ</button></div>`).join('')}`;
    bind(b, '[data-hn]', (el) => navTo(nearestChain(el.dataset.hn)));
    bind(b, '[data-hj]', (el) => {
      const j = js.find(x => x.idx === +el.dataset.hj); if (S.stats.sleep > 90) return toast('眠すぎて働けません。先に寝よう', 'bad', 'zzz');
      runJob(b, j.chain, (pct) => {
        const pay = Math.round(j.pay * (0.7 + 0.6 * pct) / 10) * 10; api.fastForward(60, { working: true }); CI.markJob(j.idx);
        GM.addMoney(pay, j.n); S.jobs.shifts++; S.jobs.earned += pay; GM.emit('job', { chain: j.chain, pay }); AU.sfx('fanfare');
        b.innerHTML = `<div class="empty">${icon('yen', 48)}<h2>おつかれさまでした！</h2><div>${esc(j.n)}　できばえ ${Math.round(pct * 100)}%</div><div class="pr" style="font-size:28px;color:var(--acc2)">${yen(pay)}</div><button class="btn primary big" id="hjOk">とじる</button></div>`;
        $('hjOk').onclick = () => re();
      });
    });
  },
  // ---- 引越センター ----
  moving(b, f, c, re) {
    const hs = S.houses.filter(h => h !== 'tent');
    if (hs.length < 2) { b.innerHTML = `<div class="empty">${icon('truck', 44)}家が2つ以上あると使えます<div class="note">ある家の家具を、べつの家へまとめて運びます。不動産屋で家を買ったり借りたりしてね</div></div>`; return; }
    const opt = (sel) => hs.map(h => `<option value="${h}" ${h === sel ? 'selected' : ''}>${esc(GM.houseDef(h).n)}（家具${(S.furn[h] || []).length}こ）</option>`).join('');
    b.innerHTML = `<div class="set-row"><label>運ぶ家（から）</label><select id="mvA">${opt(hs[0])}</select></div><div class="set-row"><label>運び先（へ）</label><select id="mvB">${opt(hs[1])}</select></div>
      <div class="grid" style="margin-top:12px"><button class="btn primary big" id="mvGo">${icon('truck', 20)} 家具をぜんぶ運ぶ ${yen(3000)}</button><button class="btn big" id="mvSw">${icon('rotate', 20)} 2つの家の家具を入れかえる ${yen(4000)}</button></div>
      <div class="note">${icon('info', 16)} 部屋の大きさに合わせて、かべからはみ出さないように置きます。家電のスイッチは切れた状態になります</div>`;
    const go = (swap) => { const a = $('mvA').value, bb = $('mvB').value, p = swap ? 4000 : 3000; if (a === bb) return toast('ちがう家をえらんでね', 'bad', 'warn'); if (S.money < p) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-p, '引っ越し'); const n = CI.moveFurniture(a, bb, swap); AU.sfx('fanfare'); toast(swap ? '家具を入れかえました' : `家具を${n}こ運びました`, 'good', 'truck'); re(); };
    $('mvGo').onclick = () => go(false); $('mvSw').onclick = () => go(true);
  },
  // ---- クリーンセンター ----
  clean(b, f, c, re) {
    const list = CI.trashable(), eco = S.eco || 0;
    const ex = [[20, '1,000円', () => GM.addMoney(1000, 'エコポイント')], [40, '木材5こ＋石材5こ（まちづくり用）', () => { GM.give('lumber', 5); GM.give('stoneblk', 5); }], [60, '3,500円', () => GM.addMoney(3500, 'エコポイント')]];
    b.innerHTML = `<div class="bankCard"><small>エコポイント</small><b>${eco} pt</b><small>いらないものを出すと 1〜3pt（高いものほど多い）</small></div>
      <div class="grid" style="margin:10px 0">${ex.map(([p, n], i) => `<button class="btn ${eco >= p ? 'primary' : ''}" data-ex="${i}" ${eco >= p ? '' : 'disabled'}>${p}pt → ${n}</button>`).join('')}</div>
      <div class="sec">${icon('trash', 16)} バッグの中のもの</div>
      ${list.length ? list.map(([id, n]) => `<div class="li">${icon(ITEMS[id].ic || 'box', 22)}<div class="grow"><b>${esc(ITEMS[id].n)} ×${n}</b></div><button class="btn" data-t1="${id}">1こ出す</button>${n > 1 ? `<button class="btn" data-ta="${id}">ぜんぶ</button>` : ''}</div>`).join('') : '<div class="note">出せるものがありません</div>'}`;
    bind(b, '[data-ex]', (el) => { const [p, n, fn] = ex[+el.dataset.ex]; if ((S.eco || 0) < p) return; S.eco -= p; fn(); AU.sfx('coin'); toast(`${n} と交換しました`, 'good', 'gift'); re(); });
    bind(b, '[data-t1]', (el) => { const pt = CI.trashOne(el.dataset.t1, 1); if (pt) { AU.sfx('click'); toast(`+${pt}pt`, 'good', 'leaf'); } re(); });
    bind(b, '[data-ta]', (el) => { const pt = CI.trashOne(el.dataset.ta, S.inv[el.dataset.ta]); if (pt) { AU.sfx('coin'); toast(`+${pt}pt`, 'good', 'leaf'); } re(); });
  },
  // ---- 携帯ショップ ----
  mobile(b, f, c, re) {
    const own = S.watchThemes ||= ['black'], cur = S.watchTheme || 'black';
    b.innerHTML = `<div class="sec">${icon('palette', 16)} ウォッチのテーマ（画面とベルト）</div><div class="grid">${CI.WATCH_THEMES.map(t => `<div class="item"><div style="height:46px;border-radius:12px;background:${t.bg};border:3px solid transparent;border-image:${t.strap} 1"></div><div class="nm" style="margin-top:6px">${t.n}</div><div class="acts">${t.id === cur ? '<span class="chip acc">使用中</span>' : own.includes(t.id) ? `<button class="btn" data-wt="${t.id}">つける</button>` : `<button class="btn primary" data-wb="${t.id}">買う ${yen(t.p)}</button>`}</div></div>`).join('')}</div>
      <div class="sec" style="margin-top:12px">${icon('plus', 16)} アプリを追加</div>
      ${CI.WATCH_APPS.map(a => `<div class="li">${icon(a.ic, 26)}<div class="grow"><b>${a.n}</b><small>${a.desc}</small></div>${CI.hasApp(a.id) ? '<span class="chip acc">入っています</span>' : `<button class="btn primary" data-wa="${a.id}">${yen(a.p)}</button>`}</div>`).join('')}`;
    bind(b, '[data-wt]', (el) => { S.watchTheme = el.dataset.wt; CI.applyWatchTheme(); AU.sfx('click'); re(); });
    bind(b, '[data-wb]', (el) => { const t = CI.WATCH_THEMES.find(x => x.id === el.dataset.wb); if (S.money < t.p) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-t.p, 'ウォッチのテーマ'); own.push(t.id); S.watchTheme = t.id; CI.applyWatchTheme(); AU.sfx('fanfare'); toast(`テーマ「${t.n}」にしました`, 'good', 'palette'); re(); });
    bind(b, '[data-wa]', (el) => { const a = CI.WATCH_APPS.find(x => x.id === el.dataset.wa); if (S.money < a.p) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-a.p, 'ウォッチのアプリ'); (S.watchApps ||= []).push(a.id); AU.sfx('fanfare'); toast(`「${a.n}」をウォッチに入れました`, 'good', 'phone'); re(); });
  },
  // ---- 写真館 ----
  photo(b, f, c, re) {
    b.innerHTML = `<div class="empty">${icon('image', 30)}読みこみ中…</div>`;
    SV.listPhotos().then(ps => {
      if (!ps.length) { b.innerHTML = `<div class="empty">${icon('camera', 44)}写真がありません<div class="note">ウォッチのカメラアプリで写真をとってから来てね</div></div>`; return; }
      const st = { p: null, size: 'S', frame: 0 };
      const draw = () => {
        b.innerHTML = `<div class="note">${icon('info', 16)} 写真をえらんでプリント。額に入れて、家具カタログの「写真」から家のかべにかざれます（プリント ${(S.prints || []).length}まい）</div>
          <div class="grid">${ps.slice(0, 24).map(p => `<button class="item" data-pp="${p.id}" style="padding:6px;${st.p && st.p.id === p.id ? 'outline:3px solid var(--acc)' : ''}"><img src="${p.dataUrl}" style="width:100%;border-radius:10px;aspect-ratio:16/9;object-fit:cover"><div class="ds">${esc(p.date || '')}</div></button>`).join('')}</div>
          ${st.p ? `<div class="set-row"><label>大きさ</label><div class="seg"><button class="${st.size === 'S' ? 'on' : ''}" data-sz="S">ふつう ${yen(500)}</button><button class="${st.size === 'L' ? 'on' : ''}" data-sz="L">大きい ${yen(900)}</button></div></div>
            <div class="set-row"><label>額の色</label><div class="seg">${['木', '白', '黒', '金'].map((n, i) => `<button class="${st.frame === i ? 'on' : ''}" data-fr="${i}">${n}</button>`).join('')}</div></div>
            <div class="acts"><button class="btn primary big" id="prGo">${icon('image', 20)} プリントして額に入れる</button></div>` : ''}`;
        bind(b, '[data-pp]', (el) => { st.p = ps.find(x => x.id == el.dataset.pp); draw(); });
        bind(b, '[data-sz]', (el) => { st.size = el.dataset.sz; draw(); });
        bind(b, '[data-fr]', (el) => { st.frame = +el.dataset.fr; draw(); });
        if ($('prGo')) $('prGo').onclick = () => {
          const price = st.size === 'L' ? 900 : 500; if (S.money < price) return toast('お金が足りません', 'bad', 'warn');
          const img = new Image(); img.onload = () => {
            const cv = document.createElement('canvas'); cv.width = 384; cv.height = 216; const g = cv.getContext('2d'), k = Math.max(384 / img.width, 216 / img.height); g.drawImage(img, (384 - img.width * k) / 2, (216 - img.height * k) / 2, img.width * k, img.height * k);
            const pr = { id: 'ph_' + Date.now().toString(36), src: cv.toDataURL('image/jpeg', 0.72), title: (st.p.place || st.p.date || '写真').replace(/（.*）/, '').slice(0, 14), size: st.size, frame: st.frame };
            (S.prints ||= []).push(pr); registerPrint(pr); GM.addMoney(-price, '写真のプリント'); AU.sfx('fanfare');
            dialog('写真館 えがお', 'すてきな額ができました！\n家の中で「家具をおく」→ カタログの「写真」からかべにかざれます', [['ありがとう', null]]); st.p = null; draw();
          };
          img.src = st.p.dataUrl;
        };
      };
      draw();
    });
  },
  // ---- 消防署 ----
  fire(b, f, c, re) {
    const fi = api.fireInfo(), toured = CI.cityDone('firetour');
    b.innerHTML = `${fi ? `<div class="li" style="border:2px solid #d8302a">${icon('flame', 28)}<div class="grow"><b>火事が起きています！</b><small>${esc(fi.name)}・ここから ${fi.dist}m　行って「消火を手伝う」とお礼 5,000円</small></div><button class="btn primary" id="frNav">ナビ</button></div>` : `<div class="item"><div class="row"><div class="ic" style="background:#d8302a;color:#fff">${icon('siren', 24)}</div><div><div class="nm">出動を待つ</div><div class="pr">消火を手伝うとお礼 5,000円</div></div></div><div class="ds">消防署で待機すると、すぐに近くで火事が起きて出動指令がきます。消防車で現場へ行くか、自分で行くか選べます。火事は消防署で待ったときだけ起きます</div><div class="acts"><button class="btn primary big" id="frWait">${icon('siren', 18)} 出動を待つ</button></div></div>`}
      <div class="item" style="margin-top:10px"><div class="row"><div class="ic">${icon('flame', 24)}</div><div><div class="nm">消防署の見学（無料・1日1回）</div><div class="pr">気分 +12</div></div></div><div class="ds">消防車に乗ったり、はしご車をながめたり。30分</div><div class="acts"><button class="btn primary big" id="frTour" ${toured ? 'disabled' : ''}>${toured ? '今日はもう見学しました' : '見学する'}</button></div></div>`;
    if ($('frNav')) $('frNav').onclick = () => { api.setNav(fi.x, fi.z, `火事：${fi.name}`); closeAll(); toast('火事の現場へナビをセットしました', 'good', 'nav'); };
    if ($('frWait')) $('frWait').onclick = () => { closeAll(); api.waitFire(f); };
    if ($('frTour')) $('frTour').onclick = () => { CI.markCity('firetour'); closePanel(); api.fade(() => { api.fastForward(30); statUp({ mood: 12 }); GM.emit('tour'); toast('消防車かっこよかった！ 気分 +12', 'gold', 'flame'); AU.sfx('fanfare'); }); };
  },
  // ---- 気象台 ----
  forecast(b, f, c, re) {
    const fc = CI.forecast(7);
    b.innerHTML = `<div class="note">${icon('info', 16)} これから7日間の天気と、めずらしいことの予報です</div>` + fc.map((x, i) => `<div class="li" style="align-items:flex-start">${icon(WX_IC[x.main] || 'sun', 30)}<div class="grow"><b>${i === 0 ? '今日' : i === 1 ? 'あした' : `${x.d.mo}/${x.d.d}`}（${GM.WD[x.d.wd]}）　${GM.WEATHER_NAMES[x.main]}　${x.temp}℃ / ${x.low}℃</b>${x.ev.length ? x.ev.map(([ic, t]) => `<small style="display:flex;gap:6px;align-items:center">${icon(ic, 14)}${esc(t)}</small>`).join('') : '<small>とくになし</small>'}</div></div>`).join('');
  },
  // ---- 市役所：手続き・サービス（15こ） ----
  city(b, f, c, re) {
    const d = GM.dateOf(), wkend = d.wd === 0 || d.wd === 6, pet = TW.pet && TW.pet();
    const SV_ = [
      ['home', 'house', '住所変更', `いまの自宅：${GM.houseDef(S.home) ? GM.houseDef(S.home).n : ''}`, '変える'],
      ['name', 'user', '名前の変更', `いまの名前：${S.profileName || ''}`, '変える'],
      ['card', 'ticket', 'マイナンバーカード', CI.cityCard() ? '発行ずみ：プール・ジム・銭湯・コインランドリーが2割引' : 'プール・ジム・銭湯・コインランドリーが2割引（無料）', CI.cityCard() ? null : '発行'],
      ['kyufu', 'wallet', '生活応援給付金', 'お金が1万円より少ないとき、1日1回 5,000円', CI.cityDone('kyufu') ? null : 'もらう'],
      ['furusato', 'gift', 'ふるさと納税', `5,000円で特産品が2つ届く（1日1回）`, CI.cityDone('furusato') ? null : '納税する'],
      ['bousai', 'box', '防災セットの配布', '雨や台風の日に気分が下がりにくくなる（無料・1回）', GM.has('bousai') ? null : 'もらう'],
      ['kanko', 'map', '観光案内', '遊園地・動物園・水族館などへナビ', '見る'],
      ['bbq', 'flame', '公園でバーベキュー', '2,000円・90分・気分 +25・おなか +45（1日1回）', CI.cityDone('bbq') ? null : '申しこむ'],
      ['matsuri', 'fireworks', '町内会のおまつり', wkend ? '今日開催！無料・気分 +20・焼きそばつき' : '土曜と日曜に開催します', wkend && !CI.cityDone('matsuri') ? '参加する' : null],
      ['kenshin', 'heart', '健康診断', '今の体の調子とアドバイス（無料・1日1回）', CI.cityDone('kenshin') ? null : '受ける'],
      ['pet', 'paw', 'ペットの登録', pet ? (S.city && S.city.pet ? `${pet.name}は登録ずみ` : `${pet.name}を登録すると なかよし度 +20`) : 'ペットをむかえたら登録できます', pet && !(S.city && S.city.pet) ? '登録' : null],
      ['kyujin', 'briefcase', '求人情報', 'ハローワークの今日のおすすめのお仕事', '見る'],
      ['koe', 'chat', '市民の声ポスト', '意見を出すと、まちづくりの木材と石材がもらえる（1日1回）', CI.cityDone('koe') ? null : '出す'],
      ['hwpass', 'route', '高速道路1日パス', CI.hwPassToday() ? '今日は高速道路が乗りほうだい' : '500円で今日いっぱい高速道路の料金が無料', CI.hwPassToday() ? null : '買う'],
      ...(d.mo === 8 && d.d === 15 ? [['hanabi', 'fireworks', 'みなと花火大会', '今日の夜7時〜9時。海辺の会場まで送ります（無料・屋台の焼きそばつき）', CI.cityDone('hanabi') ? null : '会場へ行く']] : []),
      ...(d.mo === 10 && d.d === 10 ? [['undokai', 'flag', 'まちの運動会', '今日はスタジアムで運動会！いちばん近いスタジアムへナビします', '行く']] : []),
      ['etc', 'ticket', 'ETCカード', S.city && S.city.etc ? '発行ずみ（もちものに入っています）' : '無料・高速料金が半額（1ICにつき1円）。車のカーナビの「ETC」で挿入', S.city && S.city.etc ? null : '作る（無料）'],
      ['passport', 'globe', 'パスポート', S.city && S.city.passport ? '発行ずみ：飛行機が半額' : '3,000円・飛行機がずっと半額', S.city && S.city.passport ? null : '発行'],
    ];
    b.innerHTML = `<div class="note">${icon('info', 16)} 市役所でできる手続きとサービス（${SV_.length}こ）</div>` + SV_.map(([k, ic, n, sub, btn]) => `<div class="li">${icon(ic, 26)}<div class="grow"><b>${n}</b><small>${esc(sub)}</small></div>${btn ? `<button class="btn primary" data-cs="${k}">${btn}</button>` : '<span class="chip">済</span>'}</div>`).join('');
    const pay = (p, why) => { if (S.money < p) { toast('お金が足りません', 'bad', 'warn'); return false; } GM.addMoney(-p, why); return true; };
    const A = {
      home: () => { const hs = S.houses; dialog('住所変更', 'どの家を自宅にしますか？（車をもどす場所・ポストなどが変わります）', hs.map(h => [GM.houseDef(h).n, () => { S.home = h; api.rebuildHouseMarks && api.rebuildHouseMarks(); toast('住所を変更しました', 'good', 'house'); re(); }]).concat([['やめる', null]])); },
      name: () => { openPanel({ title: '名前の変更', icon: 'user', render(bb) { bb.innerHTML = `<input id="nmIn" maxlength="12" value="${esc(S.profileName || '')}" style="width:100%"><div class="acts" style="margin-top:10px"><button class="btn primary big" id="nmOk">変更する</button></div>`; $('nmOk').onclick = () => { const v = $('nmIn').value.trim(); if (!v) return toast('名前を入れてね', 'bad', 'warn'); S.profileName = v; closePanel(); toast(`${v}さん、よろしくね`, 'good', 'user'); re(); }; } }); },
      card: () => { (S.city ||= {}).card = true; AU.sfx('fanfare'); toast('マイナンバーカードを発行しました', 'gold', 'ticket'); re(); },
      kyufu: () => { if (S.money >= 10000) return toast('お金が1万円より少ないときだけもらえます', '', 'wallet'); CI.markCity('kyufu'); GM.addMoney(5000, '生活応援給付金'); AU.sfx('coin'); toast('5,000円もらいました', 'good', 'wallet'); re(); },
      furusato: () => { if (!pay(5000, 'ふるさと納税')) return; CI.markCity('furusato'); const g = shuffle(['furusato_meat', 'furusato_fruit', 'furusato_rice']).slice(0, 2); g.forEach(id => GM.give(id, 1)); AU.sfx('fanfare'); dialog('ふるさと納税', `ありがとうございます！お礼の品がとどきました\n${g.map(id => ITEMS[id].n).join('、')}`, [['うれしい', null]]); re(); },
      bousai: () => { GM.give('bousai', 1); AU.sfx('coin'); toast('防災セットをもらいました（もっているだけでOK）', 'good', 'box'); re(); },
      kanko: () => { dialog('観光案内', 'どこに行きたいですか？いちばん近いところへナビします', [['遊園地', 'amusement'], ['動物園', 'zoo'], ['水族館', 'aquarium'], ['映画館', 'cinema'], ['空港', 'airport'], ['プール・ジム', 'pool']].map(([n, k]) => [n, () => navTo(nearestOf(k))]).concat([['やめる', null]])); },
      bbq: () => { if (!pay(2000, 'バーベキュー')) return; CI.markCity('bbq'); closePanel(); api.fade(() => { api.fastForward(90); statUp({ mood: 25, hunger: 45 }); toast('お肉がおいしかった！ 気分 +25', 'gold', 'flame'); AU.sfx('fanfare'); }); },
      matsuri: () => { CI.markCity('matsuri'); closePanel(); api.fade(() => { api.fastForward(60); statUp({ mood: 20 }); GM.give('yakisoba', 1); toast('おまつり楽しかった！焼きそばをもらった', 'gold', 'fireworks'); AU.sfx('fanfare'); }); },
      kenshin: () => { CI.markCity('kenshin'); const s = S.stats, adv = []; if (s.hunger < 30) adv.push('ちゃんとごはんを食べましょう'); if (s.sleep > 70) adv.push('少し寝不足です。早めに寝よう'); if (s.hyg < 30) adv.push('お風呂に入ってさっぱりしよう'); if (s.mood < 40) adv.push('楽しいことをして気分転換を'); statUp({ mood: 3 }); dialog('健康診断', `おなか ${Math.round(s.hunger)}・眠気 ${Math.round(s.sleep)}・清潔 ${Math.round(s.hyg)}・気分 ${Math.round(s.mood)}\n${adv.length ? adv.join('\n') : 'とても元気です！この調子で'}`, [['ありがとう', null]]); re(); },
      pet: () => { if (!pet) return; (S.city ||= {}).pet = true; pet.love = Math.min(100, (pet.love || 0) + 20); AU.sfx('fanfare'); toast(`${pet.name}を登録しました。なかよし度 +20`, 'gold', 'paw'); re(); },
      kyujin: () => { const js = CI.specialJobs(); dialog('求人情報', `今日のおすすめ：\n${js.map(j => `・${j.n}（〜${yen(Math.round(j.pay * 1.3 / 10) * 10)}）`).join('\n')}\nハローワークで受けられます`, [['ハローワークへナビ', () => navTo(nearestOf('hellowork'))], ['とじる', null]]); },
      koe: () => { CI.markCity('koe'); GM.give('lumber', 2); GM.give('stoneblk', 2); AU.sfx('coin'); toast('ご意見ありがとう！木材2こ・石材2こ', 'good', 'chat'); re(); },
      hwpass: () => { if (!pay(500, '高速道路1日パス')) return; S.hwPass = GM.dateOf().day; AU.sfx('coin'); toast('今日は高速道路が乗りほうだい！', 'good', 'route'); re(); },
      hanabi: () => { CI.markCity('hanabi'); let best = null, bd = 1e12; for (let i = 0; i < 200; i += 2) for (let j = 0; j < 200; j += 2) { if (G.zoneAt(i, j) !== G.Z.BEACH) continue; const x = G.L(i) + 50, z = G.L(j) + 50, dd = (x - api.P.x) ** 2 + (z - api.P.z) ** 2; if (dd < bd) { bd = dd; best = [x, z]; } } if (!best) return toast('会場が見つかりませんでした', 'bad', 'warn'); closeAll(); api.warpTo(best[0], best[1], '花火大会の会場', 0); setTimeout(() => { const t = GM.dateOf(); if (t.h < 19) api.fastForward((19 - t.h) * 60 - t.mi + 5); GM.give('yakisoba', 1); statUp({ mood: 15 }); toast('花火大会の会場に着いた！夜空を見上げてね（焼きそばをもらった）', 'gold', 'fireworks'); }, 1500); },
      undokai: () => navTo(nearestOf('stadium'), 'スタジアムへナビをセットしました。運動会に参加しよう！'),
      etc: () => { (S.city ||= {}).etc = true; GM.give('etc_card', 1); AU.sfx('fanfare'); toast('ETCカードを作りました（もちものに入りました）。車に乗って、カーナビの「ETC」で挿入してね', 'gold', 'ticket'); re(); },
      passport: () => { if (!pay(3000, 'パスポート')) return; (S.city ||= {}).passport = true; AU.sfx('fanfare'); toast('パスポートを発行しました。飛行機が半額に', 'gold', 'globe'); re(); },
    };
    bind(b, '[data-cs]', (el) => A[el.dataset.cs]());
  },
});

// ---------- 火事の消火ミニゲーム ----------
export function fireGame(cb) {
  openPanel({ title: '消火を手伝う', icon: 'flame', color: '#d8302a', render(b) {
    const N = 12, T = 20; let hit = 0, t = T, on = new Set(), timer = null, spawn = null;
    b.innerHTML = `<div class="note">${icon('info', 16)} 燃えている窓をタップして水をかけよう！ ${T}秒で ${N}こ消せたら成功</div><div style="display:flex;justify-content:space-between;margin:8px 0"><b id="fgHit">0 / ${N}</b><b id="fgT">${T}秒</b></div>
      <div id="fgGrid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${Array.from({ length: 9 }, (_, i) => `<button class="btn big" data-fw="${i}" style="height:76px;font-size:30px">🪟</button>`).join('')}</div>`;
    const cell = (i) => b.querySelector(`[data-fw="${i}"]`);
    const paint = () => { for (let i = 0; i < 9; i++) { const e = cell(i); if (!e) continue; e.textContent = on.has(i) ? '🔥' : '🪟'; e.style.background = on.has(i) ? '#d8502a' : ''; } };
    const end = (ok) => { clearInterval(timer); clearInterval(spawn); if (ok) { closePanel(); cb(true); } else { b.innerHTML = `<div class="empty">${icon('flame', 44)}<h2>消しきれなかった…</h2><div>${hit} / ${N}</div><button class="btn primary big" id="fgRe">もう一回</button></div>`; $('fgRe').onclick = () => { closePanel(); fireGame(cb); }; } };
    spawn = setInterval(() => { if (on.size < 5) { const i = Math.floor(Math.random() * 9); on.add(i); paint(); } }, 520);
    timer = setInterval(() => { t--; const e = $('fgT'); if (e) e.textContent = t + '秒'; if (t <= 0) end(false); }, 1000);
    bind(b, '[data-fw]', (el) => { const i = +el.dataset.fw; if (!on.has(i)) return; on.delete(i); hit++; AU.sfx('splash'); paint(); $('fgHit').textContent = `${hit} / ${N}`; if (hit >= N) end(true); });
    stack[stack.length - 1].onClose = () => { clearInterval(timer); clearInterval(spawn); };
  } });
}

// ---------- 携帯ショップで買えるウォッチのアプリ ----------
function openRadar() {
  const groups = [['all', 'すべて'], ['food', '食べる'], ['shop', '買う'], ['life', 'くらし'], ['fun', 'あそぶ']];
  const G_ = { food: ['conv', 'super', 'diner', 'cafe', 'burger', 'kiosk'], shop: ['home', 'drug', 'book', 'elec', 'cloth', 'recycle', 'florist', 'petshop', 'tackle', 'mobile'], life: ['hospital', 'post', 'bank', 'koban', 'gas', 'evcharge', 'coinpark', 'laundry', 'station', 'cityhall', 'hellowork', 'school', 'sento', 'hotel'], fun: ['cinema', 'arcade', 'karaoke', 'bowling', 'aquarium', 'zoo', 'amusement', 'pool'] };
  openPanel({ title: 'お店レーダー', icon: 'search', color: '#2a8ad8', tabs: groups, render(b, t) {
    const px = api.curVeh ? api.curVeh.x : api.P.x, pz = api.curVeh ? api.curVeh.z : api.P.z;
    const fs = G.nearestFacilities(px, pz, (f) => t === 'all' || (G_[t] || []).includes(f.kind), 15, 12);
    b.innerHTML = fs.length ? fs.map((f, i) => `<div class="li"><span class="color-dot" style="background:${KIND_COLOR[f.kind] || '#888'}"></span><div class="grow"><b>${esc(f.name)}</b><small>${esc(KIND_NAMES[f.kind] || '')}・${f._d < 1000 ? Math.round(f._d) + 'm' : (f._d / 1000).toFixed(1) + 'km'}</small></div><button class="btn" data-rn="${i}">ナビ</button></div>`).join('') : '<div class="empty">近くに見つかりませんでした</div>';
    bind(b, '[data-rn]', (el) => navTo(fs[+el.dataset.rn]));
  } });
}
function openStopwatch() {
  const sw = openStopwatch.s ||= { run: false, t0: 0, acc: 0, laps: [] };
  const now = () => sw.acc + (sw.run ? (performance.now() - sw.t0) / 1000 : 0), fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
  let iv = null;
  openPanel({ title: 'ストップウォッチ', icon: 'hourglass', color: '#e8a020', onClose: () => clearInterval(iv), render(b, t, re) {
    b.innerHTML = `<div style="text-align:center;font-size:54px;font-weight:800;font-variant-numeric:tabular-nums;margin:16px 0" id="swT">${fmt(now())}</div>
      <div class="grid"><button class="btn primary big" id="swGo">${sw.run ? 'ストップ' : 'スタート'}</button><button class="btn big" id="swLap">${sw.run ? 'ラップ' : 'リセット'}</button></div>
      <div class="list" style="margin-top:10px">${sw.laps.map((l, i) => `<div class="li"><b>ラップ ${sw.laps.length - i}</b><div class="grow"></div><b>${fmt(l)}</b></div>`).join('')}</div>`;
    $('swGo').onclick = () => { if (sw.run) { sw.acc = now(); sw.run = false; } else { sw.t0 = performance.now(); sw.run = true; } AU.sfx('click'); re(); };
    $('swLap').onclick = () => { if (sw.run) sw.laps.unshift(now()); else { sw.acc = 0; sw.laps = []; } AU.sfx('click'); re(); };
    clearInterval(iv); iv = setInterval(() => { const e = $('swT'); if (e) e.textContent = fmt(now()); else clearInterval(iv); }, 50);
  } });
}
function openSteps() {
  openPanel({ title: '歩数計', icon: 'walk', color: '#2fbf7a', render(b) {
    const p = S.poi || {}, day = GM.dateOf().day, tw = p.day === day ? (p.tw || 0) : 0, steps = Math.round(tw / 0.7), all = Math.round((p.walk || 0) / 0.7);
    b.innerHTML = `<div class="poi-card"><small>今日の歩数</small><b>${steps.toLocaleString()} 歩</b><small>${(tw / 1000).toFixed(2)}km・${Math.round(steps * 0.04)}kcal</small></div>
      <div class="mis-bar" style="margin:12px 0"><i style="width:${Math.min(100, steps / 80)}%"></i></div><div class="note">${icon('target', 16)} 目標 8,000歩　${steps >= 8000 ? 'たっせい！すごい！' : `あと ${(8000 - steps).toLocaleString()}歩`}</div>
      <div class="grid2" style="margin-top:10px"><div class="stat">${icon('walk', 22)}<b>${all.toLocaleString()}</b><small>これまでの歩数</small></div><div class="stat">${icon('flame', 22)}<b>${Math.round(all * 0.04).toLocaleString()}</b><small>これまでのkcal</small></div></div>`;
  } });
}

// ---------- 路線図（まちライフ鉄道） ----------
export function openRouteMap(f) {
  const ST = PL.STATIONS, N = ST.length;
  const near = () => { const px = api.P.x, pz = api.P.z; let best = 0, bd = 1e12; for (const s of ST) { const d = (G.L(s.bi) + 50 - px) ** 2 + (G.L(s.bj) + 50 - pz) ** 2; if (d < bd) { bd = d; best = s.idx; } } return best; };
  const here = f ? PL.stationOf(f).idx : near();
  const pos = (s) => [G.L(s.bi) + 50, G.L(s.bj) + 50];
  const view = { cx: pos(ST[here])[0], cz: pos(ST[here])[1], sc: 0.03, sel: null };
  openPanel({ title: 'まちライフ鉄道　路線図', icon: 'route', color: '#2a8a4a', tabs: [['map', '路線図', 'map'], ['list', '駅の一覧', 'list'], ['find', '駅をさがす', 'search']], render(b, t, re) {
    const info = () => { const s = view.sel != null ? ST[view.sel] : null; if (!s) return `<div class="note">${icon('info', 16)} 駅の点をタップするとえらべます。ドラッグで動かす・＋−で大きさ　（全${N}駅・ぐるっと1周する環状線）</div>`;
      const h = stationHop(here, s.idx); return `<div class="li" style="border:2px solid #2a8a4a">${icon('ticket', 26)}<div class="grow"><b>${esc(s.name)}</b><small>${esc(s.isl)}・${s.idx === here ? (f ? 'いまいる駅' : 'いちばん近い駅') : `${h.dir > 0 ? '下り' : '上り'}で ${h.n}駅・${yen(PL.FARE * h.n)}`}</small></div>${f && s.idx !== here ? `<button class="btn primary" id="rmBuy">きっぷ</button>` : ''}<button class="btn" id="rmNav">ナビ</button></div>`; };
    const pick = (idx) => { view.sel = idx; const e = $('rmInfo'); if (e) { e.innerHTML = info(); bindInfo(); } };
    const bindInfo = () => { if ($('rmBuy')) $('rmBuy').onclick = () => { closePanel(); openTicket(f, view.sel); }; if ($('rmNav')) $('rmNav').onclick = () => { const df = G.facilityAt(ST[view.sel].bi, ST[view.sel].bj); if (df) navTo(df, `${ST[view.sel].name} へナビをセットしました`); }; };
    if (t === 'find') { b.innerHTML = `<div id="rmInfo">${info()}</div>${stationSearchHtml('rmQ')}`; bindInfo(); bindStationSearch('rmQ', here, (idx) => pick(idx)); setTimeout(() => $('rmQ') && $('rmQ').focus(), 50); return; }
    if (t === 'list') {
      const rows = []; for (let k = -15; k <= 15; k++) { const s = ST[((here + k) % N + N) % N]; rows.push(`<button class="rmRow ${k === 0 ? 'here' : ''}" data-ri="${s.idx}"><span class="rmDot"></span><b>${esc(s.name)}</b><small>${k === 0 ? (f ? 'いまここ' : 'いちばん近い駅') : `${k > 0 ? '下り' : '上り'} ${Math.abs(k)}駅・${yen(PL.FARE * Math.abs(k))}`}</small></button>`); }
      b.innerHTML = `<div id="rmInfo">${info()}</div><div class="rmStrip">${rows.join('')}</div>`; bindInfo(); bind(b, '[data-ri]', (el) => pick(+el.dataset.ri));
      setTimeout(() => { const h = b.querySelector('.rmRow.here'); h && h.scrollIntoView({ block: 'center' }); }, 30); return;
    }
    b.innerHTML = `<div id="rmInfo">${info()}</div><div style="position:relative"><canvas id="rmCv" style="width:100%;height:56vh;border-radius:14px;background:#eef4ee;touch-action:none"></canvas>
      <div style="position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px"><button class="btn" id="rmIn">＋</button><button class="btn" id="rmOut">−</button><button class="btn" id="rmHere">${icon('target', 16)}</button></div></div>`;
    bindInfo();
    const cv = $('rmCv'), g = cv.getContext('2d');
    const draw = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio), W = r.width, H = r.height; if (!W) return;
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = (x) => W / 2 + (x - view.cx) * view.sc, sz = (z) => H / 2 + (z - view.cz) * view.sc;
      g.fillStyle = '#e6efe4'; g.fillRect(0, 0, W, H);
      // 島の目安（駅のまわりをうすく）
      g.fillStyle = '#d4e4d0'; for (const s of ST) { const [x, z] = pos(s); g.beginPath(); g.arc(sx(x), sz(z), 600 * view.sc, 0, 7); g.fill(); }
      // 線路（となりの駅どうし。島をまたぐところは点線）
      g.lineCap = 'round';
      for (let i = 0; i < N; i++) { const a = ST[i], c = ST[(i + 1) % N], [x1, z1] = pos(a), [x2, z2] = pos(c); const far = a.isl !== c.isl; g.strokeStyle = far ? 'rgba(42,138,74,0.35)' : '#2a8a4a'; g.lineWidth = far ? 2 : 4; g.setLineDash(far ? [6, 6] : []); g.beginPath(); g.moveTo(sx(x1), sz(z1)); g.lineTo(sx(x2), sz(z2)); g.stroke(); }
      g.setLineDash([]);
      const showNames = view.sc > 0.06;
      for (const s of ST) { const [x, z] = pos(s), X = sx(x), Z = sz(z); if (X < -20 || Z < -20 || X > W + 20 || Z > H + 20) continue; const big = s.idx === here || s.idx === view.sel;
        g.fillStyle = s.idx === here ? '#e8402a' : s.idx === view.sel ? '#ff9f2d' : '#fff'; g.strokeStyle = '#2a8a4a'; g.lineWidth = 2; g.beginPath(); g.arc(X, Z, big ? 7 : 4, 0, 7); g.fill(); g.stroke();
        if (showNames || big) { g.font = `bold ${big ? 13 : 11}px sans-serif`; g.fillStyle = '#1a3a22'; g.fillText(s.name.replace(/駅$/, ''), X + 8, Z + 4); } }
    };
    requestAnimationFrame(draw);
    let drag = null;
    cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, cx: view.cx, cz: view.cz, moved: false }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 6) drag.moved = true; view.cx = drag.cx - dx / view.sc; view.cz = drag.cz - dy / view.sc; draw(); };
    cv.onpointerup = (e) => { const d = drag; drag = null; if (!d || d.moved) return; const r = cv.getBoundingClientRect(), x = view.cx + (e.clientX - r.left - r.width / 2) / view.sc, z = view.cz + (e.clientY - r.top - r.height / 2) / view.sc; let best = null, bd = (24 / view.sc) ** 2; for (const s of ST) { const [sx2, sz2] = pos(s), dd = (sx2 - x) ** 2 + (sz2 - z) ** 2; if (dd < bd) { bd = dd; best = s.idx; } } if (best != null) { pick(best); draw(); AU.sfx('click'); } };
    cv.onwheel = (e) => { e.preventDefault(); view.sc = Math.max(0.006, Math.min(0.5, view.sc * (e.deltaY < 0 ? 1.2 : 0.83))); draw(); };
    $('rmIn').onclick = () => { view.sc = Math.min(0.5, view.sc * 1.6); draw(); };
    $('rmOut').onclick = () => { view.sc = Math.max(0.006, view.sc / 1.6); draw(); };
    $('rmHere').onclick = () => { [view.cx, view.cz] = pos(ST[here]); view.sc = 0.08; draw(); };
  } });
}

// =====================================================================
// レシピアプリ
// =====================================================================
const RECIPE_STEPS = {
  r_tkg: ['ごはんをお茶わんによそう', 'まんなかにくぼみを作って、たまごを割り入れる', 'しょうゆをたらして、よくまぜたらできあがり'],
  r_miso: ['ごはんをたく', 'なべにお湯をわかして、さいの目に切ったとうふを入れる', '火を止めてからみそをとかす', 'ごはんとみそ汁をよそっていただきます'],
  r_curry: ['じゃがいも・にんじん・たまねぎを一口大に切る', '豚肉と野菜をなべでいためる', '水を入れて20分ほどにこむ', '火を止めてカレールーをとかし、とろみがつくまでにこむ', 'ごはんにかけてできあがり'],
  r_yasaiitame: ['キャベツはざく切り、にんじんは細切りにする', 'フライパンで豚肉をいためる', '野菜を入れて強火でさっといためる', '塩こしょうで味をととのえ、ごはんとどうぞ'],
  r_oyakodon: ['たまねぎをうす切り、鶏肉を一口大に切る', 'だしとしょうゆ・さとうで、たまねぎと鶏肉をにる', 'といたたまごを回し入れて、ふたをして半熟にする', 'ごはんにのせてできあがり'],
  r_gyudon: ['たまねぎをうす切りにする', 'だし・しょうゆ・さとうでたまねぎをにる', '牛肉を入れて色が変わるまでにる', 'ごはんにたっぷりのせる'],
  r_salmon: ['鮭に塩をふって10分おく', 'グリルで両面をこんがり焼く', 'みそ汁を作る', 'ごはんといっしょに定食に'],
  r_ramen: ['お湯をわかしてめんをゆでる', 'キャベツをさっとゆで、たまごはゆでたまごに', 'スープをどんぶりに入れて、めんと具をのせる'],
  r_omurice: ['鶏肉とトマトを小さく切る', 'ごはんと鶏肉をいためて、トマトでチキンライスにする', 'うすく焼いたたまごでつつむ', 'ケチャップで絵をかいてできあがり'],
  r_steak: ['お肉を室温にもどして、塩こしょうをふる', 'よく熱したフライパンで両面を焼く', 'アルミホイルにつつんで少し休ませる', '切ってごはんとどうぞ'],
  r_natto: ['なっとうにたれを入れてよくまぜる', 'ごはんにのせてできあがり'],
  r_udon: ['冷凍うどんをレンジかお湯であたためる', 'あたたかいだしをかける', 'ねぎをのせてどうぞ'],
  r_gyoza: ['フライパンに油をひいてぎょうざをならべる', '水を入れてふたをして5分むし焼き', 'ふたを取って、パリッと焼き上げる', 'ごはんといっしょに'],
  r_pasta: ['たっぷりのお湯でパスタをゆでる', 'たまねぎをいためて、トマトを入れてソースにする', 'ゆでたパスタとソースをからめる'],
  r_toast: ['パンにチーズをのせる', 'トースターでこんがり焼いてできあがり'],
  r_fishset: ['魚のうろこと内ぞうを取る', '塩をふって、グリルでこんがり焼く', 'ごはんといっしょに定食に'],
  r_nikujaga: ['じゃがいも・にんじん・たまねぎを大きめに切る', 'なべで豚肉と野菜をいためる', 'だし・しょうゆ・さとうを入れて、じゃがいもがやわらかくなるまでにる', 'ごはんといっしょにどうぞ'],
  r_shogayaki: ['しょうがをすりおろして、しょうゆとまぜてたれを作る', '豚ロースを焼いて、たれをからめる', 'せん切りキャベツとごはんをそえる'],
  r_karaage: ['鶏肉を一口大に切って、にんにく・しょうゆでもみこむ', '小麦粉をまぶす', '170℃の油でカラッとあげる'],
  r_tonkatsu: ['豚ロースのすじを切って塩こしょう', '小麦粉→たまご→パン粉の順につける', 'きつね色になるまであげる', 'キャベツとごはんをそえる'],
  r_tempura: ['えび・さつまいも・なすを切る', '冷たい水で小麦粉をさっくりとく', 'ころもをつけてサクッとあげる'],
  r_sabamiso: ['さばに切れ目を入れる', 'みそ・さとう・しょうがのにじるでにる', 'にじるをかけながら照りよく仕上げる'],
  r_sukiyaki: ['なべで牛肉を焼いて、さとうとしょうゆで味つけ', 'ねぎ・とうふ・白菜を入れてにる', 'とき卵につけていただきます'],
  r_yosenabe: ['だしをなべにわかす', '鶏肉からにて、野菜ととうふを入れる', '火が通ったらみんなでつつこう'],
  r_oden: ['大根を厚く切って下ゆでする', 'ゆでたまごを作る', 'だしで大根・たまご・ちくわをじっくりにこむ'],
  r_tamagoyaki: ['たまごをといて、さとうを入れる', 'うすく焼いてくるくる巻く', '何回かくり返して形をととのえる'],
  r_onigiri: ['ごはんに塩をつけた手でにぎる', 'のりを巻いてできあがり'],
  r_misoramen: ['豚肉ともやしをいためる', 'みそスープを作る', 'ゆでためんにスープと具をのせる'],
  r_zarusoba: ['そばをゆでて冷水でしめる', 'だしでめんつゆを作る', 'ねぎをそえていただきます'],
  r_somen: ['そうめんを2分ゆでる', '氷水でひやす', 'つゆとねぎでつるっと'],
  r_yakisoba: ['豚肉と野菜をいためる', 'めんを入れてほぐす', 'ソースをからめてできあがり'],
  r_okonomiyaki: ['お好み焼き粉・たまご・キャベツをまぜる', '鉄板で丸く焼いて、豚肉をのせてひっくり返す', 'ソースとマヨネーズをかける'],
  r_takikomi: ['鶏肉・にんじん・しいたけを小さく切る', 'お米としょうゆと具を入れて炊く', 'さっくりまぜてよそう'],
  r_chahan: ['強火でたまごといためる', 'ごはんを入れてパラパラにいためる', 'ハム・ねぎを入れて塩こしょう'],
  r_katsudon: ['とんかつをあげる', 'たまねぎをだしとしょうゆでにる', 'カツを入れてたまごでとじ、ごはんにのせる'],
  r_kaisendon: ['お酢でごはんをすしめしにする', 'マグロとサーモンを切る', 'ごはんにきれいにならべる'],
  r_unadon: ['うなぎをあたためる', 'ごはんにのせて、たれをかける'],
  r_ochazuke: ['ごはんにのりをのせる', 'あついだしをかけてさらさらっと'],
  r_zoni: ['おもちを焼く', 'だしで鶏肉と大根をにる', 'おわんにもちを入れて汁をはる'],
  r_isobeyaki: ['おもちを焼いてふくらませる', 'しょうゆをつけて、のりを巻く'],
  r_hiyayakko: ['とうふを冷やして器にのせる', 'ねぎとしょうがをのせて、しょうゆをかける'],
  r_gomaae: ['ほうれん草をゆでて水にとる', 'ごま・しょうゆ・さとうであえる'],
  r_kinpira: ['にんじんを細切りにする', '油でいためて、しょうゆとさとうで味つけ', 'ごまをふる'],
  r_asarijiru: ['あさりの砂をぬく', 'お湯であさりをにて、口が開いたらみそをとく', 'ねぎをちらしてごはんと'],
  r_teriyaki: ['鶏肉を皮から焼く', 'しょうゆ・みりん・さとうを入れてからめる', '照りが出たらできあがり'],
  r_dengaku: ['なすを半分に切って焼く', 'みそとさとうをまぜて、なすにぬる', 'こんがり焼く'],
  r_sunomono: ['きゅうりをうす切りにして塩もみ', 'お酢とさとうであえて、カニカマをのせる'],
  r_hamburg: ['たまねぎをみじん切りにしていためる', 'ひき肉・たまご・パン粉とよくこねる', '両面を焼いて、ふたをして中まで火を通す', 'ケチャップソースをかける'],
  r_stew: ['鶏肉と野菜を切っていためる', '水を入れてにこむ', 'ルーと牛乳を入れてとろりとさせる'],
  r_hayashi: ['牛肉とたまねぎ・しいたけをいためる', '水を入れてにこみ、ルーをとかす', 'ごはんにかけてどうぞ'],
  r_gratin: ['マカロニをゆでる', 'バター・小麦粉・牛乳でホワイトソースを作る', '具とまぜてチーズをのせ、オーブンで焼く'],
  r_carbonara: ['パスタをゆでる', 'ベーコンをカリッといためる', '火を止めて、たまごとチーズをからめる'],
  r_napolitan: ['パスタをゆでる', 'ウインナーと野菜をいためる', 'パスタとケチャップを入れていためる'],
  r_peperoncino: ['にんにくを油でじっくり香りを出す', 'ゆでたパスタとゆで汁を入れてからめる'],
  r_mentaipasta: ['明太子とバターをまぜる', 'ゆでたてのパスタとあえる', 'のりをちらす'],
  r_pizzatoast: ['パンにケチャップをぬる', 'ハム・ピーマン・チーズをのせる', 'トースターでこんがり'],
  r_frenchtoast: ['たまご・牛乳・さとうをまぜた液にパンをひたす', 'バターでじっくり焼く'],
  r_hotcake: ['小麦粉・たまご・牛乳・さとうをまぜる', 'フライパンで両面をふっくら焼く', 'バターとはちみつをのせる'],
  r_sandwich: ['ゆでたまごをつぶしてマヨネーズであえる', 'パンにハム・レタス・たまごをはさむ', '食べやすく切る'],
  r_potesara: ['じゃがいもをゆでてつぶす', 'きゅうりとハムを切ってまぜる', 'マヨネーズであえる'],
  r_caesar: ['レタスをちぎる', 'カリカリベーコンとトマトをのせる', 'チーズをかけてできあがり'],
  r_cornsoup: ['たまねぎをバターでいためる', 'コーンと牛乳を入れてあたためる', 'なめらかにまぜて塩で味つけ'],
  r_ebifry: ['えびにころもをつける', 'カラッとあげる', 'キャベツとごはんをそえて'],
  r_omelette: ['たまごと牛乳をまぜる', 'バターで半熟に焼いて形をととのえる', 'ケチャップをかける'],
  r_baconegg: ['ベーコンを焼いて、たまごを落とす', 'トーストにのせる'],
  r_doria: ['えびとごはんをいためる', 'ホワイトソースをかける', 'チーズをのせてオーブンで焼く'],
  r_mapo: ['ひき肉をいためる', '麻婆豆腐の素ととうふを入れてにる', 'ねぎをちらしてごはんと'],
  r_tegyoza: ['ひき肉・キャベツ・にんにく・しょうがをこねる', '皮でひだをつけて包む', 'パリッと焼く'],
  r_harumaki: ['具をいためてとろみをつける', '皮で包む', 'きつね色にあげる'],
  r_ebichili: ['えびをさっといためる', 'にんにく・しょうが・ケチャップでソースを作る', 'えびをからめる'],
  r_hoikoro: ['豚肉をいためる', 'キャベツとピーマンを入れて強火で', 'みそで味つけ'],
  r_kimchinabe: ['なべで豚肉とキムチをいためる', '水を入れて白菜・とうふ・ねぎをにる', 'あつあつをどうぞ'],
  r_kimchichahan: ['豚肉とキムチをいためる', 'たまごとごはんを入れていためる'],
  r_ikayaki: ['いかを切る', 'バターで焼いて、しょうゆをジュッと'],
  r_yakitori: ['鶏肉とねぎをくしにさす', 'しょうゆとさとうのたれをつけて焼く'],
  r_ichigodaifuku: ['もちをやわらかくする', 'いちごをあんこで包む', 'もちでくるんでできあがり'],
  r_chocobanana: ['チョコをとかす', 'バナナにかけて冷やす'],
  r_pudding: ['さとうをこがしてカラメルを作る', 'たまご・牛乳・さとうをまぜてカップに入れる', 'むして冷やす'],
  r_daigakuimo: ['さつまいもを切ってあげる', 'さとうのみつをからめる', 'ごまをふる'],
  r_crepe: ['うすく生地を焼く', 'ホイップした生クリームといちごをのせる', 'くるっと巻く'],
  r_yakiimo: ['さつまいもをアルミホイルで包む', 'じっくり焼いてほくほくに'],
  r_smoothie: ['全部をミキサーに入れる', 'なめらかになるまでまぜる'],
  r_avocadodon: ['アボカドとマグロを角切りにする', 'しょうゆであえてごはんにのせる'],
  r_lemonchicken: ['鶏むね肉をうすく切って焼く', 'バターとレモンでさっぱりソース'],
  r_tunamayo: ['ツナとマヨネーズをまぜる', 'ごはんで包んでにぎる', 'のりを巻く'],
  r_okranatto: ['オクラをさっとゆでて切る', 'なっとうとまぜてごはんにのせる'],
  r_edamame: ['えだまめを塩ゆでする', 'あつあつをどうぞ'],
  r_kabocha: ['かぼちゃを切る', 'だし・しょうゆ・さとうでやわらかくにる'],
  r_furofuki: ['大根を厚く切ってだしでにる', 'あまいみそをのせる'],
  r_broccolisalad: ['ブロッコリーをゆでる', 'ゆでたまごとマヨネーズであえる'],
  r_sausageitame: ['ウインナーとピーマンをいためる', 'ケチャップで味つけ'],
};
const ingName = (id) => id === 'anyfish' ? '釣った魚（なんでも）' : ITEMS[id] ? ITEMS[id].n : id;
const ingHave = (id, n) => GM.hasIng(id, n);
function recipeMemo(r, onlyMissing) {
  const lines = Object.entries(r.need).filter(([id, n]) => !onlyMissing || !ingHave(id, n)).map(([id, n]) => `□ ${ingName(id)}${n > 1 ? ` ×${n}` : ''}${ITEMS[id] && ITEMS[id].p ? `（${yen(ITEMS[id].p)}）` : ''}`);
  if (!lines.length) { toast('材料はもう全部そろっています！', 'good', 'check'); return null; }
  const n = { id: Date.now(), t: Date.now(), text: `【買い物メモ】${r.n}\n${lines.join('\n')}` };
  (S.notes ||= []).unshift(n); return n;
}
const RC_CAT = {
  yo: 'curry,omurice,pasta,toast,steak,hamburg,stew,hayashi,gratin,carbonara,napolitan,peperoncino,mentaipasta,pizzatoast,frenchtoast,sandwich,potesara,caesar,cornsoup,ebifry,omelette,baconegg,doria,lemonchicken,broccolisalad,sausageitame',
  chu: 'ramen,gyoza,yasaiitame,chahan,misoramen,mapo,tegyoza,harumaki,ebichili,hoikoro,kimchinabe,kimchichahan,yakisoba',
  sweet: 'hotcake,ichigodaifuku,chocobanana,pudding,daigakuimo,crepe,yakiimo,smoothie',
};
const rcCat = (r) => { const k = r.id.slice(2); for (const [c, l] of Object.entries(RC_CAT)) if (l.split(',').includes(k)) return c; return 'wa'; };
const rcState = { q: '' };
function openRecipes() {
  openPanel({ title: `レシピ（${RECIPES.length}品）`, icon: 'food', color: '#ff7a3a', tabs: [['all', 'すべて', 'food'], ['can', '今すぐ作れる', 'check'], ['wa', '和食', 'onigiri'], ['yo', '洋食', 'chef'], ['chu', '中華・韓国', 'flame'], ['sweet', 'おやつ', 'heart']], render(b, t, re) {
    const q = rcState.q.trim();
    const list = RECIPES.filter(r => (t === 'all' || (t === 'can' ? GM.canCook(r) : rcCat(r) === t)) && (!q || r.n.includes(q) || Object.keys(r.need).some(id => ingName(id).includes(q))));
    b.innerHTML = `<div class="note">${icon('info', 16)} 家のキッチン（コンロ）で作れます。材料はスーパーや魚市場・直売所で買えるよ。畑でとれた野菜も使えます</div>
      <input id="rcQ" type="search" placeholder="料理名や材料でさがす（例：たまご・カレー）" value="${esc(rcState.q)}" style="width:100%;margin:6px 0 10px">` + (list.length ? '' : '<div class="empty">見つかりませんでした</div>') +
      list.map(r => { const ok = GM.canCook(r), cost = Object.entries(r.need).reduce((a, [id, n]) => a + (ITEMS[id] && ITEMS[id].p && !ingHave(id, n) ? ITEMS[id].p : 0), 0);
        return `<button class="li" data-rc="${r.id}" style="width:100%;text-align:left">${icon('food', 26)}<div class="grow"><b>${esc(r.n)}</b><small>おなか +${r.eat}・気分 +${r.mood}・${r.min}分　${ok ? '<span style="color:#3ad86a">今すぐ作れる！</span>' : `足りない材料 ${yen(cost)}ぶん`}</small></div>${icon('next', 18)}</button>`; }).join('');
    bind(b, '[data-rc]', (el) => openRecipe(RECIPES.find(r => r.id === el.dataset.rc)));
    const qi = $('rcQ'); qi.oninput = () => { rcState.q = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { re(); const n = $('rcQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 350); };
  } });
}
function openRecipe(r) {
  openPanel({ title: r.n, icon: 'food', color: '#ff7a3a', render(b, t, re) {
    const steps = RECIPE_STEPS[r.id] || ['材料を用意する', '作る', 'できあがり'];
    b.innerHTML = `<div class="grid2"><div class="stat">${icon('food', 22)}<b>+${r.eat}</b><small>おなか</small></div><div class="stat">${icon('smile', 22)}<b>+${r.mood}</b><small>気分</small></div></div>
      <div class="sec" style="margin-top:10px">${icon('bag', 16)} 材料</div>
      <div class="list">${Object.entries(r.need).map(([id, n]) => { const h = ingHave(id, n); return `<div class="li">${icon(h ? 'check' : 'close', 20)}<div class="grow"><b>${esc(ingName(id))}${n > 1 ? ` ×${n}` : ''}</b><small>${h ? '持っている' : ITEMS[id] && ITEMS[id].p ? `スーパーで ${yen(ITEMS[id].p)}` : '釣りでゲット'}${ITEMS[id] && ITEMS[id].uses ? `・${ITEMS[id].uses}回分使える` : ''}</small></div></div>`; }).join('')}</div>
      <div class="grid" style="margin:10px 0"><button class="btn primary" id="rcMiss">${icon('note', 18)} 足りない材料をメモに保存</button><button class="btn" id="rcAll">${icon('note', 18)} 材料を全部メモに保存</button></div>
      <div class="sec">${icon('food', 16)} 作り方（${r.min}分）</div>
      <ol class="rcSteps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="acts"><button class="btn" id="rcNav">${icon('nav', 18)} 近くのスーパーへナビ</button><button class="btn" id="rcFloat">${icon('note', 18)} メモを横に出す</button></div>`;
    const save = (miss) => { const n = recipeMemo(r, miss); if (!n) return; AU.sfx('coin'); toast('メモ帳に保存しました', 'good', 'note'); openMemoFloat(n.id); };
    $('rcMiss').onclick = () => save(true); $('rcAll').onclick = () => save(false);
    $('rcNav').onclick = () => navTo(nearestOf('super'));
    $('rcFloat').onclick = () => openMemoFloat();
  } });
}

// =====================================================================
// 横に出すメモ（お店の画面を開いたまま見られる・□をタップでチェック）
// =====================================================================
let memoEl = null;
export function openMemoFloat(id) {
  S.notes ||= [];
  if (!memoEl) {
    memoEl = document.createElement('div'); memoEl.id = 'memoFloat'; document.body.appendChild(memoEl);
    memoEl.innerHTML = `<div class="mfHead" id="mfHead">${icon('note', 16)}<b>メモ</b><select id="mfSel"></select><button id="mfMin" title="小さく">−</button><button id="mfX" title="とじる">×</button></div><div class="mfBody" id="mfBody"></div>`;
    // ドラッグで動かす
    const head = memoEl.querySelector('#mfHead'); let d = null;
    head.onpointerdown = (e) => { if (e.target.closest('select,button')) return; const r = memoEl.getBoundingClientRect(); d = { x: e.clientX - r.left, y: e.clientY - r.top }; head.setPointerCapture(e.pointerId); };
    head.onpointermove = (e) => { if (!d) return; memoEl.style.left = Math.max(0, Math.min(innerWidth - 120, e.clientX - d.x)) + 'px'; memoEl.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - d.y)) + 'px'; memoEl.style.right = 'auto'; };
    head.onpointerup = () => { d = null; };
    memoEl.querySelector('#mfX').onclick = () => memoEl.classList.add('hidden');
    memoEl.querySelector('#mfMin').onclick = () => memoEl.classList.toggle('min');
    memoEl.querySelector('#mfSel').onchange = (e) => { memoEl.dataset.id = e.target.value; drawMemo(); };
    ['pointerdown', 'touchstart', 'wheel'].forEach(ev => memoEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
  }
  if (!S.notes.length) S.notes.unshift({ id: Date.now(), t: Date.now(), text: '【買い物メモ】\n□ ' });
  memoEl.dataset.id = id || memoEl.dataset.id || S.notes[0].id;
  if (!S.notes.find(n => n.id == memoEl.dataset.id)) memoEl.dataset.id = S.notes[0].id;
  memoEl.classList.remove('hidden', 'min'); drawMemo();
}
function drawMemo() {
  const n = S.notes.find(x => x.id == memoEl.dataset.id); if (!n) return;
  memoEl.querySelector('#mfSel').innerHTML = S.notes.slice(0, 30).map(x => `<option value="${x.id}" ${x.id == n.id ? 'selected' : ''}>${esc((x.text.split('\n')[0] || '（空のメモ）').slice(0, 18))}</option>`).join('');
  const lines = n.text.split('\n');
  memoEl.querySelector('#mfBody').innerHTML = lines.map((l, i) => /^[□☑]/.test(l) ? `<button class="mfLine ${l[0] === '☑' ? 'done' : ''}" data-ml="${i}">${l[0] === '☑' ? '☑' : '□'} <span>${esc(l.slice(1).trim())}</span></button>` : `<div class="mfText">${esc(l) || '&nbsp;'}</div>`).join('') + `<button class="mfEdit" id="mfEdit">${icon('pencil', 14)} 書きなおす</button>`;
  memoEl.querySelectorAll('[data-ml]').forEach(e => e.onclick = () => { const i = +e.dataset.ml, l = lines[i]; lines[i] = (l[0] === '☑' ? '□' : '☑') + l.slice(1); n.text = lines.join('\n'); n.t = Date.now(); AU.sfx('click'); drawMemo(); });
  memoEl.querySelector('#mfEdit').onclick = () => { const body = memoEl.querySelector('#mfBody'); body.innerHTML = `<textarea id="mfTx" style="width:100%;height:180px;resize:vertical">${esc(n.text)}</textarea><button class="mfEdit" id="mfDone">${icon('check', 14)} できた</button>`; body.querySelector('#mfTx').oninput = (e) => { n.text = e.target.value; n.t = Date.now(); }; body.querySelector('#mfDone').onclick = () => drawMemo(); };
}

// =====================================================================
// 現実にあるもの（v3.22.0）：神社・レンタカー・温泉・宝くじ・展望台・スタジアム・ゴルフ・スキー・バッティング
// =====================================================================
function openNenga() {
  const names = Object.entries(S.npc || {}).filter(([, r]) => r.f >= 1).map(([k]) => k.split('_')[0]);
  const y = GM.dateOf().y; S.nengaSent ||= [];
  openPanel({ title: '年賀状を出す', icon: 'mail', color: '#e8402a', render(b, t, re) {
    const sent = new Set(S.nengaSent.map(x => x.to));
    b.innerHTML = names.length ? `<div class="note">${icon('info', 16)} 出した人からは、1月1日にお返事がとどきます。1まい ${yen(85)}</div>` + names.map(n => `<div class="li">${icon('user', 24)}<div class="grow"><b>${esc(n)}さん</b></div>${sent.has(n) ? '<span class="chip acc">出した</span>' : `<button class="btn primary" data-ng="${esc(n)}">出す</button>`}</div>`).join('') : `<div class="empty">${icon('users', 44)}まだ仲よしの人がいません<div class="note">まちの人とおしゃべりして、仲よくなってね</div></div>`;
    bind(b, '[data-ng]', (el) => { if (S.money < 85) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-85, '年賀はがき'); S.nengaSent.push({ to: el.dataset.ng, y }); const r = S.npc && Object.entries(S.npc).find(([k]) => k.startsWith(el.dataset.ng)); if (r) r[1].f = Math.min(20, (r[1].f || 0) + 1); AU.sfx('coin'); toast(`${el.dataset.ng}さんに年賀状を出しました`, 'good', 'mail'); re(); });
  } });
}
Object.assign(SHOP_TABS, {
  // ---- 神社 ----
  jinja(b, f, c, re) {
    const d = GM.dateOf(), hatsu = d.mo === 1 && d.d <= 7, prayed = CI.cityDone('pray'), hd = S.hatsumode === d.y;
    b.innerHTML = `${hatsu ? `<div class="bankCard" style="background:linear-gradient(135deg,#c8302a,#e8a040)"><small>初詣</small><b>あけましておめでとう</b><small>${hd ? '今年の初詣はすみました' : 'お参りすると気分 +25・甘酒がもらえます'}</small></div>` : ''}
      <div class="item"><div class="row"><div class="ic">${icon('gift', 24)}</div><div><div class="nm">お参りする（おさいせん ${yen(100)}・1日1回）</div><div class="pr">気分 +${hatsu && !hd ? 25 : 8}</div></div></div><div class="acts"><button class="btn primary big" id="jjPray" ${prayed ? 'disabled' : ''}>${prayed ? '今日はお参りしました' : 'お参りする'}</button></div></div>
      <div class="item"><div class="row"><div class="ic">${icon('note', 24)}</div><div><div class="nm">おみくじ ${yen(100)}</div><div class="pr">今日の運だめし</div></div></div><div class="acts"><button class="btn primary" id="jjKuji">ひく</button></div></div>`;
    $('jjPray').onclick = () => { if (S.money < 100) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-100, 'おさいせん'); CI.markCity('pray'); AU.sfx('bell'); if (hatsu && !hd) { S.hatsumode = d.y; statUp({ mood: 25 }); GM.give('amazake', 1); dialog('初詣', 'パンパン！今年もいい年になりますように。\n甘酒をいただきました', [['ありがとう', null]]); } else { statUp({ mood: 8 }); toast('パンパン。いいことがありますように', 'good', 'gift'); } re(); };
    $('jjKuji').onclick = () => { if (S.money < 100) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-100, 'おみくじ'); const K = [['大吉', 'さいこうの一日になりそう！', 10], ['中吉', 'いいことがありそう', 6], ['小吉', 'ちいさな幸せが見つかるかも', 4], ['吉', 'おだやかな一日', 3], ['末吉', 'あとからいいことがあるよ', 2], ['凶', 'きをつけて。でも笑顔でいれば大丈夫', 0]]; const k = K[Math.floor(Math.random() * K.length)]; statUp({ mood: k[2] }); AU.sfx(k[2] >= 6 ? 'fanfare' : 'click'); dialog('おみくじ', `${k[0]}\n${k[1]}`, [['ありがとう', null]]); };
  },
  // ---- レンタカー ----
  rentacar(b, f, c, re) {
    const mine = S.cars.filter(x => x.rental), day = GM.dateOf().day;
    const list = CARS.filter(d => d.type !== 'bicycle' && d.p > 0).sort((a, b2) => a.p - b2.p);
    b.innerHTML = `${mine.length ? `<div class="sec">${icon('car', 16)} 借りている車</div>` + mine.map(x => `<div class="li">${icon('car', 24)}<div class="grow"><b>${esc(GM.carDef(x).n)}</b><small>返す日：あと${Math.max(0, x.rental.until - day)}日</small></div><button class="btn" data-rr="${x.uid}">返す</button></div>`).join('') : ''}
      <div class="note">${icon('info', 16)} 1日いくらで車を借りられます。借りた車はマイカーと同じように使えて、期限になると自動でお店に返ります（どのレンタカー屋でも返せます）。ナンバーは「わ」</div>
      <div class="grid">${list.map(d => itemCard({ name: d.n, ic: d.ev ? 'bolt' : 'car', price: `${yen(CI.rentPrice(d))} / 日`, desc: `${d.spd}km/h・${d.seats || 4}人乗り`, acts: `<button class="btn small primary" data-rt="${d.id}" data-days="1">1日</button><button class="btn small" data-rt="${d.id}" data-days="3">3日</button>` })).join('')}</div>`;
    bind(b, '[data-rt]', (el) => {
      const d = CARS.find(x => x.id === el.dataset.rt), days = +el.dataset.days, p = CI.rentPrice(d) * days;
      if (S.money < p) return toast('お金が足りません', 'bad', 'warn');
      GM.addMoney(-p, `レンタカー（${d.n}）`);
      const uid = 'r' + Date.now().toString(36), car = { uid, id: d.id, color: '#f2f2f2', fuel: d.fuel || 0, cond: 100, plate: 'わ ' + (10 + Math.floor(Math.random() * 89)) + '-' + (10 + Math.floor(Math.random() * 89)), odo: 1200, rental: { until: day + days } };
      const fx = f.doorX + Math.sin(f.rot) * 6, fz = f.doorZ + Math.cos(f.rot) * 6; car.pos = { x: fx, z: fz, h: f.rot };
      S.cars.push(car); api.spawnOwnedCar(car); AU.sfx('fanfare'); closeAll(); toast(`${d.n} を${days}日借りました。お店の前にあります`, 'good', 'car');
    });
    bind(b, '[data-rr]', (el) => { const x = S.cars.find(y => y.uid === el.dataset.rr); if (!x) return; if (api.curVeh && api.curVeh.uid === x.uid) return toast('車からおりてから返してね', 'bad', 'warn'); S.cars = S.cars.filter(y => y !== x); api.removeCar(x.uid); AU.sfx('click'); toast('レンタカーを返しました。ありがとうございました', 'good', 'car'); re(); });
  },
  // ---- 温泉旅館 ----
  onsen(b, f, c, re) {
    b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('bath', 24)}</div><div><div class="nm">日帰り温泉 ${yen(900)}</div><div class="pr">40分・清潔 +70・気分 +15・ねむけ −10</div></div></div><div class="ds">露天風呂につかって、のんびり</div><div class="acts"><button class="btn primary big" id="osDay">入る</button></div></div>
      <div class="item"><div class="row"><div class="ic">${icon('bed', 24)}</div><div><div class="nm">1泊2食つき ${yen(6000)}</div><div class="pr">次の日の朝7時まで・ぜんぶのゲージがまんたん</div></div></div><div class="ds">夕ごはんは豪華な会席料理、朝ごはんつき。温泉にも何回でも入れます</div><div class="acts"><button class="btn primary big" id="osStay">泊まる</button></div></div>`;
    $('osDay').onclick = () => { if (S.money < 900) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-900, '日帰り温泉'); closePanel(); api.fade(() => { api.fastForward(40); statUp({ hyg: 70, mood: 15, sleep: -10 }); toast('いいお湯だった〜', 'gold', 'bath'); AU.sfx('splash'); }); };
    $('osStay').onclick = () => { if (S.money < 6000) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-6000, '温泉旅館'); closePanel(); api.fade(() => { const d = GM.dateOf(); let mins = ((24 - d.h) * 60 - d.mi) + 7 * 60; if (d.h < 4) mins -= 24 * 60; api.fastForward(Math.max(60, mins)); Object.assign(S.stats, { hunger: 95, sleep: 0, hyg: 100 }); statUp({ mood: 30 }); dialog('湯けむりの宿', 'おはようございます。よく眠れましたか？\nおなかも気分もまんたん！', [['また来ます', null]]); AU.sfx('bell'); }); };
  },
  // ---- 宝くじ ----
  lotto(b, f, c, re) {
    const mine = (S.lotto || []).filter(t => !t.done);
    b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('ticket', 24)}</div><div><div class="nm">ジャンボ宝くじ 1まい ${yen(CI.JUMBO)}</div><div class="pr">1等 1,000,000円！</div></div></div><div class="ds">毎月1日に、その前に買ったくじの抽選があります。結果はポストにとどきます（いま ${mine.length}まい持っています）</div>
      <div class="acts"><button class="btn primary" data-jb="1">1まい</button><button class="btn" data-jb="10">10まい</button></div></div>
      <div class="item"><div class="row"><div class="ic">${icon('star', 24)}</div><div><div class="nm">スクラッチ 1まい ${yen(CI.SCRATCH)}</div><div class="pr">その場でけずって当たりがわかる</div></div></div><div class="ds">★★★ 100,000円・７７７ 10,000円・￥￥￥ 1,000円・♣♣♣ 200円</div><div class="acts"><button class="btn primary big" id="scBuy">買ってけずる</button></div></div>`;
    bind(b, '[data-jb]', (el) => { const n = +el.dataset.jb, p = CI.JUMBO * n; if (S.money < p) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-p, 'ジャンボ宝くじ'); const d = GM.dateOf(), draw = d.day - d.d + 1 + 30; for (let k = 0; k < n; k++) (S.lotto ||= []).push({ n: Math.floor(Math.random() * 1e9), no: `${String.fromCharCode(65 + Math.floor(Math.random() * 26))}組 ${String(Math.floor(Math.random() * 1e6)).padStart(6, '0')}`, draw, done: false }); AU.sfx('coin'); toast(`ジャンボ宝くじを${n}まい買いました。来月1日に抽選！`, 'good', 'ticket'); re(); });
    $('scBuy').onclick = () => { if (S.money < CI.SCRATCH) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-CI.SCRATCH, 'スクラッチ'); scratchGame(re); };
  },
  // ---- 展望タワー ----
  observ(b, f, c, re) {
    b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('eye', 24)}</div><div><div class="nm">展望台（高さ150m） ${yen(1000)}</div><div class="pr">気分 +12</div></div></div><div class="ds">エレベーターで一気に上へ。ドラッグやジョイスティックでまわりを見わたせて、望遠鏡でズームもできます。夜景もきれい！</div><div class="acts"><button class="btn primary big" id="obGo">${icon('eye', 20)} のぼる</button></div></div>`;
    $('obGo').onclick = () => { if (S.money < 1000) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-1000, '展望台'); closeAll(); api.startObserve(f); };
  },
  // ---- スタジアム ----
  stadium(b, f, c, re) {
    const d = GM.dateOf(), undo = d.mo === 10 && d.d === 10;
    b.innerHTML = `${undo ? `<div class="item" style="border:2px solid #e8402a"><div class="row"><div class="ic">${icon('flag', 24)}</div><div><div class="nm">まちの運動会（今日だけ・無料）</div><div class="pr">かけっこ・玉入れ</div></div></div><div class="acts"><button class="btn primary big" id="udGo" ${CI.cityDone('undokai') ? 'disabled' : ''}>${CI.cityDone('undokai') ? '参加しました' : '参加する'}</button></div></div>` : ''}
      <div class="item"><div class="row"><div class="ic">${icon('trophy', 24)}</div><div><div class="nm">プロ野球の観戦 ${yen(1800)}</div><div class="pr">気分 +15〜30</div></div></div><div class="ds">まちライフ・スターズ vs みなとオーシャンズ。応援するとチームが強くなる！</div><div class="acts"><button class="btn primary" data-wt="base">観戦する</button></div></div>
      <div class="item"><div class="row"><div class="ic">${icon('trophy', 24)}</div><div><div class="nm">サッカーの観戦 ${yen(1600)}</div><div class="pr">気分 +15〜30</div></div></div><div class="ds">まちライフFC vs ほしぞらユナイテッド</div><div class="acts"><button class="btn primary" data-wt="soc">観戦する</button></div></div>`;
    bind(b, '[data-wt]', (el) => { const base = el.dataset.wt === 'base', p = base ? 1800 : 1600; if (S.money < p) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-p, base ? '野球観戦' : 'サッカー観戦'); watchGame(b, base, re); });
    if ($('udGo')) $('udGo').onclick = () => { CI.markCity('undokai'); undokaiGame(b, re); };
  },
  golf(b, f, c, re) { b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('flag', 24)}</div><div><div class="nm">ボール20球 ${yen(600)}</div><div class="pr">気分 +10〜</div></div></div><div class="ds">パワーと方向をタイミングよく決めて、遠くのグリーンをねらおう。ベスト ${S.golfBest ? S.golfBest + 'ヤード' : 'なし'}</div><div class="acts"><button class="btn primary big" id="gfGo">打つ</button></div></div>`; $('gfGo').onclick = () => { if (S.money < 600) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-600, 'ゴルフ練習場'); golfGame(b, re); }; },
  batting(b, f, c, re) { b.innerHTML = `<div class="item"><div class="row"><div class="ic">${icon('target', 24)}</div><div><div class="nm">1ゲーム（15球） ${yen(300)}</div><div class="pr">ホームランで賞品！</div></div></div><div class="ds">ボールがホームベースに来た瞬間にタップ！ちょうどいいとホームラン。ベスト ${S.batBest != null ? S.batBest + '本' : 'なし'}</div><div class="acts"><button class="btn primary big" id="btGo">打席に立つ</button></div></div>`; $('btGo').onclick = () => { if (S.money < 300) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-300, 'バッティングセンター'); battingGame(b, re); }; },
  ski(b, f, c, re) {
    const mo = GM.dateOf().mo, open = [12, 1, 2, 3].includes(mo);
    b.innerHTML = open ? `<div class="item"><div class="row"><div class="ic">${icon('snow', 24)}</div><div><div class="nm">リフト券（1回すべる） ${yen(1200)}</div><div class="pr">気分 +12〜</div></div></div><div class="ds">左右でよけながら、旗の間を通ってすべりおりよう。木にぶつかると転ぶよ。ベスト ${S.skiBest ? S.skiBest + '点' : 'なし'}</div><div class="acts"><button class="btn primary big" id="skGo">すべる</button></div></div>` : `<div class="empty">${icon('snow', 44)}シーズンオフです<div class="note">スキー場は12月〜3月だけオープンします。冬になったら来てね</div></div>`;
    if ($('skGo')) $('skGo').onclick = () => { if (S.money < 1200) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-1200, 'スキー場'); skiGame(b, re); };
  },
});

// ---------- ミニゲーム共通：キャンバスとループ ----------
function gameCanvas(b, h = 360) { b.innerHTML = `<div style="position:relative"><canvas id="mgCv" style="width:100%;height:${h}px;border-radius:16px;touch-action:none;display:block"></canvas><div id="mgHud" style="position:absolute;left:10px;top:8px;right:10px;display:flex;justify-content:space-between;font-weight:800;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none"></div></div><div class="phBtns" id="mgBtns" style="margin-top:10px"></div>`; const cv = $('mgCv'), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio); cv.width = r.width * dpr; cv.height = h * dpr; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return { cv, g, W: r.width, H: h }; }
function loop(fn) { let last = performance.now(), on = true; const tick = (t) => { if (!on) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; if (fn(dt) === false) { on = false; return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); const s = stack[stack.length - 1]; if (s) { const prev = s.onClose; s.onClose = () => { on = false; prev && prev(); }; } return () => { on = false; }; }

// ---------- スクラッチ ----------
function scratchGame(re) {
  const res = CI.scratchDraw();
  openPanel({ title: 'スクラッチ', icon: 'star', color: '#e8b020', render(b) {
    b.innerHTML = `<div class="note">${icon('info', 16)} 銀色のところを指でけずってね。3つそろったら当たり！</div><div style="position:relative;width:100%;max-width:420px;margin:10px auto;aspect-ratio:3/1"><div style="position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${res.cells.map(s => `<div style="background:#fff8d8;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:52px;font-weight:900;color:#d8402a">${s === '¥' ? '￥' : s}</div>`).join('')}</div><canvas id="scCv" style="position:absolute;inset:0;width:100%;height:100%;border-radius:14px;touch-action:none"></canvas></div><div id="scRes" class="phTip" style="color:var(--text)"></div>`;
    const cv = $('scCv'), r = cv.getBoundingClientRect(); cv.width = r.width; cv.height = r.height; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, r.width, r.height); gr.addColorStop(0, '#c8ccd2'); gr.addColorStop(0.5, '#f2f4f6'); gr.addColorStop(1, '#a8acb2'); g.fillStyle = gr; g.fillRect(0, 0, r.width, r.height);
    g.fillStyle = '#8a8e94'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText('ここをけずってね', r.width / 2, r.height / 2 + 7);
    g.globalCompositeOperation = 'destination-out'; let down = false, done = false;
    const scrape = (e) => { const q = cv.getBoundingClientRect(); g.beginPath(); g.arc(e.clientX - q.left, e.clientY - q.top, 22, 0, 7); g.fill(); };
    const check = () => { if (done) return; const d = g.getImageData(0, 0, cv.width, cv.height).data; let clear = 0; for (let i = 3; i < d.length; i += 64) if (d[i] === 0) clear++; if (clear / (d.length / 64) > 0.6) { done = true; cv.style.transition = 'opacity .4s'; cv.style.opacity = 0; const t = $('scRes'); if (res.prize) { GM.addMoney(res.prize, 'スクラッチ'); AU.sfx('fanfare'); t.innerHTML = `当たり！ ${yen(res.prize)}`; } else { AU.sfx('error'); t.textContent = 'ざんねん、はずれ…'; } setTimeout(() => { if ($('scRes')) $('scRes').insertAdjacentHTML('afterend', `<div class="acts" style="justify-content:center"><button class="btn primary" id="scMore">もう1まい（${yen(CI.SCRATCH)}）</button></div>`); if ($('scMore')) $('scMore').onclick = () => { if (S.money < CI.SCRATCH) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-CI.SCRATCH, 'スクラッチ'); closePanel(); scratchGame(re); }; }, 300); } };
    cv.onpointerdown = (e) => { down = true; cv.setPointerCapture(e.pointerId); scrape(e); }; cv.onpointermove = (e) => { if (down) { scrape(e); AU.sfx && 0; } }; cv.onpointerup = () => { down = false; check(); };
  } });
}

// ---------- スポーツ観戦 ----------
function watchGame(b, base, re) {
  const T = base ? ['まちライフ・スターズ', 'みなとオーシャンズ'] : ['まちライフFC', 'ほしぞらユナイテッド'], sc = [0, 0], log = [];
  let step = 0, cheer = 0, timer = null; const N = base ? 9 : 2;
  const draw = () => { b.innerHTML = `<div class="bankCard" style="background:linear-gradient(135deg,#1a5a2a,#2a8a4a)"><small>${base ? `${Math.min(N, Math.floor(step / 2) + 1)}回${step % 2 ? '裏' : '表'}` : step < N ? `${step ? '後半' : '前半'}` : '試合終了'}</small><b style="font-size:34px">${sc[0]} - ${sc[1]}</b><small>${T[0]}（応援中）　vs　${T[1]}</small></div>
    <div class="list" style="max-height:180px;overflow:auto">${log.slice(-6).reverse().map(l => `<div class="li"><small>${l}</small></div>`).join('')}</div>
    <div class="acts" style="margin-top:8px"><button class="btn primary big" id="wgCheer" ${step >= (base ? N * 2 : N) ? 'disabled' : ''}>${icon('heart', 20)} 応援する！（${cheer}）</button></div>`; if ($('wgCheer')) $('wgCheer').onclick = () => { cheer++; AU.sfx('click'); const e = $('wgCheer'); e.innerHTML = `${icon('heart', 20)} 応援する！（${cheer}）`; }; };
  const end = () => { clearInterval(timer); const win = sc[0] > sc[1], md = 15 + (win ? 15 : 0); statUp({ mood: md }); GM.emit('watch'); AU.sfx(win ? 'fanfare' : 'bell'); log.push(win ? `<b>${T[0]}の勝ち！</b>` : sc[0] === sc[1] ? '<b>引き分け</b>' : `<b>${T[1]}の勝ち…</b>`); draw(); b.insertAdjacentHTML('beforeend', `<div class="note">試合終了！ 気分 +${md}</div><div class="acts"><button class="btn" id="wgBack">もどる</button></div>`); $('wgBack').onclick = () => re(); };
  const tick = () => {
    const my = base ? step % 2 === 1 : true, boost = Math.min(0.25, cheer * 0.01);
    if (base) { const ev = Math.random(); const t = step % 2 ? 0 : 1, p = t === 0 ? 0.3 + boost : 0.28; if (ev < p) { const r = 1 + (Math.random() < 0.25 ? Math.floor(Math.random() * 3) : 0); sc[t] += r; log.push(`${T[t]}、${r > 1 ? `${r}点のタイムリー！` : 'ホームラン！'.slice(0, Math.random() < 0.3 ? 6 : 0) || 'ヒットで1点！'}`); } else log.push(`${T[t]}、三者凡退`); step++; if (step >= N * 2) return end(); }
    else { for (let k = 0; k < 3; k++) { const ev = Math.random(); if (ev < 0.18 + boost) { sc[0]++; log.push(`${T[0]} ゴール！！`); } else if (ev > 0.84) { sc[1]++; log.push(`${T[1]} にゴールをきめられた…`); } else log.push(['おしいシュート！', 'キーパーのナイスセーブ', 'コーナーキック', 'ドリブル突破！'][Math.floor(Math.random() * 4)]); } step++; if (step >= N) return end(); }
    cheer = Math.floor(cheer * 0.5); draw();
  };
  draw(); timer = setInterval(() => { if (!$('wgCheer')) { clearInterval(timer); return; } tick(); }, base ? 2200 : 3500);
}

// ---------- 運動会：連打でかけっこ ----------
function undokaiGame(b, re) {
  const { g, W, H } = gameCanvas(b, 260); let me = 0, cpu = [0, 0, 0], t = 0, done = false;
  $('mgBtns').innerHTML = `<button class="btn primary big" id="udTap" style="min-width:60%">はしる！（れんだ）</button>`;
  $('udTap').onpointerdown = (e) => { e.preventDefault(); if (!done) me += 2.6; };
  loop((dt) => {
    t += dt; if (!done) cpu = cpu.map((c, i) => c + dt * (11 + i * 1.5 + Math.random() * 3));
    g.fillStyle = '#c8784a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 40 + i * 55); g.lineTo(W, 40 + i * 55); g.stroke(); }
    g.fillStyle = '#fff'; g.fillRect(W - 40, 20, 6, H - 40);
    const pos = (v) => 20 + Math.min(1, v / 100) * (W - 80);
    [me, ...cpu].forEach((v, i) => { g.font = '30px sans-serif'; g.fillText(i === 0 ? '🏃' : '🏃‍♂️', pos(v), 60 + i * 55); });
    g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText('あなた', 8, 30);
    if (!done && (me >= 100 || cpu.some(c => c >= 100))) {
      done = true; const rank = 1 + cpu.filter(c => c > me).length; const prize = [0, 5000, 2000, 1000, 500][rank];
      GM.addMoney(prize, '運動会の賞品'); statUp({ mood: 20 - rank * 3 }); AU.sfx(rank === 1 ? 'fanfare' : 'bell');
      setTimeout(() => { b.innerHTML = `<div class="empty">${icon('trophy', 48)}<h2>${rank}位！</h2><div>賞品 ${yen(prize)}・気分 +${20 - rank * 3}</div><button class="btn primary big" id="udOk">とじる</button></div>`; $('udOk').onclick = () => re(); }, 600); return false;
    }
  });
}

// ---------- ゴルフ：パワーと方向 ----------
function golfGame(b, re) {
  const { g, W, H } = gameCanvas(b, 320); let ball = 0, best = 0, phase = 'pow', pow = 0, dir = 0, t = 0, fly = null, shots = [];
  const btns = () => { $('mgBtns').innerHTML = `<button class="btn primary big" id="gfHit" style="min-width:60%">${phase === 'pow' ? 'パワーを決める' : phase === 'dir' ? '方向を決める' : '…'}</button><button class="btn" id="gfQ">おわる</button>`; $('gfHit').onpointerdown = (e) => { e.preventDefault(); press(); }; $('gfQ').onclick = () => finish(); };
  const press = () => { if (phase === 'pow') { phase = 'dir'; AU.sfx('click'); } else if (phase === 'dir') { phase = 'fly'; const carry = 60 + pow * 220 * (1 - Math.abs(dir) * 0.5), side = dir * 60; fly = { t: 0, carry, side }; AU.sfx('chop'); } btns(); };
  const finish = () => { const md = 10 + Math.round(best / 30); statUp({ mood: md }); if (best > (S.golfBest || 0)) S.golfBest = best; b.innerHTML = `<div class="empty">${icon('flag', 48)}<h2>ベスト ${best}ヤード</h2><div>気分 +${md}</div><button class="btn primary big" id="gfOk">とじる</button></div>`; $('gfOk').onclick = () => re(); return false; };
  btns();
  loop((dt) => {
    t += dt; if (phase === 'pow') pow = 0.5 - Math.cos(t * 3.2) * 0.5; if (phase === 'dir') dir = Math.sin(t * 4);
    // 横から見た打ちっぱなし
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#8ac8ff'); sky.addColorStop(1, '#d8f0ff'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#5ab84a'; g.fillRect(0, H - 60, W, 60); const px = (y) => 40 + y / 300 * (W - 80);
    for (let y = 50; y <= 300; y += 50) { g.fillStyle = '#fff'; g.fillRect(px(y), H - 64, 2, 8); g.font = '11px sans-serif'; g.fillText(y + 'y', px(y) - 10, H - 40); }
    g.font = '26px sans-serif'; g.fillText('🏌️', 14, H - 64);
    if (fly) { fly.t += dt * 1.2; const k = Math.min(1, fly.t), x = px(fly.carry * k), y = H - 60 - Math.sin(k * Math.PI) * (fly.carry * 0.55); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); if (k >= 1) { const yd = Math.round(fly.carry); shots.push(yd); best = Math.max(best, yd); ball++; fly = null; AU.sfx(yd > 230 ? 'fanfare' : 'coin'); toast(`${yd}ヤード！${Math.abs(dir) < 0.15 ? ' まっすぐ！' : dir > 0 ? ' 右に曲がった' : ' 左に曲がった'}`, yd > 230 ? 'gold' : '', 'flag'); if (ball >= 20) return finish(); phase = 'pow'; t = 0; btns(); } }
    // メーター
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(W - 40, 20, 18, 140); g.fillStyle = '#ffd23a'; const pv = phase === 'pow' ? pow : (fly || phase === 'dir') ? pow : 0; g.fillRect(W - 40, 160 - pv * 140, 18, pv * 140);
    if (phase === 'dir') { g.strokeStyle = '#ff4a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, 40); g.lineTo(W / 2 + dir * 80, 40 - 22); g.stroke(); g.fillStyle = '#fff'; g.fillText('↑', W / 2 - 6, 70); }
    $('mgHud') && ($('mgHud').innerHTML = `<span>${ball + 1} / 20球</span><span>ベスト ${best}y</span>`);
  });
}

// ---------- バッティング：タイミング ----------
function battingGame(b, re) {
  const { g, W, H } = gameCanvas(b, 340); let n = 0, hr = 0, hits = 0, ball = null, wait = 1, msg = '', msgT = 0;
  $('mgBtns').innerHTML = `<button class="btn primary big" id="btSw" style="min-width:60%">打つ！</button>`;
  $('btSw').onpointerdown = (e) => { e.preventDefault(); swing(); };
  const swing = () => { if (!ball || ball.hit) return; const d = ball.z - 1; AU.sfx('chop'); const a = Math.abs(d);
    if (a < 0.05) { hr++; hits++; msg = 'ホームラン！！'; AU.sfx('fanfare'); } else if (a < 0.12) { hits++; msg = 'ヒット！'; AU.sfx('coin'); } else if (a < 0.2) { msg = 'ファウル'; } else { msg = d < 0 ? 'はやすぎ！' : 'おそい！'; }
    ball.hit = msg; msgT = 1.1; };
  loop((dt) => {
    g.fillStyle = '#1a3a2a'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a5a3a'; g.beginPath(); g.moveTo(W / 2 - 30, 60); g.lineTo(W / 2 + 30, 60); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(W / 2, 40, 16, 0, 7); g.fill(); g.fillStyle = '#1a1a1a'; g.font = 'bold 10px sans-serif'; g.fillText('HR', W / 2 - 8, 44);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2 - 34, H - 30); g.lineTo(W / 2 + 34, H - 30); g.lineTo(W / 2 + 34, H - 14); g.lineTo(W / 2, H - 4); g.lineTo(W / 2 - 34, H - 14); g.fill();
    if (!ball) { wait -= dt; if (wait <= 0) { if (n >= 15) { statUp({ mood: 8 + hr * 3 + hits }); if (hr > (S.batBest ?? -1)) S.batBest = hr; b.innerHTML = `<div class="empty">${icon('target', 48)}<h2>ホームラン ${hr}本・ヒット ${hits}本</h2><div>気分 +${8 + hr * 3 + hits}${hr >= 5 ? '　賞品 3,000円！' : ''}</div><button class="btn primary big" id="btOk">とじる</button></div>`; if (hr >= 5) GM.addMoney(3000, 'ホームラン賞'); $('btOk').onclick = () => re(); return false; } n++; ball = { z: 0, v: 0.55 + Math.random() * 0.45, curve: (Math.random() - 0.5) * 0.4 }; } }
    else { ball.z += ball.v * dt; const z = ball.z, x = W / 2 + Math.sin(z * Math.PI) * ball.curve * 60, y = 70 + z * (H - 110), r = 3 + z * 16;
      if (ball.hit && /ヒット|ホームラン/.test(ball.hit)) { ball.fly = (ball.fly || 0) + dt; g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H - 40 - ball.fly * 300, Math.max(2, 14 - ball.fly * 14), 0, 7); g.fill(); if (ball.fly > 1) { ball = null; wait = 0.8; } }
      else { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (z > 1.25) { if (!ball.hit) { msg = '見のがし…'; msgT = 0.9; } ball = null; wait = 0.8; } } }
    if (msgT > 0) { msgT -= dt; g.fillStyle = '#ffd23a'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText(msg, W / 2, H / 2); g.textAlign = 'left'; }
    $('mgHud') && ($('mgHud').innerHTML = `<span>${n} / 15球</span><span>HR ${hr}・ヒット ${hits}</span>`);
  });
}

// ---------- スキー：よけながら旗の間を通る ----------
function skiGame(b, re) {
  const { g, W, H } = gameCanvas(b, 400); let x = W / 2, v = 120, t = 0, score = 0, fall = 0, objs = [], spawn = 0, dist = 0, L = false, R = false;
  $('mgBtns').innerHTML = `<button class="btn big" id="skL" style="min-width:30%">◀ 左</button><button class="btn big" id="skR" style="min-width:30%">右 ▶</button>`;
  const hold = (id, set) => { const e = $(id); e.onpointerdown = (ev) => { ev.preventDefault(); set(true); }; e.onpointerup = e.onpointerleave = () => set(false); };
  hold('skL', (v2) => L = v2); hold('skR', (v2) => R = v2);
  loop((dt) => {
    t += dt; if (fall > 0) fall -= dt; else { v = Math.min(330, v + dt * 9); dist += v * dt; }
    const steer = (R ? 1 : 0) - (L ? 1 : 0) + (api.inputMx ? api.inputMx() : 0); x = Math.max(20, Math.min(W - 20, x + steer * 240 * dt));
    spawn -= dt * v / 120; if (spawn <= 0) { spawn = 0.55; if (Math.random() < 0.55) { const gx = 60 + Math.random() * (W - 120); objs.push({ k: 'gate', x: gx, y: H + 20 }); } else objs.push({ k: 'tree', x: 20 + Math.random() * (W - 40), y: H + 20 }); }
    g.fillStyle = '#f4f8fc'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(160,190,220,0.25)'; g.fillRect((i * 97 + t * 30) % W, (i * 53 + dist * 0.6) % H, 40, 2); }
    for (const o of objs) { o.y -= (fall > 0 ? 0 : v) * dt;
      if (o.k === 'tree') { g.font = '30px sans-serif'; g.fillText('🌲', o.x - 15, o.y + 10); if (!o.hit && Math.abs(o.x - x) < 18 && Math.abs(o.y - 90) < 18) { o.hit = true; fall = 1.2; v = 80; AU.sfx('error'); toast('ころんだ！', 'bad', 'snow'); } }
      else { g.fillStyle = '#e8402a'; g.fillRect(o.x - 34, o.y - 14, 4, 22); g.fillStyle = '#2a6ad8'; g.fillRect(o.x + 30, o.y - 14, 4, 22); if (!o.pass && o.y < 90) { o.pass = true; if (Math.abs(o.x - x) < 32) { score += 10; AU.sfx('coin'); } } } }
    objs = objs.filter(o => o.y > -40);
    g.font = '30px sans-serif'; g.save(); g.translate(x, 90); if (fall > 0) g.rotate(fall * 6); g.fillText('⛷️', -15, 10); g.restore();
    $('mgHud') && ($('mgHud').innerHTML = `<span>${Math.round(v / 3)}km/h</span><span>${Math.round(score)}点・のこり ${Math.max(0, Math.ceil(45 - t))}秒</span>`);
    if (t >= 45) { const md = 12 + Math.round(score / 20); statUp({ mood: md }); if (score > (S.skiBest || 0)) S.skiBest = score; AU.sfx('fanfare'); b.innerHTML = `<div class="empty">${icon('snow', 48)}<h2>${score}点！</h2><div>気分 +${md}</div><button class="btn primary big" id="skOk">とじる</button></div>`; $('skOk').onclick = () => re(); return false; }
  });
}

// ---------- 自動販売機（当たりつき） ----------
export function openVending() {
  const D = [['water', 110], ['tea', 140], ['sports', 150], ['juice', 150], ['coffee_s', 130], ['milk_tea', 150], ['energy', 210], ['coffee_milk', 140]].filter(([id]) => ITEMS[id]);
  openPanel({ title: '自動販売機', icon: 'bottle', color: '#d8302a', render(b, t, re) {
    b.innerHTML = `<div class="note">${icon('star', 16)} 当たりが出たら、もう1本！（15本に1本くらい）</div><div class="grid">${D.map(([id, p]) => itemCard({ name: ITEMS[id].n, ic: ITEMS[id].ic, price: yen(p), desc: effectText(ITEMS[id]), acts: `<button class="btn small primary" data-vb="${id}" data-vp="${p}">買う</button>` })).join('')}</div><div id="vdRes" class="phTip" style="color:var(--text)"></div>`;
    bind(b, '[data-vb]', (el) => {
      const id = el.dataset.vb, p = +el.dataset.vp; if (S.money < p) return toast('お金が足りません', 'bad', 'warn');
      GM.addMoney(-p, '自動販売機'); GM.give(id, 1); AU.sfx('buy');
      const lucky = Math.random() < 1 / 15, r = $('vdRes');
      if (lucky) { GM.give(id, 1); AU.sfx('fanfare'); r.innerHTML = `ピピピピ…７７７７！<b>当たり！</b> もう1本 ${esc(ITEMS[id].n)} をもらった`; }
      else r.innerHTML = `ガコン。${esc(ITEMS[id].n)} が出てきた（ピピピ…はずれ）`;
    });
  } });
}
// ---------- コインロッカー（駅ごと） ----------
export function openLocker(f) {
  const st = PL.stationOf(f); if (!st) return; const L = (S.lockers ||= {}), key = st.idx, FEE = 300;
  openPanel({ title: `コインロッカー（${st.name}）`, icon: 'box', color: '#4a8ad8', render(b, t, re) {
    const box = L[key] || { items: {} }, inBox = Object.entries(box.items).filter(([, n]) => n > 0), bag = Object.entries(S.inv || {}).filter(([id, n]) => n > 0 && ITEMS[id] && id !== 'kippu');
    b.innerHTML = `<div class="note">${icon('info', 16)} 1回 ${yen(FEE)}（あずけ始めるとき）。荷物はこの駅のロッカーに入っています。いつでも取り出せます</div>
      <div class="sec">${icon('box', 16)} ロッカーの中（${inBox.length}種類）</div>${inBox.length ? `<div class="acts" style="margin-bottom:6px"><button class="btn primary" id="lkAll">ぜんぶ取り出す</button></div>` + inBox.map(([id, n]) => `<div class="li">${icon(ITEMS[id].ic || 'box', 22)}<div class="grow"><b>${esc(ITEMS[id].n)} ×${n}</b></div><button class="btn" data-lo="${id}">取り出す</button></div>`).join('') : '<div class="note">からっぽです</div>'}
      <div class="sec" style="margin-top:10px">${icon('bag', 16)} バッグの中</div>${bag.map(([id, n]) => `<div class="li">${icon(ITEMS[id].ic || 'box', 22)}<div class="grow"><b>${esc(ITEMS[id].n)} ×${n}</b></div><button class="btn" data-li="${id}" data-n="1">1こ</button>${n > 1 ? `<button class="btn" data-li="${id}" data-n="${n}">ぜんぶ</button>` : ''}</div>`).join('') || '<div class="note">バッグはからっぽです</div>'}`;
    bind(b, '[data-li]', (el) => { const id = el.dataset.li, n = +el.dataset.n; const empty = !L[key] || !Object.values(L[key].items).some(v => v > 0); if (empty) { if (S.money < FEE) return toast('お金が足りません', 'bad', 'warn'); GM.addMoney(-FEE, 'コインロッカー'); L[key] = { items: {}, at: Date.now() }; } if (!GM.take(id, n)) return; L[key].items[id] = (L[key].items[id] || 0) + n; AU.sfx('click'); toast(`${ITEMS[id].n} をあずけました`, 'good', 'box'); re(); });
    bind(b, '[data-lo]', (el) => { const id = el.dataset.lo, n = L[key].items[id]; GM.give(id, n); delete L[key].items[id]; AU.sfx('click'); re(); });
    if ($('lkAll')) $('lkAll').onclick = () => { for (const [id, n] of Object.entries(L[key].items)) if (n > 0) GM.give(id, n); L[key].items = {}; AU.sfx('coin'); toast('ぜんぶ取り出しました', 'good', 'box'); re(); };
  } });
}

// ---------- 路線バス ----------
export function openBusStop(s) {
  const ln = s.line, N = ln.stops.length;
  openPanel({ title: `バス停「${TR.nameOf(s)}」`, icon: 'bus', color: '#2a8ad8', render(b) {
    const w = TR.nextBus(s);
    b.innerHTML = `<div class="bankCard" style="background:linear-gradient(135deg,#1a5a9a,#2a8ad8)"><small>まちバス ${ln.id}番（ぐるっと回る循環バス）</small><b>つぎのバスまで ${w}分</b><small>${TR.BUS_HEAD}分ごとに来ます・運賃 ${yen(TR.BUS_FARE)}（どこまで乗っても同じ）</small></div>
      <div class="sec">${icon('route', 16)} 行き先をえらんで乗る</div>
      ${Array.from({ length: N - 1 }, (_, i) => ln.stops[(s.k + 1 + i) % N]).map((t, i) => `<div class="li">${icon('bus', 22)}<div class="grow"><b>${esc(TR.nameOf(t))}</b><small>${i + 1}つ先のバス停</small></div><button class="btn primary" data-bs="${t.k}">乗る</button></div>`).join('')}
      <div class="note">${icon('info', 16)} バスが来るまで待ってから乗ります。乗っているあいだは窓から景色が見えます</div>`;
    bind(b, '[data-bs]', (el) => { if (S.money < TR.BUS_FARE) return toast('お金が足りません', 'bad', 'warn'); const to = ln.stops[+el.dataset.bs]; closeAll(); api.busGo(s, to); });
  } });
}
// ---------- タクシー ----------
let meterEl = null;
export function taxiMeter(v) { if (!meterEl) { meterEl = document.createElement('div'); meterEl.id = 'taxiMeter'; document.body.appendChild(meterEl); } if (v == null) { meterEl.classList.add('hidden'); return; } meterEl.classList.remove('hidden'); meterEl.innerHTML = `<small>料金メーター</small><b>${yen(v)}</b>`; }
function openTaxiMap() {
  const R = 3000, px = api.P.x, pz = api.P.z, st = { sel: api.navTarget() ? [...api.navTarget()] : null };
  openPanel({ title: 'タクシーをよぶ', icon: 'taxi', color: '#e8b020', render(b) {
    b.innerHTML = `<div class="note">${icon('info', 16)} 地図をタップして行き先をえらんでね（3km以内）。料金は はじめの1kmが500円、そのあと300mごとに100円です${api.navTarget() ? '。ナビの目的地がえらばれています' : ''}</div>
      <div style="position:relative;width:100%;height:52vh;margin:8px 0;border-radius:14px;overflow:hidden"><canvas id="txCv" style="width:100%;height:100%;touch-action:none"></canvas></div>
      <div style="display:flex;gap:8px;align-items:center"><div class="grow" id="txInfo" style="flex:1">行き先をえらんでください</div><button class="btn primary big" id="txGo" disabled>${icon('taxi', 20)} よぶ</button></div>`;
    const cv = $('txCv'), g = cv.getContext('2d'); let scale = 1;
    const draw = () => { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio); cv.width = r.width * dpr; cv.height = r.height * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); scale = Math.min(r.width, r.height) / (R * 2.1);
      const RR = Math.hypot(r.width, r.height) / 2 / scale, facs = G.facilitiesIn(G.blockOf(px - RR), G.blockOf(pz - RR), G.blockOf(px + RR), G.blockOf(pz + RR));
      const marks = [[px, pz, '#ff9f2d', 'circle', 9, 'いまここ']]; if (st.sel) marks.push([st.sel[0], st.sel[1], '#ff3a6a', 'pin', 12, '行き先']);
      drawMap(g, px, pz, scale, r.width, r.height, 0, { facilities: facs, marks, labels: false });
      if (st.sel) { const route = findRouteUI(px, pz, st.sel[0], st.sel[1]); if (route) { const len = routeLenUI(route); $('txInfo').innerHTML = `<b>${esc(G.areaName(st.sel[0], st.sel[1]))}</b><br><small>道のり ${(len / 1000).toFixed(1)}km・だいたい ${yen(TR.taxiFare(len))}</small>`; $('txGo').disabled = false; } else { $('txInfo').textContent = 'そこへは道路で行けません'; $('txGo').disabled = true; } } };
    requestAnimationFrame(draw);
    cv.onpointerdown = (e) => { const r = cv.getBoundingClientRect(), x = px + (e.clientX - r.left - r.width / 2) / scale, z = pz + (e.clientY - r.top - r.height / 2) / scale; if (Math.hypot(x - px, z - pz) > R) return toast('3kmより遠くはえらべません', 'bad', 'warn'); st.sel = [x, z]; AU.sfx('click'); draw(); };
    $('txGo').onclick = () => { if (!st.sel) return; if (S.money < 500) return toast('お金が足りません', 'bad', 'warn'); closeAll(); toast('タクシーをよびました。少し待ってね', '', 'taxi'); api.taxiGo(st.sel[0], st.sel[1]); };
  } });
}
