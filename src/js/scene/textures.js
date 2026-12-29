/* ============================================================
   PROCEDURAL TEXTURES (drawn on canvas, nothing downloaded)
   ============================================================ */
import * as THREE from 'three';

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Tileable water normal map: sum of sine waves with integer frequencies, turned into normals. */
export function waterNormals(size = 256) {
  const c = canvas(size), g = c.getContext('2d'), img = g.createImageData(size, size), H = new Float32Array(size * size);
  const waves = [];
  for (let i = 0; i < 26; i++) {
    const f = 1 + (Math.random() * (i < 8 ? 3 : 14) | 0);
    const a = Math.random() * Math.PI * 2;
    waves.push({kx: Math.round(Math.cos(a) * f), ky: Math.round(Math.sin(a) * f), amp: 1 / (1 + f * .9), ph: Math.random() * 6.28});
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let h = 0; for (const w of waves) h += w.amp * Math.sin((w.kx * x + w.ky * y) / size * Math.PI * 2 + w.ph);
    H[y * size + x] = h;
  }
  const at = (x, y) => H[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y + 1) - at(x, y - 1)) * 2.2;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize(), i = (y * size + x) * 4;
    img.data[i] = (n.x * .5 + .5) * 255; img.data[i + 1] = (n.y * .5 + .5) * 255; img.data[i + 2] = (n.z * .5 + .5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}
/** Soft, broken white blob for foam and wakes. */
export function foamTexture(size = 128) {
  const c = canvas(size), g = c.getContext('2d');
  const r = size / 2;
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.pow(Math.random(), .7) * r * .62;
    const x = r + Math.cos(a) * d, y = r + Math.sin(a) * d, rr = rnd(4, r * .32);
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  // fade the edges so the quad never shows
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(r, r, r * .3, r, r, r); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
/** Checkered banner with a word in the middle (start / finish gates). */
export function bannerTexture(word, color = '#ffffff') {
  const c = canvas(1024, 128), g = c.getContext('2d');
  const s = 32;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 32; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * s, y * s, s, s); }
  g.fillStyle = 'rgba(10,20,40,.92)'; g.fillRect(300, 8, 424, 112);
  g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(303, 11, 418, 106);
  g.font = '900 78px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.fillText(word, 512, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Glossy "?" face for the item box. */
