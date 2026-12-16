// 高速道路の料金所：ICの入口・出口（一般・ETC・サービスの3レーン）と、本線料金所（一般・ETC）
// バーが閉まっているレーン・ブースの島は通れない
import * as THREE from 'three';
import * as G from './worldgen.js';

const KN = { gen: '一般', etc: 'ETC', svc: 'サービス' }, KC = { gen: '#1e8a4a', etc: '#7a3ac8', svc: '#e8802a' };
let scene = null;
export const groups = [];       // { id, kind:'in'|'out'|'main', run, s, tdir, y, pc, lanes:[{k, p, id}], ref, ic }
const bars = new Map();          // id -> { a: 0..1, open: bool, until, done }
const built = new Map();         // group id -> THREE.Group

export function init(sc) {
  scene = sc;
  G.HW_RAMPS.forEach((rp, i) => {
    const lanes = G.GATE_KINDS.map((k, n) => ({ k, p: G.rampLaneP(rp, n), id: `r${i}:${n}` }));
    groups.push({ id: `r${i}`, kind: rp.kind, run: rp.run, s: G.rampGateS(rp), tdir: rp.dir, y: G.HW_Y * 0.2, pc: G.HW_RUNS[rp.run].c + rp.o, lanes, ref: rp, ic: rp.ic });
  });
  G.HW_TOLLS.forEach((t, i) => {
    for (const d of [1, -1]) {
      const lanes = [0, 1].map(n => ({ k: n ? 'etc' : 'gen', p: G.tollLaneP(t, d, n), id: `t${i}:${d}:${n}` }));
      groups.push({ id: `t${i}:${d}`, kind: 'main', run: t.run, s: t.s, tdir: d, y: G.runY(t.run, t.s), pc: (lanes[0].p + lanes[1].p) / 2, lanes, ref: t });
    }
  });
}
export function isOpen(id) { const b = bars.get(id); return !!(b && b.open && b.a > 0.85); }
export function openBar(id, sec = 14) { const b = bars.get(id) || { a: 0 }; b.open = true; b.until = performance.now() / 1000 + sec; bars.set(id, b); }
const sp = (g, x, z) => G.HW_RUNS[g.run].vert ? [z, x] : [x, z];   // (s, p)

