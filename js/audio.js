// 音：エンジン音・効果音・BGM（すべて Web Audio で合成。音声ファイルなし）
let musG, ac, master, sfxG, engG, bgmG, eng = null, started = false;
export const vol = { master: 0.8, sfx: 0.8, engine: 0.6, bgm: 0.35, music: 0.6 };
export function initAudio() {
  if (started) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.connect(ac.destination);
    sfxG = ac.createGain(); sfxG.connect(master);
    engG = ac.createGain(); engG.connect(master);
    bgmG = ac.createGain(); bgmG.connect(master);
    musG = ac.createGain(); musG.connect(master); musG.gain.value = vol.music;
    applyVol(); started = true;
  } catch {}
}
export function applyVol() { if (!started) return; master.gain.value = vol.master; sfxG.gain.value = vol.sfx; engG.gain.value = vol.engine; bgmG.gain.value = vol.bgm * 0.5; if (musG) musG.gain.value = vol.music; }
function tone(f, t0, dur, type = 'sine', g = 0.2, dest = sfxG, f2) {
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(g, t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn); gn.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, g = 0.2, freq = 1000, q = 1, t0 = ac.currentTime, dest = sfxG) {
  const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(); s.buffer = b;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const gn = ac.createGain(); gn.gain.setValueAtTime(g, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(gn); gn.connect(dest); s.start(t0);
}
// 踏切のカンカン（金属っぽい音。v=大きさ 0..1）
export function kan(v = 1) {
  if (!started) return; const t = ac.currentTime, g = 0.05 + 0.2 * v;
  tone(760, t, 0.32, 'triangle', g); tone(1140, t, 0.26, 'sine', g * 0.6); tone(1690, t, 0.16, 'sine', g * 0.35); tone(2480, t, 0.08, 'sine', g * 0.2); noise(0.03, g * 0.5, 3200, 2, t);
}
export function sfx(name) {
  if (name === 'kan') return kan(1);
  if (!started) return; const t = ac.currentTime;
  switch (name) {
    case 'click': tone(880, t, 0.06, 'triangle', 0.12); break;
    case 'open': tone(520, t, 0.08, 'sine', 0.12); tone(780, t + 0.06, 0.1, 'sine', 0.12); break;
    case 'close': tone(700, t, 0.07, 'sine', 0.1); tone(460, t + 0.05, 0.09, 'sine', 0.1); break;
    case 'coin': tone(1320, t, 0.08, 'square', 0.08); tone(1760, t + 0.07, 0.25, 'square', 0.08); break;
    case 'buy': tone(660, t, 0.1, 'triangle', 0.15); tone(880, t + 0.08, 0.1, 'triangle', 0.15); tone(1320, t + 0.16, 0.2, 'triangle', 0.15); break;
    case 'error': tone(220, t, 0.18, 'square', 0.08); tone(180, t + 0.15, 0.22, 'square', 0.08); break;
    case 'horn': tone(392, t, 0.45, 'sawtooth', 0.12); tone(494, t, 0.45, 'sawtooth', 0.1); break;
    case 'bike': tone(2600, t, 0.08, 'sine', 0.12); tone(2600, t + 0.12, 0.08, 'sine', 0.12); break;
    case 'splash': noise(0.5, 0.35, 900, 0.7); break;
    case 'bite': tone(1200, t, 0.05, 'square', 0.1); tone(1200, t + 0.09, 0.05, 'square', 0.1); break;
    case 'catch': [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.08, 0.18, 'triangle', 0.14)); break;
    case 'dig': noise(0.18, 0.3, 400, 1.5); break;
    case 'crash': noise(0.45, 0.5, 300, 0.6); tone(90, t, 0.3, 'square', 0.15, sfxG, 50); break;
    case 'door': tone(300, t, 0.12, 'triangle', 0.15, sfxG, 200); noise(0.1, 0.12, 2000, 2, t + 0.1); break;
    case 'chop': noise(0.07, 0.35, 1400, 0.8, t); tone(140, t, 0.08, 'triangle', 0.2); break;
    case 'stamp': noise(0.08, 0.25, 900, 0.5, t); tone(180, t, 0.08, 'square', 0.12); break;
    case 'boom': tone(70, t, 0.5, 'sine', 0.25, undefined, 35); noise(0.4, 0.12, 400, 0.6, t); break;
    case 'gate': tone(1320, t, 0.12, 'square', 0.06); tone(990, t + 0.13, 0.16, 'square', 0.06); break;
    case 'bell': tone(1568, t, 0.3, 'sine', 0.12); tone(1175, t + 0.18, 0.4, 'sine', 0.12); break;
    case 'tick': tone(1900, t, 0.018, 'square', 0.05); break;
    case 'tock': tone(1500, t, 0.018, 'square', 0.04); break;
    case 'switch': tone(1500, t, 0.03, 'square', 0.08); break;
    case 'beep': tone(1000, t, 0.12, 'sine', 0.12); break;
    case 'scan': tone(1800, t, 0.07, 'square', 0.07); break;
    case 'level': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.1, 0.3, 'triangle', 0.13)); break;
    case 'eat': for (let i = 0; i < 3; i++) noise(0.06, 0.25, 1800, 3, t + i * 0.15); break;
    case 'sleep': [523, 440, 349].forEach((f, i) => tone(f, t + i * 0.3, 0.5, 'sine', 0.12)); break;
    case 'water': noise(1.2, 0.15, 1500, 0.5); break;
    case 'shutter': noise(0.05, 0.4, 3000, 1); noise(0.06, 0.3, 2000, 1, t + 0.08); break;
    case 'fanfare': [523, 523, 784, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.12, 0.25, 'square', 0.07)); break;
  }
}
// ピアノ（家具のピアノで遊ぶ）
export function pianoNote(n) { if (!started) return; const f = 261.63 * Math.pow(2, n / 12), t = ac.currentTime; tone(f, t, 1.2, 'triangle', 0.18); tone(f * 2, t, 0.6, 'sine', 0.05); }
// エンジン
export function engine(on, rpm = 800, load = 0, ev = false, bicycle = false) {
  if (!started) return;
  if (!on || bicycle) { if (eng) { eng.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); } return; }
  if (!eng) {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(engG); o1.start(); o2.start();
    eng = { o1, o2, f, g };
  }
  const t = ac.currentTime;
  if (ev) { eng.o1.type = 'sine'; eng.o2.type = 'sine'; eng.o1.frequency.setTargetAtTime(200 + rpm * 0.12, t, 0.05); eng.o2.frequency.setTargetAtTime(400 + rpm * 0.24, t, 0.05); eng.f.frequency.setTargetAtTime(2500, t, 0.1); eng.g.gain.setTargetAtTime(0.02 + load * 0.03, t, 0.1); return; }
  eng.o1.type = 'sawtooth'; eng.o2.type = 'square';
  const base = rpm / 60 * 2;
  eng.o1.frequency.setTargetAtTime(base, t, 0.04); eng.o2.frequency.setTargetAtTime(base * 0.5, t, 0.04);
  eng.f.frequency.setTargetAtTime(400 + rpm * 0.25 + load * 600, t, 0.06);
  eng.g.gain.setTargetAtTime(0.05 + load * 0.07, t, 0.08);
}
// やさしいBGM（コード進行をくりかえす）
let bgmTimer = null, bgmOn = false;
export function bgm(on) {
  if (!started) return;
  if (on === bgmOn) return; bgmOn = on;
  if (!on) { clearInterval(bgmTimer); bgmTimer = null; return; }
  const chords = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 349.2]];
  let step = 0;
  const play = () => {
    const t = ac.currentTime, c = chords[Math.floor(step / 4) % 4];
    c.forEach((f, i) => tone(f, t + i * 0.02, 1.9, 'sine', 0.035, bgmG));
    tone(c[0] / 2, t, 1.9, 'triangle', 0.05, bgmG);
    const mel = [c[2], c[3], c[1] * 2, c[2]][step % 4];
    if (step % 2 === 0) tone(mel * 2, t + 0.5, 0.6, 'triangle', 0.025, bgmG);
    step++;
  };
  play(); bgmTimer = setInterval(play, 2000);
}

