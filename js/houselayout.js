// 家の間取り（仕切りの壁）と、家具の配置テンプレート
import { CATS, FURN_BY_ID } from './furniture.js';

// 部屋の座標：x は -w/2〜w/2、z は -d/2（奥）〜 d/2（手前・窓がわ）
// 玄関ドアは左の壁（x = -w/2）の手前寄り。r=0 の家具は +z（手前）を向く
const R0 = 0, RF = Math.PI, RL = Math.PI / 2, RR = -Math.PI / 2;

// ---------- 間取り ----------
// 部屋：{ k, x0, z0, x1, z1, door: [辺(B/F/L/R), 位置0〜1] }
export function planOf(kind, w, d) {
  const W = w / 2, D = d / 2;
  switch (kind) {
    case 'apt': return [{ k: 'bath', x0: 0.6, z0: 1.3, x1: W, z1: D, door: ['L', 0.35] }];
    case 'kominka': return [{ k: 'bed', x0: -W, z0: -D, x1: -1.4, z1: -0.4, door: ['F', 0.72], wa: true }, { k: 'bath', x0: 2.4, z0: 1.4, x1: W, z1: D, door: ['L', 0.3] }];
    case 'cottage': return [{ k: 'bed', x0: -W, z0: -D, x1: -1.2, z1: -0.3, door: ['F', 0.75] }, { k: 'bath', x0: 1.8, z0: 1.3, x1: W, z1: D, door: ['L', 0.3] }];
    case 'mansion': return [{ k: 'bed', x0: -W, z0: -D, x1: -1.6, z1: -0.4, door: ['F', 0.75] }, { k: 'bath', x0: 2.0, z0: 1.4, x1: W, z1: D, door: ['L', 0.3] }];
    case 'house': return [{ k: 'bed', x0: -W, z0: -D, x1: -2.4, z1: -0.8, door: ['F', 0.72] }, { k: 'study', x0: -2.4, z0: -D, x1: 1.0, z1: -2.2, door: ['F', 0.5] }, { k: 'bath', x0: 2.9, z0: 1.5, x1: W, z1: D, door: ['L', 0.3] }];
    case 'tower': return [{ k: 'bed', x0: -W, z0: -D, x1: -3.0, z1: -0.8, door: ['F', 0.72] }, { k: 'study', x0: -3.0, z0: -D, x1: 1.4, z1: -2.6, door: ['F', 0.5] }, { k: 'bath', x0: 3.8, z0: 1.8, x1: W, z1: D, door: ['L', 0.3] }];
    case 'villa': return [{ k: 'bed', x0: -W, z0: -D, x1: -5.0, z1: -1.6, door: ['F', 0.72] }, { k: 'study', x0: -5.0, z0: -D, x1: -0.4, z1: -3.6, door: ['F', 0.5] }, { k: 'guest', x0: -W + 3.4, z0: 2.8, x1: -2.2, z1: D, door: ['B', 0.5] }, { k: 'bath', x0: 5.2, z0: 2.6, x1: W, z1: D, door: ['L', 0.3] }];
    default: return [];
  }
}
// 仕切りの壁（厚さ0.12）。ドアの所はあける
export function partitionsOf(kind, w, d) {
  const W = w / 2, D = d / 2, out = [], GAP = 1.0;
  const onOuter = (a, b) => Math.abs(a - b) < 0.01;
  for (const r of planOf(kind, w, d)) {
    const edges = { B: [r.x0, r.z0, r.x1, r.z0], F: [r.x0, r.z1, r.x1, r.z1], L: [r.x0, r.z0, r.x0, r.z1], R: [r.x1, r.z0, r.x1, r.z1] };
    for (const [k, [ax, az, bx, bz]] of Object.entries(edges)) {
      if ((k === 'B' && onOuter(az, -D)) || (k === 'F' && onOuter(az, D)) || (k === 'L' && onOuter(ax, -W)) || (k === 'R' && onOuter(ax, W))) continue;
      const horiz = az === bz, a = horiz ? ax : az, b = horiz ? bx : bz;
      const segs = [];
      if (r.door && r.door[0] === k) { const c = a + (b - a) * r.door[1]; segs.push([a, c - GAP / 2], [c + GAP / 2, b]); } else segs.push([a, b]);
      for (const [s0, s1] of segs) if (s1 - s0 > 0.05) out.push(horiz ? { x0: s0, z0: az - 0.06, x1: s1, z1: az + 0.06, wa: r.wa } : { x0: ax - 0.06, z0: s0, x1: ax + 0.06, z1: s1, wa: r.wa });
    }
  }
  return out;
}

// ---------- テンプレート ----------
const PAL_OF = {};
for (const [cat, , pal] of CATS) PAL_OF[cat] = pal[0][0] === 'グレー' ? 'fab' : pal[0][0] === 'オーク' ? 'wood' : pal[0][0] === 'シルバー' ? 'met' : 'plant';
const SZ = {}; for (const [cat, , , sz] of CATS) SZ[cat] = sz;