// ---------- 見た目 ----------
const texCache = {};
function labelTex(k) {
  if (texCache[k]) return texCache[k];
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = KC[k]; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(6, 6, 244, 84);
  g.fillStyle = '#fff'; g.font = `bold ${k === 'svc' ? 44 : 56}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(KN[k], 128, 50);
  return texCache[k] = new THREE.CanvasTexture(c);
}
const MATS = {};
const M = (c, o = {}) => { const k = c + JSON.stringify(o); return MATS[k] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }); };
function build(g) {
  const r = G.HW_RUNS[g.run], ls = r.vert ? g.tdir : -g.tdir, h = r.vert ? (g.tdir > 0 ? 0 : Math.PI) : (g.tdir > 0 ? Math.PI / 2 : -Math.PI / 2);
  const grp = new THREE.Group(); const [x, z] = r.vert ? [g.pc, g.s] : [g.s, g.pc]; grp.position.set(x, g.y, z); grp.rotation.y = h;
  const lx = (p) => ls * (p - g.pc);
  const xs = g.lanes.map(l => lx(l.p)), W = G.GATE_LANE_W, half = W / 2;
  const edges = [...new Set([...xs.map(v => v - half), ...xs.map(v => v + half)].map(v => Math.round(v * 10) / 10))];
  const box = (w, hh, d, m, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.set(px, py, pz); grp.add(o); return o; };
  const minX = Math.min(...edges), maxX = Math.max(...edges);
  // 屋根と柱
  box(maxX - minX + 1.6, 0.5, 7, M(0xeeeeea), (minX + maxX) / 2, 5.6, 0);
  box(maxX - minX + 1.6, 0.18, 0.3, M(0x1e3a5a), (minX + maxX) / 2, 5.25, -3.5);
  // 島とブース
  const lamps = [];
  for (const e of edges) {
    box(0.9, 0.25, 9, M(0xd8d6ce), e, 0.12, 0);
    box(0.22, 5.4, 0.22, M(0xcfcdc6), e, 2.8, 2.6);
    if (e > minX && e < maxX) { box(0.8, 2.3, 1.6, M(0xf2efe6), e, 1.4, 1.2); box(0.82, 0.12, 1.62, M(0x2a6ad8), e, 2.6, 1.2); }
  }
  // レーンの看板・ランプ・バー
  const bm = [M(0xf8d018, { emissive: 0xf8d018, emissiveIntensity: 0.15 }), M(0x161616)];
  g.lanes.forEach((l, n) => {
    const cx = xs[n];
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshBasicMaterial({ map: labelTex(l.k) })); pl.position.set(cx, 4.7, -3.52); pl.rotation.y = Math.PI; grp.add(pl);
    const lamp = box(0.28, 0.28, 0.1, M(0x2a2a2a, { emissive: 0xff2a1a, emissiveIntensity: 2 }), cx + half - 0.2, 1.6, -0.5); lamps.push(lamp);
    const piv = new THREE.Group(); piv.position.set(cx + half - 0.15, 1.0, -0.2); grp.add(piv);
    for (let k = 0; k < 6; k++) { const seg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.12), bm[k % 2]); seg.position.set(-0.25 - k * 0.45, 0, 0); piv.add(seg); }
    l._piv = piv; l._lamp = lamp;
  });
  // 本線料金所・ICの名前
  scene.add(grp); return grp;
}

// ---------- 毎フレーム ----------
let warnT = 0;
export function update(dt, o) {
  const now = performance.now() / 1000, { px, pz } = o;
  // 近くの料金所だけ作る
  for (const g of groups) {
    const r = G.HW_RUNS[g.run], [x, z] = r.vert ? [g.pc, g.s] : [g.s, g.pc], d = Math.hypot(x - px, z - pz);
    if (d < 320 && !built.has(g.id)) built.set(g.id, build(g));
    else if (d > 380 && built.has(g.id)) { const m = built.get(g.id); scene.remove(m); built.delete(g.id); g.lanes.forEach(l => { l._piv = l._lamp = null; }); }
  }
  // 本線料金所：まちの車が来たらバーを開ける
  for (const c of o.hwCars) {
    if (!c.active) continue;
    for (const g of groups) {
      if (g.kind !== 'main' || g.run !== c.ri || g.tdir !== c.dir || !built.has(g.id)) continue;
      const ds = (c.s - g.s) * g.tdir; if (ds < -40 || ds > 8) continue;
      const cp = G.HW_RUNS[g.run].vert ? c.x : c.z;
      for (const l of g.lanes) if (Math.abs(cp - l.p) < 1.6) openBar(l.id, 3);
    }
  }
  // プレイヤーの車
  const v = o.v;
  if (v && v.def.type !== 'bicycle') {
    for (const g of groups) {
      if (Math.abs((v.y || 0) - g.y) > 3) continue;
      const r = G.HW_RUNS[g.run], [s, p] = sp(g, v.x, v.z);
      if (Math.abs(s - g.s) > 40 || Math.abs(p - g.pc) > (g.kind === 'main' ? 3.25 : 4.6)) continue;
      const ds = (s - g.s) * g.tdir, half = v.len / 2, lane = g.lanes.find(l => Math.abs(p - l.p) < 1.35);
      const fwd = (r.vert ? Math.cos(v.h) : Math.sin(v.h)) * g.tdir > 0;   // 進む向きに向いているか
      const spd = Math.abs(v.vf) * 3.6;
      // 手前で、レーンに入っている
      if (lane && ds < -0.5 && ds > -24 && fwd) {
        const b = bars.get(lane.id);
        if (lane.k === 'etc') { if (o.etc) { if (!b || !b.open) openBar(lane.id); } else if (now - warnT > 4) { warnT = now; o.toast('ETCカードが入っていません。一般レーンかサービスレーンへ', 'bad', 'warn'); } }
        else if (spd < 5 && ds > -11 && !(b && b.open)) {
          if (lane.k === 'gen') { o.onGate(g, lane, () => openBar(lane.id)); }
          else if (!(b && b.asked)) { bars.set(lane.id, { a: b ? b.a : 0, asked: true }); o.onService(g, lane, () => openBar(lane.id)); }
        }
      }
      if (!fwd && ds > 0 && ds < 18 && now - warnT > 4 && Math.abs(p - g.pc) < 5) { warnT = now; o.toast('逆走です！この向きには進めません', 'bad', 'warn'); }
      // バーをこえた（ETCはここで料金）
      const prev = v._tg?.[g.id];
      if (lane && prev != null && prev < 0 && ds >= 0 && isOpen(lane.id)) { if (lane.k === 'etc') o.onGate(g, lane, null); const b = bars.get(lane.id); b.until = now + 1.5; b.asked = false; }
      // バーが閉まっている・ブースの島 → 通れない
      if (Math.abs(ds) < half + 0.3 && (!lane || !isOpen(lane.id))) {
        const back = ds < 0 || (prev != null && prev < 0) ? -(half + 0.32) : (half + 0.32);
        const ns = g.s + back * g.tdir;
        if (r.vert) v.z = ns; else v.x = ns;
        v.vx = 0; v.vz = 0; v.vf = 0; v.model.position.set(v.x, v.y || 0, v.z);
      }
      (v._tg ||= {})[g.id] = ds;
    }
  }
  // バーのうごき
  for (const g of groups) {
    if (!built.has(g.id)) continue;
    for (const l of g.lanes) {
      const b = bars.get(l.id);
      if (b && b.open && now > b.until) b.open = false;
      const tgt = b && b.open ? 1 : 0, a = b ? b.a : 0, na = a + Math.sign(tgt - a) * Math.min(Math.abs(tgt - a), dt * 1.6);
      if (b) b.a = na; else if (na) bars.set(l.id, { a: na });
      if (l._piv) l._piv.rotation.z = -na * 1.4;
      if (l._lamp) l._lamp.material = M(0x2a2a2a, { emissive: na > 0.85 ? 0x2aff6a : 0xff2a1a, emissiveIntensity: 2 });
    }
  }
}
export { KN as LANE_NAMES };
