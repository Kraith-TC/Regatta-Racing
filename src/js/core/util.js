/* ============================================================
   UTIL: small DOM + math helpers shared by every mode
   ============================================================ */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rnd = (a, b) => a + Math.random() * (b - a);
export const num = v => parseFloat(v) || 0;
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}
export function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function mkCode(n) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < n; i++) s += A[Math.random() * A.length | 0];
  return s;
}
/** el('div', {class:'x', text:'hi', onclick: fn}, child, ...) */
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}
/** Largest font size where the element still fits its parent box (binary search, wraps at spaces only). */
export function fitText(e, max = 400, min = 10) {
  const box = e && e.parentElement; if (!box) return;
  const cs = getComputedStyle(box);
  const W = box.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight);
  const H = box.clientHeight - num(cs.paddingTop) - num(cs.paddingBottom);
  if (W <= 0 || H <= 0) return;
  let lo = min, hi = max;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2; e.style.fontSize = m + 'px';
    if (e.scrollWidth <= W + 1 && e.scrollHeight <= H + 1) lo = m; else hi = m;
  }
  e.style.fontSize = Math.max(min, Math.floor(lo * .94)) + 'px';
}
export function hexRGB(h) {
  h = String(h || '#fff').replace('#', '');
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
export const rgba = (c, a) => { const [r, g, b] = hexRGB(c); return `rgba(${r},${g},${b},${a})`; };
export function download(name, text, type = 'text/plain;charset=utf-8') {
  const a = el('a', {download: name, href: URL.createObjectURL(new Blob([text], {type}))});
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export function fileToDataURL(f) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
}
