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
const G = {r: null, scene: null, cam: null, boat: null, sea: null, cfg: null, tab: 'type', taken: [], onChange: null, raf: 0, on: false, yaw: -.18, pitch: 23, vel: 0, drag: false, lx: 0, ly: 0, autoAt: 0};

function initGL() {
  const cv = $('#gvCanvas');
  try { G.r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true}); } catch (e) { G.r = null; cv.classList.add('hide'); return; }
  G.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  G.r.toneMapping = THREE.NeutralToneMapping; G.r.toneMappingExposure = .96;
  G.r.outputColorSpace = THREE.SRGBColorSpace;
  G.r.shadowMap.enabled = true; G.r.shadowMap.type = THREE.PCFSoftShadowMap;
  G.scene = new THREE.Scene();
  G.scene.add(new THREE.HemisphereLight('#d6eeff', '#1b4e6e', .65));
  const d = new THREE.DirectionalLight('#fff6e0', 2.0); d.position.set(5, 8, 6);
  d.castShadow = true; d.shadow.mapSize.set(1024, 1024); d.shadow.bias = -.001;
  Object.assign(d.shadow.camera, {left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25});
  G.scene.add(d);
  const rim = new THREE.DirectionalLight('#7ce4ff', .68); rim.position.set(-6, 4, -5); G.scene.add(rim);
  const seaGroup = new THREE.Group();
  const sea = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.8, .28, 44), new THREE.MeshStandardMaterial({color: '#0896b0', roughness: .28, metalness: .12, transparent: true, opacity: .92}));
  sea.position.y = -.18; sea.renderOrder = -1; sea.material.depthWrite = false; sea.receiveShadow = true; seaGroup.add(sea);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.18, .06, 8, 48), new THREE.MeshBasicMaterial({color: '#9eeeff', transparent: true, opacity: .65}));
  ring.rotation.x = Math.PI / 2; ring.position.y = -.03; seaGroup.add(ring);
  G.sea = seaGroup; G.scene.add(seaGroup);
  G.cam = new THREE.PerspectiveCamera(32, 1, .1, 50); updateCam();
  // Touch / mouse drag to spin the 3D boat 360 degrees (horizontal = yaw, vertical = tilt)
  cv.style.touchAction = 'none'; cv.style.cursor = 'grab';
  cv.addEventListener('pointerdown', e => {
    G.drag = true; G.lx = e.clientX; G.ly = e.clientY; G.vel = 0; cv.style.cursor = 'grabbing';
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  });
  cv.addEventListener('pointermove', e => {
    if (!G.drag) return;
    const dx = e.clientX - G.lx, dy = e.clientY - G.ly; G.lx = e.clientX; G.ly = e.clientY;
    G.yaw += dx * .013; G.vel = dx * .013;
    G.pitch = Math.max(8, Math.min(58, G.pitch + dy * .22));
    updateCam();
    G.autoAt = performance.now() + 2600;
  });
  const endDrag = () => { G.drag = false; cv.style.cursor = 'grab'; };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
}
function updateCam() {
  if (!G.cam) return;
  const k = Math.max(1, 1.05 / (G.cam.aspect || 1));
  const dist = 10.2 * k, elRad = THREE.MathUtils.degToRad(G.pitch);
  const h = Math.cos(elRad) * dist;
  G.cam.position.set(h * .63, Math.sin(elRad) * dist + .3, h * .78);
  G.cam.lookAt(.15, .88, 0);
}
function resize() {
  if (!G.r) return; const cv = $('#gvCanvas'), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  G.r.setSize(w, h, false); G.cam.aspect = w / h; G.cam.updateProjectionMatrix();
  updateCam();
}
function rebuild() {
  if (!G.r) return;
  if (G.boat) G.scene.remove(G.boat.root);
  G.boat = makeBoat(G.cfg); G.boat.root.scale.setScalar(1);
  if (!G.boat.sprite) G.boat.root.rotation.y = G.yaw;
  G.scene.add(G.boat.root);
}
function loop(ms) {
  if (!G.on) return; G.raf = requestAnimationFrame(loop);
  if (G.r && G.boat) {
    const tt = ms / 1000;
    if (!G.boat.sprite) {
      if (!G.drag) {
        if (Math.abs(G.vel) > .0004) { G.yaw += G.vel; G.vel *= .92; }
        else if (ms > G.autoAt) G.yaw += .0085;
      }
      G.boat.root.rotation.y = G.yaw;
      G.boat.root.position.y = Math.sin(tt * 2.1) * .06;
      G.boat.body.rotation.z = Math.sin(tt * 1.6) * .035;
    }
    G.boat.wave(tt, 1.6);
    G.r.render(G.scene, G.cam);
  }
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
  const tab = G.tab;
  G.cfg = cleanBoat({...G.cfg, [tab]: v}); rebuild(); draw();
  G.onChange && G.onChange(G.cfg, tab);
}
export const GV = {
  /** open the garage with a starting boat; onChange(cfg, part) is called after every pick */
  open(cfg, taken, onChange) {
    if (!G.r && !G.scene) initGL();
    G.cfg = cleanBoat(cfg); G.taken = taken || []; G.onChange = onChange; G.on = true;
    $('#phGarage').classList.remove('hide');
    resize(); rebuild(); draw(); cancelAnimationFrame(G.raf); G.raf = requestAnimationFrame(loop);
  },
  setTaken(taken) {
    G.taken = taken || [];
    if (G.on && G.tab === 'c1') draw();
  },
  update(cfg, taken) {
    G.taken = taken || [];
    if (cfg) {
      const cb = cleanBoat(cfg);
      if (!G.on) { G.cfg = cb; rebuild(); }
      else if (G.cfg && cb.c1 !== G.cfg.c1 && G.taken.includes(G.cfg.c1)) {
        // Host only rejected a colour conflict: update c1 only without overwriting accessories being edited
        G.cfg = cleanBoat({...G.cfg, c1: cb.c1}); rebuild();
      }
    }
    if (G.on) draw();
  },
  close() { G.on = false; cancelAnimationFrame(G.raf); $('#phGarage').classList.add('hide'); },
  dice() {
    // Keep the player's current main colour stable unless they are actively on the Color tab (or their colour was taken)
    const free = BOAT_COLORS.filter(c => !G.taken.includes(c));
    const keepC1 = G.cfg && G.cfg.c1 && !G.taken.includes(G.cfg.c1) && G.tab !== 'c1';
    const nextC1 = keepC1 ? G.cfg.c1 : (free.length ? free[Math.random() * free.length | 0] : G.cfg?.c1);
    G.cfg = randomBoat(nextC1);
    rebuild(); draw(); G.onChange && G.onChange(G.cfg, keepC1 ? 'parts' : 'dice');
  },
  texts() { if (G.cfg) draw(); },
};
addEventListener('resize', () => G.on && resize());
