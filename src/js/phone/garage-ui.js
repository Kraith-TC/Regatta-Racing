/* ============================================================
   PHONE GARAGE: pick a boat type, colours and parts with a live,
   rotating 3D preview. Looks only, never speed.
   ============================================================ */
import * as THREE from 'three';
import {$, el} from '../core/util.js';
import {t} from '../core/i18n.js';
import {BOAT_COLORS} from '../core/config.js';
import {BOAT_TYPES, ACCENTS, PARTS, PART_ICON, cleanBoat, randomBoat} from '../core/garage.js';
import {makeAnyBoat as makeBoat, SPRITE_PARTS} from '../scene/boat-sprite.js';
import {ART} from '../scene/art.js';

const TABS = [['type', 'gType'], ['c1', 'gColor'], ['c2', 'gAccent'], ['bow', 'gBow'], ['top', 'gTop'], ['back', 'gBack'], ['flag', 'gFlag'], ['hat', 'gHat'], ['trail', 'gTrail']];
const G = {r: null, scene: null, cam: null, boat: null, cfg: null, tab: 'type', taken: [], onChange: null, raf: 0, on: false};

function initGL() {
  const cv = $('#gvCanvas');
  try { G.r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true}); } catch (e) { G.r = null; cv.classList.add('hide'); return; }
  G.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  G.scene = new THREE.Scene();
  G.scene.add(new THREE.HemisphereLight('#ffffff', '#6aa6c8', 1.1));
  const d = new THREE.DirectionalLight('#fff4d6', 1.6); d.position.set(-3, 6, 4); G.scene.add(d);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(4.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#2bb3c9', transparent: true, opacity: .9}));
  sea.position.y = -.05; sea.renderOrder = -1; sea.material.depthWrite = false; G.scene.add(sea);   // drawn first and never in front: the motor hanging off the stern stays visible
  G.cam = new THREE.PerspectiveCamera(32, 1, .1, 50); G.cam.position.set(-7.2, 4.6, 8.6); G.cam.lookAt(0, .9, 0);
}
function resize() {
  if (!G.r) return; const cv = $('#gvCanvas'), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  G.r.setSize(w, h, false); G.cam.aspect = w / h; G.cam.updateProjectionMatrix();
  const k = Math.max(1, 1.05 / G.cam.aspect); G.cam.position.set(-7.2 * k, 4.6 * k, 8.6 * k); G.cam.lookAt(0, .9, 0);
}
function rebuild() {
  if (!G.r) return;
  if (G.boat) G.scene.remove(G.boat.root);
  G.boat = makeBoat(G.cfg); G.boat.root.scale.setScalar(1); G.scene.add(G.boat.root);
}
function loop(ms) {
  if (!G.on) return; G.raf = requestAnimationFrame(loop);
  if (G.r && G.boat) { const tt = ms / 1000; if (!G.boat.sprite) G.boat.root.rotation.y = tt * .6; G.boat.wave(tt, 1.2); G.r.render(G.scene, G.cam); }
}
function options(tab) {
  if (tab === 'type') return BOAT_TYPES;
  if (tab === 'c1') return BOAT_COLORS;
  if (tab === 'c2') return ACCENTS;
  if (ART.img && SPRITE_PARTS[tab]) return SPRITE_PARTS[tab];
  return PARTS[tab];
}
function draw() {
  const tabs = $('#gvTabs'); tabs.innerHTML = ''; const tabs_ = () => TABS.filter(([k]) => !(ART.img && k === 'top'));
  if (!tabs_().some(([k]) => k === G.tab)) G.tab = 'type';
  for (const [k, lab] of tabs_()) tabs.append(el('button', {class: 'gv-tab' + (G.tab === k ? ' on' : ''), text: t(lab), onclick: () => { G.tab = k; draw(); }}));
  const box = $('#gvOpts'); box.innerHTML = '';
  for (const v of options(G.tab)) {
    const on = G.cfg[G.tab] === v;
    const isCol = G.tab === 'c1' || G.tab === 'c2';
    const used = G.tab === 'c1' && G.taken.includes(v) && !on;
    const b = el('button', {class: 'gv-opt' + (on ? ' on' : '') + (isCol ? ' col' : '') + (used ? ' used' : ''), disabled: used || null, onclick: () => pick(v)});
    if (isCol) b.style.background = v; else b.textContent = PART_ICON[G.tab][v] || v;
    box.append(b);
  }
}
function pick(v) {
  G.cfg = cleanBoat({...G.cfg, [G.tab]: v}); rebuild(); draw();
  G.onChange && G.onChange(G.cfg);
}
export const GV = {
  /** open the garage with a starting boat; onChange(cfg) is called after every pick */
  open(cfg, taken, onChange) {
    if (!G.r && !G.scene) initGL();
    G.cfg = cleanBoat(cfg); G.taken = taken || []; G.onChange = onChange; G.on = true;
    $('#phGarage').classList.remove('hide');
    resize(); rebuild(); draw(); cancelAnimationFrame(G.raf); G.raf = requestAnimationFrame(loop);
  },
  update(cfg, taken) { G.taken = taken || []; if (cfg) { G.cfg = cleanBoat(cfg); rebuild(); } draw(); },
  close() { G.on = false; cancelAnimationFrame(G.raf); $('#phGarage').classList.add('hide'); },
  dice() { G.cfg = randomBoat(BOAT_COLORS.find(c => !G.taken.includes(c))); rebuild(); draw(); G.onChange && G.onChange(G.cfg); },
  texts() { if (G.cfg) draw(); },
};
addEventListener('resize', () => G.on && resize());
