// 家具カタログ（46カテゴリ × 6スタイル × 6カラー = 1,656 種類、すべて無料）
import * as THREE from 'three';

export const STYLES = [
  { k: 'nordic', n: '北欧', leg: 'taper', round: 0.06 },
  { k: 'modern', n: 'モダン', leg: 'metal', round: 0.0 },
  { k: 'wa', n: '和風', leg: 'low', round: 0.0 },
  { k: 'natural', n: 'ナチュラル', leg: 'block', round: 0.03 },
  { k: 'retro', n: 'レトロ', leg: 'curvy', round: 0.1 },
  { k: 'luxe', n: 'ゴージャス', leg: 'gold', round: 0.04 },
];
const WOODS = [['オーク', 0xc8a06a], ['ウォルナット', 0x6b4a32], ['チェリー', 0x9a5a3a], ['メープル', 0xe2c595], ['ホワイト', 0xf2f0ea], ['ブラック', 0x2a2a2e]];
const FABRICS = [['グレー', 0x8a8d94], ['ネイビー', 0x2e3f66], ['マスタード', 0xd8a23a], ['グリーン', 0x5a8a5a], ['ピンク', 0xf2a6b8], ['ベージュ', 0xd8c8a8]];
const METALS = [['シルバー', 0xc8ccd2], ['ブラック', 0x26262a], ['ホワイト', 0xf4f4f2], ['ゴールド', 0xd4b056], ['ミント', 0x9ad8c8], ['レッド', 0xd84a3a]];
const PLANTS = [['モンステラ', 0x2f7a3a], ['オリーブ', 0x7a9a5a], ['ポトス', 0x4a9a3a], ['サボテン', 0x5a8a4a], ['パキラ', 0x3a8a4a], ['ユーカリ', 0x8aaa9a]];

// カテゴリ定義：n=名前, pal=色リスト, sz=[幅,奥行,高さ], act=使えるもの, room=置き場所の目安
export const CATS = [
  ['sofa1', '1人掛けソファ', FABRICS, [0.9, 0.85, 0.8], 'sit'], ['sofa2', '2人掛けソファ', FABRICS, [1.6, 0.85, 0.8], 'sit'], ['sofa3', '3人掛けソファ', FABRICS, [2.2, 0.9, 0.82], 'sit'],
  ['couch', 'L字カウチソファ', FABRICS, [2.4, 1.6, 0.8], 'sit'], ['ottoman', 'オットマン', FABRICS, [0.6, 0.5, 0.42], 'sit'], ['armchair', 'アームチェア', FABRICS, [0.75, 0.8, 0.95], 'sit'],
  ['rocker', 'ロッキングチェア', WOODS, [0.7, 0.95, 1.0], 'sit'], ['beanbag', 'ビーズクッション', FABRICS, [0.8, 0.8, 0.6], 'sit'], ['zaisu', '座椅子', FABRICS, [0.55, 0.65, 0.6], 'sit'],
  ['lowtable', 'ローテーブル', WOODS, [1.1, 0.6, 0.4]], ['sidetable', 'サイドテーブル', WOODS, [0.45, 0.45, 0.55]], ['tvstand', 'テレビ台', WOODS, [1.6, 0.45, 0.45]],
  ['tv', '液晶テレビ', METALS, [1.25, 0.25, 0.85], 'tv'], ['bookshelf', '本棚', WOODS, [0.9, 0.32, 1.8]], ['cabinet', 'キャビネット', WOODS, [1.0, 0.42, 0.85]],
  ['display', '飾り棚', WOODS, [0.8, 0.38, 1.6]], ['rugc', '丸いラグ', FABRICS, [1.8, 1.8, 0.02]], ['rugs', '四角いラグ', FABRICS, [2.0, 1.4, 0.02]],
  ['floorlamp', 'フロアランプ', METALS, [0.4, 0.4, 1.6], 'light'], ['tablelamp', 'テーブルランプ', METALS, [0.3, 0.3, 0.5], 'light'], ['pendant', 'ペンダントライト', METALS, [0.5, 0.5, 2.4], 'light'],
  ['plantL', '観葉植物（大）', PLANTS, [0.6, 0.6, 1.5], 'water'], ['plantS', '観葉植物（小）', PLANTS, [0.3, 0.3, 0.5], 'water'], ['clock', '壁かけ時計', METALS, [0.4, 0.06, 0.4], 'clock'],
  ['painting', '絵画', FABRICS, [0.9, 0.05, 0.7], 'view'], ['mirror', '姿見ミラー', WOODS, [0.5, 0.06, 1.6], 'mirror'], ['dtable', 'ダイニングテーブル', WOODS, [1.5, 0.85, 0.72]],
  ['dchair', 'ダイニングチェア', WOODS, [0.45, 0.5, 0.85], 'sit'], ['bench', 'ベンチ', WOODS, [1.2, 0.38, 0.45], 'sit'], ['stool', 'スツール', WOODS, [0.38, 0.38, 0.6], 'sit'],
  ['bed1', 'シングルベッド', FABRICS, [1.0, 2.0, 0.5], 'sleep'], ['bed2', 'ダブルベッド', FABRICS, [1.45, 2.05, 0.52], 'sleep'], ['bunk', '二段ベッド', WOODS, [1.0, 2.0, 1.6], 'sleep'],
  ['futon', 'ふとん', FABRICS, [1.0, 2.0, 0.15], 'sleep'], ['wardrobe', 'ワードローブ', WOODS, [1.0, 0.58, 1.9], 'closet'], ['chest', 'チェスト', WOODS, [0.9, 0.45, 0.9]],
  ['fridge', '冷蔵庫', METALS, [0.65, 0.68, 1.75], 'fridge'], ['kitchen', 'システムキッチン（コンロ）', WOODS, [2.0, 0.65, 0.9], 'cook'], ['micro', '電子レンジ', METALS, [0.5, 0.38, 0.3], 'micro'],
  ['ac', 'エアコン', METALS, [0.85, 0.28, 0.3], 'ac'], ['washer', 'ドラム式洗濯機', METALS, [0.62, 0.65, 1.0], 'washer'], ['fan', '扇風機', METALS, [0.4, 0.35, 1.05], 'fan'],
  ['heater', 'ヒーター', METALS, [0.45, 0.25, 0.55], 'heater'], ['bath', 'お風呂（浴槽）', METALS, [1.6, 0.8, 0.6], 'bath'], ['toilet', 'トイレ', METALS, [0.4, 0.7, 0.8], 'toilet'],
  ['kotatsu', 'こたつ', WOODS, [0.9, 0.9, 0.4], 'kotatsu'], ['desk', 'デスク＆パソコン', WOODS, [1.2, 0.6, 0.72], 'pc'], ['piano', 'アップライトピアノ', WOODS, [1.5, 0.6, 1.25], 'piano'],
  ['aquarium', '水槽', METALS, [0.9, 0.4, 1.1], 'aquarium'], ['speaker', 'スピーカー', METALS, [0.3, 0.3, 0.9], 'music'], ['sink', '洗面台', WOODS, [0.75, 0.5, 1.6], 'sink'],
];
export const FURNITURE = [];
export const FURN_BY_ID = {};
for (const [cat, cn, pal, sz, act] of CATS) STYLES.forEach((st, si) => pal.forEach(([pn, col], pi) => {
  const id = `${cat}_${si}_${pi}`;
  const k = 0.88 + ((si * 7 + pi * 3) % 9) * 0.03;    // 大きさも少しずつ違う
  const f = { id, cat, n: `${st.n}・${pn}の${cn}`, cn, si, pi, col, style: st, act: act || null, w: +(sz[0] * k).toFixed(2), d: +(sz[1] * (cat.startsWith('rug') ? k : 1)).toFixed(2), h: +(sz[2] * (cat === 'pendant' ? 1 : (0.94 + (pi % 3) * 0.04))).toFixed(2) };
  FURNITURE.push(f); FURN_BY_ID[id] = f;
}));
// テント専用
for (const sp of [
  { id: 'sp_sleepingbag', n: '寝袋', cat: 'special', act: 'sleep', w: 0.8, d: 2.0, h: 0.15, col: 0x3a6ab0 },
  { id: 'sp_lantern', n: 'キャンプランタン', cat: 'special', act: 'light', w: 0.25, d: 0.25, h: 0.35, col: 0x2a2a2a },
  { id: 'sp_burner', n: 'キャンプ用バーナー', cat: 'special', act: 'cook', w: 0.5, d: 0.4, h: 0.3, col: 0x9a9aa0 },
  { id: 'sp_cooler', n: 'クーラーボックス（冷蔵庫）', cat: 'special', act: 'fridge', w: 0.6, d: 0.4, h: 0.4, col: 0x3a9ad8 },
]) { sp.style = STYLES[3]; FURNITURE.push(sp); FURN_BY_ID[sp.id] = sp; }
export const CAT_NAMES = Object.fromEntries(CATS.map(c => [c[0], c[1]]));
CAT_NAMES.photo = '写真の額';
// 写真館のプリント（S.prints）を家具として登録する
const FRAME_COLS = [0x6b4a32, 0xf4f4f2, 0x26262a, 0xd4b056];
export function registerPrint(p) {
  if (!p || FURN_BY_ID[p.id]) return;
  const big = p.size === 'L', f = { id: p.id, n: `写真の額（${p.title || '写真'}）`, cat: 'photo', cn: '写真の額', si: 3, pi: 0, col: FRAME_COLS[p.frame || 0], style: STYLES[3], act: 'view', w: big ? 1.1 : 0.72, d: 0.05, h: big ? 0.68 : 0.46, src: p.src };
  FURNITURE.push(f); FURN_BY_ID[p.id] = f;
}
export const CAT_GROUPS = [
  ['リビング', ['sofa1', 'sofa2', 'sofa3', 'couch', 'ottoman', 'armchair', 'rocker', 'beanbag', 'zaisu', 'lowtable', 'sidetable', 'tvstand', 'rugc', 'rugs', 'kotatsu']],
  ['収納・かざり', ['bookshelf', 'cabinet', 'display', 'wardrobe', 'chest', 'clock', 'painting', 'mirror', 'plantL', 'plantS']],
  ['照明', ['floorlamp', 'tablelamp', 'pendant']],
  ['ダイニング', ['dtable', 'dchair', 'bench', 'stool']],
  ['寝室', ['bed1', 'bed2', 'bunk', 'futon']],
  ['家電', ['tv', 'fridge', 'kitchen', 'micro', 'ac', 'washer', 'fan', 'heater', 'speaker', 'desk']],
  ['水まわり', ['bath', 'toilet', 'sink']],
  ['しゅみ', ['piano', 'aquarium']],
  ['写真', ['photo']],
];
// 使ったときの電力（kW）
export const POWER = { light: 0.04, tv: 0.12, ac: 0.6, washer: 0.4, fan: 0.03, heater: 0.8, fridge: 0.05, pc: 0.15, music: 0.02, kotatsu: 0.3, aquarium: 0.02, micro: 1.0 };

