/* ============================================================
   CLOUD ACCOUNT: Google sign-in (Firebase Authentication) + the teacher's settings saved per account.
   Data lives in the same Realtime Database as the room relay, in its own branch:
     regatta/users/<uid>/settings = { meta: {updatedAt, by}, data: { ...prefs without machine-only keys } }
   Students never sign in (they join through rooms/...). Without a sign-in everything works as before, saved in this browser.
   The database is reached with plain REST + EventSource; only the sign-in uses the Firebase Auth SDK.
   ============================================================ */
import {initializeApp} from '@firebase/app';
import {getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut, onAuthStateChanged} from '@firebase/auth';
import {G, KEY_P, loadPrefs} from '../host/state.js';
import {GAME} from '../core/config.js';
import {LS} from '../core/storage.js';
import {mkCode} from '../core/util.js';
import {fbBase, fbHostName} from './firebase-relay.js';

/** settings that belong to this machine / this browser and never travel with the account */
export const LOCAL_KEYS = ['fbUrl', 'fbKey', 'fbAuthDomain', 'phoneUrl', 'peerServer', 'room', 'quality'];
const META = GAME + '_cloud', BACKUP = GAME + '_prefs_backup';
const PUSH_DELAY = 1500;

export const syncable = P => { const o = {...P}; for (const k of LOCAL_KEYS) delete o[k]; return o; };
const localPart = P => { const o = {}; for (const k of LOCAL_KEYS) if (k in P) o[k] = P[k]; return o; };
const meta = () => LS.get(META, {});
const setMeta = m => LS.set(META, {...meta(), ...m});
const device = () => { let d = meta().dev; if (!d) { d = mkCode(8); setMeta({dev: d}); } return d; };

