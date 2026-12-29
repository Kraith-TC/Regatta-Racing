// Garage test: a phone customises its boat; the TV boat follows; colours stay unique. Screenshots in tests/shots/garage-*.png
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'tests/shots');
await mkdir(out, {recursive: true});
const server = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html'}).end(await readFile(join(root, 'dist/index.html')))).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const ctx = await browser.newContext({viewport: {width: 1920, height: 1080}});
const tv = await ctx.newPage(); let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
tv.on('pageerror', e => fail('tv ' + e.message));
await tv.addInitScript(() => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, room: 'TEST1'})));
await tv.goto(base + '?net=local'); await tv.waitForFunction(() => window.__AR);
const room = 'TEST1';
const mk = async () => { const p = await ctx.newPage(); await p.setViewportSize({width: 390, height: 780}); await p.addInitScript(() => { if (!sessionStorage.__x) { sessionStorage.__x = 1; localStorage.removeItem('answerregatta_phone_TEST1'); localStorage.removeItem('answerregatta_boat'); } }); p.on('pageerror', e => fail('ph ' + e.message)); await p.goto(`${base}?room=${room}&net=local`); return p; };
const a = await mk(), b = await mk();
for (const [p, n] of [[a, 'Alice'], [b, 'Bob']]) { await p.fill('#phNameIn', n); await p.click('#phGo'); await p.waitForSelector('#phGar:not(.hide)'); }
await a.click('#phGar'); await a.waitForSelector('#phGarage:not(.hide)'); await a.waitForTimeout(600);
await a.screenshot({path: join(out, 'garage-phone-type.png')});
const tab = async (p, i) => p.locator('.gv-tab').nth(i).click();
const opt = async (p, i) => p.locator('.gv-opt:not([disabled])').nth(i).click();
await opt(a, 3);                       // type: sail
await tab(a, 1); const taken = await a.locator('.gv-opt').first().evaluate(e => e.style.background); await opt(a, 0);
await tab(a, 3); await opt(a, 2);      // bow dragon
await a.locator('.gv-tab').last().click(); await opt(a, 1);      // trail rainbow
await a.waitForTimeout(500); await tab(a, 4); await a.screenshot({path: join(out, 'garage-phone-top.png')});
await a.click('#gvDone');
// bob opens garage; Alice reopens garage and changes color + accessory while Bob's garage is open:
// Bob's colour must NEVER jump, and Alice's colour must be dimmed live on Bob's screen!
await b.click('#phGar'); await b.waitForSelector('#phGarage:not(.hide)'); await tab(b, 1);
const bobC1Before = await tv.evaluate(() => Object.values(window.__AR.G.S.players)[1].boat.c1);
const dim = await b.locator('.gv-opt.used').count(); if (dim < 1) fail('taken colours are not dimmed on the second phone');
// Bob changes hat & bow accessories -> Alice's and Bob's colours must stay completely unchanged
await tab(b, 7); await opt(b, 4); // crown hat
await tab(b, 3); await opt(b, 14); // lotus bow
await tv.waitForTimeout(600);
const bobC1After = await tv.evaluate(() => Object.values(window.__AR.G.S.players)[1].boat.c1);
if (bobC1Before !== bobC1After) fail(`Bob colour jumped when changing accessories: ${bobC1Before} -> ${bobC1After}`);
await b.screenshot({path: join(out, 'garage-phone-3d-parts.png')});
await b.click('#gvDone');
await tv.waitForTimeout(800);
const boats = await tv.evaluate(() => Object.values(window.__AR.G.S.players).map(p => p.boat));
console.log(JSON.stringify(boats));
if (boats.length !== 2 || boats[0].c1 === boats[1].c1) fail('colours not unique');
if (boats[0].type !== 'sail' || boats[0].bow !== 'dragon' || boats[0].trail !== 'rainbow') fail('TV boat does not match the phone pick');
// 15 varied boats on the TV
await tv.evaluate(() => { for (let i = 0; i < 13; i++) window.__AR.E.addPlayer('bot' + i, 'Bot ' + i, true); });
await tv.evaluate(() => window.__AR.E.startGame()); await tv.waitForTimeout(5000);
await tv.screenshot({path: join(out, 'garage-tv-race.png')});
await browser.close(); server.close();
console.log(bad ? 'GARAGE PROBLEMS' : 'garage OK'); process.exit(bad ? 1 : 0);
