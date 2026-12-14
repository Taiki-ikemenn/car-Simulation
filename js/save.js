// セーブ：たいアカウント（Firebase プロジェクト tai-account）＋ 端末内の自動保存
// 使用料を抑えるため：クラウドへの書き込みは「変更があったときだけ・最短3分おき」＋手動保存＋タイトルに戻るとき
const firebaseConfig = {
  apiKey: 'AIzaSyDNKPM8KCe6RGWuaQOUDorBtjCD3IGoe1E',
  authDomain: 'tai-account.firebaseapp.com',
  projectId: 'tai-account',
  storageBucket: 'tai-account.firebasestorage.app',
  messagingSenderId: '579819210756',
  appId: '1:579819210756:web:7eba19a9d4c2ac7697cd51',
};
const V = '10.12.2';
const LOCAL_KEY = 'carsim_save_v1';
export const cloud = { ready: false, user: null, name: '', fb: null, lastCloud: 0, dirty: false, writes: 0, error: '' };
let F = {};

export async function initCloud(onUser) {
  try {
    const [app, auth, fs] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
    ]);
    F = { ...app, ...auth, ...fs };
    const a = F.initializeApp(firebaseConfig);
    cloud.auth = F.getAuth(a); cloud.db = F.getFirestore(a);
    try { await F.getRedirectResult(cloud.auth); } catch (e) { cloud.error = friendlyError(e); }
    F.onAuthStateChanged(cloud.auth, async (u) => {
      cloud.user = u;
      if (u) {
        cloud.name = u.displayName || (u.email ? u.email.split('@')[0] : 'プレイヤー');
        try { const s = await F.getDoc(F.doc(cloud.db, 'users', u.uid)); if (s.exists() && s.data().name) cloud.name = s.data().name; } catch {}
      }
      onUser && onUser(u);
    });
    cloud.ready = true;
  } catch (e) {
    cloud.error = 'オフラインのため、たいアカウントに接続できません（端末内に保存します）';
    onUser && onUser(null);
  }
}
export async function loginEmail(email, pass, create) {
  if (!cloud.ready) throw new Error(cloud.error || '接続を準備しています');
  try {
    if (create) await F.createUserWithEmailAndPassword(cloud.auth, email, pass);
    else await F.signInWithEmailAndPassword(cloud.auth, email, pass);
  } catch (e) { throw new Error(friendlyError(e)); }
}
export async function loginGoogle() {
  if (!cloud.ready) throw new Error(cloud.error || '接続を準備しています');
  const p = new F.GoogleAuthProvider();
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  try {
    if (standalone) await F.signInWithRedirect(cloud.auth, p);
    else await F.signInWithPopup(cloud.auth, p);
  } catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') await F.signInWithRedirect(cloud.auth, p);
    else throw new Error(friendlyError(e));
  }
}
export async function logout() { if (cloud.auth) await F.signOut(cloud.auth); }
function friendlyError(err) {
  const map = {
    'auth/invalid-email': 'メールアドレスの形が正しくありません',
    'auth/user-not-found': 'そのメールアドレスは登録されていません',
    'auth/wrong-password': 'パスワードが違います',
    'auth/invalid-credential': 'メールアドレスかパスワードが違います',
    'auth/email-already-in-use': 'そのメールアドレスはすでに使われています',
    'auth/weak-password': 'パスワードは6文字以上にしてください',
    'auth/popup-closed-by-user': 'ログイン画面が閉じられました',
    'auth/network-request-failed': '通信エラーです。ネットワークを確認してください',
    'auth/unauthorized-domain': 'このドメインがFirebaseの承認済みドメインに入っていません（Authentication → 設定 → 承認済みドメイン）',
  };
  return map[err && err.code] || (err && err.message) || 'エラーが発生しました';
}

