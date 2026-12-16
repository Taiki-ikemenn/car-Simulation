// 地図の描画（ミニマップと全体マップで共通）＋ 道のりの探索（ナビ）
import * as G from './worldgen.js';
import { CHAINS } from './data.js';
import { jams } from './npc.js';
const { L, P, N } = G;

let base = null; // 全体の縮小画像（1ブロック = 6px）
const BS = 6;
export function baseMap() {
  if (base) return base;
  base = document.createElement('canvas'); base.width = N * BS; base.height = N * BS;
  const g = base.getContext('2d');
  for (let bj = 0; bj < N; bj++) for (let bi = 0; bi < N; bi++) { g.fillStyle = G.ZONE_COLORS[G.zoneAt(bi, bj)]; g.fillRect(bi * BS, bj * BS, BS, BS); }
  g.lineCap = 'square';
  for (const k of [1, 2, 3]) {
    g.strokeStyle = k === 3 ? '#ffe08a' : k === 2 ? '#ffffff' : '#e8dcc0'; g.lineWidth = k === 3 ? 2.6 : k === 2 ? 1.2 : 0.8;
    g.beginPath();
    for (let i = 0; i <= N; i++) for (let bj = 0; bj < N; bj++) if (G.vRoad(i, bj) === k) { g.moveTo(i * BS, bj * BS); g.lineTo(i * BS, (bj + 1) * BS); }
    for (let j = 0; j <= N; j++) for (let bi = 0; bi < N; bi++) if (G.hRoad(j, bi) === k) { g.moveTo(bi * BS, j * BS); g.lineTo((bi + 1) * BS, j * BS); }
    g.stroke();
  }
  return base;
}
export const SELL_NAMES = { fish: '魚', clam: '貝', bug: '虫', crop: '作物', forage: '森の幸', tool: '道具', clothes: '服', craft: '折り紙作品' };
export const KIND_COLOR = { jinja: '#c8302a', rentacar: '#2a9ad8', onsen: '#8a4a2a', takarakuji: '#e8b020', observ: '#3a7ad8', stadium: '#2a8a4a', golf: '#4aa84a', ski: '#5ab0e8', batting: '#d8602a', school: '#2a8a5a', coinpark: '#f2b01d', evcharge: '#1aa89a', laundry: '#3a9ad8', hellowork: '#2a6ab8', moving: '#e8742a', cleancenter: '#4a9a4a', mobile: '#6a4ad8', photostudio: '#c8783a', firestation: '#d8302a', kishodai: '#3a8ac8', hospital: '#2a8ad8', post: '#d8402a', bank: '#2a7a5a', library: '#7a5a4a', salon: '#d84a8a', koban: '#1a3a7a', cinema: '#5a3a8a', arcade: '#e8402a', karaoke: '#a83ad8', bowling: '#2a5ad8', aquarium: '#1a8ad8', zoo: '#6a8a3a', amusement: '#e84a8a', pool: '#2aa8c8', petshop: '#e8a020', florist: '#e86a9a', station: '#2a8a4a', airport: '#3a6ad8', ferry: '#1a6ad8', conv: '#2fae6a', super: '#5ab84c', home: '#ef7c10', tackle: '#1f8ad8', fishmarket: '#0a5aa8', farmstand: '#7aa83a', bugshop: '#9a6a4a', recycle: '#6a7a88', cloth: '#c83a8a', elec: '#e8b020', drug: '#8ac84a', book: '#7a5a4a', cafe: '#a07a5a', burger: '#e84a3a', diner: '#f08a2a', gas: '#e83a3a', dealer: '#4a5a6a', realty: '#1a9a8a', cityhall: '#5a6a7a', delivery: '#2a6ad8', sento: '#4a5ad8', hotel: '#6a4ad8', camp: '#5a9a3a', kiosk: '#a8a83a' };
export const KIND_NAMES = { jinja: '神社', rentacar: 'レンタカー', onsen: '温泉旅館', takarakuji: '宝くじ売り場', observ: '展望タワー', stadium: 'スタジアム', golf: 'ゴルフ練習場', ski: 'スキー場', batting: 'バッティングセンター', school: '自動車教習所', coinpark: 'コインパーキング', evcharge: 'EV充電', laundry: 'コインランドリー', hellowork: 'ハローワーク', moving: '引越センター', cleancenter: 'クリーンセンター', mobile: '携帯ショップ', photostudio: '写真館', firestation: '消防署', kishodai: '気象台', hospital: '病院', post: '郵便局', bank: '銀行', library: '図書館', salon: '美容院', koban: '交番', cinema: '映画館', arcade: 'ゲームセンター', karaoke: 'カラオケ', bowling: 'ボウリング', aquarium: '水族館', zoo: '動物園', amusement: '遊園地', pool: 'プール・ジム', petshop: 'ペットショップ', florist: '花屋', station: '駅', airport: '空港', ferry: 'フェリー', conv: 'コンビニ', super: 'スーパー', home: 'ホームセンター', tackle: '釣具店', fishmarket: '魚市場', farmstand: '直売所', bugshop: '昆虫ショップ', recycle: 'リサイクル', cloth: '服屋', elec: '家電', drug: 'ドラッグストア', book: '本屋', cafe: 'カフェ', burger: 'ファストフード', diner: '飲食店', gas: 'ガソリンスタンド', dealer: '車ディーラー', realty: '不動産', cityhall: '市役所', delivery: '配達の会社', sento: '銭湯', hotel: 'ホテル', camp: 'キャンプ場', kiosk: '売店' };

