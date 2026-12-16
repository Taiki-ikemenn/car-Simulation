// まちライフ ドライブ — メイン
import * as PR from './progress.js';
import * as TW from './town.js';
import * as NT from './nature.js';
import * as D from './drive.js';
import * as H from './hobby.js';
import * as MY from './mystery.js';
import * as GA from './gather.js';
import * as PL from './places.js';
import * as CI from './civic.js';
import * as P3 from './play3d.js';
import * as TR from './transit.js';
import * as TG from './tollgate.js';
import * as PLG from './plugins.js';
import { registerPrint } from './furniture.js';
import * as SI from './shopinterior.js';
import * as CV from './conv.js';
import * as THREE from 'three';
import * as G from './worldgen.js';
import * as W from './worldrender.js';
import * as GM from './game.js';
import { S } from './game.js';
import { CARS, CHAINS, HOUSES, ITEMS, CROPS, STARTER_CLOTHES, clothId } from './data.js';
import { buildCar, buildPlayer, animateChar, buildTent, labelSprite, buildHeld, buildCritter } from './models.js';
import { Vehicle, collideWalker } from './vehicle.js';
import { initNPC, updateNPC, nearestPed, trafficCollide, hideAllNPC, setPedMood, pinPed, pins, nearestSiren, decorateEmergency, emergList, pedList, trafficList, hwList, hwCollide, jams } from './npc.js';
import { drawNav3D, inPoly } from './nav3d.js';
import { input, initInput, pollInput, consume, press, resetInputFrame, setSensitivity } from './input.js';
import { interior, initInterior, buildRoom, animateInterior, nearestInteract, roomCollide, applyState, setGhost, addItem, removeItem, setMainLight } from './interior.js';
import { FURN_BY_ID, POWER } from './furniture.js';
import * as ACT from './activities.js';
import { drawMap, findRoute, nextTurn, routeLength, remainOf } from './mapdraw.js';
import * as SV from './save.js';
import * as AU from './audio.js';
import * as UI from './ui.js';
import { hydrateIcons, icon } from './icons.js';

// ---------- 画面 ----------
const canvas = document.getElementById('c');
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) document.documentElement.classList.add('standalone');
if (!('ontouchstart' in window) && !navigator.maxTouchPoints) document.body.classList.add('no-touch');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 3200);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
hydrateIcons();

// ---------- 状態 ----------
let mode = 'loading';      // loading | title | play
let sub = 'walk';          // walk | drive | interior | edit | photo
let paused = false;
const P = { x: G.START_POS.x, z: G.START_POS.z, h: G.START_POS.rot, speed: 0, anim: null, animT: 0 };
let player = null, vehicles = new Map(), curVeh = null, tentModel = null;
const cam = { yaw: 0, pitch: 0.28, dist: 7, yawOff: 0, idle: 0, mode: 0, pos: new THREE.Vector3(), look: new THREE.Vector3() };
let lastPostT = -1, frameN = 0, natureInited = false;
let gameT = 0, lastAuto = 0, lastToastArea = '', areaTimer = 0, routeTimer = 0;
const nav = { target: null, route: null, label: '' };
const job = { active: null };   // 配達バイト
const houseMarks = new THREE.Group(); scene.add(houseMarks);
const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 160, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x3a9aff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
beam.visible = false; scene.add(beam);
const doorRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 28), new THREE.MeshBasicMaterial({ color: 0xff9f2d, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
doorRing.rotation.x = -Math.PI / 2; doorRing.visible = false; scene.add(doorRing);
const headL = new THREE.SpotLight(0xfff2d8, 0, 60, 0.5, 0.5, 1.2); scene.add(headL); scene.add(headL.target);

// ---------- 品質 ----------
function applySettings() {
  const st = S ? S.settings : { quality: 'mid', viewDist: 950, shadows: true, hud: 1, topPad: 0 };
  const pr = { low: Math.min(devicePixelRatio, 1), mid: Math.min(devicePixelRatio, 1.3), high: Math.min(devicePixelRatio, 2) }[st.quality] || 1.25;
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = !!st.shadows && st.quality !== 'low';
  if (W.env.sun) W.env.sun.castShadow = renderer.shadowMap.enabled;
  W.setViewDist(st.viewDist); W.env.fogFar = st.viewDist + 120; camera.far = st.viewDist + 2400; camera.updateProjectionMatrix();
  document.documentElement.style.setProperty('--hud', st.hud);
  document.documentElement.style.setProperty('--user-top', (st.topPad || 0) + 'px');
  document.body.classList.toggle('joy-right', st.joySide === 'right');
  document.body.classList.toggle('pedals-left', st.pedalSide === 'left');
  document.documentElement.style.setProperty('--ui', { s: 0.88, m: 1, l: 1.14, xl: 1.28 }[st.uiSize || 'm']);
  UI.renderShortcuts && UI.renderShortcuts();
  st.steerMode ||= 'slider'; st.autosave ??= '60';
  document.body.classList.toggle('steer-slider', st.steerMode !== 'stick');
  setSensitivity(st.sens);
  Object.assign(AU.vol, { master: st.master, sfx: st.sfx, engine: st.engine, bgm: st.bgm, music: st.volMusic ?? 0.6 }); AU.applyVol();
  resize();
}

// ---------- 読み込み ----------
const TIPS = ['ヒント：スマートウォッチ（画面下の時計）から、マップ・ショップ・家の家電操作などができます', 'ヒント：魚市場は魚と貝を高く買ってくれます', 'ヒント：ブレーキを押し続けるとバックします', 'ヒント：雨の日は傘があると気分が下がりません', 'ヒント：家具はぜんぶ無料！家の中で「家具をおく」から', 'ヒント：電気代はエアコンをつけっぱなしにすると上がります（でも安め）', 'ヒント：配達のバイトは車があると稼げます'];
function setLoad(p, t) { document.getElementById('loadBar').style.width = (p * 100) + '%'; if (t) document.getElementById('loadText').textContent = t; }
async function boot() {
  document.getElementById('loadTip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  setLoad(0.05, '街の設計図をつくっています…');
  await tick();
  W.initWorld(scene); W.initSky(scene, renderer); initInterior();
  initInput(canvas);
  ACT.initActivities(scene, api);
  UI.initUI(api);
  applySettings();
  setLoad(0.2, '建物を建てています…');
  // とりあえず仮の状態（タイトル用）
  GM.setState(SV.loadLocal() || GM.newGame());
  await buildAround(S.pos.x, S.pos.z, 0.2, 0.75);
  setLoad(0.8, '街の人たちを呼んでいます…'); await tick();
  const cnt = { low: [36, 20, 16], mid: [72, 34, 32], high: [100, 50, 46] }[S.settings.npcCount] || [72, 34, 32];
  initNPC(scene, { cars: cnt[0], peds: cnt[1], hw: cnt[2] });
  setLoad(0.95, 'たいアカウントに接続しています…'); await tick();
  SV.initCloud((u) => UI.refreshTitle());
  setLoad(1, '準備ができました');
  setTimeout(() => { document.getElementById('loading').classList.add('hidden'); toTitle(); }, 300);
  requestAnimationFrame(frame);
}
const tick = () => new Promise(r => setTimeout(r, 16));
async function buildAround(x, z, p0 = 0, p1 = 1) {
  for (let k = 0; k < 80; k++) {
    const b = W.updateChunks(x, z, 2);
    setLoad(p0 + (p1 - p0) * Math.min(1, k / 30));
    if (!b) break;
    await tick();
  }
}

// ---------- タイトル ----------
function toTitle() {
  mode = 'title'; sub = 'walk'; paused = false; document.body.classList.remove('driving');
  if (curVeh) { curVeh.data.pos = { x: curVeh.x, z: curVeh.z, h: curVeh.h }; curVeh = null; document.getElementById('driveBtns').classList.add('hidden'); document.getElementById('walkBtns').classList.remove('hidden'); document.getElementById('speedo').classList.add('hidden'); }
  if (interior.active) { interior.active = false; setGhost(null); document.getElementById('editUI').classList.add('hidden'); document.getElementById('minimap').classList.remove('hidden'); }
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('title').classList.remove('hidden');
  UI.closeAll(); ACT.endActivity(); hideAllNPC(); AU.engine(false); AU.bgm(false);
  if (player) player.visible = false;
  UI.refreshTitle();
}
// ---------- お店の中（全部のお店で共通の店内） ----------
const SHOP_ROOM = { x: 9650, z: -9650 };
// お店の中のライト：最初からシーンに置いておき、強さだけ変える（ライトの数が変わると固まるため）
const shopL1 = new THREE.PointLight(0xffffff, 0, 26, 1.4); shopL1.position.set(SHOP_ROOM.x, 3.6, SHOP_ROOM.z - 3); scene.add(shopL1);
const shopL2 = new THREE.PointLight(0xffffff, 0, 22, 1.4); shopL2.position.set(SHOP_ROOM.x, 3.6, SHOP_ROOM.z + 5); scene.add(shopL2);
function shopLights(on) { shopL1.intensity = on ? 9 : 0; shopL2.intensity = on ? 7 : 0; }
const shopRoom = { decorCache: {}, decorKey: '', decor: null, f: null, g: null, signMat: null, stripeMat: null, boxes: [], hit(x, z) { return this.boxes.some(b => x > b[0] - 0.3 && x < b[2] + 0.3 && z > b[1] - 0.3 && z < b[3] + 0.3); } };
function buildShopRoom() {
  const g = new THREE.Group(), R = SHOP_ROOM; g.position.set(R.x, 0, R.z);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.7, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, side: o.side ?? THREE.FrontSide });
  const box = (w, h, d, m, x, y, z, solid) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); g.add(o); if (solid) shopRoom.boxes.push([R.x + x - w / 2, R.z + z - d / 2, R.x + x + w / 2, R.z + z + d / 2]); return o; };
  const wall = M(0xf4f1ea, { side: THREE.BackSide }); shopRoom.wallMat = wall;
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 18), wall); room.position.y = 2.1; g.add(room);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), M(0xe2ded6, { r: 0.35 })); shopRoom.floorMat = fl.material; fl.rotation.x = -Math.PI / 2; fl.position.y = 0.01; g.add(fl);
  for (let i = -6; i <= 6; i += 2) box(0.04, 0.005, 18, M(0xcfcac0), i, 0.012, 0);
  for (const z of [-6, -1, 4]) for (const x of [-3.5, 3.5]) box(4.2, 0.06, 1.2, M(0xffffff, { e: 0xffffff, ei: 0.5 }), x, 4.12, z);
  // レジ
  shopRoom.stripeMat = M(0xff9f2d);
  box(3.4, 1.0, 1.0, M(0xe8e4dc), 3, 0, 4.2, true); box(3.4, 0.12, 1.02, shopRoom.stripeMat, 3, 0.85, 4.2);
  box(0.5, 0.35, 0.4, M(0x2a2d32), 2.4, 1.0, 4.2); box(0.42, 0.28, 0.02, M(0x7ad0ff, { e: 0x3aa0ff, ei: 0.6 }), 2.4, 1.33, 4.0);
  shopRoom.signMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), shopRoom.signMat); sign.position.set(3, 3.3, 3.2); g.add(sign);
  // 従業員用ドア
  box(1.1, 2.2, 0.08, M(0x7a8088), 5.2, 0, -8.95); box(0.5, 0.18, 0.02, M(0xffd23a), 5.2, 1.7, -8.9);
  // 入口（自動ドア）
  box(3, 2.4, 0.06, new THREE.MeshStandardMaterial({ color: 0x9ad0ff, transparent: true, opacity: 0.35 }), 0, 0, 8.97);
  g.visible = false; scene.add(g); shopRoom.g = g; shopRoom.base = shopRoom.boxes.slice();
}
function enterShop(f) {
  if (!shopRoom.g) buildShopRoom();
  fade(() => {
    shopRoom.f = f; const c = CHAINS[f.chain];
    shopRoom.stripeMat.color.set(c.color);
    // 種類ごとの内装
    const dk = c.kind + '|' + (f.chain.includes('sushi') ? 'sushi' : f.chain.includes('ramen') ? 'ramen' : '') + (f.chain === 'famires' ? 'famires' : '');
    if (shopRoom.decorKey !== dk) {
      if (shopRoom.decor) shopRoom.g.remove(shopRoom.decor.g);
      shopRoom.decor = shopRoom.decorCache[dk] ||= SI.buildDecor(f.chain === 'famires' ? 'famires' : c.kind, f.chain, c.color);
      shopRoom.g.add(shopRoom.decor.g); shopRoom.decorKey = dk; shopRoom.seats = shopRoom.decor.seats || [];
      shopRoom.boxes = shopRoom.base.concat(shopRoom.decor.boxes.map(([x0, z0, x1, z1]) => [SHOP_ROOM.x + x0, SHOP_ROOM.z + z0, SHOP_ROOM.x + x1, SHOP_ROOM.z + z1]));
      shopRoom.floorMat.color.set(shopRoom.decor.floor); shopRoom.wallMat.color.set(shopRoom.decor.wall);
    }
    shopRoom.signMat.map = W.getSignTex(f.chain); shopRoom.signMat.needsUpdate = true;
    shopRoom.g.visible = true; shopLights(true);
    P.x = SHOP_ROOM.x; P.z = SHOP_ROOM.z + 4.5; P.h = Math.PI; cam.yaw = 0;
    // 入った場所が家具の中なら、近くのあいている場所へ（閉じこめられないように）
    if (shopRoom.hit(P.x, P.z)) { outer: for (let r = 0.5; r < 6; r += 0.5) for (let a = 0; a < 16; a++) { const x = SHOP_ROOM.x + Math.sin(a / 16 * Math.PI * 2) * r, z = SHOP_ROOM.z + 4.5 + Math.cos(a / 16 * Math.PI * 2) * r; if (!shopRoom.hit(x, z) && Math.abs(x - SHOP_ROOM.x) < 6.4 && z < SHOP_ROOM.z + 8.6) { P.x = x; P.z = z; break outer; } } }
    UI.toast(`${f.name}へようこそ！レジで買い物、奥の従業員用ドアでバイトができます`, '', c.ic || 'store');
  });
}
function exitShop() {
  P3.quit();
  const f = shopRoom.f; if (!f) return;
  AU.sfx('door');
  fade(() => { shopRoom.f = null; shopRoom.g.visible = false; shopLights(false); P.x = f.doorX; P.z = f.doorZ; P.h = Math.atan2(f.doorX - f.x, f.doorZ - f.z); });
}
// 島になって海になった場所にいたら、テントの前へ
const inSea = (x, z) => G.zoneAtPos(x, z) === G.Z.SEA && !G.roadAt(x, z);
async function startGame(state) {
  GM.setState(state);
  (S.prints || []).forEach(registerPrint);
  if (S.pos && inSea(S.pos.x, S.pos.z)) { S.pos = { ...S.pos, x: G.START_POS.x, z: G.START_POS.z, h: G.START_POS.rot, mode: 'walk' }; setTimeout(() => UI.toast('まちが島になったので、テントの前にもどりました', 'gold', 'map'), 2500); }
  (S.cars || []).forEach((c, k) => { if (c.pos && inSea(c.pos.x, c.pos.z)) c.pos = { x: G.TENT_POS.x + 6 + k * 3, z: G.TENT_POS.z + 1, h: 0 }; });
  document.getElementById('title').classList.add('hidden');
  const fade = document.getElementById('fade'); fade.classList.add('on');
  AU.initAudio(); applySettings();
  await tick();
  // プレイヤー
  if (player && player.parent) player.parent.remove(player);
  if (!S.starterClothes) { S.starterClothes = true; for (const [slot, style, col] of STARTER_CLOTHES) { const id = clothId(slot, style, col); if (id && !S.clothes.includes(id)) S.clothes.push(id); } setTimeout(() => UI.toast('服を15着もらいました（ウォッチの「コーデ」で着がえられます）', 'gold', 'shirt'), 2600); }
  player = buildPlayer(S.outfit); scene.add(player); attachHands(true);
  TR.init(scene, D); TG.init(scene); PLG.init(api);
  P3.init({ scene, camera, get player() { return player; }, P, R: SHOP_ROOM, shopRoom, UI, input, consume, statUp: (o) => { for (const [k, v] of Object.entries(o)) S.stats[k] = Math.max(0, Math.min(100, (S.stats[k] ?? 0) + v)); }, emit: (e) => GM.emit(e), animate: animateChar });
  cam.fp = false; document.body.classList.remove('fp');
  P.x = S.pos.x; P.z = S.pos.z; P.h = S.pos.h;
  // 車
  for (const v of vehicles.values()) scene.remove(v.model);
  vehicles.clear(); curVeh = null;
  S.post ||= []; S.postSeen ||= 0;
  GM.migrateLayouts();
  H.reset();
  if (GM.rodGift()) setTimeout(() => UI.toast('ポストに釣りセットのプレゼントがとどいています', 'good', 'mail'), 2500);
  PR.setNotify((t, k, ic) => UI.toast(t, k, ic), (lvl, bonus, unlock) => { TW.noteLevel(lvl); UI.showLevelUp(lvl, bonus, unlock); });
  PR.ensureMissions();
  if (!natureInited) {
    natureInited = true; NT.initNature(scene, { notify: (t, k, ic) => UI.toast(t, k, ic), sfx: (n) => AU.sfx(n) });
    D.initDrive(scene, { notify: (t, k, ic) => UI.toast(t, k, ic), sfx: (n) => AU.sfx(n), refresh: (uid) => { const v = vehicles.get(uid); if (v) D.applyCustom(v.model, v.data); } });
    H.initHobby(scene, { notify: (t, k, ic) => UI.toast(t, k, ic), sfx: (n) => AU.sfx(n) });
    PL.init(scene, { notify: (t, k, ic) => UI.toast(t, k, ic), sfx: (n) => AU.sfx(n),
      teleport: (x, z, h, after) => fadeRun(() => { api.teleport(x, z); P.h = h; player.position.set(P.x, 0, P.z); player.rotation.y = h; after && after(); }),
      moveCar: (uid, f) => { const v = vehicles.get(uid); if (!v) return; const [x, z] = PL.toWorld(f, -f.w / 2 - 6, f.d / 2 + 6); v.place(x, z, f.rot); v.vf = 0; v.vx = v.vz = 0; } });
    GA.initGather(scene, { notify: (t, k, ic) => UI.toast(t, k, ic), sfx: (n) => AU.sfx(n) });
    MY.initMystery(scene, { notify: (t, k, ic) => UI.toast(t, k, ic), sfx: (n) => AU.sfx(n) });
    MY.setHooks({ teleport: (x, z, h, after) => fadeRun(() => { api.teleport(x, z); P.h = h; player.position.set(P.x, 0, P.z); player.rotation.y = h; after && after(); }), onFind: (s) => UI.showSecret(s) });
    MY.setDialogs({ pray: (r) => UI.showPray(r), cave: (k) => UI.showCave(k), hut: (first) => UI.showHut(first) });
    MY.setDug((m) => UI.showTreasure(m));
    SV.setProfileExtra((st) => MY.profileExtra(st));
    CV.initConv({ notify: (t, k, ic) => UI.toast(t, k, ic), sfx: (n) => AU.sfx(n) }); CV.setOnAlarm((a) => UI.showAlarm(a));
    D.setBoard(boardRide); D.setOnFinish(r => UI.showTAResult(r)); D.setOnStamp((s, isNew, n) => UI.showStamp(s, isNew, n));
  }
  setTimeout(() => { const lb = PR.checkLogin(); if (lb) UI.showLoginBonus(lb); }, 3200);
  setTimeout(() => applyFlash(), 0);
  if (!S.gotOrigami) { S.gotOrigami = true; if (!GM.has('origami')) GM.give('origami', 1); }
  if (!S.gotUmbrella) { S.gotUmbrella = true; if (!GM.has('umbrella')) GM.give('umbrella', 1); }
  if (!S.starterCar) {
    S.starterCar = true;
    const r = GM.giveCar('poko', 5);
    const c = S.cars.find(x => x.uid === r.uid); c.pos = { x: G.TENT_POS.x + 6, z: G.TENT_POS.z + 1, h: 0 }; c.fuel = GM.carDef(c).fuel;
    if (!S.curCar) S.curCar = r.uid;
    setTimeout(() => UI.toast('テントのとなりに、あなたの車「ポコ」があります！', 'gold', 'car'), 1500);
  }
  for (const c of S.cars) spawnOwnedCar(c);
  rebuildHouseMarks();
  ACT.rebuildField();
  W.setSeason(GM.seasonKey(GM.dateOf().mo)); W.rebuildAll();
  document.getElementById('loading').classList.remove('hidden'); setLoad(0, '街を読みこんでいます…');
  await buildAround(P.x, P.z, 0, 1);
  document.getElementById('loading').classList.add('hidden');
  mode = 'play'; sub = 'walk';
  if (S.pos.mode === 'drive' && S.curCar && vehicles.get(S.curCar)) enterCar(vehicles.get(S.curCar), true);
  if (S.pos.mode === 'interior' && S.pos.house) enterHome(S.pos.house, true);
  document.getElementById('hud').classList.remove('hidden');
  fade.classList.remove('on');
  player.visible = sub !== 'drive';
  if (S.settings.bgmOn) AU.bgm(true);
  UI.toast(`${GM.dateOf().mo}月${GM.dateOf().d}日（${GM.WD[GM.dateOf().wd]}）　${S.profileName}さん、いらっしゃい！`, 'good', 'sun');
  if (!S.tutorialDone) { S.tutorialDone = true; setTimeout(() => UI.openHelp('start'), 800); }
}
function spawnOwnedCar(c) {
  const def = GM.carDef(c); if (!def) return;
  const m = buildCar(def.type, c.color, { plate: c.plate });
  D.applyCustom(m, c);
  const v = new Vehicle(def, m); v.uid = c.uid; v.data = c;
  if (!c.pos) c.pos = { x: P.x + 4, z: P.z + 4, h: 0 };
  v.place(c.pos.x, c.pos.z, c.pos.h);
  scene.add(m); vehicles.set(c.uid, v);
  if (m.userData.glassMat) m.userData.glassMat.opacity = c.win ? 0.12 : 0.92;
  const lb = labelSprite(def.n.replace(/（.*）/, ''), '#ffbd6b'); lb.position.y = def.type === 'bicycle' ? 1.6 : 2.3; lb.visible = false; m.add(lb); v.label = lb;
  return v;
}
function rebuildHouseMarks() {
  houseMarks.clear(); mailFlags = [];
  if (tentModel) scene.remove(tentModel);
  tentModel = buildTent(0xff9f2d); tentModel.position.set(G.TENT_POS.x, 0, G.TENT_POS.z); scene.add(tentModel);
  for (const h of HOUSES) {
    const lot = G.HOUSE_LOTS[h.id]; if (!lot || h.id === 'tent') continue;
    const own = S.houses.includes(h.id);
    const lb = labelSprite(own ? `自宅：${h.n}` : `販売中：${h.n}`, own ? '#9effc8' : '#ffd38a');
    lb.position.set(lot.doorX, 4, lot.doorZ); lb.scale.set(5, 1.25, 1); houseMarks.add(lb);
  }
  // 自分の家の前のポスト
  for (const hid of S.houses) { const mp = mailboxPos(hid); if (!mp) continue; const mb = buildMailbox(); mb.position.set(mp.x, 0, mp.z); mb.rotation.y = mp.rot; houseMarks.add(mb); mailFlags.push(mb.userData.flag); }
}
let mailFlags = [];
function mailboxPos(hid) {
  const lot = G.HOUSE_LOTS[hid]; if (!lot) return null;
  const ns = !lot.face || lot.face === 'N' || lot.face === 'S';
  const fz = lot.face === 'N' ? -1 : lot.face === 'S' ? 1 : 0, fx = lot.face === 'W' ? -1 : lot.face === 'E' ? 1 : 0;
  return { x: lot.doorX + (ns ? 2.4 : fx * 0.4), z: lot.doorZ + (ns ? fz * 0.4 : 2.4), rot: Math.atan2(fx, fz || (fx ? 0 : 1)) };
}
function buildMailbox() {
  const g = new THREE.Group();
  const m = (geo, color, x, y, z, opt = {}) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: opt.r ?? 0.5, metalness: opt.mt ?? 0.1 })); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  m(new THREE.CylinderGeometry(0.05, 0.06, 1.05, 8), 0x5a4a3a, 0, 0.52, 0, { r: 0.8 });
  m(new THREE.BoxGeometry(0.42, 0.34, 0.5), 0xf2efe6, 0, 1.2, 0);
  const roof = m(new THREE.CylinderGeometry(0.21, 0.21, 0.5, 14, 1, false, 0, Math.PI), 0xe8603a, 0, 1.37, 0); roof.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  m(new THREE.BoxGeometry(0.3, 0.05, 0.02), 0x333333, 0, 1.24, 0.26);
  const flag = new THREE.Group(); flag.position.set(0.23, 1.2, -0.05); g.add(flag);
  const fp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.03), new THREE.MeshStandardMaterial({ color: 0x777777 })); fp.position.y = 0.18; flag.add(fp);
  const ff = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.14), new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff2a1a, emissiveIntensity: 0.3 })); ff.position.set(0, 0.32, 0.06); flag.add(ff);
  g.userData.flag = flag;
  return g;
}
function updateMailFlags() { const up = GM.unreadPost() > 0; for (const f of mailFlags) f.rotation.x = up ? 0 : -Math.PI / 2 + 0.05; }