/** Firebase project id from the database address (xxx-default-rtdb.firebaseio.com -> xxx) */
export function projectOf(dbUrl) {
  const m = fbHostName(dbUrl).replace(/^http:\/\//, '').match(/^([a-z0-9-]+?)(?:-default-rtdb)?\.(?:[a-z0-9-]+\.)?(?:firebaseio\.com|firebasedatabase\.app)/);
  return m ? m[1] : '';
}
/** read a pasted Firebase web config (the `const firebaseConfig = {...}` snippet, or JSON) */
export function parseFbConfig(txt) {
  const get = k => { const m = String(txt).match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`)); return m ? m[1] : ''; };
  const o = {fbKey: get('apiKey'), fbAuthDomain: get('authDomain'), fbUrl: get('databaseURL')};
  return o.fbKey || o.fbUrl || o.fbAuthDomain ? o : null;
}

/* ---------- the real sign-in (Firebase Auth) ---------- */
function firebaseProvider() {
  let auth = null, off = null, key = '';
  return {
    init(P, onUser) {
      const cfg = {apiKey: P.fbKey, authDomain: P.fbAuthDomain || (projectOf(P.fbUrl) ? projectOf(P.fbUrl) + '.firebaseapp.com' : ''), projectId: projectOf(P.fbUrl)};
      const k = JSON.stringify(cfg);
      if (k !== key) { key = k; if (off) off(); const app = initializeApp(cfg, 'regatta-' + mkCode(6)); auth = getAuth(app); }
      off = onAuthStateChanged(auth, u => onUser(u ? {uid: u.uid, name: u.displayName || '', email: u.email || '', photo: u.photoURL || ''} : null), e => onUser(null, e));
    },
    signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signOut: () => fbSignOut(auth),
    token: force => auth.currentUser.getIdToken(!!force),
  };
}

/* ---------- state shown in the UI ---------- */
export const CLOUD = {
  user: null,
  state: 'noconfig',   // noconfig | signedout | syncing | ok | error
  msg: '', last: 0,
  subs: new Set(),
  hooks: {adopt() {}},   // set by the host / teacher tab: apply new prefs to the running page
  provider: null,
  sub(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
  emit() { this.subs.forEach(f => { try { f(); } catch (e) { console.warn(e); } }); },
  set(state, msg = '') { this.state = state; this.msg = msg; if (state === 'ok') this.last = Date.now(); this.emit(); },
  configured() { return !!(fbBase(G.P.fbUrl) && ((this.provider && this.provider.test) || G.P.fbKey)); },
};

let pushT = 0, retryT = 0, es = null, esT = 0, saves = 0;
const uid = () => CLOUD.user && CLOUD.user.uid;

async function tok(force) { return CLOUD.provider.token(force); }
async function db(method, path, body) {
  const base = fbBase(G.P.fbUrl);
  const r = await fetch(`${base}/regatta/users/${uid()}/${path}.json?auth=${encodeURIComponent(await tok())}`, {method, body: body === undefined ? undefined : JSON.stringify(body)});
  if (!r.ok) { const e = new Error('db ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
const fail = e => {
  console.warn('cloud', e);
  CLOUD.set('error', e && e.status === 401 ? 'rules' : e && e.status === 403 ? 'rules' : 'net');
  clearTimeout(retryT); retryT = setTimeout(() => { if (uid()) sync(); }, 30000);
};

/** save the local settings to the account */
async function push() {
  clearTimeout(pushT); const n = saves;
  await db('PUT', 'settings', {meta: {updatedAt: {'.sv': 'timestamp'}, by: device()}, data: syncable(G.P)});
  const m = await db('GET', 'settings/meta');
  setMeta({uid: uid(), at: m && m.updatedAt, dirty: saves !== n});
  if (saves !== n) schedulePush();
}
function schedulePush() { clearTimeout(pushT); pushT = setTimeout(() => push().then(() => CLOUD.set('ok')).catch(fail), PUSH_DELAY); }

function adopt(r) {
  const local = syncable(G.P), same = JSON.stringify(loadPrefs({...r.data, ...localPart(G.P)})) === JSON.stringify(G.P);
  if (!same) LS.set(BACKUP, {at: Date.now(), P: local});   // never lose what this browser had
  const np = loadPrefs({...r.data, ...localPart(G.P)});
  LS.set(KEY_P, np); CLOUD.hooks.adopt(np);
  setMeta({uid: uid(), at: r.meta.updatedAt, dirty: false});
}

/** reconcile this browser with the account (sign-in, "sync now", a change made on another computer) */
export async function sync() {
  if (!uid()) return;
  CLOUD.set('syncing');
  try {
    const r = await db('GET', 'settings'), m = meta();
    if (!r || !r.data) await push();
    else if (m.uid === uid() && m.at === r.meta.updatedAt) { if (m.dirty) await push(); }
    else adopt(r);
    CLOUD.set('ok'); openStream();
  } catch (e) { fail(e); }
}

/** hear changes made on another computer: the small `meta` node changes on every save */
async function openStream() {
  closeStream();
  try {
    const url = `${fbBase(G.P.fbUrl)}/regatta/users/${uid()}/settings/meta.json?auth=${encodeURIComponent(await tok())}`;
    const s = es = new EventSource(url);
    const onEv = async () => {
      try {
        const m = await db('GET', 'settings/meta');
        if (m && m.by !== device() && m.updatedAt !== meta().at) { const r = await db('GET', 'settings'); if (r && r.data) { adopt(r); CLOUD.set('ok'); } }
      } catch (e) { /* the next event or the retry timer picks it up */ }
    };
    s.addEventListener('put', onEv); s.addEventListener('patch', onEv);
    s.onerror = () => { if (es === s) { closeStream(); esT = setTimeout(() => uid() && openStream(), 8000); } };
    s.addEventListener('cancel', () => { if (es === s) { closeStream(); esT = setTimeout(() => uid() && openStream(), 1000); } });   // token expired: reopen with a fresh one
    clearTimeout(CLOUD._renew); CLOUD._renew = setTimeout(() => uid() && openStream(), 45 * 60e3);
  } catch (e) { /* offline */ }
}
function closeStream() { clearTimeout(esT); if (es) { try { es.close(); } catch (e) { /* ignore */ } es = null; } }

function onUser(u, err) {
  CLOUD.user = u || null; clearTimeout(pushT); closeStream();
  if (u) sync(); else CLOUD.set(err ? 'error' : 'signedout', err ? 'auth' : '');
}

/** start (or restart after the Firebase settings changed). Only the host / teacher tab calls this, never the TV tab or a phone. */
export function startCloud() {
  G.onSaveP = () => { saves++; setMeta({dirty: true}); if (uid()) schedulePush(); };
  if (!CLOUD.provider) CLOUD.provider = window.__AR_FAKE_AUTH || firebaseProvider();   // __AR_FAKE_AUTH: only the tests set it
  reconfig();
}
export function reconfig() {
  const P = G.P;
  if (!fbBase(P.fbUrl) || (!CLOUD.provider.test && !P.fbKey)) { CLOUD.user = null; closeStream(); CLOUD.set('noconfig'); return; }
  try { CLOUD.provider.init(P, onUser); } catch (e) { console.warn(e); CLOUD.set('error', 'config'); }
}
export async function signIn() {
  if (!CLOUD.configured()) { CLOUD.set('noconfig'); return; }
  try { await CLOUD.provider.signIn(); }
  catch (e) {
    const c = (e && e.code) || '';
    if (/popup-closed|cancelled/.test(c)) return;   // the person closed the window
    CLOUD.set('error', /unauthorized-domain/.test(c) ? 'domain' : /popup-blocked/.test(c) ? 'popup' : /operation-not-allowed/.test(c) ? 'provider' : /api-key/.test(c) ? 'key' : 'auth');
  }
}
export async function signOut() { try { await CLOUD.provider.signOut(); } catch (e) { console.warn(e); } }
/** for tests: replace the Firebase sign-in by a fake ({test:true, init(P,onUser), signIn, signOut, token}) */
export function useProvider(p) { CLOUD.provider = p; }
