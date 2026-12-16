// 入力：タッチ（仮想スティック・ペダル）、キーボード、ゲームパッド（Switch コントローラーなど）
export const input = {
  mx: 0, my: 0,            // 移動 / ハンドル（-1..1）
  gas: 0, brake: 0, hand: false, run: false,
  camDX: 0, camDY: 0, zoom: 0,
  pressed: new Set(),       // このフレームで押されたボタン
  enabled: true,
};
const keys = new Set();
const touchBtns = new Map();   // id -> pressed
export function press(name) { input.pressed.add(name); }
export function consume(name) { const h = input.pressed.has(name); input.pressed.delete(name); return h; }
const KEYMAP = { KeyE: 'act', Enter: 'act', KeyF: 'enter', KeyH: 'horn', KeyC: 'cam', KeyL: 'lights', KeyM: 'map', Escape: 'pause', KeyP: 'pause', Tab: 'watch', KeyQ: 'watch', KeyR: 'gear', KeyB: 'shop', KeyI: 'bag', KeyK: 'photo', KeyV: 'fp', KeyZ: 'blinkL', KeyX: 'blinkR', KeyG: 'hazard', KeyK: 'cruise', KeyJ: 'auto', KeyT: 'lever', Equal: 'gUp', Period: 'gUp', NumpadAdd: 'gUp', Minus: 'gDn', Comma: 'gDn', NumpadSubtract: 'gDn', KeyN: 'nav3d' };

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
    if (!keys.has(e.code) && KEYMAP[e.code]) press(KEYMAP[e.code]);
    keys.add(e.code);
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // 仮想スティック
  const joy = document.getElementById('joy'), knob = document.getElementById('joyKnob');
  let joyId = null, jcx = 0, jcy = 0;
  const R = 56;
  joy.addEventListener('pointerdown', (e) => {
    joyId = e.pointerId; joy.setPointerCapture(e.pointerId);
    const r = joy.getBoundingClientRect(); jcx = r.left + r.width / 2; jcy = r.top + r.height / 2; moveJoy(e);
  });
  const moveJoy = (e) => {
    let dx = e.clientX - jcx, dy = e.clientY - jcy; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchJoy.x = dx / R; touchJoy.y = dy / R;
  };
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moveJoy(e); });
  const endJoy = (e) => { if (e.pointerId !== joyId) return; joyId = null; knob.style.transform = ''; touchJoy.x = 0; touchJoy.y = 0; };
  joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);

  // ハンドル用のよこスライダー（離すとまんなかに戻る）
  const steer = document.getElementById('steer'), sk = document.getElementById('steerKnob');
  let stId = null;
  const moveSteer = (e) => {
    const r = steer.getBoundingClientRect(), half = (r.width - 76) / 2;
    const dx = Math.max(-half, Math.min(half, e.clientX - (r.left + r.width / 2)));
    sk.style.transform = `translateX(${dx}px)`; touchJoy.x = dx / half; touchJoy.y = 0;
  };
  steer.addEventListener('pointerdown', (e) => { stId = e.pointerId; steer.setPointerCapture(e.pointerId); steer.classList.add('drag'); moveSteer(e); });
  steer.addEventListener('pointermove', (e) => { if (e.pointerId === stId) moveSteer(e); });
  const endSteer = (e) => { if (e.pointerId !== stId) return; stId = null; steer.classList.remove('drag'); sk.style.transform = ''; touchJoy.x = 0; touchJoy.y = 0; };
  steer.addEventListener('pointerup', endSteer); steer.addEventListener('pointercancel', endSteer);

  // 長押しボタン（ペダルなど）
  document.querySelectorAll('[data-hold]').forEach(el => {
    const id = el.dataset.hold;
    const on = (e) => { e.preventDefault(); touchBtns.set(id, true); el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch {} };
    const off = () => { touchBtns.set(id, false); el.classList.remove('on'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  });
  // ワンタッチボタン
  document.querySelectorAll('[data-tap]').forEach(el => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); press(el.dataset.tap); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 120); });
  });

  // カメラのドラッグ（画面の何もないところ）
  let camId = null, lx = 0, ly = 0; const pts = new Map(); let pinch0 = 0;
  canvas.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    if (camId === null) { camId = e.pointerId; lx = e.clientX; ly = e.clientY; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); input.zoom += (pinch0 - d) * 0.02; pinch0 = d; return; }
    if (e.pointerId !== camId) return;
    input.camDX += e.clientX - lx; input.camDY += e.clientY - ly; lx = e.clientX; ly = e.clientY;
  });
  const endCam = (e) => { pts.delete(e.pointerId); if (e.pointerId === camId) camId = null; };
  canvas.addEventListener('pointerup', endCam); canvas.addEventListener('pointercancel', endCam);
  canvas.addEventListener('wheel', (e) => { input.zoom += e.deltaY * 0.01; }, { passive: true });
  // マウスの右ドラッグでも視点
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}
const touchJoy = { x: 0, y: 0 };
const padPrev = {};
let sens = 1;
export function setSensitivity(s) { sens = s; }
// 毎フレーム：全部の入力をまとめる
export function pollInput() {
  const k = (c) => keys.has(c);
  let mx = touchJoy.x, my = touchJoy.y;
  if (k('KeyA') || k('ArrowLeft')) mx = -1; if (k('KeyD') || k('ArrowRight')) mx = 1;
  if (k('KeyW') || k('ArrowUp')) my = -1; if (k('KeyS') || k('ArrowDown')) my = 1;
  let gas = (touchBtns.get('gas') || k('KeyW') || k('ArrowUp')) ? 1 : 0;
  let brake = (touchBtns.get('brake') || k('KeyS') || k('ArrowDown')) ? 1 : 0;
  let hand = !!(touchBtns.get('hand') || k('Space'));
  let run = !!(touchBtns.get('run') || k('ShiftLeft') || k('ShiftRight'));
  // ゲームパッド（標準マッピング）
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.abs(ax) > 0.15) mx = ax; if (Math.abs(ay) > 0.15) my = ay;
    const rx = p.axes[2] || 0, ry = p.axes[3] || 0;
    if (Math.abs(rx) > 0.15) input.camDX += rx * 9 * sens; if (Math.abs(ry) > 0.15) input.camDY += ry * 6 * sens;
    const b = (i) => p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4);
    const bv = (i) => p.buttons[i] ? p.buttons[i].value : 0;
    gas = Math.max(gas, bv(7), b(0) ? 1 : 0); brake = Math.max(brake, bv(6), b(1) && false ? 1 : 0);
    if (b(5)) hand = true; if (b(4)) run = true;
    const edge = (i, name) => { const now = b(i); if (now && !padPrev[p.index + '_' + i]) press(name); padPrev[p.index + '_' + i] = now; };
    edge(1, 'act'); edge(3, 'enter'); edge(2, 'horn'); edge(9, 'pause'); edge(8, 'watch'); edge(12, 'cam'); edge(13, 'lights'); edge(14, 'map'); edge(15, 'gear'); edge(10, 'cam'); edge(11, 'fp');
  }
  input.mx = mx; input.my = my; input.gas = gas; input.brake = brake; input.hand = hand; input.run = run;
}
export function resetInputFrame() { input.camDX = 0; input.camDY = 0; input.zoom = 0; }
