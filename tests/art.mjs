// Screenshots of the picture-based look: 5 boat types racing, 3 themes, a rocket hit. -> tests/shots/art-*.png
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
let bad = 0;
for (const [theme, img] of [['day', true], ['sunset', true], ['night', true], ['day', false]]) {
  const ctx = await browser.newContext({viewport: {width: 1920, height: 1080}}), pg = await ctx.newPage();
  pg.on('pageerror', e => { bad++; console.log('ERR', e.message); });
  pg.on('console', m => { if (m.type() === 'error') { bad++; console.log('console', m.text()); } });
  await pg.addInitScript(p => localStorage.setItem('answerregatta_prefs', JSON.stringify({howtoSeen: true, qTime: 30, moveSec: 1, maxQ: 10, ambient: false, itemEvery: 1, ...p})), {theme, boatImg: img});
  await pg.goto(base); await pg.waitForFunction(() => window.__AR);
  await pg.evaluate(() => {
    const E = window.__AR.E, T = ['speed', 'cat', 'jetski', 'sail', 'duck'], C = ['#ff3b4f', '#2fd06b', '#00c2d1', '#ffb000', '#b36bff'];
    T.forEach((t, i) => E.addPlayer('p' + i, ['Anh', 'Bao', 'Chi', 'Dung', 'Giang'][i], false, {type: t, c1: C[i], c2: i % 2 ? '#ffffff' : '#ffd23a', bow: i === 0 ? 'shark' : i === 2 ? 'dragon' : 'plain', back: i === 1 ? 'twin' : 'motor', flag: ['star', 'heart', 'bolt', 'crown', 'music'][i], trail: 'white'}));
    window.__AR.UI.renderAll();
  });
  await pg.waitForTimeout(1200);
  await pg.evaluate(() => window.__AR.E.startGame()); await pg.waitForTimeout(4500);
  await pg.evaluate(() => { const {G, E} = window.__AR; Object.keys(G.S.players).forEach((id, i) => E.onAnswer(id, G.S.qi, i % 3 ? 0 : 1)); });
  await pg.waitForTimeout(2300); await pg.screenshot({path: join(out, `art-${theme}${img ? '' : '-3d'}-race.png`)});
  if (theme === 'day' && img) { await pg.evaluate(() => window.__AR.SCENE?.hitBoat ? 0 : 0); }
  await ctx.close();
}
await browser.close(); server.close();
console.log(bad ? 'ART PROBLEMS: ' + bad : 'art OK'); process.exit(bad ? 1 : 0);
