/* ============================================================
   COURSE: 3D start + finish archways, bobbing 3D racing buoys,
   checkered water finish ribbon, 3D tropical islands with swaying palms,
   3D striped lighthouse with rotating beam, 3D puffy clouds, and 3D seagulls!
   ============================================================ */
import * as THREE from 'three';
import {bannerTexture, waterlineFoamTexture} from './textures.js';
import {ART, tex, size} from './art.js';

export const LANE_W = 5.2;
export const laneW = n => n <= 8 ? LANE_W : Math.max(3, LANE_W * Math.sqrt(8 / n));

function gate(word, span, color, beacons, flags) {
  const g = new THREE.Group();
  const pm = new THREE.MeshStandardMaterial({color: '#f4f7fb', roughness: .32, metalness: .28});
  const darkM = new THREE.MeshStandardMaterial({color: '#1c2838', roughness: .42, metalness: .45});
  const cm = new THREE.MeshStandardMaterial({color, roughness: .36, emissive: color, emissiveIntensity: .22});
  const bm = new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: .7, roughness: .18});
  const foamM = new THREE.MeshBasicMaterial({map: waterlineFoamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55});
  const H = 8.4;

  for (const s of [-1, 1]) {
    const z = s * span / 2;
    // 3D Twin-pontoon floating base + waterline foam ring
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.68, .92, 18), cm); base.position.set(0, .16, z); g.add(base);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.4, .28, 18), darkM); deck.position.set(0, .68, z); g.add(deck);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), foamM); foam.position.set(0, .05, z); g.add(foam);
    // Main tower column + accent stripe rings + side truss buttress
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.46, .66, H, 16), pm); p.position.set(0, H / 2, z); g.add(p);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, 3.4, 10), darkM);
    strut.position.set(0, 1.9, z + s * .72); strut.rotation.x = -s * .34; g.add(strut);
    for (const ry of [2.4, 4.8, H - 2.1]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.58, .58, .46, 16), cm); band.position.set(0, ry, z); g.add(band);
    }
    // Crown cap + glowing beacon sphere + tall waving 3D pennant
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.72, .52, .35, 16), darkM); cap.position.set(0, H + .05, z); g.add(cap);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.52, 16, 12), bm); beacon.position.set(0, H + .52, z); g.add(beacon); beacons.push(beacon);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, 1.9, 8), pm); pole.position.set(0, H + 1.4, z); g.add(pole);
    const pen = new THREE.Mesh(new THREE.ConeGeometry(.34, 1.35, 4), cm);
    pen.rotation.z = Math.PI / 2; pen.position.set(-.68, H + 2.0, z); g.add(pen); flags.push(pen);
  }

  // Overhead 3D gantry truss beam + crisp banner board
  const topTruss = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, span + .8, 12), darkM);
  topTruss.rotation.x = Math.PI / 2; topTruss.position.y = H - .15; g.add(topTruss);

  let tx = bannerTexture(word, color), glow = null;
  const imgKey = word === 'FINISH' ? 'banner-finish' : word === 'START' ? 'banner-start' : '';
  if (ART.img && imgKey) { tx = tex(imgKey, {repeat: true}); glow = tx; tx.repeat.set(Math.max(1, span / 15), 1); }
  else { tx.repeat.set(Math.max(1, span / 18), 1); tx.wrapS = THREE.RepeatWrapping; }
  const bmat = () => new THREE.MeshStandardMaterial({map: tx, roughness: .48, emissive: glow ? '#ffffff' : color, emissiveMap: glow || tx, emissiveIntensity: glow ? .55 : .18});
  const ban2 = new THREE.Mesh(new THREE.BoxGeometry(span, 2.05, .44), [darkM, darkM, cm, cm, bmat(), bmat()]);
  ban2.rotation.y = Math.PI / 2; ban2.position.y = H - 1.35; g.add(ban2);
  return g;
}