// ---------- 車の乗り降り ----------
function enterCar(v, silent) {
  if (S.parked && S.parked[v.uid]) { const fee = CI.parkFee(S.parked[v.uid]); delete S.parked[v.uid]; GM.addMoney(-fee, 'コインパーキング'); UI.toast(`パーキング料金 ${GM.yen(fee)} を払いました`, '', 'parking'); }
  curVeh = v; S.curCar = v.uid; sub = 'drive'; v.shift = 'D'; v.autoPark = null; parkPick = null; syncShifter(true); PLG.emit('enter');
  if (nav.target) autoStartNav();
  player.visible = false; v.label.visible = false;
  cam.yawOff = 0; cam.dist = v.def.type === 'bicycle' ? 5 : 7.5;
  document.getElementById('driveBtns').classList.remove('hidden'); document.getElementById('walkBtns').classList.add('hidden'); document.getElementById('speedo').classList.remove('hidden'); document.body.classList.add('driving');
  if (!silent) AU.sfx('door');
  if (v.def.type === 'bicycle') { player.visible = true; }
}
// ---------- 高速道路：ランプで上り下り、料金所 ----------
const RAMP_SLOPE = Math.atan(G.HW_Y / G.RAMP.LEN);
function updateLevel(v) {
  if (v.def.type === 'bicycle') { v.lvl = 'g'; v.y = 0; v.slope = 0; return; }
  const ra = G.rampAt(v.x, v.z);
  if (!v.lvl) { v.lvl = 'g'; v.y = 0; }
  if (v.lvl === 'h' && v.run == null) v.run = G.runOf(v.x, v.z) ?? 0;
  if (v.lvl === 'h') {
    const r = G.HW_RUNS[v.run], s = r.vert ? v.z : v.x;
    // ジャンクションのループに入る？
    let took = null;
    for (const lp of G.HW_LOOPS) {
      if (lp.a !== v.run && lp.b !== v.run) continue;
      const pr = G.loopProject(lp, v.x, v.z);
      if (pr.d < G.LOOP_HALF && Math.abs(pr.y - v.y) < 1.8 && (pr.s < lp.lead + 2 || pr.s > lp.len - lp.lead - 2)) { const lat = r.vert ? Math.abs(v.x - r.c) : Math.abs(v.z - r.c); if (lat > G.HW_HALF - 2.2) { took = lp; break; } }
    }
    if (took) { v.lvl = 'p'; v.loop = took; }
    else if (ra && ra.y < G.HW_Y - 0.4) { v.lvl = 'r'; v.ramp = ra.rp; }
    else {
      if (!ra && !G.slabAt(v.x, v.z)) { const c = G.hwClamp(v.x, v.z, v.run); if (c) { v.x = c[0]; v.z = c[1]; v.vx *= 0.5; v.vz *= 0.5; v.impact = Math.max(v.impact || 0, 0.15); } }
      v.y = G.runY(v.run, r.vert ? v.z : v.x);
    }
    // 通ったICをかぞえる（料金）
    const ic = G.nearestIC(v.x, v.z, 40); if (ic && v.icSet) v.icSet.add(ic);
  }
  if (v.lvl === 'p') {
    const lp = v.loop, pr = G.loopProject(lp, v.x, v.z);
    if (pr.ext < -0.5 || pr.ext > 0.5) {
      // ループのはしから本線へ
      const ri = pr.ext < 0 ? lp.a : lp.b; v.lvl = 'h'; v.run = ri; v.loop = null;
      const r = G.HW_RUNS[ri]; v.y = G.runY(ri, r.vert ? v.z : v.x);
    } else {
      // 本線の上に出ていたら、かべはなし。しっかり本線に入ったら本線にもどる（合流の見えない壁をなくす）
      let onDeck = false;
      for (const ri of [lp.a, lp.b]) {
        const r = G.HW_RUNS[ri], p = r.vert ? v.x : v.z, s = r.vert ? v.z : v.x, lat = Math.abs(p - r.c);
        if (lat < G.HW_HALF + 0.6 && s > r.a && s < r.b && Math.abs(G.runY(ri, s) - pr.y) < 1.6) { onDeck = true; if (lat < G.HW_HALF - 3.3 || pr.d > G.LOOP_HALF + 0.4) { v.lvl = 'h'; v.run = ri; v.loop = null; v.y = G.runY(ri, s); } break; }
      }
      if (onDeck) { if (v.lvl === 'p') v.y = pr.y; }
      else if (pr.d > G.LOOP_HALF - 0.6) { const k = (G.LOOP_HALF - 0.6) / pr.d; v.x = pr.px + (v.x - pr.px) * k; v.z = pr.pz + (v.z - pr.pz) * k; v.vx *= 0.6; v.vz *= 0.6; v.impact = Math.max(v.impact || 0, 0.12); }
      v.y = pr.y;
    }
  }
  if (v.lvl === 'r') {
    if (ra) { v.y = ra.y; v.ramp = ra.rp; }
    else {
      const rp = v.ramp, r = G.HW_RUNS[rp.run];
      if (v.y < 1.2) { v.lvl = 'g'; v.y = 0; if (rp.kind === 'out') payToll(v, rp.ic); }
      else if (v.y > G.HW_Y - 1.2 && (G.slabAt(v.x, v.z) || !G.hwClamp(v.x, v.z, rp.run))) { v.lvl = 'h'; v.run = rp.run; v.y = G.HW_Y; if (rp.kind === 'in') onEnterHw(v, rp.ic); }
      else {
        // ランプのかべ
        const c = r.c + rp.o, lim = G.RAMP.HALF - 0.9;
        if (r.vert) v.x = Math.max(c - lim, Math.min(c + lim, v.x)); else v.z = Math.max(c - lim, Math.min(c + lim, v.z));
        v.vx *= 0.5; v.vz *= 0.5; v.impact = Math.max(v.impact || 0, 0.15);
      }
    }
  }
  if (v.lvl === 'g') { v.y = 0; v.run = null; if (ra && ra.y < 0.8 && ra.rp.kind === 'in') { v.lvl = 'r'; v.ramp = ra.rp; v.y = ra.y; } }
  v.hw = v.lvl !== 'g';
  // 坂でのかたむき
  v.slope = 0;
  if (v.lvl === 'r' && v.ramp) { const r = G.HW_RUNS[v.ramp.run], up = Math.sign(v.ramp.t - v.ramp.g), d = (r.vert ? Math.cos(v.h) : Math.sin(v.h)) * up; v.slope = -RAMP_SLOPE * d; }
  if (v.lvl === 'p' || v.lvl === 'h') { const py = v._py ?? v.y, dd = Math.hypot(v.vx || 0, v.vz || 0) * 0.016; if (dd > 0.05) v.slope = THREE.MathUtils.clamp(-Math.atan2(v.y - py, dd) * Math.sign(v.vf || 1), -0.3, 0.3) * 0.6 + (v.slope || 0) * 0.4; }
  v._py = v.y;
  v.model.position.y = v.y;
}
function onEnterHw(v, ic) {
  PLG.emit('hw');
  if (!v.icSet) v.icSet = new Set([ic]); GM.emit('highway');
  if (nav.hw && nav.hw.plan) nav.route = nav.hw.plan.pts.map(p => [p.x, p.z]);
  else if (nav.hw && nav.hw.exit) nav.route = G.hwPath(ic, nav.hw.exit) || [[ic.x, ic.z], [nav.hw.exit.x, nav.hw.exit.z]];
}
// 料金：通ったICの数 × 2円（ETCは 1円）。1日パスは無料、免許のランクで割引
function hwFee(n, etc) { return CI.hwPassToday() || n <= 0 ? 0 : Math.max(1, Math.round(G.fareOf(n, etc) * (1 - CI.licDisc()))); }
function chargeHw(v, n, etc, where) {
  const fee = hwFee(n, etc); if (fee) GM.addMoney(-fee, `高速道路 ${where}`); AU.sfx('coin');
  UI.toast(CI.hwPassToday() ? `${where}：1日パスで無料` : `${where}：${GM.yen(fee)}（${n}IC × ${etc ? G.FARE_IC_ETC : G.FARE_IC}円${etc ? '・ETC' : ''}${CI.licDisc() ? `・免許割引${Math.round(CI.licDisc() * 100)}%` : ''}）`, '', 'yen');
}
function finishHwNav(v) { if (nav.hw) { const f = nav.hw.final; nav.hw = null; nav.route = findRoute(v.x, v.z, f[0], f[1]); } }
// 料金所のゲート（ETC はバーをこえたとき、一般は止まったとき）
function onGate(g, lane, open) {
  const v = curVeh; if (!v) return; const etc = lane.k === 'etc';
  if (g.kind === 'in') {
    v.icSet = new Set([g.ic]); v.hwEtc = etc;
    UI.toast(etc ? `ETC：${g.ic.n}から入りました` : `${g.ic.n}：通行券を受け取りました（おりるときに払います）`, 'good', 'route'); AU.sfx(etc ? 'beep' : 'click');
  } else if (g.kind === 'out') {
    const set = v.icSet || new Set(); set.add(g.ic); chargeHw(v, set.size, etc, `${g.ic.n} 料金所`); v.icSet = null; finishHwNav(v);
  } else {
    const n = v.icSet ? v.icSet.size : 0; if (n) chargeHw(v, n, etc, g.ref.n); else UI.toast(`${g.ref.n}：ここまでの料金はありません`, '', 'yen'); v.icSet = new Set();
  }
  if (open) open();
}
function onService(g, lane, open) {
  const v = curVeh; if (!v) return;
  if (g.kind === 'in') UI.dialog(`${g.ic.n}（サービスレーン）`, 'どうしましたか？', [
    ['まちがえて入りそうになった（Uターン）', () => { const rp = g.ref, r = G.HW_RUNS[rp.run], node = rp.g - rp.dir * G.RAMP.G, p = r.c + rp.o; fade(() => { const [x, z] = r.vert ? [p, node] : [node, p]; v.lvl = 'g'; v.y = 0; v.ramp = null; v.place(x, z, v.h + Math.PI); UI.toast('係の人が出口へ案内してくれました', 'good', 'route'); }); }],
    ['このまま入る（通行券をもらう）', () => { onGate(g, { k: 'gen' }, open); }]]);
  else if (g.kind === 'out') UI.dialog(`${g.ic.n}（サービスレーン）`, 'どうしましたか？', [
    ['おりたいICを通りすぎた', () => { chargeHw(v, 1, false, `${g.ic.n}（通りすぎた分は無料）`); v.icSet = null; finishHwNav(v); open(); }],
    ['まちがえて高速に入った・逆走しそうになった', () => { UI.toast('係の人が案内してくれました。料金は無料です', 'good', 'route'); v.icSet = null; finishHwNav(v); open(); }],
    ['ふつうに払う', () => onGate(g, { k: 'gen' }, open)]]);
  else open();
}
function payToll(v, ic) { if (!v.icSet) return; const set = v.icSet; set.add(ic); chargeHw(v, set.size, !!v.data.etc, `${ic.n} 料金所`); v.icSet = null; finishHwNav(v); }
function exitCar() {
  if (curVeh && (curVeh.y || 0) > 0.5) { UI.toast('高速道路の上では降りられません。ICでおりてね', 'bad', 'route'); return; }
  const v = curVeh; if (!v) return;
  if (v.speedKmh > 8) { UI.toast('止まってから降りよう', 'bad', 'warn'); return; }
  v.cruise = 0; v.auto = null; v.autoPark = null; if (v.def.type !== 'bicycle') v.shift = 'P';
  const side = [Math.cos(v.h), -Math.sin(v.h)];
  let nx = v.x + side[0] * (v.wid / 2 + 0.8), nz = v.z + side[1] * (v.wid / 2 + 0.8);
  const r = collideWalker(nx, nz); P.x = r.x; P.z = r.z; P.h = v.h;
  v.data.pos = { x: v.x, z: v.z, h: v.h };
  PLG.emit('exit');
  curVeh = null; sub = 'walk'; player.visible = !cam.fp; if (cam.mode === 2) { cam.mode = 0; }
  player.position.set(P.x, 0, P.z); player.rotation.set(0, P.h, 0);
  document.getElementById('driveBtns').classList.add('hidden'); document.getElementById('walkBtns').classList.remove('hidden'); document.getElementById('speedo').classList.add('hidden'); document.body.classList.remove('driving');
  AU.engine(false); AU.sfx('door'); headL.intensity = 0;
}
function callCar(uid) {
  settlePark(uid);
  const c = S.cars.find(c => c.uid === uid); if (!c) return;
  // 近くの道路にもってくる
  let best = null;
  for (let r = 4; r < 60 && !best; r += 3) for (let a = 0; a < 16; a++) { const x = P.x + Math.cos(a / 16 * Math.PI * 2) * r, z = P.z + Math.sin(a / 16 * Math.PI * 2) * r; if (G.roadAt(x, z) && !G.blockedWater(x, z)) { best = [x, z]; break; } }
  if (!best) best = [P.x + 3, P.z + 3];
  const v = vehicles.get(uid) || spawnOwnedCar(c);
  const h = Math.abs((best[0] + G.HALF) % 100 - 50) > Math.abs((best[1] + G.HALF) % 100 - 50) ? 0 : Math.PI / 2;
  v.place(best[0], best[1], h); c.pos = { x: best[0], z: best[1], h };
  S.curCar = uid;
}

// ---------- 自動運転で迎えに来る ----------
const summon = { v: null, route: null, i: 0 };
function startSummon(uid) {
  settlePark(uid);
  const v = vehicles.get(uid); if (!v) return false;
  if (curVeh === v) { UI.toast('いま運転しています', '', 'car'); return false; }
  const r = findRoute(v.x, v.z, P.x, P.z);
  if (!r || routeLength(r) > 6000) { callCar(uid); UI.toast(r ? '遠すぎるので、近くまで運んでもらいました' : '道が見つからないので、近くまで運んでもらいました', '', 'car'); return true; }
  summon.v = v; summon.route = r; summon.i = 1; v.data.locked = false;
  UI.toast(`${v.def.n} が自動運転でむかえに来ます（約${(routeLength(r) / 1000).toFixed(1)}km）`, 'good', 'nav');
  return true;
}
function updateSummon(dt) {
  const v = summon.v; if (!v) return;
  if (curVeh === v || sub === 'interior') { summon.v = null; return; }
  const r = summon.route;
  if (Math.hypot(P.x - v.x, P.z - v.z) < 9 || summon.i >= r.length) { summon.v = null; v.data.pos = { x: v.x, z: v.z, h: v.h }; AU.sfx('horn'); UI.toast('車が着きました！', 'gold', 'car'); return; }
  const [tx, tz] = r[summon.i];
  // 左側通行っぽく少し左へ
  const dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
  if (d < 4) { summon.i++; return; }
  const th = Math.atan2(dx, dz); let dh = th - v.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
  v.h += dh * Math.min(1, dt * 3);
  const sp = Math.abs(dh) > 0.6 ? 6 : 13;
  v.x += Math.sin(v.h) * sp * dt; v.z += Math.cos(v.h) * sp * dt;
  v.model.position.set(v.x, 0, v.z); v.model.rotation.set(0, v.h, 0);
  for (const w of v.model.userData.wheels) w.rotation.x += sp * dt / 0.3;
  if (v.def.fuel) v.data.fuel = Math.max(0, v.data.fuel - sp * dt / (v.def.eff * 1000));
}
function resetCar(uid) {
  settlePark(uid);
  const c = S.cars.find(x => x.uid === uid); if (!c) return;
  const v = vehicles.get(uid); if (curVeh === v) exitCar();
  let x, z, h = 0;
  if (S.home === 'tent' || !G.HOUSE_LOTS[S.home]) { x = G.TENT_POS.x + 6; z = G.TENT_POS.z + 1; }
  else {
    // 家の駐車場のあいている場所（5台）。いっぱいなら車の順番で決める
    const sp = G.parkingSpots(S.home), others = [...vehicles.values()].filter(o => o !== v);
    let pick = sp.find(q => !others.some(o => Math.hypot(o.x - q[0], o.z - q[1]) < 2.2)) || sp[Math.max(0, S.cars.indexOf(c)) % sp.length];
    [x, z, h] = pick;
  }
  if (summon.v === v) summon.v = null;
  (v || spawnOwnedCar(c)).place(x, z, h); c.pos = { x, z, h };
  UI.toast(S.home === 'tent' ? '車をテントのとなりにもどしました' : '車を家の駐車場にもどしました', 'good', 'house');
}
function flashCar(uid) {
  const v = vehicles.get(uid); if (!v || !v.model.userData.head) return;
  const h = v.model.userData.head; let n = 0;
  const t = setInterval(() => { h.emissiveIntensity = n % 2 ? 0.2 : 3; if (++n > 3) { clearInterval(t); h.emissiveIntensity = 0.2; } }, 180);
}
// ---------- 家に入る ----------
function enterHome(id, silent) {
  const h = GM.houseDef(id); if (!h) return;
  if (curVeh) exitCar();
  ACT.endActivity();
  interior.size = h.room;
  if (!S.dev[id]) S.dev[id] = [];
  buildRoom(id, h.kind, S.furn[id] || [], S.dev[id]);
  interior.items.forEach((it, i) => { it.idx = i; });
  interior.active = true; sub = 'interior';
  interior.scene.add(player);
  P.ix = interior.door.x + 0.6; P.iz = interior.door.z - 0.6; P.ih = Math.PI;
  cam.yaw = id === 'tent' ? 0 : -0.5; cam.pitch = id === 'tent' ? 0.95 : 0.62;
  setMainLight(!!(S.dev[id].main));
  hideAllNPC();
  if (!silent) { AU.sfx('door'); UI.toast(`${h.n} に入りました`, 'good', 'house'); }
  document.getElementById('minimap').classList.add('hidden');
}
function visitFriend(prof) {
  let items = []; try { items = JSON.parse(prof.house || '[]').map(([id, x, z, r]) => ({ id, x, z, r })); } catch {}
  const h = GM.houseDef(prof.homeId); if (!h || h.kind === 'tent') { UI.toast(`${prof.name}さんはまだテントぐらしです`, '', 'tent'); return; }
  if (curVeh) exitCar();
  fade(() => {
    visit.back = { x: P.x, z: P.z }; visit.name = prof.name;
    interior.size = h.room; buildRoom(prof.homeId, h.kind, items, []); interior.items.forEach((it, i) => { it.idx = i; });
    interior.active = true; interior.visiting = true; sub = 'interior'; interior.scene.add(player);
    P.ix = interior.door.x + 0.6; P.iz = interior.door.z - 0.6; P.ih = Math.PI; setMainLight(true); hideAllNPC();
    document.getElementById('minimap').classList.add('hidden');
    UI.toast(`${prof.name}さんの家（${h.n}）に遊びに来ました。ドアから帰れます`, 'good', 'house'); AU.sfx('door'); GM.emit('visit');
  });
}
const visit = { back: null, name: '' };
function exitHome() {
  if (interior.visiting) { interior.visiting = false; interior.active = false; sub = 'walk'; scene.add(player); if (visit.back) { P.x = visit.back.x; P.z = visit.back.z; } document.getElementById('minimap').classList.remove('hidden'); AU.sfx('door'); return; }
  const id = interior.house; const lot = G.HOUSE_LOTS[id];
  saveDevices();
  interior.active = false; sub = 'walk';
  scene.add(player);
  P.x = lot.doorX + (lot.face === 'E' ? 2 : lot.face === 'W' ? -2 : 0); P.z = lot.doorZ + (lot.face === 'S' ? 2 : lot.face === 'N' ? -2 : 0);
  if (id === 'tent') { P.x = G.TENT_POS.x; P.z = G.TENT_POS.z + 3.6; }
  setGhost(null);
  document.getElementById('minimap').classList.remove('hidden');
  document.getElementById('editUI').classList.add('hidden');
  AU.sfx('door');
}
function saveDevices() {
  const id = interior.house; if (!id || interior.visiting) return;
  S.furn[id] = interior.items.map(it => ({ id: it.p.id, x: +it.m.position.x.toFixed(2), z: +it.m.position.z.toFixed(2), r: +(it.m.rotation.y).toFixed(3) }));
  const main = S.dev[id] && S.dev[id].main;
  S.dev[id] = interior.items.map(it => it.state); S.dev[id].main = main;
}
// 家電を使う
function useDevice(it) {
  const s = it.state, a = it.def.act, id = interior.house;
  const done = () => { applyState(it); saveDevices(); };
  switch (a) {
    case 'light': s.on = !s.on; AU.sfx('switch'); done(); break;
    case 'tv': case 'pc':
      if (!s.on) { s.on = true; s.ch = 0; AU.sfx('switch'); done(); }
      else UI.dialog(it.def.n, a === 'tv' ? 'テレビを見ますか？' : 'パソコンで何をしますか？', [
        [a === 'tv' ? 'チャンネルを変える' : 'ネットを見る', () => { s.ch = ((s.ch || 0) + 1) % 4; S.stats.mood = Math.min(100, S.stats.mood + 2); done(); }],
        ...(a === 'pc' ? [['ネットで買い物', () => UI.openApp('shop')]] : []),
        ['しばらく見る（30分）', () => { fastForward(30); S.stats.mood = Math.min(100, S.stats.mood + 8); UI.toast('のんびりできた', 'good', 'smile'); }],
        ['電源を切る', () => { s.on = false; AU.sfx('switch'); done(); }], ['もどる', null]]);
      break;
    case 'ac': UI.openAC(id, it); break;
    case 'fan': case 'heater': case 'kotatsu': case 'music': s.on = !s.on; AU.sfx('switch'); done(); if (a === 'kotatsu' && s.on) UI.toast('こたつ、あったかい…', 'good', 'flame'); break;
    case 'aquarium': S.stats.mood = Math.min(100, S.stats.mood + 4); UI.toast('お魚を見て、心がおだやかになった', 'good', 'fish'); break;
    case 'washer':
      if (s.run) { UI.toast(`洗濯中です（あと${Math.ceil(s.left || 0)}分）`, '', 'washer'); break; }
      s.run = true; s.left = 45; const det = GM.useOnce('detergent'); S.bills.water += 1;
      AU.sfx('beep'); UI.toast(det ? '洗濯をはじめました（45分）' : '洗剤なしで洗濯をはじめました（洗剤があるとよりきれいに）', 'good', 'washer'); s.det = det; done(); break;
    case 'bath':
      if (!s.full) { s.full = true; S.bills.water += 1; S.bills.gas += 1; AU.sfx('water'); UI.toast('お風呂をわかしました', 'good', 'bath'); done(); }
      else UI.dialog('お風呂', 'お風呂に入りますか？', [['入る（30分）', () => {
        fade(() => { fastForward(30); S.stats.hyg = 100; let m = 10; if (GM.useOnce('bathsalt', { bathsalt: 1 })) m += 15; if (GM.has('shampoo')) m += 5; S.stats.mood = Math.min(100, S.stats.mood + m); s.full = false; done(); UI.toast('さっぱりした！', 'good', 'bath'); });
      }], ['やめる', null]]);
      break;
    case 'toilet': S.bills.water += 0.2; AU.sfx('water'); S.stats.mood = Math.min(100, S.stats.mood + 1); UI.toast('すっきり', '', 'drop'); break;
    case 'sink': S.bills.water += 0.1; AU.sfx('water'); S.stats.hyg = Math.min(100, S.stats.hyg + 10); UI.toast('顔を洗ってさっぱり', 'good', 'drop'); break;
    case 'sleep': UI.sleepMenu(it.def.id === 'sp_sleepingbag' ? (GM.has('sleepingbag') ? 0.85 : 0.6) : it.def.cat === 'futon' ? 0.9 : 1); break;
    case 'sit': S.stats.mood = Math.min(100, S.stats.mood + 2); UI.toast('ひとやすみ', '', 'sofa'); break;
    case 'fridge': UI.openFridge(); break;
    case 'cook': UI.openCook(it); break;
    case 'micro': UI.openFridge(true); break;
    case 'piano': UI.openPiano(); break;
    case 'clock': { const d = GM.dateOf(); UI.toast(`いまは ${GM.fmtTime(d.h, d.mi)} です`, '', 'clock'); break; }
    case 'mirror': case 'closet': UI.openApp('outfit'); break;
    case 'view': S.stats.mood = Math.min(100, S.stats.mood + 1); UI.toast('すてきな絵', '', 'image'); break;
    case 'water': if (s.day !== GM.dateOf().day) { s.day = GM.dateOf().day; S.stats.mood = Math.min(100, S.stats.mood + 2); UI.toast('植物に水をあげました', 'good', 'sprout'); done(); } else UI.toast('今日はもう水をあげました', '', 'sprout'); break;
  }
}
function deviceLabel(it) {
  const s = it.state, a = it.def.act;
  return ({ light: s.on ? '電気を消す' : '電気をつける', tv: s.on ? 'テレビ' : 'テレビをつける', pc: s.on ? 'パソコン' : 'パソコンをつける', ac: 'エアコンを操作', fan: s.on ? '扇風機を止める' : '扇風機をつける', heater: s.on ? 'ヒーターを消す' : 'ヒーターをつける', kotatsu: s.on ? 'こたつを消す' : 'こたつに入る', music: s.on ? '音楽を止める' : '音楽をかける', aquarium: '水槽をながめる', washer: s.run ? '洗濯中…' : '洗濯する', bath: s.full ? 'お風呂に入る' : 'お風呂をわかす', toilet: 'トイレを使う', sink: '顔を洗う', sleep: 'ねる', sit: 'すわる', fridge: '冷蔵庫をあける', cook: '料理する', micro: '電子レンジで温める', piano: 'ピアノをひく', clock: '時計を見る', mirror: '鏡を見る（コーデ）', closet: 'クローゼット（コーデ）', view: '絵をながめる', water: '水やり' })[a] || '使う';
}

// ---------- 時間を進める（寝る・お風呂・バイトなど） ----------
function fastForward(minutes, opts = {}) {
  const before = GM.dateOf();
  let left = minutes;
  while (left > 0) { const st = Math.min(30, left); TW.tickPet(st, false, 0); GM.tickStats(st, { sleeping: opts.sleeping, working: opts.working, indoor: true, comfort: 0 }); GM.tickUtilities(st); advanceDevices(st); S.min += st; left -= st; checkCalendar(before); }
}
function advanceDevices(dmin) {
  for (const hid of S.houses) {
    const dev = S.dev[hid]; if (!dev) continue;
    dev.forEach((st, i) => {
      if (st && st.run) { st.left = (st.left || 45) - dmin; if (st.left <= 0) { st.run = false; S.stats.hyg = Math.min(100, S.stats.hyg + (st.det ? 20 : 10)); UI.toast(`${GM.houseDef(hid).n}の洗濯が終わりました`, 'good', 'washer'); if (interior.active && interior.house === hid && interior.items[i]) { interior.items[i].state = st; applyState(interior.items[i]); } } }
    });
  }
}
let lastDay = -1, lastMonth = -1;
function checkCalendar() {
  const d = GM.dateOf();
  if (lastDay === -1) { lastDay = d.day; lastMonth = d.mo; return; }
  if (d.day !== lastDay) {
    lastDay = d.day;
    GM.fieldDailyGrowth(); ACT.rebuildField();
    if (GM.rodGift()) UI.toast('ポストに釣りセットのプレゼントがとどいています', 'good', 'mail');
    { const r = TW.dailyTown((name) => UI.toast(`ポストに${name}さんから手紙がとどきました`, '', 'mail')); if (r === 'bday') { AU.sfx('fanfare'); UI.toast('おたんじょうびおめでとう！ケーキとプレゼントがとどいています', 'gold', 'cake'); } }
    for (const b of GM.checkOverdue()) UI.toast(`${b.mo}月分の請求書の期限が過ぎたので、延滞金つき ${GM.yen(b.paidTotal)} が引き落とされました`, 'bad', 'receipt');
    if (d.mo === 1 && d.d === 1) { GM.addMoney(10000, 'お年玉'); UI.toast('あけましておめでとう！お年玉 ¥10,000 をもらいました', 'gold', 'gift'); }
    const ev = GM.activeEvents(d).filter(e => e.d1 === d.d);
    for (const e of ev) UI.toast(`イベント：${e.n}　${e.desc}`, 'gold', e.ic);
    const se = GM.seasonKey(d.mo); W.setSeason(se);
    CI.daily(d, (msg, kind, ic) => UI.toast(msg, kind, ic), api);
  }
  if (d.mo !== lastMonth) {
    const prev = lastMonth; lastMonth = d.mo;
    const bl = GM.issueBill(prev);
    if (bl) UI.toast(`ポストに${prev}月分の請求書（${GM.yen(bl.amount)}）が届きました。${bl.due - d.day}日以内に払ってね`, '', 'receipt');
    W.rebuildAll();
  }
}
function fadeRun(fn) { return fade(fn); }
function fade(fn) {
  const f = document.getElementById('fade'); f.classList.add('on');
  setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 250); }, 500);
}
function sleep(quality, hours) {
  GM.emit('sleep');
  fade(() => {
    const d = GM.dateOf();
    let mins = hours ? hours * 60 : ((7 - d.hour + 24) % 24 || 24) * 60;
    if (!hours && mins > 12 * 60) mins = 8 * 60;
    mins = Math.max(60, Math.min(mins, 14 * 60));
    fastForward(mins, { sleeping: true });
    S.stats.sleep = Math.max(0, S.stats.sleep - mins / 60 * 14 * quality);
    S.stats.mood = Math.min(100, S.stats.mood + (quality >= 0.9 ? 12 : 4));
    AU.sfx('sleep');
    const d2 = GM.dateOf();
    UI.toast(`${GM.fmtTime(d2.h, d2.mi)} に目がさめました。${quality < 0.7 ? '少し体がいたい…' : 'よく眠れた！'}`, 'good', 'sun');
    autosave(true);
  });
}

// ---------- 配達バイト ----------
function startDelivery(fac) {
  if (!curVeh && !S.curCar) { UI.toast('配達には車か自転車が必要です（ディーラーで買えます）', 'bad', 'car'); return; }
  let tx, tz, tries = 0;
  do {
    const a = Math.random() * Math.PI * 2, d = 500 + Math.random() * 1900;
    tx = fac.doorX + Math.cos(a) * d; tz = fac.doorZ + Math.sin(a) * d; tries++;
  } while ((tries < 40) && (!G.inBounds(tx, tz) || ![G.Z.RESIDENTIAL, G.Z.SUBURB, G.Z.COMMERCIAL, G.Z.DOWNTOWN].includes(G.zoneAtPos(tx, tz)) || G.roadAt(tx, tz) === 0 && false));
  // 一番近い道のはしに
  const i = Math.round((tx + G.HALF) / 100), j = G.blockOf(tz);
  tx = G.L(i) + 9; tz = G.L(j) + 50;
  const dist = Math.hypot(tx - fac.doorX, tz - fac.doorZ);
  const limit = Math.round(dist / 7 + 90);
  job.active = { fac, tx, tz, dist, limit, t: 0, wage: PR.wageOf(fac.chain), n: (job.active ? job.active.n : 0) + 1 };
  setNav(tx, tz, `配達先：${G.areaName(tx, tz).replace(/（.*）/, '')}`);
  UI.toast(`荷物をのせました。${G.areaName(tx, tz)} まで届けてください（制限 ${Math.floor(limit / 60)}分${limit % 60}秒）`, 'good', 'truck');
}
function updateDelivery(dt) {
  const j = job.active; if (!j) return;
  j.t += dt;
  const left = Math.max(0, j.limit - j.t);
  const ob = document.getElementById('objective'); ob.classList.remove('hidden');
  ob.innerHTML = `${icon('truck', 18)} 配達中　のこり ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}　${Math.round(Math.hypot(j.tx - P.x, j.tz - P.z))}m`;
  if (Math.hypot(j.tx - (curVeh ? curVeh.x : P.x), j.tz - (curVeh ? curVeh.z : P.z)) < 14) {
    const late = j.t > j.limit;
    const pay = Math.round((j.wage * 0.5 + j.dist * 0.45) * (late ? 0.5 : 1) / 10) * 10;
    GM.addMoney(pay, '配達のバイト'); S.jobs.deliveries++; S.jobs.earned += pay; GM.emit('job', { chain: j.fac.chain, pay, delivery: true });
    AU.sfx('coin');
    UI.toast(`配達完了！ ${GM.yen(pay)} もらいました${late ? '（おくれたので半分）' : ''}`, 'gold', 'yen');
    clearNav(); ob.classList.add('hidden');
    const fac = j.fac; job.active = null;
    UI.dialog('はやぶさ宅配', '次の荷物も運びますか？', [['運ぶ', () => startDelivery(fac)], ['今日はおわり', null]]);
  }
}
export function cancelDelivery() { job.active = null; clearNav(); document.getElementById('objective').classList.add('hidden'); }

