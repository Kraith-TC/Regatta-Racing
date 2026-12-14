// End-to-end check: host (TV) + phones in one browser, linked with the local relay (?net=local).
// Plays a short race: join, answer, item box + item use, finish, winner. Saves screenshots to tests/shots/.
// Usage: node tests/e2e.mjs [--shots]     (build first: npm run build)
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.argv.includes('--shots'), shotDir = join(root, 'tests/shots');
const server = createServer(async (req, res) => {
  try { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}).end(await readFile(join(root, 'dist/index.html'))); }
  catch { res.writeHead(500).end('build first'); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const ctx = await browser.newContext();
const errors = [];
const watch = (pg, who) => { pg.on('pageerror', e => errors.push(`${who}: ${e.message}`)); pg.on('console', m => { if (m.type() === 'error') errors.push(`${who}: ${m.text()}`); }); };
const shot = async (pg, name) => { if (SHOTS) { await mkdir(shotDir, {recursive: true}); await pg.screenshot({path: join(shotDir, name + '.png')}); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
let ok = false;
try {
  const host = await ctx.newPage(); watch(host, 'host');
  await host.setViewportSize({width: 1920, height: 1080});
  // short race: 3 questions, quick timers, no shuffle, an item box on every 2nd question
  await host.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, qTime: 12, moveSec: 1, maxQ: 4, shuffleQ: false, itemEvery: 2, room: 'TEST1', ambient: false}));
  });
  await host.goto(base + '?net=local');
  await host.waitForFunction(() => window.__AR && document.querySelector('#net').textContent.includes('TEST1'));
  // layout: nothing scrolls at 1080p
  assert.ok(await host.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth), 'host page scrolls');

  const names = ['Lan', 'Minh', 'Ha'], phones = [];
  for (const n of names) {
    const ph = await ctx.newPage(); watch(ph, n); await ph.setViewportSize({width: 400, height: 800});
    // phones in one test browser share localStorage; real phones don't, so forget the saved seat first
    await ph.addInitScript(() => localStorage.removeItem('answerregatta_phone_TEST1'));
    await ph.goto(base + '?room=TEST1&net=local');
    await ph.waitForSelector('#phJoin:not(.hide)', {timeout: 10000});
    await ph.fill('#phNameIn', n); await ph.click('#phGo');
    await ph.waitForSelector('#phWait:not(.hide)'); phones.push(ph);
  }
  await host.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 3);
  await shot(phones[0], 'phone-wait'); await shot(host, 'tv-lobby');
  await host.click('#bBots');   // 2 bots too
  await host.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 5);

  await host.click('#bMain');
  for (let q = 0; q < 4; q++) {
    await host.waitForFunction(() => ['question', 'end'].includes(window.__AR.G.S.phase), null, {timeout: 15000});
    if (await host.evaluate(() => window.__AR.G.S.phase) === 'end') break;
    for (const [i, ph] of phones.entries()) {
      await ph.waitForSelector('#phQ:not(.hide)');
      // Lan always right (correct option has data id 0), Minh always wrong, Ha does not answer
      const c = await host.evaluate(() => window.__AR.G.S.perm.indexOf(0));
      if (i === 0) await ph.locator('#phOpts button').nth(c).click();
      if (i === 1) await ph.locator('#phOpts button').nth((c + 1) % 4).click();
    }
    if (q === 0) { await wait(400); await shot(host, 'tv-question'); await shot(phones[0], 'phone-question'); }
    await host.waitForFunction(() => window.__AR.G.S.phase !== 'question', null, {timeout: 15000});
    await phones[0].waitForSelector('#phRes:not(.hide)');
    assert.match(await phones[0].textContent('#phRt'), /Correct/);
    assert.match(await phones[1].textContent('#phRt'), /Wrong/);
    if (q === 0) { await wait(700); await shot(host, 'tv-review'); await shot(phones[0], 'phone-result'); }
    const st = await host.evaluate(() => { const s = window.__AR.G.S; return {phase: s.phase, hard: s.hard, lan: Object.values(s.players).find(p => p.name === 'Lan')}; });
    if (st.hard) {   // Lan answered the item question right -> has an item -> uses it from the phone
      assert.ok(st.lan.item, 'Lan should get an item');
      await phones[0].waitForSelector('#phItem:not(.none)');
      await phones[0].waitForSelector('#phChoice:not(.hide)', {timeout: 8000});   // the "use it or keep it?" card
      if (SHOTS) await phones[0].screenshot({path: join(shotDir, 'phone-item-choice.png')});
      await phones[0].click('#pcUse');
      if (await phones[0].evaluate(() => !!document.querySelector('#phTarget:not(.hide)'))) await phones[0].locator('#tgList .tg-auto').click();   // rocket / mine ask who to aim at
      await wait(1600); await shot(host, 'tv-item');
      assert.equal(await host.evaluate(() => Object.values(window.__AR.G.S.players).find(p => p.name === 'Lan').item), null);
    }
    await wait(1300);
    if (await host.evaluate(() => window.__AR.G.S.phase) !== 'review') break;
    await host.click('#bMain');
  }
  await host.waitForFunction(() => window.__AR.G.S.phase === 'end', null, {timeout: 20000});
  await wait(1500); await shot(host, 'tv-winner');
  const res = await host.evaluate(() => { const s = window.__AR.G.S; return {winner: s.players[s.winner].name, progs: Object.values(s.players).map(p => [p.name, +p.prog.toFixed(2)])}; });
  console.log('winner:', res.winner, JSON.stringify(res.progs));
  const lan = res.progs.find(p => p[0] === 'Lan')[1], minh = res.progs.find(p => p[0] === 'Minh')[1];
  assert.ok(lan > minh, 'always-right Lan must be ahead of always-wrong Minh');
  await phones[0].waitForSelector('#phEnd:not(.hide)'); await shot(phones[0], 'phone-end');
  // undo-free sanity: new race puts everyone back at the start
  await host.evaluate(() => window.__AR.UI.showWinner());   // the end may race with our last Next click, which toggles the card
  await host.click('#wNew');
  assert.ok(await host.evaluate(() => Object.values(window.__AR.G.S.players).every(p => p.prog === 0)));
  const real = errors.filter(e => !/GL Driver|GPU stall|WebGL/.test(e));
  assert.deepEqual(real, [], 'console errors:\n' + real.join('\n'));
  ok = true; console.log('E2E OK');
} catch (e) { console.error(e); console.error(errors.join('\n')); }
await browser.close(); server.close();
process.exit(ok ? 0 : 1);