export const TEMPLATES = {
  apt: [['ナチュラル', 3, 0, 5, 2, 0], ['北欧', 0, 3, 0, 2, 2], ['モダン', 1, 5, 1, 1, 3], ['レトロ', 4, 2, 2, 5, 1]],
  kominka: [['和風', 2, 1, 5, 1, 1], ['ナチュラル', 3, 0, 3, 2, 0], ['レトロ', 4, 2, 2, 5, 4]],
  cottage: [['ナチュラル', 3, 0, 5, 2, 0], ['北欧', 0, 3, 3, 4, 5], ['レトロ', 4, 2, 2, 5, 1]],
  mansion: [['モダン', 1, 5, 0, 1, 3], ['北欧', 0, 3, 0, 2, 2], ['ナチュラル', 3, 0, 5, 2, 0], ['レトロ', 4, 1, 2, 5, 4]],
  house: [['ナチュラル', 3, 0, 5, 2, 0], ['北欧', 0, 3, 4, 2, 5], ['モダン', 1, 5, 1, 1, 3], ['和風', 2, 1, 5, 1, 1]],
  tower: [['ゴージャス', 5, 1, 1, 3, 0], ['モダン', 1, 5, 0, 1, 3], ['北欧', 0, 3, 0, 2, 2]],
  villa: [['ゴージャス', 5, 1, 2, 3, 0], ['モダン', 1, 5, 1, 1, 3], ['ナチュラル', 3, 0, 5, 2, 4], ['北欧', 0, 3, 4, 2, 5]],
};
export function templatesOf(kind) { return (TEMPLATES[kind] || []).map(([n]) => n); }

