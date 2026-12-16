// 車の物理（アーケード寄りのリアル挙動）
import * as THREE from 'three';
import * as G from './worldgen.js';
import { collidersNear } from './worldrender.js';

export class Vehicle {
  static GEARS = [0, 0.18, 0.32, 0.5, 0.68, 0.85, 1.05];
  constructor(def, model) {
    this.def = def; this.model = model;
    this.x = 0; this.z = 0; this.h = 0;          // 位置と向き（+Z が 0）
    this.vx = 0; this.vz = 0; this.vf = 0;
    this.steer = 0; this.rpm = 800; this.gear = 1; this.dir = 1; // dir: 1=前, -1=うしろ
    this.shift = 'D'; this.mgear = 1;               // シフトレバー P R D S L B M と、M のときのギア
    this.vmax = def.spd / 3.6;
    this.a0 = def.type === 'bicycle' ? 1.8 : 27.8 / def.acc * 1.9;
    this.wb = model.userData.dims.wb || 2.5;
    this.len = model.userData.dims.L; this.wid = model.userData.dims.W;
    this.brakeT = 0; this.lightsOn = false; this.impact = 0; this.onRoad = 1;
    this.roll = 0; this.pitch = 0; this.odo = 0; this.wheelRot = 0;
    this.fuelUse = 0; // このフレームで使った燃料
  }
  // 空気抵抗（その車の最高速度に合わせた強さ）＋ころがり抵抗
  // 高速の本線ではどの車も 300km/h まで出せる
  get onHw() { return this.lvl === 'h' && this.def.type !== 'bicycle'; }
  get vmaxNow() { return this.onHw ? Math.max(this.vmax, 335 / 3.6) : this.vmax; }
  get a0Now() { return this.onHw ? Math.max(this.a0, 9) : this.a0; }
  dragOf(vf, surf) { const x = Math.max(-1.6, Math.min(1.6, vf / this.vmaxNow)); return (this.def.type === 'bicycle' ? 0.5 : 0.22) * this.a0Now * x * Math.abs(x) + Math.sign(vf) * (0.25 + (1 - surf) * 1.2); }
  get speedKmh() { return Math.abs(this.vf) * 3.6; }
  update(dt, inp, state) {
    const d = this.def;
    const f = [Math.sin(this.h), Math.cos(this.h)], r = [Math.cos(this.h), -Math.sin(this.h)];
    let vf = this.vx * f[0] + this.vz * f[1], vr = this.vx * r[0] + this.vz * r[1];
    const noFuel = d.fuel > 0 && state.fuel <= 0;
    let throttle = noFuel ? 0 : inp.gas, brake = inp.brake;
    const bike = d.type === 'bicycle', sh = bike ? 'D' : this.shift;
    const GR = Vehicle.GEARS;
    if (sh === 'R') this.dir = -1;
    else if (sh !== 'D') this.dir = 1;
    // D のときだけ：止まってブレーキを押し続けるとバック（むかしからの操作）
    else if (Math.abs(vf) < 0.4 && brake > 0.5 && throttle < 0.1) { this.brakeT += dt; if (this.brakeT > 0.35) this.dir = -1; }
    else if (throttle > 0.1 && Math.abs(vf) < 0.6 && this.dir === -1 && !inp.forceR) { this.dir = 1; }
    this.revOnly = 0;
    if (sh === 'P') { this.revOnly = throttle; throttle = 0; }
    if (brake < 0.1) this.brakeT = 0;
    let acc = 0;
    this.onRoad = (this.y || 0) > 0.2 || G.roadAt(this.x, this.z) ? 1 : 0;
    const surf = this.onRoad ? 1 : (G.zoneAtPos(this.x, this.z) === G.Z.BEACH ? 0.45 : 0.62);
    let a0 = this.a0Now, vmax = this.vmaxNow * (this.onRoad ? 1 : (d.type === 'suv' ? 0.75 : 0.45));
    // ギアごとのちがい
    let eb = 0;   // エンジンブレーキ（アクセルをはなしたときの減速）
    if (sh === 'S') { a0 *= 1.22; eb = 0.6; }
    else if (sh === 'L') { vmax = Math.min(vmax, 45 / 3.6); a0 *= 1.15; eb = 2.4; }
    else if (sh === 'B') { eb = 2.0; }
    else if (sh === 'M') {
      const g = this.mgear, top = this.vmaxNow * GR[g];
      vmax = Math.min(vmax, top * 1.03);
      const fr = Math.max(0, vf) / this.vmaxNow;
      a0 *= [0, 1.55, 1.35, 1.15, 1.0, 0.9, 0.8][g] * (fr < GR[g - 1] * 0.55 && g > 2 ? 0.45 : 1);   // 速度にくらべてギアが高すぎると加速しない
      eb = 0.35 + (6 - g) * 0.45;
    }
    // クルーズコントロール：抵抗の分をちょうど打ち消すアクセルを計算して速度をキープ
    if (inp.cruise > 0 && this.dir === 1 && !noFuel) {
      const err = inp.cruise - vf, need = this.dragOf(vf, surf) + err * 1.2;
      const k = a0 * Math.max(0.05, 1 - Math.pow(Math.max(0, vf) / vmax, 2)) * (0.6 + 0.4 * surf);
      throttle = Math.max(0, Math.min(1, need / k));
      if (need < 0) brake = Math.min(0.4, -need / (9.5 * surf));
    }
    if (sh === 'R') {
      // R：アクセルでうしろへ、ブレーキで止まる
      const rmax = 6;
      if (throttle > 0) acc -= 3.8 * throttle * Math.max(0, 1 - Math.max(0, -vf) / rmax) * (0.6 + 0.4 * surf);
      if (brake > 0 && Math.abs(vf) > 0.05) acc -= Math.sign(vf) * 9.5 * brake * surf;
      if (brake > 0 && Math.abs(vf) <= 0.05) vf *= Math.max(0, 1 - dt * 8);
    } else if (sh === 'P') {
      vf *= Math.exp(-dt * 6); if (Math.abs(vf) < 0.3) vf = 0;   // パーキング：うごかない
    } else if (this.dir === 1) {
      if (eb && throttle < 0.05 && vf > 1.5 && !(inp.cruise > 0)) acc -= eb * Math.min(1, vf / 8);
      if (throttle > 0) acc += a0 * throttle * Math.max(0, 1 - Math.pow(Math.max(0, vf) / vmax, 2)) * (0.6 + 0.4 * surf);
      if (brake > 0 && vf > 0.05) acc -= 9.5 * brake * surf;
      if (brake > 0 && vf <= 0.05 && this.brakeT <= 0.35) vf *= Math.max(0, 1 - dt * 8);
    } else {
      const rmax = d.type === 'bicycle' ? 1.5 : 6;
      if (brake > 0) acc -= 3.5 * brake * Math.max(0, 1 - Math.max(0, -vf) / rmax);
      if (throttle > 0 && vf < -0.05) acc += 9.5 * throttle;
      else if (throttle > 0) { this.dir = 1; }
    }
    if (inp.hand) acc -= Math.sign(vf) * 5;
    // 抵抗
    const drag = this.dragOf(vf, surf);
    acc -= drag;
    const prev = vf;
    vf += acc * dt;
    if (this.onHw) vf = Math.min(vf, Math.max(300 / 3.6, this.vmax));
    if (sh === 'M' && vf > this.vmaxNow * GR[this.mgear] * 1.03) vf = Math.max(prev - 1.5 * dt, this.vmaxNow * GR[this.mgear] * 1.03);   // レブリミット
    if (Math.sign(prev) !== Math.sign(vf) && throttle === 0 && Math.abs(vf) < 0.3) vf = 0;
    if (Math.abs(vf) < 0.05 && throttle === 0 && brake === 0) vf = 0;
    // ハンドル
    const spd = Math.abs(vf);
    const maxSteer = THREE.MathUtils.lerp(0.62, 0.1, Math.min(1, spd / 38));
    const target = -inp.mx * maxSteer;
    this.steer += (target - this.steer) * Math.min(1, dt * (Math.abs(target) > Math.abs(this.steer) ? 5 : 8));
    // 横すべり（ハンドブレーキでドリフト）
    const grip = inp.hand ? 1.4 : 9 * surf;
    vr *= Math.exp(-grip * dt);
    const yaw = vf / this.wb * Math.tan(this.steer) * (inp.hand ? 1.35 : 1);
    this.h += yaw * dt;
    const nf = [Math.sin(this.h), Math.cos(this.h)], nr = [Math.cos(this.h), -Math.sin(this.h)];
    this.vx = nf[0] * vf + nr[0] * vr; this.vz = nf[1] * vf + nr[1] * vr;
    let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    // 燃料
    const dist = Math.hypot(nx - this.x, nz - this.z);
    this.odo += dist;
    this.fuelUse = d.fuel > 0 ? dist / (d.eff * 1000) * (0.55 + throttle * 0.9) + (state.engineOn ? dt * 0.00004 : 0) * (this.data && this.data.ac && this.data.ac.on ? 1.12 : 1) : 0;
    // 当たり判定
    this.impact = 0;
    const res = (this.y || 0) > 0.4 ? { hit: false } : collide(nx, nz, this.h, this.len, this.wid, this.vx, this.vz);
    if (res.hit) {
      nx = res.x; nz = res.z;
      const sp = Math.hypot(this.vx, this.vz);
      this.impact = Math.min(1, res.imp / 14);
      this.vx = res.vx; this.vz = res.vz;
      vf = this.vx * nf[0] + this.vz * nf[1];
    }
    this.x = nx; this.z = nz; this.vf = vf;
    // 見た目
    const m = this.model;
    m.position.set(this.x, this.y || 0, this.z);
    const latAcc = vf * yaw;
    this.roll += (THREE.MathUtils.clamp(-latAcc * 0.012, -0.08, 0.08) - this.roll) * Math.min(1, dt * 6);
    this.pitch += (THREE.MathUtils.clamp(-acc * 0.006, -0.05, 0.05) - this.pitch) * Math.min(1, dt * 6);
    m.rotation.set(0, this.h, 0); m.rotateZ(this.roll); m.rotateX(this.pitch + (this.slope || 0));
    if (!this.onRoad) m.position.y = Math.sin(this.odo * 3) * 0.02 * Math.min(1, spd / 5);
    const u = m.userData;
    const wr = u.dims.wr || 0.3;
    this.wheelRot += vf / wr * dt;
    for (const w of u.wheels) w.rotation.x = this.wheelRot;
    for (const p of u.steer) p.rotation.y = this.steer;
    // ウインカー（L/R はハンドルを切って戻すと自動で消える）・ハザード
    const bk = this.blinker || '';
    if (bk === 'L' || bk === 'R') {
      const into = bk === 'L' ? this.steer > 0.3 : this.steer < -0.3;
      if (into) this._bkArmed = true; else if (this._bkArmed && Math.abs(this.steer) < 0.05) { this.blinker = ''; this._bkArmed = false; }
    }
    this.blinkOn = !!this.blinker && (performance.now() % 760) < 380;
    if (u.ind && u.ind.L) { const b = this.blinker, on = this.blinkOn; u.ind.L.emissiveIntensity = on && (b === 'L' || b === 'H') ? 3 : 0.15; u.ind.R.emissiveIntensity = on && (b === 'R' || b === 'H') ? 3 : 0.15; }
    if (u.tail) u.tail.emissiveIntensity = (brake > 0.1 || this.dir === -1) ? 2.2 : (this.lightsOn ? 0.9 : 0.15);
    if (u.head) u.head.emissiveIntensity = this.lightsOn ? 2.5 : 0.2;
    // 回転数とギア（表示と音）
    if (bike) { this.gear = this.dir === -1 ? 'R' : 1; this.rpm = 1000 + spd * 120; }
    else if (sh === 'P') { this.gear = 'P'; this.rpm = 800 + this.revOnly * 5200; }
    else if (sh === 'M') {
      const g = this.mgear, fr = spd / this.vmaxNow; this.gear = g;
      this.rpm = Math.min(7400, 850 + (fr / GR[g]) * 6400 * (0.5 + 0.5 * Math.max(throttle, 0.35)));
      if (spd < 0.5) this.rpm = 800 + throttle * 2500;
    } else if (d.ev) { this.gear = this.dir === -1 ? 'R' : 1; this.rpm = 1000 + spd * 120; }
    else {
      const gears = GR, lim = sh === 'L' ? 2 : 6, late = sh === 'S' ? 0.78 : 1;
      let g = 1; const fr = spd / this.vmaxNow;
      while (g < lim && fr > gears[g] * late) g++;
      this.gear = this.dir === -1 ? 'R' : g;
      const lo = gears[g - 1] * late, hi = gears[g] * late;
      this.rpm = this.dir === -1 ? 1500 + spd * 300 : 850 + ((fr - lo) / (hi - lo)) * 5200 * (0.4 + 0.6 * Math.max(throttle, 0.3));
      if (spd < 0.5) this.rpm = 800 + throttle * 2500;
    }
    return { acc, yaw };
  }
  // 自動駐車など：物理を使わずに、決めた位置へ動かす（見た目も更新）
  scripted(x, z, h, vf, dt) {
    const dh = Math.atan2(Math.sin(h - this.h), Math.cos(h - this.h));
    this.steer += ((Math.abs(vf) > 0.05 ? THREE.MathUtils.clamp(dh / Math.max(0.02, Math.abs(vf) * dt) * this.wb * Math.sign(vf), -0.6, 0.6) : this.steer) - this.steer) * Math.min(1, dt * 6);
    this.x = x; this.z = z; this.h = h; this.vf = vf; this.vx = Math.sin(h) * vf; this.vz = Math.cos(h) * vf;
    const m = this.model; m.position.set(x, this.y || 0, z); m.rotation.set(0, h, 0);
    const u = m.userData; this.wheelRot += vf / (u.dims.wr || 0.3) * dt; for (const w of u.wheels) w.rotation.x = this.wheelRot; for (const p of u.steer) p.rotation.y = this.steer;
    if (u.tail) u.tail.emissiveIntensity = vf < 0 ? 2.2 : (this.lightsOn ? 0.9 : 0.15);
    this.blinkOn = !!this.blinker && (performance.now() % 760) < 380;
    if (u.ind && u.ind.L) { const b = this.blinker, on = this.blinkOn; u.ind.L.emissiveIntensity = on && (b === 'L' || b === 'H') ? 3 : 0.15; u.ind.R.emissiveIntensity = on && (b === 'R' || b === 'H') ? 3 : 0.15; }
    this.gear = vf < 0 ? 'R' : 1; this.rpm = 900 + Math.abs(vf) * 200; this.fuelUse = 0; this.impact = 0;
  }
  place(x, z, h) { this.x = x; this.z = z; this.h = h; this.vx = this.vz = this.vf = 0; this.model.position.set(x, 0, z); this.model.rotation.set(0, h, 0); }
}

