// Student waiting screen: fits every screen size (even with a long link), QR zooms on click, view buttons work.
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
  for (const [w, h, n] of [[2559, 1420, 'big'], [1920, 1080, 'hd'], [1280, 720, 'small'], [1000, 640, 'tiny']]) {
    const cx = await browser.newContext({viewport: {width: w, height: h}}), p = await cx.newPage();
    await p.addInitScript(() => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, quality: 'low', theme: 'night', baseUrl: 'https://kraith-tc.github.io/Regatta-Racing/', fbUrl: 'https://answer-clash-d5c2c-default-rtdb.asia-southeast1.firebasedatabase.app'})));
    await p.route(/firebasedatabase/, r => r.abort());
    await p.goto(`http://localhost:${server.address().port}/?tv=1`, {waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.__AR);
    await p.evaluate(() => window.__AR.E.addBots(12)); await p.waitForTimeout(1200);
    const m = await p.evaluate(() => ({iw: innerWidth, sw: document.documentElement.scrollWidth, lobby: document.querySelector('#lobby').getBoundingClientRect().right, list: document.querySelector('#lbList').getBoundingClientRect().right, cards: document.querySelectorAll('#lbList .pcard').length}));
    assert.ok(m.sw <= m.iw + 1 && m.lobby <= m.iw && m.list <= m.iw, `${n}: lobby overflows ${JSON.stringify(m)}`);
    assert.equal(m.cards, 12);
    await p.screenshot({path: join(root, `tests/shots/lobby-${n}.png`)});
    if (n === 'hd') {
      await p.click('.lb-qr'); await p.waitForSelector('#qrZoom:not(.hide)'); await p.screenshot({path: join(root, 'tests/shots/lobby-qr-zoom.png')});
      await p.keyboard.press('Escape'); await p.waitForSelector('#qrZoom.hide', {state: 'attached'});
      await p.click('.lb-qr'); await p.click('#qrZoom'); await p.waitForSelector('#qrZoom.hide', {state: 'attached'});
      assert.ok(await p.isVisible('#zoomB'), 'view buttons are on the student screen');
      await p.click('#zoomB [data-z=in]'); assert.ok(await p.evaluate(() => window.__AR.SCENE.view.manual && window.__AR.SCENE.view.zoom > 1));
      await p.click('#zoomB [data-z=auto]'); assert.ok(await p.evaluate(() => !window.__AR.SCENE.view.manual));
    }
    await cx.close();
  }
  ok = true; console.log('LOBBY OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
