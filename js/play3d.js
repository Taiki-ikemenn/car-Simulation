// お店の中で「しっかり遊ぶ」：ボウリング（10フレーム）・プールで泳ぐ・ランニングマシン
import * as THREE from 'three';
import * as GM from './game.js';
import { S } from './game.js';
import { sfx } from './audio.js';
import { icon } from './icons.js';

export const PLAY = { on: null };
let C = null;   // { scene, camera, player, P, R (SHOP_ROOM), shopRoom, UI, input, consume, statUp, cardDisc, emit }
export function init(ctx) { C = ctx; }

// ---------- 画面の操作パネル ----------
let hud = null;
function showHud(html) {
  if (!hud) { hud = document.createElement('div'); hud.id = 'playHud'; document.body.appendChild(hud); }
  hud.innerHTML = html; hud.classList.remove('hidden'); document.body.classList.add('playing');
}
function hideHud() { if (hud) hud.classList.add('hidden'); document.body.classList.remove('playing'); }
const $h = (id) => hud && hud.querySelector('#' + id);
const onBtn = (id, fn) => { const e = $h(id); if (e) { e.onpointerdown = (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(); }; } };

function stop(msg) {
  const p = PLAY.on; if (!p) return; PLAY.on = null; hideHud();
  if (p.cleanup) p.cleanup();
  const pl = C.player; pl.rotation.order = 'XYZ'; pl.rotation.set(0, C.P.h, 0); pl.position.y = 0; pl.visible = true;
  if (msg) C.UI.toast(msg, 'good', 'star');
}
export function quit() { stop(); }

export function update(dt) {
  const p = PLAY.on; if (!p) return false;
  p.update(dt);
  return true;
}

// =====================================================================
// ボウリング
// =====================================================================
const PIN_R = 0.065, BALL_R = 0.11, LANE_HW = 0.8, FOUL_Z = 3.4, PIN_Z0 = -8;
export const LANES = [-5.6, -3.4, -1.2, 1.0];
export function laneAt(lx, lz) { if (lz < 3.6 || lz > 5.6) return -1; return LANES.findIndex(x => Math.abs(lx - x) < 0.9); }

