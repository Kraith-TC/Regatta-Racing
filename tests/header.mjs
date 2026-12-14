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
  for (const [w, h] of [[3840, 2160], [2559, 1420], [1920, 1080], [1536, 730], [1280, 600], [1024, 768]]) {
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

  // Browser zoom: a zoomed-in window is a small CSS viewport. Nothing may become unreachable; the page scrolls instead.
  for (const [w, h, z, n] of [[1920, 950, 1, '1080p-100'], [1536, 760, 1.25, '1080p-125'], [1280, 633, 1.5, '1080p-150'], [960, 475, 2, '1080p-200'], [640, 317, 3, '1080p-300'], [1366, 650, 1, 'lap-100'], [1093, 520, 1.25, 'lap-125'], [911, 433, 1.5, 'lap-150'], [683, 325, 2, 'lap-200']]) {
    const cx = await browser.newContext({viewport: {width: w, height: h}, deviceScaleFactor: z}), p = await cx.newPage();
    await p.addInitScript(() => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, quality: 'low'})));
    await p.route(/peerjs|firebase/, r => r.abort());
    await p.goto(`http://localhost:${server.address().port}/`, {waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.__AR);
    await p.evaluate(() => window.__AR.E.addBots(8)); await p.waitForTimeout(1200);
    const m = await p.evaluate(() => {
      const host = document.querySelector('#host'), hr = host.getBoundingClientRect();
      const inside = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.top >= -1 && r.right <= host.scrollWidth + hr.left + 1 && r.bottom <= host.scrollHeight + hr.top + 1; };
      const ids = ['bMain', 'bSet', 'bPlayers', 'bTwo', 'bEnd'];
      return {sw: document.documentElement.scrollWidth <= innerWidth + 1, sh: document.documentElement.scrollHeight <= innerHeight + 1,
        missing: ids.filter(id => !inside(document.getElementById(id))), pos: inside(document.querySelector('#board') || document.querySelector('#host')), list: inside(document.querySelector('#lbList')), cards: document.querySelectorAll('#lbList .pcard').length};
    });
    assert.ok(m.sw && m.sh, `${n}: the page itself must not scroll ${JSON.stringify(m)}`);
    assert.deepEqual(m.missing, [], `${n}: buttons outside the scroll area`);
    assert.ok(m.list && m.cards === 8, `${n}: player list unreachable ${JSON.stringify(m)}`);
    // the end button can be scrolled into view and clicked
    await p.evaluate(() => document.getElementById('bEnd').scrollIntoView({block: 'nearest', inline: 'nearest'}));
    const r = await p.evaluate(() => { const b = document.getElementById('bEnd').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth + 1 && b.top >= 0 && b.bottom <= innerHeight + 1; });
    assert.ok(r, `${n}: bEnd cannot be scrolled into view`);
    await p.screenshot({path: join(root, `tests/shots/zoom-${n}.png`)});
    await cx.close();
  }
  ok = true; console.log('HEADER OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
