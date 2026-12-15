// Cloud account: Google sign-in is faked (the real one needs Google), the database is a small fake server that
// behaves like Firebase Realtime Database REST + the rules "only the owner reads / writes regatta/users/<uid>".
// Checks: first sign-in uploads, second computer downloads, a change on one computer reaches the other, machine-only
// keys never travel, signed-out use stays local, accounts are separate.
// Usage: node tests/cloud.mjs   (build first: npm run build)
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/* ---- fake Realtime Database ---- */
const DB = {}; let clock = 1e12, puts = 0; const streams = new Set();
const walk = (path, make) => { let o = DB; const segs = path.split('/').filter(Boolean); for (const k of segs.slice(0, -1)) { if (typeof o[k] !== 'object' || o[k] === null) { if (!make) return undefined; o[k] = {}; } o = o[k]; } return [o, segs[segs.length - 1]]; };
const getAt = path => { const w = walk(path, false); if (!w) return null; const [o, k] = w; return k === undefined ? DB : (o[k] ?? null); };
const resolveSv = v => { if (v && typeof v === 'object') { if (v['.sv'] === 'timestamp') return clock = Math.max(clock + 1, Date.now()); for (const k in v) v[k] = resolveSv(v[k]); } return v; };
const notify = () => streams.forEach(s => { const d = getAt(s.path); s.res.write(`event: put\ndata: ${JSON.stringify({path: '/', data: d})}\n\n`); });
const html = await readFile(join(root, 'dist/index.html'));
const app = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html; charset=utf-8'}).end(html)).listen(0);
const dbs = createServer(async (q, r) => {
  const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,PATCH,DELETE,OPTIONS'};
  if (q.method === 'OPTIONS') return r.writeHead(204, cors).end();
  const u = new URL(q.url, 'http://x'), path = decodeURIComponent(u.pathname).replace(/\.json$/, '').replace(/^\//, ''), auth = u.searchParams.get('auth');
  const m = path.match(/^regatta\/users\/([^/]+)/);
  if (m && auth !== 'tok-' + m[1]) return r.writeHead(401, cors).end('{"error":"Permission denied"}');   // the rules
  if (q.headers.accept === 'text/event-stream') {
    r.writeHead(200, {...cors, 'content-type': 'text/event-stream'}); const s = {path, res: r}; streams.add(s); q.on('close', () => streams.delete(s));
    return r.write(`event: put\ndata: ${JSON.stringify({path: '/', data: getAt(path)})}\n\n`);
  }
  let body = ''; for await (const c of q) body += c;
  if (q.method === 'GET') return r.writeHead(200, {...cors, 'content-type': 'application/json'}).end(JSON.stringify(getAt(path)));
  const [o, k] = walk(path, true), v = resolveSv(JSON.parse(body || 'null'));
  if (q.method === 'PUT') { if (v === null) delete o[k]; else o[k] = v; if (m) puts++; }
  else if (q.method === 'PATCH') { o[k] = {...(o[k] || {}), ...v}; }
  notify(); r.writeHead(200, {...cors, 'content-type': 'application/json'}).end(JSON.stringify(v));
}).listen(0);
const DBURL = `http://localhost:${dbs.address().port}`, base = `http://localhost:${app.address().port}/`;

const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const errors = [];
/** one "computer" = one browser context; `user` = the Google account it is signed in to (the real SDK keeps the login, the fake does too) */
async function computer(prefs, user) {
  const ctx = await browser.newContext({viewport: {width: 1500, height: 900}}), pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push(e.message));
  await pg.addInitScript(([prefs, user]) => {
    if (!localStorage.getItem('answerregatta_prefs')) localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, ...prefs}));
    let cb = null; const sv = () => { const u = localStorage.getItem('fake_user'); return u ? JSON.parse(u) : null; };
    if (user && !localStorage.getItem('fake_user') && !sessionStorage.getItem('fu')) { sessionStorage.setItem('fu', '1'); localStorage.setItem('fake_user', JSON.stringify(user)); }
    window.__AR_FAKE_AUTH = {test: true, init(P, onUser) { cb = onUser; setTimeout(() => onUser(sv()), 50); },
      signIn: async () => { const u = JSON.parse(sessionStorage.getItem('will') || 'null') || window.__will; localStorage.setItem('fake_user', JSON.stringify(u)); cb(u); },
      signOut: async () => { localStorage.removeItem('fake_user'); cb(null); }, token: async () => 'tok-' + sv().uid};
  }, [prefs, user]);
  await pg.goto(base + '?net=local', {waitUntil: 'domcontentloaded', timeout: 60000}); await pg.waitForFunction(() => window.__AR && window.__AR.CLOUD);
  return {ctx, pg};
}
const KEN = {uid: 'ken', name: 'Ken', email: 'ken@example.com'}, MAI = {uid: 'mai', name: 'Mai', email: 'mai@example.com'};
const state = pg => pg.evaluate(() => window.__AR.CLOUD.state);
const prefOf = (pg, k) => pg.evaluate(k => window.__AR.G.P[k], k);
let ok = false;
try {
  await mkdir(join(root, 'tests/shots'), {recursive: true});
  // A: Ken's first computer, customised settings, not signed in yet
  const A = await computer({fbUrl: DBURL, qTime: 33, theme: 'night', bank: 'question,correct,wrong1,wrong2,wrong3\nHi?,a,b,c,d', room: 'ROOMA'}, null);
  await A.pg.waitForFunction(() => window.__AR.CLOUD.state === 'signedout');
  assert.equal(await A.pg.locator('#bAcct').textContent(), '👤');
  await A.pg.evaluate(() => { window.__will = {uid: 'ken', name: 'Ken', email: 'ken@example.com'}; });
  await A.pg.click('#bAcct'); await A.pg.waitForSelector('#setPane .acct');
  await A.pg.screenshot({path: join(root, 'tests/shots/cloud-signedout.png')});
  await A.pg.locator('#setPane .acct .btn.go').click();
  await A.pg.waitForFunction(() => window.__AR.CLOUD.state === 'ok');
  let cloud = getAt('regatta/users/ken/settings');
  assert.equal(cloud.data.qTime, 33); assert.equal(cloud.data.theme, 'night'); assert.match(cloud.data.bank, /Hi\?/);
  for (const k of ['fbUrl', 'fbKey', 'room', 'phoneUrl', 'peerServer', 'quality']) assert.ok(!(k in cloud.data), k + ' must stay on this computer');
  assert.equal(await A.pg.locator('#bAcct').textContent(), '👤✓');
  await A.pg.screenshot({path: join(root, 'tests/shots/cloud-signedin.png')});
  console.log('1 first sign-in uploads OK');

  // B: Ken's second computer: fresh browser, same Firebase, signed in -> downloads, keeps its own room
  const B = await computer({fbUrl: DBURL, room: 'ROOMB', qTime: 20}, KEN);
  await B.pg.waitForFunction(() => window.__AR.G.P.qTime === 33, null, {timeout: 10000});
  assert.equal(await prefOf(B.pg, 'theme'), 'night'); assert.match(await prefOf(B.pg, 'bank'), /Hi\?/); assert.equal(await prefOf(B.pg, 'room'), 'ROOMB');
  assert.equal(await B.pg.evaluate(() => document.body.dataset.theme), 'night', 'the page itself changed, not only the data');
  assert.ok(await B.pg.evaluate(() => !!localStorage.getItem('answerregatta_prefs_backup')), 'old local settings are kept as a backup');
  console.log('2 second computer downloads OK');

  // a change on B reaches A by itself, without an echo loop
  const before = puts;
  await B.pg.evaluate(() => { window.__AR.G.P.qTime = 41; window.__AR.saveP(); });
  await A.pg.waitForFunction(() => window.__AR.G.P.qTime === 41, null, {timeout: 12000});
  assert.equal(getAt('regatta/users/ken/settings').data.qTime, 41);
  await new Promise(r => setTimeout(r, 5000));
  assert.ok(puts - before <= 1, `no echo loop (${puts - before} writes)`);
  assert.equal(await prefOf(A.pg, 'room'), 'ROOMA', 'machine-only key untouched');
  console.log('3 live update OK, writes:', puts - before);

  // the other way, and a burst of changes becomes one write
  const b2 = puts;
  for (let i = 0; i < 5; i++) await A.pg.evaluate(i => { window.__AR.G.P.botAcc = 50 + i; window.__AR.saveP(); }, i);
  await B.pg.waitForFunction(() => window.__AR.G.P.botAcc === 54, null, {timeout: 12000});
  assert.ok(puts - b2 <= 2, 'burst saved as few writes: ' + (puts - b2));

  // C: not signed in: settings stay local, the account data is untouched
  const C = await computer({fbUrl: DBURL}, null);
  await C.pg.waitForFunction(() => window.__AR.CLOUD.state === 'signedout');
  const snap = JSON.stringify(getAt('regatta/users'));
  await C.pg.evaluate(() => { window.__AR.G.P.qTime = 77; window.__AR.saveP(); });
  await new Promise(r => setTimeout(r, 2500));
  assert.equal(JSON.stringify(getAt('regatta/users')), snap); assert.equal(await prefOf(C.pg, 'qTime'), 77);
  await C.ctx.close();
  console.log('4 signed-out stays local OK');

  // D: another teacher: own area, Ken's stays as it was
  const D = await computer({fbUrl: DBURL, qTime: 15}, MAI);
  await D.pg.waitForFunction(() => window.__AR.CLOUD.state === 'ok');
  assert.equal(getAt('regatta/users/mai/settings').data.qTime, 15); assert.equal(getAt('regatta/users/ken/settings').data.qTime, 41);
  assert.equal(await prefOf(D.pg, 'qTime'), 15);
  // the rules: Mai's token cannot read Ken's data
  const r = await D.pg.evaluate(async u => (await fetch(`${u}/regatta/users/ken/settings.json?auth=tok-mai`)).status, DBURL);
  assert.equal(r, 401);
  console.log('5 separate accounts OK');

  // sign out: settings stay on this computer, nothing more is written
  await A.pg.waitForSelector('#setPane .acct');   // the account tab is still open on A
  await A.pg.locator('#setPane .acct .btn', {hasText: /Sign out/}).click();
  await A.pg.waitForFunction(() => window.__AR.CLOUD.state === 'signedout');
  assert.equal(await prefOf(A.pg, 'qTime'), 41);
  const real = errors.filter(e => !/GL Driver|WebGL/.test(e));
  assert.deepEqual(real, []);
  ok = true; console.log('CLOUD OK');
} catch (e) { console.error(e); console.error(errors.join('\n')); }
await browser.close(); app.close(); dbs.close();
process.exit(ok ? 0 : 1);