export function startBowling(lane, price = 500) {
  if (S.money < price) { C.UI.toast('お金が足りません', 'bad', 'warn'); return false; }
  GM.addMoney(-price, 'ボウリング');
  const R = C.R, LX = R.x + LANES[lane], g = new THREE.Group(); C.scene.add(g);
  // 飾りのピンをかくす
  const hidden = [];
  const deco = C.shopRoom.decor && C.shopRoom.decor.g;
  if (deco) deco.children.forEach(m => { if (m.position.z < -7.4 && Math.abs(m.position.x - LANES[lane]) < 0.6 && m.position.y < 0.5) { m.visible = false; hidden.push(m); } });
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }), redMat = new THREE.MeshStandardMaterial({ color: 0xd83a2a });
  const pins = [];
  for (let p = 0; p < 10; p++) {
    const r = Math.floor((Math.sqrt(8 * p + 1) - 1) / 2), c = p - r * (r + 1) / 2;
    const m = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, PIN_R, 0.3, 12), pinMat); body.position.y = 0.15; m.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.06, 10), redMat); neck.position.y = 0.32; m.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), pinMat); head.position.y = 0.38; m.add(head);
    g.add(m);
    pins.push({ m, hx: LX + (c - r / 2) * 0.3, hz: R.z + PIN_Z0 - r * 0.26, x: 0, z: 0, vx: 0, vz: 0, down: false, gone: false, tilt: 0, ax: 0, az: 0 });
  }
  const ballCol = [0x2a4ad8, 0xd83a6a, 0x2aa86a, 0x8a3ad8][lane];
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 20, 14), new THREE.MeshStandardMaterial({ color: ballCol, roughness: 0.15, metalness: 0.2 })); g.add(ball);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.6, 3), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.85 })); arrow.rotation.x = -Math.PI / 2; g.add(arrow);

  const st = { phase: 'pos', bx: LX, ang: 0, angT: 0, pow: 0, powT: 0, b: null, settle: 0, frame: 0, roll: 0, frames: Array.from({ length: 10 }, () => []), camZ: R.z + FOUL_Z + 2 };
  const resetPins = (all) => { for (const p of pins) { if (all) { p.down = false; p.gone = false; } p.x = p.hx; p.z = p.hz; p.vx = p.vz = 0; p.tilt = 0; p.m.visible = !p.gone; p.m.position.set(p.x, 0.02, p.z); p.m.rotation.set(0, 0, 0); } };
  resetPins(true);
  C.player.visible = true;

  // ---- 点数 ----
  const rolls = () => st.frames.flat();
  const score = () => {
    const r = rolls(); let s = 0, i = 0; const per = [];
    for (let f = 0; f < 10; f++) {
      if (r[i] === undefined) break;
      if (r[i] === 10) { if (r[i + 2] === undefined) break; s += 10 + r[i + 1] + r[i + 2]; i += 1; }
      else if (r[i + 1] === undefined) break;
      else if (r[i] + r[i + 1] === 10) { if (r[i + 2] === undefined) break; s += 10 + r[i + 2]; i += 2; }
      else { s += r[i] + r[i + 1]; i += 2; }
      per.push(s);
    }
    return per;
  };
  const marks = (f) => { const t = st.frames[f], out = []; for (let k = 0; k < t.length; k++) { const v = t[k]; if (f < 9) { if (k === 0 && v === 10) out.push('X'); else if (k === 1 && t[0] + v === 10) out.push('/'); else out.push(v ? String(v) : '-'); } else { const prev = t[k - 1]; if (v === 10 && (k === 0 || prev === 10 || (k === 2 && t[0] + t[1] === 10))) out.push('X'); else if (k > 0 && prev !== 10 && !(k === 2 && t[0] + t[1] === 10) && prev + v === 10) out.push('/'); else out.push(v ? String(v) : '-'); } } return out.join(' '); };
  const board = () => { const per = score(); return `<div class="bwBoard">${st.frames.map((_, f) => `<div class="${f === st.frame ? 'on' : ''}"><small>${f + 1}</small><b>${marks(f) || '&nbsp;'}</b><i>${per[f] ?? ''}</i></div>`).join('')}</div>`; };
  const draw = () => {
    const tip = st.phase === 'pos' ? '左右で立つ位置をきめて「ねらう」' : st.phase === 'aim' ? '矢印がいい向きのときにタップ！' : st.phase === 'pow' ? 'パワーがたまったらタップ！' : 'ころがっています…';
    showHud(`${board()}<div class="phTip">${tip}</div>
      <div class="phBar" style="${st.phase === 'pow' ? '' : 'visibility:hidden'}"><i id="bwPow"></i></div>
      <div class="phBtns"><button class="btn" id="bwL" ${st.phase === 'pos' ? '' : 'disabled'}>◀</button><button class="btn primary big" id="bwGo" ${st.phase === 'roll' ? 'disabled' : ''}>${st.phase === 'pos' ? 'ねらう' : st.phase === 'aim' ? 'この向き！' : st.phase === 'pow' ? '投げる！' : '…'}</button><button class="btn" id="bwR" ${st.phase === 'pos' ? '' : 'disabled'}>▶</button><button class="btn" id="bwQ">やめる</button></div>`);
    onBtn('bwGo', press); onBtn('bwQ', () => stop('ボウリングをやめました'));
    onBtn('bwL', () => { st.bx = Math.max(LX - 0.6, st.bx - 0.1); }); onBtn('bwR', () => { st.bx = Math.min(LX + 0.6, st.bx + 0.1); });
  };
  const press = () => {
    if (st.phase === 'pos') { st.phase = 'aim'; st.angT = 0; sfx('click'); }
    else if (st.phase === 'aim') { st.phase = 'pow'; st.powT = 0; sfx('click'); }
    else if (st.phase === 'pow') {
      st.phase = 'roll'; const sp = 5 + st.pow * 6, hook = (Math.random() - 0.5) * 0.25 * (1.2 - st.pow);
      st.b = { x: st.bx, z: R.z + FOUL_Z - 0.2, vx: Math.sin(st.ang) * sp, vz: -Math.cos(st.ang) * sp, hook, gutter: false, t: 0 }; st.settle = 0; sfx('bike');
    }
    draw();
  };
  const endRoll = () => {
    const before = pins.filter(p => !p.gone && !p.down).length;
    let n = 0; for (const p of pins) if (p.down && !p.gone) { n++; p.gone = true; }
    const t = st.frames[st.frame]; t.push(n);
    const total = t.reduce((a, b) => a + b, 0);
    let msg = ''; const first = t.length === 1;
    if (n === 10 && (first || st.frame === 9)) msg = 'ストライク！'; else if (!first && before === n && n > 0 && (st.frame < 9 || t.length === 2)) msg = 'スペア！'; else if (n === 0) msg = 'ガター…'; else msg = `${n}本！`;
    if (msg) C.UI.toast(msg, n === 10 || msg === 'スペア！' ? 'gold' : '', 'target');
    if (n === 10 || msg === 'スペア！') sfx('fanfare'); else if (n) sfx('coin');
    // 次へ
    let nextFrame = false, resetAll = false;
    if (st.frame < 9) { if (n === 10 && first || t.length === 2) { nextFrame = true; resetAll = true; } }
    else { // 10フレーム目
      const strikeOrSpare = t[0] === 10 || (t.length >= 2 && t[0] + t[1] === 10);
      if (t.length === 3 || (t.length === 2 && !strikeOrSpare)) { finish(); return; }
      if (pins.every(p => p.gone)) resetAll = true;
    }
    if (nextFrame) st.frame++;
    resetPins(resetAll);
    st.phase = 'pos'; st.b = null; st.bx = LX; st.ang = 0; draw();
  };
  const finish = () => {
    const sc = score().pop() || 0, md = 10 + Math.round(sc / 12);
    C.statUp({ mood: md }); C.emit('bowling');
    stop();
    C.UI.dialog('ボウリングの結果', `スコア ${sc}点！${sc >= 200 ? '\nプロなみ！' : sc >= 150 ? '\nすごい！' : sc >= 100 ? '\nいいかんじ！' : ''}\n気分 +${md}`, [['もう1ゲーム', () => startBowling(lane, price)], ['おわる', null]]);
    if (sc > (S.bowlBest || 0)) S.bowlBest = sc;
  };

  PLAY.on = {
    kind: 'bowling',
    cleanup: () => { C.scene.remove(g); hidden.forEach(m => m.visible = true); },
    update(dt) {
      const P = C.P;
      if (C.consume('act')) press();
      if (st.phase === 'pos') { const mx = C.input.mx; if (Math.abs(mx) > 0.2) st.bx = THREE.MathUtils.clamp(st.bx + mx * dt * 1.2, LX - 0.6, LX + 0.6); }
      if (st.phase === 'aim') { st.angT += dt * 2.4; st.ang = Math.sin(st.angT) * 0.09; }
      if (st.phase === 'pow') { st.powT += dt * 1.8; st.pow = 0.5 - Math.cos(st.powT * Math.PI) * 0.5; const e = $h('bwPow'); if (e) e.style.width = (st.pow * 100) + '%'; }
      // プレイヤー（ボールを持って立つ）
      P.x = st.b ? P.x : st.bx + 0.25; P.z = R.z + FOUL_Z + 0.9; P.h = Math.PI;
      C.player.position.set(P.x, 0, P.z); C.player.rotation.set(0, Math.PI, 0);
      // ボール
      const b = st.b;
      if (!b) { ball.position.set(st.bx, BALL_R + 0.75, R.z + FOUL_Z + 0.55); arrow.visible = st.phase !== 'pos' || true; arrow.position.set(st.bx + Math.sin(st.ang) * 1.2, 0.08, R.z + FOUL_Z - 1.0); arrow.rotation.set(-Math.PI / 2, 0, -st.ang); }
      else {
        arrow.visible = false; b.t += dt;
        const steps = 4, h = dt / steps;
        for (let s = 0; s < steps; s++) {
          if (!b.gutter) b.vx += b.hook * h * 3;
          b.x += b.vx * h; b.z += b.vz * h;
          if (!b.gutter && Math.abs(b.x - LX) > LANE_HW - 0.12) { b.gutter = true; b.x = LX + Math.sign(b.x - LX) * (LANE_HW - 0.05); b.vx = 0; sfx('chop'); }
          // ピンとの衝突
          if (!b.gutter) for (const p of pins) { if (p.gone) continue; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d < BALL_R + PIN_R && d > 0) { const sp = Math.hypot(b.vx, b.vz), nx = dx / d, nz = dz / d; p.vx += nx * sp * 0.8 + b.vx * 0.15; p.vz += nz * sp * 0.8 + b.vz * 0.15; if (!p.down) { p.down = true; p.ax = nx; p.az = nz; sfx('chop'); } b.vx -= nx * sp * 0.08; b.vz *= 0.94; p.x = b.x + nx * (BALL_R + PIN_R + 0.01); p.z = b.z + nz * (BALL_R + PIN_R + 0.01); } }
        }
        ball.position.set(b.x, b.gutter ? BALL_R - 0.05 : BALL_R, b.z); ball.rotation.x -= Math.hypot(b.vx, b.vz) * dt / BALL_R;
        if (b.z < R.z + PIN_Z0 - 1.1) { b.vx = b.vz = 0; ball.visible = false; }
      }
      // ピンどうし・倒れる
      for (const p of pins) {
        if (p.gone) continue;
        if (Math.hypot(p.vx, p.vz) > 0.05) {
          p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= Math.pow(0.18, dt); p.vz *= Math.pow(0.18, dt);
          for (const q of pins) { if (q === p || q.gone) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), sp = Math.hypot(p.vx, p.vz); if (d < PIN_R * 2.6 && d > 0 && sp > 0.4) { const nx = dx / d, nz = dz / d; q.vx += nx * sp * 0.7; q.vz += nz * sp * 0.7; if (!q.down) { q.down = true; q.ax = nx; q.az = nz; sfx('chop'); } } }
          if (Math.abs(p.x - LX) > LANE_HW) { p.x = LX + Math.sign(p.x - LX) * LANE_HW; p.vx *= -0.3; }
          if (p.z < R.z + PIN_Z0 - 1.2) { p.z = R.z + PIN_Z0 - 1.2; p.vz = 0; }
        }
        if (p.down) p.tilt = Math.min(Math.PI / 2, p.tilt + dt * 7);
        p.m.position.set(p.x, 0.02 + (p.down ? Math.sin(p.tilt) * PIN_R : 0), p.z);
        if (p.down) { const ax = new THREE.Vector3(p.az, 0, -p.ax).normalize(); p.m.quaternion.setFromAxisAngle(ax, p.tilt); }
      }
      if (st.phase === 'roll' && b && (b.vz === 0 || b.t > 6)) { st.settle += dt; if (st.settle > 1.6) { ball.visible = true; endRoll(); } }
      // カメラ
      const tz = b ? Math.max(R.z + PIN_Z0 + 2.8, Math.min(R.z + FOUL_Z + 2, b.z + 2.6)) : R.z + FOUL_Z + 2.2;
      st.camZ += (tz - st.camZ) * Math.min(1, dt * 4);
      C.camera.position.set(LX, b ? 1.05 : 1.45, st.camZ); C.camera.lookAt(LX, 0.25, st.camZ - 5);
      if (C.camera.fov !== 60) { C.camera.fov = 60; C.camera.updateProjectionMatrix(); }
    },
  };
  draw();
  return true;
}