// ---------- ナビ ----------
function setNav(x, z, label = '目的地', useHw) {
  CV.guideMark('nav');
  nav.target = [x, z]; nav.label = label; nav.hw = null;
  const from = curVeh ? [curVeh.x, curVeh.z] : [P.x, P.z];
  if (useHw === undefined) useHw = !!S.settings.navHighway;
  const e = G.nearestIC(from[0], from[1]), xx = G.nearestIC(x, z);
  const etc = !!(curVeh && curVeh.data.etc), onHw = curVeh && curVeh.lvl === 'h';
  const plan = useHw && e && xx && e !== xx && !onHw ? G.hwPlan(e, xx, etc) : null;
  if (useHw && e && xx && e !== xx && Math.hypot(x - from[0], z - from[1]) > 2000 && (plan || onHw) && G.hwPath(e, xx)) {
    const after = findRoute(xx.x, xx.z, x, z) || [];
    nav.hw = { entry: e, entryPt: plan ? plan.approach : rampPt(e, 'in', [xx.x - e.x, xx.z - e.z]), exit: xx, final: [x, z], plan, hwp: plan ? plan.pts.map(p => [p.x, p.z]) : (G.hwPath(e, xx) || []), after, fare: G.hwFare(e, xx) };
    if (onHw) { const hp = hwFromHere(curVeh, xx); nav.hw.plan = hp; nav.route = hp ? hp.pts.map(p => [p.x, p.z]) : (G.hwPath(G.nearestIC(curVeh.x, curVeh.z), xx) || [[curVeh.x, curVeh.z], [xx.x, xx.z]]); }
    else { const ep = nav.hw.entryPt || [e.x, e.z]; nav.route = findRoute(from[0], from[1], ep[0], ep[1]); const f = nav.hw.fare; UI.toast(`高速道路をつかうルート：${e.n} → ${xx.n}${f ? `（料金 ${f.n}IC：${GM.yen(f.yen)}・ETCなら${GM.yen(f.etc)}）` : ''}`, '', 'route'); }
  } else nav.route = findRoute(from[0], from[1], x, z);
  beam.visible = true; beam.position.set(x, 80, z);
  autoStartNav();
}
// マップの「自動運転：自動で開始」がオンなら、ナビを決めたらすぐ自動運転
function autoStartNav() {
  const v = curVeh; if (!S.settings.navAutoStart || !v || !canAuto(v) || (v.lvl !== 'h' && (v.y || 0) > 0.5) || v.autoPark) return;
  setTimeout(() => { if (curVeh === v && nav.target && !v.autoPark) { v.auto = null; toggleAuto(v); } }, 300);
}
// マップの「着いたら駐車場に止める」がオンなら、目的地の近くの駐車場へ自動駐車
function arriveAutoPark(v, tx, tz) {
  if (!S.settings.navAutoPark || !v || v.def.type === 'bicycle' || v.autoPark || v.speedKmh > 25 || v.lvl === 'h' || (v.y || 0) > 0.5) return false;
  const st = nearStalls(tx, tz, 70).sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz))[0];
  if (st && Math.hypot(st.x - v.x, st.z - v.z) < 1.5) return false;
  if (!st || Math.hypot(st.x - v.x, st.z - v.z) > 90) { UI.toast('目的地の近くに空いている駐車場がありませんでした', '', 'parking'); return false; }
  beginAutoPark(v, st); return true;
}
// ---------- 電車：改札を通って、線路を走って行く ----------
function trainGo(f) {
  const st = PL.stationOf(f), tk = S.ticket; if (!st || !tk || !GM.has('kippu')) return;
  const dest = PL.STATIONS[tk.to], sA = G.RAIL.stS[st.idx], sB = G.RAIL.stS[tk.to];
  if (!dest || sA < 0 || sB < 0) { const r = PL.useGate(f); if (r === 'noticket') UI.toast('きっぷがありません', '', 'ticket'); return; }
  GM.take('kippu', 1); S.ticket = null; AU.sfx('gate'); GM.emit('train', { n: tk.n });
  const df = G.facilityAt(dest.bi, dest.bj), back = df ? { x: df.doorX + Math.sin(df.rot) * 2, z: df.doorZ + Math.cos(df.rot) * 2 } : { x: P.x, z: P.z };
  UI.toast(`${dest.name}ゆきの電車に乗りました（${tk.n}駅）。「おりる」ですぐ着くこともできます`, 'good', 'train');
  api.rideCustom(() => TR.rideTrain(st.idx, tk.to, back, () => UI.toast(`${dest.name}に着きました`, 'good', 'train')));
}
// ---------- パトカー：一般道で180km/hをこえるとスピード違反（高速道路はOK） ----------
const chase = { on: false, m: null, over: 0, top: 0, lost: 0, x: 0, z: 0, h: 0, t: 0 };
function updateChase(dt) {
  const v = curVeh;
  if (v && v.def.type !== 'bicycle' && v.lvl === 'g' && !v.auto && v.speedKmh > 180) chase.over += dt; else chase.over = Math.max(0, chase.over - dt * 0.5);
  if (!chase.on && v && chase.over > 1.5) {
    chase.on = true; chase.top = v.speedKmh; chase.lost = 0; chase.t = 0;
    if (!chase.m) { chase.m = buildCar('sedan', '#f4f4f4', { simple: true }); decorateEmergency(chase.m, 'police'); }
    chase.x = v.x - Math.sin(v.h) * 45; chase.z = v.z - Math.cos(v.h) * 45; chase.h = v.h; chase.m.position.set(chase.x, 0, chase.z); scene.add(chase.m);
    UI.toast('「そこの車、止まりなさい！」パトカーが追いかけてきた！（スピード違反）', 'bad', 'siren');
  }
  if (!chase.on) return;
  chase.t += dt;
  const tx = v ? v.x - Math.sin(v.h) * 8 : P.x, tz = v ? v.z - Math.cos(v.h) * 8 : P.z, dx = tx - chase.x, dz = tz - chase.z, dist = Math.hypot(dx, dz);
  if (v) chase.top = Math.max(chase.top, v.speedKmh);
  const sp = Math.max(18, (v ? Math.abs(v.vf) : 0) + 6);
  if (dist > 1) { chase.h = Math.atan2(dx, dz); const st = Math.min(dist - 6, sp * dt); if (st > 0) { chase.x += Math.sin(chase.h) * st; chase.z += Math.cos(chase.h) * st; } }
  chase.m.position.set(chase.x, 0, chase.z); chase.m.rotation.y = chase.h;
  const L = chase.m.userData.lights, ph = Math.floor(gameT * 6) % 2; if (L) { L[0].material.emissiveIntensity = ph ? 2.5 : 0.2; L[1].material.emissiveIntensity = ph ? 0.2 : 2.5; }
  const realD = v ? Math.hypot(v.x - chase.x, v.z - chase.z) : Math.hypot(P.x - chase.x, P.z - chase.z);
  // つかまる：止まる・車をおりる
  if ((!v || Math.abs(v.vf) < 2.2) && realD < 22) {
    chase.on = false; scene.remove(chase.m);
    let fine = Math.round((10000 + Math.max(0, chase.top - 180) * 300) / 100) * 100; const om = GM.has('omamori'); if (om) fine = Math.round(fine / 2);
    GM.addMoney(-fine, 'スピード違反の反則金'); S.violations = (S.violations || 0) + 1; AU.sfx('error');
    UI.dialog('警察官', `スピード違反です。一般道で ${Math.round(chase.top)}km/h 出ていました（180km/h まではOKの道です）。\n反則金 ${GM.yen(fine)} です${om ? '（お守りで半分になりました）' : ''}。安全運転でね！`, [['ごめんなさい', null]]);
    return;
  }
  // にげきる：高速道路に入る・ずっと遠い
  if (v && v.lvl !== 'g') chase.lost += dt * 3; else if (realD > 320) chase.lost += dt; else chase.lost = Math.max(0, chase.lost - dt);
  if (chase.lost > 15 || chase.t > 240) { chase.on = false; scene.remove(chase.m); UI.toast('パトカーをまいた…。でも安全運転でね', '', 'siren'); }
}
// ---------- コインパーキング ----------
function settlePark(uid) { const p = S.parked && S.parked[uid]; if (!p) return; const fee = CI.parkFee(p); delete S.parked[uid]; GM.addMoney(-fee, 'コインパーキング'); UI.toast(`パーキング料金 ${GM.yen(fee)} を払いました`, '', 'parking'); }
function parkCar(v, f) {
  const st = CI.parkStalls(f), others = [...vehicles.values()].filter(o => o !== v);
  const spot = st.find(q => !others.some(o => Math.hypot(o.x - q[0], o.z - q[1]) < 2.5));
  if (!spot) { UI.toast('満車です。ほかのパーキングをさがしてね', 'bad', 'parking'); return; }
  fade(() => {
    exitCar(); v.vx = v.vz = v.vf = 0; v.place(spot[0], spot[1], spot[2]); v.data.pos = { x: spot[0], z: spot[1], h: spot[2] };
    (S.parked ||= {})[v.uid] = { since: S.min, name: f.name, x: spot[0], z: spot[1] };
    P.x = f.doorX; P.z = f.doorZ; player.position.set(P.x, 0, P.z);
    UI.toast(`${f.name} に車をあずけました（1時間${CI.PARK_RATE}円・1日最大${CI.PARK_MAX}円）。マイカーアプリからすぐよべます`, 'good', 'parking'); AU.sfx('beep');
  });
}
// ---------- 自動車教習所：まわりのブロックを走る教習 ----------
function startLesson(f) {
  const rank = CI.licRank(), L = CI.LESSONS[rank]; if (!L) return false;
  let v = curVeh && curVeh.def.type !== 'bicycle' ? curVeh : null;
  if (!v) { let bd = 60; for (const o of vehicles.values()) { if (o.def.type === 'bicycle') continue; const d = Math.hypot(o.x - f.doorX, o.z - f.doorZ); if (d < bd) { bd = d; v = o; } } }
  if (!v) { UI.toast('教習所の近く（60m以内）に自分の車をとめてから来てね', 'bad', 'car'); return false; }
  const bi = G.blockOf(f.x), bj = G.blockOf(f.z), s = L.size, X = (i) => -G.HALF + i * 100, i0 = bi - Math.floor((s - 1) / 2), j0 = bj - Math.floor((s - 1) / 2);
  const cs = [[X(i0), X(j0)], [X(i0 + s), X(j0)], [X(i0 + s), X(j0 + s)], [X(i0), X(j0 + s)]];
  const wp = []; for (let k = 0; k < L.laps; k++) wp.push(...cs); wp.push(cs[0]);
  const pts = []; for (let k = 1; k < wp.length; k++) { const r = findRoute(wp[k - 1][0], wp[k - 1][1], wp[k][0], wp[k][1]); if (r) pts.push(...(pts.length ? r.slice(1) : r)); }
  if (pts.length < 3) { UI.toast('このまわりでは教習コースが作れませんでした', 'bad', 'warn'); return false; }
  const len = routeLength(pts), tlim = Math.round(len / (L.limit / 3.6 * 0.45));
  fade(() => {
    if (curVeh !== v) { if (curVeh) exitCar(); enterCar(v, true); }
    const h = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); v.vx = v.vz = v.vf = 0; v.lvl = 'g'; v.y = 0; v.place(pts[0][0], pts[0][1], h); v.auto = null; v.cruise = 0;
    D.startLesson(pts, { n: L.n, limit: L.limit, tlim,
      onDone: (t) => { S.lic = rank + 1; GM.addMoney(500, '教習のごほうび'); AU.sfx('fanfare'); UI.dialog('教習所', `合格！（${Math.floor(t / 60)}分${Math.round(t % 60)}秒）\n「${CI.LIC[S.lic]}」になりました。高速道路・ガソリン・充電が ${Math.round(CI.licDisc() * 100)}% 引きになります`, [['やった！', null]]); PR.addXp && PR.addXp(30, '教習'); },
      onFail: (why) => { UI.dialog('教習所', `ざんねん…${why}。また受けてね`, [['もう一回がんばる', null]]); } });
    UI.toast(`${L.n}：制限速度 ${L.limit}km/h・制限時間 ${Math.floor(tlim / 60)}分。ゲートを順番に通ってね`, 'good', 'car');
  });
  return true;
}
// ---------- 火事イベント ----------
const fire = { on: null, g: null, check: 0 };
const fireLight = new THREE.PointLight(0xff8a2a, 0, 60); fireLight.position.set(0, -500, 0); scene.add(fireLight);
function fireVisual() {
  const g = new THREE.Group(), fl = new THREE.MeshBasicMaterial({ color: 0xff7a1a }), fl2 = new THREE.MeshBasicMaterial({ color: 0xffd23a }), sm = new THREE.MeshBasicMaterial({ color: 0x4a4a4e, transparent: true, opacity: 0.55, depthWrite: false });
  for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.2 + (k % 3) * 0.5, 4 + (k % 4), 7), k % 2 ? fl : fl2); c.position.set((k % 3 - 1) * 3, 2, (Math.floor(k / 3) - 1) * 3); c.userData.ph = k; g.add(c); }
  for (let k = 0; k < 10; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), sm); s.userData.smoke = k; g.add(s); }
  return g;
}
// 消防署で「出動を待つ」→ すぐに近くで火事が起きる（勝手には起きない）
function startFire(force, from) {
  if (fire.on) return false;
  const ox = from ? from.x : P.x, oz = from ? from.z : P.z;
  const cands = W.loadedFacilities().filter(f => !['station', 'firestation', 'coinpark', 'evcharge', 'gas', 'camp', 'airport', 'ferry'].includes(f.kind)).map(f => [f, Math.hypot(f.doorX - ox, f.doorZ - oz)]).filter(([, d]) => d > (force ? 80 : 120) && d < 650);
  if (!cands.length) return false;
  const [f, dist] = cands[Math.floor(Math.random() * cands.length)];
  fire.g ||= fireVisual(); fire.g.position.set(f.x, f.h, f.z); if (!fire.g.parent) scene.add(fire.g); fire.g.visible = true;
  fireLight.position.set(f.x, f.h + 6, f.z); fireLight.intensity = 3;
  fire.on = { f, until: S.min + 180 };
  AU.sfx('bell');
  UI.dialog('出動指令！', `${f.name} で火事が起きました！（ここから ${Math.round(dist)}m）\n消防車で現場へ行って「消火を手伝う」と、お礼 5,000円。`, [
    ['消防車で出動', () => { warpTo(f.doorX, f.doorZ, `火事：${f.name}`, 0); setTimeout(() => UI.toast('現場に着いた！「消火を手伝う」を押してね', 'good', 'flame'), 1200); }],
    ['自分で行く（ナビ）', () => setNav(f.doorX, f.doorZ, `火事：${f.name}`)]]);
  return true;
}
function waitFire(st) {
  if (fire.on) { UI.toast('もう火事が起きています。現場へ行ってね', 'bad', 'flame'); return; }
  fade(() => {
    fastForward(5);
    setTimeout(() => { if (!startFire(true, st ? { x: st.doorX, z: st.doorZ } : null)) UI.toast('近くに火事になりそうな建物がありませんでした。街の中の消防署で待ってね', 'bad', 'flame'); }, 400);
  });
}
function endFire(ok) {
  if (!fire.on) return; const f = fire.on.f; fire.on = null; if (fire.g) fire.g.visible = false; fireLight.intensity = 0;
  if (ok) { GM.addMoney(5000, '消火のお礼'); S.stats.mood = Math.min(100, S.stats.mood + 15); GM.emit('fire'); UI.dialog('消防署', `ありがとう！${f.name} の火が消えたよ。\nお礼に 5,000円 どうぞ`, [['よかった！', null]]); AU.sfx('fanfare'); }
  else UI.toast(`${f.name} の火事は消防車が消しました`, '', 'flame');
  if (nav.label && nav.label.startsWith('火事')) clearNav();
}
function updateFire(dt) {
  fire.check -= dt;
  if (fire.check <= 0) { fire.check = 5; if (fire.on && S.min > fire.on.until) endFire(false); }
  if (fire.on && fire.g) { const t = gameT; fire.g.children.forEach(c => { if (c.userData.ph != null) c.scale.set(1, 0.8 + Math.sin(t * 7 + c.userData.ph) * 0.25, 1); else if (c.userData.smoke != null) { const k = c.userData.smoke, q = ((t * 0.25 + k / 10) % 1); c.position.set(Math.sin(k * 2.3) * 3 + q * 4, 5 + q * 26, Math.cos(k * 1.7) * 3); c.scale.setScalar(0.8 + q * 2.2); } }); }
}
// ---------- 自動運転（ナビの目的地まで、ふつうの道路だけを走る） ----------
function lanePath(r) {
  // 道路の中心線を左側通行の車線にずらす
  const out = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[Math.max(0, i - 1)], b = r[i], c = r[Math.min(r.length - 1, i + 1)];
    let nx = 0, nz = 0;
    for (const [p, q] of [[a, b], [b, c]]) { const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); if (L > 0.5) { nx += dz / L; nz += -dx / L; } }
    const L = Math.hypot(nx, nz) || 1, k = G.roadAt(b[0], b[1]) || 1, off = G.ROAD_HALF[k] * 0.34;
    out.push([b[0] + nx / L * off, b[1] + nz / L * off]);
  }
  return out;
}
function autoRoute(v, tgt) {
  const t = tgt || nav.target; const r = findRoute(v.x, v.z, t[0], t[1]); if (!r || r.length < 3) return null;
  const nodes = r.slice(1, -1);
  // ゴール：目的地にいちばん近い道路の上の点
  const last = nodes[nodes.length - 1], N0 = G.HALF, i0 = Math.round((last[0] + N0) / 100), j0 = Math.round((last[1] + N0) / 100);
  let end = last, bd = Math.hypot(t[0] - last[0], t[1] - last[1]);
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ok = di ? G.hRoad(j0, Math.min(i0, i0 + di)) : G.vRoad(i0, Math.min(j0, j0 + dj)); if (!ok) continue;
    const q = [last[0] + di * 100, last[1] + dj * 100], dx = q[0] - last[0], dz = q[1] - last[1];
    const s = Math.max(0, Math.min(1, ((t[0] - last[0]) * dx + (t[1] - last[1]) * dz) / 10000)), p = [last[0] + dx * s, last[1] + dz * s], d = Math.hypot(t[0] - p[0], t[1] - p[1]);
    if (d < bd) { bd = d; end = p; }
  }
  const path = [[v.x, v.z], ...nodes]; if (end !== last) path.push(end);
  return path;   // 道路の中心線（車線のずらしは走りながら決める）
}
function canAuto(v) { return v && v.def.type !== 'bicycle' && !v.data.starter; }
// 高速の上の、いまの場所から出口ICまでの道すじ
function hwFromHere(v, exitIC) {
  if (!v || v.run == null) return null;
  const r = G.HW_RUNS[v.run], d = (r.vert ? Math.cos(v.h) : Math.sin(v.h)) >= 0 ? 1 : -1, s = r.vert ? v.z : v.x;
  const g = exitIC ? G.hwPlanFrom(v.run, d, s + d * 25, exitIC) : null;
  const steps = g ? g.steps : [{ t: 'run', ri: v.run, d, s0: s + d * 25, s1: (d > 0 ? r.b : r.a) - d * 80 }];
  return { pts: [{ x: v.x + Math.sin(v.h) * 8, z: v.z + Math.cos(v.h) * 8, m: true }, ...G.hwPlanPts(steps, !!v.data.etc)], end: !g };
}
function startHwAuto(v, pts, quiet) {
  v.auto = { hw: true, pts, i: 0, ov: 0, ovCur: 0, ovT: 0, stuck: 0 }; v.cruise = 0; v.autoPark = null; if (v.shift !== 'D') { v.shift = 'D'; syncShifter(true); }
  if (!quiet) UI.toast(nav.hw && nav.hw.exit ? `高速道路の自動運転：${nav.hw.exit.n}まで。料金所も自動で通ります（ETCカードがあればETCレーン）` : '高速道路の自動運転：この道をまっすぐ走ります', 'good', 'nav');
}
function toggleAuto(v) {
  AU.sfx('switch');
  if (v.auto) { v.auto = null; v.blinker = ''; UI.toast('自動運転を切りました', '', 'nav'); return; }
  if (!canAuto(v)) { UI.toast(v.def.type === 'bicycle' ? '自転車には自動運転がありません' : 'この車（さいしょの車）には自動運転がついていません。ほかの車なら使えます', '', 'nav'); return; }
  if (v.lvl === 'h') {
    // 高速道路の上：出口まで（目的地がなければ、この道をまっすぐ）
    let ex = nav.hw && nav.hw.exit; if (!ex && nav.target) ex = G.nearestIC(nav.target[0], nav.target[1]);
    if (ex && nav.target && !nav.hw) nav.hw = { exit: ex, final: nav.target, after: [] };
    const hp = hwFromHere(v, ex); if (!hp) { UI.toast('ここからは自動運転できません', 'bad', 'nav'); return; }
    if (ex && hp.end) UI.toast(`${ex.n}へ行ける道が見つからないので、この道をまっすぐ走ります`, '', 'nav');
    startHwAuto(v, hp.pts); return;
  }
  if (!nav.target) { UI.toast('先にナビで目的地をきめてね（マップで場所をえらぶ）', '', 'nav'); return; }
  if ((v.y || 0) > 0.5 || v.lvl !== 'g' && v.lvl) { UI.toast('ランプやジャンクションの上では使えません。本線かふつうの道路で使ってね', '', 'nav'); return; }
  if (!G.roadAt(v.x, v.z)) { UI.toast('道路の上で使ってね', '', 'nav'); return; }
  const toHw = !!(nav.hw && nav.hw.plan), p = autoRoute(v, toHw ? nav.hw.plan.approach : null); if (!p) { UI.toast('目的地までの道が見つかりません', 'bad', 'nav'); return; }
  v.auto = { path: p, stuck: 0, re: 0, lane: 1, off: null, lc: null, lcT: 0, hold: 0, toHw }; v.cruise = 0; v.autoPark = null; if (v.shift !== 'D') { v.shift = 'D'; syncShifter(true); }
  UI.toast(`自動運転スタート：${nav.label}まで（約${(routeLength(p) / 1000).toFixed(1)}km）。ハンドル・アクセル・ブレーキをさわると手動にもどります`, 'good', 'nav');
}
// ---------- 高速道路の自動運転：道すじにそって走る。すき間があれば追いこし車線で追いこす ----------
function hwAutoDrive(v, dt, inp) {
  const A = v.auto, P0 = A.pts;
  if (Math.abs(input.mx) > 0.35 || input.gas > 0.3 || input.brake > 0.3 || input.hand) { v.auto = null; v.blinker = ''; UI.toast('手動運転にもどりました', '', 'nav'); return; }
  const spd = Math.max(0, v.vf), hx = Math.sin(v.h), hz = Math.cos(v.h), rx = -hz, rz = hx;   // 前と右
  let bs = A.i, bd = 1e9, bt = 0;
  for (let i = Math.max(0, A.i - 1); i < Math.min(P0.length - 1, A.i + 25); i++) { const a = P0[i], b = P0[i + 1], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((v.x - a.x) * dx + (v.z - a.z) * dz) / L2)), d = Math.hypot(v.x - a.x - dx * t, v.z - a.z - dz * t); if (d < bd - 0.01) { bd = d; bs = i; bt = t; } }
  A.i = bs;
  const last = P0[P0.length - 1], dEnd = Math.hypot(last.x - v.x, last.z - v.z);
  // おわり：高速をおりたら、ふつうの自動運転へ
  if (bs >= P0.length - 2 && dEnd < 8) {
    v.auto = null; v.blinker = '';
    if (v.lvl === 'g' && nav.target) { finishHwNav(v); setTimeout(() => { if (curVeh === v && !v.auto && nav.target) toggleAuto(v); }, 200); }
    else { inp.brake = 1; UI.toast('高速道路の自動運転：道のおわりに着きました', '', 'nav'); }
    return;
  }
  // 追いこし（本線の上だけ）
  const onMain = P0[bs].m && P0[Math.min(P0.length - 1, bs + 1)].m;
  const cars = hwList().filter(c => c.active && Math.abs(c.m.position.y - (v.y || 0)) < 2.5).map(c => { const dx = c.m.position.x - v.x, dz = c.m.position.z - v.z; return { f: dx * hx + dz * hz, l: dx * rx + dz * rz, v: c.v, len: c.len }; });
  const LW = 3.45, DEC = 5.5, base = Math.min(v.vmaxNow, 300 / 3.6);   // 高速の自動運転は 300km/h まで
  const range = Math.max(150, spd * 5);
  // 車線：0 = 走行車線、1 = 追いこし車線（自分の車からの横のずれで見る）
  const laneRel = (k) => (k - A.ovCur) * LW;
  const inLane = (c, k) => Math.abs(c.l - laneRel(k)) < 1.95;
  const lenSum = (c) => (c.len + v.len) / 2;
  const leadOf = (k) => { let L = null; for (const c of cars) if (inLane(c, k) && c.f > 0 && c.f < range && (!L || c.f < L.f)) L = c; return L; };
  // その車の後ろで、ぶつからずに止まれる速さ
  const safeSp = (c) => { const gap = c.f - lenSum(c), keep = 8 + Math.max(0, c.v) * 0.9; return Math.sqrt(Math.max(0, c.v * c.v + 2 * DEC * Math.max(0, gap - keep))) * (gap < keep ? Math.max(0, gap / keep) : 1); };
  // となりの車線にうつってよいか（前も後ろも十分あいている）
  const laneClear = (k, mySp) => cars.every(c => {
    if (!inLane(c, k)) return true;
    const gap = c.f - lenSum(c);
    if (c.f >= 0) return gap > 22 + Math.max(0, mySp - c.v) * 5;                     // 前：追いつくまで5秒以上
    return -c.f - lenSum(c) > 14 + Math.max(0, c.v - mySp) * 4;                        // 後ろ：速く来る車がいない
  });
  const lead0 = leadOf(0), lead1 = leadOf(1);
  let mainLeft = 0; for (let i = bs, acc = 0; i < P0.length - 1 && acc < 600; i++) { if (!P0[i].m || !P0[i + 1].m) break; acc += Math.hypot(P0[i + 1].x - P0[i].x, P0[i + 1].z - P0[i].z); mainLeft = acc; }
  A.ovT = Math.max(0, A.ovT - dt);
  // 追いこす：前の車のせいで遅くなりそうで、追いこし車線が十分あいているとき
  if (onMain && A.ov === 0 && A.ovCur < 0.05 && lead0 && safeSp(lead0) < base - 3 && lead0.v < base - 4 && A.ovT <= 0 && mainLeft > 350 && laneClear(1, spd)) { A.ov = 1; A.ovT = 4; }
  // もどる：追いこしたら（走行車線があいていれば）左へ。出口が近いときは早めに
  else if (A.ov === 1 && A.ovT <= 0 && A.ovCur > 0.95 && (laneClear(0, spd) && (!lead1 || !lead0 || lead0.f > 80 || mainLeft < 400))) { A.ov = 0; A.ovT = 5; }
  if (!onMain && A.ov) A.ov = 0;
  // 車線変更のとちゅうで、うつる先に車が来たら、もとの車線にもどる
  if (A.ov === 1 && A.ovCur < 0.6 && !laneClear(1, spd)) { A.ov = 0; A.ovT = 3; }
  A.ovCur += Math.sign(A.ov - A.ovCur) * Math.min(Math.abs(A.ov - A.ovCur), dt * 0.45);
  v.blinker = Math.abs(A.ov - A.ovCur) > 0.02 ? (A.ov > A.ovCur ? 'R' : 'L') : '';
  // ねらう点（追いこしのときは右へずらす）
  const look = 7 + spd * 0.55;
  let rem = look, i = bs, px = P0[i].x + (P0[i + 1].x - P0[i].x) * bt, pz = P0[i].z + (P0[i + 1].z - P0[i].z) * bt;
  while (i < P0.length - 1) { const nx = P0[i + 1].x, nz = P0[i + 1].z, L = Math.hypot(nx - px, nz - pz); if (L >= rem) { px += (nx - px) / L * rem; pz += (nz - pz) / L * rem; break; } rem -= L; px = nx; pz = nz; i++; }
  if (A.ovCur > 0.01) { const j = Math.min(i, P0.length - 2), dx = P0[j + 1].x - P0[j].x, dz = P0[j + 1].z - P0[j].z, L = Math.hypot(dx, dz) || 1; px += (-dz / L) * LW * A.ovCur; pz += (dx / L) * LW * A.ovCur; }
  let e = Math.atan2(px - v.x, pz - v.z) - v.h; e = Math.atan2(Math.sin(e), Math.cos(e));
  inp.mx = THREE.MathUtils.clamp(-e * (spd > 25 ? 1.4 : 2.4), -1, 1);
  // 速さ（高速の自動運転は300km/hまで）
  let sp = base;
  { let turn = 0, acc = 0; for (let k = bs; k < P0.length - 2 && acc < 50 + spd * 2; k++) { const a = P0[k], b = P0[k + 1], c = P0[k + 2]; const h1 = Math.atan2(b.x - a.x, b.z - a.z), h2 = Math.atan2(c.x - b.x, c.z - b.z); const dh = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))); acc += Math.hypot(b.x - a.x, b.z - a.z); if (acc > 4) turn = Math.max(turn, dh / Math.max(6, Math.hypot(c.x - b.x, c.z - b.z))); }
    if (turn > 0.004) sp = Math.min(sp, Math.max(9, Math.sqrt(2.6 / turn))); }
  if (!onMain) sp = Math.min(sp, 70 / 3.6);
  if (Math.abs(e) > 0.45) sp = Math.min(sp, 6);
  // 料金所のバー
  for (let k = bs + 1, acc = Math.hypot(P0[bs + 1].x - v.x, P0[bs + 1].z - v.z); k < P0.length && acc < 120; k++) {
    if (P0[k].gate) { const stop = acc - v.len / 2 - 1.2; sp = Math.min(sp, 18 / 3.6 + Math.max(0, stop - 25) * 0.5); if (!TG.isOpen(P0[k].gate)) sp = Math.min(sp, Math.sqrt(2 * DEC * Math.max(0, stop))); break; }
    if (k < P0.length - 1) acc += Math.hypot(P0[k + 1].x - P0[k].x, P0[k + 1].z - P0[k].z);
  }
  // 前の車：いま重なっている車線ぜんぶを見る（車線変更のとちゅうは両方）
  if (A.ovCur < 0.9 && lead0) sp = Math.min(sp, safeSp(lead0));
  if (A.ovCur > 0.1 && lead1) sp = Math.min(sp, safeSp(lead1));
  // 横にいる車（重なりそう）にも近づかない
  for (const c of cars) if (Math.abs(c.f) < lenSum(c) + 1 && Math.abs(c.l) < 2.2) sp = Math.min(sp, Math.max(0, c.v - 3));
  inp.gas = 0; inp.brake = 0;
  if (sp < 0.3) inp.brake = 0.9; else { inp.cruise = sp; if (v.vf > sp + 0.8) inp.brake = Math.min(1, (v.vf - sp) * 0.25); }
  if (sp > 1 && Math.abs(v.vf) < 0.4) { A.stuck += dt; if (A.stuck > 10) { v.auto = null; v.blinker = ''; UI.toast('自動運転で進めなくなりました。手動で運転してね', 'bad', 'nav'); } } else A.stuck = 0;
}
// 車線：太い道（4車線）は 走行車線(1)＝外側・追い越し車線(0)＝中央より。左側通行なので外側が左
const AUTO_LANES = { 1: [1.7, 1.7], 2: [2.3, 2.3], 3: [1.9, 5.0] };
function autoDrive(v, dt, inp) {
  const A = v.auto;
  if (Math.abs(input.mx) > 0.35 || input.gas > 0.3 || input.brake > 0.3 || input.hand) { v.auto = null; v.blinker = ''; UI.toast('手動運転にもどりました', '', 'nav'); return; }
  if (!nav.target) { v.auto = null; v.blinker = ''; inp.cruise = 0; return; }
  const P0 = A.path, end = P0[P0.length - 1];
  const k = G.roadAt(v.x, v.z) || 1, LN = AUTO_LANES[k] || AUTO_LANES[1];
  const hx = Math.sin(v.h), hz = Math.cos(v.h), lx = hz, lz = -hx;   // 前と左
  const spdNow = Math.max(0, v.vf);
  // 目的地に着いた
  const de = Math.hypot(end[0] - v.x, end[1] - v.z);
  if (A.toHw && de < 9 && nav.hw && nav.hw.plan) { startHwAuto(v, nav.hw.plan.pts, true); return; }
  if (de < 6) { inp.cruise = 0; inp.gas = 0; inp.brake = 1; v.blinker = 'L'; if (Math.abs(v.vf) < 0.3) { v.auto = null; v.blinker = ''; UI.toast('目的地に着きました（自動運転おわり）', 'gold', 'flag'); AU.sfx('bell'); if (nav.target && S.settings.navAutoPark) { const t = nav.target; clearNav(); arriveAutoPark(v, t[0], t[1]); } } return; }
  // コースからはずれたら引きなおす
  const tr = nextTurn(P0, v.x, v.z);
  A.re -= dt; if (tr && tr.off > 16 && A.re <= 0) { A.re = 2; const np = autoRoute(v, A.toHw && nav.hw && nav.hw.plan ? nav.hw.plan.approach : null); if (np) A.path = np; }
  const turning = tr && tr.dir !== 'まっすぐ' ? tr : null;
  // ---- 車線えらび（4車線の道だけ） ----
  const probe = (latShift, from, to) => { for (let d = from; d <= to; d += 4) { const px = v.x + hx * d + lx * latShift, pz = v.z + hz * d + lz * latShift; if (trafficCollide(px, pz, 1.7)) return d; } return null; };
  const curOff = A.off ?? LN[A.lane];
  A.hold = Math.max(0, A.hold - dt);
  if (k === 3 && !A.lc) {
    let want = A.lane;
    if (turning && turning.dist < 140) want = turning.dir === '右' ? 0 : 1;          // 右折は中央より、左折は外側の車線へ
    else if (A.hold <= 0) {
      const ahead = probe(0, v.len * 0.5 + 4, v.len * 0.5 + 14 + spdNow * 2.2);
      if (A.lane === 1 && ahead != null) want = 0;                                       // 前がつまっていたら追い越し車線へ
      else if (A.lane === 0 && ahead == null) want = 1;                                  // 追い越したら走行車線にもどる
    }
    if (want !== A.lane) {
      const sh = (LN[want] - curOff) * 1;   // 左がプラス
      const clear = probe(sh, -v.len - 8, v.len * 0.5 + 10 + spdNow * 1.2) == null;
      if (clear && (!turning || turning.dist > 25)) { A.lc = { to: want, t: 0 }; }
    }
  } else if (k !== 3) { A.lane = 1; A.lc = null; }
  // ウインカーを出してから少しして車線を移る
  let target = LN[A.lane];
  if (A.lc) {
    A.lc.t += dt; const toOff = LN[A.lc.to];
    v.blinker = toOff > curOff ? 'L' : 'R';
    if (A.lc.t > 1.3) target = toOff;
    if (A.lc.t > 1.3 && Math.abs(curOff - toOff) < 0.25) { A.lane = A.lc.to; A.lc = null; A.hold = 4; }
    if (A.lc && A.lc.t > 7) { A.lc = null; }
  } else if (turning && turning.dist < Math.max(30, spdNow * 3)) v.blinker = turning.dir === '右' ? 'R' : turning.dir === '左' ? 'L' : 'R';
  else if (v.blinker !== 'H') v.blinker = '';
  v._bkArmed = false;
  A.off = curOff + Math.sign(target - curOff) * Math.min(Math.abs(target - curOff), dt * (A.lc ? 1.6 : 4));
  // ---- ハンドル：中心線の先の点を、車線のぶんだけ左にずらしてねらう ----
  const look = 6 + spdNow * 0.7;
  let bs = 0, bd = 1e9, bt = 0;
  for (let i = 0; i < P0.length - 1; i++) { const ax = P0[i][0], az = P0[i][1], dx = P0[i + 1][0] - ax, dz = P0[i + 1][1] - az, L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((v.x - ax) * dx + (v.z - az) * dz) / L2)); const d = Math.hypot(v.x - ax - dx * t, v.z - az - dz * t); if (d < bd) { bd = d; bs = i; bt = t; } }
  let rem = look, i = bs, px = P0[i][0] + (P0[i + 1][0] - P0[i][0]) * bt, pz = P0[i][1] + (P0[i + 1][1] - P0[i][1]) * bt;
  while (i < P0.length - 1) { const nx = P0[i + 1][0], nz = P0[i + 1][1], L = Math.hypot(nx - px, nz - pz); if (L >= rem) { px += (nx - px) / L * rem; pz += (nz - pz) / L * rem; break; } rem -= L; px = nx; pz = nz; i++; }
  { const j = Math.min(i, P0.length - 2), dx = P0[j + 1][0] - P0[j][0], dz = P0[j + 1][1] - P0[j][1], L = Math.hypot(dx, dz) || 1; const kk = G.roadAt(px, pz) || k, o = kk === k ? A.off : (AUTO_LANES[kk] || LN)[kk === 3 ? 1 : 0]; px += dz / L * o; pz += -dx / L * o; }
  let e = Math.atan2(px - v.x, pz - v.z) - v.h; e = Math.atan2(Math.sin(e), Math.cos(e));
  inp.mx = THREE.MathUtils.clamp(-e * (spdNow > 25 ? 1.6 : 2.6), -1, 1);
  // ---- 速さ：その車の最高速度まで。曲がり角・ゴール・前の車の手前ではブレーキが間に合う速さに ----
  const DEC = 4.5;
  let sp = Math.min(v.vmaxNow, 150 / 3.6);   // 自動運転は 150km/h まで
  if (turning) sp = Math.min(sp, Math.sqrt(4.4 * 4.4 + 2 * DEC * Math.max(0, turning.dist - 10)));
  if (Math.abs(e) > 0.5) sp = Math.min(sp, 4);
  sp = Math.min(sp, 1.5 + Math.sqrt(2 * DEC * Math.max(0, de - 6)));
  const near = probe(A.lc && A.lc.t > 1.3 ? LN[A.lc.to] - A.off : 0, v.len * 0.5 + 2.5, v.len * 0.5 + 8 + spdNow * spdNow / (2 * DEC));
  if (near != null) sp = Math.min(sp, Math.sqrt(2 * DEC * Math.max(0, near - v.len * 0.5 - 7)));
  if (trafficCollide(v.x + hx * (v.len * 0.5 + 2.5), v.z + hz * (v.len * 0.5 + 2.5), 1.6)) sp = 0;
  inp.gas = 0; inp.brake = 0;
  if (sp < 0.3) { inp.brake = 0.8; } else { inp.cruise = sp; if (v.vf > sp + 1.5) inp.brake = Math.min(1, (v.vf - sp) * 0.15); }
  // うごけなくなったら止める
  if (sp > 1 && Math.abs(v.vf) < 0.4) { A.stuck += dt; if (A.stuck > 6) { v.auto = null; v.blinker = ''; UI.toast('自動運転で進めなくなりました。手動で運転してね', 'bad', 'nav'); } } else A.stuck = 0;
}
// ICのランプ（入口・出口）の位置。want に向かう向きのものをえらぶ
function rampDir(rp) { const r = G.HW_RUNS[rp.run]; return r.vert ? [0, rp.dir] : [rp.dir, 0]; }
function rampPt(ic, kind, want) {
  let best = null, bd = -2;
  for (const rp of ic.ramps || []) { if (rp.kind !== kind) continue; const d = rampDir(rp), dot = (d[0] * want[0] + d[1] * want[1]) / (Math.hypot(...want) || 1); if (dot > bd) { bd = dot; best = rp; } }
  if (!best) return null; const r = G.HW_RUNS[best.run], lat = r.c + best.sd * best.o, ax = kind === 'in' ? best.g : best.t;
  return r.vert ? [lat, ax] : [ax, lat];
}
// 高速道路の上：出口までの案内
function exitHint(v) {
  if (!nav.hw || !nav.hw.exit || v.lvl !== 'h') return null;
  const ic = nav.hw.exit, f = [Math.sin(v.h), Math.cos(v.h)];
  let best = null;
  for (const rp of ic.ramps || []) {
    if (rp.kind !== 'out') continue; const r = G.HW_RUNS[rp.run], d = rampDir(rp);
    if (d[0] * f[0] + d[1] * f[1] < 0.7) continue;
    const pos = r.vert ? v.z : v.x, lat = r.vert ? v.x : v.z;
    if (Math.abs(lat - r.c) > 12) continue;
    const ahead = (rp.t - pos) * rp.dir;
    const side = r.vert ? [rp.sd, 0] : [0, rp.sd], cr = f[0] * side[1] - f[1] * side[0];
    best = { dir: cr > 0 ? '右' : '左', dist: Math.max(0, ahead), exit: true, passed: ahead < -40 };
  }
  return best;
}
// 地図に出すルート（高速道路を使うときは、全体をつなげて見せる）
function navDisp() {
  if (!nav.route) return null; if (!nav.hw) return nav.route;
  const onHw = curVeh && curVeh.lvl === 'h';
  return [...nav.route, ...(onHw ? [] : nav.hw.hwp || []), ...(nav.hw.after || [])];
}
function clearNav() { nav.target = null; nav.route = null; beam.visible = false; }