// ctx に (cx,cz) を中心、scale(px/m) で描く。rot=回転（ラジアン）
export function drawMap(ctx, cx, cz, scale, w, h, rot = 0, o = {}) {
  ctx.save();
  ctx.fillStyle = '#3f7fb8'; ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2); ctx.rotate(rot); ctx.scale(scale, scale); ctx.translate(-cx, -cz);
  const R = Math.hypot(w, h) / 2 / scale;
  const bi0 = Math.max(0, G.blockOf(cx - R)), bi1 = Math.min(N - 1, G.blockOf(cx + R)), bj0 = Math.max(0, G.blockOf(cz - R)), bj1 = Math.min(N - 1, G.blockOf(cz + R));
  if (scale < 0.07) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(baseMap(), -G.HALF, -G.HALF, N * P, N * P);
  } else {
    for (let bj = bj0; bj <= bj1; bj++) for (let bi = bi0; bi <= bi1; bi++) { ctx.fillStyle = G.ZONE_COLORS[G.zoneAt(bi, bj)]; ctx.fillRect(L(bi) - 0.5, L(bj) - 0.5, P + 1, P + 1); }
    // 建物の気配（施設）
    ctx.lineCap = 'butt';
    for (const k of [1, 2, 3]) {
      ctx.strokeStyle = k === 3 ? '#ffe08a' : k === 2 ? '#ffffff' : '#efe6d0';
      ctx.lineWidth = G.ROAD_HALF[k] * 2 * (scale > 0.5 ? 1 : 1.6);
      ctx.beginPath();
      for (let i = bi0; i <= bi1 + 1; i++) for (let bj = bj0; bj <= bj1; bj++) if (G.vRoad(i, bj) === k) { ctx.moveTo(L(i), L(bj) - (k === 3 ? G.ROAD_HALF[3] : 0)); ctx.lineTo(L(i), L(bj + 1) + (k === 3 ? G.ROAD_HALF[3] : 0)); }
      for (let j = bj0; j <= bj1 + 1; j++) for (let bi = bi0; bi <= bi1; bi++) if (G.hRoad(j, bi) === k) { ctx.moveTo(L(bi) - (k === 3 ? G.ROAD_HALF[3] : 0), L(j)); ctx.lineTo(L(bi + 1) + (k === 3 ? G.ROAD_HALF[3] : 0), L(j)); }
      ctx.stroke();
    }
  }
  // 施設
  if (o.facilities && scale > 0.035) {
    const r = Math.max(3, 4.5 / scale) * (scale > 0.25 ? 1.2 : 1);
    for (const f of o.facilities) {
      if (o.filter && !o.filter(f)) continue;
      ctx.fillStyle = KIND_COLOR[f.kind] || '#888'; ctx.beginPath(); ctx.arc(f.x, f.z, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.3; ctx.stroke();
      if (scale > 0.35 && o.labels) { ctx.save(); ctx.translate(f.x, f.z); ctx.rotate(-rot); ctx.scale(1 / scale, 1 / scale); ctx.fillStyle = '#111'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.strokeText(f.name, 0, -r * scale - 4); ctx.fillText(f.name, 0, -r * scale - 4); const sc = CHAINS[f.chain].sellCat; if (sc) { const t = '買取：' + sc.slice(0, 4).map(k => SELL_NAMES[k]).join('・'); ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#0a5a2a'; ctx.strokeText(t, 0, r * scale + 13); ctx.fillText(t, 0, r * scale + 13); } ctx.restore(); }
    }
  }
  // 目印（家・車・目的地）
  const mark = (x, z, col, shape = 'circle', size = 7, label = '') => {
    ctx.save(); ctx.translate(x, z); ctx.rotate(-rot); ctx.scale(1 / scale, 1 / scale);
    ctx.fillStyle = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (shape === 'house') { ctx.moveTo(0, -size * 1.3); ctx.lineTo(size * 1.1, -size * 0.2); ctx.lineTo(size * 0.8, size); ctx.lineTo(-size * 0.8, size); ctx.lineTo(-size * 1.1, -size * 0.2); ctx.closePath(); }
    else if (shape === 'pin') { ctx.arc(0, -size, size, Math.PI * 0.85, Math.PI * 0.15); ctx.lineTo(0, size * 0.6); ctx.closePath(); }
    else if (shape === 'square') ctx.rect(-size * 0.8, -size * 0.8, size * 1.6, size * 1.6);
    else ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    if (label) { ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3; ctx.strokeText(label, 0, size + 14); ctx.fillText(label, 0, size + 14); }
    ctx.restore();
  };
  // 電車の線路（グレーに白い点線）
  if (G.RAIL && G.RAIL.pts.length) { const R = G.RAIL.pts; for (const [w, c, dash] of [[Math.max(10, 3.4 / scale), '#5a5d66', null], [Math.max(4, 1.4 / scale), '#ffffff', [Math.max(16, 6 / scale), Math.max(16, 6 / scale)]]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(R[0][0], R[0][1]); for (let i = 1; i < R.length; i++) ctx.lineTo(R[i][0], R[i][1]); ctx.stroke(); } ctx.setLineDash([]); }
  // 踏切（黄色に黒の×）
  if (G.RAIL && G.RAIL.cross.length && scale > 0.22) {
    const R2 = Math.hypot(w, h) / 2 / scale, r = (scale > 0.6 ? 6 : 5) / scale;
    for (const c of G.RAIL.cross) {
      if (Math.abs(c.x - cx) > R2 || Math.abs(c.z - cz) > R2) continue;
      ctx.fillStyle = '#ffd21a'; ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = r * 0.28; ctx.beginPath(); ctx.arc(c.x, c.z, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const q = r * 0.55; ctx.beginPath(); ctx.moveTo(c.x - q, c.z - q); ctx.lineTo(c.x + q, c.z + q); ctx.moveTo(c.x + q, c.z - q); ctx.lineTo(c.x - q, c.z + q); ctx.stroke();
    }
  }
  // 高速道路
  ctx.lineCap = 'round';
  for (const [w, c] of [[Math.max(22, 6 / scale), '#0f5a32'], [Math.max(14, 3.6 / scale), '#2fbf7a']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (const r of G.HW_RUNS) { if (r.vert) { ctx.moveTo(r.c, r.a); ctx.lineTo(r.c, r.b); } else { ctx.moveTo(r.a, r.c); ctx.lineTo(r.b, r.c); } } ctx.stroke(); }
  // 渋滞（赤）
  if (o.jamT != null) for (const j of jams) {
    if (o.jamT > j.until) continue; const r = G.HW_RUNS[j.ri]; if (!r) continue;
    const off = Math.max(3, 2 / scale) * (r.vert ? j.dir : -j.dir), w = Math.max(9, 3.4 / scale);
    ctx.strokeStyle = '#ff2a2a'; ctx.lineWidth = w; ctx.beginPath();
    if (r.vert) { ctx.moveTo(r.c + off, j.s0); ctx.lineTo(r.c + off, j.s1); } else { ctx.moveTo(j.s0, r.c + off); ctx.lineTo(j.s1, r.c + off); }
    ctx.stroke();
  }
  ctx.fillStyle = '#fff'; for (const ic of G.HW_ICS) { ctx.beginPath(); ctx.arc(ic.x, ic.z, Math.max(12, 4 / scale), 0, Math.PI * 2); ctx.fill(); }
  // ルート
  if (o.route && o.route.length > 1) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(9, 7 / scale); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(o.route[0][0], o.route[0][1]); for (const p of o.route) ctx.lineTo(p[0], p[1]); ctx.stroke();
    ctx.strokeStyle = '#2a8aff'; ctx.lineWidth = Math.max(5, 4 / scale); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(o.route[0][0], o.route[0][1]); for (const p of o.route) ctx.lineTo(p[0], p[1]); ctx.stroke();
  }
  for (const m of o.marks || []) mark(...m);
  ctx.restore();
}

// ---------- A* で道のりを探す ----------
const KSPD = [0, 0.7, 1, 1.6];
export function findRoute(sx, sz, tx, tz) {
  const near = (x, z) => {
    let best = null, bd = 1e9; const ci = Math.round((x + G.HALF) / P), cj = Math.round((z + G.HALF) / P);
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i > N || j > N || !G.nodeDegree(i, j)) continue; const d = Math.hypot(L(i) - x, L(j) - z); if (d < bd) { bd = d; best = [i, j]; } }
    return best;
  };
  const s = near(sx, sz), t = near(tx, tz);
  if (!s || !t) return null;
  const W = N + 1, key = (i, j) => j * W + i;
  const gS = new Map(), came = new Map();
  const heap = [];
  const push = (f, k) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const hfun = (i, j) => (Math.abs(i - t[0]) + Math.abs(j - t[1])) * P / 1.6;
  const sk = key(s[0], s[1]), tk = key(t[0], t[1]);
  gS.set(sk, 0); push(hfun(s[0], s[1]), sk);
  let it = 0;
  while (heap.length && it++ < 90000) {
    const [, k] = pop();
    if (k === tk) break;
    const i = k % W, j = Math.floor(k / W), g0 = gS.get(k);
    const nb = [[i, j + 1, G.vRoad(i, j)], [i, j - 1, G.vRoad(i, j - 1)], [i + 1, j, G.hRoad(j, i)], [i - 1, j, G.hRoad(j, i - 1)]];
    for (const [ni, nj, kd] of nb) {
      if (!kd) continue;
      const nk = key(ni, nj), ng = g0 + P / KSPD[kd];
      if (ng < (gS.get(nk) ?? 1e12)) { gS.set(nk, ng); came.set(nk, k); push(ng + hfun(ni, nj), nk); }
    }
  }
  if (!gS.has(tk)) return null;
  const path = []; let k = tk;
  while (k !== undefined) { path.push([L(k % W), L(Math.floor(k / W))]); if (k === sk) break; k = came.get(k); }
  path.reverse();
  // スタートやゴールが最初・最後の区間の途中にあるときは、うしろの交差点にもどらない
  const between = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz; if (!L2) return false; const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2; if (t <= 0 || t >= 1) return false; const px = a[0] + dx * t, pz = a[1] + dz * t; return Math.hypot(p[0] - px, p[1] - pz) < 30; };
  if (path.length >= 2 && between([sx, sz], path[0], path[1])) path.shift();
  if (path.length >= 2 && between([tx, tz], path[path.length - 2], path[path.length - 1])) path.pop();
  path.unshift([sx, sz]); path.push([tx, tz]);
  return path;
}
export function routeLength(r) { let d = 0; for (let i = 1; i < r.length; i++) d += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return d; }
// ルート上の次の曲がり角の案内
export function remainOf(r, x, z) {
  if (!r || r.length < 2) return 0;
  let bs = 0, bd = 1e9, bt = 0;
  for (let i = 0; i < r.length - 1; i++) { const ax = r[i][0], az = r[i][1], dx = r[i + 1][0] - ax, dz = r[i + 1][1] - az, L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd - 0.01) { bd = d; bs = i; bt = t; } }
  let s = Math.hypot(r[bs + 1][0] - r[bs][0], r[bs + 1][1] - r[bs][1]) * (1 - bt);
  for (let i = bs + 1; i < r.length - 1; i++) s += Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
  return s;
}
export function nextTurn(r, x, z) {
  if (!r || r.length < 2) return null;
  // いちばん近い区間に投影して、そこから先を見る（通りすぎた曲がり角は無視）
  let bs = 0, bd = 1e9, bt = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const ax = r[i][0], az = r[i][1], dx = r[i + 1][0] - ax, dz = r[i + 1][1] - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < bd - 0.01) { bd = d; bs = i; bt = t; }
  }
  const segLen = (i) => Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
  let dist = segLen(bs) * (1 - bt);
  for (let i = bs + 1; i < r.length - 1; i++) {
    const a = r[i - 1], b = r[i], c = r[i + 1];
    const d1x = b[0] - a[0], d1z = b[1] - a[1], d2x = c[0] - b[0], d2z = c[1] - b[1];
    const l1 = Math.hypot(d1x, d1z), l2 = Math.hypot(d2x, d2z);
    if (l1 > 0.5 && l2 > 0.5) {
      const sn = (d1x * d2z - d1z * d2x) / (l1 * l2), cs = (d1x * d2x + d1z * d2z) / (l1 * l2);
      if (cs < -0.7) return { dir: 'Uターン', dist, off: bd };
      if (Math.abs(sn) > 0.42) return { dir: sn > 0 ? '右' : '左', dist, off: bd };
    }
    dist += segLen(i);
  }
  return { dir: 'まっすぐ', dist: dist, off: bd };
}