// ---------- 音楽アプリ（その場で作曲して流す） ----------
export const SONGS = [
  { n: 'あさのドライブ', a: 'まちライフ楽団', bpm: 112, key: 0, minor: false, prog: [0, 4, 5, 3], lead: 'triangle', drums: 1, seed: 3 },
  { n: 'ゆうやけ通り', a: 'ぽかぽかバンド', bpm: 84, key: 5, minor: false, prog: [0, 5, 3, 4], lead: 'sine', drums: 1, seed: 11 },
  { n: 'よるのハイウェイ', a: 'ネオンサウンズ', bpm: 124, key: 9, minor: true, prog: [0, 5, 2, 6], lead: 'square', drums: 2, seed: 7 },
  { n: 'ぽかぽか公園', a: 'こもれびトリオ', bpm: 96, key: 7, minor: false, prog: [0, 3, 4, 0], lead: 'triangle', drums: 0, seed: 21 },
  { n: 'うみかぜ', a: 'サンゴ島ブラザーズ', bpm: 100, key: 2, minor: false, prog: [0, 3, 0, 4], lead: 'sine', drums: 1, seed: 31 },
  { n: 'はれのちスキップ', a: 'まちライフ楽団', bpm: 136, key: 4, minor: false, prog: [0, 4, 5, 4], lead: 'square', drums: 2, seed: 41 },
  { n: 'しずかな森', a: 'みどり島アンサンブル', bpm: 72, key: 2, minor: true, prog: [0, 5, 3, 4], lead: 'sine', drums: 0, seed: 53 },
  { n: 'まちのビート', a: 'ネオンサウンズ', bpm: 118, key: 0, minor: true, prog: [0, 0, 5, 6], lead: 'sawtooth', drums: 2, seed: 61 },
  { n: 'ねむれない夜', a: 'ほしぞら島レコード', bpm: 66, key: 8, minor: false, prog: [0, 3, 1, 4], lead: 'sine', drums: 0, seed: 71 },
  { n: 'おまつりマーチ', a: 'こもれびトリオ', bpm: 128, key: 7, minor: false, prog: [0, 4, 0, 4], lead: 'triangle', drums: 2, seed: 83 },
];
export const music = { on: false, idx: 0, step: 0, next: 0, timer: null, shuffle: false, startAt: 0 };
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
const rnd = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
function songNote(S, deg, oct) { const sc = S.minor ? MIN : MAJ, d = ((deg % 7) + 7) % 7, o = Math.floor(deg / 7); return 261.63 * Math.pow(2, (S.key + sc[d]) / 12 + oct + o); }
function musicStep(S, step, t) {
  const e8 = 60 / S.bpm / 2, bar = Math.floor(step / 8), b8 = step % 8, root = S.prog[bar % S.prog.length];
  if (b8 === 0) for (const k of [0, 2, 4]) tone(songNote(S, root + k, -1), t, e8 * 8, 'sine', 0.03, musG);
  if (b8 === 0 || b8 === 4 || (S.drums === 2 && b8 === 6)) tone(songNote(S, root, -2), t, e8 * 1.8, 'triangle', 0.09, musG);
  // メロディ（16小節でくり返す）
  const ph = step % 128, r = rnd(ph, S.seed);
  if (r < (S.bpm > 110 ? 0.62 : 0.5) && !(b8 % 2 && r > 0.35)) {
    const deg = root + [0, 2, 4, 7, 4, 2, 1, 3][Math.floor(rnd(ph, S.seed + 1) * 8)];
    tone(songNote(S, deg, 0), t, e8 * (1 + Math.floor(rnd(ph, S.seed + 2) * 2)), S.lead, S.lead === 'square' || S.lead === 'sawtooth' ? 0.025 : 0.06, musG);
  }
  if (S.drums) {
    if (b8 === 0 || b8 === 4) tone(120, t, 0.18, 'sine', 0.22, musG, 45);
    if (b8 === 2 || b8 === 6) noise(0.12, 0.09, 1800, 0.8, t, musG);
    if (S.drums === 2 || b8 % 2 === 0) noise(0.04, 0.035, 8000, 1.2, t, musG);
  }
}
export function musicPlay(i = music.idx) {
  initAudio(); if (!started) return;
  music.idx = (i + SONGS.length) % SONGS.length; music.on = true; music.step = 0; music.next = ac.currentTime + 0.1; music.startAt = ac.currentTime;
  clearInterval(music.timer);
  music.timer = setInterval(() => {
    const S = SONGS[music.idx];
    while (music.next < ac.currentTime + 0.3) { musicStep(S, music.step, music.next); music.next += 60 / S.bpm / 2; music.step++; }
    // 1曲 64小節で次の曲へ
    if (music.step >= 8 * 64) musicPlay(music.shuffle ? Math.floor(Math.random() * SONGS.length) : music.idx + 1);
  }, 90);
}
export function musicStop() { music.on = false; clearInterval(music.timer); music.timer = null; }
export function musicPos() { if (!music.on) return 0; return music.step / (8 * 64); }
// サイレン（パトカー：ウーウー、救急車：ピーポー、消防車：ウーカンカン）。vol 0 で止まる
let sir = null;
export function siren(vol, kind = 'police') {
  if (!started) return;
  if (!sir) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; g.gain.value = 0; o.connect(g); g.connect(sfxG); o.start(); sir = { o, g, t: 0 }; }
  const t = ac.currentTime;
  sir.g.gain.setTargetAtTime(Math.min(0.12, vol * 0.12), t, 0.1);
  if (vol <= 0.001) return;
  const ph = t % (kind === 'amb' ? 1.2 : 3);
  const f = kind === 'amb' ? (ph < 0.6 ? 960 : 770) : kind === 'fire' ? 600 + Math.sin(t * 2) * 300 : 650 + Math.sin(t * Math.PI * 2 / 3 - Math.PI / 2) * 250 + 250;
  sir.o.frequency.setTargetAtTime(f, t, kind === 'amb' ? 0.01 : 0.08);
}
