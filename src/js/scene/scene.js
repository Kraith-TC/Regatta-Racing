/* ============================================================
   SCENE: three.js race view for the TV
   - Sky + sea with reflections (High) or a light shader-free sea (Light)
   - one boat per player, foam wakes, spray, item effects
   - 3/4 camera that keeps every boat in the free area of the screen
   The game logic lives in host/engine.js; this file only draws.
   ============================================================ */
import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {waterNormals, softDot} from './textures.js';
import {makeSea} from './water.js';
import {BOAT_LEN} from './boat.js';
import {makeAnyBoat as makeBoat, CAM_DIR, FACE_Q, CAM, CAM_ELEV, DEF_YAW, setCamYaw, setCamAngles} from './boat-sprite.js';
import {ART, tex} from './art.js';
import {boatKey} from '../core/garage.js';
import {Particles, Foam} from './fx.js';
import {Course, laneW} from './course.js';
import {makeItemBox, makeRocket, makeMine, makeShield, itemIcon} from './items.js';

export const BS0 = 1.45;   // boats are drawn this much bigger than their model so they read well on a classroom TV (x the teacher's boat size setting)
export let BS = BS0 * 1.25;
// The picture squeezes the distance to the leader: near the front it is drawn as it is, further back it shrinks, but it never stops growing
// (slope SQ_S), so boats far behind are not drawn level with each other: every rank keeps a visible gap, nobody is left miles behind.
// Hidden progress (B.tx) still decides who is ahead. Measured in drawn boat lengths L.
const SQ_A = 2, SQ_C = 2, SQ_S = .25;
const squeeze = (d, L) => { const a = SQ_A * L, c = SQ_C * L; return d <= a ? d : a + SQ_S * (d - a) + (1 - SQ_S) * c * (1 - Math.exp(-(d - a) / c)); };
const VIEW_BACK = 8;   // the camera follows the boats up to this many boat lengths behind the leader; boats further back may leave the picture
export const UNIT = 6;   // default world units per step; the real value is SCENE.unit (teacher setting)
let ELEV = Math.asin(CAM_DIR.y);
// screen-right as a world direction (the camera never rolls): going along the track (+x) moves right, so do the near lanes (+z)
let RX = 1, RZ = 0, SUN_TURN = 0;
const UP = new THREE.Vector3();   // screen-up as a world direction
function camVectors() {
  ELEV = Math.asin(Math.max(.1, Math.min(.95, CAM_DIR.y)));
  const h = Math.hypot(CAM_DIR.x, CAM_DIR.z); RX = CAM_DIR.z / h; RZ = -CAM_DIR.x / h;
  UP.crossVectors(CAM_DIR, new THREE.Vector3(RX, 0, RZ));
  SUN_TURN = CAM.yaw - 24.2;   // the sun turns with the camera so light and glints look as they did before the camera was turned
}
camVectors();
const themeIsDay = n => n === 'day';
const THEMES = {
  day: {elev: 40, azi: 205, turb: 1.4, ray: 2.0, mie: .0025, mieG: .78, exp: .92, envInt: .34, sea: ['#023e7d', '#06a7ba', '#8cdbff'], fog: '#a8dcf5', sun: '#fff8ea', hemi: ['#cfeaff', '#163d54', .58], dir: 2.05, rim: ['#8ce0ff', .52], skyImg: 'sky'},
  sunset: {elev: 6, azi: 248, turb: 7.5, ray: 2.8, mie: .005, mieG: .9, exp: .88, envInt: .36, sea: ['#132e54', '#217d91', '#ffb07c'], fog: '#e09a70', sun: '#ffc288', hemi: ['#ffc79a', '#261938', .54], dir: 2.2, rim: ['#ff9c66', .45], skyImg: 'sky-sunset'},
  night: {night: true, elev: 26, azi: 200, exp: 1.05, envInt: .42, sea: ['#03152c', '#0b4e78', '#3c429e'], fog: '#09102b', sun: '#bfd9ff', hemi: ['#5a72d4', '#080e24', .52], dir: 1.05, rim: ['#6ea8ff', .48]},
};
const SW = {dx: 1, dz: 0, k: .075, w: -.6};   // wave sets run along the track, against the boats; wave number, speed (same as the sea shader)
const smoothstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const rnd = (a, b) => a + Math.random() * (b - a);
const EDGE_START = 10, EDGE_FINISH = 18;   // sea kept visible before the start gate / after the finish line
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const hue = h => { const f = n => { const k = (n + h * 12) % 12; return .35 + .65 * (.5 - .5 * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
const easeOut = k => 1 - Math.pow(1 - k, 3);
/** camera target x (target at z = 0, camera distance D) that puts the water point (px, 0, pz) exactly on the left (t = -tan) or right (t = +tan) edge of the picture */
const edgeCx = (px, pz, D, t) => { const k = RX + t * CAM_DIR.x; return px - (t * D - t * pz * CAM_DIR.z - pz * RZ) / (Math.abs(k) < .05 ? .05 * Math.sign(k || 1) : k); };

export const SCENE = {
  ok: false, boats: new Map(), anims: [], t: 0, unit: UNIT, drift: 0, cv: 0, pace: null, _shake: {t0: 0, dur: 0, amp: 0},
  init(canvas, {getFree, tags, theme = 'day', quality = 'auto'}) {
    this.getFree = getFree; this.tagsEl = tags;
    try {
      this.r = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
    } catch (e) { console.warn('WebGL failed', e); return false; }
    const r = this.r;
    r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(38, 16 / 9, .5, 6000);
    this.camT = new THREE.Vector3(0, 0, 0); this.camD = 60;
    this.hemi = new THREE.HemisphereLight('#fff', '#163d54', .58); this.scene.add(this.hemi);
    this.sunL = new THREE.DirectionalLight('#fff', 2.05);
    this.sunL.castShadow = true;
    this.sunL.shadow.mapSize.set(2048, 2048);
    this.sunL.shadow.bias = -.0006; this.sunL.shadow.normalBias = .04;
    Object.assign(this.sunL.shadow.camera, {left: -65, right: 65, top: 65, bottom: -65, near: 40, far: 440});
    this.scene.add(this.sunL); this.scene.add(this.sunL.target);
    this.rimL = new THREE.DirectionalLight('#8ce0ff', .52); this.scene.add(this.rimL); this.scene.add(this.rimL.target);
    this.sunDir = new THREE.Vector3();
    this.normals = waterNormals(256);
    this.fx = new Particles(this.scene); this.foam = new Foam(this.scene);
    this.course = new Course(this.scene);
    this.box = makeItemBox(); this.box.visible = false; this.scene.add(this.box);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.water = null; this.setTheme(theme); this.setAutoQuality(quality);
    this.setCourse(2, 20);
    this.ok = true; this.fps = {n: 0, t: 0, low: 0};
    addEventListener('resize', () => this.resize()); this.resize();
    this.last = performance.now(); r.setAnimationLoop(() => this.frame());
    return true;
  },
  /* ---------- look ---------- */
  /** teacher setting: how far the camera is turned from the side view towards the finish (0-60 degrees) */
  setYaw(deg, live = false) {   // live = the slider is still moving: skip the (heavier) sky + sun rebuild until it is released
    this.baseYaw = deg;
    if (this.orbit) { this.orbit.yawT = deg; this.orbit.elevT = CAM_ELEV; }
    if (Math.abs(CAM.yaw - deg) > .01) {
      setCamYaw(deg); camVectors();
      const wy = -THREE.MathUtils.degToRad(CAM.yaw);
      for (const B of this.boats.values()) B.boat.root.traverse(o => { if (o.userData.face) o.quaternion.copy(FACE_Q); if (o.userData.waterYaw) o.rotation.y = wy; });
    }
    if (!live && this.T && this.skyYaw !== CAM.yaw) { this.skyYaw = CAM.yaw; this.setTheme(this.themeName); }   // sky picture and sun follow the camera
  },
  setTheme(name) {
    const T = THEMES[name] || THEMES.day; this.T = T; this.themeName = name; this.skyYaw = CAM.yaw;
    const s = this.scene;
    if (this.sky) { s.remove(this.sky); this.sky = null; }
    if (this.dome) { s.remove(this.dome); this.dome = null; }
    const phi = THREE.MathUtils.degToRad(90 - T.elev), th = THREE.MathUtils.degToRad(T.azi - SUN_TURN);
    this.sunDir.setFromSphericalCoords(1, phi, th);
    if (this.skyImg) { s.remove(this.skyImg); this.skyImg = null; }
    if (T.skyImg) {   // sky and far islands panorama for day and sunset
      const R = 2500, arc = 2.3, H = R * arc / 4, c = Math.atan2(-CAM_DIR.x, -CAM_DIR.z);   // centred on where the camera looks
      const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 24, 1, true, c - arc / 2, arc), new THREE.MeshBasicMaterial({map: tex(T.skyImg), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false}));
      m.geometry.translate(0, H * .67, 0); m.renderOrder = -1; this.skyImg = m; s.add(m);
    }
    if (!T.night) {
      const sky = new Sky(); sky.scale.setScalar(5000); const u = sky.material.uniforms;
      u.turbidity.value = T.turb; u.rayleigh.value = T.ray; u.mieCoefficient.value = T.mie; u.mieDirectionalG.value = T.mieG; u.sunPosition.value.copy(this.sunDir);
      this.sky = sky; s.add(sky);
    } else {
      this.dome = this.nightDome(); s.add(this.dome);
    }
    s.fog = new THREE.Fog(T.fog, 420, 1900);
    this.r.toneMappingExposure = T.exp;
    this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemi[2];
    this.sunL.color.set(T.sun); this.sunL.intensity = T.dir;
    if (this.rimL && T.rim) { this.rimL.color.set(T.rim[0]); this.rimL.intensity = T.rim[1]; }
    // environment map for subtle realistic specular reflections (low intensity so shadows stay crisp!)
    const env = new THREE.Scene(); env.add((this.sky || this.dome).clone());
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(env, 0, .1, 6000); s.environment = this.envRT.texture;
    s.environmentIntensity = T.envInt ?? .36;
    if (this.water) this.applyWaterTheme();
    this.course.tone(T.night ? '#4e5d8c' : name === 'sunset' ? '#ffd0a8' : '#ffffff');
    for (const B of this.boats.values()) B.boat.setTheme(this.themeName);
  },
  nightDome() {
    const g = new THREE.Group();
    const mat = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h=clamp(vP.y,0.,1.); vec3 c=mix(vec3(.16,.12,.35),vec3(.01,.02,.08),pow(h,.45)); float aur=smoothstep(.04,.22,h)*(1.-smoothstep(.22,.46,h))*(.5+.5*sin(vP.x*4.+vP.z*3.)); c+=vec3(.10,.45,.62)*aur*.55+vec3(.38,.12,.52)*pow(1.-h,7.)*.65; gl_FragColor=vec4(c,1.); }'});
    g.add(new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 16), mat));
    const n = 1400, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3().setFromSphericalCoords(4300, Math.acos(rnd(.05, 1)), rnd(0, 6.28)); p.set([v.x, v.y, v.z], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.add(new THREE.Points(sg, new THREE.PointsMaterial({size: 7, color: '#ffffff', map: softDot(), transparent: true, depthWrite: false, fog: false})));
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({map: softDot(), color: '#e8f0ff', fog: false})); moon.scale.set(380, 380, 1);
    moon.position.copy(this.sunDir).multiplyScalar(4000); g.add(moon);
    return g;
  },
  setQuality(q) {
    this.quality = q;
    if (this.r) { this.r.shadowMap.enabled = q !== 'low'; if (this.sunL) this.sunL.castShadow = q !== 'low'; }
    if (!this.water) { this.water = makeSea(this.normals); this.water.renderOrder = 0; this.scene.add(this.water); }
    for (const B of this.boats.values()) B.boat.setQuality?.(q === 'low');
    this.applyWaterTheme(); this.resize();
  },
  applyWaterTheme() {
    const T = this.T, u = this.water.material.uniforms;
    u.uDeep.value.set(T.sea[0]); u.uShallow.value.set(T.sea[1]); u.uSky.value.set(T.sea[2]);
    u.uSun.value.set(T.night ? '#cfe0ff' : T.sun); u.uSunDir.value.copy(this.sunDir); u.uGlint.value = T.night ? .6 : 1;
    this.texAmt = T.night ? .3 : T.sea[0] === '#173a63' ? .4 : .2; u.uTexMul.value.set(...(T.night ? [.22, .3, .45] : T.sea[0] === '#173a63' ? [.9, .75, .7] : [1, 1, 1]));
  },
  resize() {
    if (!this.r) return;
    const w = innerWidth, h = innerHeight, high = this.quality !== 'low';
    const cap = high ? 3840 : 1500;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, cap / w, high ? 2 : 1));
    this.r.setSize(w, h, false);
    this.fx.mat.uniforms.uScale.value = h * this.r.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)));
  },
  /* ---------- course + boats ---------- */
  /** world units one step of progress is worth (teacher setting: how far boats run per question) */
  setUnit(u) {
    u = Math.max(3, Math.min(100, +u || UNIT)); if (!this.course) { this.unit = u; return; } if (u === this.unit) return;
    const k = u / this.unit; this.unit = u;
    for (const B of this.boats.values()) { B.x *= k; B.tx *= k; B.from *= k; B.to *= k; }
    this.setCourse(this.lanes, this.finishX * k / u);
  },
  setCourse(lanes, finishProg) { this.lanes = Math.max(2, lanes); this.finishX = finishProg * this.unit; this.course.build(this.lanes, this.finishX); },
  laneZ(i, n) { return (i - (n - 1) / 2) * laneW(Math.max(2, n)); },
  /** list: [{pid, color, name, prog, lane}] in lane order */
  syncBoats(list) {
    const seen = new Set();
    const n = Math.max(2, list.length);
    if (n !== this.lanes) this.setCourse(n, this.finishX / this.unit);
    list.forEach((p, i) => {
      seen.add(p.pid);
      let B = this.boats.get(p.pid);
      if (!B) {
        const boat = makeBoat(p.boat); boat.setTheme(this.themeName); boat.setQuality?.(this.quality === 'low'); boat.root.scale.setScalar(BS); this.scene.add(boat.root);
        const tag = document.createElement('div'); tag.className = 'tag'; tag.innerHTML = '<span class="tp"></span><span class="tn"></span><span class="ti"></span>';
        this.tagsEl.append(tag);
        B = {boat, key: boatKey(p.boat) + ART.img, tag, x: p.prog * this.unit, tx: p.prog * this.unit, lx: p.prog * this.unit, z: this.laneZ(i, n), from: 0, to: 0, t0: 0, dur: 0, ph: Math.random() * 6, speed: 0, wake: 0, ripple: 0, spin: null, kind: '', name: ''};
        B.from = B.to = B.x; this.boats.set(p.pid, B);
      }
      const bk = boatKey(p.boat) + ART.img;
      if (B.key !== bk) {   // the player changed boat in the garage: rebuild the model
        const nb = makeBoat(p.boat); nb.setTheme(this.themeName); nb.setQuality?.(this.quality === 'low'); nb.root.scale.setScalar(BS); nb.root.position.copy(B.boat.root.position);
        this.scene.remove(B.boat.root); this.scene.add(nb.root); B.boat = nb; B.key = bk;
      }
      B.zT = this.laneZ(i, n);
      if (B.name !== p.name) { B.name = p.name; B.tag.querySelector('.tn').textContent = p.name; }
      B.tag.style.setProperty('--c', p.color);
      B.tag.classList.toggle('off', p.online === false);
      if (!B.dur) { B.x = B.tx = B.from = B.to = p.prog * this.unit; }
    });
    for (const [pid, B] of this.boats) if (!seen.has(pid)) { this.scene.remove(B.boat.root); B.tag.remove(); if (B.shield) this.scene.remove(B.shield); this.boats.delete(pid); }
  },
  setTag(pid, rank, item) {
    const B = this.boats.get(pid); if (!B) return;
    B.tag.querySelector('.tp').textContent = rank; B.tag.querySelector('.ti').textContent = item || '';
    B.tag.classList.toggle('lead', rank === 1); B.tag.style.zIndex = 1000 - rank;   // a better place is drawn on top when name tags overlap
  },
  /** animate a boat to a progress value. kind: boostFast | boost | cruise | slow | hit | rocketBoost | reset */
  moveTo(pid, prog, kind = 'boost', ms = 3000) {
    const B = this.boats.get(pid); if (!B) return;
    B.from = B.tx; B.to = prog * this.unit; B.t0 = performance.now(); B.dur = Math.max(1, ms); B.kind = kind;
    if (kind === 'reset') { B.x = B.tx = B.from = B.to; B.dur = 0; }
    else if (kind === 'boostFast' || kind === 'rocketBoost') { this.fx.boostBurst(B.x, .8, B.z, B.boat.color); }
  },
  snap(pid, prog) { const B = this.boats.get(pid); if (B) { B.x = B.tx = B.from = B.to = prog * this.unit; B.dur = 0; } this.anchor = null; },
  /** teacher setting: boat size in % (100 = the size before Dec 2026) */
  boatScale() { return BS; },
  setBoatSize(pct) {
    const v = BS0 * clamp(+pct || 125, 60, 220) / 100; if (Math.abs(v - BS) < 1e-6) return; const k = v / BS; BS = v;
    for (const B of this.boats.values()) { B.boat.root.scale.setScalar(BS); if (B.shield) B.shield.scale.multiplyScalar(k); }
  },
  pos(pid) { const B = this.boats.get(pid); return B ? new THREE.Vector3(B.x, 0, B.z) : new THREE.Vector3(); },
  /** a wave set rolls through every ~22 s (same maths as the sea shader): boats rise and tilt as it passes */
  swell(x, z) {
    const c = (this.wT || 0) % 22, env = smoothstep(0, 3, c) * (1 - smoothstep(10, 13, c)), ph = ((x + this.drift) * SW.dx + z * SW.dz) * SW.k - (this.wT || 0) * SW.w;
    return {env, s: Math.sin(ph), c: Math.cos(ph)};
  },
  /* ---------- items ---------- */
  itemBox(on) { this.box.visible = !!on; if (on) { this.box.scale.setScalar(.01); this.boxIn = performance.now(); } },
  burstBox(list, icons) {
    if (!this.box.visible) return;
    const p = this.box.position.clone(); this.box.visible = false;
    this.fx.sparks(p.x, p.y, p.z, 70, '#fff6a0', 10); this.fx.confetti(p.x, p.y, p.z, 40);
    for (const {pid, item} of list) {
      const s = itemIcon(item, icons[item]); s.position.copy(p); this.scene.add(s);
      this.anim(900, k => { const B = this.boats.get(pid); if (!B) return; const e = easeOut(k); s.position.set(p.x + (B.x - p.x) * e, p.y + Math.sin(k * Math.PI) * 6 + (3 - p.y) * e, p.z + (B.z - p.z) * e); },
        () => { this.scene.remove(s); const B = this.boats.get(pid); if (B) this.fx.sparks(B.x, 2.5, B.z, 26, '#ffffff', 5); });
    }
  },
  shield(pid, on) {
    const B = this.boats.get(pid); if (!B) return;
    if (on && !B.shield) { B.shield = makeShield(); B.shield.scale.multiplyScalar(BS); this.scene.add(B.shield); this.fx.sparks(B.x, 1.5, B.z, 30, '#3de7ff', 6); }
    else if (!on && B.shield) { const sh = B.shield; B.shield = null; this.fx.sparks(B.x, 1.5, B.z, 40, '#3de7ff', 8); this.scene.remove(sh); }
  },
  hitBoat(pid, spins = 2, big = true) {
    const B = this.boats.get(pid); if (!B) return;
    B.spin = {t0: performance.now(), dur: 1100 * spins / 2, turns: spins};
    if (big) { this.fx.fire(B.x, 1.2, B.z, 40); this.fx.smoke(B.x, 1, B.z, 24, '#3a3a40'); }
    this.fx.spray(B.x, .3, B.z, 50, 0, 1.4); this.foam.ring(B.x, B.z, 14, 4, .7);
    if (ART.img) { this.splashPic(B.x, B.z, big ? 7 : 5); this.boomPic(B.x, B.z, big ? 9 : 10); }
  },
  /** Ken's explosion picture grows and fades above the boat */
  boomPic(x, z, w) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex('boom'), transparent: true, depthWrite: false, depthTest: false, fog: false})); sp.center.set(.5, .2); sp.position.set(x, 1, z); sp.renderOrder = 9; this.scene.add(sp);
    this.anim(850, k => { const e = easeOut(Math.min(1, k * 2.2)); sp.scale.set(w * (.2 + .8 * e), w * (.2 + .8 * e) * .92, 1); sp.material.opacity = k < .45 ? 1 : 1 - (k - .45) / .55; }, () => { this.scene.remove(sp); sp.material.dispose(); });
  },
  /** Ken's splash picture pops up and fades */
  splashPic(x, z, w) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex('splash'), transparent: true, depthWrite: false, fog: false})); sp.center.set(.5, .08); sp.position.set(x, .1, z); this.scene.add(sp);
    this.anim(900, k => { const e = easeOut(Math.min(1, k * 1.6)); sp.scale.set(w * (.3 + .7 * e), w * .66 * (.3 + .7 * e), 1); sp.material.opacity = k < .5 ? 1 : 1 - (k - .5) * 2; }, () => { this.scene.remove(sp); sp.material.dispose(); });
  },
  /** rocket from one boat to another; resolves on impact */
  rocket(fromPid, toPid, blocked) {
    const A = this.boats.get(fromPid), B = this.boats.get(toPid); if (!A || !B) return Promise.resolve();
    const pic = ART.img, m = pic ? new THREE.Sprite(new THREE.SpriteMaterial({map: tex('rocket-fly'), transparent: true, fog: false})) : makeRocket();
    if (pic) m.scale.set(4.2, 4.2 * 142 / 320, 1);
    this.scene.add(m); const p0 = new THREE.Vector3(A.x + 1, 1.6, A.z);
    const dir = new THREE.Vector3(), prev = p0.clone(), X = new THREE.Vector3(1, 0, 0);
    return new Promise(res => this.anim(1150, k => {
      const p2 = new THREE.Vector3(B.x, 1.4, B.z), c = p0.clone().lerp(p2, .5); c.y += 7 + Math.abs(p2.x - p0.x) * .08;
      const e = k, a = p0.clone().multiplyScalar((1 - e) ** 2).add(c.clone().multiplyScalar(2 * (1 - e) * e)).add(p2.clone().multiplyScalar(e * e));
      m.position.copy(a); dir.subVectors(a, prev); if (dir.lengthSq() > 1e-6) { if (pic) { const ang = Math.atan2(dir.y * 1.2, Math.abs(dir.x)); m.material.rotation = dir.x >= 0 ? ang : -ang; m.scale.x = Math.sign(dir.x || 1) * Math.abs(m.scale.x); } else m.quaternion.setFromUnitVectors(X, dir.normalize()); } prev.copy(a);
      this.fx.add({x: a.x, y: a.y, z: a.z, vx: rnd(-.5, .5), vy: rnd(0, 1), vz: rnd(-.5, .5), life: .9, size: .8, grow: 1.4, color: '#c9c9c9', g: -.2, a: .6});
      this.fx.add({x: a.x, y: a.y, z: a.z, life: .25, size: .9, grow: -2, color: '#ffd04a', color2: '#ff4010', g: 0});
    }, () => {
      this.scene.remove(m); if (pic) m.material.dispose();
      if (blocked) { this.fx.sparks(B.x, 1.6, B.z, 60, '#3de7ff', 9); this.shieldFlash(toPid); }
      else this.hitBoat(toPid, 2, true);
      res();
    }));
  },
  rocketBoost(pid, ms) {   // leader with a rocket: flames from the motor while boosting
    this.anim(ms, () => { const B = this.boats.get(pid); if (B) { this.fx.fire(B.x - BOAT_LEN * BS / 2 - .4, .6, B.z, 2); } });
  },
  mine(fromPid, toPid, blocked) {
    const A = this.boats.get(fromPid), B = this.boats.get(toPid); if (!A || !B) return Promise.resolve();
    const pic = ART.img, m = pic ? new THREE.Sprite(new THREE.SpriteMaterial({map: tex('icon-mine'), transparent: true, fog: false})) : makeMine(); m.scale.setScalar(pic ? 3 : 1.7); this.scene.add(m); const p0 = new THREE.Vector3(A.x, 1.4, A.z);
    return new Promise(res => this.anim(950, k => {
      const p2 = new THREE.Vector3(B.x, .5, B.z); const a = p0.clone().lerp(p2, k); a.y += Math.sin(k * Math.PI) * (5 + Math.abs(p2.x - p0.x) * .06);
      m.position.copy(a); if (pic) m.material.rotation = k * 3; else m.rotation.set(k * 3, k * 2, k * 4);
    }, () => {
      this.scene.remove(m); if (pic) m.material.dispose();
      if (blocked) { this.fx.sparks(B.x, 1.4, B.z, 40, '#3de7ff', 8); this.shieldFlash(toPid); }
      else { this.hitBoat(toPid, 3, false); this.fx.sparks(B.x, 1.2, B.z, 70, '#ff9a2e', 10); this.fx.sparks(B.x, 1.2, B.z, 40, '#ffe14d', 7); this.fx.spray(B.x, .3, B.z, 40, 0, 1.6); }
      res();
    }));
  },
  shieldFlash(pid) { const B = this.boats.get(pid); if (B && B.shield) { const s = B.shield; this.anim(500, k => s.material.uniforms.uC.value.setRGB(.24 + .76 * (1 - k), .9, 1)); } },
  shake(amp = 1, ms = 550) { this._shake = {t0: performance.now(), dur: Math.max(1, ms), amp}; },
  celebrate(pid) {
    this.focus = pid; let n = 0;
    clearInterval(this.celT);
    this.celT = setInterval(() => {
      const B = this.boats.get(pid); if (!B || ++n > 14) { clearInterval(this.celT); return; }
      const cols = ['#ffd23a', '#ff3b4f', '#3db8ff', '#3dff8b', '#ff6fd0'];
      this.fx.sparks(B.x + rnd(-6, 6), rnd(9, 15), B.z + rnd(-4, 4), 60, cols[n % cols.length], 9);
      this.fx.confetti(B.x, 3, B.z, 30);
    }, 380);
  },
  /** end of the game: camera zooms onto one boat; fireworks + confetti for `ms` */
  zoomOn(pid, ms = 6000) {
    this.focus = pid; this.focusSpan = 15; this.focusDepth = 9; this.celT && clearInterval(this.celT);
    const t0 = performance.now(), cols = ['#ffd23a', '#ff3b4f', '#3db8ff', '#3dff8b', '#ff6fd0', '#ffffff'];
    let n = 0;
    this.celT = setInterval(() => {
      const B = this.boats.get(pid); if (!B || performance.now() - t0 > ms) { clearInterval(this.celT); return; }
      n++; const c = cols[n % cols.length], x = B.x + rnd(-9, 9), y = rnd(8, 17), z = B.z + rnd(-6, 2);
      this.fx.sparks(x, y, z, 90, c, 12); this.fx.sparks(x, y, z, 40, '#ffffff', 7);   // firework burst
      if (n % 2) this.fx.confetti(B.x, 3, B.z, 40);
      if (n % 3 === 0) this.fx.spray(B.x, .3, B.z, 30, 0, 1.2);
    }, 260);
  },
  /** every boat sails across the finish line, the leader first. order = pids best first */
  finishRun(order, finishProg, baseMs, stepMs) {
    order.forEach((pid, i) => {
      const B = this.boats.get(pid); if (!B) return;
      const target = Math.max(B.to / this.unit, finishProg + 2.4 - i * .35);
      this.moveTo(pid, target, i === 0 ? 'boostFast' : 'boost', baseMs + i * stepMs);
    });
  },
  /* teacher view: auto = frame the pack; manual = smooth 3D orbit, zoom & slide without distance jumps */
  view: {manual: false, zoom: 1, x: 0, baseD: 60}, orbit: {yawT: DEF_YAW, elevT: CAM_ELEV}, dragging: false, halfX: 30, wpp: .05,
  viewManual() {
    const v = this.view;
    if (!v.manual) {
      v.manual = true; v.x = this.camT.x; v.zoom = 1; v.baseD = Math.max(18, this.camD || 60);
      this.orbit.yawT = CAM.yaw; this.orbit.elevT = CAM.elev;
    }
    return v;
  },
  /** buttons: dz = zoom factor, dx = slide in 0.4-screen steps */
  viewBy(dz, dx) { const v = this.viewManual(); v.zoom = clamp(v.zoom * (dz || 1), .2, 8); v.x += (dx || 0) * Math.min(60, Math.abs(this.halfX) || 30) * .4; },
  /** drag: move the map by dxPx screen pixels (works cleanly at any orbit angle without dividing by 0) */
  panPx(dxPx) {
    const v = this.viewManual();
    const scale = Math.min(.25, Math.abs(this.wpp) || .05);
    const dir = RX >= 0 ? 1 : -1;
    v.x -= dxPx * scale * dir;
  },
  /** drag to smoothly orbit the 3D camera around the race (horizontal = 360 deg yaw, vertical = pitch/elevation) */
  orbitPx(dxPx, dyPx) {
    this.viewManual();
    this.orbit.yawT -= dxPx * .32;
    this.orbit.elevT = clamp(this.orbit.elevT + dyPx * .22, 8, 70);
  },
  /** wheel / pinch: zoom by factor f keeping the spot under the cursor fixed; nx = cursor offset from the centre of the picture, -1..1 */
  zoomAt(f, nx = 0) {
    const v = this.viewManual(), z0 = v.zoom, z1 = clamp(z0 * f, this.zMin || .15, 8), r = z1 / z0;
    v.zoom = z1;
    const hx = clamp(this.halfX || 30, -80, 80);
    v.x += nx * hx * (1 - 1 / r);
  },
  viewAuto() {
    this.view.manual = false; this.view.zoom = 1;
    this.orbit.yawT = this.baseYaw ?? DEF_YAW; this.orbit.elevT = CAM_ELEV;
    setCamAngles(this.orbit.yawT, this.orbit.elevT); camVectors();
    const wy = -THREE.MathUtils.degToRad(CAM.yaw);
    for (const B of this.boats.values()) B.boat.root.traverse(o => { if (o.userData.face) o.quaternion.copy(FACE_Q); if (o.userData.waterYaw) o.rotation.y = wy; });
  },
  clearFocus() { this.focus = null; this.focusSpan = 0; clearInterval(this.celT); },
  /** generic tracked animation (cleared on reset) */
  anim(ms, step, done) { this.anims.push({t0: performance.now(), ms, step, done}); },
  clearFx() { this.anims.length = 0; this.fx.p.length = 0; this.foam.list.length = 0; for (const B of this.boats.values()) { B.spin = null; } this.clearFocus(); },
  /* ---------- frame ---------- */
  frame() {
    const now = performance.now(), rawDt = Math.max(0, (now - this.last) / 1000), dt = Math.min(.05, rawDt); this.last = now; this.t += dt;
    const t = this.t;
    // tracked animations
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i], k = clamp((now - a.t0) / a.ms, 0, 1);
      try { a.step && a.step(k); } catch (e) { console.warn(e); }
      if (k >= 1) { this.anims.splice(i, 1); try { a.done && a.done(); } catch (e) { console.warn(e); } }
    }
    // the world keeps rolling: sea, buoys and foam stream past even while the boats wait for the answers
    const cvT = this.pace ? this.pace() : 0; this.cv += (cvT - this.cv) * Math.min(1, dt * 1.1); this.drift += this.cv * dt;
    const cv = this.cv;
    let lead = -Infinity, fwd = false;
    for (const B of this.boats.values()) {
      B.lx = B.x;
      if (B.dur) {
        const k = clamp((now - B.t0) / B.dur, 0, 1);
        const f = B.kind === 'hit' ? easeOut(k) : ease(k);
        B.tx = B.from + (B.to - B.from) * f; if (k >= 1) { B.dur = 0; B.tx = B.to; }
      }
      lead = Math.max(lead, B.tx); if (B.dur && B.kind !== 'hit') fwd = true;
    }
    // the squeeze is measured from an anchor that does not jump back when the leader is hit (else the whole pack was drawn sliding back with it);
    // it catches up with the real leader only while boats sail forward, where nobody notices
    if (this.anchor == null || lead > this.anchor || !isFinite(this.anchor)) this.anchor = lead;
    else if (fwd) this.anchor += (lead - this.anchor) * Math.min(1, dt * 1.5);
    const anc = this.anchor;
    const L = BOAT_LEN * BS;
    for (const B of this.boats.values()) B.x = anc - squeeze(anc - B.tx, L);   // drawn position: pack squeezed, order unchanged
    let minX = Infinity, maxX = -Infinity;
    const backX = anc - VIEW_BACK * BOAT_LEN * BS;
    for (const B of this.boats.values()) {
      const lx = B.lx;
      B.speed = B.speed * .85 + ((B.x - lx) / Math.max(dt, .001)) * .15;
      B.z += (B.zT - B.z) * Math.min(1, dt * 3);
      const rs = Math.abs(B.speed), sp = rs + cv, fast = sp > 5.5;   // sp = speed through the water (own motion + the rolling sea)
      const isSuperBoost = B.dur && (B.kind === 'boostFast' || B.kind === 'rocketBoost');
      const root = B.boat.root, body = B.boat.body, sw = this.swell(B.x, B.z);
      // bob on the sea: a gentle rocking all the time, bigger on a passing wave set. On the way down the hull only dips a little into the water,
      // so a high wave never swallows the boat picture
      const bob = Math.sin(t * 1.6 + B.ph) * .16 + Math.sin(t * .93 + B.ph * 1.7) * .08 + sw.s * sw.env * .75;
      const wy = (bob > 0 ? bob : bob * .22) + (fast ? .12 : 0) + (isSuperBoost ? .10 : 0);
      root.position.set(B.x, wy, B.z);
      B.boat.setWaterY?.(-wy, Math.max(0, wy));
      body.rotation.z = clamp(B.speed * .011 + cv * .004 + (isSuperBoost ? .06 : 0), -.05, .20) + Math.sin(t * 1.3 + B.ph) * .045 + sw.c * sw.env * .11;
      body.rotation.x = Math.sin(t * 1.1 + B.ph * 2) * .06 + sw.s * sw.env * .04;
      if (B.spin) {
        const k = clamp((now - B.spin.t0) / B.spin.dur, 0, 1);
        root.rotation.y = easeOut(k) * Math.PI * 2 * B.spin.turns; root.position.y += Math.sin(k * Math.PI) * 1.4;
        B.boat.setWaterY?.(-root.position.y, Math.max(0, root.position.y));
        if (k >= 1) { B.spin = null; root.rotation.y = 0; }
      }
      B.boat.wave(t + B.ph, rs + cv * .3, this.unit * .27);
      // wakes: foam behind the boat and the classic V
      if (sp > .4) {
        B.wake += sp * dt * 1.3 * Math.min(1, 8 / this.unit) * .6;
        while (B.wake > 1) {
          B.wake -= 1; const sx = B.x - BOAT_LEN * BS / 2 - .3;
          const tr = B.boat.cfg.trail, rgb = tr === 'rainbow' ? hue((t * .35 + B.ph) % 1) : null;
          this.foam.add({x: sx + rnd(-.3, .3), z: B.z + rnd(-.2, .2), s0: 1.1, s1: 2.6 + sp * .08, life: 2.1, a: clamp(.25 + sp * .05, .25, .75) * (rgb ? 1.2 : 1), rgb});
          if (tr === 'sparkle') this.fx.add({x: sx, y: .5, z: B.z + rnd(-.5, .5), vx: rnd(-1, 0), vy: rnd(1, 3), vz: rnd(-1, 1), life: rnd(.6, 1.1), size: rnd(.32, .56), color: Math.random() < .5 ? '#fff6a8' : '#ffffff', g: 3, a: 1, shape: 1});
          for (const s of [-1, 1]) this.foam.add({x: B.x - .4, z: B.z + s * 1.5, vx: -sp * .05, vz: s * (1 + sp * .12), s0: 1.2, s1: 3.4, life: 2.4, a: clamp(.18 + sp * .04, .18, .6)});
        }
        if (fast) {
          if (Math.random() < sp * dt * 2.2) for (const s of [-1, 1]) this.fx.add({x: B.x + 1.2, y: .25, z: B.z + s * .9, vx: rnd(-1, 1), vy: rnd(1.5, 3.5), vz: s * rnd(1.5, 3.5), life: rnd(.4, .8), size: rnd(.25, .5), color: '#f0fbff', g: 12, a: .8});
          if (sp > 7 && Math.random() < dt * sp * 1.6) this.fx.add({x: B.x - BOAT_LEN * BS / 2 - .6, y: .4, z: B.z, vx: -sp * .35, vy: rnd(3, 6), vz: rnd(-.8, .8), life: rnd(.6, 1), size: rnd(.4, .8), color: '#ffffff', g: 10, a: .7});
        }
        if (isSuperBoost) {
          if (Math.random() < dt * 24) this.fx.add({x: B.x - BOAT_LEN * BS / 2 - .3, y: .5, z: B.z + rnd(-.3, .3), vx: -sp * .3, vy: rnd(.6, 2.2), vz: rnd(-.6, .6), life: rnd(.35, .65), size: rnd(.35, .65), color: '#ffd04a', color2: '#ff5222', g: 2, a: .9, shape: 1});
          if (Math.random() < dt * 16) for (const s of [-1, 1]) this.fx.add({x: B.x + 1.4, y: .3, z: B.z + s * .8, vx: rnd(-.5, .8), vy: rnd(2.4, 5), vz: s * rnd(1.8, 4), life: rnd(.35, .7), size: rnd(.3, .55), color: '#ffffff', g: 12, a: .85});
        }
        if (B.kind === 'slow' && B.dur && Math.random() < dt * 8) this.fx.smoke(B.x - BOAT_LEN * BS / 2 - .2, .9, B.z, 1, '#555');
      } else if ((B.ripple -= dt) < 0) { B.ripple = rnd(1.2, 2.2); this.foam.add({x: B.x, z: B.z, s0: 3.5, s1: 6, life: 2, a: .12}); }
      if (B.shield) { B.shield.position.set(B.x, root.position.y + .6, B.z); B.shield.material.uniforms.uT.value = t; }
      B.inView = B.x >= backX;
      if (B.inView) { minX = Math.min(minX, B.x); maxX = Math.max(maxX, B.x); }
    }
    if (!isFinite(minX)) { minX = -6; maxX = 30; }
    if (this.box.visible) {
      const k = clamp((now - this.boxIn) / 600, 0, 1);
      this.box.scale.setScalar(easeOut(k)); this.box.position.set(Math.min(maxX + 18, this.finishX - 4), 2.6 + Math.sin(t * 2) * .35, 0);
      this.box.userData.box.rotation.set(t * .6, t * .9, 0); this.box.userData.halo.rotation.z = t;
    }
    this.fx.update(dt); this.foam.update(dt, cv);
    this.course.setDrift(this.drift, this.scene, cv); this.course.update(t, !!this.T.night);
    this.water.material.uniforms.uT.value += dt; this.water.material.uniforms.uDrift.value = this.drift; this.wT = this.water.material.uniforms.uT.value;
    this.water.position.x = this.camT.x;
    this.water.material.uniforms.uTexAmt.value = ART.img && tex('water', {repeat: true}).userData.ready ? this.texAmt : 0;
    if (this.skyImg) { this.skyImg.visible = ART.img && !!this.skyImg.material.map.userData.ready; this.skyImg.position.set(this.cam.position.x, 0, this.cam.position.z); }
    this.updateCamera(Math.min(.5, rawDt), minX, maxX);
    this.r.render(this.scene, this.cam);
    this.updateTags();
    this.checkFps(dt);
  },
  updateCamera(dt, minX, maxX) {
    const fr = this.getFree ? this.getFree() : {x: 0, y: 0, w: innerWidth, h: innerHeight};
    const W = innerWidth, H = innerHeight, cam = this.cam;
    const surging = this.cv > 7.2 && !this.focus;
    const targetFov = surging ? 40.4 : 38;
    cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-3.5 * dt));
    cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - (fr.x + fr.w / 2), H / 2 - (fr.y + fr.h / 2) + (this.oyPx || 0), W, H);
    const LW = laneW(this.lanes); let cx, span, depth = (this.lanes - 1) * LW + 8;
    const fb = this.focus && this.boats.get(this.focus);
    if (fb) { cx = fb.x; span = this.focusSpan || 26; depth = this.focusDepth || 18; }
    else {
      if (this.box.visible) maxX = Math.max(maxX, this.box.position.x);
      span = maxX - minX + BOAT_LEN * BS * 3 + 8;
      if (span > 110) { span = 110; minX = maxX - 110 + BOAT_LEN * BS * 3 + 8; }   // long track: follow the front of the pack, the tail may leave the picture
      cx = (minX + maxX) / 2 + 2;
    }
    const vf = THREE.MathUtils.degToRad(cam.fov), hfFree = 2 * Math.atan(Math.tan(vf / 2) * fr.w / H);
    const vfFree = 2 * Math.atan(Math.tan(vf / 2) * fr.h / H), tanH = Math.tan(hfFree / 2);
    const lo = fb && this.focusSpan ? 11 : 26;
    let oyT = 0, want = clamp(Math.max(span / 2 / tanH, depth * Math.sin(ELEV) * .62 / Math.tan(vfFree / 2), lo), lo, 420);   // the usual framing (Ken tuned boat size with it)
    if (!fb && this.boats.size) {   // frame the boats themselves (hulls + name tags), not the box around all lanes: the camera comes in as close as it can,
      // so the boats are drawn as big as the screen allows and still nobody is cut off, however many sail
      const tV = Math.tan(vfFree / 2) * .96, tH = tanH * .95, L = BOAT_LEN * BS * .62, raw = [], tagT = 58 * Math.tan(vf / 2) / (H / 2) * Math.max(.7, H / 1080);   // name tag height above its anchor, in view tangent
      for (const B of this.boats.values()) { if (B.inView === false) continue; const top = (B.boat.tagY || 3.1) * BS; raw.push([B.x - L, -.4, B.z, 0], [B.x + L, -.4, B.z, 0], [B.x, top, B.z, tagT]); }
      if (this.box.visible) raw.push([this.box.position.x, 4, this.box.position.z, 0]);
      let s0 = Infinity, s1 = -Infinity; for (const [x, , z] of raw) { const sx = x * RX + z * RZ; s0 = Math.min(s0, sx); s1 = Math.max(s1, sx); }
      cx = (s0 + s1) / 2 / (Math.abs(RX) < .2 ? .2 : RX);   // centred left-right on screen
      const pts = raw.map(([x, y, z, e]) => [x - cx, y, z, e]);
      // up-down the picture may slide (view offset), so only the height of the group has to fit; oy = where its middle is
      let oy = 0;
      const fits = D => {
        let u0 = Infinity, u1 = -Infinity;
        for (const [ax, ay, az, e] of pts) {
          const dep = D - (ax * CAM_DIR.x + ay * CAM_DIR.y + az * CAM_DIR.z); if (dep <= 1 || Math.abs(ax * RX + az * RZ) / dep > tH) return false;
          const u = (ax * UP.x + ay * UP.y + az * UP.z) / dep; u0 = Math.min(u0, u); u1 = Math.max(u1, u + e);
        }
        oy = (u0 + u1) / 2; return u1 - u0 <= 2 * tV;
      };
      const lo3 = Math.max(lo, BOAT_LEN * BS * 4.2 / 2 / tanH);   // a small pack is not blown up past a few boat lengths of sea
      if (fits(lo3)) want = lo3;
      else { let a = lo3, b = 700; if (!fits(b)) a = b; else for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (fits(m)) b = m; else a = m; } want = b; }
      fits(want); oyT = clamp(-oy, -tV * .6, tV * .6) / Math.tan(vf / 2) * H / 2;   // pixels to slide the picture so the fleet sits in the middle
    }
    // Smoothly damp 3D orbit angles (silky glide with gentle inertia!)
    const ok2 = 1 - Math.exp(-(this.dragging ? 18 : 11) * dt);
    if (Math.abs(this.orbit.yawT - CAM.yaw) > .005 || Math.abs(this.orbit.elevT - CAM.elev) > .005) {
      setCamAngles(CAM.yaw + (this.orbit.yawT - CAM.yaw) * ok2, CAM.elev + (this.orbit.elevT - CAM.elev) * ok2);
      camVectors();
      const wy = -THREE.MathUtils.degToRad(CAM.yaw);
      for (const B of this.boats.values()) B.boat.root.traverse(o => { if (o.userData.face) o.quaternion.copy(FACE_Q); if (o.userData.waterYaw) o.rotation.y = wy; });
    }
    const vw = this.view, rx = RX;   // rx: screen-right is not exactly world x
    if (!fb) {
      const hz = (this.lanes - 1) * LW / 2 + 3, x0 = -4 - EDGE_START, x1 = this.finishX + EDGE_FINISH;
      const tE = tanH * .9;
      const lim = D => [Math.min(edgeCx(x0, -hz, D, -tE), edgeCx(x0, hz, D, -tE)), Math.max(edgeCx(x1, -hz, D, tE), edgeCx(x1, hz, D, tE))];
      if (vw.manual) {
        // Manual 3D orbit/zoom: keep baseD locked so orbiting to front/back view NEVER pushes zoom out!
        const sideView = Math.abs(rx) >= .55;
        let maxD = 360;
        if (sideView) {
          let lo2 = lo, hi2 = 3000;
          if (lim(lo2)[0] >= lim(lo2)[1]) hi2 = lo2; else for (let i = 0; i < 40; i++) { const m = (lo2 + hi2) / 2; const [a, b] = lim(m); if (a < b) lo2 = m; else hi2 = m; }
          maxD = Math.max(lo, hi2);
        }
        this.zMin = Math.min(.25, (vw.baseD || 60) / maxD);
        vw.zoom = clamp(vw.zoom, this.zMin, 8);
        want = clamp((vw.baseD || 60) / vw.zoom, 10, 420);
        if (sideView) {
          const [a, b] = lim(want);
          cx = a > b ? (a + b) / 2 : clamp(vw.x, a, b);
        } else {
          cx = clamp(vw.x, x0, x1);
        }
        vw.x = cx;
      } else {
        let lo2 = lo, hi2 = 3000;
        if (lim(lo2)[0] >= lim(lo2)[1]) hi2 = lo2; else for (let i = 0; i < 40; i++) { const m = (lo2 + hi2) / 2; const [a, b] = lim(m); if (a < b) lo2 = m; else hi2 = m; }
        const maxD = Math.max(lo, hi2);
        this.zMin = want / maxD;
        const [a, b] = lim(want);
        cx = a > b ? (a + b) / 2 : clamp(cx, a, b);
      }
    }
    const k = 1 - Math.exp(-(this.dragging ? 20 : vw.manual && !fb ? 10 : 1.8) * dt);
    if (vw.manual || fb) oyT = 0; this.oyPx = (this.oyPx || 0) + (oyT - (this.oyPx || 0)) * k;
    this.camD += (want - this.camD) * k;
    if (this.scene.fog) { this.scene.fog.near = Math.max(420, this.camD * 1.6); this.scene.fog.far = this.scene.fog.near + 1480; }   // keep foreground & mid-ground boats crystal-clear
    const safeRx = Math.abs(rx) < .35 ? .35 * Math.sign(rx || 1) : rx;
    this.halfX = want * tanH / safeRx; this.wpp = this.camD * tanH / safeRx * 2 / fr.w;   // world x per screen pixel right now
    this.camT.x += (cx - this.camT.x) * k; this.camT.z += ((fb ? fb.z : 0) - this.camT.z) * k;
    const dir = CAM_DIR;
    cam.position.copy(this.camT).addScaledVector(dir, this.camD);
    if (this._shake.dur > 0) {
      const sk = (performance.now() - this._shake.t0) / this._shake.dur;
      if (sk >= 1) this._shake.dur = 0;
      else {
        const amp = this._shake.amp * (1 - sk) * (1 - sk), tt = sk * 28;
        const sx = Math.sin(tt * 1.7) * amp, sy = Math.cos(tt * 2.3) * amp * .75;
        cam.position.x += RX * sx + UP.x * sy;
        cam.position.y += UP.y * sy;
        cam.position.z += RZ * sx + UP.z * sy;
      }
    }
    cam.lookAt(this.camT);
    cam.updateProjectionMatrix();
    this.sunL.position.copy(this.camT).addScaledVector(this.sunDir, 180); this.sunL.target.position.copy(this.camT);
    if (this.rimL) { this.rimL.position.set(this.camT.x - this.sunDir.x * 120, 65, this.camT.z - this.sunDir.z * 120); this.rimL.target.position.copy(this.camT); }
  },
  updateTags() {
    const v = new THREE.Vector3(), W = innerWidth, H = innerHeight;
    for (const B of this.boats.values()) {
      v.set(B.x, (B.boat.tagY || 3.1) * BS, B.z).project(this.cam);
      const vis = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      B.tag.style.display = vis ? '' : 'none';
      if (vis) B.tag.style.transform = `translate(${(v.x * .5 + .5) * W}px,${(-v.y * .5 + .5) * H}px) translate(-50%,-100%)`;
    }
  },
  checkFps(dt) {
    const f = this.fps; f.n++; f.t += dt;
    if (f.t >= 4) {
      const fps = f.n / f.t; f.n = 0; f.t = 0; this.fpsNow = fps;
      if (this.autoQ && this.quality !== 'low' && fps < 26 && document.visibilityState === 'visible') { if (++f.low >= 2) { console.info('low fps, switching to light graphics'); this.setQuality('low'); } }
      else f.low = 0;
    }
  },
  setAutoQuality(q) { this.autoQ = q === 'auto'; this.setQuality(q === 'low' ? 'low' : 'high'); },
};
