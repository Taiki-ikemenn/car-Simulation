// 家の中：部屋づくり・家電の動き・家具の配置
import * as THREE from 'three';
import { buildFurniture, FURN_BY_ID, POWER } from './furniture.js';
import { canvasTex } from './models.js';
import { partitionsOf } from './houselayout.js';

export const interior = { scene: null, active: false, house: null, items: [], lights: [], w: 6, d: 6, roomTemp: 22, ghost: null, editSel: null, parts: [], winTex: {}, eye: 1.5 };
let mainLight, ambient, hemi, roomGroup, windowMats = [];

const FLOORS = {
  tent: () => canvasTex(256, 256, (g) => { g.fillStyle = '#5a6b3a'; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); } }),
  wood: (c1 = '#b98a5a', c2 = '#a87a4a') => canvasTex(512, 512, (g) => { for (let y = 0; y < 512; y += 32) for (let x = (y / 32 % 2) * 64 - 64; x < 512; x += 128) { g.fillStyle = Math.random() < 0.5 ? c1 : c2; g.fillRect(x, y, 128, 32); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.strokeRect(x, y, 128, 32); for (let k = 0; k < 4; k++) { g.strokeStyle = 'rgba(60,30,10,0.12)'; g.beginPath(); g.moveTo(x, y + 6 + k * 7); g.bezierCurveTo(x + 40, y + 2 + k * 7, x + 80, y + 12 + k * 7, x + 128, y + 6 + k * 7); g.stroke(); } } }),
  tatami: () => canvasTex(512, 512, (g) => { g.fillStyle = '#c8c48a'; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 512; k += 3) { g.strokeStyle = `rgba(90,100,40,${0.12 + Math.random() * 0.08})`; g.beginPath(); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); } g.fillStyle = '#3a4a2a'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 251, 512, 10); g.fillRect(0, 0, 10, 512); g.fillRect(251, 0, 10, 512); }),
  marble: () => canvasTex(512, 512, (g) => { g.fillStyle = '#eceae6'; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 30; k++) { g.strokeStyle = `rgba(120,120,130,${Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (Math.random() - 0.5) * 120; y += (Math.random() - 0.3) * 90; g.lineTo(x, y); } g.stroke(); } g.strokeStyle = 'rgba(0,0,0,0.15)'; for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); } }),
};
const ROOM_STYLE = {
  tent: { floor: 'tent', wall: 0xff9f2d, h: 2.0, tent: true },
  apt: { floor: 'wood', wall: 0xf4f0e8, h: 2.5 },
  kominka: { floor: 'tatami', wall: 0xe8dcc0, h: 2.6, wa: true },
  cottage: { floor: 'wood', wall: 0xd8b890, h: 2.8, wood: true },
  mansion: { floor: 'wood', wall: 0xf2f2ee, h: 2.6 },
  house: { floor: 'wood', wall: 0xf6f2ea, h: 2.6 },
  tower: { floor: 'marble', wall: 0xeeeeee, h: 3.0, glass: true },
  villa: { floor: 'marble', wall: 0xfaf6ee, h: 3.4, glass: true },
};

export function initInterior() {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x101014);
  ambient = new THREE.AmbientLight(0xffffff, 0.25); s.add(ambient);
  hemi = new THREE.HemisphereLight(0xdfefff, 0x6a5a4a, 0.4); s.add(hemi);
  mainLight = new THREE.PointLight(0xfff2dc, 0, 18, 1.4); s.add(mainLight);
  interior.scene = s;
}
// 窓の外の景色
function windowTex(glass) {
  return canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7ab4ec'); gr.addColorStop(1, '#dff0ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (glass) for (let k = 0; k < 40; k++) { const bw = 10 + Math.random() * 30, bh = 30 + Math.random() * 150; g.fillStyle = `rgba(${90 + Math.random() * 40},${110 + Math.random() * 40},${140 + Math.random() * 40},0.9)`; g.fillRect(Math.random() * w, h - bh, bw, bh); }
    else { g.fillStyle = '#6aa84f'; g.fillRect(0, h * 0.7, w, h * 0.3); for (let k = 0; k < 8; k++) { g.fillStyle = '#3f7a35'; g.beginPath(); g.arc(Math.random() * w, h * 0.7, 20 + Math.random() * 25, 0, 7); g.fill(); } }
  });
}
export function buildRoom(houseId, kind, placements, devState) {
  const st = ROOM_STYLE[kind] || ROOM_STYLE.apt;
  if (roomGroup) { interior.scene.remove(roomGroup); roomGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  roomGroup = new THREE.Group(); interior.scene.add(roomGroup);
  interior.lights.forEach(l => interior.scene.remove(l)); interior.lights = [];
  const [w, d] = interior.size;
  interior.w = w; interior.d = d; interior.h = st.h; interior.kind = kind; interior.house = houseId;
  const floorT = FLOORS[st.floor](); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(w / 2.5, d / 2.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: floorT, roughness: st.floor === 'marble' ? 0.25 : 0.7 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; roomGroup.add(floor);
  windowMats = [];
  if (st.tent) {
    const shape = new THREE.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(0, st.h); shape.lineTo(w / 2, 0); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }); geo.translate(0, 0, -d / 2);
    const tm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: st.wall, side: THREE.BackSide, roughness: 0.95 }));
    roomGroup.add(tm);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), new THREE.MeshStandardMaterial({ color: 0x2a2a20 })); door.position.set(0, 0.7, d / 2 - 0.01); door.rotation.y = Math.PI; roomGroup.add(door);
  } else {
    const wallM = new THREE.MeshStandardMaterial({ color: st.wall, roughness: 0.9 });
    const walls = [[0, -d / 2, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d]];
    for (const [x, z, r, len] of walls) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, st.h), wallM); m.position.set(x, st.h / 2, z); m.rotation.y = r; m.receiveShadow = true; roomGroup.add(m);
      const bb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.02), new THREE.MeshStandardMaterial({ color: st.wa ? 0x5a3a24 : 0xffffff })); bb.position.set(x, 0.04, z); bb.rotation.y = r; bb.translateZ(0.01); roomGroup.add(bb);
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: st.wood ? 0xb88a5a : 0xfafafa, roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = st.h; roomGroup.add(ceil);
    if (st.wa) for (let k = -w / 2; k <= w / 2; k += 1.8) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, d), new THREE.MeshStandardMaterial({ color: 0x5a3a24 })); b.position.set(k, st.h - 0.06, 0); roomGroup.add(b); }
    // 窓（外の本当の景色が見える。壁から少しはなして置く）
    interior.windows = [];
    const glass = !!st.glass, eye = interior.eye = 1.5;
    const ww = glass ? 2.4 : 1.4, wh = glass ? st.h * 0.78 : 1.15, wy = glass ? 0.25 + wh / 2 : 1.45;
    const partsAt = partitionsOf(kind, w, d);
    // 壁ごとに、仕切り・ドアをよけた空いている区間
    const freeOf = (side, len) => {
      const cut = [];
      for (const q of partsAt) {
        if ((side === 'B' && q.z0 < -d / 2 + 0.2) || (side === 'F' && q.z1 > d / 2 - 0.2)) cut.push([q.x0 - 0.2, q.x1 + 0.2]);
        if ((side === 'L' && q.x0 < -w / 2 + 0.2) || (side === 'R' && q.x1 > w / 2 - 0.2)) cut.push([q.z0 - 0.2, q.z1 + 0.2]);
      }
      if (side === 'L') cut.push([d / 2 - 2.6, d / 2]);
      cut.sort((p, q) => p[0] - q[0]);
      const out = []; let cur = -len / 2 + 0.45;
      for (const [c0, c1] of cut) { if (c0 > cur) out.push([cur, Math.min(c0, len / 2 - 0.45)]); cur = Math.max(cur, c1); }
      if (cur < len / 2 - 0.45) out.push([cur, len / 2 - 0.45]);
      return out;
    };
    const frameM = new THREE.MeshStandardMaterial({ color: st.wa ? 0x5a3a24 : glass ? 0x2a2d32 : 0xf4f4f2, roughness: 0.5 });
    const sides = { B: { len: w, dist: d / 2 }, F: { len: w, dist: d / 2 }, L: { len: d, dist: w / 2 }, R: { len: d, dist: w / 2 } };
    for (const side of ['B', 'F', 'L', 'R']) {
      const { len, dist } = sides[side];
      const tanH = (len / 2) / dist, tanV = Math.max(eye, st.h - eye) / dist;
      interior.windows.push({ side, tanH, tanV });
      const spots = [];
      for (const [i0, i1] of freeOf(side, len)) {
        const L = i1 - i0; if (L < ww + 0.3) continue;
        const n = Math.max(1, Math.floor((L + 0.8) / (ww + (glass ? 0.5 : 1.4))));
        for (let k = 0; k < n; k++) spots.push(i0 + L * (k + 0.5) / n);
      }
      for (const along of spots) {
        // カメラの右方向での位置
        const a = side === 'B' ? along : side === 'F' ? -along : side === 'L' ? -along : along;
        const geo = new THREE.PlaneGeometry(ww, wh), uv = geo.attributes.uv, pos = geo.attributes.position;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (a + pos.getX(i)) / (2 * tanH * dist), 0.5 + (wy + pos.getY(i) - eye) / (2 * tanV * dist));
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: interior.winTex[side] || null, toneMapped: false });
        const win = new THREE.Mesh(geo, mat); win.userData.winSide = side;
        const g = new THREE.Group(); g.add(win);
        const off = 0.06;
        if (side === 'B') { g.position.set(along, wy, -d / 2 + off); g.rotation.y = 0; }
        else if (side === 'F') { g.position.set(along, wy, d / 2 - off); g.rotation.y = Math.PI; }
        else if (side === 'L') { g.position.set(-w / 2 + off, wy, along); g.rotation.y = Math.PI / 2; }
        else { g.position.set(w / 2 - off, wy, along); g.rotation.y = -Math.PI / 2; }
        // わく・まどの桟・まどの下の台
        const fb = (fw, fh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.06), frameM); m.position.set(x, y, 0.02); g.add(m); };
        fb(ww + 0.12, 0.06, 0, wh / 2 + 0.03); fb(ww + 0.12, 0.06, 0, -wh / 2 - 0.03); fb(0.06, wh, -ww / 2 - 0.03, 0); fb(0.06, wh, ww / 2 + 0.03, 0);
        if (!glass) { fb(0.04, wh, 0, 0); const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.2, 0.04, 0.16), frameM); sill.position.set(0, -wh / 2 - 0.05, 0.07); g.add(sill); }
        if (st.wa) for (let sx = -2; sx <= 2; sx++) fb(0.025, wh, sx * ww / 5, 0);
        roomGroup.add(g); windowMats.push(mat);
      }
    }
    // ドア
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.05), new THREE.MeshStandardMaterial({ color: st.wa ? 0x6b4a2e : 0x8a6a4a, roughness: 0.6 }));
    door.position.set(-w / 2 + 0.03, 1.0, d / 2 - 1.2); door.rotation.y = Math.PI / 2; roomGroup.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd4b056, metalness: 1, roughness: 0.3 })); knob.position.set(-w / 2 + 0.07, 1.0, d / 2 - 0.85); roomGroup.add(knob);
    // スイッチ
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.08), new THREE.MeshStandardMaterial({ color: 0xffffff })); sw.position.set(-w / 2 + 0.01, 1.2, d / 2 - 1.9); roomGroup.add(sw);
  }
  // 仕切りの壁（大きい家）
  interior.parts = st.tent ? [] : partitionsOf(kind, w, d);
  if (interior.parts.length) {
    const pm = new THREE.MeshStandardMaterial({ color: st.wall, roughness: 0.9 }), fm = new THREE.MeshStandardMaterial({ color: 0xf0e8d0, roughness: 0.95 }), wd = new THREE.MeshStandardMaterial({ color: 0x5a3a24 });
    for (const q of interior.parts) {
      const pw = q.x1 - q.x0, pd = q.z1 - q.z0, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(pw, st.h, pd), q.wa ? fm : pm); m.position.set(cx, st.h / 2, cz); m.castShadow = m.receiveShadow = true; roomGroup.add(m);
      const bb = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.02, 0.08, pd + 0.02), new THREE.MeshStandardMaterial({ color: st.wa ? 0x5a3a24 : 0xffffff })); bb.position.set(cx, 0.04, cz); roomGroup.add(bb);
      if (q.wa) { const top = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.03, 0.1, pd + 0.03), wd); top.position.set(cx, 1.85, cz); roomGroup.add(top); }
    }
  }
  // 家具
  interior.items = [];
  placements.forEach((p, i) => addItem(p, devState[i] || {}));
  mainLight.position.set(0, st.h - 0.15, 0);
  interior.mainSwitch = { x: st.tent ? 0 : -w / 2 + 0.5, z: st.tent ? d / 2 - 0.6 : d / 2 - 1.9 };
  interior.door = { x: st.tent ? 0 : -w / 2 + 0.5, z: st.tent ? d / 2 - 0.5 : d / 2 - 1.2 };
}
export function addItem(p, state = {}) {
  const def = FURN_BY_ID[p.id]; if (!def) return null;
  const m = buildFurniture(def);
  m.position.set(p.x, 0, p.z); m.rotation.y = p.r || 0;
  roomGroup.add(m);
  const it = { p, def, m, state, t: Math.random() * 10 };
  if (def.act === 'light') {
    const L = new THREE.PointLight(0xffd9a0, 0, 6, 1.6); m.add(L); L.position.set(0, def.cat === 'pendant' ? def.h - 1.1 : def.h * 0.8, 0); it.light = L;
  }
  if (def.act === 'tv' || def.act === 'pc') { const sc = m.getObjectByProperty ? findUD(m, 'screen') : null; if (sc) { it.screen = sc; it.screenTex = tvTex(); sc.material = new THREE.MeshBasicMaterial({ map: it.screenTex.tex, color: 0x050505 }); } }
  interior.items.push(it);
  applyState(it);
  return it;
}
function findUD(root, key) { let r = null; root.traverse(o => { if (!r && o.userData[key]) r = o; }); return r; }
function findAllUD(root, key) { const a = []; root.traverse(o => { if (o.userData[key]) a.push(o); }); return a; }
// テレビ・パソコン画面（キャンバスで番組っぽい映像）
function tvTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 72; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  let ch = 0;
  return { tex, draw(t, channel) {
    ch = channel;
    const pals = [['#3a8ad8', '#fff', '#ffd23a'], ['#2a9a5a', '#e8f8e0', '#ff7a2a'], ['#d84a6a', '#fff', '#3a2a5a'], ['#222', '#3affd0', '#ff3a6a']];
    const p = pals[ch % pals.length];
    g.fillStyle = p[0]; g.fillRect(0, 0, 128, 72);
    g.fillStyle = p[1];
    if (ch % 4 === 0) { g.beginPath(); g.arc(64 + Math.sin(t) * 30, 36 + Math.cos(t * 1.3) * 12, 12, 0, 7); g.fill(); g.fillRect(0, 60, 128, 12); g.fillStyle = p[2]; g.font = 'bold 9px sans-serif'; g.fillText('ニュース 天気は晴れ', 4, 69); }
    else if (ch % 4 === 1) { for (let k = 0; k < 6; k++) { g.fillRect((k * 30 + t * 40) % 150 - 20, 40 + Math.sin(t * 3 + k) * 6, 14, 20); } g.fillStyle = p[2]; g.beginPath(); g.arc(100, 15, 9, 0, 7); g.fill(); }
    else if (ch % 4 === 2) { g.fillStyle = p[1]; g.font = 'bold 16px sans-serif'; g.fillText('たのしい料理', 14, 30 + Math.sin(t * 2) * 3); g.fillStyle = p[2]; g.fillRect(20, 44, 88 * ((t * 0.3) % 1), 6); }
    else { for (let k = 0; k < 20; k++) { g.fillStyle = k % 2 ? p[1] : p[2]; g.fillRect((k * 13 + t * 60) % 128, (k * 7) % 72, 4, 4); } }
    tex.needsUpdate = true;
  } };
}
export function applyState(it) {
  const s = it.state, m = it.m, a = it.def.act;
  if (a === 'light') { const on = !!s.on; it.light.intensity = on ? 3.2 : 0; findAllUD(m, 'bulb').forEach(b => b.material.emissiveIntensity = on ? 2 : 0); findAllUD(m, 'lampShade').forEach(b => b.material.emissiveIntensity = on ? 0.7 : 0); }
  if (a === 'tv' || a === 'pc') { if (it.screen) it.screen.material.color.setHex(s.on ? 0xffffff : 0x050505); }
  if (a === 'ac') { findAllUD(m, 'led').forEach(b => b.material.emissiveIntensity = s.on ? 1.5 : 0); }
  if (a === 'washer') { findAllUD(m, 'led').forEach(b => b.material.emissiveIntensity = s.run ? 1.5 : 0); }
  if (a === 'heater' || a === 'kotatsu') findAllUD(m, 'heat').forEach(b => { b.material.emissiveIntensity = s.on ? 1.6 : 0; if (a === 'kotatsu') { b.material.opacity = s.on ? 0.9 : 0; b.material.transparent = true; } });
  if (a === 'cook') findAllUD(m, 'flame').forEach(b => b.material.opacity = s.on ? 0.9 : 0);
  if (a === 'bath') { const w = findUD(m, 'water'); if (w) { w.material.opacity = s.full ? 0.75 : 0; w.material.transparent = true; } }
  if (a === 'aquarium') findAllUD(m, 'bulb').forEach(b => b.material.emissiveIntensity = s.on !== false ? 1 : 0);
}
// 家電のアニメーション
export function animateInterior(dt, gameHour, outsideBright) {
  for (const it of interior.items) {
    const s = it.state; it.t += dt;
    switch (it.def.act) {
      case 'fan': if (s.on) { const b = findUD(it.m, 'blades'); if (b) b.rotation.z += dt * 25; const h = findUD(it.m, 'fanHead'); if (h) h.rotation.y = Math.sin(it.t * 0.6) * 0.7; } break;
      case 'washer': if (s.run) { const d = findUD(it.m, 'drum'); if (d) d.rotation.z += dt * 9; it.m.position.x = it.p.x + Math.sin(it.t * 40) * 0.004; } break;
      case 'ac': { const f = findUD(it.m, 'flap'); if (f) f.rotation.x += ((s.on ? 0.9 : 0) - f.rotation.x) * dt * 2; break; }
      case 'tv': case 'pc': if (s.on && it.screenTex) { it._tt = (it._tt || 0) + dt; if (it._tt > 0.08) { it._tt = 0; it.screenTex.draw(it.t, s.ch || 0); } } break;
      case 'aquarium': { const f = findUD(it.m, 'fish'); if (f) f.children.forEach((c, k) => { c.position.x = Math.sin(it.t * (0.5 + k * 0.1) + k) * it.def.w * 0.35; c.rotation.y = Math.cos(it.t * (0.5 + k * 0.1) + k) > 0 ? 0 : Math.PI; }); break; }
      case 'music': if (s.on) findAllUD(it.m, 'cone').forEach((c, k) => c.scale.setScalar(1 + Math.abs(Math.sin(it.t * 9 + k)) * 0.25)); break;
      case 'clock': { const hh = findUD(it.m, 'hourHand'), mh = findUD(it.m, 'minHand'); if (hh) hh.rotation.z = -((gameHour % 12) / 12) * Math.PI * 2; if (mh) mh.rotation.z = -((gameHour % 1)) * Math.PI * 2; break; }
      case 'cook': if (s.on) findAllUD(it.m, 'flame').forEach(f => f.scale.setScalar(0.9 + Math.random() * 0.2)); break;
    }
  }
  // 窓から入る光（昼夜）
  hemi.intensity = 0.15 + outsideBright * 0.75;
  ambient.intensity = 0.12 + outsideBright * 0.2;
  mainLight.intensity = interior.mainOn ? 14 : 0;
}
export function setMainLight(on) { interior.mainOn = on; }
// 近くの使えるもの
export function nearestInteract(px, pz, fx, fz) {
  let best = null, bd = 1.9;
  for (const it of interior.items) {
    if (!it.def.act) continue;
    const dx = it.m.position.x - px, dz = it.m.position.z - pz;
    const r = Math.max(it.def.w, it.def.d) / 2;
    const d = Math.max(0, Math.hypot(dx, dz) - r);
    if (d < bd) { bd = d; best = it; }
  }
  return best;
}
// 部屋の当たり判定
export function roomCollide(x, z, r = 0.3) {
  const w = interior.w, d = interior.d;
  const lim = interior.kind === 'tent' ? 0.25 : 0;
  x = Math.max(-w / 2 + r + lim, Math.min(w / 2 - r - lim, x));
  z = Math.max(-d / 2 + r, Math.min(d / 2 - r, z));
  for (const q of interior.parts || []) {
    const px = Math.max(q.x0, Math.min(x, q.x1)), pz = Math.max(q.z0, Math.min(z, q.z1)), dx = x - px, dz = z - pz, dd = Math.hypot(dx, dz);
    if (dd < r) { if (dd > 1e-4) { x = px + dx / dd * r; z = pz + dz / dd * r; } else { x += r; } }
  }
  for (const it of interior.items) {
    const def = it.def; if (def.h < 0.05 || def.cat === 'pendant' || def.cat === 'ac' || def.cat === 'clock' || def.cat === 'painting' || def.cat === 'futon' || def.id === 'sp_sleepingbag') continue;
    const rot = Math.abs(Math.sin(it.m.rotation.y)) > 0.5;
    const hw = (rot ? def.d : def.w) / 2, hd = (rot ? def.w : def.d) / 2;
    const cx = it.m.position.x, cz = it.m.position.z;
    const px = Math.max(cx - hw, Math.min(x, cx + hw)), pz = Math.max(cz - hd, Math.min(z, cz + hd));
    const dx = x - px, dz = z - pz, dd = Math.hypot(dx, dz);
    if (dd < r && dd > 1e-4) { x = px + dx / dd * r; z = pz + dz / dd * r; }
  }
  return [x, z];
}
// 配置モード
export function setGhost(def) {
  if (interior.ghost) { roomGroup.remove(interior.ghost); interior.ghost = null; }
  if (!def) return;
  const g = buildFurniture(def);
  g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; o.castShadow = false; } });
  interior.ghost = g; g.userData.def = def; roomGroup.add(g);
}
export function removeItem(it) {
  roomGroup.remove(it.m);
  interior.items.splice(interior.items.indexOf(it), 1);
}
export function deviceList() { return interior.items.filter(it => it.def.act && POWER[it.def.act] !== undefined || ['washer', 'bath', 'ac', 'light', 'tv'].includes(it.def.act)); }
