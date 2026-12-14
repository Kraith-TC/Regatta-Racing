// Item target picker: rocket / mine can be aimed at any player from the phone; Auto keeps the old rule.
// Usage: node tests/target.mjs   (build first: npm run build)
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
const ctx = await browser.newContext();
const errors = [];
const watch = (pg, who) => { pg.on('pageerror', e => errors.push(`${who}: ${e.message}`)); };
const wait = ms => new Promise(r => setTimeout(r, ms));
let ok = false;
try {
  const host = await ctx.newPage(); watch(host, 'host'); await host.setViewportSize({width: 1920, height: 1080});
  await host.addInitScript(() => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, qTime: 60, moveSec: 1, shuffleQ: false, room: 'TGT01', ambient: false})); });
  await host.goto(base + '?net=local');
  await host.waitForFunction(() => window.__AR && document.querySelector('#net').textContent.includes('TGT01'));
  const names = ['Lan', 'Minh', 'Ha', 'Zed'], ph = {};
  for (const n of names) {
    const p = await ctx.newPage(); watch(p, n); await p.setViewportSize({width: 400, height: 800});
    await p.addInitScript(() => localStorage.removeItem('answerregatta_phone_TGT01'));
    await p.goto(base + '?room=TGT01&net=local'); await p.waitForSelector('#phJoin:not(.hide)', {timeout: 10000});
    await p.fill('#phNameIn', n); await p.click('#phGo'); await p.waitForSelector('#phWait:not(.hide)'); ph[n] = p;
  }
  await host.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 4);
  await host.click('#bMain'); await host.waitForFunction(() => window.__AR.G.S.phase === 'question');
  const set = (name, prog, item) => host.evaluate(([n, pr, it]) => { const p = Object.values(window.__AR.G.S.players).find(x => x.name === n); p.prog = pr; if (it !== undefined) p.item = it; return p; }, [name, prog, item]);
  const prog = n => host.evaluate(n => Object.values(window.__AR.G.S.players).find(x => x.name === n).prog, n);
  // order: Zed .8, Lan .6, Minh .4, Ha .2
  await set('Zed', .8); await set('Lan', .6, 'rocket'); await set('Minh', .4); await set('Ha', .2);
  await host.evaluate(() => window.__AR.E.afterMove());
  await ph.Lan.waitForSelector('#phItem:not(.none)');
  // 1) rocket aimed at Ha (behind, not the default Zed)
  await ph.Lan.evaluate(() => document.querySelector('#phItem').click()); await ph.Lan.waitForSelector('#phTarget:not(.hide)');
  const rows = await ph.Lan.locator('#tgList .tg-row').allTextContents();
  console.log('rows:', rows.join(' | '));
  assert.equal(rows.length, 4, 'Auto + 3 other players');
  assert.match(rows[1], /Zed/); assert.match(rows[1], /#1/); assert.ok((await ph.Lan.locator('#tgList .tg-row').nth(1).getAttribute('class')).includes('def'), 'Zed is the default rocket target');
  await mkdir(join(root, 'tests/shots'), {recursive: true}); await ph.Lan.screenshot({path: join(root, 'tests/shots/phone-target.png')});
  await ph.Lan.locator('#tgList .tg-row', {hasText: 'Ha'}).evaluate(e => e.click());
  await host.waitForFunction(() => window.__AR.G.S.players && Object.values(window.__AR.G.S.players).find(x => x.name === 'Lan').item === null);
  await host.waitForFunction(() => Object.values(window.__AR.G.S.players).find(x => x.name === 'Ha').prog < .2, null, {timeout: 8000});
  assert.equal(await prog('Zed'), .8, 'default target untouched'); assert.ok(await prog('Ha') < .2, 'Ha was hit');
  assert.equal(await ph.Lan.locator('#phTarget.hide').count(), 1, 'picker closes');
  // 2) mine with Auto -> boat right behind (Minh)
  await wait(1500);
  await set('Ha', .2); await set('Minh', .4); await set('Lan', .6, 'mine'); await host.evaluate(() => window.__AR.E.afterMove());
  await ph.Lan.waitForFunction(() => !document.querySelector('#phItem').classList.contains('none') && /mine/i.test(document.querySelector('#phItemT').textContent));
  await ph.Lan.evaluate(() => document.querySelector('#phItem').click()); await ph.Lan.waitForSelector('#phTarget:not(.hide)');
  await ph.Lan.locator('#tgList .tg-auto').evaluate(e => e.click());
  await host.waitForFunction(() => Object.values(window.__AR.G.S.players).find(x => x.name === 'Minh').prog < .4, null, {timeout: 8000});
  // 3) shield: no picker
  await wait(1500);
  await set('Lan', .6, 'shield'); await host.evaluate(() => window.__AR.E.afterMove());
  await ph.Lan.waitForFunction(() => /shield/i.test(document.querySelector('#phItemT').textContent));
  await ph.Lan.evaluate(() => document.querySelector('#phItem').click()); await wait(300);
  assert.equal(await ph.Lan.locator('#phTarget.hide').count(), 1, 'shield needs no target');
  await host.waitForFunction(() => Object.values(window.__AR.G.S.players).find(x => x.name === 'Lan').shield >= 0);
  // 4) a bad target from the network falls back to the old rule (no crash)
  await set('Lan', .6, 'rocket'); await set('Zed', .8);
  await host.evaluate(() => { const p = Object.entries(window.__AR.G.S.players).find(([, x]) => x.name === 'Lan')[0]; window.__AR.E.useItem(p, 'nobody'); });
  await host.waitForFunction(() => Object.values(window.__AR.G.S.players).find(x => x.name === 'Zed').prog < .8, null, {timeout: 8000});
  assert.deepEqual(errors.filter(e => !/GL Driver|GPU stall|WebGL/.test(e)), []);
  ok = true; console.log('TARGET OK');
} catch (e) { console.error(e); console.error(errors.join('\n')); }
await browser.close(); server.close();
process.exit(ok ? 0 : 1);