export function itemBoxTexture() {
  const c = canvas(256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 256, 256);
  ['#ff4d8d', '#ffb000', '#3dff8b', '#3db8ff', '#b36bff'].forEach((col, i, a) => gr.addColorStop(i / (a.length - 1), col));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 14; g.strokeRect(10, 10, 236, 236);
  g.font = '900 180px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 14; g.strokeStyle = '#1a1030'; g.strokeText('?', 128, 140); g.fillStyle = '#fff'; g.fillText('?', 128, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Emoji drawn into a sprite texture (uses the computer's emoji font). */
export function emojiTexture(ch, size = 128) {
  const c = canvas(size), g = c.getContext('2d');
  g.font = `${size * .78}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, size / 2, size * .55);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function softDot(size = 64) {
  const c = canvas(size), g = c.getContext('2d'), r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); return t;
}
/** Soft dark navy-teal contact shadow underneath boats and islands. */
let _shadTex = null;
export function boatShadowTexture(size = 128) {
  if (_shadTex) return _shadTex;
  const c = canvas(size), g = c.getContext('2d'), r = size / 2;
  const gr = g.createRadialGradient(r, r, r * .1, r, r, r * .94);
  gr.addColorStop(0, 'rgba(0,48,86,.42)'); gr.addColorStop(.55, 'rgba(0,48,86,.18)'); gr.addColorStop(1, 'rgba(0,48,86,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = _shadTex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Frothy white waterline collar stronger at the bow (+x) and tapering toward the stern (-x). */
let _collarTex = null;
export function waterlineFoamTexture(size = 128) {
  if (_collarTex) return _collarTex;
  const c = canvas(size), g = c.getContext('2d'), r = size / 2;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const bowWeight = Math.max(.2, .55 + .45 * Math.cos(a));
    const px = r + Math.cos(a) * r * .72, py = r + Math.sin(a) * r * .58;
    const rr = r * (.11 + .12 * bowWeight) * (.75 + Math.random() * .5);
    const gr = g.createRadialGradient(px, py, 0, px, py, rr);
    gr.addColorStop(0, `rgba(255,255,255,${(.48 * bowWeight).toFixed(3)})`);
    gr.addColorStop(.55, `rgba(235,250,255,${(.22 * bowWeight).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, rr, 0, Math.PI * 2); g.fill();
  }
  // Cut out the inner hull core slightly so foam hugs the perimeter cleanly
  g.globalCompositeOperation = 'destination-out';
  const inner = g.createRadialGradient(r * .98, r, r * .12, r * .98, r, r * .52);
  inner.addColorStop(0, 'rgba(0,0,0,.85)'); inner.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = inner; g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'destination-in';
  const outer = g.createRadialGradient(r, r, r * .35, r, r, r * .96);
  outer.addColorStop(0, '#000'); outer.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = outer; g.fillRect(0, 0, size, size);
  const t = _collarTex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Soft cyan-white fan headlight beam pointing right (+x) for Night Neon mode. */
let _headTex = null;
export function headlightTexture(size = 128) {
  if (_headTex) return _headTex;
  const c = canvas(size), g = c.getContext('2d'), r = size / 2;
  g.save();
  g.beginPath();
  g.moveTo(size * .04, r - size * .04);
  g.lineTo(size * .94, size * .08);
  g.quadraticCurveTo(size * .98, r, size * .94, size * .92);
  g.lineTo(size * .04, r + size * .04);
  g.closePath();
  const gr = g.createLinearGradient(size * .04, 0, size * .96, 0);
  gr.addColorStop(0, 'rgba(220,250,255,.85)');
  gr.addColorStop(.4, 'rgba(130,232,255,.42)');
  gr.addColorStop(1, 'rgba(80,210,255,0)');
  g.fillStyle = gr;
  g.filter = 'blur(5px)';
  g.fill();
  g.restore();
  const t = _headTex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Soft layered stylized cumulus cloud sprite texture for sky drift. */
let _cloudTex = null;
export function cloudTexture(size = 256) {
  if (_cloudTex) return _cloudTex;
  const w = size, h = Math.round(size * .55);
  const c = canvas(w, h), g = c.getContext('2d');
  const puffs = [
    [.24, .66, .19], [.40, .48, .24], [.58, .44, .25], [.74, .60, .20], [.50, .64, .26], [.34, .68, .18], [.66, .68, .18],
  ];
  for (const [px, py, rad] of puffs) {
    const cx = px * w, cy = py * h, rr = rad * w;
    const gr = g.createRadialGradient(cx, cy - rr * .22, rr * .08, cx, cy, rr);
    gr.addColorStop(0, 'rgba(255,255,255,.95)');
    gr.addColorStop(.65, 'rgba(240,248,255,.72)');
    gr.addColorStop(1, 'rgba(225,240,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill();
  }
  const t = _cloudTex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Woven bamboo basket texture for Vietnamese Thuyền Thúng and Nón Lá. */
let _bambooTex = null;
export function bambooWeaveTexture(size = 128) {
  if (_bambooTex) return _bambooTex;
  const c = canvas(size), g = c.getContext('2d');
  g.fillStyle = '#c8964e'; g.fillRect(0, 0, size, size);
  const step = 16;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const horiz = ((x / step + y / step) | 0) % 2 === 0;
      g.fillStyle = horiz ? '#d9ab62' : '#b5813b';
      g.fillRect(x + 1, y + 1, step - 2, step - 2);
      g.fillStyle = 'rgba(70,40,10,.28)';
      if (horiz) g.fillRect(x, y + step - 2, step, 2);
      else g.fillRect(x + step - 2, y, 2, step);
    }
  }
  const t = _bambooTex = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Warm teak wood deck planks texture. */
let _teakTex = null;
export function teakDeckTexture(size = 128) {
  if (_teakTex) return _teakTex;
  const c = canvas(size), g = c.getContext('2d');
  g.fillStyle = '#c9935b'; g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 16) {
    g.fillStyle = (y / 16) % 2 ? '#d49f68' : '#be8750';
    g.fillRect(0, y, size, 14);
    g.fillStyle = '#5c3a1e';
    g.fillRect(0, y + 14, size, 2);
  }
  const t = _teakTex = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  t.colorSpace = THREE.SRGBColorSpace; return t;
}