// 車の形を前後2つの円で近似して、建物・水・場外とぶつかる
export function collide(x, z, h, len, wid, vx, vz) {
  const f = [Math.sin(h), Math.cos(h)];
  const rad = wid * 0.5 + 0.05, off = Math.max(0, len / 2 - rad);
  const out = { hit: false, x, z, vx, vz, imp: 0 };
  for (let it = 0; it < 2; it++) {
    for (const s of [off, -off, 0]) {
      const cx = out.x + f[0] * s, cz = out.z + f[1] * s;
      const boxes = collidersNear(cx, cz, rad + 2);
      for (const b of boxes) {
        const px = Math.max(b.x0, Math.min(cx, b.x1)), pz = Math.max(b.z0, Math.min(cz, b.z1));
        let dx = cx - px, dz = cz - pz; const d = Math.hypot(dx, dz);
        if (d < rad) {
          let nx, nz, pen;
          if (d > 1e-4) { nx = dx / d; nz = dz / d; pen = rad - d; }
          else { // 中に入りこんだ
            const l = cx - b.x0, r = b.x1 - cx, t = cz - b.z0, bb = b.z1 - cz, m = Math.min(l, r, t, bb);
            nx = m === l ? -1 : m === r ? 1 : 0; nz = m === t ? -1 : m === bb ? 1 : 0; pen = m + rad;
          }
          resolve(out, nx, nz, pen);
        }
      }
      // 水と場外：周りの点をしらべる
      for (const [ox, oz] of [[rad, 0], [-rad, 0], [0, rad], [0, -rad]]) {
        const qx = cx + ox, qz = cz + oz;
        if (G.blockedWater(qx, qz) || !G.inBounds(qx, qz)) {
          const len2 = Math.hypot(ox, oz); resolve(out, -ox / len2, -oz / len2, 0.25);
        }
      }
    }
  }
  return out;
}
function resolve(out, nx, nz, pen) {
  out.hit = true;
  out.x += nx * pen; out.z += nz * pen;
  const vn = out.vx * nx + out.vz * nz;
  if (vn < 0) {
    out.imp = Math.max(out.imp, -vn);
    out.vx -= (1.25) * vn * nx; out.vz -= (1.25) * vn * nz;
    out.vx *= 0.82; out.vz *= 0.82;
  }
}
// 人（歩き）用のかんたんな当たり判定
export function collideWalker(x, z, r = 0.35) {
  const out = { hit: false, x, z, vx: 0, vz: 0, imp: 0 };
  for (const b of collidersNear(x, z, 2)) {
    const px = Math.max(b.x0, Math.min(out.x, b.x1)), pz = Math.max(b.z0, Math.min(out.z, b.z1));
    const dx = out.x - px, dz = out.z - pz, d = Math.hypot(dx, dz);
    if (d < r) {
      if (d > 1e-4) { out.x = px + dx / d * r; out.z = pz + dz / d * r; }
      else { const l = out.x - b.x0, rr = b.x1 - out.x, t = out.z - b.z0, bb = b.z1 - out.z, m = Math.min(l, rr, t, bb); if (m === l) out.x = b.x0 - r; else if (m === rr) out.x = b.x1 + r; else if (m === t) out.z = b.z0 - r; else out.z = b.z1 + r; }
      out.hit = true;
    }
  }
  return out;
}
