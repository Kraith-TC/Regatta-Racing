// Race picture: distance to the leader is squeezed (nobody left miles behind) but every boat keeps a visible gap (never drawn level), the order never changes; the sea keeps rolling while waiting.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html'}).end(await readFile(join(root, 'dist/index.html')))).listen(0);
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
let ok = false;
try {
  const p = await (await browser.newContext({viewport: {width: 1280, height: 720}})).newPage();
  await p.addInitScript(() => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, quality: 'low', qTime: 30, room: 'PACK1'})));
  await p.route(/peerjs|firebase/, r => r.abort());
  await p.goto(`http://localhost:${server.address().port}/?net=local`, {waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.__AR);
  await p.evaluate(() => window.__AR.E.addBots(6)); await p.waitForTimeout(800);
  // hidden progress: boat i is i*3 steps ahead of the first one (60 world units between neighbours by default)
  await p.evaluate(() => { const {G, SCENE} = window.__AR; Object.keys(G.S.players).forEach((pid, i) => { G.S.players[pid].prog = i * 3; SCENE.snap(pid, i * 3); }); });
  await p.waitForTimeout(400);
  const {r, L} = await p.evaluate(() => { const S = window.__AR.SCENE, B = [...S.boats.values()].map(b => ({tx: b.tx, x: b.x, v: b.inView})).sort((a, b) => a.tx - b.tx); return {r: B, L: 4.6 * S.boatScale()}; });
  const trueGap = r[r.length - 1].tx - r[0].tx;
  assert.ok(trueGap > 200, 'hidden gap is large: ' + trueGap);
  for (let i = 1; i < r.length; i++) {
    const g = r[i].x - r[i - 1].x;
    assert.ok(g > L, `neighbours must keep a visible gap (more than a boat length ${L}), got ${g}`);
  }
  assert.ok(r[r.length - 1].x - r[0].x < trueGap / 2.5, 'the pack is drawn squeezed');
  assert.ok(r[r.length - 1].v && r[r.length - 2].v, 'leaders are framed');
  assert.ok(r[0].v === false, 'a boat far behind may leave the picture');
  // small real gaps are drawn as they are
  await p.evaluate(() => { const {G, SCENE} = window.__AR; Object.keys(G.S.players).forEach((pid, i) => { G.S.players[pid].prog = i * .12; SCENE.snap(pid, i * .12); }); });
  await p.waitForTimeout(300);
  const r2 = await p.evaluate(() => [...window.__AR.SCENE.boats.values()].map(b => ({tx: b.tx, x: b.x, v: b.inView})).sort((a, b) => a.tx - b.tx));
  for (let i = 1; i < r2.length; i++) assert.ok(Math.abs((r2[i].x - r2[i - 1].x) - (r2[i].tx - r2[i - 1].tx)) < .01, 'small gaps unchanged');
  assert.ok(r2.every(b => b.v), 'a close pack is all in the picture');
  // the sea keeps flowing while nobody has answered yet
  await p.click('#bMain'); await p.waitForFunction(() => window.__AR.G.S.phase === 'question', null, {timeout: 20000});
  const d0 = await p.evaluate(() => window.__AR.SCENE.drift); await p.waitForTimeout(2500);
  const d1 = await p.evaluate(() => window.__AR.SCENE.drift);
  assert.ok(d1 - d0 > .5, `scenery must keep moving during a question (moved ${d1 - d0})`);
  assert.ok(await p.evaluate(() => window.__AR.SCENE.pace() > 3), 'cruise pace while a question is open');
  // wave crests run along the track and travel against the boats (toward the start), not with them
  const sh = await p.evaluate(() => { const S = window.__AR.SCENE, crest = () => { let best = -2, bx = 0; for (let x = 0; x < 84; x += .25) { const v = S.swell(x, 0).s; if (v > best) { best = v; bx = x; } } return bx; };
    const d = S.drift; S.drift = 0; S.wT = 5; const a = crest(); S.wT = 6; const b = crest(); S.drift = d; return ((b - a) % 83.78 + 83.78) % 83.78; });
  assert.ok(sh > 40, `crests must move toward -x (against the boats), shift was ${sh}`);
  ok = true; console.log('PACK OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