// =====================================================================
// プール（泳ぐ）
// =====================================================================
export const POOL_RECT = [-6.5, -8, 2.5, 1];     // 部屋の中の座標 x0, z0, x1, z1
export function nearPool(lx, lz) { const [x0, z0, x1, z1] = POOL_RECT; const dx = Math.max(x0 - lx, 0, lx - x1), dz = Math.max(z0 - lz, 0, lz - z1); return dx + dz > 0 && Math.hypot(dx, dz) < 1.4; }
export function startSwim(price) {
  const paid = S.poolPaid === GM.dateOf().day;
  if (!paid) { if (S.money < price) { C.UI.toast('お金が足りません', 'bad', 'warn'); return false; } GM.addMoney(-price, 'プール'); S.poolPaid = GM.dateOf().day; }
  const R = C.R, [x0, z0, x1, z1] = POOL_RECT, P = C.P, pl = C.player;
  const lx = THREE.MathUtils.clamp(P.x - R.x, x0 + 0.6, x1 - 0.6), lz = THREE.MathUtils.clamp(P.z - R.z, z0 + 0.6, z1 - 0.6);
  P.x = R.x + lx; P.z = R.z + lz;
  const st = { dist: 0, t: 0, gain: 0, yaw: P.h, camYaw: P.h + Math.PI, splash: [], dive: 0 };
  const g = new THREE.Group(); C.scene.add(g);
  const spMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
  for (let k = 0; k < 14; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), spMat); s.visible = false; g.add(s); st.splash.push({ m: s, t: 0 }); }
  const draw = () => showHud(`<div class="phTip">${icon('drop', 18)} 泳いだきょり <b id="swD">0</b>m　ジョイスティックで泳ぐ・「走る」でクロール</div>
    <div class="phBtns"><button class="btn" id="swDive">もぐる</button><button class="btn primary big" id="swOut">プールから上がる</button></div>`);
  draw(); onBtn('swOut', () => out()); onBtn('swDive', () => { st.dive = 1.2; sfx('splash'); });
  sfx('splash');
  const out = () => {
    // いちばん近いプールのふちへ
    const lx = P.x - R.x, lz = P.z - R.z, cands = [[x0 - 0.7, lz], [x1 + 0.7, lz], [lx, z1 + 0.7]].filter(([x]) => x > -6.4 && x < 6.4);
    const [ox, oz] = cands.sort((a, b) => Math.hypot(a[0] - lx, a[1] - lz) - Math.hypot(b[0] - lx, b[1] - lz))[0];
    P.x = R.x + ox; P.z = R.z + oz;
    const md = Math.round(st.gain);
    stop(md ? `${Math.round(st.dist)}m 泳いだ！ 気分 +${md}・清潔 +${md}` : 'プールから上がりました');
    sfx('splash'); if (st.dist > 25) C.emit('swim');
  };
  PLAY.on = {
    kind: 'swim',
    cleanup: () => { C.scene.remove(g); },
    update(dt) {
      if (C.consume('act')) { out(); return; }
      const inp = C.input, mag = Math.min(1, Math.hypot(inp.mx, inp.my)), fast = inp.run;
      // カメラの向き（ドラッグで回せる）
      if (Math.abs(inp.camDX) > 0) st.camYaw -= inp.camDX * 0.006 * (S.settings.sens || 1);
      let spd = 0;
      if (mag > 0.1) {
        const ang = Math.atan2(-inp.mx, -inp.my) + st.camYaw + Math.PI; spd = (fast ? 2.4 : 1.3) * mag;
        let dh = ang - P.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; P.h += dh * Math.min(1, dt * 4);
        const nx = THREE.MathUtils.clamp(P.x + Math.sin(P.h) * spd * dt, R.x + x0 + 0.4, R.x + x1 - 0.4), nz = THREE.MathUtils.clamp(P.z + Math.cos(P.h) * spd * dt, R.z + z0 + 0.4, R.z + z1 - 0.4);
        st.dist += Math.hypot(nx - P.x, nz - P.z); P.x = nx; P.z = nz;
        // 気分と清潔さ（1回の入場で最大 +30）
        if (st.gain < 30) { const k = dt * (fast ? 0.5 : 0.3); st.gain += k; S.stats.mood = Math.min(100, S.stats.mood + k); S.stats.hyg = Math.min(100, S.stats.hyg + k); }
        S.stats.hunger = Math.max(0, S.stats.hunger - dt * (fast ? 0.12 : 0.06));
      }
      st.t += dt; st.dive = Math.max(0, st.dive - dt);
      const e = $h('swD'); if (e) e.textContent = Math.round(st.dist);
      // 泳ぐすがた：横になって腕を回す
      const pl = C.player, u = pl.userData; pl.rotation.order = 'YXZ';
      const bob = Math.sin(st.t * 3) * 0.04, deep = st.dive > 0 ? -0.5 * Math.sin(st.dive / 1.2 * Math.PI) : 0;
      pl.rotation.set(spd > 0.1 ? -1.35 : -0.35, P.h, 0); pl.position.set(P.x - Math.sin(P.h) * (spd > 0.1 ? 0.6 : 0), (spd > 0.1 ? -0.3 : -1.05) + bob + deep, P.z - Math.cos(P.h) * (spd > 0.1 ? 0.6 : 0));
      if (u.arms) { const ph = st.t * (fast ? 7 : 4.5); u.arms[0].rotation.x = spd > 0.1 ? ph % (Math.PI * 2) : Math.sin(st.t * 2) * 0.6 - 0.4; u.arms[1].rotation.x = spd > 0.1 ? (ph + Math.PI) % (Math.PI * 2) : -Math.sin(st.t * 2) * 0.6 - 0.4; }
      if (u.legs) { u.legs[0].rotation.x = Math.sin(st.t * 10) * 0.35 * (spd > 0.1 ? 1 : 0.4); u.legs[1].rotation.x = -u.legs[0].rotation.x; }
      // 水しぶき
      for (const s of st.splash) { if (s.t <= 0 && spd > 0.3 && Math.random() < dt * 14) { s.t = 0.5; s.m.visible = true; s.x = P.x + (Math.random() - 0.5) * 0.8; s.z = P.z + (Math.random() - 0.5) * 0.8; s.vy = 1 + Math.random(); s.y = 0.05; } if (s.t > 0) { s.t -= dt; s.vy -= 6 * dt; s.y += s.vy * dt; s.m.position.set(s.x, Math.max(0.02, s.y), s.z); if (s.t <= 0) s.m.visible = false; } }
      // カメラ
      const cy = st.camYaw, cx = P.x + Math.sin(cy) * 4.2, cz = P.z + Math.cos(cy) * 4.2;
      C.camera.position.lerp(new THREE.Vector3(cx, 2.4, cz), Math.min(1, dt * 5)); C.camera.lookAt(P.x, 0.1, P.z);
    },
  };
  return true;
}

