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
  minify: !dev, legalComments: 'none', loader: {'.csv': 'text', '.webp': 'dataurl'}, define: {'process.env.NODE_ENV': '"production"'},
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
if (existsSync(brand)) execFileSync('python3', [join(root, 'scripts/add_brand.py'), out, 'Answer Regatta', brand], {stdio: 'inherit'});
const kb = (readFileSync(out).length / 1024).toFixed(0);
console.log(`dist/index.html  ${kb} KB${dev ? ' (dev)' : ''}`);