export function makeLayout(kind, w, d, ti = 0) {
  const T = (TEMPLATES[kind] || TEMPLATES.apt)[ti] || TEMPLATES.apt[0];
  const [, s, wood, fab, met, plant] = T, col = { wood, fab, met, plant };
  const W = w / 2, D = d / 2, out = [];
  const id = (cat, alt = 0) => `${cat}_${s}_${(col[PAL_OF[cat]] + alt) % 6}`;
  const put = (cat, x, z, r = 0, alt = 0) => out.push([id(cat, alt), +x.toFixed(2), +z.toFixed(2), r]);
  // 壁ぎわ：zone の辺（B/F/L/R）の t の位置に、部屋の中を向けて置く
  const dims = (cat, alt = 0) => { const df = FURN_BY_ID[id(cat, alt)]; return df ? [df.w, df.d] : SZ[cat]; };
  const wall = (zone, side, t, cat, alt = 0, gap = 0.09) => {
    const [cw, cd] = dims(cat, alt);
    // 部屋からはみ出さないように
    const cx = (a, b) => Math.max(a + cw / 2 + 0.09, Math.min(b - cw / 2 - 0.09, a + (b - a) * t));
    if (side === 'B') put(cat, cx(zone.x0, zone.x1), zone.z0 + cd / 2 + gap, R0, alt);
    else if (side === 'F') put(cat, cx(zone.x0, zone.x1), zone.z1 - cd / 2 - gap, RF, alt);
    else if (side === 'L') put(cat, zone.x0 + cd / 2 + gap, cx(zone.z0, zone.z1), RL, alt);
    else put(cat, zone.x1 - cd / 2 - gap, cx(zone.z0, zone.z1), RR, alt);
  };
  const plan = planOf(kind, w, d), room = (k) => plan.find(r => r.k === k);
  const full = { x0: -W, z0: -D, x1: W, z1: D };
  const wa = s === 2;
  // 寝室
  const bed = room('bed');
  if (bed) {
    const bigBed = w >= 14 ? 'bed2' : 'bed1';
    if (wa) { wall(bed, 'B', 0.35, 'futon'); wall(bed, 'L', 0.5, 'chest'); wall(bed, 'B', 0.8, 'ac'); put('tablelamp', bed.x0 + 0.5, bed.z0 + 0.4, 0); }
    else {
      wall(bed, 'B', 0.4, bigBed); wall(bed, 'L', 0.55, 'wardrobe'); wall(bed, 'B', 0.4, 'ac', 0, 0.02);
      const bw = dims(bigBed)[0], bx = Math.max(bed.x0 + bw / 2 + 0.02, Math.min(bed.x1 - bw / 2 - 0.02, bed.x0 + (bed.x1 - bed.x0) * 0.4));
      put('sidetable', bx + bw / 2 + 0.35, bed.z0 + 0.3, 0); put('tablelamp', bx + bw / 2 + 0.35, bed.z0 + 0.3, 0);
      wall(bed, 'R', 0.45, 'mirror'); put('plantS', bed.x0 + 0.35, bed.z1 - 0.35, 0);
      if (w >= 14) { wall(bed, 'R', 0.15, 'chest'); put('rugs', bx, bed.z0 + 2.4, 0); }
    }
  }
  // 書斎
  const st = room('study');
  if (st) { wall(st, 'B', 0.3, 'desk'); wall(st, 'B', 0.8, 'bookshelf'); wall(st, 'L', 0.6, 'bookshelf', 1); put('armchair', st.x1 - 0.8, st.z1 - 0.7, RF + 0.5); put('floorlamp', st.x0 + 0.4, st.z1 - 0.4, 0); }
  // 客間
  const gu = room('guest');
  if (gu) { wall(gu, 'F', 0.35, 'bed1', 1); wall(gu, 'L', 0.5, 'chest'); wall(gu, 'R', 0.5, 'display'); put('plantL', gu.x1 - 0.45, gu.z1 - 0.45, 0); }
  // おふろ・トイレ・洗面
  const ba = room('bath');
  if (ba) {
    wall(ba, 'F', 1, 'bath'); wall(ba, 'R', 0.45, 'toilet'); wall(ba, 'B', 0.45, 'sink');
    wall(ba, 'F', 0, 'washer');
  }
  // キッチン（右の奥）
  const kx1 = W, kz0 = -D;
  const [kitW, kitD] = dims('kitchen'), [frW, frD] = dims('fridge');
  put('kitchen', kx1 - frD - 0.25 - kitW / 2, kz0 + kitD / 2 + 0.05, R0);
  put('fridge', kx1 - frD / 2 - 0.05, kz0 + frW / 2 + 0.1, RR);
  if (w < 8) { put('dtable', 0, kz0 + 2.2, 0, 0); }
  else {
    // ダイニング
    const dx = kx1 - 0.95 - kitW / 2, dz = kz0 + 2.3 + (w >= 14 ? 0.4 : 0);
    if (wa && kind === 'kominka') { /* 和室はこたつでごはん */ }
    else {
      put('dtable', dx, dz, 0); put('dchair', dx - 0.45, dz - 0.65, R0); put('dchair', dx + 0.45, dz - 0.65, R0); put('dchair', dx - 0.45, dz + 0.65, RF); put('dchair', dx + 0.45, dz + 0.65, RF);
      put('pendant', dx, dz, 0);
    }
  }
  // エアコン（リビング）
  put('ac', st ? st.x1 + 0.9 : bed ? (bed.x1 + 1.6) : -0.8, -D + 0.15, R0);
  // リビング
  if (kind === 'apt') {
    wall(full, 'B', 0.18, 'bed1'); put('lowtable', -0.6, 0.6, 0); put('tv', -0.6, 2.55, RF); put('tvstand', -0.6, 2.75, RF); put('rugs', -0.6, 0.6, 0); put('pendant', -0.6, 0.6, 0); put('plantS', -2.6, -0.6, 0); put('beanbag', -2.0, 0.9, RR + 0.4);
    return out;
  }
  // リビングの中心
  const [lx, lz] = { kominka: [0.4, 1.8], cottage: [0.6, 1.4], mansion: [0.4, 1.7], house: [0.6, 1.4], tower: [0, 1.4], villa: [0, 1.0] }[kind] || [0, 1];
  if (wa) {
    put('kotatsu', lx, lz, 0); put('zaisu', lx, lz - 0.85, R0); put('zaisu', lx, lz + 0.85, RF); put('zaisu', lx - 0.85, lz, RL); put('zaisu', lx + 0.85, lz, RR);
    put('tvstand', lx, lz - 2.4, R0); put('tv', lx, lz - 2.45, R0); put('pendant', lx, lz, 0);
    if (w >= 12) put('plantL', -W + 0.5, D - 2.4, 0);
  } else {
    const sofa = w >= 14 ? 'couch' : w >= 11 ? 'sofa3' : 'sofa2';
    put('tvstand', lx, lz - 1.7, R0); put('tv', lx, lz - 1.72, R0);
    const sw = dims(sofa)[0];
    put(sofa, lx, lz + 1.15, RF); put('lowtable', lx, lz, 0); put(w >= 14 ? 'rugc' : 'rugs', lx, lz + 0.3, 0); put('pendant', lx, lz, 0);
    put('floorlamp', lx - sw / 2 - 0.4, lz + 1.3, 0); put('plantL', lx + 2.0, lz - 1.85, 0);
    if (w >= 11) put('armchair', lx - 2.0, lz, RL);
  }
  // 広い家のおまけ
  if (kind === 'house' || kind === 'villa' || kind === 'tower') put('piano', -W + 0.4 + 0.3, D - 3.2, RL);
  if (kind === 'tower' || kind === 'villa') { put('aquarium', lx - 2.9, lz - 1.6, R0); put('speaker', lx - 1.1, lz - 1.75, R0); put('speaker', lx + 1.1, lz - 1.75, R0); wall(full, 'F', 0.55, 'display'); }
  if (kind === 'villa') { put('plantL', W - 0.5, -D + 3.8, 0); put('rocker', lx + 3.2, lz + 1.4, RF + 0.6); }
  if (kind === 'cottage') put('rocker', lx - 2.0, lz + 0.4, RL);
  if (kind === 'mansion' || kind === 'cottage') put('bookshelf', -W + 0.18, 0.9, RL);
  put('clock', st ? st.x1 + 2.2 : bed ? bed.x1 + 0.9 : 0, -D + 0.05, R0);
  return out;
}