// =====================================================================
// ランニングマシン
// =====================================================================
export const MILLS = [-6.5, -4.3, -2.1];   // 部屋の中の z（x = 5）
export function millAt(lx, lz) { if (lx < 3.6 || lx > 4.7) return -1; return MILLS.findIndex(z => Math.abs(lz - z) < 0.9); }
export function startMill(k, price) {
  const paid = S.gymPaid === GM.dateOf().day;
  if (!paid) { if (S.money < price) { C.UI.toast('お金が足りません', 'bad', 'warn'); return false; } GM.addMoney(-price, 'ジム'); S.gymPaid = GM.dateOf().day; }
  const R = C.R, P = C.P, mx = R.x + 5, mz = R.z + MILLS[k];
  const st = { v: 8, dist: 0, t: 0, gain: 0 };
  const draw = () => showHud(`<div class="phTip">${icon('run', 18)} <b id="tmD">0.00</b>km　<b id="tmT">0:00</b>　<b id="tmK">0</b>kcal</div>
    <div class="phBtns"><button class="btn" id="tmS">おそく</button><button class="btn primary big" id="tmV">${st.v}km/h</button><button class="btn" id="tmF">はやく</button><button class="btn" id="tmQ">おわる</button></div>`);
  draw();
  const bind = () => { onBtn('tmS', () => { st.v = Math.max(4, st.v - 2); draw(); bind(); }); onBtn('tmF', () => { st.v = Math.min(16, st.v + 2); draw(); bind(); }); onBtn('tmQ', () => out()); onBtn('tmV', () => {}); };
  bind();
  const out = () => { P.x = mx - 1.2; P.z = mz; const md = Math.round(st.gain); stop(`${st.dist.toFixed(2)}km 走った！${md ? ` 気分 +${md}` : ''}`); if (st.dist >= 1) C.emit('run'); };
  PLAY.on = {
    kind: 'mill',
    update(dt) {
      if (C.consume('act')) { out(); return; }
      st.t += dt; const mps = st.v / 3.6; st.dist += mps * dt / 1000 * 6;   // ゲームなので6倍のはやさで進む
      if (st.gain < 25) { const k = dt * st.v / 40; st.gain += k; S.stats.mood = Math.min(100, S.stats.mood + k); }
      S.stats.hunger = Math.max(0, S.stats.hunger - dt * st.v / 120); S.stats.hyg = Math.max(0, S.stats.hyg - dt * 0.05);
      const e1 = $h('tmD'), e2 = $h('tmT'), e3 = $h('tmK'); if (e1) e1.textContent = st.dist.toFixed(2); if (e2) e2.textContent = `${Math.floor(st.t / 60)}:${String(Math.floor(st.t % 60)).padStart(2, '0')}`; if (e3) e3.textContent = Math.round(st.dist * 60);
      P.x = mx; P.z = mz; P.h = Math.PI / 2 * -1 + Math.PI;
      const pl = C.player; pl.rotation.order = 'XYZ'; pl.position.set(mx, 0.22, mz + 0.15); pl.rotation.set(0, Math.PI, 0);
      C.animate(pl, st.v / 3.6 * 0.9, dt);
      C.camera.position.lerp(new THREE.Vector3(mx - 3.2, 1.9, mz + 2.4), Math.min(1, dt * 4)); C.camera.lookAt(mx, 1.1, mz);
    },
  };
  return true;
}