function palm(rng, swayOut) {
  const g = new THREE.Group();
  const trunkM = new THREE.MeshStandardMaterial({color: '#8f6237', roughness: .88});
  const leafM = new THREE.MeshStandardMaterial({color: '#29a847', roughness: .68, side: THREE.DoubleSide});
  const cocoM = new THREE.MeshStandardMaterial({color: '#523418', roughness: .75});
  const h = 5.2 + rng() * 4.4, bend = (rng() - .5) * 2.1, bz = (rng() - .5) * 1.4;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * .35, h * .52, bz * .35), new THREE.Vector3(bend, h, bz));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, .3, 7, false), trunkM));
  const crown = new THREE.Group(); crown.position.set(bend, h, bz); g.add(crown);
  for (let c = 0; c < 3; c++) {
    const ca = c * 2.1;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), cocoM);
    coco.position.set(Math.cos(ca) * .25, -.18, Math.sin(ca) * .25); crown.add(coco);
  }
  for (let i = 0; i < 8; i++) {
    const piv = new THREE.Group(); piv.rotation.y = (i / 8) * Math.PI * 2 + rng() * .2;
    const leafCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.6, .55, 0), new THREE.Vector3(3.3, -.85, 0));
    const frond = new THREE.Mesh(new THREE.TubeGeometry(leafCurve, 6, .22, 4, false), leafM);
    frond.scale.set(1, .24, 1.85);
    piv.add(frond); crown.add(piv);
  }
  if (swayOut) swayOut.push({obj: crown, ph: rng() * 6.28});
  return g;
}

function island(rng, r, swayOut) {
  const g = new THREE.Group();
  // Waterline shore foam ring
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.95, r * 2.95).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({map: waterlineFoamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5}));
  foam.position.y = .04; g.add(foam);
  // Sculpted golden sandy beach + multi-tier lush tropical hills + coastal rocks
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(r * .92, r * 1.24, 1.4, 20), new THREE.MeshStandardMaterial({color: '#f4dc9c', roughness: .92}));
  sand.position.y = -.15; g.add(sand);
  const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(r * .78, 1), new THREE.MeshStandardMaterial({color: '#34a34a', roughness: .88, flatShading: true}));
  hill.scale.set(1, .42 + rng() * .42, .92); hill.position.set((rng() - .5) * r * .18, .45, (rng() - .5) * r * .18); g.add(hill);
  if (r > 6.5) {
    const hill2 = new THREE.Mesh(new THREE.DodecahedronGeometry(r * .48, 1), new THREE.MeshStandardMaterial({color: '#46b858', roughness: .88, flatShading: true}));
    hill2.scale.set(1, .55, 1); hill2.position.set((rng() - .5) * r * .5, .35, (rng() - .5) * r * .4); g.add(hill2);
  }
  const rockM = new THREE.MeshStandardMaterial({color: '#6e7b85', roughness: .9, flatShading: true});
  for (let i = 0; i < 3; i++) {
    const a = rng() * 6.28, rk = new THREE.Mesh(new THREE.DodecahedronGeometry(.7 + rng() * .9, 0), rockM);
    rk.scale.y = .65; rk.position.set(Math.cos(a) * r * .92, .25, Math.sin(a) * r * .92); g.add(rk);
  }
  const n = 2 + (rng() * 4 | 0);
  for (let i = 0; i < n; i++) {
    const p = palm(rng, swayOut), a = rng() * 6.28, d = r * (.28 + rng() * .48);
    p.position.set(Math.cos(a) * d, .45, Math.sin(a) * d); g.add(p);
  }
  return g;
}

