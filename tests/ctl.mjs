// Teacher tab (?ctl=1) drives the TV tab (?tv=1): buttons + live settings.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html'}).end(await readFile(join(root, 'dist/index.html')))).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const ctx = await browser.newContext({viewport: {width: 1280, height: 720}});
let ok = false;
try {
  await ctx.addInitScript(() => { if (!localStorage.getItem('answerregatta_prefs')) localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, qTime: 30})); });
  const tv = await ctx.newPage(); await tv.goto(base + '?tv=1&net=local'); await tv.waitForFunction(() => window.__AR);
  assert.equal(await tv.isVisible('#bMain'), false, 'teacher buttons must be hidden on the TV tab');
  const ctl = await ctx.newPage(); await ctl.goto(base + '?ctl=1&net=local');
  await ctl.waitForFunction(() => document.querySelector('#ctTv').textContent.includes('🟢'));
  await ctl.click('#ctBots'); await tv.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 2);
  await ctl.click('#ctMain'); await tv.waitForFunction(() => window.__AR.G.S.phase === 'question', null, {timeout: 10000});
  await ctl.waitForFunction(() => document.querySelector('#ctAns').textContent.length > 2);   // teacher sees the answer
  await ctl.waitForFunction(() => document.querySelectorAll('#ctOpts .opt').length === 4 && document.querySelectorAll('#ctOpts .opt.ok').length === 1);   // options with the right one marked
  // bots answer: the teacher sees each player's answer, time and the count per option
  await ctl.waitForFunction(() => document.querySelector('#ctPl .ans.y, #ctPl .ans.n'), null, {timeout: 45000});
  // teacher zoom: wheel/button changes the TV camera, auto resets it
  await ctl.click('.ct-z [data-z=in]'); await tv.waitForFunction(() => window.__AR.SCENE && window.__AR.SCENE.view.manual && window.__AR.SCENE.view.zoom > 1);
  await ctl.click('.ct-z [data-z=auto]'); await tv.waitForFunction(() => !window.__AR.SCENE.view.manual);
  await ctl.click('#ctAuto'); await tv.waitForFunction(() => window.__AR.G.P.autoNext === true);
  await ctl.click('#ctPause'); await tv.waitForFunction(() => window.__AR.G.S.paused);
  // live setting: theme + language change from the teacher tab reach the TV
  await ctl.click('#ctSet'); await ctl.click('#setTabs .btn:nth-child(4)'); await ctl.click('#setPane .seg .btn:nth-child(3)');
  await tv.waitForFunction(() => document.body.dataset.theme === 'night');
  await ctl.click('[data-close]'); await ctl.click('#ctLang');
  await tv.waitForFunction(() => document.querySelector('#bdH').textContent.includes('Hạng'));
  ok = true; console.log('CTL OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
