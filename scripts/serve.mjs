// Tiny static server for trying the built game on the local network: node scripts/serve.mjs [port]
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, extname, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = +process.argv[2] || 8080;
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json'};
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(dist, path.endsWith('/') ? path + 'index.html' : path);
  if (!file.startsWith(dist)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(file); res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'}).end(b); }
  catch { res.writeHead(404).end('not found'); }
}).listen(port, () => console.log(`Answer Regatta on http://localhost:${port}/`));