// ---------- メインループ ----------
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 60;
const tmpV = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  fpsT += dt; fpsN++; if (fpsT > 1) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
  gameT += dt;
  pollInput();
  if (mode === 'title') { titleCam(dt); render(); resetInputFrame(); input.pressed.clear(); return; }
  if (mode !== 'play') { render(); return; }
  handleButtons();
  const uiOpen = UI.isBlocking();
  // スマートウォッチやお店の画面を開いていても時間は進む（設定でとめられる）。ポーズ画面のときだけ止まる
  const freeze = paused || secCam.on || (uiOpen && (S.settings.pauseOnUI || UI.isPauseMenu()));
  if (!freeze) PLG.tick(dt);
  if (!uiOpen && !freeze) update(dt);
  else if (!freeze) {
    // 画面を開いているあいだは、キャラや車をうごかす操作は効かない（文字を打っても歩かない）
    const sv = { mx: input.mx, my: input.my, gas: input.gas, brake: input.brake, hand: input.hand, run: input.run, camDX: input.camDX, camDY: input.camDY, zoom: input.zoom };
    Object.assign(input, { mx: 0, my: 0, gas: 0, brake: 0, hand: false, run: false, camDX: 0, camDY: 0, zoom: 0 }); input.pressed.clear();
    update(dt);
    Object.assign(input, sv);
  }
  else if (curVeh) AU.engine(true, 800, 0, curVeh.def.ev, curVeh.def.type === 'bicycle');
  render();
  resetInputFrame(); input.pressed.clear();
}
function handleButtons() {
  if (consume('pause')) { if (UI.isBlocking()) UI.closeAll(); else UI.openPause(); }
  if (UI.isBlocking()) return;
  if (consume('map')) UI.openMap();
  if (consume('watch')) UI.openWatch();
  if (consume('bag')) UI.openApp('bag');
  if (consume('photo')) UI.openApp('camera');
  if (consume('fp')) toggleFP();
}
function render() {
  if (secCam.on) { updateSecCam(); renderer.render(scene, secCamObj); return; }
  if (interior.active) renderer.render(interior.scene, camera);
  else renderer.render(scene, camera);
}
function titleCam(dt) {
  const t = gameT * 0.05;
  const cx = S.pos.x, cz = S.pos.z;
  camera.position.set(cx + Math.cos(t) * 140, 70 + Math.sin(t * 0.7) * 15, cz + Math.sin(t) * 140);
  camera.lookAt(cx, 10, cz);
  W.updateChunks(cx, cz, 1);
  const d = GM.dateOf();
  W.updateSky(16.4, camera, { x: cx, z: cz }, 0, gameT);
}

function update(dt) {
  // ---- 時間 ----
  const d0 = GM.dateOf();
  const dmin = dt * GM.gameMinPerSec() * (job.active ? 0.25 : 1);   // 配達バイト中は時間がゆっくり
  const weather = GM.weatherOf(d0);
  const evs = GM.activeEvents(d0);
  let comfort = 0;
  if (sub === 'interior') {
    const out = GM.outsideTemp(d0);
    const ac = interior.items.find(it => it.def.act === 'ac' && it.state.on);
    const heat = interior.items.some(it => (it.def.act === 'heater' || it.def.act === 'kotatsu') && it.state.on);
    const target = ac ? (S.acTemp[interior.house] || 24) : out + (heat ? 8 : 0) + (interior.house === 'tent' ? 0 : 3);
    interior.roomTemp += (target - interior.roomTemp) * Math.min(1, dmin * 0.03);
    comfort = 8 - Math.abs(interior.roomTemp - 23) * 0.8 + Math.min(12, interior.items.length / 3) + (interior.mainOn || d0.hour > 6 && d0.hour < 18 ? 2 : -4);
    if (interior.items.some(it => it.def.act === 'music' && it.state.on)) comfort += 4;
  } else {
    const t = GM.outsideTemp(d0); comfort = -Math.max(0, Math.abs(t - 21) - 6) * 0.6;
    const zn = G.zoneAtPos(P.x, P.z); if (zn === G.Z.PARK || zn === G.Z.BEACH || zn === G.Z.CAMP) comfort += 4;
    if (sub === 'drive' && curVeh) { const cd = curVeh.data; if (cd.ac && cd.ac.on) comfort = 6 - Math.abs((cd.ac.temp || 24) - 23) * 0.8; if (cd.win) comfort += weather === 'rain' ? -6 : 3; }
  }
  GM.tickStats(dmin, { working: !!job.active, driving: sub === 'drive', indoor: sub === 'interior', weather, comfort, event: evs.length > 0, pet: !!TW.pet() && PR.feat('pet') && TW.pet().love >= 40 });
  TW.tickPet(dmin, false, 0);
  GM.tickUtilities(dmin); advanceDevices(dmin);
  S.min += dmin; S.played += dt;
  checkCalendar(); updateFire(dt);
  const d = GM.dateOf();

  // ---- サブモード ----
  if (sub === 'drive') updateDrive(dt);
  else if (sub === 'walk') updateWalk(dt);
  else if (sub === 'interior') updateInterior(dt);
  else if (sub === 'ride') updateRideCam(dt);
  D.updateTA(dt, sub === 'drive' ? curVeh : null);
  ACT.updateActivity(dt, P);
  updateDelivery(dt);
  updateSummon(dt);

  // ---- 世界 ----
  const fx = curVeh ? curVeh.x : P.x, fz = curVeh ? curVeh.z : P.z;
  if (!interior.active) {
    W.updateChunks(fx, fz, 1);
    const wv = weather === 'rain' || weather === 'snow' ? 1 : weather === 'cloud' ? 0.4 : 0;
    const fw = evs.some(e => e.ic === 'fireworks') && d.hour >= 19 && d.hour < 21;
    const sky = W.updateSky(d.hour, camera, { x: fx, z: fz }, wv, gameT, fw);
    const playersForNPC = [{ x: fx, z: fz, car: !!curVeh, speed: curVeh ? Math.abs(curVeh.vf) : P.speed, hw: curVeh && curVeh.lvl === 'h' ? { run: curVeh.run } : null }];
    updateNPC(dt, gameT, { x: fx, z: fz }, playersForNPC, d.hour);
    updateChase(dt);
    if (sub !== 'interior' && !shopRoom.f) { TR.update(dt, fx, fz, gameT); TR.updateRail(dt, fx, fz, gameT, (v) => AU.kan(v)); TG.update(dt, { px: fx, pz: fz, v: sub === 'drive' ? curVeh : null, hwCars: hwList(), etc: !!(curVeh && curVeh.data.etc), toast: UI.toast, onGate, onService }); }
    { const ns = nearestSiren(fx, fz); const cv = chase.on ? 1 : 0, nv = ns ? Math.max(0, 1 - ns.d / 220) : 0; AU.siren(sub === 'interior' || shopRoom.f ? 0 : Math.max(cv, nv), cv >= nv ? 'police' : ns.kind); }
    if (sub !== 'drive') { ACT.updateBugs(dt, P.x, P.z, gameT); ACT.updateForage(dt, P.x, P.z); } else ACT.updateBugs(dt, fx, fz, gameT);
    updateRemotes(dt);
    ACT.animateField(dt); D.animate(dt); GA.update(dt, fx, fz); PL.update(dt, W.loadedFacilities());
    const typh = GM.isTyphoon(d);
    document.getElementById('rain').style.opacity = weather === 'rain' && MY.spot.on !== 'cave' ? '1' : '0';
    document.getElementById('rain').classList.toggle('storm', typh);
    document.getElementById('snow').style.opacity = weather === 'snow' ? '1' : '0';
    NT.updateNature(dt, camera, fx, fz, weather, W.loadedFacilities(), false, (kind, rank, me, prize, npc) => { AU.sfx(rank === 1 ? 'fanfare' : 'coin'); UI.showTourResult(kind, rank, me, prize, npc); });
    if (typh && S.settings.feat?.sky !== false) { const k = NT.typhoonShake(); camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; }
    // ヘッドライト
    const autoOn = S.settings.autoLights && sky.night > 0.35;
    if (curVeh) {
      if (autoOn && !curVeh._manual) curVeh.lightsOn = true; else if (!autoOn && !curVeh._manual) curVeh.lightsOn = false;
      headL.intensity = curVeh.lightsOn && curVeh.def.type !== 'bicycle' ? 60 : 0;
      headL.position.set(curVeh.x + Math.sin(curVeh.h) * 2, 1.0, curVeh.z + Math.cos(curVeh.h) * 2);
      headL.target.position.set(curVeh.x + Math.sin(curVeh.h) * 25, 0, curVeh.z + Math.cos(curVeh.h) * 25);
    }
    // 火（キャンプファイヤー）のゆらぎ
    doorRing.material.opacity = 0.5 + Math.sin(gameT * 4) * 0.3;
    beam.material.opacity = 0.2 + Math.sin(gameT * 3) * 0.08;
    // 車のラベル
    for (const v of vehicles.values()) if (v.label) v.label.visible = v !== curVeh && Math.hypot(v.x - P.x, v.z - P.z) < 25;
    // エリア名
    areaTimer -= dt;
    if (areaTimer <= 0) {
      areaTimer = 1.5;
      const nm = G.areaName(fx, fz);
      if (nm !== lastToastArea) { lastToastArea = nm; const el = document.getElementById('areaName'); el.textContent = nm; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3000); }
    }
    // ルートの再計算
    routeTimer -= dt;
    if (nav.target && routeTimer <= 0) {
      routeTimer = 2;
      const t = nextTurn(nav.route, fx, fz), lvl = curVeh ? curVeh.lvl : 'g';
      if (lvl === 'h') {
        const hn = curVeh && exitHint(curVeh);
        if (nav.hw && hn && hn.passed) { UI.toast('出口を通りすぎたので、ルートを計算しなおします', '', 'route'); setNav(nav.target[0], nav.target[1], nav.label, true); }
        else if (nav.hw && nav.hw.exit && (!t || t.off > 60) && !(curVeh.auto && curVeh.auto.hw)) { const hp = hwFromHere(curVeh, nav.hw.exit); if (hp) { nav.hw.plan = hp; nav.route = hp.pts.map(p => [p.x, p.z]); } else nav.route = G.hwPath(G.nearestIC(fx, fz), nav.hw.exit) || nav.route; }
      } else if (lvl === 'g' && (!t || t.off > 45)) {
        const ep = nav.hw && nav.hw.entryPt;
        nav.route = ep ? findRoute(fx, fz, ep[0], ep[1]) : findRoute(fx, fz, nav.target[0], nav.target[1]);
      }
      if (Math.hypot(nav.target[0] - fx, nav.target[1] - fz) < 15 && !job.active && !(curVeh && curVeh.auto)) { UI.toast('目的地に着きました', 'good', 'flag'); const t = nav.target; clearNav(); if (curVeh) arriveAutoPark(curVeh, t[0], t[1]); }
    }
    drawMinimap(fx, fz);
    updateNavUI(dt);
    trackDistance();
  } else {
    document.getElementById('navCard').classList.add('hidden'); document.getElementById('carNav').classList.add('hidden');
    const out = Math.max(0, Math.min(1, Math.sin((d.hour - 6) / 12 * Math.PI) * 1.4));
    animateInterior(dt, d.hour, d.hour > 5 && d.hour < 19 ? Math.max(0.15, out) : 0.05);
    updateWindows();
  }
  // 眠気が強いと画面がぼんやり
  document.getElementById('vignette').style.opacity = S.stats.sleep > 75 ? (S.stats.sleep - 75) / 25 : 0;
  updateHUD(d, weather);
  // 自動保存
  { const iv = +(S.settings.autosave ?? 60); if (iv > 0 && gameT - lastAuto > iv) { autosave(); if (iv >= 180) UI.toast('オートセーブしました', '', 'cloudup'); } }
  if (gameT - lastPostT > 120 || lastPostT < 0) { lastPostT = gameT; if (SV.cloud.user) UI.syncPost().then(n => { if (n) { UI.toast(`ポストに手紙が${n}通とどきました`, 'gold', 'mail'); AU.sfx('bell'); } }).catch(() => {}); }
  frameN += dt;
  if (mode === 'play') updateTown(dt);
  if (interior.active) petInterior();
  if (frameN > 0.5) { frameN = 0; updateMailFlags(); updateMisHud(); H.tick(); MY.tick(0.5); PL.tick(); CV.tick(0.5, P.x, P.z, sub === 'interior' || MY.inScene()); if (MY.spot.on && !MY.near(P.x, P.z) && !interior.active) MY.spot.on = null; }
  if (frameN === 0 && !UI.isBlocking() && !paused && sub !== 'interior' && !(curVeh && Math.abs(curVeh.vf) > 3)) {
    if (PR.paperDue()) UI.openPaper();
    else if (S.prog && S.prog.login !== undefined) { const lb = PR.checkLogin(); if (lb) UI.showLoginBonus(lb); }
  }
  // 空腹・眠気のお知らせ
  warnStats();
}
let warned = {};
function sleepNav() {
  // いちばん近い自分の家（テント）かホテルを案内する
  let best = null, bd = 1e9;
  for (const hid of S.houses) { const l = G.HOUSE_LOTS[hid]; if (!l) continue; const d = Math.hypot(l.doorX - P.x, l.doorZ - P.z); if (d < bd) { bd = d; best = [l.doorX, l.doorZ, hid === 'tent' ? 'テント' : GM.houseDef(hid).n]; } }
  const h = G.nearestFacilities(P.x, P.z, f => f.kind === 'hotel', 1, 60)[0]; if (h) { const d = Math.hypot(h.doorX - P.x, h.doorZ - P.z); if (d < bd * 0.6) best = [h.doorX, h.doorZ, h.name]; }
  if (best) { setNav(best[0], best[1], best[2]); UI.toast(`眠いので「${best[2]}」にナビをセットしました`, '', 'zzz'); }
}
function warpTo(x, z, label, fee) {
  if (fee && S.money < fee) { UI.toast('お金が足りません', 'bad', 'warn'); return; }
  const v = curVeh;
  fade(() => {
    if (fee) GM.addMoney(-fee, 'ワープ');
    let keep = null;
    if (v && v.lvl && v.lvl !== 'g') { v.lvl = 'g'; v.y = 0; v.run = null; v.loop = null; v.ramp = null; v.icSet = null; v.auto = null; v.cruise = 0; v.vf = v.vx = v.vz = 0; if (v.model) v.model.position.y = 0; }   // 高速の上からでもワープできる
    if (v && (v.lvl === 'g' || !v.lvl)) { keep = v; exitCar(); keep.place(x + 3, z + 3, keep.h); keep.data.pos = { x: keep.x, z: keep.z, h: keep.h }; }
    else if (curVeh) exitCar();
    if (interior.active) exitHome(); if (MY.inScene()) MY.spot.on = null;
    P.x = x; P.z = z; player.position.set(x, 0, z); hideAllNPC();
    if (keep) enterCar(keep, true);
    UI.toast(`${label} にワープしました${fee ? `（${GM.yen(fee)}）` : ''}`, 'good', 'sparkle'); AU.sfx('level');
  });
}
function warnStats() {
  const s = S.stats;
  if (s.hunger < 15 && !warned.h) { warned.h = 1; UI.toast('おなかがすいた…何か食べよう（もちもの → 食べる）', 'bad', 'food'); } else if (s.hunger > 30) warned.h = 0;
  if (s.sleep > 85 && !warned.s) { warned.s = 1; UI.toast('とても眠い…家やホテルで寝よう', 'bad', 'zzz'); if (PR.feat('sleepNav') && !nav.target && sub !== 'interior') sleepNav(); } else if (s.sleep < 70) warned.s = 0;
  if (s.hyg < 15 && !warned.g) { warned.g = 1; UI.toast('お風呂に入りたい…（家のお風呂か銭湯）', 'bad', 'bath'); } else if (s.hyg > 30) warned.g = 0;
}

