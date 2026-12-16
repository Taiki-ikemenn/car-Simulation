// テスラ風の3Dナビ：まわりの道路・車線・車・人・信号（色つき）・経路・駐車スペースを、白黒の立体で描く
import * as G from './worldgen.js';
import { signalPhase } from './worldrender.js';

const { L, P } = G;
const CAM = { back: 13, h: 7.5, a: 0.36 };
const SIGCOL = { g: '#22ff88', y: '#ffb000', r: '#ff2a1a' };

// 描画のための投影器をつくる
function makeCam(x, z, h, W, H, zoom) {
  const sh = Math.sin(h), ch = Math.cos(h), ca = Math.cos(CAM.a), sa = Math.sin(CAM.a);
  const back = CAM.back * zoom, ht = CAM.h * zoom;
  const f = W * 0.62, cx = W / 2, cy = H * 0.55;
  // 世界 → カメラ（px=右, py=上, pz=前）
  const toCam = (wx, wy, wz) => { const dx = wx - x, dz = wz - z; const lz = dx * sh + dz * ch, lx = -dx * ch + dz * sh; return [lx, wy - ht, lz + back]; };
  const depth = (c) => -c[1] * sa + c[2] * ca;
  const proj = (c) => { const d = -c[1] * sa + c[2] * ca, u = c[1] * ca + c[2] * sa; return [cx + c[0] / d * f, cy - u / d * f, d]; };
  const camW = [x - sh * back, ht, z - ch * back];
  return { toCam, depth, proj, f, camW, sh, ch };
}
// 近すぎる所を切りとって（ニアクリップ）画面の多角形にする
function clipProj(C, pts, near = 0.8) {
  const cs = pts.map(p => C.toCam(p[0], p[1] || 0, p[2] ?? p[1]));
  const out = [];
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i], b = cs[(i + 1) % cs.length], da = C.depth(a), db = C.depth(b);
    if (da >= near) out.push(a);
    if ((da >= near) !== (db >= near)) { const t = (near - da) / (db - da); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
  }
  return out.map(c => C.proj(c));
}
// 地面の四角形（x,z の4点）
function groundPoly(g, C, pts, fill, stroke, lw) {
  const sp = clipProj(C, pts.map(p => [p[0], 0, p[1]]));
  if (sp.length < 3) return null;
  g.beginPath(); g.moveTo(sp[0][0], sp[0][1]); for (let i = 1; i < sp.length; i++) g.lineTo(sp[i][0], sp[i][1]); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
  return sp;
}
function groundLine(g, C, x0, z0, x1, z1, wWorld, col) {
  const a = C.toCam(x0, 0, z0), b = C.toCam(x1, 0, z1); let da = C.depth(a), db = C.depth(b);
  if (da < 0.8 && db < 0.8) return;
  let A = a, B = b;
  if (da < 0.8) { const t = (0.8 - da) / (db - da); A = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; da = 0.8; }
  if (db < 0.8) { const t = (0.8 - db) / (da - db); B = [b[0] + (A[0] - b[0]) * t, b[1] + (A[1] - b[1]) * t, b[2] + (A[2] - b[2]) * t]; db = 0.8; }
  const pa = C.proj(A), pb = C.proj(B);
  g.strokeStyle = col; g.lineWidth = Math.max(0.7, wWorld * C.f / ((pa[2] + pb[2]) / 2)); g.beginPath(); g.moveTo(pa[0], pa[1]); g.lineTo(pb[0], pb[1]); g.stroke();
}
// 点線（世界の長さで区切る）
function dashLine(g, C, x0, z0, x1, z1, w, col, dash = 4, gap = 6) {
  const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.5) return; const ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  for (let s = 0; s < len; s += dash + gap) { const e = Math.min(len, s + dash); groundLine(g, C, x0 + ux * s, z0 + uz * s, x0 + ux * e, z0 + uz * e, w, col); }
}
// 箱（車など）を描く
function drawBox(g, C, b) {
  const { x, z, h, l, w, ht, y = 0 } = b, s = Math.sin(h), c = Math.cos(h);
  const fwd = [s, c], rt = [c, -s];
  const corner = (fl, rl, up) => [x + fwd[0] * fl + rt[0] * rl, y + up, z + fwd[1] * fl + rt[1] * rl];
  const hl = l / 2, hw = w / 2;
  const faces = [
    { p: [corner(hl, hw, 0), corner(hl, -hw, 0), corner(hl, -hw, ht), corner(hl, hw, ht)], n: [fwd[0], 0, fwd[1]], col: b.front },
    { p: [corner(-hl, -hw, 0), corner(-hl, hw, 0), corner(-hl, hw, ht), corner(-hl, -hw, ht)], n: [-fwd[0], 0, -fwd[1]], col: b.front },
    { p: [corner(-hl, hw, 0), corner(hl, hw, 0), corner(hl, hw, ht), corner(-hl, hw, ht)], n: [rt[0], 0, rt[1]], col: b.side },
    { p: [corner(hl, -hw, 0), corner(-hl, -hw, 0), corner(-hl, -hw, ht), corner(hl, -hw, ht)], n: [-rt[0], 0, -rt[1]], col: b.side },
  ];
  const cw = C.camW;
  for (const F of faces) {
    const m = F.p.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]);
    if ((m[0] - cw[0]) * F.n[0] + (m[2] - cw[2]) * F.n[2] >= 0) continue;
    poly3(g, C, F.p, F.col, b.edge);
  }
  // 屋根（車らしく少し小さく）
  const k = b.cabin ?? 0.62;
  poly3(g, C, [corner(hl * 0.9, hw * 0.95, ht), corner(hl * 0.9, -hw * 0.95, ht), corner(-hl * 0.95, -hw * 0.95, ht), corner(-hl * 0.95, hw * 0.95, ht)], b.top, b.edge);
  if (b.roof) poly3(g, C, [corner(hl * k * 0.5, hw * 0.8, ht + 0.02), corner(hl * k * 0.5, -hw * 0.8, ht + 0.02), corner(-hl * k, -hw * 0.8, ht + 0.02), corner(-hl * k, hw * 0.8, ht + 0.02)], b.roof, null);
}
function poly3(g, C, pts, fill, edge) {
  const sp = clipProj(C, pts); if (sp.length < 3) return;
  g.beginPath(); g.moveTo(sp[0][0], sp[0][1]); for (let i = 1; i < sp.length; i++) g.lineTo(sp[i][0], sp[i][1]); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = 0.8; g.stroke(); }
}
function pt3(C, x, y, z) { const c = C.toCam(x, y, z); return C.depth(c) < 1 ? null : C.proj(c); }