// =====================================================================
// 食堂・カフェ：席にすわって食べる
// =====================================================================
const FOOD_COL = [0xf2a020, 0xd84a3a, 0x8a5a3a, 0xf4e4c4, 0x4ac05a, 0xe8c050];
export function startEat(name, seat, onDone) {
  const R = C.R, [sx, sz, ry, sh] = seat, stool = sh != null, seatH = stool ? sh : 0.45;
  const fx = Math.sin(ry), fz = Math.cos(ry), x = R.x + sx, z = R.z + sz;
  const g = new THREE.Group(); C.scene.add(g);
  const tableY = stool ? 1.06 : 0.79, far = stool ? 0.8 : 0.55;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.03, 18), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
  plate.position.set(x + fx * far, tableY, z + fz * far); g.add(plate);
  const col = FOOD_COL[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % FOOD_COL.length];
  const food = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })); food.scale.y = 0.55; food.position.set(plate.position.x, tableY + 0.06, plate.position.z); g.add(food);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 10), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.7 })); cup.position.set(plate.position.x + fz * 0.25, tableY + 0.05, plate.position.z - fx * 0.25); g.add(cup);
  // 湯気
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), steam = [];
  for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), steamMat); g.add(s); steam.push(s); }
  const st = { t: 0, T: 6 };
  showHud(`<div class="phTip">${icon('food', 18)} ${name} をいただきます…</div><div class="phBar"><i id="eatBar"></i></div><div class="phBtns"><button class="btn" id="eatQ">ごちそうさま（はやく食べる）</button></div>`);
  const done = () => { const out = () => { C.P.x = x - fx * 0.75; C.P.z = z - fz * 0.75; C.P.h = ry + Math.PI; }; out(); stop(); onDone && onDone(); };
  onBtn('eatQ', () => { st.t = st.T; });
  PLAY.on = {
    kind: 'eat',
    cleanup: () => { C.scene.remove(g); const u = C.player.userData; if (u.legs) u.legs.forEach(l => l.rotation.x = 0); if (u.knees) u.knees.forEach(k => k.rotation.x = 0); },
    update(dt) {
      st.t += dt; const k = Math.min(1, st.t / st.T);
      const e = $h('eatBar'); if (e) e.style.width = (k * 100) + '%';
      const pl = C.player, u = pl.userData; pl.rotation.order = 'XYZ';
      pl.position.set(x - fx * 0.05, seatH - 0.52, z - fz * 0.05); pl.rotation.set(0, ry, 0);
      if (u.legs) u.legs.forEach(l => l.rotation.x = -1.45); if (u.knees) u.knees.forEach(q => q.rotation.x = 1.4);
      if (u.arms) { u.arms[0].rotation.x = -0.9; u.arms[1].rotation.x = -1.2 - Math.max(0, Math.sin(st.t * 5)) * 0.8; }
      if (u.head) u.head.rotation.x = 0.12 + Math.max(0, Math.sin(st.t * 5)) * 0.05;
      food.scale.setScalar(Math.max(0.05, 1 - k)); food.scale.y = Math.max(0.03, 0.55 * (1 - k));
      steam.forEach((s, i) => { const q = (st.t * 0.6 + i / 4) % 1; s.position.set(food.position.x + Math.sin(i * 2 + st.t) * 0.05, tableY + 0.1 + q * 0.4, food.position.z); s.scale.setScalar(1 + q * 1.5); s.visible = k < 0.8; });
      const rx = Math.cos(ry), rz = -Math.sin(ry);
      C.camera.position.lerp(new THREE.Vector3(x + rx * 1.9 + fx * 1.3, 1.75, z + rz * 1.9 + fz * 1.3), Math.min(1, dt * 4)); C.camera.lookAt(x + fx * 0.3, 0.85, z + fz * 0.3);
      if (st.t >= st.T) done();
    },
  };
  return true;
}

