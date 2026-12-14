// One click opens the TV window and turns this tab into the teacher screen.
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
try {
  await ctx.addInitScript(() => { if (!localStorage.getItem('answerregatta_prefs')) localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false})); });
  const p = await ctx.newPage(); await p.goto(base + '?net=local'); await p.waitForFunction(() => window.__AR);
  await p.screenshot({path: join(root, 'tests/shots/two-button.png')});
  const [tv] = await Promise.all([ctx.waitForEvent('page'), p.click('#bTwo')]);
  await tv.waitForFunction(() => location.search.includes('tv=1') && window.__AR);
  await p.waitForFunction(() => location.search.includes('ctl=1'));
  await p.waitForFunction(() => document.querySelector('#ctTv').textContent.includes('🟢'), null, {timeout: 10000});
  await p.screenshot({path: join(root, 'tests/shots/two-teacher.png')});
  // popup blocked: nothing navigates, the two links appear
  const q = await ctx.newPage(); await q.goto(base + '?net=local'); await q.waitForFunction(() => window.__AR);
  await q.evaluate(() => { window.open = () => null; });
  await q.click('#bTwo'); await q.waitForSelector('.ovl a[href*="tv=1"]'); assert.ok(!q.url().includes('ctl=1'));
  await q.screenshot({path: join(root, 'tests/shots/two-blocked.png')});
  ok = true; console.log('TWOSCREEN OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