// メイン：g に W×H で描く。o = { x, z, h, high, cars, peds, route, stalls, t, rail, crossClosed, speed, gear }
export function drawNav3D(g, W, H, o) {
  const zoom = o.speed > 22 ? 1.35 : o.speed > 12 ? 1.15 : 1;
  const C = makeCam(o.x, o.z, o.h, W, H, zoom);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#050607'); sky.addColorStop(0.5, '#0d0e11'); sky.addColorStop(1, '#17181c');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const R = 230 * zoom, x = o.x, z = o.z, fx = Math.sin(o.h), fz = Math.cos(o.h);
  const ahead = (px, pz, m = 0) => (px - x) * fx + (pz - z) * fz > -30 - m && Math.hypot(px - x, pz - z) < R + m;
  const bi0 = G.blockOf(x - R), bi1 = G.blockOf(x + R), bj0 = G.blockOf(z - R), bj1 = G.blockOf(z + R);
  const ROAD = '#3c3e44', WALK = '#25272b', LINE = '#e6e8ec';
  if (o.high) {
    // 高速道路の上：高速の道路だけ
    for (const r of G.HW_RUNS) {
      const a = Math.max(r.a, (r.vert ? z : x) - R), b = Math.min(r.b, (r.vert ? z : x) + R); if (a >= b) continue;
      if (Math.abs((r.vert ? x : z) - r.c) > R) continue;
      const hw = G.HW_HALF, q = (p, s) => r.vert ? [r.c + p, s] : [s, r.c + p];
      groundPoly(g, C, [q(-hw, a), q(hw, a), q(hw, b), q(-hw, b)], ROAD);
      for (const p of [-hw + 0.4, hw - 0.4]) { const A = q(p, a), B = q(p, b); groundLine(g, C, A[0], A[1], B[0], B[1], 0.18, LINE); }
      for (const p of [-0.2, 0.2]) { const A = q(p, a), B = q(p, b); groundLine(g, C, A[0], A[1], B[0], B[1], 0.14, '#cfd2d6'); }
      for (const p of [-hw / 2, hw / 2]) { const A = q(p, a - (a % 10)), B = q(p, b); dashLine(g, C, A[0], A[1], B[0], B[1], 0.14, LINE, 6, 9); }
    }
  } else {
    // 地面の道路：歩道 → 車道
    const segs = [];
    for (let i = bi0; i <= bi1 + 1; i++) for (let bj = bj0; bj <= bj1; bj++) { const k = G.vRoad(i, bj); if (k) segs.push([true, i, bj, k]); }
    for (let j = bj0; j <= bj1 + 1; j++) for (let bi = bi0; bi <= bi1; bi++) { const k = G.hRoad(j, bi); if (k) segs.push([false, j, bi, k]); }
    const vis = segs.filter(([v, line, b]) => { const mx = v ? L(line) : L(b) + 50, mz = v ? L(b) + 50 : L(line); return ahead(mx, mz, 60); });
    const rect = (v, c, a, b, half) => v ? [[c - half, a], [c + half, a], [c + half, b], [c - half, b]] : [[a, c - half], [a, c + half], [b, c + half], [b, c - half]];
    for (const [v, line, b, k] of vis) { const c = L(line), half = G.ROAD_HALF[k]; groundPoly(g, C, rect(v, c, L(b) - half, L(b + 1) + half, half), WALK); }
    for (const [v, line, b, k] of vis) { const c = L(line), hc = G.ROAD_HALF[k] - G.WALK_W[k]; groundPoly(g, C, rect(v, c, L(b) - hc, L(b + 1) + hc, hc), ROAD); }
    // 車線
    for (const [v, line, b, k] of vis) {
      const c = L(line), hc = G.ROAD_HALF[k] - G.WALK_W[k];
      const n0 = v ? G.nodeHalf(line, b) : G.nodeHalf(b, line), n1 = v ? G.nodeHalf(line, b + 1) : G.nodeHalf(b + 1, line);
      const a = L(b) + n0 + 1, e = L(b + 1) - n1 - 1; if (e <= a) continue;
      const ln = (p, w, col, dash) => { const A = v ? [c + p, a] : [a, c + p], B = v ? [c + p, e] : [e, c + p]; if (dash) dashLine(g, C, A[0], A[1], B[0], B[1], w, col, 4, 6); else groundLine(g, C, A[0], A[1], B[0], B[1], w, col); };
      ln(-hc + 0.25, 0.15, LINE); ln(hc - 0.25, 0.15, LINE);
      if (k === 3) { ln(-0.25, 0.15, LINE); ln(0.25, 0.15, LINE); ln(-3.35, 0.13, LINE, true); ln(3.35, 0.13, LINE, true); }
      else if (k === 2) ln(0, 0.15, LINE);
    }
    // 止まる線（信号・止まれの交差点）
    const ni0 = Math.round((x - R + G.HALF) / P), ni1 = Math.round((x + R + G.HALF) / P), nj0 = Math.round((z - R + G.HALF) / P), nj1 = Math.round((z + R + G.HALF) / P);
    const ph = signalPhase(o.t), axisV = Math.abs(fz) >= Math.abs(fx);
    const sigs = [];
    for (let i = ni0; i <= ni1; i++) for (let j = nj0; j <= nj1; j++) {
      const ctrl = G.nodeCtrl(i, j); if (!ctrl) continue;
      const nx = L(i), nz = L(j); if (!ahead(nx, nz, 20)) continue;
      const nh = G.nodeHalf(i, j);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = G.armK(i, j, dx, dz); if (!k) continue;
        if (ctrl === 1 && G.stopAxis(i, j) !== (dx ? 'h' : 'v')) continue;
        const hin = Math.atan2(-dx, -dz), lx = Math.cos(hin), lz = -Math.sin(hin), hc = G.ROAD_HALF[k] - G.WALK_W[k];
        const sx = nx + dx * (nh + 1.2), sz = nz + dz * (nh + 1.2);
        groundLine(g, C, sx, sz, sx + lx * hc, sz + lz * hc, 0.45, '#f4f4f4');
      }
      // こちらに向いている信号（向こう側の左上）
      if (ctrl === 2) {
        const dir = axisV ? [0, Math.sign(fz) || 1] : [Math.sign(fx) || 1, 0];
        const hin = Math.atan2(dir[0], dir[1]), lx = Math.cos(hin), lz = -Math.sin(hin);
        if ((nx - x) * dir[0] + (nz - z) * dir[1] < -nh) continue;
        const k = G.armK(i, j, -dir[0], -dir[1]) || 2, hc = G.ROAD_HALF[k] - G.WALK_W[k];
        const bx = nx + dir[0] * (nh + 1) + lx * (G.ROAD_HALF[k] + 0.3), bz = nz + dir[1] * (nh + 1) + lz * (G.ROAD_HALF[k] + 0.3);
        const hx = nx + dir[0] * (nh + 1) + lx * hc * 0.45, hz = nz + dir[1] * (nh + 1) + lz * hc * 0.45;
        sigs.push({ kind: 'sig', x: hx, z: hz, bx, bz, st: axisV ? ph.ns : ph.ew, side: [lx, lz] });
      } else if (ctrl === 1 && G.stopAxis(i, j) === (axisV ? 'v' : 'h')) {
        const dir = axisV ? [0, Math.sign(fz) || 1] : [Math.sign(fx) || 1, 0], hin = Math.atan2(dir[0], dir[1]), lx = Math.cos(hin), lz = -Math.sin(hin);
        const k = G.armK(i, j, -dir[0], -dir[1]) || 1;
        sigs.push({ kind: 'stop', x: nx - dir[0] * (nh + 1.5) + lx * (G.ROAD_HALF[k] + 0.2), z: nz - dir[1] * (nh + 1.5) + lz * (G.ROAD_HALF[k] + 0.2) });
      }
    }
    o._sigs = sigs;
  }
  // 線路と踏切
  const objs = [...(o._sigs || [])];
  if (!o.high && G.RAIL.pts.length) {
    const RP = G.RAIL.pts;
    for (let i = 1; i < RP.length; i++) {
      const a = RP[i - 1], b = RP[i]; if (Math.abs(a[0] - x) > R && Math.abs(b[0] - x) > R || Math.abs(a[1] - z) > R && Math.abs(b[1] - z) > R) continue;
      if (!ahead((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 40) || (a[2] || 0) > 2) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, px = -dz / l * 0.75, pz = dx / l * 0.75;
      for (const s of [-1, 1]) groundLine(g, C, a[0] + px * s, a[1] + pz * s, b[0] + px * s, b[1] + pz * s, 0.12, '#9aa0a8');
    }
    for (const cr of G.RAIL.cross) if (Math.abs(cr.x - x) < R && Math.abs(cr.z - z) < R && ahead(cr.x, cr.z, 10)) objs.push({ kind: 'cross', x: cr.x, z: cr.z, cr, closed: o.crossClosed(cr) });
    for (const head of G.trainHeads(o.t)) for (let k = 0; k < 4; k++) {
      const s = head - 9 - k * 19; if (s < 0 || s > G.RAIL.len) continue; const p = G.railAt(s); if (Math.abs(p.x - x) > R || Math.abs(p.z - z) > R || p.y > 2 || !ahead(p.x, p.z, 20)) continue;
      const a = G.railAt(s + 6), b = G.railAt(s - 6); objs.push({ kind: 'car', x: p.x, z: p.z, h: Math.atan2(a.x - b.x, a.z - b.z), l: 18, w: 2.9, ht: 3.6, train: true });
    }
  }
  // 経路（自分の車線にずらした白い帯）
  if (o.route && o.route.length > 1) {
    const r = o.route; let bs = 0, bd = 1e9;
    for (let i = 0; i < r.length - 1; i++) { const ax = r[i][0], az = r[i][1], dx = r[i + 1][0] - ax, dz = r[i + 1][1] - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; bs = i; } }
    const pts = [[x, z], ...r.slice(bs + 1)];
    g.save(); g.globalAlpha = 0.5;
    let used = 0;
    for (let i = 0; i < pts.length - 1 && used < R * 1.6; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.5) continue; used += l;
      const k = G.roadAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), off = o.high ? 0 : (k === 3 ? 3.4 : k === 2 ? 2.3 : 1.8), lx = dz / l, lz = -dx / l;   // 左（左側通行）
      const ux = dx / l, uz = dz / l, ext = 1.2;
      const A = [a[0] + lx * off - ux * (i ? ext : 0), a[1] + lz * off - uz * (i ? ext : 0)], B = [b[0] + lx * off + ux * ext, b[1] + lz * off + uz * ext];
      groundPoly(g, C, [[A[0] - lx * 1.2, A[1] - lz * 1.2], [A[0] + lx * 1.2, A[1] + lz * 1.2], [B[0] + lx * 1.2, B[1] + lz * 1.2], [B[0] - lx * 1.2, B[1] - lz * 1.2]], '#ffffff');
    }
    g.restore();
  }
  // 駐車スペース（青く光る）
  const stallPolys = [];
  if (o.stalls && o.stalls.length) {
    const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 260);
    g.save(); g.shadowColor = '#3a9aff'; g.shadowBlur = 10 + pulse * 8;
    for (const st of o.stalls) {
      const s = Math.sin(st.h), c = Math.cos(st.h), hl = st.d / 2, hw = st.w / 2;
      const q = (a, b) => [st.x + s * a + c * b, st.z + c * a - s * b];
      const sp = groundPoly(g, C, [q(hl, hw), q(hl, -hw), q(-hl, -hw), q(-hl, hw)], `rgba(42,140,255,${0.18 + pulse * 0.18})`, st.sel ? '#ffffff' : '#5ab4ff', st.sel ? 3 : 2);
      if (sp) stallPolys.push({ st, sp });
    }
    g.restore();
  }
  // 車・人・信号を、遠い順に
  for (const c of o.cars) if (ahead(c.x, c.z, 10)) objs.push({ kind: 'car', ...c });
  for (const p of o.peds || []) if (ahead(p.x, p.z) && Math.hypot(p.x - x, p.z - z) < 90) objs.push({ kind: 'ped', x: p.x, z: p.z });
  objs.push({ kind: 'car', x, z, h: o.h, l: o.self.l, w: o.self.w, ht: o.self.ht, me: true, y: 0 });
  for (const ob of objs) { const c = C.toCam(ob.x, 0, ob.z); ob.d = C.depth(c); }
  objs.sort((a, b) => b.d - a.d);
  const blink = Math.floor(performance.now() / 330) % 2;
  for (const ob of objs) {
    if (ob.d < 1.5 && !ob.me) continue;
    if (ob.kind === 'car') {
      const me = ob.me;
      drawBox(g, C, { x: ob.x, z: ob.z, h: ob.h, l: ob.l, w: ob.w, ht: ob.ht * (ob.train ? 1 : 0.72), y: ob.y || 0,
        top: me ? '#f6f7f8' : ob.train ? '#8a8e96' : '#b9bdc3', side: me ? '#c9ccd2' : ob.train ? '#5a5e66' : '#7a7e85', front: me ? '#dfe2e6' : ob.train ? '#6a6e76' : '#92969d', edge: me ? '#ffffff' : '#d8dade', roof: ob.train ? null : (me ? '#d0d4da' : '#9a9ea5'), cabin: 0.6 });
      if (ob.emerg && ob.on) {   // 緊急車両：赤（と青）のランプ
        const p = pt3(C, ob.x, ob.ht * 0.72 + 0.35, ob.z); if (p) { const r = Math.max(2, 0.5 * C.f / p[2]); g.fillStyle = blink ? '#ff2a2a' : (ob.emerg === 'police' ? '#2a6aff' : '#ff2a2a'); g.shadowColor = g.fillStyle; g.shadowBlur = 12; g.beginPath(); g.arc(p[0], p[1], r * (blink ? 1.3 : 1), 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; }
      }
    } else if (ob.kind === 'ped') {
      const a = pt3(C, ob.x, 0, ob.z), b = pt3(C, ob.x, 1.45, ob.z); if (!a || !b) continue; const s = Math.max(1, 0.32 * C.f / a[2]);
      g.strokeStyle = '#c9ccd2'; g.lineWidth = s; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      g.fillStyle = '#e8eaee'; g.beginPath(); g.arc(b[0], b[1] - s * 0.6, s * 0.75, 0, Math.PI * 2); g.fill();
    } else if (ob.kind === 'sig') {
      const base = pt3(C, ob.bx, 0, ob.bz), top = pt3(C, ob.bx, 5.6, ob.bz), hd = pt3(C, ob.x, 5.6, ob.z); if (!base || !top || !hd) continue;
      const s = C.f / hd[2];
      g.strokeStyle = '#6a6e76'; g.lineWidth = Math.max(1, 0.25 * s); g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(top[0], top[1]); g.lineTo(hd[0], hd[1]); g.stroke();
      const bw = 1.5 * s, bh = 0.55 * s; g.fillStyle = '#1c1d20'; g.strokeStyle = '#8a8e96'; g.lineWidth = 1; g.beginPath(); g.roundRect(hd[0] - bw / 2, hd[1] - bh / 2, bw, bh, bh * 0.3); g.fill(); g.stroke();
      ['g', 'y', 'r'].forEach((cc, k) => { const on = ob.st === cc, lx = hd[0] - bw / 2 + bw * (k + 0.5) / 3; g.fillStyle = on ? SIGCOL[cc] : '#3a3c40'; if (on) { g.shadowColor = SIGCOL[cc]; g.shadowBlur = 14; } g.beginPath(); g.arc(lx, hd[1], Math.max(1.2, bh * 0.33), 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; });
    } else if (ob.kind === 'stop') {
      const p = pt3(C, ob.x, 2.3, ob.z), b = pt3(C, ob.x, 0, ob.z); if (!p || !b) continue; const s = C.f / p[2];
      g.strokeStyle = '#8a8e96'; g.lineWidth = Math.max(1, 0.12 * s); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(p[0], p[1]); g.stroke();
      const r = 0.55 * s; g.fillStyle = '#e8302a'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * 0.12); g.beginPath(); g.moveTo(p[0] - r, p[1] - r * 0.7); g.lineTo(p[0] + r, p[1] - r * 0.7); g.lineTo(p[0], p[1] + r * 0.9); g.closePath(); g.fill(); g.stroke();
    } else if (ob.kind === 'cross') {
      const cr = ob.cr, hw = G.ROAD_HALF[cr.k] || 7, closed = ob.closed;
      for (const side of [-1, 1]) {
        // 道路の向き：vert=縦の道路。線路の手前 3.6m・道路の左はし
        const ra = (cr.vert ? 0 : Math.PI / 2) + (side < 0 ? Math.PI : 0), s = Math.sin(ra), c = Math.cos(ra);
        const loc = (lx, lz) => [cr.x + lx * c + lz * s, cr.z - lx * s + lz * c];
        const [px, pz] = loc(-hw + 0.6, -3.6), b = pt3(C, px, 0, pz), t = pt3(C, px, 3.0, pz); if (!b || !t) continue;
        const sc = C.f / t[2];
        g.strokeStyle = '#e8e8ea'; g.lineWidth = Math.max(1, 0.18 * sc); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(t[0], t[1]); g.stroke();
        // ×の看板
        g.strokeStyle = '#f2d020'; g.lineWidth = Math.max(1, 0.18 * sc); const xs = 0.5 * sc; g.beginPath(); g.moveTo(t[0] - xs, t[1] - xs * 0.5); g.lineTo(t[0] + xs, t[1] + xs * 0.5); g.moveTo(t[0] + xs, t[1] - xs * 0.5); g.lineTo(t[0] - xs, t[1] + xs * 0.5); g.stroke();
        // 赤いランプ（交互に点滅）
        const lp = pt3(C, px, 2.4, pz); if (lp) for (const k of [0, 1]) { const on = closed && (k === blink); g.fillStyle = on ? '#ff2a1a' : '#4a1a1a'; if (on) { g.shadowColor = '#ff2a1a'; g.shadowBlur = 14; } g.beginPath(); g.arc(lp[0] + (k ? 1 : -1) * 0.32 * sc, lp[1], Math.max(1.5, 0.16 * sc), 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; }
        // しゃだん棒（下りていると道をふさぐ。黄色と黒）
        const [ax, az] = loc(-hw + 0.9, -3.9), [ex, ez] = closed ? loc(0, -3.9) : loc(-hw + 0.9, -3.9);
        const a = pt3(C, ax, 1.0, az), e = closed ? pt3(C, ex, 1.0, ez) : pt3(C, ax, 1.0 + hw - 1, az);
        if (a && e) { g.lineWidth = Math.max(1, 0.14 * sc); g.setLineDash([Math.max(2, 0.5 * sc), Math.max(2, 0.5 * sc)]); g.strokeStyle = '#f2d020'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(e[0], e[1]); g.stroke(); g.setLineDash([]); }
      }
    }
  }
  // 左の PRNDSLBM 表示
  if (o.gear) {
    const list = ['P', 'R', 'D', 'S', 'L', 'B', 'M']; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    list.forEach((k, i) => { const y = 82 + i * 17, on = o.gear === k; g.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.28)'; if (on) { g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(6, y - 8, 22, 16); g.fillStyle = '#fff'; } g.fillText(k, 17, y); });
  }
  return stallPolys;
}
// 点が多角形の中か
export function inPoly(px, py, sp) { let inside = false; for (let i = 0, j = sp.length - 1; i < sp.length; j = i++) { const a = sp[i], b = sp[j]; if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1] + 1e-9) + a[0]) inside = !inside; } return inside; }
