// Sample CSV check: import data/questions-sample.csv through Settings > Questions > Import CSV,
// then play every question with one phone: multiple choice, true/false (True must be shown first)
// and fill in the gap (typed answers, incl. typing only the missing part after a "h___" hint).
// Usage: node tests/sample.mjs [--shots]     (build first: npm run build)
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
  await host.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, qTime: 12, moveSec: 0.5, maxQ: 0, shuffleQ: false, itemEvery: 0, finishPct: 100, fastBonus: 0, room: 'SAMP1', ambient: false, bank: 'question,correct\nPlaceholder,x'}));
  });
  await host.goto(base + '?net=local');
  await host.waitForFunction(() => window.__AR && document.querySelector('#net').textContent.includes('SAMP1'));
  assert.equal(await host.evaluate(() => window.__AR.G.BANK.length), 1);

  // import the sample file through the real Settings UI
  await host.click('#bSet');
  await host.locator('#setTabs button').nth(1).click();
  await host.locator('#setPane input[type=file]').setInputFiles(join(root, 'data/questions-sample.csv'));
  await host.waitForFunction(() => window.__AR.G.BANK.length > 1);
  const info = await host.textContent('#setPane .info:nth-of-type(2)');
  console.log('settings:', info.trim());
  assert.doesNotMatch(info, /Bad lines|Dòng lỗi/);
  await shot(host, 'sample-settings');
  const bank = await host.evaluate(() => window.__AR.G.BANK);
  const kinds = bank.map(q => q.typed ? 'gap' : q.opts.length === 2 ? 'tf' : 'mcq');
  console.log('kinds:', kinds.join(' '));
  assert.ok(kinds.filter(k => k === 'tf').length >= 4 && kinds.filter(k => k === 'gap').length >= 4 && kinds.filter(k => k === 'mcq').length >= 8);
  await host.keyboard.press('Escape'); await host.evaluate(() => document.querySelector('#settings').classList.add('hide'));

  const ph = await ctx.newPage(); watch(ph, 'Lan'); await ph.setViewportSize({width: 400, height: 800});
  await ph.addInitScript(() => localStorage.removeItem('answerregatta_phone_SAMP1'));
  await ph.goto(base + '?room=SAMP1&net=local');
  await ph.waitForSelector('#phJoin:not(.hide)', {timeout: 10000});
  await ph.fill('#phNameIn', 'Lan'); await ph.click('#phGo');
  await ph.waitForSelector('#phWait:not(.hide)');
  await host.waitForFunction(() => Object.keys(window.__AR.G.S.players).length === 1);

  await host.click('#bMain');
  const seen = {mcq: 0, tf: 0, gap: 0};
  for (let n = 0; n < bank.length; n++) {
    await host.waitForFunction(() => ['question', 'end'].includes(window.__AR.G.S.phase), null, {timeout: 20000});
    if (await host.evaluate(() => window.__AR.G.S.phase) === 'end') break;
    const q = await host.evaluate(() => { const s = window.__AR.G.S; return {...window.__AR.G.BANK[s.order[s.qi]], perm: s.perm}; });
    const kind = q.typed ? 'gap' : q.opts.length === 2 ? 'tf' : 'mcq';
    if (await ph.evaluate(() => !!document.querySelector('#phChoice:not(.hide)'))) await ph.click('#pcKeep');
    await ph.waitForSelector('#phQ:not(.hide)');
    await ph.waitForFunction(t => document.querySelector('#phQt').textContent === t, q.q);
    if (kind === 'gap') {
      // with a "h___" hint, type only the missing part; otherwise type the answer in capitals
      const m = q.q.toLowerCase().match(/\b([a-z]{1,4})_{2,}/);
      const typed = m && q.answers[0].startsWith(m[1]) ? q.answers[0].slice(m[1].length) : q.answers.at(-1).toUpperCase();
      await ph.fill('#phOpts input', typed); await ph.click('#phOpts button');
    } else {
      const labels = await ph.locator('#phOpts button').allTextContents();
      if (kind === 'tf') { assert.match(labels[0], /True/); assert.match(labels[1], /False/); if (!seen.tf) await shot(ph, 'sample-phone-tf'); }
      await ph.locator('#phOpts button').nth(q.perm.indexOf(0)).click();
    }
    if (kind === 'gap' && !seen.gap) await shot(ph, 'sample-phone-gap');
    await host.waitForFunction(() => window.__AR.G.S.phase !== 'question', null, {timeout: 20000});
    await ph.waitForSelector('#phRes:not(.hide)');
    const rt = await ph.textContent('#phRt');
    assert.match(rt, /Correct/, `${kind}: ${q.q} -> ${rt}`);
    seen[kind]++;
    await wait(700);
    if (await host.evaluate(() => window.__AR.G.S.phase) !== 'review') break;
    await host.click('#bMain');
  }
  console.log('answered right:', JSON.stringify(seen));
  assert.ok(seen.mcq >= 8 && seen.tf >= 4 && seen.gap >= 4, 'every kind was played');
  const real = errors.filter(e => !/GL Driver|GPU stall|WebGL/.test(e));
  assert.deepEqual(real, [], 'console errors:\n' + real.join('\n'));
  ok = true; console.log('SAMPLE OK');
} catch (e) { console.error(e); console.error(errors.join('\n')); }
await browser.close(); server.close();
process.exit(ok ? 0 : 1);