// ---------- 運転 ----------
function updateDrive(dt) {
  const v = curVeh;
  const cd = v.data;
  if (consume('gear')) setShift(v, v.shift === 'R' || v.dir === -1 ? 'D' : 'R');
  if (consume('lever')) { const L7 = ['P', 'R', 'D', 'S', 'L', 'B', 'M']; setShift(v, L7[(L7.indexOf(v.shift) + 1) % 7]); }
  if (consume('gUp')) mShift(v, 1);
  if (consume('gDn')) mShift(v, -1);
  if (consume('nav3d')) { S.settings.nav3d = !S.settings.nav3d; navDrawT = 0; AU.sfx('switch'); UI.toast(S.settings.nav3d ? 'ナビを3D表示にしました（まわりの車・信号・車線が立体で見えます）' : 'ナビをふつうの地図にもどしました', '', 'layers'); }
  if (consume('apark')) startParkPick(v);
  if (consume('etcCard')) {
    if (v.def.type === 'bicycle') {}
    else if (v.data.etc) { v.data.etc = false; GM.give('etc_card', 1); AU.sfx('click'); UI.toast('ETCカードをぬきました（もちものにもどりました）', '', 'ticket'); }
    else if (GM.has('etc_card')) { GM.take('etc_card', 1); v.data.etc = true; AU.sfx('beep'); UI.toast('ETCカードを挿入しました。料金所のETCレーンを通れます（料金は半額）', 'good', 'ticket'); }
    else UI.toast('ETCカードがありません。市役所で無料で作れます', 'bad', 'ticket');
  }
  if (consume('navsearch')) UI.openSearch((x, z, n) => { setNav(x, z, n, !!S.settings.navHighway); UI.toast(`ナビ：${n}`, 'good', 'route'); });
  if (consume('lights')) { v._manual = true; v.lightsOn = !v.lightsOn; AU.sfx('switch'); }
  if (consume('horn')) AU.sfx(v.def.type === 'bicycle' ? 'bike' : 'horn');
  for (const [a, b] of [['blinkL', 'L'], ['blinkR', 'R'], ['hazard', 'H']]) if (consume(a) && v.def.type !== 'bicycle') { v.blinker = v.blinker === b ? '' : b; v._bkArmed = false; AU.sfx('switch'); }
  if (v.blinkOn !== v._bkWas) { v._bkWas = v.blinkOn; if (v.blinker) AU.sfx(v.blinkOn ? 'tick' : 'tock'); }
  if (consume('cam')) cam.mode = (cam.mode + 1) % 4;
  if (consume('enter')) { exitCar(); return; }
  const inp = { gas: input.gas, brake: input.brake, mx: input.mx, hand: input.hand, forceR: v._forceR };
  // クルーズコントロール（ブレーキで解除）
  if (consume('cruise')) {
    if (v.cruise) { v.cruise = 0; UI.toast('クルーズコントロールを切りました', '', 'speed'); }
    else if (v.def.type === 'bicycle') UI.toast('自転車では使えません', '', 'speed');
    else if (v.dir !== 1 || v.vf < 3) UI.toast('時速10km以上で前に走っているときに使えます', '', 'speed');
    else if (!['D', 'S', 'B'].includes(v.shift)) UI.toast('ギアが D・S・B のときに使えます', '', 'speed');
    else { v.cruise = v.vf; UI.toast(`クルーズコントロール：時速${Math.round(v.vf * 3.6)}kmをキープします（ブレーキで解除）`, 'good', 'speed'); }
    AU.sfx('switch');
  }
  if (consume('auto')) toggleAuto(v);
  if (v.auto && v.auto.hw) hwAutoDrive(v, dt, inp); else if (v.auto) autoDrive(v, dt, inp);
  else if (v.cruise) {
    if (input.brake > 0.05 || input.hand || v.dir !== 1 || !['D', 'S', 'B'].includes(v.shift)) { v.cruise = 0; UI.toast('ブレーキでクルーズコントロールを解除しました', '', 'speed'); }
    else if (input.gas < 0.05) inp.cruise = v.cruise;
    else if (v.vf > v.cruise + 0.5) v.cruise = Math.min(v.vf, v.vmaxNow);   // アクセルで速くしたら、その速度をキープ
  }
  if (v.def.type === 'bicycle' && S.stats.hunger < 5) inp.gas *= 0.4;
  if (v.autoPark) runAutoPark(v, dt); else v.update(dt, inp, { fuel: cd.fuel, engineOn: true });
  if (v.def.ev && v.shift === 'B' && input.gas < 0.05 && v.vf > 2 && cd.fuel < v.def.fuel) cd.fuel = Math.min(v.def.fuel, cd.fuel + v.vf * dt * 0.00002 * v.def.fuel);   // B：回生ブレーキで少し充電
  if (v.dir === 1) v._forceR = false;
  if (v.def.fuel) { cd.fuel = Math.max(0, cd.fuel - v.fuelUse * (v.def.ev ? 0.35 : 1)); if (cd.fuel <= 0 && !warned.f) { warned.f = 1; UI.toast(v.def.ev ? 'バッテリーがなくなりました。充電スタンドへ' : 'ガス欠です！ガソリンスタンドへ（車庫アプリで給油の出張サービスも呼べます）', 'bad', 'fuel'); } if (cd.fuel > 1) warned.f = 0; }
  cd.odo = (cd.odo || 0) + Math.abs(v.vf) * dt;
  // 高速道路の上：はみ出さない
  updateLevel(v);
  // NPC 車との衝突
  const hit = (v.y || 0) > 0.5 ? (v.lvl === 'h' ? hwCollide(v.x, v.z, v.wid * 0.5, v.y || 0) : null) : trafficCollide(v.x, v.z, v.wid * 0.5);
  if (hit) { v.x += hit.nx * hit.pen; v.z += hit.nz * hit.pen; const vn = v.vx * hit.nx + v.vz * hit.nz; if (vn < 0) { v.vx -= 1.4 * vn * hit.nx; v.vz -= 1.4 * vn * hit.nz; v.impact = Math.max(v.impact, Math.min(1, -vn / 12)); } hit.car.v = 0; }
  if (v.impact > 0.12) { AU.sfx('crash'); cd.cond = Math.max(0, (cd.cond ?? 100) - v.impact * 6); api.vibrate(60); cam.shake = v.impact * 0.6; S.stats.mood = Math.max(0, S.stats.mood - v.impact * 4); }
  P.x = v.x; P.z = v.z; P.h = v.h;
  cd.pos = { x: v.x, z: v.z, h: v.h };
  if (v.def.type === 'bicycle') { player.position.set(v.x - Math.sin(v.h) * 0.15, 0.55, v.z - Math.cos(v.h) * 0.15); player.rotation.set(0, v.h, 0); animateChar(player, Math.abs(v.vf) * 0.6, dt); player.userData.legs.forEach((l, k) => l.rotation.x = Math.sin(v.wheelRot + k * Math.PI) * 0.8); }
  AU.engine(true, v.rpm, input.gas, v.def.ev, v.def.type === 'bicycle');
  // カメラ
  camera.position.y -= cam.hwOff || 0;
  if (Math.abs(input.camDX) + Math.abs(input.camDY) > 0) { cam.yawOff -= input.camDX * 0.006 * S.settings.sens; cam.pitch = THREE.MathUtils.clamp(cam.pitch + input.camDY * 0.004 * (S.settings.invertY ? -1 : 1), 0.02, 1.2); cam.idle = 0; }
  else { cam.idle += dt; if (cam.idle > 2) cam.yawOff *= Math.max(0, 1 - dt * 2); }
  cam.dist = THREE.MathUtils.clamp(cam.dist + input.zoom, 3.5, 22);
  const back = v.dir === -1 && v.vf < -1 ? Math.PI : 0;
  const yaw = v.h + Math.PI + cam.yawOff;
  const L = v.len;
  if (cam.mode === 2) { // 運転席
    camera.position.set(v.x + Math.sin(v.h) * 0.2 - Math.cos(v.h) * 0.35, (v.model.userData.dims.H || 1.4) * 0.82, v.z + Math.cos(v.h) * 0.2 + Math.sin(v.h) * 0.35);
    camera.lookAt(v.x + Math.sin(v.h + cam.yawOff) * 20, 1.0, v.z + Math.cos(v.h + cam.yawOff) * 20);
  } else if (cam.mode === 3) { // 上から
    camera.position.lerp(tmpV.set(v.x - Math.sin(v.h) * 6, 38, v.z - Math.cos(v.h) * 6), Math.min(1, dt * 4));
    camera.lookAt(v.x, 0, v.z);
  } else {
    const dist = (cam.mode === 1 ? cam.dist * 1.7 : cam.dist) + L * 0.3 + Math.abs(v.vf) * 0.05;
    const tx = v.x + Math.sin(yaw) * dist * Math.cos(cam.pitch), tz = v.z + Math.cos(yaw) * dist * Math.cos(cam.pitch), ty = 1.2 + dist * Math.sin(cam.pitch);
    tmpV.set(tx, Math.max(0.8, ty), tz);
    camera.position.lerp(tmpV, Math.min(1, dt * 6));
    camera.lookAt(v.x, 1.1, v.z);
  }
  if (cam.shake > 0) { camera.position.x += (Math.random() - 0.5) * cam.shake; camera.position.y += (Math.random() - 0.5) * cam.shake; cam.shake *= 0.85; }
  camera.fov = 60 + Math.min(14, Math.abs(v.vf) * 0.25); camera.updateProjectionMatrix();
  cam.hwOff = v.y || 0; camera.position.y += cam.hwOff;
  // タイムアタックのスタート地点
  const tc = !D.ta.on ? D.nearCourseStart(v) : null;
  if (tc && (tc.hw || v.speedKmh < 25)) { showPrompt(`タイムアタック「${tc.n}」をはじめる`, () => D.startTA(tc.id, v)); showPrompt2(null); return; }
  if (D.ta.on && v.speedKmh < 3) { showPrompt('タイムアタックをやめる', () => D.cancelTA('タイムアタックをやめました')); }
  // 高速道路のIC
  if ((v.y || 0) > 0.5) { if (!D.ta.on || v.speedKmh >= 3) showPrompt(null); showPrompt2(null); return; }
  // 給油などのプロンプト
  const near = nearbyFacility(v.x, v.z, 20);
  if (near && near.kind === 'gas' && v.speedKmh < 5) showPrompt('給油・洗車する', () => UI.openShop(near), null);
  else if (near && (near.kind === 'burger' || near.kind === 'cafe') && v.speedKmh < 6 && v.def.type !== 'bicycle') showPrompt('ドライブスルーで注文する', () => { UI.toast('いらっしゃいませ！ご注文をどうぞ', '', 'food'); UI.openShop(near, 'buy'); }, null);
  else if (near && near.kind === 'evcharge' && v.speedKmh < 5) showPrompt(v.def.ev ? '急速充電する' : 'EV充電（電気自動車用）', () => UI.openShop(near), null);
  else if (near && near.kind === 'coinpark' && v.speedKmh < 5 && v.def.type !== 'bicycle') showPrompt('パーキングに車をあずける', () => parkCar(v, near), null);
  else if (near && v.speedKmh < 3) showPrompt(`${near.name} に入る（降ります）`, () => { exitCar(); UI.openShop(near); }, null);
  else showPrompt(null);
  showPrompt2(v.speedKmh < 8 ? '降りる' : null, () => exitCar());
}
// ---------- 木を切る・石をほる ----------
function doGather(n) {
  const r = GA.harvest(n); if (!r || r.wait) return;
  AU.sfx(n.kind === 'tree' ? 'chop' : 'dig'); setTimeout(() => AU.sfx(n.kind === 'tree' ? 'chop' : 'dig'), 260);
  P.h = Math.atan2(n.x - P.x, n.z - P.z); player.rotation.y = P.h;
  fastForward(1);
  UI.toast(`${n.kind === 'tree' ? '木材' : '石材'}を${r.n}こ手に入れた${r.bonus ? `（${r.bonus}も見つけた！）` : ''}`, 'good', n.kind === 'tree' ? 'leaf' : 'box');
}
// ---------- のりもの遊覧 ----------
const rideCam = { yaw: 0 };
function boardRide(id) {
  const r = D.RIDES.find(q => q.id === id);
  if (S.money < r.price) { UI.toast('お金が足りません', 'bad', 'warn'); return; }
  fade(() => {
    const ok = D.startRide(id);
    if (ok !== true) { UI.toast(ok === 'money' ? 'お金が足りません' : 'いまはのれません', 'bad', 'warn'); return; }
    sub = 'ride'; player.visible = false; rideCam.yaw = 0; AU.sfx('bell');
    UI.toast(`${r.n}に乗りました。ゆっくり景色を楽しもう`, 'good', r.ic);
  });
}
function endRide() {
  fade(() => {
    const sp = D.stopRide(); sub = 'walk'; player.visible = true;
    if (sp) { P.x = sp.x; P.z = sp.z; player.position.set(P.x, 0, P.z); }
    showPrompt(null); showPrompt2(null);
    UI.toast('おつかれさまでした', '', 'check');
  });
}
// 電車の中のディスプレイ（左下）：次の駅・終点までの距離・このペースで何分か・スピードの上げ下げ
let trainHud = null;
function updateTrainHud(r) {
  if (!r || r.id !== 'train' || !r.info) { if (trainHud) trainHud.classList.add('hidden'); return; }
  if (!trainHud) {
    trainHud = document.createElement('div'); trainHud.id = 'trainHud'; document.body.appendChild(trainHud);
    trainHud.innerHTML = `<div class="th-top"><b>まちライフ鉄道</b><span id="thDest"></span></div><div class="th-next" id="thNext"></div><div class="th-row"><span id="thRem"></span><span id="thEta"></span></div><div class="th-spd"><button id="thDn">－</button><div><b id="thSp"></b><small id="thMax"></small></div><button id="thUp">＋</button></div>`;
    const ch = (d) => { const cur = +(S.settings.trainSpeed || 250); const step = cur >= 1000 ? 250 : cur >= 300 ? 50 : 25; S.settings.trainSpeed = Math.max(25, cur + d * step); AU.sfx('click'); };
    trainHud.querySelector('#thDn').onclick = (e) => { e.stopPropagation(); ch(-1); }; trainHud.querySelector('#thUp').onclick = (e) => { e.stopPropagation(); ch(1); };
  }
  trainHud.classList.remove('hidden');
  const nx = r.info.stops.find(q => q.d > r.s + 5), fmt = (m) => m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`;
  const sec = r.rem / Math.max(3, r.sp), mm = Math.floor(sec / 60), ss = Math.round(sec % 60);
  trainHud.querySelector('#thDest').textContent = `${r.info.dest}ゆき`;
  trainHud.querySelector('#thNext').textContent = nx ? `つぎは ${nx.n}（${fmt(nx.d - r.s)}・通過）` : `つぎは 終点 ${r.info.dest}`;
  trainHud.querySelector('#thRem').textContent = `終点まで ${fmt(r.rem)}`;
  trainHud.querySelector('#thEta').textContent = `このペースで あと ${mm ? mm + '分' : ''}${ss}秒`;
  trainHud.querySelector('#thSp').textContent = `${Math.round(r.sp * 3.6)} km/h`;
  trainHud.querySelector('#thMax').textContent = `最高 ${S.settings.trainSpeed || 250} km/h`;
}
function updateRideCam(dt) {
  const r = D.updateRide(dt); updateTrainHud(r); if (!r) { sub = 'walk'; player.visible = true; return; }
  P.x = r.x; P.z = r.z;
  rideCam.yaw -= (input.camDX || 0) * 0.006;
  if (cam.fp && r.fp) {
    // 一人称：車両の中から（ドラッグで見まわせる）
    rideCam.pitch = Math.max(-0.9, Math.min(0.7, (rideCam.pitch || 0) - (input.camDY || 0) * 0.004));
    const [lx, ly, lz] = r.fp, sh = Math.sin(r.h), ch = Math.cos(r.h);
    camera.position.set(r.x + sh * lz + ch * lx, r.y + ly, r.z + ch * lz - sh * lx);
    const a = r.h + rideCam.yaw, cp = Math.cos(rideCam.pitch);
    camera.lookAt(camera.position.x + Math.sin(a) * cp, camera.position.y + Math.sin(rideCam.pitch), camera.position.z + Math.cos(a) * cp);
    camera.fov = 70; camera.updateProjectionMatrix();
    showPrompt(null); showPrompt2('おりる（のりばにもどる）', endRide);
    if (r.done && !rideCam.ending) { rideCam.ending = true; setTimeout(() => { rideCam.ending = false; }, 1200); endRide(); }
    return;
  }
  const K = r.cam || { bus: [13, 5], mono: [24, 6], heli: [30, 8], boat: [22, 7] }[r.id] || [14, 5], a = r.h + Math.PI + rideCam.yaw;
  tmpV.set(r.x + Math.sin(a) * K[0], r.y + K[1], r.z + Math.cos(a) * K[0]);
  camera.position.lerp(tmpV, Math.min(1, dt * 3)); camera.lookAt(r.x, r.y + 2, r.z);
  camera.fov = 60; camera.updateProjectionMatrix();
  showPrompt(null); showPrompt2('おりる（のりばにもどる）', endRide);
  if (r.done && !rideCam.ending) { rideCam.ending = true; setTimeout(() => { rideCam.ending = false; }, 1200); endRide(); }
}
function nearbyFacility(x, z, r) {
  let best = null, bd = r;
  for (const f of W.loadedFacilities()) { const d = Math.hypot(f.doorX - x, f.doorZ - z); if (d < bd) { bd = d; best = f; } }
  return best;
}

// ---------- 歩き ----------
function updateWalk(dt) {
  if (P3.update(dt)) { showPrompt(null); showPrompt2(null); return; }   // ボウリング・プール・ランニングマシン中
  const busy = ACT.act.mode;
  let mx = input.mx, my = input.my;
  if (busy) { mx = 0; my = 0; }
  // カメラ
  if (Math.abs(input.camDX) + Math.abs(input.camDY) > 0) { cam.yaw -= input.camDX * 0.006 * S.settings.sens; if (cam.fp) cam.fpPitch = THREE.MathUtils.clamp((cam.fpPitch || 0) - input.camDY * 0.004 * (S.settings.invertY ? -1 : 1), -1.2, 1.2); else cam.pitch = THREE.MathUtils.clamp(cam.pitch + input.camDY * 0.004 * (S.settings.invertY ? -1 : 1), -0.1, 1.25); }
  cam.dist = THREE.MathUtils.clamp(cam.dist + input.zoom, 2.5, 16);
  const mag = Math.min(1, Math.hypot(mx, my));
  const tired = S.stats.hunger < 5 || S.stats.sleep > 95;
  const run = input.run && !tired;
  let spd = 0;
  if (mag > 0.1) {
    const ang = Math.atan2(-mx, -my) + cam.yaw + Math.PI;  // カメラから見た向き（上＝前、右＝右）
    spd = (run ? 8.5 : 2.8) * mag;
    let dh = ang - P.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    P.h += dh * Math.min(1, dt * 10);
    let nx = P.x + Math.sin(ang) * spd * dt, nz = P.z + Math.cos(ang) * spd * dt;
    if (shopRoom.f) { const R = SHOP_ROOM; nx = Math.max(R.x - 6.4, Math.min(R.x + 6.4, nx)); nz = Math.max(R.z - 8.4, Math.min(R.z + 8.6, nz)); if (!shopRoom.hit(nx, nz)) { P.x = nx; P.z = nz; } }
    else if (MY.inScene()) { const q = MY.clamp(nx, nz), r = collideWalker(q[0], q[1]); P.x = r.x; P.z = r.z; }
    else if (!G.blockedWater(nx, nz) && G.inBounds(nx, nz)) { const r = collideWalker(nx, nz); P.x = r.x; P.z = r.z; }
    // テント・自分の車
    for (const v of vehicles.values()) { if (v.def.type === 'bicycle') continue; const dx = P.x - v.x, dz = P.z - v.z, dd = Math.hypot(dx, dz), rr = v.len * 0.45; if (dd < rr) { P.x = v.x + dx / dd * rr; P.z = v.z + dz / dd * rr; } }
    if (tentModel) { const dx = P.x - G.TENT_POS.x, dz = P.z - G.TENT_POS.z; if (Math.abs(dx) < 1.7 && Math.abs(dz) < 1.7) { if (Math.abs(dx) > Math.abs(dz)) P.x = G.TENT_POS.x + Math.sign(dx) * 1.7; else P.z = G.TENT_POS.z + Math.sign(dz) * 1.7; } }
  }
  P.speed = spd;
  if (cam.fp && !busy) P.h = cam.yaw + Math.PI;
  player.position.set(P.x, 0, P.z); player.rotation.set(0, P.h, 0);
  playerAnimUpdate(dt, spd);
  player.visible = !cam.fp;
  if (cam.fp) { fpCamera(P.x, P.z, 1.5); if (busy) { if (consume('act')) ACT.activityPress(); showPrompt(null); showPrompt2(null); return; } walkPrompts(); return; }
  // カメラ（三人称）
  const yaw = cam.yaw;
  const tx = P.x + Math.sin(yaw) * cam.dist * Math.cos(cam.pitch), tz = P.z + Math.cos(yaw) * cam.dist * Math.cos(cam.pitch);
  tmpV.set(tx, 1.5 + cam.dist * Math.sin(cam.pitch), tz);
  // 建物にめりこまないように
  for (const b of W.collidersNear(tmpV.x, tmpV.z, 1)) if (tmpV.x > b.x0 && tmpV.x < b.x1 && tmpV.z > b.z0 && tmpV.z < b.z1 && tmpV.y < b.h) { tmpV.lerp(new THREE.Vector3(P.x, 1.5, P.z), 0.6); }
  camera.position.lerp(tmpV, Math.min(1, dt * 8));
  camera.lookAt(P.x, 1.3, P.z);
  if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
  if (busy) { if (consume('act')) ACT.activityPress(); showPrompt(null); showPrompt2(null); return; }
  walkPrompts();
}
function playerAnimUpdate(dt, spd) {
  if (P.anim) {
    P.animT -= dt; const u = player.userData;
    if (P.anim === 'dig') u.arms.forEach(a => a.rotation.x = -1.2 + Math.sin(P.animT * 14) * 0.6);
    if (P.anim === 'net') u.arms[1].rotation.x = -2.5 + (0.6 - P.animT) * 5;
    if (P.animT <= 0) P.anim = null;
    return;
  }
  const fishing = ACT.act.mode === 'fish';
  animateChar(player, spd, dt, fishing ? -1.1 : 0);
}
function fpCamera(x, z, eye) {
  const yaw = cam.yaw + Math.PI, pit = cam.fpPitch || 0;
  camera.position.set(x + Math.sin(yaw) * 0.12, eye, z + Math.cos(yaw) * 0.12);
  camera.lookAt(x + Math.sin(yaw) * Math.cos(pit) * 10, eye + Math.sin(pit) * 10, z + Math.cos(yaw) * Math.cos(pit) * 10);
  if (camera.fov !== 70) { camera.fov = 70; camera.updateProjectionMatrix(); }
}
function toggleFP() {
  if (sub === 'drive' && curVeh) { cam.mode = cam.mode === 2 ? 0 : 2; cam.fp = cam.mode === 2; }
  else { cam.fp = !cam.fp; cam.fpPitch = 0; if (!cam.fp) { player.visible = true; camera.fov = 60; camera.updateProjectionMatrix(); } else cam.yaw = (sub === 'interior' ? P.ih : P.h) + Math.PI; }
  document.body.classList.toggle('fp', !!cam.fp);
  document.getElementById('fpLabel').textContent = cam.fp ? '三人称' : '一人称';
  AU.sfx('click');
  UI.toast(cam.fp ? '一人称の視点にしました' : '三人称の視点にしました', '', 'eye');
}
// ---------- 手に持つもの ----------
let heldNow = { L: undefined, R: undefined };
function attachHands(force) {
  if (!player || !S) return;
  const hands = S.hands || (S.hands = { L: null, R: null });
  for (const side of ['L', 'R']) {
    if (hands[side] && !GM.has(hands[side])) hands[side] = null;
    if (!force && heldNow[side] === hands[side]) continue;
    heldNow[side] = hands[side];
    const arm = player.userData.arms[side === 'R' ? 0 : 1];
    const old = arm.getObjectByName('held'); if (old) arm.remove(old);
    const id = hands[side];
    const btn = document.getElementById(side === 'R' ? 'handR' : 'handL');
    if (id) {
      const h = buildHeld(id, ITEMS[id]); h.name = 'held'; h.position.set(0, -0.38, 0.04); arm.add(h);
      btn.classList.add('full'); btn.querySelector('.hic').innerHTML = icon(ITEMS[id].ic, 24); btn.querySelector('small').textContent = ITEMS[id].n.replace(/（.*）/, '');
    } else { btn.classList.remove('full'); btn.querySelector('.hic').innerHTML = icon('hand', 22); btn.querySelector('small').textContent = side === 'R' ? '右手' : '左手'; }
  }
}
document.getElementById('handL').onclick = () => { if (mode === 'play') UI.openHand('L'); };
document.getElementById('handR').onclick = () => { if (mode === 'play') UI.openHand('R'); };
// 歩いているときにできること
function walkPrompts() {
  let p1 = null, p2 = null;
  doorRing.visible = false;
  if (shopRoom.f) {
    const f = shopRoom.f, R = SHOP_ROOM, c = CHAINS[f.chain];
    const lx = P.x - R.x, lz = P.z - R.z;
    if (c.kind === 'station') {
      const st = PL.stationOf(f);
      if (lx < -4.6 && lz > -1.5 && lz < 3.5) p1 = ['券売機できっぷを買う', () => UI.openTicket(f)];
      else if (lx < -4.6 && lz >= 3.5 && lz < 7.4) p1 = ['コインロッカー', () => UI.openLocker(f)];
      else if (lx > 4.6 && lz > -1.5 && lz < 3.5) p1 = ['路線図を見る・駅をさがす', () => UI.openRouteMap(f)];
      else if (lz < -0.6 && lz > -3.6 && Math.abs(lx) < 4.2) p1 = GM.has('kippu') && S.ticket ? [`改札にきっぷを入れて電車に乗る（${PL.STATIONS[S.ticket.to].name}まで）`, () => trainGo(f)] : ['改札（先に券売機できっぷを買ってね）', () => UI.openTicket(f)];
      else if (P.z > R.z + 7.4) p1 = ['外に出る', () => exitShop()];
      showPrompt(p1 && p1[0], p1 && p1[1]); showPrompt2(null); return;
    }
    if (c.kind === 'bowling' && P3.laneAt(lx, lz) >= 0) { const ln = P3.laneAt(lx, lz); p1 = [`ボウリングをする（${ln + 1}番レーン・${GM.yen(500)}）`, () => P3.startBowling(ln, 500)]; }
    else if (c.kind === 'pool' && P3.nearPool(lx, lz)) p1 = [S.poolPaid === GM.dateOf().day ? 'プールで泳ぐ（今日は入りほうだい）' : `プールで泳ぐ（${GM.yen(CI.cardDisc(600))}・今日は何回でも）`, () => P3.startSwim(CI.cardDisc(600))];
    else if (c.kind === 'pool' && P3.millAt(lx, lz) >= 0) { const k = P3.millAt(lx, lz); p1 = [S.gymPaid === GM.dateOf().day ? 'ランニングマシンで走る' : `ランニングマシンで走る（${GM.yen(CI.cardDisc(800))}・今日は何回でも）`, () => P3.startMill(k, CI.cardDisc(800))]; }
    else if (Math.hypot(P.x - (R.x + 3), P.z - (R.z + 5.2)) < 2.4) p1 = ['レジで買い物・売り物', () => UI.openShop(f, 'buy')];
    else if (Math.hypot(P.x - (R.x + 5.2), P.z - (R.z - 8.2)) < 2) p1 = [c.job ? 'バイトする（従業員用ドア）' : '従業員用ドア', () => { if (c.job) UI.openShop(f, 'job'); else UI.toast('このお店は今バイトをぼしゅうしていません', '', 'briefcase'); }];
    else if (P.z > R.z + 7.4) p1 = ['外に出る', () => exitShop()];
    showPrompt(p1 && p1[0], p1 && p1[1]); showPrompt2(null); return;
  }
  // かくしスポットの中
  if (MY.inScene()) { const mp = MY.walkPrompt(P.x, P.z); showPrompt(mp && mp[0], mp && mp[1]); showPrompt2(null); return; }
  // 車に乗る
  let nearCar = null, ncd = 4.2;
  for (const v of vehicles.values()) { const d = Math.hypot(v.x - P.x, v.z - P.z); if (d < ncd) { ncd = d; nearCar = v; } }
  if (nearCar) p2 = nearCar.data.locked ? [`ロックを解除して乗る`, () => { nearCar.data.locked = false; AU.sfx('beep'); enterCar(nearCar); }] : [`${nearCar.def.n.replace(/（.*）/, '')} に乗る`, () => enterCar(nearCar)];
  // 駅の券売機と改札
  // 火事の現場
  if (fire.on && Math.hypot(fire.on.f.doorX - P.x, fire.on.f.doorZ - P.z) < 18) { showPrompt('消火を手伝う', () => UI.fireGame((ok) => endFire(ok))); showPrompt2(p2 && p2[0], p2 && p2[1]); return; }
  // バス停
  { const bs = TR.nearestStop(P.x, P.z); if (bs) { showPrompt(`バス停「${TR.nameOf(bs)}」（まちバス${bs.line.id}番・あと${TR.nextBus(bs)}分）`, () => UI.openBusStop(bs)); showPrompt2(p2 && p2[0], p2 && p2[1]); return; } }
  // 自動販売機
  { const nf = nearbyFacility(P.x, P.z, 40), vd = G.vendOf(nf); if (vd && Math.hypot(vd.x - P.x, vd.z - P.z) < 1.9) { showPrompt('自動販売機で飲み物を買う', () => UI.openVending()); showPrompt2(p2 && p2[0], p2 && p2[1]); return; } }
  // 施設の入口
  const f = nearbyFacility(P.x, P.z, 4.5);
  if (f) { p1 = [f.kind === 'station' ? `${f.name} に入る（きっぷ・改札）` : `${f.name} に入る`, () => { AU.sfx('door'); if (['gas', 'camp', 'field', 'house', 'hotel', 'airport', 'ferry', 'amusement', 'coinpark', 'evcharge', 'jinja', 'rentacar', 'onsen', 'takarakuji', 'observ', 'stadium', 'golf', 'ski', 'batting'].includes(CHAINS[f.chain].kind) || f.chain === 'camp') UI.openShop(f); else enterShop(f); }]; doorRing.visible = true; doorRing.position.set(f.doorX, 0.2, f.doorZ); }
  // 家
  for (const hid of HOUSES.map(h => h.id)) {
    const lot = G.HOUSE_LOTS[hid]; if (!lot) continue;
    const d = Math.hypot(lot.doorX - P.x, lot.doorZ - P.z);
    if (d < (hid === 'tent' ? 4 : 5)) {
      if (S.houses.includes(hid)) { p1 = [hid === 'tent' ? 'テントに入る' : '家に入る', () => enterHome(hid)]; const un = GM.unreadPost(); if (!p2) p2 = [un ? `ポストを見る（${un}件）` : 'ポストを見る', () => { AU.sfx('door'); UI.openPost(); }]; }
      else p1 = ['物件を見る', () => UI.openHouseInfo(hid)];
      doorRing.visible = true; doorRing.position.set(lot.doorX, 0.2, lot.doorZ);
    }
  }
  // スタンプ台・のりば
  if (!p1) { const dp = D.walkPrompt(P.x, P.z) || H.walkPrompt(P.x, P.z, () => UI.openMyShop()) || MY.walkPrompt(P.x, P.z) || GA.walkPrompt(P.x, P.z, doGather); if (dp) p1 = dp; }
  // NPC
  if (!p1) { const ped = nearestPed(P.x, P.z, 2.6); if (ped) p1 = [`${ped.name}（${ped.sp.n}）と話す`, () => UI.talkNPC(ped)]; }
  // 虫
  if (!p1) { const bg = ACT.nearestBug(P.x, P.z); if (bg) p1 = [GM.has('bugnet') ? `${bg.b.n} を捕まえる` : `${bg.b.n}がいる（虫取り網が必要）`, () => { if (GM.has('bugnet')) ACT.catchBug(bg); else UI.toast('虫取り網はホームセンターで買えます', 'bad', 'net'); }]; }
  // 森の幸
  if (!p1) { const fo = ACT.nearestForage(P.x, P.z); if (fo) p1 = [`${fo.f.n} をひろう`, () => ACT.pickForage(fo)]; }
  { const cr = TW.activeReqs().find(r => r.type === 'cat' && !r.cat.carry); if (cr && Math.hypot(cr.cat.x - P.x, cr.cat.z - P.z) < 2.6) p1 = ['まいごのネコをだっこする', () => { cr.cat.carry = true; AU.sfx('catch'); UI.toast(`ネコを見つけた！${cr.name}さんのところへつれて行こう`, 'good', 'paw'); setNav(cr.x, cr.z, `${cr.name}（おねがい）`); }]; }
  if (!p2 && nearPet()) { const pt = TW.pet(); p2 = [`${pt.name}をなでる`, () => { if (TW.petPet()) { AU.sfx('catch'); UI.toast(`${pt.name}がうれしそう！（なかよし ${Math.round(pt.love)}）`, 'good', 'heart'); } else UI.toast(`${pt.name}は満足そう。また少したってからなでてね`, '', 'paw'); }]; }
  // 畑
  if (!p1 && S.field) {
    const tt = ACT.nearestTile(P.x, P.z);
    if (tt) { const a = ACT.tileAction(tt); p1 = [a.label, () => { if (a.info) return; if (a.need && a.need !== 'seed' && !GM.has(a.need)) { UI.toast(`${ITEMS[a.need].n}が必要です（ホームセンター）`, 'bad', 'warn'); return; } a.fn(); }]; }
  }
  // 釣り・潮干狩り
  if (!p1) {
    const spot = ACT.canFishAt(P.x, P.z, P.h);
    if (G.isTidalFlat(P.x, P.z) && (GM.has('rake') || GM.has('shovel'))) p1 = ['潮干狩りをする', () => ACT.startClam()];
    else if (spot) p1 = ['釣りをする', () => { if (!GM.has('fishing_set')) { UI.toast('釣りセットがありません', 'bad', 'rod'); return; } ACT.startFishing(spot, P); }];
    else if (G.isTidalFlat(P.x, P.z)) p1 = ['ここで潮干狩りができます（熊手が必要）', () => UI.toast('熊手はホームセンターや釣具店で買えます', '', 'shell')];
  }
  showPrompt(p1 && p1[0], p1 && p1[1]);
  showPrompt2(p2 && p2[0], p2 && p2[1]);
}
let promptFn = null, prompt2Fn = null;
function showPrompt(text, fn) {
  const el = document.getElementById('prompt');
  if (!text) { el.classList.add('hidden'); promptFn = null; consume('act'); return; }
  el.classList.remove('hidden'); document.getElementById('promptText').textContent = text; promptFn = fn;
  if (consume('act') && fn) fn();
}
function showPrompt2(text, fn) {
  const el = document.getElementById('prompt2');
  if (!text) { el.classList.add('hidden'); prompt2Fn = null; consume('enter'); return; }
  el.classList.remove('hidden'); document.getElementById('prompt2Text').textContent = text; prompt2Fn = fn;
  if (consume('enter') && fn) fn();
}

// ---------- 家の中 ----------
let editState = { def: null, sel: null, rot: 0 };
function updateInterior(dt) {
  let mx = input.mx, my = input.my;
  if (Math.abs(input.camDX) + Math.abs(input.camDY) > 0) { cam.yaw -= input.camDX * 0.006 * S.settings.sens; if (cam.fp) cam.fpPitch = THREE.MathUtils.clamp((cam.fpPitch || 0) - input.camDY * 0.004 * (S.settings.invertY ? -1 : 1), -1.2, 1.2); else cam.pitch = THREE.MathUtils.clamp(cam.pitch + input.camDY * 0.004, 0.15, 1.3); }
  const mag = Math.min(1, Math.hypot(mx, my)); let spd = 0;
  if (mag > 0.1) {
    const ang = Math.atan2(-mx, -my) + cam.yaw + Math.PI;
    spd = (input.run && S.stats.hunger >= 5 && S.stats.sleep <= 95 ? 4.2 : 1.8) * mag;
    let dh = ang - P.ih; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    P.ih += dh * Math.min(1, dt * 10);
    [P.ix, P.iz] = roomCollide(P.ix + Math.sin(ang) * spd * dt, P.iz + Math.cos(ang) * spd * dt);
  }
  if (cam.fp) P.ih = cam.yaw + Math.PI;
  player.position.set(P.ix, 0, P.iz); player.rotation.set(0, P.ih, 0);
  animateChar(player, spd, dt);
  player.visible = !cam.fp;
  const dist = Math.min(interior.kind === 'tent' ? 3.2 : 5.5, Math.max(interior.w, interior.d) * 0.6);
  const ch = interior.h || 2.5;
  tmpV.set(P.ix + Math.sin(cam.yaw) * dist * Math.cos(cam.pitch), Math.min(ch - 0.15, 1.4 + dist * Math.sin(cam.pitch)), P.iz + Math.cos(cam.yaw) * dist * Math.cos(cam.pitch));
  tmpV.x = THREE.MathUtils.clamp(tmpV.x, -interior.w / 2 + 0.2, interior.w / 2 - 0.2); tmpV.z = THREE.MathUtils.clamp(tmpV.z, -interior.d / 2 + 0.2, interior.d / 2 - 0.2);
  if (cam.fp) fpCamera(P.ix, P.iz, Math.min(1.5, (interior.h || 2.5) - 0.3));
  else { camera.position.lerp(tmpV, Math.min(1, dt * 8)); camera.lookAt(P.ix, 1.0, P.iz); }
  // 配置モード
  if (sub === 'interior' && interior.editing) {
    const g = interior.ghost;
    if (g) {
      const fx = P.ix + Math.sin(P.ih) * 1.3, fz = P.iz + Math.cos(P.ih) * 1.3;
      g.position.set(Math.round(fx * 4) / 4, 0, Math.round(fz * 4) / 4); g.rotation.y = editState.rot;
      g.position.x = THREE.MathUtils.clamp(g.position.x, -interior.w / 2 + 0.2, interior.w / 2 - 0.2); g.position.z = THREE.MathUtils.clamp(g.position.z, -interior.d / 2 + 0.2, interior.d / 2 - 0.2);
    }
    showPrompt(null); showPrompt2('配置をおわる', () => endEdit());
    return;
  }
  // 使えるもの
  let p1 = null, p2 = ['外に出る', () => exitHome()];
  const dd = Math.hypot(P.ix - interior.door.x, P.iz - interior.door.z);
  const it = nearestInteract(P.ix, P.iz);
  if (it) p1 = [`${deviceLabel(it)}（${it.def.n.replace(/^.*の/, '')}）`, () => useDevice(it)];
  const sw = interior.mainSwitch;
  if (interior.kind !== 'tent' && Math.hypot(P.ix - sw.x, P.iz - sw.z) < 1.2) p1 = [interior.mainOn ? '部屋の電気を消す' : '部屋の電気をつける', () => { setMainLight(!interior.mainOn); S.dev[interior.house].main = interior.mainOn; AU.sfx('switch'); }];
  if (dd > 1.6 && !it) p2 = ['家具をおく・動かす', () => startEdit()];
  showPrompt(p1 && p1[0], p1 && p1[1]);
  showPrompt2(p2 && p2[0], p2 && p2[1]);
}
function startEdit() {
  if (interior.visiting) { UI.toast('フレンドの家の家具は動かせません', '', 'house'); return; }
  interior.editing = true; editState = { def: null, sel: null, rot: 0 };
  document.getElementById('editUI').classList.remove('hidden');
  document.getElementById('editName').textContent = 'カタログから家具を選ぶか、近くの家具を動かせます（全部無料）';
}
function endEdit() {
  interior.editing = false; setGhost(null);
  document.getElementById('editUI').classList.add('hidden');
  saveDevices();
}
function editPick(def) { editState.def = def; editState.sel = null; setGhost(def); document.getElementById('editName').textContent = `${def.n}　→「置く」で配置`; }
function initEditButtons() {
  document.getElementById('eCatalog').onclick = () => UI.openCatalog(editPick);
  document.getElementById('eRotate').onclick = () => { editState.rot += Math.PI / 2; AU.sfx('click'); };
  document.getElementById('ePlace').onclick = () => {
    const g = interior.ghost; if (!g) { UI.toast('先にカタログから家具を選んでください', 'bad', 'grid'); return; }
    const p = { id: g.userData.def.id, x: g.position.x, z: g.position.z, r: editState.rot };
    const it = addItem(p, editState.sel ? editState.sel.state : {});
    AU.sfx('buy');
    if (editState.sel) { setGhost(null); editState.sel = null; editState.def = null; document.getElementById('editName').textContent = '動かしました'; }
    saveDevices();
  };
  document.getElementById('ePick').onclick = () => {
    if (interior.ghost) { UI.toast('いま持っている家具を先に置いてください', 'bad', 'move'); return; }
    let best = null, bd = 2.2;
    for (const it of interior.items) { const d = Math.hypot(it.m.position.x - P.ix, it.m.position.z - P.iz); if (d < bd) { bd = d; best = it; } }
    if (!best) { UI.toast('近くに家具がありません', 'bad', 'move'); return; }
    editState.sel = best; editState.rot = best.m.rotation.y; removeItem(best); setGhost(best.def);
    document.getElementById('editName').textContent = `${best.def.n} を持っています　→「置く」`;
  };
  document.getElementById('eDelete').onclick = () => {
    if (interior.ghost) { setGhost(null); editState.sel = null; document.getElementById('editName').textContent = '片づけました'; saveDevices(); return; }
    let best = null, bd = 2.2;
    for (const it of interior.items) { const d = Math.hypot(it.m.position.x - P.ix, it.m.position.z - P.iz); if (d < bd) { bd = d; best = it; } }
    if (best) { removeItem(best); AU.sfx('close'); saveDevices(); document.getElementById('editName').textContent = `${best.def.n} を片づけました`; }
  };
  document.getElementById('eDone').onclick = () => endEdit();
  document.getElementById('eTpl').onclick = () => {
    const id = interior.house, h = GM.houseDef(id); if (!h || h.kind === 'tent') { UI.toast('テントにはテンプレートがありません', '', 'layers'); return; }
    UI.openTemplates(h.kind, (S.layoutTpl || {})[id], (ti) => {
      GM.applyTemplate(id, ti); setGhost(null); editState.sel = null; editState.def = null;
      buildRoom(id, h.kind, S.furn[id], S.dev[id]); interior.items.forEach((it, i) => { it.idx = i; }); setMainLight(!!(S.dev[id].main));
      const [x, z] = roomCollide(P.ix, P.iz); P.ix = x; P.iz = z;
      AU.sfx('buy'); UI.toast('テンプレートで部屋をまるごと入れかえました', 'good', 'layers');
    });
  };
}

// ---------- HUD ----------
let lastMoney = null;
function updateHUD(d, weather) {
  attachHands();
  const s = S.stats;
  document.getElementById('hMoney').textContent = GM.yen(S.money);
  if (lastMoney !== null && S.money > lastMoney) { const c = document.getElementById('hMoneyCard'); c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); }
  lastMoney = S.money;
  document.getElementById('hDate').textContent = `${d.mo}/${d.d}(${GM.WD[d.wd]})`;
  document.getElementById('hTime').textContent = GM.fmtTime(d.h, d.mi, S.settings.clock24) + (S.settings.fps ? `  ${Math.round(fps)}fps` : '');
  const wx = document.getElementById('hWeather');
  if (wx.dataset.w !== weather) { wx.dataset.w = weather; wx.innerHTML = icon({ sun: 'sun', cloud: 'cloud', rain: 'rain', snow: 'snow' }[weather], 16) + ' ' + GM.WEATHER_NAMES[weather]; }
  const bar = (id, v, inv) => { const el = document.getElementById(id); const val = inv ? 100 - v : v; el.style.width = val + '%'; el.style.background = val < 20 ? 'var(--bad)' : val < 45 ? 'var(--acc)' : 'var(--good)'; };
  bar('sHunger', s.hunger); bar('sSleep', s.sleep, true); bar('sHyg', s.hyg); bar('sMood', s.mood);
  const ml = GM.moodLevel(); const mc = document.getElementById('moodCard');
  if (mc.dataset.l != ml) { mc.dataset.l = ml; mc.className = 'hcard moodcard m' + ml; document.getElementById('moodFace').innerHTML = icon(['frown', 'meh', 'smile'][ml], 26); document.getElementById('moodText').textContent = '気分：' + GM.MOOD_NAMES[ml]; }
  document.getElementById('moodNum').textContent = Math.round(s.mood) + '%';
  const mb = document.getElementById('moodBar'); mb.style.width = s.mood + '%'; mb.style.background = ml === 2 ? 'var(--good)' : ml === 1 ? 'var(--acc)' : 'var(--bad)';
  const mi = document.getElementById('sMoodIcon');
  if (mi.dataset.l != ml) { mi.dataset.l = ml; mi.innerHTML = icon(['frown', 'meh', 'smile'][ml], 15); }
  document.getElementById('wbTime').textContent = GM.fmtTime(d.h, d.mi, S.settings.clock24);
  document.getElementById('wbDay').textContent = `${d.day}日目`;
  if (curVeh) {
    const sp = curVeh.speedKmh;
    document.getElementById('spdVal').textContent = Math.round(S.settings.speedUnit === 'mph' ? sp / 1.609 : sp);
    document.getElementById('spdUnit').textContent = S.settings.speedUnit === 'mph' ? 'mph' : 'km/h';
    document.getElementById('gearVal').textContent = gearText(curVeh);
    syncShifter();
    document.getElementById('bkC').classList.toggle('act', !!curVeh.cruise);
    document.getElementById('bk3').classList.toggle('act', !!S.settings.nav3d); document.getElementById('bkE').classList.toggle('act', !!curVeh.data.etc); document.getElementById('bkP').classList.toggle('act', !!(parkPick || curVeh.autoPark));
    document.getElementById('cnMode').textContent = S.settings.nav3d ? '3D' : '2D';
    document.getElementById('bkA').classList.toggle('act', !!curVeh.auto); document.getElementById('bkA').classList.toggle('dim', !canAuto(curVeh)); document.getElementById('autoTag').classList.toggle('hidden', !curVeh.auto);
    document.getElementById('cruiseTag').classList.toggle('hidden', !curVeh.cruise); if (curVeh.cruise) document.getElementById('cruiseVal').textContent = Math.round(curVeh.cruise * 3.6);
    const bk = curVeh.blinker || '';
    for (const [id, b] of [['bkL', 'L'], ['bkR', 'R'], ['bkH', 'H']]) { const e = document.getElementById(id); e.classList.toggle('set', bk === b); e.classList.toggle('flash', bk === b && !!curVeh.blinkOn); }
    document.body.classList.toggle('bike', curVeh.def.type === 'bicycle');
    document.getElementById('rpmBar').style.width = Math.min(100, curVeh.rpm / 70) + '%';
    const cd = curVeh.data; document.getElementById('fuelBar').style.width = (curVeh.def.fuel ? cd.fuel / curVeh.def.fuel * 100 : 100) + '%';
  }
}
// ---------- ミニマップ ----------
const mm = document.getElementById('mm'), mmc = mm.getContext('2d');
let mmTick = 0;
function drawMinimap(x, z) {
  if (++mmTick % 2) return;
  const rot = S.settings.minimapRotate ? (curVeh ? curVeh.h : P.h) - Math.PI : 0;
  const scale = curVeh && Math.abs(curVeh.vf) > 15 ? 0.55 : 0.8;
  const marks = [];
  for (const hid of S.houses) { const l = G.HOUSE_LOTS[hid]; if (l) marks.push([l.doorX, l.doorZ, '#3ad68a', 'house', 8]); }
  for (const v of vehicles.values()) if (v !== curVeh) marks.push([v.x, v.z, '#ffbd6b', 'square', 5]);
  if (nav.target) marks.push([nav.target[0], nav.target[1], '#2a8aff', 'pin', 8]);
  if (S.field) marks.push([S.field.loc.x, S.field.loc.z, '#7a5a3a', 'square', 6]);
  marks.push(...reqMarks(false));
  drawMap(mmc, x, z, scale, 320, 320, rot, { route: navDisp(), facilities: W.loadedFacilities(), marks, labels: false, jamT: gameT });
  document.getElementById('mmHw').classList.toggle('hidden', !(nav.target && nav.hw));
  mm.parentElement.querySelector('.mm-arrow').style.transform = `translate(-50%,-60%) rotate(${S.settings.minimapRotate ? 0 : -(curVeh ? curVeh.h : P.h) + Math.PI}rad)`;
  const n = document.getElementById('mmN');
  const rr = 66; n.style.left = (71 + Math.sin(-rot + Math.PI) * -rr * 0 + Math.sin(rot) * rr * 0) + 'px';
  const ang = rot; n.style.left = (80 - 9 + Math.sin(-ang) * -70) + 'px'; n.style.top = (80 - 9 - Math.cos(-ang) * 70) + 'px';
}

// ---------- 家の窓：外の本当の景色をうつす ----------
const WIN_RT = {}, WIN_CAM = {};
for (const sd of ['B', 'F', 'L', 'R']) { WIN_RT[sd] = new THREE.WebGLRenderTarget(512, 288, { samples: 0 }); WIN_CAM[sd] = new THREE.PerspectiveCamera(60, 1.6, 1, 9000); interior.winTex[sd] = WIN_RT[sd].texture; }
// 家ごとの、外から見た建物の大きさ（半分）と目の高さ
const HOUSE_VIEW = { apt_1k: { hw: 17.8, hd: 7.2, y: 4.8 }, kominka: { hw: 9.6, hd: 7.0, y: 2.0 }, cottage: { hw: 7.6, hd: 8.6, y: 2.2 }, mansion_2ldk: { hw: 13.6, hd: 11.8, y: 30.5 }, house: { hw: 6.6, hd: 5.9, y: 1.7 }, tower: { hw: 16.2, hd: 16.2, y: 196 }, villa: { hw: 21.6, hd: 10.6, y: 3.9 } };
let winIdx = 0, winTick = 0;
function updateWindows() {
  const id = interior.house; if (!interior.active || !id || id === 'tent' || !interior.windows) return;
  if (++winTick % 2) return;
  const lot = G.HOUSE_LOTS[id], hv = HOUSE_VIEW[id]; if (!lot || !hv) return;
  const W2 = interior.windows[winIdx++ % interior.windows.length]; if (!W2) return;
  const f = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }[lot.face] || [0, 1];
  const rot = Math.atan2(f[0], f[1]);
  // 部屋の外向き（部屋の座標）→ 世界の向き
  const out = { B: [0, -1], F: [0, 1], L: [-1, 0], R: [1, 0] }[W2.side];
  const wx = out[0] * Math.cos(rot) + out[1] * Math.sin(rot), wz = -out[0] * Math.sin(rot) + out[1] * Math.cos(rot);
  const cam2 = WIN_CAM[W2.side], cx = lot.x, cz = lot.z, cy = hv.y;
  cam2.position.set(cx, cy, cz);
  cam2.fov = THREE.MathUtils.radToDeg(Math.atan(W2.tanV)) * 2; cam2.aspect = W2.tanH / W2.tanV;
  // 建物の中のものは写さない（壁より外だけ）
  const side = (W2.side === 'B' || W2.side === 'F') ? hv.hd : hv.hw;
  cam2.near = side + 0.6; cam2.updateProjectionMatrix();
  cam2.lookAt(cx + wx, cy, cz + wz);
  const d = GM.dateOf(), wthr = GM.weatherOf(d);
  W.updateSky(d.hour, cam2, { x: cx, z: cz }, wthr === 'rain' || wthr === 'snow' ? 1 : wthr === 'cloud' ? 0.4 : 0, gameT, false);
  renderer.setRenderTarget(WIN_RT[W2.side]); renderer.render(scene, cam2); renderer.setRenderTarget(null);
}
// ---------- 見守りカメラ（360度、ドラッグで向きを変える） ----------
const secCam = { on: false, id: null, spot: 0, yaw: 0, pitch: -0.25, fov: 70 };
const secCamObj = new THREE.PerspectiveCamera(70, 1, 0.3, 9000); secCamObj.rotation.order = 'YXZ';
const SEC_TOP = { tent: 4, apt_1k: 8.5, kominka: 9, cottage: 8.5, mansion_2ldk: 48, house: 9, tower: 226, villa: 15 };
function secSpots(id) {
  if (id === 'tent') { const t = G.TENT_POS; return [{ n: 'テントの前', x: t.x, z: t.z + 6, y: 2.6, yaw: Math.PI }, { n: '上から', x: t.x, z: t.z + 2, y: 9, yaw: Math.PI }]; }
  const lot = G.HOUSE_LOTS[id], hv = HOUSE_VIEW[id] || { hw: 8, hd: 8 }; if (!lot) return [];
  const f = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }[lot.face] || [0, 1], fy = Math.atan2(f[0], f[1]);
  const at = (d, side, y) => ({ x: lot.x + f[0] * d + f[1] * side, z: lot.z + f[1] * d - f[0] * side, y });
  return [
    { n: '玄関', ...at(hv.hd + 2.5, hv.hw * 0.5, 3.4), yaw: fy },
    { n: '屋根の上', ...at(0, 0, SEC_TOP[id] || 10), yaw: fy },
    { n: '庭（うら）', ...at(-hv.hd - 6, -hv.hw * 0.6, 3.0), yaw: fy + Math.PI },
  ];
}
function openSecCam(id) {
  if (!S.houses.includes(id)) return;
  UI.closeAll(); secCam.on = true; secCam.id = id; secCam.spot = 0; secCam.fov = 70;
  const sp = secSpots(id)[0]; secCam.yaw = sp.yaw; secCam.pitch = -0.25;
  const el = document.getElementById('secCam'); el.classList.remove('hidden'); document.body.classList.add('seccam');
  renderSecUI(); AU.sfx('open');
}
function closeSecCam() {
  secCam.on = false; document.getElementById('secCam').classList.add('hidden'); document.body.classList.remove('seccam'); AU.sfx('close');
  if (!interior.active) W.updateChunks(curVeh ? curVeh.x : P.x, curVeh ? curVeh.z : P.z, 4, true);
}
function renderSecUI() {
  const sp = secSpots(secCam.id);
  document.getElementById('secName').textContent = `${GM.houseDef(secCam.id).n}　${sp[secCam.spot].n}`;
  document.getElementById('secSpots').innerHTML = sp.map((s, i) => `<button class="btn small ${i === secCam.spot ? 'primary' : ''}" data-sp="${i}">${s.n}</button>`).join('');
  document.querySelectorAll('#secSpots [data-sp]').forEach(b => b.onclick = (e) => { e.stopPropagation(); secCam.spot = +b.dataset.sp; secCam.yaw = sp[secCam.spot].yaw; secCam.pitch = -0.25; AU.sfx('click'); renderSecUI(); });
}
function updateSecCam() {
  if (!secCam.on) return;
  const sp = secSpots(secCam.id)[secCam.spot]; if (!sp) return;
  W.updateChunks(sp.x, sp.z, 2);
  secCamObj.position.set(sp.x, sp.y, sp.z);
  secCamObj.rotation.set(secCam.pitch, secCam.yaw + Math.PI, 0);
  secCamObj.fov = secCam.fov; secCamObj.aspect = innerWidth / innerHeight; secCamObj.updateProjectionMatrix();
  const d = GM.dateOf(), w = GM.weatherOf(d);
  W.updateSky(d.hour, secCamObj, { x: sp.x, z: sp.z }, w === 'rain' || w === 'snow' ? 1 : w === 'cloud' ? 0.4 : 0, gameT, false);
  const t = document.getElementById('secTime'); if (t) t.textContent = `${d.mo}/${d.d} ${String(d.h).padStart(2, '0')}:${String(d.mi).padStart(2, '0')}`;
}
function initSecCamUI() {
  const el = document.getElementById('secCam'); let drag = null;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!drag) return; const k = secCam.fov / 70; secCam.yaw += (e.clientX - drag.x) * 0.005 * k; secCam.pitch = THREE.MathUtils.clamp(secCam.pitch + (e.clientY - drag.y) * 0.004 * k, -1.45, 0.9); drag = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('wheel', (e) => { secCam.fov = THREE.MathUtils.clamp(secCam.fov + e.deltaY * 0.03, 25, 100); }, { passive: true });
  document.getElementById('secZin').onclick = (e) => { e.stopPropagation(); secCam.fov = Math.max(25, secCam.fov - 10); };
  document.getElementById('secZout').onclick = (e) => { e.stopPropagation(); secCam.fov = Math.min(100, secCam.fov + 10); };
  document.getElementById('secClose').onclick = (e) => { e.stopPropagation(); closeSecCam(); };
}
// ---------- まちの人：おねがい・まいごのネコ・ペット ----------
let catModel = null, petModel = null, petIn = null, townT = 0;
function reqMarks(withLabel) {
  const out = [];
  for (const r of TW.activeReqs()) {
    if (r.type === 'deliver') out.push([r.fac.x, r.fac.z, '#e84a8a', 'pin', withLabel ? 10 : 7, withLabel ? `とどけ先（${r.name}）` : '']);
    else out.push([r.x, r.z, '#e84a8a', 'circle', withLabel ? 9 : 6, withLabel ? `${r.name}（おねがい）` : '']);
    if (r.type === 'cat' && !r.cat.carry) out.push([r.cat.x + 30, r.cat.z - 20, 'rgba(232,74,138,0.5)', 'circle', withLabel ? 14 : 8, withLabel ? 'ネコはこのあたり？' : '']);
  }
  // 緊急車両（サイレンを鳴らしているもの）
  for (const e of emergList()) if (e.on) out.push([e.x, e.z, e.kind === 'police' ? '#2a5aff' : '#ff3a3a', 'circle', withLabel ? 8 : 5, withLabel ? EM_NAME[e.kind] : '']);
  if (chase.on) out.push([chase.x, chase.z, '#2a5aff', 'circle', withLabel ? 9 : 6, withLabel ? 'パトカー（追跡中）' : '']);
  return out;
}
function updateTown(dt) {
  townT += dt; if (townT < 0.25) return; const step = townT; townT = 0;
  const px = curVeh ? curVeh.x : P.x, pz = curVeh ? curVeh.z : P.z;
  const reqs = TW.activeReqs();
  // 待っている人
  const want = new Set();
  for (const r of reqs) if (r.type !== 'deliver') { pinPed(r.key, { x: r.x, z: r.z }); want.add(r.key); }
  for (const k of [...pins.keys()]) if (!want.has(k)) pinPed(k, null);
  // とどけもの
  for (const r of reqs) if (r.type === 'deliver' && Math.hypot(r.fac.x - px, r.fac.z - pz) < 16) {
    TW.completeRequest(r); AU.sfx('fanfare'); UI.toast(`${r.fac.n}に荷物をとどけました！ ${r.name}さんからお礼 ${GM.yen(r.money)}`, 'gold', 'gift');
    if (nav.label && nav.label.includes('とどけ')) clearNav();
  }
  // まいごのネコ
  const cr = reqs.find(r => r.type === 'cat');
  if (cr) {
    if (!catModel) { catModel = buildCritter('neko', 0xff9f2d, 77); catModel.scale.setScalar(0.5); scene.add(catModel); }
    if (cr.cat.carry) { catModel.visible = !curVeh && sub !== 'interior'; catModel.position.set(P.x + Math.sin(P.h) * 0.5, 0.9, P.z + Math.cos(P.h) * 0.5); catModel.rotation.y = P.h; }
    else { const d = Math.hypot(cr.cat.x - px, cr.cat.z - pz); catModel.visible = d < 160 && sub !== 'interior'; catModel.position.set(cr.cat.x, 0, cr.cat.z); animateChar(catModel, 0, step); }
  } else if (catModel) catModel.visible = false;
  // ペット
  const pt = TW.pet();
  if (pt && PR.feat('pet')) {
    if (!petModel || petModel.userData.kind !== pt.kind) { if (petModel) scene.remove(petModel); const pk = TW.PET_KINDS.find(k => k[0] === pt.kind); petModel = buildCritter(pt.kind, pk ? pk[2] : 0xff9f2d, 5); petModel.scale.setScalar(0.55); petModel.userData.kind = pt.kind; petModel.userData.x = P.x - 1.5; petModel.userData.z = P.z - 1.5; scene.add(petModel); }
    const show = !curVeh && sub === 'walk' && !shopRoom.f;
    petModel.visible = show;
    if (show) {
      const u = petModel.userData, tx = P.x - Math.sin(P.h) * 1.6 + Math.cos(P.h) * 0.8, tz = P.z - Math.cos(P.h) * 1.6 - Math.sin(P.h) * 0.8;
      const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
      if (d > 30) { u.x = tx; u.z = tz; }
      else if (d > 0.4) { const sp = Math.min(d * 2.2, 9) * step; u.x += dx / d * Math.min(sp, d); u.z += dz / d * Math.min(sp, d); petModel.rotation.y = Math.atan2(dx, dz); }
      petModel.position.set(u.x, 0, u.z); animateChar(petModel, d > 0.4 ? Math.min(6, d * 2) : 0, step);
    }
  } else if (petModel) petModel.visible = false;
}
// 家の中のペット
function petInterior() {
  const pt = TW.pet(); if (!pt || !PR.feat('pet')) { if (petIn) petIn.visible = false; return; }
  if (!petIn || petIn.parent !== interior.scene || petIn.userData.kind !== pt.kind) { if (petIn && petIn.parent) petIn.parent.remove(petIn); const pk = TW.PET_KINDS.find(k => k[0] === pt.kind); petIn = buildCritter(pt.kind, pk ? pk[2] : 0xff9f2d, 5); petIn.scale.setScalar(0.55); petIn.userData.kind = pt.kind; petIn.userData.x = P.ix + 1; petIn.userData.z = P.iz + 1; interior.scene.add(petIn); }
  petIn.visible = true;
  const u = petIn.userData, tx = P.ix + 1.2, tz = P.iz + 0.8, dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
  if (d > 1.0) { const [nx, nz] = roomCollide(u.x + dx / d * 0.05, u.z + dz / d * 0.05); u.x = nx; u.z = nz; petIn.rotation.y = Math.atan2(dx, dz); }
  petIn.position.set(u.x, 0, u.z); animateChar(petIn, d > 1 ? 2 : 0, 1 / 60);
}
function nearPet() { if (!petModel || !petModel.visible) return false; return Math.hypot(petModel.position.x - P.x, petModel.position.z - P.z) < 2.2; }
// ---------- 画面のミッション表示 ----------
function updateMisHud() {
  const el = document.getElementById('misHud');
  const gn = CV.guideNext(), gh = gn ? `<div class="guide">${icon('sparkle', 14)}<span>ガイド：${gn.n}</span><b>${Object.keys(CV.guide().done).length}/${CV.GUIDE.length}</b></div>` : '';
  if (!PR.feat('missions') || !PR.feat('missionHud')) { if (gh) { el.classList.remove('hidden'); if (el._h !== gh) { el._h = gh; el.innerHTML = gh; } } else el.classList.add('hidden'); return; }
  const ms = PR.ensureMissions(); if (!gh && (!ms.length || ms.every(m => m.claimed))) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const html = gh + ms.map(m => `<div class="${m.claimed ? 'got' : m.done ? 'done' : ''}">${icon(m.done ? 'check' : m.ic, 14)}<span>${m.txt}</span><b>${m.done ? 'OK' : `${m.have}/${m.need}`}</b></div>`).join('');
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
// ---------- あるいてポイント（進んだ距離） ----------
let poiLast = null;
function trackDistance() {
  const x = curVeh ? curVeh.x : P.x, z = curVeh ? curVeh.z : P.z;
  if (!poiLast || sub === 'interior' || sub === 'ride' || shopRoom.f) { poiLast = [x, z]; return; }
  const d = Math.hypot(x - poiLast[0], z - poiLast[1]); poiLast = [x, z];
  if (d <= 0.01 || d > 30) return;
  const p = S.poi ||= { walk: 0, drive: 0, pts: 0, wa: 0, da: 0 }, day = GM.dateOf().day;
  if (p.day !== day) { p.day = day; p.tw = 0; p.td = 0; }
  if (curVeh) { p.drive += d; p.td += d; p.da = (p.da || 0) + d; while (p.da >= 100) { p.da -= 100; p.pts++; } }
  else { p.walk += d; p.tw += d; p.wa = (p.wa || 0) + d; while (p.wa >= 10) { p.wa -= 10; p.pts++; } }
  GM.emit('move', { mode: curVeh ? 'drive' : 'walk', d });
  if (!curVeh && TW.pet()) TW.tickPet(0, true, d);
  const isl = G.islandOf(x, z); if (isl) GM.emit('island', { n: isl.n });
}
// ---------- ライト ----------
const flashLight = new THREE.SpotLight(0xfff2d8, 0, 34, 0.55, 0.5, 1.2);
flashLight.position.set(0, 1.4, 0.3); flashLight.target.position.set(0, 0.2, 8);
function applyFlash() { if (flashLight.parent !== player) { player.add(flashLight); player.add(flashLight.target); } flashLight.intensity = S.flash ? 60 : 0; }
// ---------- ナビ表示：歩き＝右上のカード、車＝カーナビ（一人称は車内の画面） ----------
const navCv = document.createElement('canvas'); navCv.width = 480; navCv.height = 300;
const navCtx = navCv.getContext('2d');
const navTex = new THREE.CanvasTexture(navCv); navTex.colorSpace = THREE.SRGBColorSpace;
document.querySelector('#carNav .cn-scr').appendChild(navCv);
const navScreen = new THREE.Group();
{ const bez = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.03), new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.5 }));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.245), new THREE.MeshBasicMaterial({ map: navTex, toneMapped: false })); scr.position.z = 0.016;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x2a2b2e })); arm.position.set(0, -0.2, -0.02);
  navScreen.add(bez, scr, arm); navScreen.visible = false; }
let navDrawT = 0;
function turnArrow(g, cx, cy, s, dir) {
  g.save(); g.translate(cx, cy); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = s * 0.22; g.lineCap = 'round'; g.lineJoin = 'round';
  const head = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s * 0.32); g.lineTo(-s * 0.26, s * 0.05); g.lineTo(s * 0.26, s * 0.05); g.closePath(); g.fill(); g.restore(); };
  g.beginPath(); g.moveTo(0, s * 0.5);
  if (dir === '右') { g.lineTo(0, 0); g.quadraticCurveTo(0, -s * 0.18, s * 0.2, -s * 0.18); g.stroke(); head(s * 0.3, -s * 0.18, Math.PI / 2); }
  else if (dir === '左') { g.lineTo(0, 0); g.quadraticCurveTo(0, -s * 0.18, -s * 0.2, -s * 0.18); g.stroke(); head(-s * 0.3, -s * 0.18, -Math.PI / 2); }
  else if (dir === 'Uターン') { g.moveTo(s * 0.18, s * 0.5); g.lineTo(s * 0.18, -s * 0.05); g.arc(0, -s * 0.05, s * 0.18, 0, Math.PI, true); g.lineTo(-s * 0.18, s * 0.15); g.stroke(); head(-s * 0.18, s * 0.25, Math.PI); }
  else { g.lineTo(0, -s * 0.2); g.stroke(); head(0, -s * 0.3, 0); }
  g.restore();
}
const fmtDist = (m) => m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.max(10, Math.round(m / 10) * 10)}m`;
function drawCarNav(x, z, h) {
  const g = navCtx, W = 480, H = 300;
  const n3 = S.settings.nav3d && curVeh && curVeh.def.type !== 'bicycle';
  if (n3) {
    const v = curVeh, slow = v.speedKmh < 25 && v.lvl !== 'h' && !(v.y > 0.5);
    const stalls = (slow || parkPick) ? nearStalls(x, z, 48) : [];
    if (parkPick?.sel) for (const st of stalls) st.sel = st.key === parkPick.sel;
    const cars = [];
    if (!(v.lvl === 'h' || (v.y || 0) > 0.5)) for (const c of trafficList()) if (c.active && c.m.visible) { const d = c.m.userData.dims || {}; cars.push({ x: c.m.position.x, z: c.m.position.z, h: c.m.rotation.y, l: c.len || d.L || 4.4, w: d.W || 1.8, ht: d.H || 1.5, emerg: c.emerg, on: c.on }); }
    if (v.lvl === 'h' || (v.y || 0) > 0.5) for (const c of hwList()) if (c.active) { const d = c.m.userData.dims || {}; cars.push({ x: c.m.position.x, z: c.m.position.z, h: c.m.rotation.y, l: c.len || 4.4, w: d.W || 1.8, ht: d.H || 1.5 }); }
    if (chase.on && chase.m) cars.push({ x: chase.x, z: chase.z, h: chase.h, l: 4.6, w: 1.8, ht: 1.5, emerg: 'police', on: true });
    for (const o of vehicles.values()) if (o !== v && o.model.visible !== false) { const d = o.model.userData.dims || {}; cars.push({ x: o.x, z: o.z, h: o.h, l: o.len, w: o.wid, ht: d.H || 1.5 }); }
    const d = v.model.userData.dims || {};
    navStalls = drawNav3D(g, W, H, { x, z, h, high: v.lvl === 'h' || (v.y || 0) > 0.5, cars, peds: pedList().filter(p => p.active).map(p => ({ x: p.m.position.x, z: p.m.position.z })), route: navDisp(), stalls, t: gameT, crossClosed: (cr) => G.crossClosed(cr, gameT), speed: Math.abs(v.vf), self: { l: v.len, w: v.wid, ht: d.H || 1.5 }, gear: v.shift });
    if (parkPick && !v.autoPark) { g.fillStyle = 'rgba(20,60,140,0.88)'; g.beginPath(); g.roundRect(W / 2 - 150, H - 84, 300, 32, 10); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(stalls.length ? '青い枠をタッチすると、そこに駐車します' : '近くに空いている駐車スペースがありません', W / 2, H - 68); }
    if (v.autoPark) { g.fillStyle = 'rgba(20,60,140,0.88)'; g.beginPath(); g.roundRect(W / 2 - 110, H - 84, 220, 32, 10); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`自動駐車中… ${Math.round(v.autoPark.t * 100)}%`, W / 2, H - 68); }
  } else {
    navStalls = [];
    const rot = h - Math.PI, sc = curVeh && Math.abs(curVeh.vf) > 18 ? 0.75 : 1.1;
    const ahead = 55 / sc, cx = x + Math.sin(h) * ahead, cz = z + Math.cos(h) * ahead;
    const marks = []; if (nav.target) marks.push([nav.target[0], nav.target[1], '#2a8aff', 'pin', 9]);
    for (const hid of S.houses) { const l = G.HOUSE_LOTS[hid]; if (l) marks.push([l.doorX, l.doorZ, '#3ad68a', 'house', 8]); }
    marks.push(...reqMarks(false));
    drawMap(g, cx, cz, sc, W, H, rot, { route: navDisp(), facilities: W_loaded(), marks, labels: false, cross: true, jamT: gameT });
    // 自分の車
    g.save(); g.translate(W / 2, H / 2 + ahead * sc); g.fillStyle = '#ff9f2d'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(11, 11); g.lineTo(0, 5); g.lineTo(-11, 11); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  // 上：曲がる方向
  const t = nav.target ? ((curVeh && exitHint(curVeh)) || nextTurn(nav.route, x, z)) : null;
  g.fillStyle = 'rgba(20,22,26,0.86)'; g.fillRect(0, 0, W, 64);
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  if (t) {
    g.fillStyle = n3 ? '#3a3c42' : '#1e8a4a'; g.fillRect(0, 0, 70, 64); turnArrow(g, 35, 34, 44, t.dir);
    g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'left'; g.fillText(fmtDist(t.dist), 84, 24);
    g.font = 'bold 18px sans-serif'; g.fillStyle = '#cfd3da'; g.fillText(t.exit ? `${t.dir}の出口からおりる` : t.dir === 'まっすぐ' ? 'しばらく道なり' : t.dir === 'Uターン' ? 'Uターンしてください' : `${t.dir}に曲がります`, 84, 50);
    if ((curVeh?.lvl === 'h') && nav.hw?.exit) { g.textAlign = 'right'; g.fillStyle = '#7ae0a8'; g.font = 'bold 18px sans-serif'; g.fillText(`${nav.hw.exit.n}でおりる`, W - 12, 32); }
  } else { g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.fillText(G.areaName(x, z).replace(/（.*）/, ''), 16, 32); }
  // 緊急車両がどっちにいるか
  if (!drawEmergBanner(g, W, x, z, h)) drawJamBanner(g, W, x, z, h);
  // 下：目的地
  g.fillStyle = 'rgba(20,22,26,0.86)'; g.fillRect(0, H - 44, W, 44);
  g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.textAlign = 'left';
  const d = GM.dateOf(); const clock = `${String(d.h).padStart(2, '0')}:${String(d.mi).padStart(2, '0')}`;
  if (nav.target) { const rem = nav.route ? remainOf(nav.route, x, z) : Math.hypot(nav.target[0] - x, nav.target[1] - z); g.fillText(`${nav.label}`, 14, H - 22); g.textAlign = 'right'; g.fillText(`のこり ${fmtDist(rem)}`, W - 90, H - 22); }
  else { g.fillStyle = '#cfd3da'; g.fillText('目的地は「検索」か地図アプリで選べます', 14, H - 22); }
  g.textAlign = 'right'; g.fillStyle = '#ff9f2d'; g.fillText(clock, W - 14, H - 22);
  if (n3) { g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.fillText(Math.round(curVeh.speedKmh), W - 14, 86); g.font = 'bold 11px sans-serif'; g.fillStyle = '#9aa0a8'; g.fillText('km/h', W - 14, 104); }
  if (nav.target && nav.hw) { g.fillStyle = '#1e8a4a'; g.beginPath(); g.roundRect(W - 104, n3 ? 112 : 72, 94, 30, 8); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 17px sans-serif'; g.textAlign = 'center'; g.fillText('高速利用', W - 57, n3 ? 133 : 93); if (nav.hw.fare) { const etc = curVeh && curVeh.data.etc; g.fillStyle = 'rgba(20,22,26,0.86)'; g.beginPath(); g.roundRect(W - 104, n3 ? 146 : 106, 94, 26, 8); g.fill(); g.fillStyle = etc ? '#c8a0ff' : '#fff'; g.font = 'bold 14px sans-serif'; g.fillText(`${etc ? 'ETC ' : ''}${GM.yen(hwFee(nav.hw.fare.n, etc))}`, W - 57, n3 ? 160 : 120); } }
  navTex.needsUpdate = true;
}
// 緊急車両（サイレンを鳴らしている）：どっちの方向にいるかをナビの上に出す
const EM_NAME = { police: 'パトカー', amb: '救急車', fire: '消防車' };
function emergDir(dx, dz, h) {
  const lz = dx * Math.sin(h) + dz * Math.cos(h), lx = -dx * Math.cos(h) + dz * Math.sin(h);   // lx: 右
  const a = Math.atan2(lx, lz), k = Math.round(a / (Math.PI / 4));
  return { a, n: { 0: '前', 1: '右前', 2: '右', 3: '右うしろ', 4: 'うしろ', '-4': 'うしろ', '-3': '左うしろ', '-2': '左', '-1': '左前' }[k] };
}
function drawEmergBanner(g, W, x, z, h) {
  let best = null, bd = 260;
  for (const e of emergList()) if (e.on) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } }
  if (chase.on) { const d = Math.hypot(chase.x - x, chase.z - z); if (d < bd + 80) { best = { x: chase.x, z: chase.z, kind: 'police' }; bd = d; } }
  if (!best) return false;
  const dir = emergDir(best.x - x, best.z - z, h), blink = Math.floor(performance.now() / 300) % 2;
  g.save(); g.fillStyle = 'rgba(30,10,12,0.9)'; g.beginPath(); g.roundRect(8, 70, W - 16, 40, 10); g.fill();
  g.strokeStyle = blink ? '#ff3a3a' : (best.kind === 'police' ? '#3a7aff' : '#ff3a3a'); g.lineWidth = 3; g.stroke();
  g.translate(32, 90); g.rotate(dir.a); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -13); g.lineTo(10, 8); g.lineTo(0, 3); g.lineTo(-10, 8); g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#fff'; g.font = 'bold 17px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(`${EM_NAME[best.kind] || '緊急車両'}が ${dir.n} にいます（${Math.round(bd)}m）`, 54, 85);
  g.font = 'bold 12px sans-serif'; g.fillStyle = '#ffb0b0'; g.fillText(dir.n.includes('うしろ') ? '左によって道をゆずってね' : '気をつけて進んでね', 54, 102);
  return true;
}
// 高速道路の渋滞のお知らせ
function drawJamBanner(g, W, x, z, h) {
  const v = curVeh; if (!v || v.lvl !== 'h' || v.run == null) return;
  const r = G.HW_RUNS[v.run]; if (!r) return;
  const dir = r.vert ? (Math.cos(h) > 0 ? 1 : -1) : (Math.sin(h) > 0 ? 1 : -1), ps = r.vert ? z : x;
  let best = null;
  for (const j of jams) {
    if (j.ri !== v.run || j.dir !== dir || gameT > j.until) continue;
    const st = dir > 0 ? j.s0 : j.s1, en = dir > 0 ? j.s1 : j.s0, d = (st - ps) * dir, rest = (en - ps) * dir;
    if (rest < 0 || d > 2500) continue;
    if (!best || d < best.d) best = { d, rest, len: Math.abs(j.s1 - j.s0) };
  }
  if (!best) return;
  g.save(); g.fillStyle = 'rgba(40,24,8,0.9)'; g.beginPath(); g.roundRect(8, 70, W - 16, 40, 10); g.fill(); g.strokeStyle = '#ff8a2a'; g.lineWidth = 3; g.stroke(); g.restore();
  g.fillStyle = '#ff8a2a'; g.fillRect(20, 80, 22, 20); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('渋', 31, 90);
  g.textAlign = 'left'; g.font = 'bold 17px sans-serif';
  g.fillText(best.d > 0 ? `この先 ${fmtDist(best.d)} から渋滞（長さ ${fmtDist(best.len)}）` : `渋滞中（のこり ${fmtDist(best.rest)}）`, 54, 85);
  g.font = 'bold 12px sans-serif'; g.fillStyle = '#ffd0a0'; g.fillText(best.d > 0 ? 'スピードを落としてね' : 'のろのろ運転です。前の車に気をつけてね', 54, 102);
}
// ---------- シフトレバー（P R D S L B M） ----------
const L7 = ['P', 'R', 'D', 'S', 'L', 'B', 'M'];
function gearText(v) {
  if (v.def.type === 'bicycle') return '';
  const n = typeof v.gear === 'number' ? v.gear : '';
  switch (v.shift) { case 'P': return 'P'; case 'R': return 'R'; case 'M': return 'M' + v.mgear; case 'B': return 'B'; case 'S': return 'S' + n; case 'L': return 'L' + n; default: return v.dir === -1 ? 'R' : 'D' + n; }
}
function setShift(v, k) {
  if (!v || v.def.type === 'bicycle' || v.shift === k) { syncShifter(true); return false; }
  if (v.autoPark) { syncShifter(true); return false; }
  if ((k === 'P' || k === 'R') && v.speedKmh > 6) { UI.toast(`止まってから ${k} に入れてね`, 'bad', 'warn'); AU.sfx('error'); syncShifter(true); return false; }
  if (k !== 'P' && k !== 'R' && v.vf < -1.5) { UI.toast('うしろに動いているときは前のギアに入れられません', 'bad', 'warn'); AU.sfx('error'); syncShifter(true); return false; }
  if (k === 'M') { const fr = Math.max(0, v.vf) / v.vmaxNow; let g = 1; while (g < 6 && fr > Vehicle.GEARS[g] * 0.92) g++; v.mgear = g; }
  if (k !== 'D' && v.auto) { v.auto = null; v.blinker = ''; UI.toast('ギアを変えたので自動運転を切りました', '', 'nav'); }
  if (!['D', 'S', 'B'].includes(k)) v.cruise = 0;
  v.shift = k; v.dir = k === 'R' ? -1 : 1; v._forceR = k === 'R'; AU.sfx('click');
  if (k === 'M') UI.toast('マニュアル：となりの「＋ / －」をドラッグ（または タップ）してギアを変えます', '', 'gear');
  syncShifter(true); return true;
}
function mShift(v, d) {
  if (!v || v.shift !== 'M') return;
  const g = v.mgear + d; if (g < 1 || g > 6) { AU.sfx('error'); return; }
  if (d < 0 && Math.max(0, v.vf) > v.vmaxNow * Vehicle.GEARS[g] * 1.02) { UI.toast('スピードが速すぎて、そのギアには落とせません', 'bad', 'warn'); AU.sfx('error'); return; }
  v.mgear = g; AU.sfx('click'); syncShifter(true);
}
let shSync = '';
function syncShifter(force) {
  const v = curVeh; if (!v) return;
  const key = v.shift + v.mgear + (v.dir === -1 ? 'r' : '');
  if (!force && key === shSync) return; shSync = key;
  const gate = document.getElementById('shGate'); if (gate.classList.contains('drag')) return;
  const idx = L7.indexOf(v.shift === 'D' && v.dir === -1 ? 'R' : v.shift);
  gate.querySelectorAll('span').forEach((e, i) => e.classList.toggle('on', i === idx));
  gate.classList.toggle('P', v.shift === 'P');
  document.getElementById('shKnob').style.top = (6 + idx * 26) + 'px';
  document.getElementById('shMan').classList.toggle('hidden', v.shift !== 'M');
  document.getElementById('shMg').textContent = v.mgear;
}
{
  const gate = document.getElementById('shGate'), knob = document.getElementById('shKnob');
  let id = null;
  const idxAt = (e) => { const r = gate.getBoundingClientRect(); return Math.max(0, Math.min(6, Math.floor((e.clientY - r.top - 6) / 26))); };
  const move = (e) => { const r = gate.getBoundingClientRect(); knob.style.top = Math.max(6, Math.min(6 + 6 * 26, e.clientY - r.top - 13)) + 'px'; };
  gate.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; gate.setPointerCapture(id); gate.classList.add('drag'); move(e); });
  gate.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const up = (e) => { if (e.pointerId !== id) return; id = null; gate.classList.remove('drag'); const k = L7[idxAt(e)]; if (curVeh) setShift(curVeh, k); syncShifter(true); };
  gate.addEventListener('pointerup', up); gate.addEventListener('pointercancel', up);
  const man = document.getElementById('shMan'), mb = document.getElementById('shMg');
  let mid = null, y0 = 0, fired = 0, moved = false;
  man.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); mid = e.pointerId; man.setPointerCapture(mid); man.classList.add('drag'); y0 = e.clientY; fired = 0; moved = false; });
  man.addEventListener('pointermove', (e) => {
    if (e.pointerId !== mid) return; const dy = e.clientY - y0; if (Math.abs(dy) > 6) moved = true;
    mb.style.transform = `translateY(${Math.max(-40, Math.min(40, dy))}px)`;
    man.querySelector('.sh-up').classList.toggle('hit', dy < -24); man.querySelector('.sh-dn').classList.toggle('hit', dy > 24);
    if (!fired && dy < -26) { fired = -1; mShift(curVeh, 1); } else if (!fired && dy > 26) { fired = 1; mShift(curVeh, -1); }
    else if (fired && Math.abs(dy) < 10) fired = 0;   // まんなかに戻せば、もう一回変えられる
  });
  const mup = (e) => {
    if (e.pointerId !== mid) return; mid = null; man.classList.remove('drag'); mb.style.transform = ''; man.querySelectorAll('span').forEach(s => s.classList.remove('hit'));
    if (!moved) { const r = man.getBoundingClientRect(), y = e.clientY - r.top; if (y < r.height * 0.33) mShift(curVeh, 1); else if (y > r.height * 0.67) mShift(curVeh, -1); }
  };
  man.addEventListener('pointerup', mup); man.addEventListener('pointercancel', mup);
}
// ---------- 自動駐車：近くの駐車スペースを青く光らせて、タッチした所に止める ----------
let parkPick = null, navStalls = [];
function nearStalls(x, z, r) {
  const out = [], occ = (sx, sz) => { for (const o of vehicles.values()) if (o !== curVeh && Math.hypot(o.x - sx, o.z - sz) < 2) return true; return false; };
  const add = (key, sx, sz, hh, w, d) => { if (Math.hypot(sx - x, sz - z) > r || occ(sx, sz)) return; out.push({ key, x: sx, z: sz, h: hh, w, d }); };
  // 家の駐車場（5台ずつ）
  for (const id in G.HOUSE_LOTS) { const lot = G.HOUSE_LOTS[id]; if (!lot.lr || Math.abs(lot.x - x) > r + 60 || Math.abs(lot.z - z) > r + 60) continue; G.parkingSpots(id).forEach((p, k) => add(`h${id}:${k}`, p[0], p[1], p[2], G.PARK_W - 0.4, G.PARK_D - 0.6)); }
  for (const f of W.loadedFacilities()) {
    if (Math.abs(f.x - x) > r + 70 || Math.abs(f.z - z) > r + 70) continue;
    if (f.kind === 'coinpark') {   // コインパーキング（2列×6台）
      const c = Math.cos(f.rot), sn = Math.sin(f.rot);
      for (const row of [-1, 1]) for (let k = 0; k < 6; k++) { const lx = -f.w / 2 + 5 + k * 4, lz = row * (f.d / 2 - 3.2); add(`c${f.id}:${row}:${k}`, f.x + lx * c + lz * sn, f.z - lx * sn + lz * c, f.rot + (row > 0 ? 0 : Math.PI), 3.6, 5.2); }
      continue;
    }
    if (!f.box || f.kind === 'camp' || !f.face) continue;
    // 建物の横の駐車場
    const sl = G.shopSideLot(f); if (sl) sl.stalls.forEach((st, k) => add(`s${f.id}:${k}`, st[0], st[1], st[2], st[3], st[4] - 0.4));
    // お店の前の駐車場（白線のあいだ）
    const pk = G.shopFrontPk(f);
    if (!pk || Math.abs(pk[2] - pk[0]) < 7 && (f.face === 'E' || f.face === 'W') || Math.abs(pk[3] - pk[1]) < 7 && (f.face === 'S' || f.face === 'N') || Math.abs(pk[2] - pk[0]) <= 2 || Math.abs(pk[3] - pk[1]) <= 2) continue;
    if (f.face === 'S' || f.face === 'N') { for (let lx = pk[0] + 2, k = 0; lx + 2.6 < pk[2] - 1; lx += 2.6, k++) if (k % 2 === 0) add(`f${f.id}:${k}`, lx + 1.3, pk[1] + 3.75, f.face === 'S' ? 0 : Math.PI, 2.4, 4.4); }
    else { for (let lz = pk[1] + 2, k = 0; lz + 2.6 < pk[3] - 1; lz += 2.6, k++) if (k % 2 === 0) add(`f${f.id}:${k}`, pk[0] + 3.75, lz + 1.3, f.face === 'E' ? Math.PI / 2 : -Math.PI / 2, 2.4, 4.4); }
  }
  return out;
}
function startParkPick(v) {
  if (v.def.type === 'bicycle') return;
  if (v.autoPark) { v.autoPark = null; parkPick = null; v.vf = v.vx = v.vz = 0; UI.toast('自動駐車をやめました', '', 'parking'); return; }
  if (parkPick) { parkPick = null; UI.toast('自動駐車をやめました', '', 'parking'); return; }
  if (v.lvl === 'h' || (v.y || 0) > 0.5) { UI.toast('高速道路の上では使えません', 'bad', 'parking'); return; }
  if (v.speedKmh > 25) { UI.toast('時速25km以下にしてから使ってね', 'bad', 'parking'); return; }
  if (!S.settings.nav3d) { S.settings.nav3d = true; }
  parkPick = { t: 0 }; navDrawT = 0; AU.sfx('switch');
  if (cam.mode === 2) cam.mode = 0;
  UI.toast('ナビの3D画面で、青く光っている駐車スペースをタッチしてね', 'good', 'parking');
}
function beginAutoPark(v, st) {
  if (v.speedKmh > 25 || v.lvl === 'h') { UI.toast('ゆっくり走っているときに使えます', 'bad', 'parking'); return; }
  // 向き：いまの向きに近い方（真横のときは、前から入れる方）
  const fx = Math.sin(v.h), fz = Math.cos(v.h), dx = st.x - v.x, dz = st.z - v.z, dist = Math.hypot(dx, dz);
  const cands = [st.h, st.h + Math.PI].map(a => { const ex = Math.sin(a), ez = Math.cos(a); return { a, ex, ez, dot: ex * fx + ez * fz, toward: ex * dx + ez * dz }; });
  cands.sort((p, q) => (Math.abs(q.dot - p.dot) < 0.26 ? q.toward - p.toward : q.dot - p.dot));
  const E = cands[0], lz = dx * fx + dz * fz, rev = lz < 1.5 && E.toward < 0;
  const k = Math.max(2.5, dist * 0.45), sg = rev ? -1 : 1;
  const p0 = [v.x, v.z], p1 = [v.x + fx * k * sg, v.z + fz * k * sg], p2 = [st.x - E.ex * k * sg, st.z - E.ez * k * sg], p3 = [st.x, st.z];
  let len = 0, prev = p0; for (let i = 1; i <= 20; i++) { const q = bez(p0, p1, p2, p3, i / 20); len += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; }
  v.autoPark = { p0, p1, p2, p3, rev, hEnd: E.a, t: 0, dur: Math.max(2.5, Math.min(9, len / 2.6)), len };
  v.cruise = 0; v.auto = null; v.blinker = ''; parkPick = { sel: st.key }; AU.sfx('beep');
  UI.toast(rev ? 'バックで駐車します。ブレーキでやめられます' : '駐車スペースに入れます。ブレーキでやめられます', 'good', 'parking');
}
function bez(a, b, c, d, t) { const u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; }
function runAutoPark(v, dt) {
  const A = v.autoPark;
  if (input.brake > 0.5 || Math.abs(input.mx) > 0.6 || input.gas > 0.5) { v.autoPark = null; parkPick = null; v.vx = v.vz = v.vf = 0; UI.toast('自動駐車をやめました', '', 'parking'); return; }
  const t0 = A.t; A.t = Math.min(1, A.t + dt / A.dur);
  const e = (u) => u * u * (3 - 2 * u), u = e(A.t);
  const p = bez(A.p0, A.p1, A.p2, A.p3, u), q = bez(A.p0, A.p1, A.p2, A.p3, Math.min(1, u + 0.01)), q0 = bez(A.p0, A.p1, A.p2, A.p3, Math.max(0, u - 0.01));
  let hh = Math.atan2(q[0] - q0[0], q[1] - q0[1]); if (A.rev) hh += Math.PI;
  if (A.t >= 1) hh = A.hEnd;
  const sp = (e(A.t) - e(t0)) * A.len / Math.max(1e-4, dt) * (A.rev ? -1 : 1);
  v.scripted(p[0], p[1], hh, sp, dt);
  v.shift = A.rev ? 'R' : 'D';
  if (A.t >= 1) { v.place(A.p3[0], A.p3[1], A.hEnd); v.shift = 'P'; v.dir = 1; v.autoPark = null; parkPick = null; syncShifter(true); AU.sfx('bell'); UI.toast('駐車しました（ギアは P）', 'gold', 'parking'); }
}
// ナビ画面（3D）をタッチ → 駐車スペースを選ぶ
navCv.addEventListener('pointerdown', (e) => {
  if (!curVeh || !S.settings.nav3d || !navStalls.length) return;
  e.preventDefault(); e.stopPropagation();
  const r = navCv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 480, py = (e.clientY - r.top) / r.height * 300;
  let hit = navStalls.find(s => inPoly(px, py, s.sp));
  if (!hit) { let bd = 30; for (const s of navStalls) { const cx = s.sp.reduce((a, p) => a + p[0], 0) / s.sp.length, cy = s.sp.reduce((a, p) => a + p[1], 0) / s.sp.length, d = Math.hypot(cx - px, cy - py); if (d < bd) { bd = d; hit = s; } } }
  if (hit) beginAutoPark(curVeh, hit.st);
});
function W_loaded() { return W.loadedFacilities(); }
function updateNavUI(dt) {
  navDrawT -= dt; if (navDrawT > 0) return; navDrawT = S.settings.nav3d && curVeh ? 0.066 : 0.2;
  const card = document.getElementById('navCard'), carNav = document.getElementById('carNav');
  const fp = curVeh && cam.mode === 2;
  if (curVeh && curVeh.def.type !== 'bicycle') {
    card.classList.add('hidden');
    drawCarNav(curVeh.x, curVeh.z, curVeh.h);
    carNav.classList.toggle('hidden', !!fp);
    // 一人称：車内の画面（車体から少しはなして置く）
    if (navScreen.parent !== curVeh.model) { curVeh.model.add(navScreen); const dm = curVeh.model.userData.dims || {}; navScreen.position.set(0.11, (dm.H || 1.4) * 0.82 - 0.16, 0.95); navScreen.rotation.set(-0.12, Math.PI - 0.38, 0); navScreen.scale.setScalar(0.8); }
    navScreen.visible = !!fp;
    return;
  }
  carNav.classList.add('hidden'); navScreen.visible = false;
  if (!nav.target || sub !== 'walk') { card.classList.add('hidden'); return; }
  const t = nextTurn(nav.route, P.x, P.z), rem = nav.route ? remainOf(nav.route, P.x, P.z) : Math.hypot(nav.target[0] - P.x, nav.target[1] - P.z);
  card.classList.remove('hidden');
  card.innerHTML = (nav.hw ? '<span class="hwBadge">高速利用</span>' : '') + `<div class="nc-arrow">${icon(!t || t.dir === 'まっすぐ' ? 'up' : t.dir === '右' ? 'blinkR' : t.dir === '左' ? 'blinkL' : 'rotate', 30)}</div><div class="nc-tx"><b>${t ? fmtDist(t.dist) + (t.dir === 'まっすぐ' ? ' 道なり' : ` 先を${t.dir}`) : '目的地へ'}</b><small>${String(nav.label).replace(/[<>&]/g, '')}　のこり ${fmtDist(rem)}（歩いて約${Math.max(1, Math.round(rem / 80))}分）</small></div>`;
}