// =====================================================================
// 展望台：高さ150mからまちを見わたす（ドラッグ・ジョイスティックで回る、ズーム）
// =====================================================================
export function startObserve(f) {
  const P = C.P, H = 150 + (f.h || 12), st = { yaw: f.rot + Math.PI, pitch: -0.25, fov: 60, t: 0, up: 0 };
  const pl = C.player; pl.visible = false;
  showHud(`<div class="phTip">${icon('eye', 18)} ドラッグかジョイスティックで見わたそう　<b id="obH">0</b>m</div><div class="phBtns"><button class="btn" id="obZ">望遠鏡でズーム</button><button class="btn primary big" id="obD">おりる</button></div>`);
  onBtn('obZ', () => { st.fov = st.fov > 40 ? 22 : 60; sfx('click'); });
  onBtn('obD', () => out());
  const out = () => { C.camera.fov = 60; C.camera.updateProjectionMatrix(); pl.visible = true; stop(`展望台からおりました。気分 +12`); S.stats.mood = Math.min(100, S.stats.mood + 12); C.emit('observ'); };
  sfx('bell');
  PLAY.on = {
    kind: 'observ',
    update(dt) {
      if (C.consume('act')) { out(); return; }
      st.t += dt; st.up = Math.min(1, st.up + dt / 4);       // エレベーターで上がる
      const inp = C.input;
      st.yaw -= (inp.camDX || 0) * 0.005 + inp.mx * dt * 1.2; st.pitch = THREE.MathUtils.clamp(st.pitch - (inp.camDY || 0) * 0.004 - inp.my * dt * 0.6, -1.1, 0.4);
      const y = 2 + (H - 2) * (st.up < 1 ? st.up * st.up * (3 - 2 * st.up) : 1);
      const e = $h('obH'); if (e) e.textContent = Math.round(y);
      C.camera.position.set(f.x + Math.sin(st.yaw) * 9, y, f.z + Math.cos(st.yaw) * 9);
      C.camera.lookAt(C.camera.position.x + Math.sin(st.yaw) * Math.cos(st.pitch) * 10, y + Math.sin(st.pitch) * 10, C.camera.position.z + Math.cos(st.yaw) * Math.cos(st.pitch) * 10);
      const fv = THREE.MathUtils.lerp(C.camera.fov, st.fov, Math.min(1, dt * 5)); if (Math.abs(fv - C.camera.fov) > 0.01) { C.camera.fov = fv; C.camera.updateProjectionMatrix(); }
      P.x = f.doorX; P.z = f.doorZ;
    },
  };
  return true;
}
