// Build: bundle src/ into ONE self-contained file dist/index.html
// (three.js, PeerJS, QR library, CSS and the brand intro are all inlined).
// Usage: node scripts/build.mjs [--dev]   (--dev = not minified, keeps names)
import {build, transform} from 'esbuild';
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dev = process.argv.includes('--dev');
const r = p => readFileSync(join(root, p), 'utf8');

const js = await build({
  entryPoints: [join(root, 'src/js/main.js')], bundle: true, write: false, format: 'iife', target: 'es2020',
  minify: !dev, legalComments: 'none', loader: {'.csv': 'text', '.webp': 'dataurl', '.glb': 'base64'}, define: {'process.env.NODE_ENV': '"production"'},
});
const bundle = js.outputFiles[0].text;
const cssSrc = ['base.css', 'host.css', 'phone.css', 'ctl.css'].map(f => r('src/styles/' + f)).join('\n');
const css = dev ? cssSrc : (await transform(cssSrc, {loader: 'css', minify: true})).code;
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const scripts = [r('vendor/peerjs.min.js'), r('vendor/qrcode.js'), bundle].map(s => `<script>${safe(s)}</script>`).join('\n');
const html = r('src/index.html').replace('<!--STYLES-->', () => `<style>${css}</style>`).replace('<!--SCRIPTS-->', () => scripts);

mkdirSync(join(root, 'dist'), {recursive: true});
const out = join(root, 'dist/index.html');
writeFileSync(out, html);
// Ken's intro (2.5 s) + "By Kiên Khúc" watermark
const brand = join(root, 'assets/brand/kk-brand.html');
if (existsSync(brand)) {
  const args = [join(root, 'scripts/add_brand.py'), out, 'Answer Regatta', brand];
  let ran = false;
  for (const py of ['python3', 'py']) {
    try { execFileSync(py, args, {stdio: 'pipe'}); ran = true; break; } catch (_) {}
  }
  if (!ran) {
    // Exact Node equivalent of add_brand.py when Python is not installed on Windows
    const block = readFileSync(brand, 'utf8').replaceAll('{{TITLE}}', 'Answer Regatta').trim();
    let page = readFileSync(out, 'utf8');
    const oldRe = /<!--KK-BRAND-->[\s\S]*?<!--\/KK-BRAND-->/;
    if (oldRe.test(page)) page = page.replace(oldRe, () => block);
    else {
      const headEnd = Math.max(0, page.indexOf('</head>'));
      const sub = page.slice(headEnd), m = /<body[^>]*>/i.exec(sub);
      if (m) { const idx = headEnd + m.index + m[0].length; page = page.slice(0, idx) + '\n' + block + page.slice(idx); }
    }
    writeFileSync(out, page);
  }
  console.log('Đã gắn intro + watermark vào', out);
}
const kb = (readFileSync(out).length / 1024).toFixed(0);
console.log(`dist/index.html  ${kb} KB${dev ? ' (dev)' : ''}`);
