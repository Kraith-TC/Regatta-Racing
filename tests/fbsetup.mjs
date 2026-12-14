// Firebase setup travels by link: ?fb= on the host page is saved in that browser; Settings has a "copy setup link"; phones get fb from the room link.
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
  const base = `http://localhost:${server.address().port}/`, DB = 'demo-default-rtdb.firebaseio.com';
  const cx = await browser.newContext({viewport: {width: 1280, height: 720}, permissions: ['clipboard-read', 'clipboard-write']});
  await cx.addInitScript(() => { if (!localStorage.getItem('answerregatta_prefs')) localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, ambient: false, quality: 'low'})); });
  const p = await cx.newPage(); await p.route(u => /firebaseio|peerjs/.test(new URL(u).hostname), r => r.abort());
  await p.goto(base + '?fb=' + encodeURIComponent(DB), {waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.__AR);
  assert.equal(await p.evaluate(() => window.__AR.G.P.fbUrl), 'https://' + DB, 'link sets the Firebase URL');
  assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('answerregatta_prefs')).fbUrl.includes('demo-default-rtdb')), 'and it is saved in this browser');
  await p.click('#bSet'); await p.click('#setTabs .btn:nth-child(6)');
  assert.equal(await p.inputValue('#setPane input'), 'https://' + DB, 'shown in Settings > Network');
  await p.click('#setPane button:has-text("📋")'); await p.waitForFunction(() => document.querySelector('#setPane').textContent.includes('✓'));
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  assert.ok(clip.includes('?fb=' + encodeURIComponent(DB)), 'copied setup link: ' + clip);
  // the room link for phones carries it too
  const phoneLink = await p.evaluate(() => document.querySelector('#lbLink') && document.querySelector('#lbLink').title);
  assert.ok(!phoneLink || phoneLink.includes('fb=' + encodeURIComponent(DB)), 'phone link has fb: ' + phoneLink);
  // a second computer = a fresh browser profile: the setup link configures it
  const cx2 = await browser.newContext({viewport: {width: 1280, height: 720}}), p2 = await cx2.newPage(); await p2.route(u => /firebaseio|peerjs/.test(new URL(u).hostname), r => r.abort());
  await p2.goto(clip.replace(/^https?:\/\/[^/]+\//, base), {waitUntil: 'domcontentloaded'}); await p2.waitForFunction(() => window.__AR);
  assert.equal(await p2.evaluate(() => window.__AR.G.P.fbUrl), 'https://' + DB, 'second computer configured by the link');
  ok = true; console.log('FBSETUP OK');
} catch (e) { console.error(e); }
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
