// Items: a sea mine on the leader moves only the leader (also in the picture), with a softened push-back into the pack;
// the leader gets the shield from an item box; a shield stays up across questions until it is hit, then blocks the rest of that question.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html'}).end(await readFile(join(root, 'dist/index.html')))).listen(0);
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const pg = await (await browser.newContext({viewport: {width: 1280, height: 720}})).newPage();
let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
pg.on('pageerror', e => fail(e.message));
await pg.addInitScript(() => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, music: false, qTime: 120, moveSec: .5, mineHit: 200, botAcc: 0})));
await pg.goto(`http://localhost:${server.address().port}/?net=local`); await pg.waitForFunction(() => window.__AR);
await pg.evaluate(() => { const E = window.__AR.E; for (let i = 0; i < 5; i++) E.addPlayer('p' + i, 'P' + i); E.startGame(); });
await pg.waitForFunction(() => window.__AR.G.S.phase === 'question', null, {timeout: 15000});
// push-back maths
const pb = await pg.evaluate(() => { const E = window.__AR.E, pl = {a: {prog: 10}, b: {prog: 6}, c: {prog: 5.5}, d: {prog: 1}};
  return [E.pushBack('a', 2, pl), E.pushBack('a', 5, pl), E.pushBack('a', 8, pl), E.pushBack('d', 3, pl)]; });
console.log('pushBack', pb);
if (Math.abs(pb[0] - 8) > 1e-9) fail('open water: full push-back expected');
if (!(pb[1] > 5 && pb[1] < 6)) fail('push into the pack should be softened: ' + pb[1]);
if (!(pb[2] > 1 && pb[2] < 5.5)) fail('long push: ' + pb[2]);
if (pb[3] !== 0) fail('never below the start');
// mine on the leader: only the leader moves
const r = await pg.evaluate(async () => {
  const {G, E, SCENE} = window.__AR, P = G.S.players;
  Object.assign(P.p0, {prog: 6}); P.p1.prog = 2; P.p2.prog = 1.8; P.p3.prog = 1.5; P.p4.prog = 1.2;
  for (const [id, p] of Object.entries(P)) SCENE.snap(id, p.prog);
  await new Promise(r => setTimeout(r, 300));
  const before = Object.fromEntries([...SCENE.boats].map(([id, B]) => [id, B.x]));
  P.p4.item = 'mine'; await E.useItem('p4', 'p0');
  const xs = []; for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 120)); xs.push(Object.fromEntries([...SCENE.boats].map(([id, B]) => [id, B.x]))); }
  return {before, xs, prog: Object.fromEntries(Object.entries(P).map(([id, p]) => [id, p.prog]))};
});
console.log('progress after mine', r.prog);
for (const id of ['p1', 'p2', 'p3', 'p4']) { if (r.prog[id] !== {p1: 2, p2: 1.8, p3: 1.5, p4: 1.2}[id]) fail(id + ' progress changed'); for (const x of r.xs) if (x[id] < r.before[id] - 1e-6) { fail(id + ' drawn backward ' + (r.before[id] - x[id]).toFixed(2)); break; } }
if (!(r.prog.p0 < 6 && r.prog.p0 > 1.5)) fail('leader push-back ' + r.prog.p0);
// shield: leader can get it (more often than others; the draw is pinned here), it survives a question with no hit, blocks twice in the question it is hit, gone after
const s = await pg.evaluate(async () => {
  const {G, E} = window.__AR, S = G.S, P = S.players, out = {};
  E.resolve(); await new Promise(r => setTimeout(r, 900)); E.nextQuestion();
  S.hard = true;
  const r1 = Object.entries(P).sort((a, b) => b[1].prog - a[1].prog)[0][0]; for (const p of Object.values(P)) p.item = null;
  const q = E.curQ(); E.onAnswer(r1, S.qi, 0, q.typed ? q.answers[0] : ''); const rnd = Math.random; Math.random = () => 0; E.resolve(); Math.random = rnd; out.leaderItem = P[r1].item; out.r1 = r1;
  await new Promise(r => setTimeout(r, 900));
  await E.useItem(r1); out.up = P[r1].shield;
  E.nextQuestion(); E.nextQuestion(); out.after2 = P[r1].shield;
  const others = Object.keys(P).filter(id => id !== r1); const before = P[r1].prog;
  P[others[0]].item = 'rocket'; P[others[1]].item = 'mine';
  await E.useItem(others[0], r1); await E.useItem(others[1], r1); out.blockedBoth = P[r1].prog === before; out.stillUp = P[r1].shield >= 0;
  E.nextQuestion(); out.gone = P[r1].shield;
  return out;
});
console.log('shield', s);
if (s.leaderItem !== 'shield') fail('leader did not get the shield');
if (!(s.up > 1000 && s.after2 > 1000)) fail('shield should stay up across questions');
if (!s.blockedBoth || !s.stillUp) fail('shield should block every throw of the question it is hit in');
if (s.gone !== -1) fail('shield should be gone the question after it blocked');
await browser.close(); server.close();
console.log(bad ? 'ITEMS PROBLEMS: ' + bad : 'items OK'); process.exit(bad ? 1 : 0);
