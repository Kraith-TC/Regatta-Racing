/* ============================================================
   COURSE: start + finish gates, lane buoys, finish line on the water,
   tropical islands and far mountains (all low-poly, built from code)
   ============================================================ */
import * as THREE from 'three';
import {bannerTexture, cloudTexture} from './textures.js';
import {ART, tex, size} from './art.js';

export const LANE_W = 5.2;
/** lane width for n boats: big classes get narrower lanes so the whole fleet still fits on the TV */
export const laneW = n => n <= 8 ? LANE_W : Math.max(3, LANE_W * Math.sqrt(8 / n));   // narrower than before (was from 12 boats): bigger boats may overlap a little, the camera comes closer

function gate(word, span, color, beacons, flags) {
  const g = new THREE.Group();
  const pm = new THREE.MeshStandardMaterial({color: '#f2f4f8', roughness: .4, metalness: .2});
  const cm = new THREE.MeshStandardMaterial({color, roughness: .45, emissive: color, emissiveIntensity: .25});
  const bm = new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: .55, roughness: .2});
  const H = 7.8;
  for (const s of [-1, 1]) {
    const z = s * span / 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.45, .62, H, 12), pm); p.position.set(0, H / 2 - .5, z); g.add(p);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .7, 12), cm); band.position.set(0, H - 2.3, z); g.add(band);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.38, .85, 14), cm); f.position.set(0, .1, z); g.add(f);   // float
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.46, 12, 10), bm); beacon.position.set(0, H - .25, z); g.add(beacon); beacons.push(beacon);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 1.6, 6), pm); pole.position.set(0, H + .6, z); g.add(pole);
    const pen = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.1, 4), cm);
    pen.rotation.z = Math.PI / 2; pen.position.set(-.55, H + 1.1, z); g.add(pen); flags.push(pen);
  }
  let tx = bannerTexture(word, color), glow = null;
  const imgKey = word === 'FINISH' ? 'banner-finish' : word === 'START' ? 'banner-start' : '';
  if (ART.img && imgKey) { tx = tex(imgKey, {repeat: true}); glow = tx; tx.repeat.set(Math.max(1, span / 15), 1); }
  else { tx.repeat.set(Math.max(1, span / 18), 1); tx.wrapS = THREE.RepeatWrapping; }
  const bmat = () => new THREE.MeshStandardMaterial({map: tx, roughness: .6, emissive: glow ? '#ffffff' : '#000', emissiveMap: glow, emissiveIntensity: glow ? .55 : 0});
  // banner lies across the lanes (along Z); the texture shows on its two big faces
  const ban2 = new THREE.Mesh(new THREE.BoxGeometry(span, 1.9, .3), [pm, pm, pm, pm, bmat(), bmat()]);
  ban2.rotation.y = Math.PI / 2; ban2.position.y = H - 1.3; g.add(ban2);
  return g;
}
function palm(rng) {
  const g = new THREE.Group();
  const trunkM = new THREE.MeshStandardMaterial({color: '#8a6038', roughness: .9}), leafM = new THREE.MeshStandardMaterial({color: '#2f9e4a', roughness: .8, side: THREE.DoubleSide});
  const h = 5 + rng() * 4, bend = (rng() - .5) * 1.6;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * .3, h * .5, 0), new THREE.Vector3(bend, h, 0));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, .28, 6), trunkM));
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(.55, 3.6, 4, 1, true), leafM);
    leaf.geometry.translate(0, 1.8, 0); leaf.scale.set(1, 1, .25);
    leaf.position.set(bend, h, 0); leaf.rotation.set(0, i / 7 * 6.28, 1.9); g.add(leaf);
  }
  return g;
}
function island(rng, r) {
  const g = new THREE.Group();
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 1.2, 18), new THREE.MeshStandardMaterial({color: '#f0d9a0', roughness: 1}));
  sand.position.y = -.2; g.add(sand);
  const hill = new THREE.Mesh(new THREE.SphereGeometry(r * .8, 14, 8, 0, 6.29, 0, 1.3), new THREE.MeshStandardMaterial({color: '#3f9a4f', roughness: .95, flatShading: true}));
  hill.scale.y = .35 + rng() * .5; hill.position.y = -.1; g.add(hill);
  const n = 2 + (rng() * 4 | 0);
  for (let i = 0; i < n; i++) { const p = palm(rng); const a = rng() * 6.28, d = r * (.4 + rng() * .45); p.position.set(Math.cos(a) * d, .3, Math.sin(a) * d); g.add(p); }
  return g;
}
function seagull() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({color: '#f4f8ff', side: THREE.DoubleSide});
  const wg = new THREE.PlaneGeometry(1.1, .35);
  const l = new THREE.Mesh(wg, m); l.geometry = wg.clone().translate(.55, 0, 0); l.rotation.x = -Math.PI / 2;
  const r = new THREE.Mesh(wg, m); r.geometry = wg.clone().translate(-.55, 0, 0); r.rotation.x = -Math.PI / 2;
  g.add(l, r); g.userData = {l, r, ph: Math.random() * 6.28, sp: 1.5 + Math.random() * 1.5};
  return g;
}
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export class Course {
  constructor(scene) { this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.scenery = null; this.buoys = null; this.beacons = []; this.flags = []; this.clouds = []; this.gulls = []; }
  /** lanes = number of boats shown, finishX = world x of the finish line */
  build(lanes, finishX) {
    lanes = Math.max(2, lanes);
    const key = lanes + ':' + finishX.toFixed(1) + ART.img; if (key === this.key) return; this.key = key;
    this.group.clear(); this.beacons = []; this.flags = []; this.clouds = []; this.gulls = [];
    const LW = laneW(lanes), span = (lanes - 1) * LW + 7; this.span = span; this.finishX = finishX;
    const st = gate('START', span, '#3dff8b', this.beacons, this.flags); st.position.x = -4; this.group.add(st);
    const fi = gate('FINISH', span, '#ffd23a', this.beacons, this.flags); fi.position.x = finishX; this.group.add(fi);
    // checkered line on the water at the finish
    const c = document.createElement('canvas'); c.width = 16; c.height = 2; const g = c.getContext('2d');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i, j, 1, 1); }
    const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(span / 8, 1);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1.4, span), new THREE.MeshBasicMaterial({map: tx, transparent: true, opacity: .85}));
    line.rotation.x = -Math.PI / 2; line.position.set(finishX, .06, 0);
    this.group.add(line);
    // lane buoys between lanes
    const rows = lanes + 1, step = 7, cols = Math.ceil((finishX + 20) / step) + 4;
    const geo = new THREE.SphereGeometry(.32, 10, 8), mat = new THREE.MeshStandardMaterial({roughness: .4});
    const m = new THREE.InstancedMesh(geo, mat, rows * cols); const M = new THREE.Matrix4(), C = new THREE.Color();
    let k = 0;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const z = (r - (lanes) / 2) * LW, x = -2 + (i - 1) * step;
      M.makeTranslation(x, .05, z); m.setMatrixAt(k, M);
      const edge = r === 0 || r === rows - 1; C.set(edge ? (i % 2 ? '#ff3b4f' : '#ffffff') : (i % 2 ? '#ffd23a' : '#ffffff')); m.setColorAt(k, C); k++;
    }
    this.buoys = m; this.group.add(m);
    this.buildScenery(span, finishX);
  }
  /** the sea rolls past: buoys slide backward and wrap every two buoys; far islands drift slowly */
  setDrift(d) {
    if (this.buoys) this.buoys.position.x = -(d % 14);
    if (this.scenery) this.scenery.position.x = -(d * .04);
  }
  update(t, night) {
    if (this.buoys) {
      this.buoys.position.y = Math.sin(t * 2.2) * .055;
      if (this._night !== night) {
        this._night = night;
        this.buoys.material.emissive.set(night ? '#30548a' : '#000000');
        this.buoys.material.emissiveIntensity = night ? .38 : 0;
      }
    }
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      b.material.emissiveIntensity = night ? .95 + .55 * Math.sin(t * 4 + i) : .45;
    }
    for (let i = 0; i < this.flags.length; i++) this.flags[i].rotation.y = Math.sin(t * 5.2 + i) * .18;
    for (const c of this.clouds) {
      c.position.x = c.userData.x0 + Math.sin(t * .04 + c.userData.ph) * 14;
    }
    for (const gl of this.gulls) {
      gl.visible = !night;
      if (!night) {
        const flap = Math.sin(t * 6.5 + gl.userData.ph) * .48;
        gl.userData.l.rotation.z = flap; gl.userData.r.rotation.z = -flap;
        gl.position.x = gl.userData.x0 + ((t * gl.userData.sp) % 240) - 120;
        gl.position.y = gl.userData.y0 + Math.sin(t * 1.4 + gl.userData.ph) * .8;
      }
    }
  }
  tone(c) {
    this.toneC = c;
    for (const sp of this.pics || []) sp.material.color.set(c);
    for (const cl of this.clouds || []) cl.material.color.set(c);
  }
  buildScenery(span, finishX) {
    const rng = seeded(7 + Math.round(finishX));
    const s = new THREE.Group();
    const pic = ART.img; this.pics = [];
    const kinds = ['island-1', 'island-2', 'island-3'];
    const isl = (rng, r) => {
      if (!pic) return island(rng, r);
      const kind = kinds[(rng() * kinds.length) | 0], [w, h] = size(kind);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex(kind), transparent: true}));
      sp.center.set(.5, .1); sp.scale.set((rng() < .5 ? -1 : 1) * r * 3.2, r * 3.2 * h / w, 1);
      this.pics.push(sp); return sp;
    };
    for (let x = -300; x < finishX + 220; x += 28 + rng() * 32) {   // islands on the far side
      const r = 5 + rng() * 9, is = isl(rng, r); is.position.set(x, 0, -span / 2 - 22 - rng() * 45); s.add(is);
    }
    for (let x = -100; x < finishX + 200; x += 65 + rng() * 65) {   // a few on the near side, far below the camera
      const r = 4 + rng() * 6, is = isl(rng, r); is.position.set(x, 0, span / 2 + 70 + rng() * 40); s.add(is);
    }
    // gliding seagulls
    for (let i = 0; i < 6; i++) {
      const gl = seagull(), x0 = -40 + (finishX + 120) * (i / 6);
      gl.position.set(x0, 18 + rng() * 11, -span / 2 - 18 - rng() * 35);
      gl.userData.x0 = x0; gl.userData.y0 = gl.position.y;
      gl.scale.setScalar(1.3 + rng() * .6);
      this.gulls.push(gl); s.add(gl);
    }
    if (pic) { this.group.add(s); this.scenery = s; if (this.toneC) this.tone(this.toneC); return; }   // the sky picture already has far mountains and clouds
    // drifting clouds in the sky (fallback 3D mode)
    const cTex = cloudTexture();
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: cTex, transparent: true, opacity: .68, depthWrite: false}));
      const w = 44 + rng() * 54, x0 = -240 + (finishX + 520) * (i / 8) + rng() * 30;
      sp.scale.set(w, w * .52, 1);
      sp.position.set(x0, 38 + rng() * 38, -span / 2 - 120 - rng() * 140);
      sp.userData = {x0, ph: rng() * 6.28};
      this.clouds.push(sp); s.add(sp);
    }
    const mm = new THREE.MeshStandardMaterial({color: '#5b7c8f', roughness: 1, flatShading: true});
    for (let x = -400; x < finishX + 500; x += 70 + rng() * 60) {   // far mountains (fog makes them blue)
      const h = 30 + rng() * 60, mt = new THREE.Mesh(new THREE.ConeGeometry(h * 1.4, h, 7), mm);
      mt.position.set(x, h / 2 - 4, -span / 2 - 260 - rng() * 120); s.add(mt);
    }
    this.group.add(s); this.scenery = s;
  }
}
