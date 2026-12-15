// Player management: kick + rename from the lobby, the players window and the teacher screen; End returns to the lobby.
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
const ctx = await browser.newContext({viewport: {width: 1600, height: 900}});
let ok = false;
const shot = (p, n) => p.screenshot({path: join(root, 'tests/shots', n)});
try {
  await ctx.addInitScript(() => { if (!localStorage.getItem('answerregatta_prefs')) localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, qTime: 20, moveSec: 1})); });
  const tv = await ctx.newPage(); await tv.goto(base + '?tv=1&net=local'); await tv.waitForFunction(() => window.__AR);
  const ctl = await ctx.newPage(); await ctl.goto(base + '?ctl=1&net=local');
  await ctl.waitForFunction(() => document.querySelector('#ctTv').textContent.includes('🟢'));
  await ctl.click('#ctBots'); await ctl.click('#ctBots');
  await tv.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 4);
  await ctl.waitForFunction(() => document.querySelectorAll('#ctPl .pcard').length === 4);
  await shot(ctl, 'players-teacher.png'); await shot(tv, 'players-lobby-tv.png');
  // teacher screen: rename (the buttons must survive the 0.5 s refresh)
  await ctl.waitForTimeout(1300);
  await ctl.locator('#ctPl .pcard').first().locator('.pe').click();
  await ctl.locator('#ctPl .pin').fill('Alice'); await ctl.keyboard.press('Enter');
  await tv.waitForFunction(() => Object.values(window.__AR.G.S.players).some(p => p.name === 'Alice'));
  await ctl.waitForFunction(() => [...document.querySelectorAll('#ctPl .pn')].some(e => e.textContent === 'Alice'));
  // teacher screen: kick needs two clicks
  const before = await ctl.locator('#ctPl .pcard').count();
  await ctl.locator('#ctPl .pcard').nth(1).locator('.pk').click(); assert.equal(await ctl.locator('#ctPl .pcard').count(), before, 'one click only arms the kick');
  await ctl.locator('#ctPl .pcard').nth(1).locator('.pk').click();
  await tv.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 3);
  // host lobby cards (single-tab mode): rename and kick
  const tv2 = tv; void tv2;
  await tv.evaluate(() => document.body.classList.remove('tv'));
  await tv.locator('#lbList .pcard').nth(1).locator('.pn').click(); await tv.locator('#lbList .pin').fill('Bob'); await tv.keyboard.press('Enter');
  await tv.waitForFunction(() => Object.values(window.__AR.G.S.players).some(p => p.name === 'Bob'));
  const poke = n => tv.evaluate(n => document.querySelectorAll('#lbList .pcard')[n].querySelector('.pk').click(), n);   // the lobby box clips, so click through the page
  await poke(2); await tv.waitForFunction(() => document.querySelectorAll('#lbList .pk.armed').length === 1); await poke(2);
  await tv.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 2);
  // players window
  await tv.evaluate(() => window.__AR.UI.openPlayers()); await tv.waitForSelector('#plBody .pcard'); await shot(tv, 'players-window.png');
  await tv.locator('#plBody .pcard').first().locator('.pe').click(); await tv.locator('#plBody .pin').fill('Carol'); await tv.keyboard.press('Enter');
  await tv.waitForFunction(() => Object.values(window.__AR.G.S.players).some(p => p.name === 'Carol'));
  await tv.click('#players [data-close]');
  // play a question, then End: finale -> podium -> next press returns to the lobby with the same players
  await ctl.click('#ctMain'); await tv.waitForFunction(() => window.__AR.G.S.phase === 'question');
  await ctl.click('#ctEnd'); await ctl.click('#cfYes'); await tv.waitForFunction(() => window.__AR.G.S.phase === 'end');
  await ctl.waitForFunction(() => document.querySelector('#ctMain').textContent.includes('⏭'));
  await ctl.click('#ctMain'); await tv.waitForSelector('#winner:not(.hide)');
  await ctl.waitForFunction(() => /🔁/.test(document.querySelector('#ctMain').textContent));
  await ctl.click('#ctMain'); await tv.waitForFunction(() => window.__AR.G.S.phase === 'lobby');
  assert.equal(await tv.evaluate(() => Object.keys(window.__AR.G.S.players).length), 2, 'players are kept');
  assert.ok(await tv.isVisible('#lbList'), 'lobby is showing again');
  await shot(tv, 'players-back-to-lobby.png');
  ok = true; console.log('PLAYERS OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
