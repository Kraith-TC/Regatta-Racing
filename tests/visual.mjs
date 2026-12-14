// Screenshots of the TV at several sizes / themes / languages (for a human to look at).
// Usage: node tests/visual.mjs   -> tests/shots/visual-*.png
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'tests/shots');
await mkdir(out, {recursive: true});
const server = createServer(async (q, r) => r.writeHead(200, {'content-type': 'text/html'}).end(await readFile(join(root, 'dist/index.html')))).listen(0);
const base = `http://localhost:${server.address().port}/?net=local`;
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const ONLY = process.argv[2]; const cases0 = [
  {name: '1080-day-en', w: 1920, h: 1080, prefs: {theme: 'day', lang: 'en'}, n: 15},
  {name: '4k-sunset-vi', w: 3840, h: 2160, prefs: {theme: 'sunset', lang: 'vi'}, n: 8},
  {name: 'small-night', w: 1100, h: 700, prefs: {theme: 'night', lang: 'en'}, n: 6},
  {name: '1080-low', w: 1920, h: 1080, prefs: {theme: 'day', quality: 'low'}, n: 6},
]; const cases = ONLY ? cases0.filter(c => c.name.includes(ONLY)) : cases0;
let bad = 0;
for (const c of cases) {
  const ctx = await browser.newContext({viewport: {width: c.w, height: c.h}}), pg = await ctx.newPage();
  pg.on('pageerror', e => { bad++; console.log(c.name, 'ERR', e.message); });
  await pg.addInitScript(p => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, qTime: 30, moveSec: 1, maxQ: 10, ambient: false, itemEvery: 1, ...p})), c.prefs);
  await pg.goto(base); await pg.waitForFunction(() => window.__AR);
  await pg.evaluate(n => { const E = window.__AR.E; for (let i = 0; i < n; i++) E.addPlayer('p' + i, ['Anh', 'Bao', 'Chi', 'Dung', 'Giang', 'Hoa', 'Khanh', 'Linh', 'Mai', 'Nam', 'Oanh', 'Phuc', 'Quan', 'Son', 'Thao Nguyen'][i]); window.__AR.UI.renderAll(); }, c.n);
  await pg.waitForTimeout(1500); await pg.screenshot({path: join(out, `visual-${c.name}-lobby.png`)});
  await pg.evaluate(() => window.__AR.E.startGame()); await pg.waitForTimeout(4500);
  // half answer right at different speeds, then reveal
  await pg.evaluate(() => { const {G, E} = window.__AR; Object.keys(G.S.players).forEach((id, i) => E.onAnswer(id, G.S.qi, i % 3 ? 0 : 1)); });
  await pg.waitForTimeout(2600); await pg.screenshot({path: join(out, `visual-${c.name}-race.png`)});
  const scroll = await pg.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth);
  if (scroll) { bad++; console.log(c.name, 'SCROLLS'); }
  await ctx.close();
}
await browser.close(); server.close();
console.log(bad ? 'VISUAL PROBLEMS: ' + bad : 'visual OK'); process.exit(bad ? 1 : 0);