// ---------- 保存 ----------
function collectSave() {
  if (curVeh) curVeh.data.pos = { x: curVeh.x, z: curVeh.z, h: curVeh.h };
  if (interior.active) saveDevices();
  if (shopRoom.f) S.pos = { x: shopRoom.f.doorX, z: shopRoom.f.doorZ, h: P.h, mode: 'walk', house: null }; else S.pos = { x: P.x, z: P.z, h: P.h, mode: sub === 'drive' ? 'drive' : sub === 'interior' ? 'interior' : 'walk', house: interior.active ? interior.house : null };
  const c = GM.curCarObj(); S.carName = c ? GM.carDef(c).n : ''; S.homeName = GM.houseDef(S.home)?.n || ''; S.day = GM.dateOf().day;
  S.savedAt = Date.now();
  return S;
}
async function autosave(cloudToo = false) {
  lastAuto = gameT;
  const data = collectSave();
  SV.saveLocal(data); SV.cloud.dirty = true;
  if (SV.cloud.user) { const r = await SV.saveCloud(data, cloudToo === 'force'); if (r.ok && cloudToo) UI.toast('たいアカウントに保存しました', 'good', 'cloudup'); }
}
async function saveNow() {
  const data = collectSave(); SV.saveLocal(data);
  if (SV.cloud.user) { const r = await SV.saveCloud(data, true); UI.toast(r.ok ? 'たいアカウントに保存しました' : '保存できませんでした：' + r.reason, r.ok ? 'good' : 'bad', 'cloudup'); }
  else UI.toast('この端末に保存しました（たいアカウントでログインするとクラウドにも保存できます）', 'good', 'download');
}
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') { const data = collectSave(); SV.saveLocal(data); if (SV.cloud.user && Date.now() - SV.cloud.lastCloud > 60000) SV.saveCloud(data, true); } });

