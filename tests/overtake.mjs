// Leaderboard overtakes: rows are reused (no blinking names), the sailor who moved up flashes and shows ▲ + places. -> tests/shots/overtake-*.png
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'tests/shots');
await mkdir(out, {recursive: true});
const server = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html'}).end(await readFile(join(root, 'dist/index.html')))).listen(0);
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const pg = await (await browser.newContext({viewport: {width: 1920, height: 1080}})).newPage();
let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
pg.on('pageerror', e => fail('page ' + e.message));
await pg.addInitScript(() => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, qTime: 60, maxQ: 6, ambient: false})));
await pg.goto(`http://localhost:${server.address().port}/?net=local`); await pg.waitForFunction(() => window.__AR);
await pg.evaluate(() => { const E = window.__AR.E; for (let i = 0; i < 8; i++) E.addPlayer('p' + i, 'Player ' + (i + 1)); window.__AR.UI.renderAll(); E.startGame(); });
await pg.waitForFunction(() => window.__AR.G.S.phase === 'question', null, {timeout: 20000});
await pg.evaluate(() => { const {G, E} = window.__AR; Object.values(G.S.players).forEach((p, i) => { p.prog = 6 - i * .5; }); E.afterMove(); window.__rows = [...document.querySelectorAll('#bdList li')]; });
await pg.waitForTimeout(3000);
if (await pg.evaluate(() => document.querySelectorAll('#bdList li.pass').length)) fail('flash without an overtake');
// Player 6 (6th) jumps to 2nd
await pg.evaluate(() => { const {G, E} = window.__AR; G.S.players.p5.prog = 5.8; E.afterMove(); });
const r = await pg.evaluate(() => { const li = [...document.querySelectorAll('#bdList li')]; return {
  same: li.every(x => window.__rows.includes(x)), second: li[1].querySelector('.n').textContent, pass: li[1].classList.contains('pass'),
  arrow: li[1].querySelector('.up').textContent, drops: document.querySelectorAll('#bdList li.drop').length, ranks: li.map(x => x.querySelector('.r').textContent).join(',') }; });
console.log(r);
// freeze the effect mid-way for the picture (screenshots are slow on software GL)
await pg.evaluate(() => { document.querySelectorAll('#bdList li').forEach(li => clearTimeout(li._mvT)); document.getAnimations().filter(a => a.effect?.target?.closest?.('#bdList')).forEach(a => { a.pause(); a.currentTime = 450; }); });
await pg.screenshot({path: join(out, 'overtake-board.png'), clip: {x: 1440, y: 60, width: 480, height: 700}});
if (!r.same) fail('rows were rebuilt (names would blink)');
if (r.second !== 'Player 6' || !r.pass || r.arrow !== '▲4') fail('overtake not shown on Player 6');
if (r.drops !== 4) fail('passed rows not marked');
if (r.ranks !== '1,2,3,4,5,6,7,8') fail('rank numbers wrong');
// a second overtake (Player 8 → 3rd), left to run and clear on its own
await pg.evaluate(() => { const {G, E} = window.__AR; G.S.players.p7.prog = 5.6; E.afterMove(); });
await pg.waitForTimeout(300);
const r2 = await pg.evaluate(() => { const li = document.querySelectorAll('#bdList li')[2]; window.__p8 = li; return [li.querySelector('.n').textContent, li.classList.contains('pass'), li.querySelector('.up').textContent]; });
if (r2.join() !== 'Player 8,true,▲5') fail('second overtake: ' + r2);
await pg.waitForTimeout(3200);
if (await pg.evaluate(() => window.__p8.classList.contains('pass') || window.__p8.querySelector('.up').textContent)) fail('overtake effect did not clear');
await browser.close(); server.close();
console.log(bad ? 'OVERTAKE PROBLEMS' : 'overtake OK'); process.exit(bad ? 1 : 0);