// ---------- 保存と読み込み ----------
export function saveLocal(data) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(data)); return true; } catch { return false; }
}
export function loadLocal() {
  try { const s = localStorage.getItem(LOCAL_KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}
export function clearLocal() { try { localStorage.removeItem(LOCAL_KEY); } catch {} }
let profileExtra = () => ({});
export function setProfileExtra(fn) { profileExtra = fn; }
export async function topProfiles(field, dir = 'desc', n = 20) {
  if (!cloud.db) throw new Error('ランキングを見るには、たいアカウントでログインしてください');
  const q = F.query(F.collection(cloud.db, 'carsim_profiles'), F.orderBy(field, dir), F.limit(n));
  const r = await F.getDocs(q); return r.docs.map(d => ({ uid: d.id, ...d.data() }));
}
export function myUid() { return cloud.user ? cloud.user.uid : null; }
export async function saveCloud(data, force = false) {
  if (!cloud.user || !cloud.db) return { ok: false, reason: 'ログインしていません' };
  const now = Date.now();
  if (!force && now - cloud.lastCloud < 180000) return { ok: false, reason: 'wait' };
  try {
    const json = JSON.stringify(data);
    if (json.length > 900000) return { ok: false, reason: 'データが大きすぎます' };
    await F.setDoc(F.doc(cloud.db, 'carsim_saves', cloud.user.uid), { data: json, v: 1, name: cloud.name, updatedAt: F.serverTimestamp() });
    // フレンド用の公開プロフィール（小さいデータ）
    await F.setDoc(F.doc(cloud.db, 'carsim_profiles', cloud.user.uid), {
      name: data.profileName || cloud.name, code: friendCode(cloud.user.uid), money: Math.round(data.money), car: data.carName || '', home: data.homeName || '',
      days: data.day || 1, mood: Math.round(data.stats ? data.stats.mood : 50), status: data.status || '', updatedAt: F.serverTimestamp(), ...(() => { try { return profileExtra(data); } catch { return {}; } })(),
    });
    cloud.lastCloud = now; cloud.dirty = false; cloud.writes += 2;
    return { ok: true };
  } catch (e) { return { ok: false, reason: friendlyError(e) }; }
}
export async function loadCloud() {
  if (!cloud.user || !cloud.db) return null;
  try {
    const s = await F.getDoc(F.doc(cloud.db, 'carsim_saves', cloud.user.uid));
    if (!s.exists()) return null;
    return JSON.parse(s.data().data);
  } catch (e) { cloud.error = friendlyError(e); return null; }
}
// ---------- フレンド ----------
export function friendCode(uid) {
  let h = 0; for (const ch of uid) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let k = 0; k < 6; k++) { s += A[h % A.length]; h = Math.floor(h / A.length) ^ (k * 2654435761 >>> 0); h >>>= 0; }
  return s;
}
export async function findFriend(code) {
  if (!cloud.db) throw new Error('ログインが必要です');
  const q = F.query(F.collection(cloud.db, 'carsim_profiles'), F.where('code', '==', code.toUpperCase()), F.limit(1));
  const r = await F.getDocs(q);
  if (r.empty) return null;
  const d = r.docs[0]; return { uid: d.id, ...d.data() };
}
export async function getProfiles(uids) {
  if (!cloud.db) return [];
  const out = [];
  for (const u of uids.slice(0, 20)) { try { const s = await F.getDoc(F.doc(cloud.db, 'carsim_profiles', u)); if (s.exists()) out.push({ uid: u, ...s.data() }); } catch {} }
  return out;
}
export async function sendMail(toUid, text) {
  if (!cloud.user) throw new Error('ログインが必要です');
  await F.setDoc(F.doc(cloud.db, 'carsim_mail', toUid), { list: F.arrayUnion({ from: cloud.user.uid, name: cloud.name, text: text.slice(0, 120), at: Date.now() }) }, { merge: true });
}
// ポスト：手紙・プレゼント（item: {id, n, ic}）
export async function sendPost(toUid, text, item) {
  if (!cloud.user) throw new Error('ログインが必要です');
  const m = { from: cloud.user.uid, name: cloud.name, text: String(text || '').slice(0, 200), at: Date.now() };
  if (item) m.item = { id: item.id, n: item.n, ic: item.ic || 'gift' };
  await F.setDoc(F.doc(cloud.db, 'carsim_mail', toUid), { list: F.arrayUnion(m) }, { merge: true });
}
export async function readMail() {
  if (!cloud.user) return [];
  try { const s = await F.getDoc(F.doc(cloud.db, 'carsim_mail', cloud.user.uid)); return s.exists() ? (s.data().list || []).slice(-30).reverse() : []; } catch { return []; }
}

// ---------- アルバム（写真は端末内 IndexedDB に保存。クラウドの容量を使いません） ----------
let idb;
function openDB() {
  return idb || (idb = new Promise((res, rej) => { const r = indexedDB.open('carsim_album', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
}
export async function addPhoto(dataUrl, meta) {
  const db = await openDB();
  return new Promise((res) => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').put({ id: Date.now(), dataUrl, ...meta }); tx.oncomplete = () => res(true); tx.onerror = () => res(false); });
}
export async function listPhotos() {
  const db = await openDB();
  return new Promise((res) => { const tx = db.transaction('photos', 'readonly'); const r = tx.objectStore('photos').getAll(); r.onsuccess = () => res(r.result.reverse()); r.onerror = () => res([]); });
}
export async function deletePhoto(id) {
  const db = await openDB();
  return new Promise((res) => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').delete(id); tx.oncomplete = () => res(true); });
}

// ---------- オンライン：同じ部屋のフレンドと同じ街で遊ぶ ----------
// carsim_rooms/{部屋コード}/players/{uid}  に位置を書く（使用量を抑えるため最短1秒おき・止まっていれば15秒おき）
export const room = { code: null, unsub: null, players: new Map(), lastW: 0, lastKey: '', onChange: null };
export async function joinRoom(code, onChange) {
  if (!cloud.user || !cloud.db) throw new Error('オンラインで遊ぶには、たいアカウントでログインしてください');
  await leaveRoom();
  room.code = code.toUpperCase(); room.onChange = onChange; room.players.clear();
  const col = F.collection(cloud.db, 'carsim_rooms', room.code, 'players');
  room.unsub = F.onSnapshot(col, (snap) => {
    snap.docChanges().forEach(ch => { const id = ch.doc.id; if (id === cloud.user.uid) return; if (ch.type === 'removed') room.players.delete(id); else room.players.set(id, ch.doc.data()); });
    room.onChange && room.onChange();
  }, (e) => { cloud.error = friendlyError(e); });
}
export async function leaveRoom() {
  if (room.unsub) { room.unsub(); room.unsub = null; }
  if (room.code && cloud.user) { try { await F.deleteDoc(F.doc(cloud.db, 'carsim_rooms', room.code, 'players', cloud.user.uid)); } catch {} }
  room.code = null; room.players.clear(); room.lastKey = '';
}
export function pushState(st) {
  if (!room.code || !cloud.user) return;
  const now = Date.now();
  const key = [Math.round(st.x), Math.round(st.z), Math.round(st.h * 10), st.mode, st.msg || ''].join(',');
  const moved = key !== room.lastKey;
  if ((moved && now - room.lastW < 1000) || (!moved && now - room.lastW < 15000)) return;
  room.lastW = now; room.lastKey = key;
  F.setDoc(F.doc(cloud.db, 'carsim_rooms', room.code, 'players', cloud.user.uid), { ...st, name: cloud.name, t: now }).then(() => { cloud.writes++; }).catch(() => {});
}
