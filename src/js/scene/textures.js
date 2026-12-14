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