// ---------- 写真 ----------
function takePhoto(filter) {
  render();
  const src = renderer.domElement;
  const w = Math.min(1280, src.width), h = Math.round(src.height * w / src.width);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cx2 = c.getContext('2d'); if (filter) cx2.filter = filter; cx2.drawImage(src, 0, 0, w, h);
  const url = c.toDataURL('image/jpeg', 0.85);
  const d = GM.dateOf();
  SV.addPhoto(url, { place: G.areaName(P.x, P.z), date: `${d.mo}/${d.d} ${GM.fmtTime(d.h, d.mi)}` });
  AU.sfx('shutter'); GM.emit('photo');
  const anis = NT.photoAnimals(camera);
  const od = MY.checkPhoto(camera, { animals: anis.length, landmarks: D.stampSpots, cars: [...vehicles.values()], nearShop: !!nearbyFacility(P.x, P.z, 22) });
  if (od) setTimeout(() => UI.toast(`写真のおだい「${od.n}」クリア！ 1,500円`, 'gold', 'camera'), 600);
  for (const a of anis) UI.toast(a.first ? `生きもの図鑑に「${a.n}」が登録された！` : `${a.n}の写真をとった`, a.first ? 'gold' : '', 'paw');
  const f = document.getElementById('flash'); f.style.opacity = 0.9; setTimeout(() => f.style.opacity = 0, 80);
  return url;
}

