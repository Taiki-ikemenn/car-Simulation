// バイトのミニゲーム（レジ・品出し・調理・給油）
import { ITEMS, CHAINS, JOB_TYPES } from './data.js';
import { icon } from './icons.js';
import { sfx } from './audio.js';

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function runJob(el, chainId, onEnd) {
  const c = CHAINS[chainId], type = c.job, jt = JOB_TYPES[type];
  el.innerHTML = `<div class="mg"><div class="mg-head">${icon(jt.ic, 26)}<div><div class="mg-title">${c.n}　${jt.n}</div><div class="mg-sub" id="mgSub">${jt.desc}</div></div><div class="mg-score" id="mgScore"></div></div><div class="mg-body" id="mgBody"></div></div>`;
  const body = el.querySelector('#mgBody'), sub = el.querySelector('#mgSub'), sc = el.querySelector('#mgScore');
  const finish = (ok, total) => { const pct = total ? ok / total : 0; onEnd(pct); };
  ({ register, sort, recipe, fuel }[type] || sort)(body, sub, sc, c, finish);
}

// ---- レジ打ち ----
function register(body, sub, sc, c, finish) {
  const goods = (c.buy && c.buy.length ? c.buy : ['onigiri_sake', 'tea', 'chips', 'pudding', 'bento_karaage']).filter(id => ITEMS[id]);
  let round = 0, ok = 0; const R = 5;
  const next = () => {
    if (round >= R) return finish(ok, R);
    round++; sc.textContent = `${round} / ${R}人目`;
    const items = shuffle(goods).slice(0, 2 + Math.floor(Math.random() * 3));
    const price = (id) => ITEMS[id].p;
    let scanned = [];
    const total = () => scanned.reduce((a, id) => a + price(id), 0);
    sub.textContent = 'お客さんの商品を全部タップして読み取ってください';
    const draw = () => {
      body.innerHTML = `<div class="reg"><div class="reg-cust">${icon('user', 40)}<div class="bubble">これください</div></div>
        <div class="reg-items">${items.map((id, i) => `<button class="reg-item ${scanned.includes(i) ? 'done' : ''}" data-i="${i}">${icon(ITEMS[id].ic, 28)}<span>${ITEMS[id].n}</span><b>¥${price(id)}</b></button>`).join('')}</div>
        <div class="reg-total">合計 <b>¥${scanned.reduce((a, i) => a + price(items[i]), 0).toLocaleString()}</b></div></div>`;
      body.querySelectorAll('.reg-item').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (scanned.includes(i)) return; scanned.push(i); sfx('scan'); if (scanned.length === items.length) pay(); else draw(); });
    };
    const pay = () => {
      const t = items.reduce((a, id) => a + price(id), 0);
      const bill = [1000, 2000, 5000, 10000].find(b => b > t) || 10000;
      const change = bill - t;
      sub.textContent = `合計 ¥${t.toLocaleString()}。お客さんが ¥${bill.toLocaleString()} 出しました。電卓で計算して、おつりをわたそう`;
      // 電卓：表示されている数字を「おつりをわたす」で答えにする
      let cur = '0', acc = null, op = null, fresh = true;
      const calc = (a, b, o) => o === '+' ? a + b : o === '-' ? a - b : o === '×' ? a * b : o === '÷' ? (b ? Math.floor(a / b) : 0) : b;
      const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', 'C', '0', '=', '+'];
      body.innerHTML = `<div class="reg"><div class="reg-cust">${icon('wallet', 40)}<div class="bubble">¥${bill.toLocaleString()} でお願いします</div></div>
        <div class="calc"><div class="calc-memo">合計 ¥${t.toLocaleString()}　／　あずかり ¥${bill.toLocaleString()}</div><div class="calc-disp" id="calcD">0</div>
        <div class="calc-keys">${keys.map(k => `<button class="btn calc-k ${/[0-9]/.test(k) ? '' : 'op'}" data-k="${k}">${k}</button>`).join('')}</div>
        <button class="btn primary big" id="calcPay" style="width:100%;margin-top:8px">${icon('yen', 18)} この金額をおつりでわたす</button></div></div>`;
      const disp = body.querySelector('#calcD'), show = () => disp.textContent = Number(cur).toLocaleString();
      body.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
        const k = b.dataset.k; sfx('click');
        if (/[0-9]/.test(k)) { cur = fresh || cur === '0' ? k : (cur.length < 9 ? cur + k : cur); fresh = false; }
        else if (k === 'C') { cur = '0'; acc = null; op = null; fresh = true; }
        else if (k === '=') { if (op != null && acc != null) { cur = String(calc(acc, +cur, op)); acc = null; op = null; fresh = true; } }
        else { if (op != null && acc != null && !fresh) cur = String(calc(acc, +cur, op)); acc = +cur; op = k; fresh = true; }
        show();
      });
      body.querySelector('#calcPay').onclick = () => { if (op != null && acc != null && !fresh) cur = String(calc(acc, +cur, op)); const good = +cur === change; if (good) { ok++; sfx('coin'); } else sfx('error'); body.querySelector('.bubble').textContent = good ? 'ありがとう！' : `おつりは ¥${change.toLocaleString()} だよ`; flash(body, good); setTimeout(next, good ? 650 : 1300); };
    };
    draw();
  };
  next();
}
// ---- 品出し・仕分け ----
const SORT_SETS = {
  conv: [['飲み物', ['tea', 'water', 'sports', 'coffee_s', 'milk_tea']], ['お弁当', ['bento_karaage', 'bento_noriben', 'onigiri_sake', 'sandwich']], ['お菓子', ['chips', 'choco', 'pudding', 'dorayaki']]],
  super: [['野菜', ['cabbage', 'carrot', 'onion', 'potato', 'tomato']], ['お肉・お魚', ['pork', 'chicken', 'beef', 'salmon']], ['ごはん・パン', ['rice', 'bread_loaf', 'noodle', 'udon_frozen']]],
  home: [['園芸', ['hoe', 'can', 'fertilizer', 'tomato_s']], ['アウトドア', ['bugnet', 'lantern', 'sleepingbag', 'bucket']], ['日用品', ['detergent', 'shampoo', 'umbrella', 'bathsalt']]],
  fishmarket: [['海の魚', ['f_aji', 'f_saba', 'f_madai', 'f_buri']], ['川・池の魚', ['f_ayu', 'f_koi', 'f_ugui', 'f_nijimasu']], ['貝・カニ', ['c_asari', 'c_hamaguri', 'c_kani', 'c_mategai']]],
  farmstand: [['葉もの', ['cabbage_c', 'edamame_c', 'radish_c']], ['実もの', ['tomato_c', 'eggplant_c', 'cucumber_c', 'strawberry_c']], ['根もの・穀物', ['potato_c', 'carrot_c', 'rice_c', 'corn_c']]],
  cloth: [['トップス', ['cl_top_f4f4f0', 'cl_top_ff9f2d', 'cl_top2_23345e']], ['ボトムス', ['cl_bottom_23345e', 'cl_bottom_26262a', 'cl_bottom_d9c4a0']], ['小物', ['cl_hat_d83a3a', 'cl_shoes_f4f4f0', 'cl_hat_7fbfff']]],
  book: [['小説', ['novel']], ['雑誌', ['magazine']], ['図鑑', ['fish_book', 'bug_book']]],
};
function sort(body, sub, sc, c, finish) {
  const set = SORT_SETS[c.kind] || SORT_SETS[c.kind === 'recycle' ? 'home' : c.kind === 'sento' ? 'home' : 'conv'];
  const pool = set.flatMap(([cat, ids], ci) => ids.filter(id => ITEMS[id]).map(id => ({ id, ci })));
  let n = 0, ok = 0, left = 32; const R = 14;
  sub.textContent = '流れてくる商品を、正しい棚にタップで並べてください';
  let cur = null;
  const timer = setInterval(() => { left--; sc.textContent = `のこり ${left}秒　${ok}/${R}`; if (left <= 0) { clearInterval(timer); finish(ok, R); } }, 1000);
  const next = () => {
    if (n >= R) { clearInterval(timer); return finish(ok, R); }
    n++; cur = rnd(pool);
    body.innerHTML = `<div class="sort"><div class="sort-item pop">${icon(ITEMS[cur.id].ic, 44)}<span>${ITEMS[cur.id].n}</span></div>
      <div class="mg-choices">${set.map(([cat], i) => `<button class="btn big shelf" data-c="${i}">${icon('box', 20)} ${cat}の棚</button>`).join('')}</div></div>`;
    sc.textContent = `のこり ${left}秒　${ok}/${R}`;
    body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const good = +b.dataset.c === cur.ci; if (good) { ok++; sfx('click'); } else sfx('error'); flash(body, good); setTimeout(next, 260); });
  };
  next();
}
// ---- 調理 ----
const RECIPE_SETS = {
  cafe: { ing: [['cup', 'カップ', 'coffee'], ['esp', 'エスプレッソ', 'drop'], ['milk', 'ミルク', 'bottle'], ['ice', '氷', 'snow'], ['syrup', 'シロップ', 'drop'], ['cream', 'ホイップ', 'sparkle'], ['lid', 'フタ', 'minus']],
    menu: [['カフェラテ', ['cup', 'esp', 'milk', 'lid']], ['アイスラテ', ['cup', 'ice', 'esp', 'milk', 'lid']], ['キャラメルラテ', ['cup', 'esp', 'syrup', 'milk', 'cream']], ['エスプレッソ', ['cup', 'esp']]] },
  burger: { ing: [['bun', 'バンズ', 'bread'], ['patty', 'パティ', 'flame'], ['cheese', 'チーズ', 'box'], ['lettuce', 'レタス', 'leaf'], ['tomato', 'トマト', 'apple'], ['sauce', 'ソース', 'drop'], ['wrap', '包み紙', 'note']],
    menu: [['チーズバーガー', ['bun', 'patty', 'cheese', 'bun', 'wrap']], ['てりやきバーガー', ['bun', 'lettuce', 'patty', 'sauce', 'bun', 'wrap']], ['トマトバーガー', ['bun', 'tomato', 'patty', 'lettuce', 'bun', 'wrap']]] },
  diner: { ing: [['rice', 'ごはん', 'onigiri'], ['miso', 'みそ汁', 'bento'], ['meat', 'お肉', 'flame'], ['cabbage', 'キャベツ', 'leaf'], ['noodle', 'めん', 'food'], ['soup', 'スープ', 'drop'], ['egg', 'たまご', 'sparkle'], ['curry', 'カレー', 'food']],
    menu: [['しょうが焼き定食', ['rice', 'meat', 'cabbage', 'miso']], ['ラーメン', ['soup', 'noodle', 'meat', 'egg']], ['カツカレー', ['rice', 'curry', 'meat']], ['牛丼', ['rice', 'meat', 'egg']]] },
};
function recipe(body, sub, sc, c, finish) {
  const set = RECIPE_SETS[c.kind] || RECIPE_SETS.diner;
  let round = 0, ok = 0; const R = 5;
  const next = () => {
    if (round >= R) return finish(ok, R);
    round++; sc.textContent = `${round} / ${R}品目`;
    const [name, steps] = rnd(set.menu);
    let pos = 0, miss = false;
    const draw = () => {
      body.innerHTML = `<div class="recipe"><div class="order">${icon('note', 22)} ご注文：<b>${name}</b></div>
        <div class="steps">${steps.map((s, i) => { const g = set.ing.find(x => x[0] === s); return `<span class="step ${i < pos ? 'done' : ''}">${icon(g[2], 18)}${g[1]}</span>`; }).join('<span class="arrow">${icon("next",14)}</span>'.replace('${icon("next",14)}', icon('next', 14)))}</div>
        <div class="ing-grid">${set.ing.map(g => `<button class="btn ing" data-k="${g[0]}">${icon(g[2], 24)}<span>${g[1]}</span></button>`).join('')}</div></div>`;
      sub.textContent = '注文どおりの順番で材料をタップしてください';
      body.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
        if (b.dataset.k === steps[pos]) { pos++; sfx('click'); if (pos >= steps.length) { if (!miss) ok++; sfx(miss ? 'beep' : 'coin'); flash(body, !miss); setTimeout(next, 600); } else draw(); }
        else { miss = true; sfx('error'); b.classList.add('bad'); }
      });
    };
    draw();
  };
  next();
}
// ---- 給油 ----
function fuel(body, sub, sc, c, finish) {
  let round = 0, ok = 0; const R = 5;
  const next = () => {
    if (round >= R) return finish(ok, R);
    round++; sc.textContent = `${round} / ${R}台目`;
    const type = rnd(['レギュラー', 'ハイオク', '軽油']);
    const yenAmt = rnd([2000, 3000, 4000, 5000]);
    sub.textContent = `「${type}を ${yenAmt.toLocaleString()}円分 お願いします」`;
    body.innerHTML = `<div class="fuel"><div class="mg-choices">${['レギュラー', 'ハイオク', '軽油'].map(t => `<button class="btn big" data-t="${t}">${icon('fuel', 20)} ${t}</button>`).join('')}</div></div>`;
    body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const goodType = b.dataset.t === type;
      sfx(goodType ? 'click' : 'error');
      // メーターを止める
      let v = 0, running = true;
      body.innerHTML = `<div class="fuel"><div class="meter"><div class="meter-fill" id="mf"></div><div class="meter-target" style="left:${yenAmt / 6000 * 100}%"></div></div><div class="meter-val" id="mv">¥0</div><button class="btn big primary" id="stop">${icon('hand', 20)} ストップ</button></div>`;
      const mf = body.querySelector('#mf'), mv = body.querySelector('#mv');
      const t0 = performance.now();
      const loop = () => { if (!running) return; v = Math.min(6000, (performance.now() - t0) * 2.1); mf.style.width = (v / 6000 * 100) + '%'; mv.textContent = '¥' + Math.round(v).toLocaleString(); if (v < 6000) requestAnimationFrame(loop); };
      loop();
      body.querySelector('#stop').onclick = () => { running = false; const good = goodType && Math.abs(v - yenAmt) < 250; if (good) { ok++; sfx('coin'); } else sfx('error'); flash(body, good); setTimeout(next, 700); };
    });
  };
  next();
}
function flash(el, good) { el.classList.remove('good', 'bad'); void el.offsetWidth; el.classList.add(good ? 'good' : 'bad'); }