// ---------- モデル ----------
const mc = new Map();
function M(color, o = {}) {
  const k = color + '|' + (o.r ?? '') + (o.m ?? '') + (o.e ?? '') + (o.t ?? '');
  if (!mc.has(k)) mc.set(k, new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.7, metalness: o.m ?? 0, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.t ?? 1 }));
  return mc.get(k);
}
const GOLD = 0xd4b056, BLACK = 0x26262a, WHITE = 0xf4f4f2, STEEL = 0xb8bcc2;
function shade(c, k) { const x = new THREE.Color(c); x.multiplyScalar(k); return x.getHex(); }

export function buildFurniture(def) {
  const g = new THREE.Group();
  const st = def.style, c = def.col, w = def.w, d = def.d, h = def.h;
  const B = (bw, bh, bd, col, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), typeof col === 'number' ? M(col, o) : col); m.position.set(x, y, z); g.add(m); return m; };
  const RB = (bw, bh, bd, col, x, y, z, r = 0.05, o) => { // 角の丸い箱
    if (r <= 0.005) return B(bw, bh, bd, col, x, y, z, o);
    const s = new THREE.Shape(), hw = bw / 2, hh = bh / 2, rr = Math.min(r, hw * 0.9, hh * 0.9);
    s.moveTo(-hw + rr, -hh); s.lineTo(hw - rr, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + rr); s.lineTo(hw, hh - rr); s.quadraticCurveTo(hw, hh, hw - rr, hh); s.lineTo(-hw + rr, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - rr); s.lineTo(-hw, -hh + rr); s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    const geo = new THREE.ExtrudeGeometry(s, { depth: bd - rr, bevelEnabled: true, bevelSize: rr * 0.5, bevelThickness: rr * 0.5, bevelSegments: 2, curveSegments: 4 }); geo.translate(0, 0, -(bd - rr) / 2);
    const m = new THREE.Mesh(geo, typeof col === 'number' ? M(col, o) : col); m.position.set(x, y, z); g.add(m); return m;
  };
  const C = (rt, rb, ch, col, x, y, z, seg = 16, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, ch, seg), M(col, o)); m.position.set(x, y, z); g.add(m); return m; };
  const S = (r, col, x, y, z, o) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), M(col, o)); m.position.set(x, y, z); g.add(m); return m; };
  const woodOf = () => [0xc8a06a, 0x2a2a2e, 0x5a3a24, 0xb08a5a, 0xa0703a, 0x6b4a32][st ? STYLES.indexOf(st) : 0] ?? 0xc8a06a;
  const legCol = st.leg === 'metal' ? BLACK : st.leg === 'gold' ? GOLD : st.leg === 'curvy' ? 0x8a5a3a : woodOf();
  const legs = (lw, ld, lh, inset = 0.06) => {
    if (st.leg === 'low') { B(lw - 0.02, Math.max(0.04, lh * 0.35), ld - 0.02, legCol, 0, Math.max(0.02, lh * 0.175), 0); return Math.max(0.04, lh * 0.35); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (lw / 2 - inset), z = sz * (ld / 2 - inset);
      if (st.leg === 'taper') { const l = C(0.025, 0.015, lh, legCol, x, lh / 2, z, 8); l.rotation.z = sx * 0.08; l.rotation.x = -sz * 0.08; }
      else if (st.leg === 'metal') B(0.025, lh, 0.025, legCol, x, lh / 2, z, { m: 0.7, r: 0.3 });
      else if (st.leg === 'block') B(0.07, lh, 0.07, legCol, x, lh / 2, z);
      else if (st.leg === 'curvy') { C(0.03, 0.02, lh, legCol, x, lh / 2, z, 8); S(0.035, GOLD, x, 0.02, z, { m: 0.8, r: 0.3 }); }
      else { C(0.018, 0.018, lh, GOLD, x, lh / 2, z, 8, { m: 1, r: 0.25 }); S(0.03, GOLD, x, lh, z, { m: 1, r: 0.25 }); }
    }
    return lh;
  };
  const wood = (k = 1) => shade(def.cat.match(/^(sofa|couch|ottoman|armchair|beanbag|zaisu|bed|futon|rug|painting)/) ? woodOf() : c, k);
  const R = st.round;
  const tufted = st.k === 'luxe';
  switch (def.cat) {
    case 'sofa1': case 'sofa2': case 'sofa3': case 'armchair': {
      const lh = legs(w, d, st.leg === 'low' ? 0.08 : 0.14, 0.08);
      const seatH = 0.2, armW = def.cat === 'armchair' ? 0.12 : 0.16;
      RB(w, seatH, d, shade(c, 0.85), 0, lh + seatH / 2, 0, R + 0.02);
      const n = def.cat === 'sofa3' ? 3 : def.cat === 'sofa2' ? 2 : 1;
      const cw = (w - armW * 2) / n;
      for (let k = 0; k < n; k++) RB(cw - 0.02, 0.14, d - 0.2, c, -w / 2 + armW + cw * (k + 0.5), lh + seatH + 0.07, 0.07, R + 0.04);
      RB(w, h - lh - seatH, 0.2, shade(c, 0.9), 0, lh + seatH + (h - lh - seatH) / 2, -d / 2 + 0.1, R + 0.03);
      for (let k = 0; k < n; k++) RB(cw - 0.06, 0.32, 0.14, c, -w / 2 + armW + cw * (k + 0.5), lh + seatH + 0.3, -d / 2 + 0.26, R + 0.05);
      for (const s of [-1, 1]) RB(armW, h * 0.75 - lh, d, shade(c, 0.88), s * (w / 2 - armW / 2), lh + (h * 0.75 - lh) / 2, 0, R + 0.03);
      if (tufted) for (let k = 0; k < n * 3; k++) S(0.012, GOLD, -w / 2 + armW + (k + 0.5) * (w - armW * 2) / (n * 3), lh + seatH + 0.35, -d / 2 + 0.205);
      if (n > 1) RB(0.35, 0.35, 0.12, shade(c, 1.15), -w / 2 + armW + 0.25, lh + seatH + 0.3, -d / 2 + 0.36, 0.1).rotation.z = 0.2;
      break;
    }
    case 'couch': {
      const lh = legs(w, d * 0.55, 0.1, 0.08);
      RB(w, 0.2, d * 0.55, shade(c, 0.85), 0, lh + 0.1, -d * 0.225, R + 0.02);
      RB(w * 0.4, 0.2, d * 0.45, shade(c, 0.85), w * 0.3, lh + 0.1, d * 0.275, R + 0.02);
      RB(w, 0.45, 0.2, shade(c, 0.9), 0, lh + 0.42, -d / 2 + 0.1, R + 0.03);
      for (let k = 0; k < 3; k++) RB(w / 3 - 0.06, 0.13, d * 0.45, c, -w / 2 + w / 6 + k * w / 3, lh + 0.26, -d * 0.2, R + 0.04);
      RB(w * 0.38, 0.13, d * 0.42, c, w * 0.3, lh + 0.26, d * 0.28, R + 0.04);
      B(0.16, 0.4, d * 0.55, shade(c, 0.88), -w / 2 + 0.08, lh + 0.3, -d * 0.225);
      break;
    }
    case 'ottoman': { legs(w, d, 0.08); RB(w, h - 0.08, d, c, 0, 0.08 + (h - 0.08) / 2, 0, 0.06 + R); if (tufted) S(0.02, GOLD, 0, h, 0); break; }
    case 'rocker': {
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.02, 6, 24, 1.2), M(c)); r.rotation.set(0, Math.PI / 2, Math.PI * 1.5 - 0.6); r.position.set(s * w / 2.4, 0.62, 0); g.add(r); }
      B(w * 0.85, 0.05, d * 0.55, c, 0, 0.42, 0.05); B(w * 0.85, 0.65, 0.05, c, 0, 0.75, -d * 0.25).rotation.x = -0.15;
      for (let k = 0; k < 4; k++) B(0.04, 0.6, 0.02, shade(c, 0.9), -w * 0.3 + k * w * 0.2, 0.76, -d * 0.24).rotation.x = -0.15;
      RB(w * 0.7, 0.06, d * 0.45, FABRICS[(def.pi + 2) % 6][1], 0, 0.47, 0.05, 0.03);
      for (const s of [-1, 1]) { B(0.04, 0.4, 0.04, c, s * w * 0.42, 0.62, 0.2); B(0.06, 0.03, d * 0.5, c, s * w * 0.42, 0.82, 0.05); }
      break;
    }
    case 'beanbag': { const s = S(0.42, c, 0, 0.28, 0); s.scale.set(w / 0.84, h / 0.6, d / 0.84); S(0.2, shade(c, 0.9), 0, 0.45, -0.15).scale.set(1.5, 1, 0.8); break; }
    case 'zaisu': { RB(w, 0.08, d, c, 0, 0.06, 0, 0.04); const b = RB(w, 0.5, 0.08, c, 0, 0.32, -d / 2 + 0.1, 0.04); b.rotation.x = -0.35; B(w * 0.9, 0.02, d * 0.9, BLACK, 0, 0.01, 0); break; }
    case 'lowtable': case 'sidetable': case 'dtable': {
      const th = 0.04 + (st.k === 'natural' ? 0.03 : 0);
      if (st.k === 'retro' || (def.cat === 'sidetable' && def.pi % 2)) { C(w / 2, w / 2, th, c, 0, h - th / 2, 0, 28); C(0.04, 0.04, h - th, legCol, 0, (h - th) / 2, 0, 10); C(w * 0.3, w * 0.32, 0.03, legCol, 0, 0.015, 0, 20); }
      else { legs(w, d, h - th, 0.07); RB(w, th, d, c, 0, h - th / 2, 0, R * 0.5); if (def.cat !== 'dtable') B(w - 0.16, 0.02, d - 0.16, shade(c, 0.85), 0, (h - th) * 0.35, 0); }
      if (def.cat === 'dtable') { C(0.06, 0.05, 0.12, 0xffffff, 0, h + 0.06, 0, 10, { t: 0.6, r: 0.1 }); }
      if (def.cat === 'lowtable') { B(0.25, 0.03, 0.18, 0xe84a3a, w * 0.2, h + 0.015, 0); }
      break;
    }
    case 'tvstand': case 'cabinet': case 'chest': case 'display': case 'bookshelf': case 'wardrobe': {
      const lh = def.cat === 'display' || def.cat === 'bookshelf' || def.cat === 'wardrobe' ? 0.05 : legs(w, d, 0.1, 0.05);
      const bh = h - lh;
      RB(w, bh, d, c, 0, lh + bh / 2, 0, R * 0.3);
      if (def.cat === 'bookshelf' || def.cat === 'display') {
        B(w - 0.06, bh - 0.06, 0.02, shade(c, 0.6), 0, lh + bh / 2, d / 2 - 0.01);
        const n = 5;
        for (let k = 1; k < n; k++) B(w - 0.04, 0.025, d - 0.02, shade(c, 0.95), 0, lh + k * bh / n, 0.02);
        for (let k = 0; k < n; k++) for (let b = 0; b < (def.cat === 'display' ? 2 : 9); b++) {
          if (def.cat === 'display') { const vcol = [0xe84a3a, 0x3a8ae8, 0xffd23a, 0x5adf8a][(b + k + def.pi) % 4]; C(0.05, 0.06, 0.18, vcol, -w * 0.25 + b * w * 0.5, lh + k * bh / n + 0.11, 0.05, 10); }
          else { const bc = [0xc83a3a, 0x3a6ac8, 0x3a9a5a, 0xe8b23a, 0x6a4a8a, 0xf4f0e0, 0x2a2a2a][(b * 3 + k + def.pi) % 7]; B(0.05, 0.2 + ((b + k) % 3) * 0.03, d * 0.7, bc, -w / 2 + 0.08 + b * (w - 0.16) / 9, lh + k * bh / n + 0.13, 0.02); }
        }
      } else if (def.cat === 'wardrobe') {
        for (const s of [-1, 1]) { B(w / 2 - 0.02, bh - 0.06, 0.02, shade(c, 1.05), s * w / 4, lh + bh / 2, d / 2); B(0.02, 0.25, 0.03, st.leg === 'gold' ? GOLD : STEEL, s * 0.04, lh + bh / 2, d / 2 + 0.02, { m: 0.8 }); }
      } else {
        const rows = def.cat === 'chest' ? 4 : 2, cols = def.cat === 'tvstand' ? 3 : 2;
        for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
          B(w / cols - 0.03, bh / rows - 0.03, 0.02, shade(c, 1.06), -w / 2 + (k + 0.5) * w / cols, lh + (r + 0.5) * bh / rows, d / 2);
          B(0.1, 0.015, 0.03, st.leg === 'gold' ? GOLD : st.k === 'modern' ? BLACK : STEEL, -w / 2 + (k + 0.5) * w / cols, lh + (r + 0.75) * bh / rows, d / 2 + 0.02, { m: 0.8 });
        }
      }
      break;
    }
    case 'tv': {
      B(w * 0.35, 0.02, 0.22, c, 0, 0.01, 0, { m: 0.5 }); B(0.06, 0.12, 0.04, c, 0, 0.08, 0);
      B(w, h - 0.12, 0.04, BLACK, 0, 0.12 + (h - 0.12) / 2, 0, { r: 0.3 });
      const sc = B(w - 0.04, h - 0.16, 0.005, 0x05070a, 0, 0.12 + (h - 0.12) / 2, 0.022, { r: 0.1, e: 0x000000 }); sc.userData.screen = true;
      B(w, 0.03, 0.045, c, 0, 0.135, 0.001, { m: 0.6 });
      break;
    }
    case 'rugc': { const m = C(w / 2, w / 2, 0.015, c, 0, 0.008, 0, 40); C(w / 2 - 0.12, w / 2 - 0.12, 0.017, shade(c, 1.15), 0, 0.009, 0, 40); C(w / 4, w / 4, 0.019, shade(c, 0.85), 0, 0.01, 0, 30); break; }
    case 'rugs': { B(w, 0.015, d, c, 0, 0.008, 0); B(w - 0.2, 0.017, d - 0.2, shade(c, 1.12), 0, 0.009, 0); for (let k = 0; k < 4; k++) B(w - 0.4, 0.019, 0.04, shade(c, 0.8), 0, 0.01, -d / 2 + 0.3 + k * (d - 0.6) / 3); break; }
    case 'floorlamp': case 'tablelamp': {
      const fl = def.cat === 'floorlamp';
      C(w * 0.4, w * 0.45, 0.03, c, 0, 0.015, 0, 20, { m: 0.6, r: 0.3 });
      C(0.012, 0.012, h * 0.75, c, 0, h * 0.375, 0, 8, { m: 0.7 });
      const shadeM = new THREE.MeshStandardMaterial({ color: st.k === 'modern' ? 0x2a2a2a : 0xf8f0e0, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.9, side: THREE.DoubleSide });
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.25, w * 0.42, h * 0.28, 20, 1, true), shadeM); sh.position.y = h * 0.82; g.add(sh);
      const bulb = S(0.04, 0xfff6e0, 0, h * 0.78, 0, { e: 0xfff0c0, ei: 0 }); bulb.userData.bulb = true; sh.userData.lampShade = true;
      break;
    }
    case 'pendant': {
      C(0.006, 0.006, 0.9, BLACK, 0, h - 0.45, 0, 4);
      const shadeM = new THREE.MeshStandardMaterial({ color: c, emissive: 0xffd9a0, emissiveIntensity: 0, metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide });
      const sh = new THREE.Mesh(st.k === 'retro' || st.k === 'nordic' ? new THREE.SphereGeometry(w * 0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55) : new THREE.ConeGeometry(w * 0.45, 0.3, 20, 1, true), shadeM);
      sh.position.y = h - 1.0; if (sh.geometry.type === 'SphereGeometry') sh.position.y = h - 0.85; g.add(sh); sh.userData.lampShade = true;
      const bulb = S(0.05, 0xfff6e0, 0, h - 1.05, 0, { e: 0xfff0c0, ei: 0 }); bulb.userData.bulb = true;
      break;
    }
    case 'plantL': case 'plantS': {
      const big = def.cat === 'plantL';
      const potC = [0xf2f0ea, 0x8a5a3a, 0x2a2a2a, 0xd88a5a, 0x7a9aa8, GOLD][def.si];
      C(w * 0.32, w * 0.24, h * 0.3, potC, 0, h * 0.15, 0, 16);
      C(w * 0.3, w * 0.3, 0.02, 0x4a3a2a, 0, h * 0.3, 0, 16);
      if (def.pi === 3) { for (let k = 0; k < (big ? 3 : 1); k++) { const cc = C(0.07 * (big ? 1.4 : 0.8), 0.08 * (big ? 1.4 : 0.8), h * (0.5 - k * 0.12), c, (k - 1) * 0.1, h * 0.3 + h * (0.25 - k * 0.06), 0, 10); } }
      else {
        C(0.015, 0.02, h * 0.5, 0x5a4030, 0, h * 0.55, 0, 6);
        const n = big ? 11 : 6;
        for (let k = 0; k < n; k++) {
          const a = k / n * Math.PI * 2 + def.si, rr = w * (0.15 + (k % 3) * 0.06);
          const lf = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.13 : 0.07, 8, 6), M(shade(c, 0.85 + (k % 3) * 0.12), { r: 0.8 }));
          lf.scale.set(1, 0.3, 1.6); lf.position.set(Math.cos(a) * rr, h * (0.6 + (k % 4) * 0.1), Math.sin(a) * rr); lf.rotation.y = -a; lf.rotation.z = 0.5; g.add(lf);
        }
      }
      break;
    }
    case 'clock': {
      const f = C(w / 2, w / 2, 0.04, c, 0, h / 2 + 1.4, 0, 30, { m: 0.5 }); f.rotation.x = Math.PI / 2;
      const face = C(w / 2 - 0.03, w / 2 - 0.03, 0.045, WHITE, 0, h / 2 + 1.4, 0.003, 30); face.rotation.x = Math.PI / 2;
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; B(0.01, 0.03, 0.01, BLACK, Math.sin(a) * (w / 2 - 0.06), h / 2 + 1.4 + Math.cos(a) * (w / 2 - 0.06), 0.03); }
      const hh = B(0.012, w * 0.22, 0.01, BLACK, 0, h / 2 + 1.4, 0.035); hh.geometry.translate(0, w * 0.11, 0); hh.userData.hourHand = true;
      const mh = B(0.008, w * 0.34, 0.01, BLACK, 0, h / 2 + 1.4, 0.04); mh.geometry.translate(0, w * 0.17, 0); mh.userData.minHand = true;
      break;
    }
    case 'painting': {
      B(w, h, 0.04, st.leg === 'gold' ? GOLD : woodOf(), 0, 1.5, 0);
      const art = new THREE.CanvasTexture((() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const x = cv.getContext('2d');
        const pal = [c, shade(c, 0.6), 0xffffff, 0xff9f2d, 0x3a8ad8].map(v => '#' + new THREE.Color(v).getHexString());
        x.fillStyle = pal[2]; x.fillRect(0, 0, 128, 96);
        for (let k = 0; k < 9; k++) { x.fillStyle = pal[(k + def.si) % 5]; x.globalAlpha = 0.8; if ((k + def.si) % 2) { x.beginPath(); x.arc((k * 37 + def.si * 11) % 128, (k * 23 + def.pi * 17) % 96, 10 + (k * 7) % 22, 0, 7); x.fill(); } else x.fillRect((k * 29) % 110, (k * 41) % 80, 20 + (k * 13) % 40, 12 + (k * 11) % 30); }
        if (def.si === 2) { x.globalAlpha = 1; x.fillStyle = '#e8e2d0'; x.fillRect(0, 0, 128, 96); x.fillStyle = '#c83a3a'; x.beginPath(); x.arc(64, 40, 16, 0, 7); x.fill(); x.strokeStyle = '#2a2a2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(10, 80); x.quadraticCurveTo(64, 50, 118, 80); x.stroke(); }
        return cv; })());
      art.colorSpace = THREE.SRGBColorSpace;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), new THREE.MeshStandardMaterial({ map: art, roughness: 0.8 })); p.position.set(0, 1.5, 0.021); g.add(p);
      break;
    }
    case 'photo': {
      // 写真館でプリントした写真の額（かべかけ）
      B(w, h, 0.05, c, 0, 1.5, 0); B(w - 0.08, h - 0.08, 0.01, 0xf4f2ec, 0, 1.5, 0.026);
      const tex = new THREE.TextureLoader().load(def.src); tex.colorSpace = THREE.SRGBColorSpace;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, h - 0.16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })); p.position.set(0, 1.5, 0.033); g.add(p);
      break;
    }
    case 'mirror': {
      RB(w, h, 0.04, c, 0, h / 2 + 0.02, 0, st.k === 'retro' ? 0.2 : 0.02);
      B(w - 0.08, h - 0.08, 0.01, 0xdfe8f0, 0, h / 2 + 0.02, 0.022, { m: 1, r: 0.02 });
      B(w, 0.04, 0.3, c, 0, 0.02, -0.12);
      break;
    }
    case 'dchair': case 'stool': case 'bench': {
      const sh = def.cat === 'stool' ? h : 0.45;
      if (def.cat === 'stool' && st.k === 'retro') { C(w / 2, w / 2, 0.06, c, 0, sh - 0.03, 0, 20); C(0.025, 0.025, sh - 0.06, legCol, 0, (sh - 0.06) / 2, 0, 8); C(w * 0.35, w * 0.4, 0.03, legCol, 0, 0.015, 0, 16); break; }
      legs(w, d, sh - 0.04, 0.04);
      RB(w, 0.04, d, c, 0, sh - 0.02, 0, R * 0.5);
      if (def.cat === 'dchair') {
        const bh = h - sh;
        if (st.k === 'wa' || st.k === 'nordic') for (let k = 0; k < 4; k++) B(0.025, bh, 0.025, c, -w / 2 + 0.06 + k * (w - 0.12) / 3, sh + bh / 2, -d / 2 + 0.03);
        else RB(w, bh * 0.55, 0.03, c, 0, sh + bh * 0.65, -d / 2 + 0.03, R);
        for (const s of [-1, 1]) B(0.03, bh, 0.03, c, s * (w / 2 - 0.03), sh + bh / 2, -d / 2 + 0.03);
        B(w, 0.04, 0.04, c, 0, h - 0.02, -d / 2 + 0.03);
        RB(w - 0.06, 0.04, d - 0.06, FABRICS[(def.pi + def.si) % 6][1], 0, sh + 0.02, 0.01, 0.02);
      }
      if (def.cat === 'bench' && st.k === 'natural') RB(w - 0.1, 0.05, d - 0.1, 0xd8c8a8, 0, sh + 0.025, 0, 0.02);
      break;
    }
    case 'bed1': case 'bed2': case 'bunk': {
      const tiers = def.cat === 'bunk' ? 2 : 1;
      const frame = def.cat === 'bunk' ? c : woodOf();
      for (let t = 0; t < tiers; t++) {
        const y0 = t * 0.95 + (def.cat === 'bunk' ? 0.15 : 0);
        const lh = t === 0 && def.cat !== 'bunk' ? legs(w, d, st.leg === 'low' ? 0.08 : 0.18, 0.06) : 0.04;
        B(w, 0.12, d, frame, 0, y0 + lh + 0.06, 0);
        RB(w - 0.06, 0.18, d - 0.06, 0xf6f4ee, 0, y0 + lh + 0.21, 0, 0.04);
        RB(w - 0.04, 0.06, d * 0.62, def.cat === 'bunk' ? FABRICS[(def.pi + t * 2) % 6][1] : c, 0, y0 + lh + 0.33, d * 0.17, 0.03);
        const pw = def.cat === 'bed2' ? 2 : 1;
        for (let k = 0; k < pw; k++) RB(pw === 2 ? w * 0.4 : w * 0.7, 0.1, 0.32, 0xffffff, pw === 2 ? (k - 0.5) * w * 0.46 : 0, y0 + lh + 0.35, -d / 2 + 0.25, 0.05);
        const hb = def.cat === 'bunk' ? 0.4 : (st.k === 'luxe' ? 0.9 : 0.6);
        RB(w + 0.04, hb, 0.06, frame, 0, y0 + lh + hb / 2 + 0.12, -d / 2 + 0.03, R);
        if (tufted && def.cat !== 'bunk') for (let k = 0; k < 6; k++) S(0.015, GOLD, -w / 2 + 0.15 + k * (w - 0.3) / 5, y0 + lh + hb * 0.7, -d / 2 + 0.065);
      }
      if (def.cat === 'bunk') { for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(0.06, h + 0.2, 0.06, c, sx * w / 2, (h + 0.2) / 2, sz * d / 2); for (let k = 0; k < 4; k++) B(0.3, 0.03, 0.04, c, w / 2 + 0.02, 0.4 + k * 0.3, d / 2 - 0.2); }
      break;
    }
    case 'futon': { B(w, 0.1, d, 0xf2efe6, 0, 0.05, 0); RB(w, 0.06, d * 0.7, c, 0, 0.13, d * 0.15, 0.03); RB(0.55, 0.1, 0.3, 0xffffff, 0, 0.15, -d / 2 + 0.22, 0.04); break; }
    case 'fridge': {
      RB(w, h, d, c, 0, h / 2, 0, 0.03, { m: 0.3, r: 0.3 });
      B(w - 0.02, 0.01, 0.01, shade(c, 0.7), 0, h * 0.62, d / 2 + 0.001);
      const door = B(w - 0.02, h * 0.37, 0.03, shade(c, 1.03), 0, h * 0.81, d / 2 + 0.015, { m: 0.3, r: 0.3 }); door.userData.door = true;
      B(0.02, 0.3, 0.03, STEEL, w / 2 - 0.06, h * 0.74, d / 2 + 0.04, { m: 1, r: 0.2 }); B(0.02, 0.3, 0.03, STEEL, w / 2 - 0.06, h * 0.5, d / 2 + 0.03, { m: 1, r: 0.2 });
      B(0.1, 0.04, 0.01, 0x2a6aff, -w / 4, h * 0.66, d / 2 + 0.035, { e: 0x2a6aff, ei: 0.8 });
      break;
    }
    case 'kitchen': {
      B(w, h - 0.05, d, c, 0, (h - 0.05) / 2, 0);
      B(w + 0.02, 0.05, d + 0.02, st.k === 'modern' ? 0x2a2a2e : 0xe8e4dc, 0, h - 0.025, 0, { r: 0.3 });
      for (let k = 0; k < 4; k++) { B(w / 4 - 0.03, h - 0.15, 0.02, shade(c, 1.06), -w / 2 + (k + 0.5) * w / 4, (h - 0.05) / 2, d / 2); B(0.12, 0.015, 0.03, STEEL, -w / 2 + (k + 0.5) * w / 4, h - 0.18, d / 2 + 0.02, { m: 0.9 }); }
      B(0.45, 0.01, 0.4, 0x1a1a1a, w * 0.22, h + 0.005, 0, { r: 0.2 });
      for (const [dx, dz] of [[-0.1, -0.08], [0.1, 0.08]]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 6, 18), M(0x444444)); r.rotation.x = Math.PI / 2; r.position.set(w * 0.22 + dx, h + 0.015, dz); g.add(r); const fl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 18), new THREE.MeshBasicMaterial({ color: 0x3a8aff, transparent: true, opacity: 0 })); fl.rotation.x = Math.PI / 2; fl.position.set(w * 0.22 + dx, h + 0.02, dz); fl.userData.flame = true; g.add(fl); }
      B(0.5, 0.02, 0.38, STEEL, -w * 0.25, h - 0.01, 0, { m: 0.9, r: 0.2 }); C(0.015, 0.015, 0.3, STEEL, -w * 0.25, h + 0.15, -0.15, 8, { m: 1 });
      B(w * 0.6, 0.35, 0.3, shade(c, 1.02), -w * 0.05, h + 0.9, -d / 2 + 0.15);
      break;
    }
    case 'micro': { RB(w, h, d, c, 0, h / 2 + 0.75, 0, 0.02); B(w * 0.65, h * 0.7, 0.01, 0x101418, -w * 0.1, h / 2 + 0.75, d / 2 + 0.002, { r: 0.1 }).userData.screen = true; B(w * 0.15, h * 0.12, 0.01, 0x22ff88, w * 0.35, h * 0.8 + 0.75, d / 2 + 0.002, { e: 0x22ff88, ei: 0.6 }); B(0.6, 0.75, 0.4, woodOf(), 0, 0.375, 0); break; }
    case 'ac': {
      const y = 2.15;
      RB(w, h, d, c, 0, y, 0, 0.08, { r: 0.4 });
      const fl = B(w * 0.9, 0.03, 0.04, shade(c, 0.9), 0, y - h / 2 + 0.03, d / 2 - 0.02); fl.userData.flap = true;
      B(0.04, 0.015, 0.01, 0x22ff88, w / 2 - 0.1, y - 0.03, d / 2 + 0.002, { e: 0x22ff88, ei: 0 }).userData.led = true;
      break;
    }
    case 'washer': {
      RB(w, h, d, c, 0, h / 2, 0, 0.03, { m: 0.2, r: 0.35 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 28), M(STEEL, { m: 0.9, r: 0.2 })); ring.position.set(0, h * 0.45, d / 2 + 0.01); g.add(ring);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.19, 28), M(0x3a5a7a, { t: 0.7, r: 0.05, m: 0.5 })); glass.position.set(0, h * 0.45, d / 2 + 0.015); g.add(glass);
      const drum = new THREE.Group(); drum.position.set(0, h * 0.45, d / 2 - 0.02); g.add(drum); drum.userData.drum = true;
      for (let k = 0; k < 3; k++) { const cl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), M([0xff6a6a, 0x6aa0ff, 0xffffff][k])); cl.position.set(Math.cos(k * 2.1) * 0.1, Math.sin(k * 2.1) * 0.1, 0); drum.add(cl); }
      B(w * 0.8, 0.12, 0.01, 0x1a1a1a, 0, h - 0.1, d / 2 + 0.002);
      B(0.06, 0.03, 0.01, 0x22ff88, w * 0.25, h - 0.1, d / 2 + 0.005, { e: 0x22ff88, ei: 0 }).userData.led = true;
      break;
    }
    case 'fan': {
      C(w * 0.4, w * 0.45, 0.04, c, 0, 0.02, 0, 20); C(0.02, 0.02, h - 0.25, c, 0, (h - 0.25) / 2, 0, 8);
      const head = new THREE.Group(); head.position.set(0, h - 0.2, 0); g.add(head); head.userData.fanHead = true;
      const cage = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 6, 30), M(c)); cage.position.z = 0.05; head.add(cage);
      const blades = new THREE.Group(); blades.position.z = 0.05; head.add(blades); blades.userData.blades = true;
      for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0xb8d8f0, { t: 0.75 })); b.scale.set(0.6, 1.6, 0.15); b.position.set(Math.sin(k * 1.2566) * 0.09, Math.cos(k * 1.2566) * 0.09, 0); b.rotation.z = -k * 1.2566; blades.add(b); }
      const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 12), M(c)); mot.rotation.x = Math.PI / 2; mot.position.z = -0.03; head.add(mot);
      break;
    }
    case 'heater': { RB(w, h, d, c, 0, h / 2, 0, 0.04); for (let k = 0; k < 5; k++) { const bar = B(w * 0.8, 0.02, 0.01, 0x3a1a10, 0, h * 0.25 + k * h * 0.12, d / 2 + 0.002, { e: 0xff5a1a, ei: 0 }); bar.userData.heat = true; } break; }
    case 'bath': {
      RB(w, h, d, c === 0x26262a ? 0x3a3a3e : 0xf4f4f2, 0, h / 2, 0, 0.06, { r: 0.2 });
      const water = B(w - 0.12, 0.02, d - 0.12, 0x6ac8e8, 0, h - 0.12, 0, { t: 0.0, r: 0.05 }); water.userData.water = true;
      B(w - 0.1, 0.02, d - 0.1, 0xdfe8ee, 0, 0.12, 0);
      C(0.02, 0.02, 0.25, STEEL, w / 2 - 0.15, h + 0.12, -d / 2 + 0.06, 8, { m: 1 });
      if (st.leg === 'gold' || st.leg === 'curvy') for (const sx of [-1, 1]) for (const sz of [-1, 1]) S(0.05, GOLD, sx * (w / 2 - 0.1), 0.03, sz * (d / 2 - 0.1), { m: 1, r: 0.3 });
      break;
    }
    case 'toilet': {
      const base = c === 0x26262a ? 0x3a3a3e : 0xf8f8f6;
      C(0.15, 0.12, 0.38, base, 0, 0.19, 0.05, 16); const bowl = S(0.2, base, 0, 0.4, 0.08); bowl.scale.set(1, 0.4, 1.3);
      RB(0.38, 0.4, 0.18, base, 0, 0.6, -0.25, 0.04); B(0.36, 0.03, 0.42, shade(c, 1), 0, 0.46, 0.06);
      break;
    }
    case 'kotatsu': {
      B(w, 0.03, d, c, 0, h, 0);
      const fut = B(w + 0.4, h - 0.05, d + 0.4, FABRICS[(def.pi + def.si) % 6][1], 0, (h - 0.05) / 2, 0, { r: 0.95 });
      const glow = B(w - 0.2, 0.02, d - 0.2, 0xff5a1a, 0, 0.02, 0, { e: 0xff5a1a, ei: 0, t: 0.0 }); glow.userData.heat = true;
      const mk = C(0.07, 0.07, 0.04, 0xf08a24, 0.15, h + 0.02, 0.1, 12);
      break;
    }
    case 'desk': {
      legs(w, d, h - 0.04, 0.04); RB(w, 0.04, d, c, 0, h - 0.02, 0, R * 0.4);
      B(0.5, 0.32, 0.03, BLACK, 0, h + 0.3, -d / 2 + 0.15); const sc = B(0.47, 0.28, 0.005, 0x0a1220, 0, h + 0.3, -d / 2 + 0.168, { e: 0x000000 }); sc.userData.screen = true;
      B(0.04, 0.14, 0.04, BLACK, 0, h + 0.07, -d / 2 + 0.14); B(0.4, 0.015, 0.13, 0x3a3a3e, 0, h + 0.008, 0.05); B(0.06, 0.02, 0.1, 0x3a3a3e, 0.3, h + 0.01, 0.05);
      B(0.18, 0.4, 0.42, BLACK, w / 2 - 0.15, 0.2, 0, { m: 0.4 }); B(0.005, 0.25, 0.005, 0x3affd0, w / 2 - 0.059, 0.25, 0.2, { e: 0x3affd0, ei: 1 });
      break;
    }
    case 'piano': {
      B(w, h, d * 0.55, c, 0, h / 2, -d * 0.2, { r: 0.25, m: 0.1 });
      B(w, 0.06, d, c, 0, 0.72, 0.0, { r: 0.25 });
      for (let k = 0; k < 36; k++) B(w * 0.95 / 36 - 0.003, 0.02, 0.14, 0xf8f8f4, -w * 0.475 + (k + 0.5) * w * 0.95 / 36, 0.76, d * 0.18);
      for (let k = 0; k < 36; k++) if ([1, 3, 6, 8, 10].includes(k % 12)) B(w * 0.95 / 36 * 0.6, 0.03, 0.09, 0x111111, -w * 0.475 + (k) * w * 0.95 / 36, 0.78, d * 0.15);
      for (const s of [-1, 1]) B(0.06, 0.7, d * 0.4, c, s * (w / 2 - 0.03), 0.35, d * 0.1);
      B(0.5, 0.45, 0.3, c, 0, 0.225, d * 0.9);
      break;
    }
    case 'aquarium': {
      B(w, 0.6, d, woodOf(), 0, 0.3, 0);
      B(w, 0.5, d, 0x8ad0f0, 0, 0.85, 0, { t: 0.35, r: 0.05 });
      B(w, 0.04, d, BLACK, 0, 1.12, 0); B(w - 0.04, 0.05, d - 0.04, 0xd8c8a0, 0, 0.62, 0);
      for (let k = 0; k < 4; k++) { const wd = C(0.01, 0.015, 0.25, 0x3a9a4a, -w * 0.35 + k * 0.08, 0.77, -d * 0.2, 6); }
      const fishes = new THREE.Group(); fishes.userData.fish = true; g.add(fishes);
      for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M([0xff7a2a, 0xffd23a, 0x3a8aff, 0xff3a6a, 0xffffff][k], { e: 0x111111 })); f.scale.set(1.6, 1, 0.6); f.position.set((k - 2) * 0.12, 0.75 + (k % 3) * 0.08, (k % 2 - 0.5) * 0.15); fishes.add(f); }
      const lt = B(w - 0.1, 0.02, 0.05, 0xffffff, 0, 1.1, 0, { e: 0xdff0ff, ei: 0 }); lt.userData.bulb = true;
      break;
    }
    case 'speaker': { RB(w, h, d, c, 0, h / 2, 0, 0.02); for (const [y, r] of [[h * 0.7, 0.09], [h * 0.35, 0.12]]) { const ring = new THREE.Mesh(new THREE.CircleGeometry(r, 20), M(BLACK, { r: 0.5 })); ring.position.set(0, y, d / 2 + 0.002); g.add(ring); const co = new THREE.Mesh(new THREE.CircleGeometry(r * 0.35, 14), M(0x444444, { m: 0.6 })); co.position.set(0, y, d / 2 + 0.004); g.add(co); co.userData.cone = true; } break; }
    case 'sink': {
      B(w, 0.8, d, c, 0, 0.4, 0); B(w + 0.02, 0.04, d + 0.02, 0xf4f4f2, 0, 0.82, 0);
      const bowl = S(0.2, 0xffffff, 0, 0.8, 0.03); bowl.scale.set(1.2, 0.3, 1);
      C(0.012, 0.012, 0.18, STEEL, 0, 0.92, -d / 2 + 0.1, 8, { m: 1 });
      B(w * 0.9, 0.7, 0.02, 0xdfe8f0, 0, 1.3, -d / 2 + 0.01, { m: 1, r: 0.02 });
      B(w, 0.04, 0.1, c, 0, 1.68, -d / 2 + 0.05);
      break;
    }
    // ---- テント用 ----
    case 'special': {
      if (def.id === 'sp_sleepingbag') { RB(w, 0.14, d, def.col, 0, 0.07, 0, 0.06); RB(w * 0.9, 0.12, 0.4, 0x2a4a80, 0, 0.12, -d / 2 + 0.25, 0.05); }
      if (def.id === 'sp_lantern') { C(0.08, 0.1, 0.05, 0x2a2a2a, 0, 0.025, 0, 12); const gl = C(0.07, 0.07, 0.18, 0xfff6e0, 0, 0.14, 0, 12, { e: 0xffd9a0, ei: 0, t: 0.85 }); gl.userData.bulb = true; C(0.05, 0.08, 0.05, 0x2a2a2a, 0, 0.255, 0, 12); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 14, Math.PI), M(0x888888)); hd.position.y = 0.28; g.add(hd); }
      if (def.id === 'sp_burner') { B(w, 0.06, d, 0x5a5a60, 0, 0.03, 0); C(0.08, 0.08, 0.15, 0x9aa0a8, 0, 0.13, 0, 12, { m: 0.8 }); const fl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 18), new THREE.MeshBasicMaterial({ color: 0x3a8aff, transparent: true, opacity: 0 })); fl.rotation.x = Math.PI / 2; fl.position.y = 0.22; fl.userData.flame = true; g.add(fl); C(0.1, 0.09, 0.08, 0x8a8a90, 0, 0.27, 0, 14, { m: 0.8 }); }
      if (def.id === 'sp_cooler') { RB(w, h, d, def.col, 0, h / 2, 0, 0.04); B(w, 0.06, d, 0xffffff, 0, h - 0.03, 0); }
      break;
    }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.def = def;
  return g;
}

