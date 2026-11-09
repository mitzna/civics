// שכבת נתונים: Firebase Realtime Database (בכיתה) או מצב מקומי (בדיקה בלשוניות של אותו דפדפן)
import { FIREBASE_CONFIG } from './config.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

export async function createBackend() {
  if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.databaseURL) {
    return firebaseBackend();
  }
  return localBackend();
}

async function firebaseBackend() {
  const { initializeApp } = await import(FB + 'firebase-app.js');
  const { getAuth, signInAnonymously, onAuthStateChanged } = await import(FB + 'firebase-auth.js');
  const db_ = await import(FB + 'firebase-database.js');
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const db = db_.getDatabase(app);
  const uid = await new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, u => { if (u) { stop(); resolve(u.uid); } });
    signInAnonymously(auth).catch(reject);
  });
  const r = p => db_.ref(db, p);
  return {
    mode: 'firebase',
    uid,
    async getMeta(code) { const s = await db_.get(r(`rooms/${code}/meta`)); return s.val(); },
    async setMeta(code, meta) { await db_.set(r(`rooms/${code}/meta`), meta); },
    async updateMeta(code, patch) { await db_.update(r(`rooms/${code}/meta`), patch); },
    watchMeta(code, cb) { return db_.onValue(r(`rooms/${code}/meta`), s => cb(s.val())); },
    async vote(code, round, value) { await db_.set(r(`rooms/${code}/votes/${round}/${uid}`), value); },
    watchVotes(code, round, cb) { return db_.onValue(r(`rooms/${code}/votes/${round}`), s => cb(s.val() || {})); },
    async getVotes(code, round) { const s = await db_.get(r(`rooms/${code}/votes/${round}`)); return s.val() || {}; }
  };
}

// מצב מקומי: localStorage + BroadcastChannel. כל לשונית היא "טלפון" נפרד.
function localBackend() {
  const KEY = 'pizzavote_local_db';
  let uid;
  try {
    uid = sessionStorage.getItem('pv_uid');
    if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('pv_uid', uid); }
  } catch (e) { uid = 'u' + Math.random().toString(36).slice(2, 10); }
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const write = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} ch && ch.postMessage('x'); fire(); };
  const get = (d, path) => path.split('/').reduce((o, k) => (o == null ? undefined : o[k]), d);
  const put = (d, path, v) => {
    const ks = path.split('/'); let o = d;
    ks.slice(0, -1).forEach(k => { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; });
    o[ks[ks.length - 1]] = v;
  };
  const listeners = new Set();
  const fire = () => { const d = read(); listeners.forEach(l => l(d)); };
  let ch = null;
  try { ch = new BroadcastChannel('pizzavote'); ch.onmessage = fire; } catch (e) {}
  window.addEventListener('storage', e => { if (e.key === KEY) fire(); });
  const watch = (path, cb, dflt) => {
    const l = d => cb(get(d, path) ?? dflt);
    listeners.add(l); l(read());
    return () => listeners.delete(l);
  };
  return {
    mode: 'local',
    uid,
    async getMeta(code) { return get(read(), `rooms/${code}/meta`) ?? null; },
    async setMeta(code, meta) { const d = read(); put(d, `rooms/${code}/meta`, meta); write(d); },
    async updateMeta(code, patch) {
      const d = read(); const m = get(d, `rooms/${code}/meta`) || {};
      put(d, `rooms/${code}/meta`, Object.assign(m, patch)); write(d);
    },
    watchMeta(code, cb) { return watch(`rooms/${code}/meta`, cb, null); },
    async vote(code, round, value) {
      const d = read();
      if (get(d, `rooms/${code}/meta/open`) !== round) throw new Error('closed');
      put(d, `rooms/${code}/votes/${round}/${uid}`, value); write(d);
    },
    watchVotes(code, round, cb) { return watch(`rooms/${code}/votes/${round}`, cb, {}); },
    async getVotes(code, round) { return get(read(), `rooms/${code}/votes/${round}`) || {}; }
  };
}
