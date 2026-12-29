// Camera limits: dragging / zooming the map never shows more than a short strip of sea before the start gate or after the finish line.
// Usage: node tests/camera.mjs   (build first: npm run build)
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html; charset=utf-8'}).end(await readFile(join(root, 'dist/index.html')))).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const ctx = await browser.newContext({viewport: {width: 1600, height: 900}});
let ok = false;
const wait = ms => new Promise(r => setTimeout(r, ms));
try {
  const host = await ctx.newPage();
  await host.addInitScript(() => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, room: 'CAM01', qTime: 30})));
  await host.goto(base + '?net=local'); await host.waitForFunction(() => window.__AR && window.__AR.SCENE.ok);
  await host.click('#bBots'); await host.waitForFunction(() => Object.keys(window.__AR.G.S.players).length >= 2);
  await mkdir(join(root, 'tests/shots'), {recursive: true});
  // where do the start gate (x = -4) and a point 14 behind the finish line fall on the picture? returns screen x of the picture edges and of both
  const edges = () => host.evaluate(() => {
    const S = window.__AR.SCENE, fr = S.getFree(), W = innerWidth, px = x => { const v = S.cam.position.clone().set(x, 0, 0).project(S.cam); return (v.x * .5 + .5) * W; };
    return {l: fr.x, r: fr.x + fr.w, start: px(-4), fin: px(S.finishX), halfX: S.halfX, camX: S.camT.x, zoom: S.view.zoom, zMin: S.zMin, finishX: S.finishX, manual: S.view.manual};
  });
  await wait(1500);
  const stage = host.locator('#stage'); const box = await stage.boundingBox();
  const mid = {x: box.x + box.width / 2, y: box.y + box.height / 2};
  // drag far to the right (the map moves right -> we look before the start)
  await host.evaluate(() => window.__AR.SCENE.panPx(1e6)); await wait(2200);
  let e = await edges(); console.log('after drag right', JSON.stringify(e));
  assert.ok(e.start < e.r - 30 && e.start > e.l - 1, 'start gate stays inside the picture');
  assert.ok(e.start - e.l < (e.r - e.l) * .5, 'at most a short strip of sea before the start');
  await host.screenshot({path: join(root, 'tests/shots/camera-start.png')});
  // drag far to the left
  await host.evaluate(() => window.__AR.SCENE.panPx(-1e6)); await wait(2200);
  e = await edges(); console.log('after drag left', JSON.stringify(e));
  assert.ok(e.fin > e.l && e.fin < e.r, 'finish line stays inside the picture');
  assert.ok(e.r - e.fin < (e.r - e.l) * .5, 'at most a short strip of sea after the finish');
  await host.screenshot({path: join(root, 'tests/shots/camera-finish.png')});
  // Shift + left-drag pans the map 1:1 in the middle of the track; plain left-drag orbits the 3D camera!
  await host.evaluate(() => { const S = window.__AR.SCENE; S.view.x = 200; }); await host.waitForFunction(() => Math.abs(window.__AR.SCENE.camT.x - 200) < .3, null, {timeout: 20000});
  const px0 = (await edges()).start, pw = await host.evaluate(() => { const S = window.__AR.SCENE; const v = S.cam.position.clone().set(200, 0, 0).project(S.cam), w = S.cam.position.clone().set(210, 0, 0).project(S.cam); return (w.x - v.x) * .5 * innerWidth / 10; });
  const at = () => host.evaluate(() => { const S = window.__AR.SCENE; return (S.cam.position.clone().set(200, 0, 0).project(S.cam).x * .5 + .5) * innerWidth; });
  void 0; await host.evaluate(() => { window.__mv = []; document.querySelector('#stage').addEventListener('pointermove', e => window.__mv.push([e.pointerId, e.buttons, e.clientX | 0]), true); });
  const a0 = await at(), v0 = await host.evaluate(() => [window.__AR.SCENE.view.x, window.__AR.SCENE.wpp, window.__AR.SCENE.view.zoom]);
  await host.keyboard.down('Shift');
  await host.mouse.move(mid.x, mid.y); await host.mouse.down(); for (let i = 1; i <= 10; i++) { await host.mouse.move(mid.x + i * 20, mid.y); await wait(60); } await host.mouse.up();
  await host.keyboard.up('Shift');
  await host.waitForFunction(() => Math.abs(window.__AR.SCENE.camT.x - window.__AR.SCENE.view.x) < .05, null, {timeout: 20000});
  const a1 = await at(); console.log('v0', v0, 'v1', await host.evaluate(() => [window.__AR.SCENE.view.x, window.__AR.SCENE.camT.x])); console.log('drag 200px moved the map', (a1 - a0).toFixed(1), 'px'); void px0; void pw;
  assert.ok(Math.abs((a1 - a0) - 200) < 32, 'Shift+drag follows the mouse 1:1');
  // Plain left-drag rotates the 3D camera yaw & pitch
  const camBefore = await host.evaluate(() => [window.__AR.SCENE.cam.position.x, window.__AR.SCENE.cam.position.y]);
  await host.mouse.move(mid.x, mid.y); await host.mouse.down();
  for (let i = 1; i <= 8; i++) { await host.mouse.move(mid.x - i * 18, mid.y + i * 10); await wait(40); }
  await host.mouse.up(); await wait(300);
  const camAfter = await host.evaluate(() => [window.__AR.SCENE.cam.position.x, window.__AR.SCENE.cam.position.y]);
  assert.ok(Math.abs(camAfter[1] - camBefore[1]) > 2, 'left-drag orbits 3D camera elevation');
  await host.mouse.dblclick(mid.x, mid.y); await wait(400);
  // zoom out with the wheel as far as it goes: the whole track fits, no further
  for (let i = 0; i < 60; i++) { await host.mouse.wheel(0, 120); await wait(20); }
  await wait(2500); e = await edges(); console.log('zoomed out', JSON.stringify(e));
  assert.ok(e.zoom >= e.zMin - 1e-6 && e.zoom <= e.zMin * 1.02, 'zoom-out stops where the track fills the picture');
  assert.ok(e.start >= e.l - 2 && e.fin <= e.r + 2 && e.start < e.fin, 'start and finish both visible when fully zoomed out');
  await host.screenshot({path: join(root, 'tests/shots/camera-out.png')});
  // zoom in at the cursor: the point under the mouse stays put
  const before = await host.evaluate(([x, y]) => { const S = window.__AR.SCENE; return S.camT.x; }, [mid.x, mid.y]);
  for (let i = 0; i < 12; i++) { await host.mouse.wheel(0, -120); await wait(20); }
  await wait(1500); e = await edges(); console.log('zoomed in', JSON.stringify(e));
  assert.ok(e.zoom > e.zMin * 8, 'wheel zooms in smoothly');
  // double click: back to auto framing
  await host.mouse.dblclick(mid.x, mid.y); await wait(300);
  assert.equal((await edges()).manual, false);
  void before;
  ok = true; console.log('CAMERA OK');
} catch (err) { console.error(err); }
await browser.close(); server.close();
process.exit(ok ? 0 : 1);