/** 3D Red-and-White Striped Coastal Lighthouse with rotating light beam! */
function makeLighthouse() {
  const g = new THREE.Group();
  const redM = new THREE.MeshStandardMaterial({color: '#e63746', roughness: .45});
  const whiteM = new THREE.MeshStandardMaterial({color: '#f5f8fc', roughness: .4});
  const darkM = new THREE.MeshStandardMaterial({color: '#202836', roughness: .4, metalness: .4});
  const lampM = new THREE.MeshBasicMaterial({color: '#fff6b3'});
  // Base rock + 5 alternating striped tower tiers
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2, 1), new THREE.MeshStandardMaterial({color: '#63707d', roughness: .92, flatShading: true}));
  rock.scale.set(1.3, .52, 1.2); rock.position.y = .5; g.add(rock);
  for (let i = 0; i < 5; i++) {
    const rTop = 1.55 - i * .13, rBot = 1.68 - i * .13;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 2.3, 16), i % 2 ? redM : whiteM);
    seg.position.y = 2.1 + i * 2.28; g.add(seg);
  }
  // Gallery balcony + glass lantern room + red cupola roof
  const topY = 12.4;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.15, .36, 16), darkM); gallery.position.y = topY; g.add(gallery);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(.92, .92, 1.5, 14), new THREE.MeshStandardMaterial({color: '#fff2a6', emissive: '#ffd24a', emissiveIntensity: .85, transparent: true, opacity: .82}));
  glass.position.y = topY + .92; g.add(glass);
  const dome = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.15, 16), redM); dome.position.y = topY + 2.22; g.add(dome);
  // Rotating twin light beam!
  const beamPiv = new THREE.Group(); beamPiv.position.y = topY + .95; g.add(beamPiv);
  beamPiv.add(new THREE.Mesh(new THREE.SphereGeometry(.45, 10, 8), lampM));
  const beamMat = new THREE.MeshBasicMaterial({color: '#fff4a8', transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide});
  for (const s of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6, 26, 14, 1, true), beamMat);
    cone.geometry.translate(0, -13, 0);
    cone.rotation.z = s * Math.PI / 2;
    beamPiv.add(cone);
  }
  g.userData.beam = beamPiv;
  return g;
}

/** Fluffy 3D low-poly stylized cloud cluster */
function makeCloud3D(rng) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: .92, emissive: '#dceeff', emissiveIntensity: .18, flatShading: true});
  const blobs = [[0, 0, 0, 1], [-1.05, -.18, .12, .74], [1.08, -.15, -.1, .78], [-.48, .34, -.15, .72], [.52, .28, .14, .68]];
  for (const [x, y, z, r] of blobs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * (7.5 + rng() * 3.5), 1), mat);
    m.position.set(x * 8.5, y * 5.5, z * 5);
    m.scale.set(1.25, .78, .85);
    g.add(m);
  }
  g.userData.mat = mat;
  return g;
}