// ---------- オンライン：同じ部屋のプレイヤーを表示 ----------
const remotes = new Map();
let myMsg = '', myMsgT = 0;
function updateRemotes(dt) {
  const room = SV.room;
  if (!room.code) { if (remotes.size) { for (const r of remotes.values()) scene.remove(r.g); remotes.clear(); } return; }
  // 自分の状態を送る（間隔は save.js で制限）
  const me = curVeh ? { x: curVeh.x, z: curVeh.z, h: curVeh.h } : { x: P.x, z: P.z, h: P.h };
  SV.pushState({ ...me, mode: sub === 'drive' ? 'drive' : sub === 'interior' ? 'interior' : 'walk', car: curVeh ? { type: curVeh.def.type, color: curVeh.data.color } : null, outfit: S.outfit, msg: myMsg, msgT: myMsgT });
  const now = Date.now();
  for (const [uid, p] of room.players) {
    let r = remotes.get(uid);
    const gone = now - (p.t || 0) > 60000 || p.mode === 'interior';
    if (gone) { if (r) { scene.remove(r.g); remotes.delete(uid); } continue; }
    const key = p.mode === 'drive' && p.car ? 'car:' + p.car.type + ':' + p.car.color : 'walk:' + JSON.stringify(p.outfit || {});
    if (!r || r.key !== key) {
      if (r) scene.remove(r.g);
      const g = p.mode === 'drive' && p.car ? buildCar(p.car.type, p.car.color, { simple: true }) : buildPlayer(p.outfit || {});
      const lb = labelSprite(p.name || 'フレンド', '#9effc8'); lb.position.y = p.mode === 'drive' ? 2.6 : 2.3; g.add(lb);
      scene.add(g);
      r = { g, key, x: p.x, z: p.z, h: p.h, lastMsgT: p.msgT || 0, walk: p.mode !== 'drive' };
      remotes.set(uid, r);
    }
    const ox = r.x, oz = r.z;
    r.x += (p.x - r.x) * Math.min(1, dt * 3); r.z += (p.z - r.z) * Math.min(1, dt * 3);
    let dh = p.h - r.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; r.h += dh * Math.min(1, dt * 5);
    r.g.position.set(r.x, 0, r.z); r.g.rotation.y = r.h;
    const sp = Math.hypot(r.x - ox, r.z - oz) / Math.max(dt, 0.001);
    if (r.walk) animateChar(r.g, sp, dt); else for (const w of r.g.userData.wheels || []) w.rotation.x += sp * dt / 0.3;
    if (p.msg && (p.msgT || 0) > r.lastMsgT) { r.lastMsgT = p.msgT; UI.toast(`${p.name}：${p.msg}`, 'good', 'chat'); }
  }
  for (const [uid, r] of remotes) if (!room.players.has(uid)) { scene.remove(r.g); remotes.delete(uid); }
}
addEventListener('pagehide', () => { if (SV.room.code) SV.leaveRoom(); });
// ---------- 新しいバージョンのお知らせ ----------
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function checkUpdate() {
  try {
    const t = await (await fetch('js/ui.js?t=' + Date.now(), { cache: 'no-store' })).text();
    const m = /APP_VERSION = '([\d.]+)'/.exec(t);
    if (m && newer(m[1], UI.APP_VERSION)) { const bar = document.getElementById('updateBar'); document.getElementById('updateVer').textContent = 'v.' + m[1]; bar.classList.remove('hidden'); }
  } catch {}
}
setTimeout(checkUpdate, 20000); setInterval(checkUpdate, 5 * 60 * 1000);
async function reloadGame() {
  try { if (mode === 'play') { const d = collectSave(); SV.saveLocal(d); if (SV.cloud.user) await SV.saveCloud(d, true); } } catch {}
  if (SV.room.code) await SV.leaveRoom();
  // ブラウザに残っている古いファイルを新しくしてから読み直す
  const files = ['index.html', 'css/style.css', ...['main', 'ui', 'game', 'data', 'worldgen', 'worldrender', 'models', 'vehicle', 'npc', 'input', 'interior', 'furniture', 'activities', 'jobs', 'mapdraw', 'save', 'audio', 'icons'].map(n => `js/${n}.js`)];
  try { await Promise.all(files.map(f => fetch(f, { cache: 'reload' }))); } catch {}
  location.reload();
}
document.getElementById('updateGo').onclick = () => reloadGame();
document.getElementById('updateLater').onclick = () => document.getElementById('updateBar').classList.add('hidden');

// ---------- UI に渡す API ----------
const api = {
  get S() { return S; }, get P() { return P; }, get sub() { return sub; }, get curVeh() { return curVeh; }, get vehicles() { return vehicles; }, get nav() { return nav; }, get job() { return job; }, get fps() { return fps; }, interior,
  toast: (...a) => UI.toast(...a),
  vibrate: (ms) => { if (S && S.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); },
  playerAnim: (a) => { P.anim = a; P.animT = 0.6; },
  startGame, toTitle, saveNow, autosave, applySettings, collectSave,
  enterCar: (uid) => { const v = vehicles.get(uid); if (v) enterCar(v); },
  callCar: (uid) => { callCar(uid); UI.toast('車を近くの道路に持ってきました', 'good', 'car'); },
  spawnOwnedCar, removeCar: (uid) => { const v = vehicles.get(uid); if (v) { scene.remove(v.model); vehicles.delete(uid); if (curVeh === v) { exitCar(); } } },
  refreshCar: (uid) => { const v = vehicles.get(uid); if (!v) return; const pos = { x: v.x, z: v.z, h: v.h }; scene.remove(v.model); vehicles.delete(uid); const c = S.cars.find(c => c.uid === uid); c.pos = pos; const nv = spawnOwnedCar(c); if (curVeh === v) { curVeh = nv; nv.label.visible = false; } },
  placeNewCar: (uid, fac) => { const c = S.cars.find(c => c.uid === uid); const fx = Math.sin(fac.rot), fz = Math.cos(fac.rot); c.pos = { x: fac.doorX + fx * 8 + Math.cos(fac.rot) * 6, z: fac.doorZ + fz * 8 - Math.sin(fac.rot) * 6, h: fac.rot + Math.PI / 2 }; spawnOwnedCar(c); S.curCar = uid; },
  enterHome, exitHome, sleep, fastForward, fade, enterShop, exitShop,
  rideCustom: (fn) => { if (curVeh) exitCar(); const go = () => fade(() => { if (fn()) { sub = 'ride'; player.visible = false; rideCam.yaw = 0; AU.sfx('bell'); } }); if (shopRoom.f) { exitShop(); setTimeout(go, 800); } else go(); },
  startDelivery, cancelDelivery,
  setNav, clearNav, applyFlash, openSecCam, reqMarks,
  takePhoto, rebuildHouseMarks,
  rebuildPlayer: () => { const vis = player.visible; const parent = player.parent; parent.remove(player); player = buildPlayer(S.outfit); parent.add(player); player.visible = vis; attachHands(true); },
  attachHands: () => attachHands(true),
  rebuildField: () => ACT.rebuildField(), plant: (tt, seed) => ACT.plant(tt, seed), chooseSeed: (tt) => UI.chooseSeed(tt),
  useDevice, saveDevices, applyState,
  setPaused: (p) => { paused = p; },
  visitFriend: (p) => visitFriend(p), warpTo,
  parkedCall: (uid) => { const p = S.parked && S.parked[uid]; if (!p) return; const fee = CI.parkFee(p); if (S.money < fee) { UI.toast('お金が足りません', 'bad', 'warn'); return false; } delete S.parked[uid]; GM.addMoney(-fee, 'コインパーキング'); callCar(uid); UI.toast(`パーキングから車をよびました（${GM.yen(fee)}）`, 'good', 'parking'); return true; },
  startLesson: (f) => startLesson(f),
  startObserve: (f) => P3.startObserve(f),
  // バス：待ってから乗る
  busGo: (from, to) => { const w = TR.nextBus(from); fade(() => { api.fastForward(w); UI.toast(`バスが来ました（${w}分待ちました）`, '', 'bus'); }); setTimeout(() => api.rideCustom(() => TR.rideBus(from, to, TR.buildBus(from.line.col))), 1300); },
  // タクシー：来るまで少し待って、目的地まで
  taxiGo: (tx, tz) => { const w = 2 + Math.floor(Math.random() * 4); if (curVeh) exitCar(); fade(() => { api.fastForward(w); UI.toast(`タクシーが来ました（${w}分）`, '', 'taxi'); }); setTimeout(() => api.rideCustom(() => TR.rideTaxi(P.x, P.z, tx, tz, TR.buildTaxi(), (fare, len) => UI.toast(`タクシー料金 ${GM.yen(fare)}（${(len / 1000).toFixed(1)}km）`, '', 'taxi'), (v) => UI.taxiMeter(v))), 1300); },
  navTarget: () => nav.target,
  // 食堂・カフェ：席にすわって食べる（空いている近くの席）
  eatIn: (id) => {
    if (!shopRoom.f || !shopRoom.seats || !shopRoom.seats.length) return false;
    const R = SHOP_ROOM, seats = shopRoom.seats.slice().sort((a, b) => Math.hypot(R.x + a[0] - P.x, R.z + a[1] - P.z) - Math.hypot(R.x + b[0] - P.x, R.z + b[1] - P.z));
    const seat = seats[Math.floor(Math.random() * Math.min(3, seats.length))], it = ITEMS[id];
    UI.closeAll();
    return P3.startEat(it.n, seat, () => { GM.eat(id); AU.sfx('eat'); UI.toast(`${it.n} ごちそうさまでした！`, 'good', 'food'); });
  },
  parkNear: (f) => { let v = null, bd = 45; for (const o of vehicles.values()) { if (o.def.type === 'bicycle' || (S.parked && S.parked[o.uid])) continue; const d = Math.hypot(o.x - f.doorX, o.z - f.doorZ); if (d < bd) { bd = d; v = o; } } if (!v) { UI.toast('近く（45m以内）にあずけられる車がありません', 'bad', 'parking'); return false; } parkCar(v, f); return true; },
  fireInfo: () => fire.on && { name: fire.on.f.name, x: fire.on.f.doorX, z: fire.on.f.doorZ, dist: Math.round(Math.hypot(fire.on.f.doorX - P.x, fire.on.f.doorZ - P.z)) },
  startFire: (force) => startFire(force), waitFire: (f) => waitFire(f), nowT: () => gameT,
  // 脱出アプリ：何かの中にいたら外に出る。出たら場所の名前を返す
  escapeInside: () => {
    if (shopRoom.f) { const n = shopRoom.f.name; exitShop(); return n || 'お店'; }
    if (sub === 'ride') { endRide(); return 'のりもの'; }
    if (interior.active) { exitHome(); return '家'; }
    if (MY.inScene()) { MY.leave(); return 'かくしスポット'; }
    if (curVeh && (curVeh.lvl !== 'g' || (curVeh.y || 0) > 0.5)) {
      // 高速道路の上：車ごと、すぐ下の道路へ（料金はなし）
      const v = curVeh; let best = null;
      for (let r = 0; r <= 120 && !best; r += 4) for (let a = 0; a < Math.max(1, r) && !best; a += 2) { const t = a / Math.max(1, r) * Math.PI * 2, qx = v.x + Math.cos(t) * r, qz = v.z + Math.sin(t) * r; if (G.roadAt(qx, qz)) best = [qx, qz]; }
      if (!best) best = [v.x, v.z];
      fade(() => { v.lvl = 'g'; v.y = 0; v.run = null; v.loop = null; v.ramp = null; v.icSet = null; v.auto = null; v.cruise = 0; v.place(best[0], best[1], v.h); v.vf = v.vx = v.vz = 0; finishHwNav(v); });
      return '高速道路';
    }
    return null;
  },
  escapeTo: (x, z) => {
    // 水の上や町の外ならいちばん近い陸へ。道路があればそこへ
    let best = null;
    for (let r = 0; r <= 80 && !best; r += 4) for (let a = 0; a < Math.max(1, r) && !best; a += 2) { const t = a / Math.max(1, r) * Math.PI * 2, qx = x + Math.cos(t) * r, qz = z + Math.sin(t) * r; if (G.inBounds(qx, qz) && !G.blockedWater(qx, qz) && G.roadAt(qx, qz)) best = [qx, qz]; }
    if (!best && G.inBounds(x, z) && !G.blockedWater(x, z)) best = [x, z];
    if (!best) { UI.toast('そこには行けません（海や川の上です）', 'bad', 'warn'); return false; }
    warpTo(best[0], best[1], '脱出先', 0); return true;
  },
  setNav: (x, z, label, hw) => setNav(x, z, label, hw), navExit: () => nav.hw && nav.hw.exit,
  navDisp: () => navDisp(),
  teleport: (x, z) => { if (curVeh) exitCar(); if (interior.active) exitHome(); if (shopRoom.f) { P3.quit(); shopRoom.f = null; shopRoom.g.visible = false; shopLights(false); } P.x = x; P.z = z; hideAllNPC(); },
  rebuildWorld: () => W.rebuildAll(),
  summonCar: startSummon, resetCar, flashCar, reload: reloadGame, checkUpdate,
  sendMsg: (t) => { myMsg = t; myMsgT = Date.now(); SV.room.lastW = 0; },
  get remotes() { return remotes; },
  setCarWindow: (uid, open) => { const v = vehicles.get(uid); if (v && v.model.userData.glassMat) { v.model.userData.glassMat.opacity = open ? 0.12 : 0.92; } },
  setPedMood,
  // プラグイン（ブロック）から使う操作
  plug: {
    warpTo: (x, z, l, f) => warpTo(x, z, l, f), clearNav: () => clearNav(), fastForward: (m) => fastForward(m),
    isFP: () => !!cam.fp, toggleFP: () => toggleFP(), exitCar: () => { if (curVeh) exitCar(); },
    enterNearest: () => { if (curVeh) return; let best = null, bd = 40; for (const o of vehicles.values()) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < bd) { bd = d; best = o; } } if (best) enterCar(best); else UI.toast('近くに自分の車がありません', 'bad', 'car'); },
    setShift: (k) => curVeh && setShift(curVeh, k), toggleAuto: () => curVeh && toggleAuto(curVeh), park: () => curVeh && startParkPick(curVeh),
    press: (k) => press(k), refuel: () => { if (curVeh && curVeh.def.fuel) curVeh.data.fuel = curVeh.def.fuel; },
  },
};
window.__game = { api, GM, G, W, UI, get S() { return S; }, P, cam, camera, scene, renderer, THREE, shopRoom, SHOP_ROOM, chase, nearStalls, beginAutoPark, setShift, navCv, get curVeh() { return curVeh; }, get gameT() { return gameT; } };
initEditButtons(); initSecCamUI();
boot().catch(e => { console.error(e); document.getElementById('loadText').textContent = 'エラーが発生しました：' + e.message; });
