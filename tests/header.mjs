// First visit (plain link, no ?ctl/?tv): every teacher button must be on screen at any window size.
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
  for (const [w, h] of [[3840, 2160], [2559, 1420], [1920, 1080], [1536, 730], [1280, 600], [1024, 768], [820, 1180], [390, 844]]) {
    const cx = await browser.newContext({viewport: {width: w, height: h}}), p = await cx.newPage();
    await p.route(/peerjs|firebase/, r => r.abort());
    await p.goto(`http://localhost:${server.address().port}/`, {waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.__AR);
    await p.waitForTimeout(1200);
    const bad = await p.evaluate(() => [...document.querySelectorAll('#top .tools button')].map(e => { const r = e.getBoundingClientRect(); return {id: e.id, l: Math.round(r.left), r: Math.round(r.right), b: Math.round(r.bottom), w: r.width}; }).filter(x => x.w > 0 && (x.l < 0 || x.r > innerWidth + 1 || x.b > innerHeight)));
    const n = await p.evaluate(() => document.querySelectorAll('#top .tools button').length);
    assert.ok(n >= 12, `${w}x${h}: only ${n} toolbar buttons`);
    assert.deepEqual(bad, [], `${w}x${h}: toolbar buttons off-screen`);
    assert.ok(await p.isVisible('#bMain'), `${w}x${h}: start button hidden`);
    await p.screenshot({path: join(root, `tests/shots/header-${w}.png`)});
    await cx.close();
  }
  ok = true; console.log('HEADER OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