// 家ごとの最初の家具
export const DEFAULT_FURN = {
  tent: [['sp_sleepingbag', -1.0, -0.6, 0], ['sp_lantern', 1.3, -1.4, 0], ['sp_burner', 1.2, 0.9, 0], ['sp_cooler', 0.4, -1.5, 0]],
  apt: [['bed1_0_5', -2.2, -2.8, 0], ['kitchen_1_4', 1.6, -3.6, 0], ['fridge_1_2', 2.7, -2.4, -Math.PI / 2], ['ac_1_2', 0, -3.85, 0], ['washer_1_2', 2.5, 3.2, Math.PI], ['bath_1_2', -2.0, 3.2, Math.PI], ['lowtable_0_0', 0, 0.5, 0], ['tv_1_1', 0, 2.2, Math.PI], ['pendant_0_3', 0, 0.5, 0], ['toilet_1_2', -0.4, 3.5, Math.PI]],
};
DEFAULT_FURN.kominka = [['futon_2_5', -4, -3.5, 0], ['kotatsu_2_0', 0, 0, 0], ['kitchen_2_1', 3.5, -4.6, 0], ['fridge_2_2', 5.2, -3.4, -Math.PI / 2], ['washer_2_2', 5, 4.3, Math.PI], ['bath_2_2', 3, 4.2, Math.PI], ['tv_2_1', 0, -4.6, 0], ['pendant_2_3', 0, 0, 0], ['ac_2_2', -2, -4.85, 0], ['toilet_2_2', 1, 4.5, Math.PI], ['plantL_2_1', -5.2, 4.2, 0]];
DEFAULT_FURN.cottage = [['bed2_3_5', -3.5, -2.5, 0], ['sofa2_3_3', 0, 1.5, Math.PI], ['lowtable_3_0', 0, 0.3, 0], ['kitchen_3_0', 2.8, -3.6, 0], ['fridge_3_2', 4.4, -2.6, -Math.PI / 2], ['ac_3_2', -1, -3.85, 0], ['washer_3_2', 4.2, 3.3, Math.PI], ['bath_3_2', 2, 3.2, Math.PI], ['floorlamp_3_3', -1.5, 2.5, 0], ['tv_3_0', 0, -3.4, 0], ['toilet_3_2', -0.5, 3.5, Math.PI]];
DEFAULT_FURN.mansion = [['bed2_1_0', -4, -3, 0], ['sofa3_1_0', 0, 1.8, Math.PI], ['lowtable_1_5', 0, 0.6, 0], ['tv_1_1', 0, -0.9, 0], ['tvstand_1_5', 0, -1.0, 0], ['kitchen_1_4', 3.5, -3.6, 0], ['fridge_1_2', 5.0, -2.5, -Math.PI / 2], ['ac_1_2', 0, -4.35, 0], ['washer_1_2', 5, 3.7, Math.PI], ['bath_1_2', 3, 3.7, Math.PI], ['pendant_1_0', 0, 0.6, 0], ['dtable_1_4', 3, -1, 0], ['toilet_1_2', 1, 4, Math.PI], ['plantL_1_0', -5, 3.8, 0]];
DEFAULT_FURN.house = [...DEFAULT_FURN.mansion.map(a => [a[0].replace(/_1_/, '_0_'), a[1] * 1.15, a[2] * 1.1, a[3]]), ['piano_0_1', -5.5, 4.2, Math.PI], ['bookshelf_0_0', -6.4, 0, Math.PI / 2]];
DEFAULT_FURN.tower = [...DEFAULT_FURN.mansion.map(a => [a[0].replace(/_1_/, '_5_'), a[1] * 1.3, a[2] * 1.2, a[3]]), ['aquarium_5_3', -7, 0, Math.PI / 2], ['speaker_5_1', -1.6, -1.1, 0], ['speaker_5_1', 1.6, -1.1, 0]];
DEFAULT_FURN.villa = [...DEFAULT_FURN.tower.map(a => [a[0], a[1] * 1.35, a[2] * 1.3, a[3]]), ['piano_5_5', -9, 6, Math.PI], ['couch_5_5', 4, 4, Math.PI]];