function seagull() {
  const g = new THREE.Group();
  const whiteM = new THREE.MeshStandardMaterial({color: '#f7faff', roughness: .5, side: THREE.DoubleSide});
  const tipM = new THREE.MeshStandardMaterial({color: '#2b3648', roughness: .6, side: THREE.DoubleSide});
  const beakM = new THREE.MeshStandardMaterial({color: '#ffa21a', roughness: .5});
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .48, 4, 8), whiteM); body.rotation.z = Math.PI / 2; g.add(body);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.055, .2, 6), beakM); beak.rotation.z = -Math.PI / 2; beak.position.x = .42; g.add(beak);
  const wg = new THREE.BoxGeometry(.34, .035, 1.05);
  const l = new THREE.Mesh(wg.clone().translate(0, 0, .52), whiteM);
  l.add(new THREE.Mesh(new THREE.BoxGeometry(.24, .03, .36).translate(0, 0, 1.16), tipM));
  const r = new THREE.Mesh(wg.clone().translate(0, 0, -.52), whiteM);
  r.add(new THREE.Mesh(new THREE.BoxGeometry(.24, .03, .36).translate(0, 0, -1.16), tipM));
  g.add(l, r); g.userData = {l, r, ph: Math.random() * 6.28, sp: 1.8 + Math.random() * 1.6};
  return g;
}
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export class Course {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.scenery = null; this.buoys = null; this.buoyTops = null;
    this.beacons = []; this.flags = []; this.clouds = []; this.gulls = []; this.palms = []; this.lighthouses = [];
  }
  build(lanes, finishX) {
    lanes = Math.max(2, lanes);
    const key = lanes + ':' + finishX.toFixed(1) + ART.img; if (key === this.key) return; this.key = key;
    this.group.clear(); this.beacons = []; this.flags = []; this.clouds = []; this.gulls = []; this.palms = []; this.lighthouses = [];
    const LW = laneW(lanes), span = (lanes - 1) * LW + 7; this.span = span; this.finishX = finishX;
    const st = gate('START', span, '#3dff8b', this.beacons, this.flags); st.position.x = -4; this.group.add(st);
    const fi = gate('FINISH', span, '#ffd23a', this.beacons, this.flags); fi.position.x = finishX; this.group.add(fi);

    // Crisp checkered finish ribbon floating on the water
    const c = document.createElement('canvas'); c.width = 16; c.height = 2; const g = c.getContext('2d');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i, j, 1, 1); }
    const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(span / 7, 1);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1.65, span), new THREE.MeshBasicMaterial({map: tx, transparent: true, opacity: .88}));
    line.rotation.x = -Math.PI / 2; line.position.set(finishX, .07, 0);
    this.group.add(line);

    // 3D two-tier racing buoys (floating collar + conical marker tower)
    const rows = lanes + 1, step = 7, cols = Math.ceil((finishX + 20) / step) + 4, total = rows * cols;
    const baseGeo = new THREE.CylinderGeometry(.34, .44, .32, 12);
    const coneGeo = new THREE.ConeGeometry(.24, .58, 10); coneGeo.translate(0, .38, 0);
    const bMat = new THREE.MeshStandardMaterial({roughness: .34, metalness: .12});
    const tMat = new THREE.MeshStandardMaterial({roughness: .28, emissive: '#000000'});
    const m = new THREE.InstancedMesh(baseGeo, bMat, total);
    const mt = new THREE.InstancedMesh(coneGeo, tMat, total);
    const M4 = new THREE.Matrix4(), C = new THREE.Color();
    let k = 0;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const z = (r - (lanes) / 2) * LW, x = -2 + (i - 1) * step;
      M4.makeTranslation(x, .08, z); m.setMatrixAt(k, M4); mt.setMatrixAt(k, M4);
      const edge = r === 0 || r === rows - 1;
      C.set(edge ? (i % 2 ? '#ff3b4f' : '#ffffff') : (i % 2 ? '#ffd23a' : '#ffffff'));
      m.setColorAt(k, C);
      C.set(edge ? '#ff4d5e' : '#ffd23a');
      mt.setColorAt(k, C);
      k++;
    }
    this.buoys = m; this.buoyTops = mt; this.group.add(m, mt);
    this.buildScenery(span, finishX);
  }
  setDrift(d) {
    const dx = -(d % 14);
    if (this.buoys) this.buoys.position.x = dx;
    if (this.buoyTops) this.buoyTops.position.x = dx;
    if (this.scenery) this.scenery.position.x = -(d * .04);
  }
  update(t, night) {
    if (this.buoys) {
      const by = Math.sin(t * 2.4) * .075;
      this.buoys.position.y = by;
      if (this.buoyTops) this.buoyTops.position.y = by;
      if (this._night !== night) {
        this._night = night;
        this.buoys.material.emissive.set(night ? '#30548a' : '#000000');
        this.buoys.material.emissiveIntensity = night ? .38 : 0;
        if (this.buoyTops) {
          this.buoyTops.material.emissive.set(night ? '#ffaa33' : '#000000');
          this.buoyTops.material.emissiveIntensity = night ? .65 : 0;
        }
      }
    }
    for (let i = 0; i < this.beacons.length; i++) {
      this.beacons[i].material.emissiveIntensity = night ? 1.05 + .55 * Math.sin(t * 4.2 + i) : .5;
    }
    for (let i = 0; i < this.flags.length; i++) this.flags[i].rotation.y = Math.sin(t * 5.2 + i) * .2;
    for (const pm of this.palms) {
      pm.obj.rotation.z = Math.sin(t * 1.6 + pm.ph) * .055;
      pm.obj.rotation.x = Math.cos(t * 1.3 + pm.ph) * .04;
    }
    for (const lh of this.lighthouses) {
      if (lh.userData.beam) {
        lh.userData.beam.rotation.y = t * .85;
        lh.userData.beam.children.forEach((ch, idx) => { if (idx > 0) ch.material.opacity = night ? .34 : .12; });
      }
    }
    for (const c of this.clouds) {
      c.position.x = c.userData.x0 + Math.sin(t * .045 + c.userData.ph) * 16;
    }
    for (const gl of this.gulls) {
      gl.visible = !night;
      if (!night) {
        const flap = Math.sin(t * 6.8 + gl.userData.ph) * .52;
        gl.userData.l.rotation.x = flap; gl.userData.r.rotation.x = -flap;
        gl.position.x = gl.userData.x0 + ((t * gl.userData.sp) % 240) - 120;
        gl.position.y = gl.userData.y0 + Math.sin(t * 1.5 + gl.userData.ph) * .9;
      }
    }
  }
  tone(c) {
    this.toneC = c;
    for (const sp of this.pics || []) sp.material.color.set(c);
    for (const cl of this.clouds || []) {
      if (cl.material) cl.material.color.set(c);
      else if (cl.userData.mat) cl.userData.mat.color.set(c);
    }
  }
  buildScenery(span, finishX) {
    const rng = seeded(7 + Math.round(finishX));
    const s = new THREE.Group();
    const pic = ART.img; this.pics = [];
    const kinds = ['island-1', 'island-2', 'island-3'];
    const isl = (rng, r) => {
      if (!pic) return island(rng, r, this.palms);
      const kind = kinds[(rng() * kinds.length) | 0], [w, h] = size(kind);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex(kind), transparent: true}));
      sp.center.set(.5, .1); sp.scale.set((rng() < .5 ? -1 : 1) * r * 3.2, r * 3.2 * h / w, 1);
      this.pics.push(sp); return sp;
    };
    for (let x = -280; x < finishX + 240; x += 30 + rng() * 32) {
      const r = 5.5 + rng() * 9.5, is = isl(rng, r); is.position.set(x, 0, -span / 2 - 22 - rng() * 46); s.add(is);
    }
    for (let x = -100; x < finishX + 200; x += 68 + rng() * 65) {
      const r = 4.2 + rng() * 6, is = isl(rng, r); is.position.set(x, 0, span / 2 + 72 + rng() * 42); s.add(is);
    }
    // Iconic 3D Lighthouses on rocky headlands!
    if (!pic) {
      for (const lx of [Math.max(24, finishX * .42), finishX + 18]) {
        const lh = makeLighthouse();
        lh.position.set(lx, 0, -span / 2 - 26);
        this.lighthouses.push(lh); s.add(lh);
      }
    }
    // 3D gliding seagulls
    for (let i = 0; i < 7; i++) {
      const gl = seagull(), x0 = -40 + (finishX + 120) * (i / 7);
      gl.position.set(x0, 17 + rng() * 11, -span / 2 - 16 - rng() * 34);
      gl.userData.x0 = x0; gl.userData.y0 = gl.position.y;
      gl.scale.setScalar(1.35 + rng() * .55);
      this.gulls.push(gl); s.add(gl);
    }
    if (pic) { this.group.add(s); this.scenery = s; if (this.toneC) this.tone(this.toneC); return; }
    // Fluffy 3D low-poly clouds + distant volcanic peaks
    for (let i = 0; i < 9; i++) {
      const cl = makeCloud3D(rng), x0 = -240 + (finishX + 520) * (i / 9) + rng() * 30;
      cl.position.set(x0, 44 + rng() * 34, -span / 2 - 135 - rng() * 130);
      cl.scale.setScalar(.85 + rng() * .6);
      cl.userData.x0 = x0; cl.userData.ph = rng() * 6.28;
      this.clouds.push(cl); s.add(cl);
    }
    const mm = new THREE.MeshStandardMaterial({color: '#4e738c', roughness: .95, flatShading: true});
    const snowM = new THREE.MeshStandardMaterial({color: '#eef7ff', roughness: .8, flatShading: true});
    for (let x = -400; x < finishX + 500; x += 68 + rng() * 58) {
      const h = 34 + rng() * 64, mt = new THREE.Mesh(new THREE.ConeGeometry(h * 1.35, h, 7), mm);
      const mz = -span / 2 - 260 - rng() * 130;
      mt.position.set(x, h / 2 - 4, mz); s.add(mt);
      if (h > 70) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(h * .38, h * .28, 7), snowM);
        cap.position.set(x, h * .86 - 4, mz); s.add(cap);
      }
    }
    this.group.add(s); this.scenery = s;
    if (this.toneC) this.tone(this.toneC);
  }
}
