/* ============================================================
   BOAT: Full 3D stylized cartoon boats built with Three.js, customisable in the phone garage.
   10 hull types + swappable 3D parts on precision centerline sockets:
   - 10 hulls: speed, cat, jetski, sail, duck, unicorn (carousel), shark, banana, basket (VN thuyền thúng), sub
   - 15 bow figureheads with flush prow mounting collars (never tilted sideways or floating in water)
   - 5 tops, 15 animated engines, 8 waving flags, 16 snug head-hugging 3D hats
   Bow points to +X, origin = waterline. Looks only: every type races the same.
   ============================================================ */
import * as THREE from 'three';
import {FLAG_EMOJI} from '../core/garage.js';
import {boatShadowTexture, waterlineFoamTexture, headlightTexture, bambooWeaveTexture, teakDeckTexture} from './textures.js';

export const BOAT_LEN = 4.6;

/* ---------- shared materials ---------- */
const M = {};
function mats() {
  if (M.deck) return M;
  Object.assign(M, {
    deck: new THREE.MeshStandardMaterial({map: teakDeckTexture(), roughness: .62, metalness: .05}),
    bamboo: new THREE.MeshStandardMaterial({map: bambooWeaveTexture(), roughness: .78, side: THREE.DoubleSide}),
    tar: new THREE.MeshStandardMaterial({color: '#1b1d22', roughness: .72, metalness: .08, side: THREE.DoubleSide}),
    wood: new THREE.MeshStandardMaterial({color: '#9e6835', roughness: .72}),
    woodDark: new THREE.MeshStandardMaterial({color: '#5a3719', roughness: .8}),
    seat: new THREE.MeshStandardMaterial({color: '#242b38', roughness: .55}),
    glass: new THREE.MeshStandardMaterial({color: '#9fe4ff', transparent: true, opacity: .58, roughness: .08, metalness: .25}),
    visorGold: new THREE.MeshStandardMaterial({color: '#ffd24a', roughness: .12, metalness: .88}),
    skin: new THREE.MeshStandardMaterial({color: '#f5c79e', roughness: .62}),
    cheek: new THREE.MeshStandardMaterial({color: '#ff9696', roughness: .7}),
    dark: new THREE.MeshStandardMaterial({color: '#1e232d', roughness: .35, metalness: .45}),
    steel: new THREE.MeshStandardMaterial({color: '#d8e0ea', metalness: .78, roughness: .22}),
    white: new THREE.MeshStandardMaterial({color: '#f7f9fc', roughness: .3}),
    cream: new THREE.MeshStandardMaterial({color: '#fff6e3', roughness: .35}),
    gold: new THREE.MeshStandardMaterial({color: '#ffcf38', metalness: .78, roughness: .22}),
    brass: new THREE.MeshStandardMaterial({color: '#e0a938', metalness: .72, roughness: .28}),
    black: new THREE.MeshStandardMaterial({color: '#15161b', roughness: .55}),
    orange: new THREE.MeshStandardMaterial({color: '#ff8a1a', roughness: .42}),
    red: new THREE.MeshStandardMaterial({color: '#ef3340', roughness: .38}),
    pink: new THREE.MeshStandardMaterial({color: '#ff74b8', roughness: .4}),
    pinkSoft: new THREE.MeshStandardMaterial({color: '#ffb5d8', roughness: .45}),
    green: new THREE.MeshStandardMaterial({color: '#28b856', roughness: .45}),
    greenDark: new THREE.MeshStandardMaterial({color: '#1d7a3a', roughness: .55}),
    cyan: new THREE.MeshStandardMaterial({color: '#36d6f5', roughness: .32, metalness: .15}),
    ice: new THREE.MeshStandardMaterial({color: '#9beeff', emissive: '#1d8fb5', emissiveIntensity: .35, roughness: .15, metalness: .2, transparent: true, opacity: .9}),
    purple: new THREE.MeshStandardMaterial({color: '#8b4dff', roughness: .45}),
    sharkGrey: new THREE.MeshStandardMaterial({color: '#677b91', roughness: .38, metalness: .1}),
    tigerOrange: new THREE.MeshStandardMaterial({color: '#f7881f', roughness: .48}),
    ivory: new THREE.MeshStandardMaterial({color: '#fcf7e6', roughness: .32}),
    flame: new THREE.MeshBasicMaterial({color: '#ff9d2e'}),
    flameCore: new THREE.MeshBasicMaterial({color: '#fff3a1'}),
    blueFlame: new THREE.MeshBasicMaterial({color: '#3de7ff'}),
    ruby: new THREE.MeshStandardMaterial({color: '#ff2442', emissive: '#a8001a', emissiveIntensity: .5, roughness: .15, metalness: .3}),
    lampOn: new THREE.MeshBasicMaterial({color: '#fff3a8'}),
    eye: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: .15}),
    pupil: new THREE.MeshStandardMaterial({color: '#10131a', roughness: .12}),
  });
  return M;
}
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const rot = (o, rx = 0, ry = 0, rz = 0) => { o.rotation.set(rx, ry, rz); return o; };
const scl = (o, sx = 1, sy = 1, sz = 1) => { o.scale.set(sx, sy, sz); return o; };

/** Parametric glossy V-hull: L long, W wide, D deep, top at y=deck. Smooth sheer curve + crisp gunwale rail. */
function hull(L, W, D, deck, paint, trimColor) {
  const nu = 24, nv = 14, pos = [], col = [], idx = [];
  const c1 = new THREE.Color(paint), c2 = new THREE.Color(trimColor || '#ffffff'), white = new THREE.Color('#f5f8fc'), dark = new THREE.Color('#1a2232');
  const hw = u => W / 2 * (u < .52 ? .88 + .12 * Math.sin(u / .52 * Math.PI * .5) : Math.pow(Math.max(.001, 1 - Math.pow((u - .52) / .48, 1.85)), .58));
  const ky = u => -D * (u < .58 ? 1 : 1 - Math.pow((u - .58) / .42, 1.65) * .85);
  const sheer = u => deck + (u > .5 ? Math.pow((u - .5) / .5, 1.5) * .16 : (0.5 - u) * .04);
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, x = -L / 2 + u * L, topY = sheer(u);
    for (let j = 0; j <= nv; j++) {
      const s = -1 + 2 * j / nv, y = topY - (topY - ky(u)) * (1 - Math.pow(Math.abs(s), 2.7));
      pos.push(x, y, s * hw(u));
      const c = y > topY - .075 ? dark : (y > topY - .17 && y < topY - .075) ? c2 : y > .03 ? c1 : white;
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const base = pos.length / 3; pos.push(-L / 2, (sheer(0) + ky(0)) / 2, 0); col.push(c1.r, c1.g, c1.b);
  for (let j = 0; j < nv; j++) idx.push(base, j + 1, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const h = new THREE.Mesh(g, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .26, metalness: .08, side: THREE.DoubleSide}));
  // recessed teak deck cap
  const s = new THREE.Shape();
  for (let i = 0; i <= nu; i++) { const u = i / nu, x = -L / 2 + u * L; i ? s.lineTo(x, hw(u) * .96) : s.moveTo(x, hw(u) * .96); }
  for (let i = nu; i >= 0; i--) { const u = i / nu; s.lineTo(-L / 2 + u * L, -hw(u) * .96); }
  const dg = new THREE.ShapeGeometry(s); dg.rotateX(-Math.PI / 2); dg.translate(0, deck + .015, 0);
  const grp = new THREE.Group(); grp.add(h, new THREE.Mesh(dg, mats().deck)); return grp;
}

/** Cute expressive 3D cartoon eyes pair facing +X */
function addEyes(parent, x, y, zGap, r = .11) {
  for (const s of [1, -1]) {
    parent.add(mesh(new THREE.SphereGeometry(r, 12, 10), M.eye, x, y, s * zGap));
    parent.add(mesh(new THREE.SphereGeometry(r * .56, 10, 8), M.pupil, x + r * .62, y + r * .04, s * (zGap + r * .12)));
    parent.add(mesh(new THREE.SphereGeometry(r * .22, 6, 6), M.white, x + r * .88, y + r * .28, s * (zGap + r * .2)));
  }
}

/* ============================================================
   10 HULL TYPES — return exact 3D centerline sockets:
   {deck, bow: {x, y, pitch, scale, collar}, top: [x, y], back: {x, y}, flag: [x, y, z], driver: [x, y]}
   ============================================================ */
const TYPES = {
  speed(b, p1, p2) {
    b.add(hull(4.7, 1.96, .76, .38, p1.color, p2.color));
    // Sculpted rear engine cowling & cockpit coaming
    b.add(scl(mesh(new THREE.CylinderGeometry(.55, .72, 1.15, 14), p1, -1.55, .52, 0), 1.15, .55, 1.1));
    b.add(mesh(new THREE.BoxGeometry(1.3, .2, 1.38), M.dark, -.45, .44, 0));
    b.add(mesh(new THREE.BoxGeometry(.75, .36, 1.16), M.seat, -.65, .58, 0));
    // Curved wraparound sport windshield + chrome frame
    const ws = new THREE.Group(); ws.position.set(.28, .46, 0);
    const glass = mesh(new THREE.CylinderGeometry(.68, .76, .52, 16, 1, true, -Math.PI * .45, Math.PI * .9), M.glass, 0, .2, 0);
    glass.rotation.y = Math.PI / 2; glass.rotation.z = .38; ws.add(glass);
    const rim = mesh(new THREE.TorusGeometry(.69, .035, 8, 20, Math.PI * .92), M.steel, -.08, .43, 0);
    rim.rotation.set(Math.PI / 2, .38, -Math.PI * .46); ws.add(rim);
    b.add(ws);
    // Steering console + wheel
    b.add(rot(mesh(new THREE.CylinderGeometry(.03, .03, .35, 8), M.steel, .08, .64, 0), 0, 0, -.5));
    b.add(rot(mesh(new THREE.TorusGeometry(.16, .028, 8, 16), M.dark, -.02, .72, 0), 0, Math.PI / 2, -.5));
    // Foredeck racing stripe & chrome bow cleat
    b.add(mesh(new THREE.BoxGeometry(1.35, .03, .26), p2, 1.15, .44, 0));
    b.add(mesh(new THREE.BoxGeometry(.2, .06, .06), M.steel, 2.02, .54, 0));
    return {deck: .38, bow: {x: 2.24, y: .48, pitch: .16, scale: 1, collar: true}, top: [-.35, .42], back: {x: -2.35, y: .12}, flag: [-1.85, .58, .58], driver: [-.46, .92]};
  },

  cat(b, p1, p2) {
    for (const z of [1, -1]) {
      const h = hull(4.6, .78, .62, .32, p1.color, p2.color); h.position.z = z * .94; b.add(h);
    }
    // Cross-deck & central prow beam (so the bow figurehead mounts solidly on the center bridge!)
    b.add(mesh(new THREE.BoxGeometry(3.35, .15, 2.28), M.deck, -.18, .44, 0));
    const prowBeam = rot(mesh(new THREE.CylinderGeometry(.12, .14, 1.9, 10), p2, 1.62, .45, 0), Math.PI / 2, 0, 0);
    b.add(prowBeam);
    b.add(mesh(new THREE.BoxGeometry(.7, .16, .48), p1, 1.72, .47, 0));
    // Aerodynamic center pod + seat + chrome side rails
    b.add(scl(mesh(new THREE.SphereGeometry(.72, 18, 12), p2, -.15, .58, 0), 1.55, .46, .88));
    b.add(rot(mesh(new THREE.BoxGeometry(.08, .42, 1.02), M.glass, .42, .74, 0), 0, 0, -.58));
    b.add(mesh(new THREE.BoxGeometry(.72, .32, .96), M.seat, -.55, .68, 0));
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.CylinderGeometry(.03, .03, 2.8, 8), M.steel, -.2, .64, z * 1.08), 0, 0, Math.PI / 2));
      for (const x of [-1.4, -.2, 1.0]) b.add(mesh(new THREE.CylinderGeometry(.025, .025, .2, 6), M.steel, x, .54, z * 1.08));
    }
    return {deck: .5, bow: {x: 2.02, y: .5, pitch: .12, scale: 1, collar: true}, top: [-.3, .54], back: {x: -2.05, y: .22}, flag: [-1.72, .54, .98], driver: [-.42, 1.02]};
  },

  jetski(b, p1, p2) {
    b.add(hull(3.4, 1.24, .52, .3, p1.color, p2.color));
    // Footwells & sculpted saddle + cowling hood
    for (const z of [1, -1]) b.add(mesh(new THREE.BoxGeometry(1.7, .05, .24), M.dark, -.35, .32, z * .42));
    const seat = rot(mesh(new THREE.CapsuleGeometry(.24, 1.15, 6, 12), p2, -.42, .52, 0), 0, 0, Math.PI / 2);
    b.add(seat);
    const hood = scl(mesh(new THREE.ConeGeometry(.45, 1.05, 12), p1, .58, .58, 0), 1, .68, .88);
    hood.rotation.z = -Math.PI / 2 + .25; b.add(hood);
    b.add(rot(mesh(new THREE.BoxGeometry(.06, .28, .56), M.glass, .72, .78, 0), 0, 0, -.5));
    // Handlebars & grips
    b.add(rot(mesh(new THREE.CylinderGeometry(.035, .04, .36, 8), M.steel, .38, .76, 0), 0, 0, -.32));
    const bar = rot(mesh(new THREE.CylinderGeometry(.028, .028, .88, 8), M.steel, .28, .9, 0), Math.PI / 2, 0, 0); b.add(bar);
    for (const z of [1, -1]) b.add(rot(mesh(new THREE.CylinderGeometry(.042, .042, .2, 8), M.dark, .28, .9, z * .4), Math.PI / 2, 0, 0));
    return {deck: .32, bow: {x: 1.68, y: .42, pitch: .18, scale: .88, collar: true}, top: [-.65, .56], back: {x: -1.72, y: .08}, flag: [-1.38, .38, .44], driver: [-.22, .98]};
  },

  sail(b, p1, p2, spin, sway, cfg) {
    b.add(hull(4.75, 2.02, .96, .46, p1.color, p2.color));
    // Classic yacht cabin house with brass portholes + wooden bowsprit spar
    const cab = scl(mesh(new THREE.CylinderGeometry(.56, .7, 1.55, 12), M.white, -.55, .68, 0), 1.05, .58, .92);
    cab.rotation.z = Math.PI / 2; b.add(cab);
    b.add(scl(mesh(new THREE.BoxGeometry(1.45, .09, 1.1), p2, -.55, .92, 0), 1, 1, 1));
    for (const z of [1, -1]) {
      for (const x of [-.9, -.3]) {
        b.add(rot(mesh(new THREE.CylinderGeometry(.1, .1, .05, 12), M.gold, x, .74, z * .58), Math.PI / 2, 0, 0));
        b.add(rot(mesh(new THREE.CylinderGeometry(.07, .07, .06, 12), M.glass, x, .74, z * .58), Math.PI / 2, 0, 0));
      }
    }
    // Bowsprit at the front + yacht wheel in aft cockpit
    b.add(rot(mesh(new THREE.CylinderGeometry(.045, .065, .85, 8), M.wood, 2.38, .58, 0), 0, 0, -Math.PI / 2 + .12));
    b.add(rot(mesh(new THREE.TorusGeometry(.2, .025, 8, 16), M.woodDark, -1.35, .78, 0), 0, Math.PI / 2, 0));
    // A yacht always carries its signature rig unless replaced by another top accessory
    if (!cfg || cfg.top === 'none') {
      const rig = TOP.sail(p1, p2);
      rig.position.set(.38, .48, 0);
      b.add(rig);
      b.userData.autoSail = rig;
    }
    return {deck: .46, bow: {x: 2.32, y: .56, pitch: .16, scale: .96, collar: true}, top: [.38, .48], back: {x: -2.35, y: .14}, flag: [-2.08, .58, .52], driver: [-1.52, .94]};
  },

  duck(b, p1, p2) {
    // Plump glossy rubber duck body + folded cute wings + tail + expressive head
    b.add(scl(mesh(new THREE.SphereGeometry(1.05, 26, 20), p1, -.08, .34, 0), 2.02, .82, 1.28));
    const tail = rot(mesh(new THREE.ConeGeometry(.44, .95, 14), p1, -2.02, .78, 0), 0, 0, Math.PI / 2 + .62); b.add(tail);
    for (const z of [1, -1]) {
      const wing = scl(mesh(new THREE.SphereGeometry(.62, 16, 12), p1, -.22, .56, z * 1.18), 1.35, .52, .26);
      wing.rotation.set(z * .18, z * -.12, .15); b.add(wing);
      const tip = scl(mesh(new THREE.SphereGeometry(.38, 12, 10), p2, -.55, .58, z * 1.26), 1.1, .35, .18);
      b.add(tip);
    }
    b.add(rot(mesh(new THREE.CylinderGeometry(.46, .58, .85, 16), p1, 1.35, .94, 0), 0, 0, -.18));
    b.add(mesh(new THREE.SphereGeometry(.66, 22, 18), p1, 1.54, 1.58, 0));
    // Smiling sculpted duck bill + rosy cheeks + big glossy eyes
    const upperBill = scl(mesh(new THREE.SphereGeometry(.36, 16, 12), M.orange, 2.18, 1.5, 0), 1.32, .48, .92); b.add(upperBill);
    const lowerBill = scl(mesh(new THREE.SphereGeometry(.28, 14, 10), M.orange, 2.08, 1.38, 0), 1.15, .32, .78); b.add(lowerBill);
    addEyes(b, 1.96, 1.74, .34, .14);
    for (const z of [1, -1]) b.add(scl(mesh(new THREE.SphereGeometry(.1, 10, 8), M.cheek, 1.98, 1.56, z * .46), .6, .6, 1));
    // Accent swim-ring collar around waist + cockpit seat hollow
    b.add(rot(mesh(new THREE.TorusGeometry(.98, .1, 10, 28), p2, -.28, .88, 0), Math.PI / 2, 0, 0));
    // Bow figurehead sits proudly as a chest/prow crest below the neck (never blocking the duck's bill!)
    return {deck: .92, bow: {x: 1.88, y: .62, pitch: .08, scale: .74, collar: true}, top: [-.75, .95], back: {x: -2.08, y: .32}, flag: [-1.72, .96, .55], driver: [-.36, 1.36]};
  },

  unicorn(b, p1, p2) {
    // Carousel Unicorn Boat (Thuyền Kỳ Lân vòng xoay ngựa gỗ): scalloped golden carousel float + arched steed + spiral horn + brass pole!
    const baseFloat = scl(mesh(new THREE.CylinderGeometry(1.38, 1.25, .44, 24), p2, -.05, .16, 0), 1.72, 1, .95);
    b.add(baseFloat);
    const goldRim = scl(rot(mesh(new THREE.TorusGeometry(1.36, .075, 10, 32), M.gold, -.05, .36, 0), Math.PI / 2, 0, 0), 1.72, .95, 1);
    b.add(goldRim);
    // Steed body (pearly white or c1 with golden carousel saddle & chest trappings)
    b.add(rot(scl(mesh(new THREE.CapsuleGeometry(.58, 1.55, 10, 18), M.cream, -.12, .78, 0), 1, .88, .86), 0, 0, Math.PI / 2));
    // Carousel saddle blanket (c1 + gold border) & chest strap
    b.add(rot(scl(mesh(new THREE.CylinderGeometry(.63, .63, 1.05, 16, 1, false, 0, Math.PI), p1, -.28, .82, 0), 1, 1, .92), 0, 0, Math.PI / 2));
    b.add(rot(mesh(new THREE.TorusGeometry(.58, .055, 8, 20), M.gold, .68, .86, 0), 0, Math.PI / 2, -.35));
    // Sculpted leaping carousel legs (tucked gracefully over the float)
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.CapsuleGeometry(.13, .65, 6, 8), M.cream, .95, .56, z * .44), 0, 0, -.85));
      b.add(rot(mesh(new THREE.CylinderGeometry(.11, .13, .16, 10), M.gold, 1.32, .38, z * .44), 0, 0, -.85));
      b.add(rot(mesh(new THREE.CapsuleGeometry(.14, .65, 6, 8), M.cream, -1.18, .54, z * .44), 0, 0, .82));
      b.add(rot(mesh(new THREE.CylinderGeometry(.11, .13, .16, 10), M.gold, -1.52, .36, z * .44), 0, 0, .82));
    }
    // Proud arched carousel neck + noble head + golden bridle
    b.add(rot(mesh(new THREE.CylinderGeometry(.32, .48, 1.15, 16), M.cream, 1.08, 1.36, 0), 0, 0, -.36));
    const head = new THREE.Group(); head.position.set(1.42, 1.92, 0); head.rotation.z = -.18; b.add(head);
    head.add(scl(mesh(new THREE.SphereGeometry(.38, 18, 14), M.cream, 0, 0, 0), 1.15, .95, .86));
    head.add(rot(scl(mesh(new THREE.CylinderGeometry(.2, .29, .62, 14), M.cream, .42, -.12, 0), 1, .86, .82), 0, 0, -Math.PI / 2 + .22));
    // Golden carousel bridle rings
    head.add(rot(mesh(new THREE.TorusGeometry(.23, .03, 8, 16), M.gold, .5, -.14, 0), 0, Math.PI / 2, 0));
    head.add(rot(mesh(new THREE.TorusGeometry(.35, .03, 8, 18), M.gold, .05, -.02, 0), 0, Math.PI / 2, .3));
    for (const z of [1, -1]) {
      head.add(rot(mesh(new THREE.ConeGeometry(.1, .3, 8), M.cream, -.14, .36, z * .2), z * -.25, 0, .2));
      head.add(scl(mesh(new THREE.SphereGeometry(.07, 8, 6), M.pinkSoft, .68, -.12, z * .12), .6, .6, 1));
    }
    addEyes(head, .24, .1, .27, .1);
    // Spiraling golden unicorn horn!
    const horn = new THREE.Group(); horn.position.set(.24, .32, 0); horn.rotation.z = -.68; head.add(horn);
    horn.add(mesh(new THREE.ConeGeometry(.11, .92, 14), M.gold, 0, .46, 0));
    for (let i = 0; i < 6; i++) {
      const r = .105 * (1 - i / 6.5);
      horn.add(rot(mesh(new THREE.TorusGeometry(r, .022, 6, 14), M.ivory, 0, .1 + i * .12, 0), Math.PI / 2 + .22, 0, 0));
    }
    // Multi-coloured sculpted carousel mane & flowing tail locks (c1, c2, pink, cyan, gold)
    const maneMats = [p1, p2, M.pink, M.cyan, M.gold];
    for (let i = 0; i < 6; i++) {
      const lock = scl(mesh(new THREE.ConeGeometry(.16, .52, 10), maneMats[i % maneMats.length], .74 + i * .1, 1.15 + i * .15, (i % 2 ? 1 : -1) * .06), .7, 1, .45);
      lock.rotation.set(0, 0, .95); b.add(lock);
    }
    for (let i = 0; i < 4; i++) {
      const tl = scl(mesh(new THREE.ConeGeometry(.18, .95, 10), maneMats[i % maneMats.length], -1.62 - i * .14, .88 - i * .08, (i - 1.5) * .08), 1, 1, .55);
      tl.rotation.z = Math.PI / 2 + .45 + i * .1; b.add(tl);
    }
    // Iconic vertical brass carousel pole right in front of the saddle!
    b.add(mesh(new THREE.CylinderGeometry(.048, .048, 2.35, 12), M.brass, .36, 1.38, 0));
    b.add(mesh(new THREE.SphereGeometry(.11, 12, 10), M.gold, .36, 2.58, 0));
    for (let i = 0; i < 7; i++) b.add(rot(mesh(new THREE.TorusGeometry(.062, .016, 6, 12), M.gold, .36, .55 + i * .28, 0), Math.PI / 2 + .3, 0, 0));
    return {deck: 1.02, bow: {x: 2.26, y: .42, pitch: .1, scale: .74, collar: true}, top: [-.85, 1.05], back: {x: -2.35, y: .22}, flag: [-1.85, .5, .75], driver: [-.28, 1.38]};
  },

  shark(b, p1, p2, spin, sway) {
    // Shark Rider Boat (Thuyền Cưỡi Cá Mập): sleek 3D shark hull + fierce grin & teeth + dorsal fin handlebar + swishing tail!
    const torso = scl(mesh(new THREE.SphereGeometry(1.0, 26, 18), p1, .15, .38, 0), 2.35, .78, .98);
    b.add(torso);
    // Creamy white underbelly
    const belly = scl(mesh(new THREE.SphereGeometry(.94, 22, 14), M.white, .22, .2, 0), 2.18, .58, .88);
    b.add(belly);
    // Snout & open jaws with 3D sharp white teeth!
    const snout = rot(scl(mesh(new THREE.ConeGeometry(.74, 1.35, 16), p1, 2.02, .52, 0), 1, 1, .92), 0, 0, -Math.PI / 2 + .12);
    b.add(snout);
    const mouth = scl(mesh(new THREE.SphereGeometry(.48, 14, 10), M.ruby, 1.98, .28, 0), 1.3, .38, .76);
    b.add(mouth);
    for (let i = 0; i < 6; i++) {
      const tx = 1.68 + i * .13, tz = .34 - i * .042;
      for (const z of [1, -1]) {
        b.add(rot(mesh(new THREE.ConeGeometry(.045, .14, 5), M.white, tx, .38, z * tz), Math.PI, 0, 0));
        b.add(mesh(new THREE.ConeGeometry(.04, .11, 5), M.white, tx, .18, z * (tz * .9)));
      }
    }
    // Fierce eyes + angry brow ridges + 3 gill slits per side
    addEyes(b, 1.62, .68, .56, .12);
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.BoxGeometry(.34, .06, .12), p1, 1.66, .8, z * .58), z * .28, 0, -.25));
      for (let g = 0; g < 3; g++) b.add(rot(mesh(new THREE.BoxGeometry(.035, .3, .05), M.dark, .85 - g * .16, .44, z * .91), 0, z * .18, .2));
      // Swept pectoral side fins
      const pec = scl(mesh(new THREE.ConeGeometry(.42, 1.25, 8), p1, .35, .18, z * 1.15), .65, 1, .18);
      pec.rotation.set(z * 1.35, 0, -.45); b.add(pec);
    }
    // Tall dorsal fin + riding harness & chrome grab handlebars
    const dorsal = scl(mesh(new THREE.ConeGeometry(.48, 1.15, 8), p1, .32, 1.28, 0), 1.15, 1, .22);
    dorsal.rotation.z = .28; b.add(dorsal);
    b.add(rot(mesh(new THREE.TorusGeometry(.82, .055, 8, 22), p2, -.28, .44, 0), 0, Math.PI / 2, 0));
    b.add(rot(scl(mesh(new THREE.CylinderGeometry(.48, .52, .75, 14, 1, false, 0, Math.PI), p2, -.38, .82, 0), 1.1, .6, .9), 0, 0, Math.PI / 2));
    b.add(rot(mesh(new THREE.CylinderGeometry(.03, .03, .78, 8), M.steel, .14, 1.12, 0), Math.PI / 2, 0, 0));
    // Animated swishing crescent caudal tail!
    const tailPiv = new THREE.Group(); tailPiv.position.set(-1.85, .44, 0); b.add(tailPiv);
    tailPiv.add(rot(scl(mesh(new THREE.ConeGeometry(.38, .85, 10), p1, -.35, 0, 0), 1, .8, .55), 0, 0, Math.PI / 2));
    const upperFluke = scl(mesh(new THREE.ConeGeometry(.34, 1.25, 8), p1, -.92, .48, 0), 1, 1, .2);
    upperFluke.rotation.z = .68; tailPiv.add(upperFluke);
    const lowerFluke = scl(mesh(new THREE.ConeGeometry(.26, .85, 8), p1, -.86, -.28, 0), 1, 1, .2);
    lowerFluke.rotation.z = 2.35; tailPiv.add(lowerFluke);
    sway.push({obj: tailPiv, amp: .28, freq: 7});
    return {deck: .92, bow: {x: 2.32, y: .78, pitch: .18, scale: .72, collar: true}, top: [-.92, .88], back: {x: -2.25, y: .16}, flag: [-1.45, .86, .58], driver: [-.36, 1.26]};
  },

  banana(b, p1, p2) {
    // Banana Boat (Thuyền Chuối bơm hơi): curved inflatable banana tube + dark stem/blossom tips + twin side pontoons!
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.35, .82, 0),
      new THREE.Vector3(-1.35, .36, 0),
      new THREE.Vector3(0, .3, 0),
      new THREE.Vector3(1.45, .4, 0),
      new THREE.Vector3(2.48, 1.02, 0),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 28, .48, 16, false);
    // Slight taper by scaling ends with end-cones + authentic dark brown banana stem & tip!
    b.add(new THREE.Mesh(tubeGeo, p1));
    const bowStem = rot(mesh(new THREE.CylinderGeometry(.12, .32, .52, 12), M.woodDark, 2.62, 1.24, 0), 0, 0, -.75);
    b.add(bowStem);
    const sternTip = rot(mesh(new THREE.ConeGeometry(.28, .42, 12), M.woodDark, -2.5, .96, 0), 0, 0, .88);
    b.add(sternTip);
    // Twin side stabilizer inflatable tubes (c2) + connecting struts
    for (const z of [1, -1]) {
      const side = rot(mesh(new THREE.CapsuleGeometry(.22, 2.75, 8, 14), p2, -.05, .2, z * .86), 0, 0, Math.PI / 2);
      b.add(side);
      for (const x of [-1.0, .9]) {
        b.add(rot(mesh(new THREE.CylinderGeometry(.09, .09, .86, 8), M.dark, x, .25, z * .44), Math.PI / 2, 0, 0));
      }
    }
    // Black non-slip seat pads & loop grab straps along the banana spine
    for (const x of [-1.05, -.15, .75]) {
      b.add(rot(scl(mesh(new THREE.CylinderGeometry(.5, .5, .56, 14, 1, false, 0, Math.PI), M.seat, x, .32, 0), 1, 1, 1.02), 0, 0, Math.PI / 2));
      b.add(rot(mesh(new THREE.TorusGeometry(.16, .03, 8, 14, Math.PI), p2, x + .34, .78, 0), 0, Math.PI / 2, 0));
    }
    return {deck: .78, bow: {x: 2.38, y: .92, pitch: .24, scale: .84, collar: true}, top: [-.85, .76], back: {x: -2.15, y: .2}, flag: [-1.62, .52, .86], driver: [-.15, 1.08]};
  },

  basket(b, p1, p2) {
    // Vietnamese Basket Boat (Thuyền Thúng Tròn Việt Nam): woven bamboo bowl + pitched tar bottom + thick rattan gunwale + painted eyes!
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * .52;
      pts.push(new THREE.Vector2(Math.sin(a) * 1.66, -.36 + (1 - Math.cos(a)) * 1.08));
    }
    const bowlGeo = new THREE.LatheGeometry(pts, 32);
    b.add(new THREE.Mesh(bowlGeo, M.bamboo));
    // Tarred waterproof lower exterior band + painted c1/c2 Vietnamese coastal village trim band
    const tarPts = pts.slice(0, 8).map(v => new THREE.Vector2(v.x * 1.012, v.y - .005));
    b.add(new THREE.Mesh(new THREE.LatheGeometry(tarPts, 32), M.tar));
    const paintPts = pts.slice(10, 15).map(v => new THREE.Vector2(v.x * 1.014, v.y));
    b.add(new THREE.Mesh(new THREE.LatheGeometry(paintPts, 32), p1));
    // Thick bound bamboo gunwale hoop (vành thúng cạp tre) with rattan lashing rings
    b.add(rot(mesh(new THREE.TorusGeometry(1.66, .115, 12, 36), M.wood, 0, .68, 0), Math.PI / 2, 0, 0));
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const lash = mesh(new THREE.TorusGeometry(.125, .022, 6, 12), p2, Math.cos(ang) * 1.66, .68, Math.sin(ang) * 1.66);
      lash.rotation.y = -ang; b.add(lash);
    }
    // Traditional painted lucky boat eyes at the bow (+X)
    for (const z of [1, -1]) {
      const eyePlate = rot(scl(mesh(new THREE.SphereGeometry(.16, 12, 10), M.white, 1.56, .52, z * .46), .35, .75, 1.15), 0, z * -.28, 0);
      b.add(eyePlate);
      b.add(mesh(new THREE.SphereGeometry(.07, 8, 8), M.black, 1.62, .52, z * .47));
    }
    // Wooden cross-bench (ngáng gỗ) + inner bamboo floor slat + bamboo paddle resting on rim
    b.add(mesh(new THREE.BoxGeometry(.58, .08, 3.05), M.deck, -.12, .52, 0));
    b.add(mesh(new THREE.BoxGeometry(2.6, .06, .34), M.wood, 0, .48, 0));
    const oar = new THREE.Group(); oar.position.set(.2, .82, 1.38); oar.rotation.set(.18, .12, -.14);
    oar.add(rot(mesh(new THREE.CylinderGeometry(.035, .035, 2.7, 8), M.wood, 0, 0, 0), 0, 0, Math.PI / 2));
    oar.add(scl(mesh(new THREE.BoxGeometry(.78, .03, .24), p2, -1.45, 0, 0), 1, 1, 1));
    b.add(oar);
    return {deck: .56, bow: {x: 1.78, y: .68, pitch: .12, scale: .9, collar: true}, top: [-.55, .56], back: {x: -1.78, y: .32}, flag: [-1.42, .72, .82], driver: [-.12, .98]};
  },

  sub(b, p1, p2, spin) {
    // Cartoon Submarine (Tàu Ngầm): cigar pressure hull + glowing portholes + open conning tower + rotating periscope + brass prop!
    const hullBody = rot(scl(mesh(new THREE.CapsuleGeometry(.86, 2.65, 12, 24), p1, 0, .38, 0), 1, 1, .96), 0, 0, Math.PI / 2);
    b.add(hullBody);
    // Accent nose band & riveted waist rings
    b.add(rot(mesh(new THREE.TorusGeometry(.84, .045, 8, 24), p2, .88, .38, 0), 0, Math.PI / 2, 0));
    b.add(rot(mesh(new THREE.TorusGeometry(.86, .04, 8, 24), p2, -.88, .38, 0), 0, Math.PI / 2, 0));
    // 3 Brass-rimmed glowing glass portholes on each side + twin bow floodlights
    for (const z of [1, -1]) {
      for (const x of [-.95, 0, .95]) {
        b.add(rot(mesh(new THREE.CylinderGeometry(.17, .17, .08, 14), M.gold, x, .46, z * .82), Math.PI / 2, 0, 0));
        b.add(rot(mesh(new THREE.CylinderGeometry(.12, .12, .1, 14), M.cyan, x, .46, z * .82), Math.PI / 2, 0, 0));
      }
      b.add(rot(mesh(new THREE.CylinderGeometry(.11, .14, .16, 12), M.gold, 1.98, .48, z * .34), 0, 0, -Math.PI / 2));
      b.add(mesh(new THREE.SphereGeometry(.095, 10, 8), M.lampOn, 2.06, .48, z * .34));
      // Forward dive planes
      b.add(scl(mesh(new THREE.BoxGeometry(.55, .06, .58), p2, 1.42, .38, z * .95), 1, 1, 1));
    }
    // Conning tower with open hatch collar for the captain!
    b.add(scl(mesh(new THREE.CylinderGeometry(.56, .64, .82, 18), p1, -.08, 1.08, 0), 1.35, 1, .92));
    b.add(scl(rot(mesh(new THREE.TorusGeometry(.56, .07, 10, 22), p2, -.08, 1.48, 0), Math.PI / 2, 0, 0), 1.35, .92, 1));
    b.add(scl(mesh(new THREE.CylinderGeometry(.48, .48, .12, 16), M.dark, -.08, 1.45, 0), 1.28, 1, .84));
    // Periscope mounted behind the hatch
    const peri = new THREE.Group(); peri.position.set(-.58, 1.48, -.22); b.add(peri);
    peri.add(mesh(new THREE.CylinderGeometry(.045, .05, .68, 10), M.steel, 0, .34, 0));
    peri.add(rot(mesh(new THREE.CylinderGeometry(.065, .055, .26, 10), M.steel, .1, .68, 0), 0, 0, -Math.PI / 2));
    peri.add(rot(mesh(new THREE.CylinderGeometry(.05, .05, .05, 10), M.cyan, .23, .68, 0), 0, 0, Math.PI / 2));
    // Stern cruciform rudder fins + spinning 4-blade brass propeller
    b.add(mesh(new THREE.BoxGeometry(.65, 1.35, .07), p2, -2.02, .42, 0));
    b.add(mesh(new THREE.BoxGeometry(.65, .07, 1.35), p2, -2.02, .38, 0));
    const prop = new THREE.Group(); prop.position.set(-2.32, .38, 0);
    prop.add(rot(mesh(new THREE.ConeGeometry(.14, .28, 10), M.brass, -.08, 0, 0), 0, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      const piv = new THREE.Group(); piv.rotation.x = i * Math.PI / 2;
      piv.add(rot(scl(mesh(new THREE.SphereGeometry(.22, 10, 8), M.gold, 0, .24, 0), .24, 1.1, .55), .38, 0, 0));
      prop.add(piv);
    }
    b.add(prop); spin.push(prop);
    return {deck: 1.48, bow: {x: 2.22, y: .52, pitch: .08, scale: .88, collar: true}, top: [-.88, 1.05], back: {x: -2.32, y: .32}, flag: [-1.72, .95, 0], driver: [-.04, 1.48]};
  },
};

/* ============================================================
   PROW MOUNTING COLLAR + ALL 15 BOW FIGUREHEADS
   Every figurehead is centered on Z=0, anchored at its base (0,0,0),
   and extends forward along +X through a flush 3D mounting escutcheon.
   ============================================================ */
function makeProwCollar(p2) {
  const g = new THREE.Group();
  // Shield-like prow bracket hugging the hull stem (-X) and supporting the figurehead (+X)
  const shield = rot(scl(mesh(new THREE.CylinderGeometry(.24, .32, .38, 12), M.gold, -.12, 0, 0), 1, 1, .92), 0, 0, -Math.PI / 2);
  g.add(shield);
  g.add(rot(mesh(new THREE.TorusGeometry(.24, .042, 8, 16), p2, .05, 0, 0), 0, Math.PI / 2, 0));
  return g;
}

const BOW = {
  plain() { return null; },

  shark() {
    const g = new THREE.Group();
    g.add(rot(scl(mesh(new THREE.ConeGeometry(.34, .95, 14), M.sharkGrey, .42, .04, 0), 1, .9, .88), 0, 0, -Math.PI / 2 + .08));
    g.add(rot(scl(mesh(new THREE.ConeGeometry(.26, .65, 12), M.white, .36, -.08, 0), 1, .7, .78), 0, 0, -Math.PI / 2));
    const fin = scl(mesh(new THREE.ConeGeometry(.2, .52, 6), M.sharkGrey, .1, .38, 0), 1.1, 1, .22); fin.rotation.z = .3; g.add(fin);
    for (let i = 0; i < 4; i++) for (const z of [1, -1]) {
      g.add(rot(mesh(new THREE.ConeGeometry(.035, .11, 5), M.white, .32 + i * .11, -.02, z * (.18 - i * .03)), Math.PI, 0, 0));
    }
    addEyes(g, .38, .15, .21, .065);
    return g;
  },

  dragon(p1, p2) {
    // Majestic symmetrical Eastern Dragon figurehead curving smoothly up & forward from the prow collar!
    const g = new THREE.Group();
    const neck = rot(mesh(new THREE.CylinderGeometry(.22, .27, .58, 12), M.green, .14, .14, 0), 0, 0, -.68); g.add(neck);
    // Golden belly plates on neck
    g.add(rot(mesh(new THREE.CylinderGeometry(.16, .2, .54, 10), M.gold, .18, .1, 0), 0, 0, -.68));
    // Sculpted dragon skull, upper snout, lower jaw, nostrils, fangs
    const head = new THREE.Group(); head.position.set(.38, .34, 0); g.add(head);
    head.add(scl(mesh(new THREE.SphereGeometry(.29, 14, 12), M.green, 0, .04, 0), 1.2, .95, .95));
    head.add(scl(mesh(new THREE.BoxGeometry(.48, .2, .34), M.green, .32, .02, 0), 1, 1, .92));
    head.add(rot(scl(mesh(new THREE.BoxGeometry(.4, .11, .28), M.greenDark, .28, -.14, 0), 1, 1, 1), 0, 0, -.18));
    head.add(scl(mesh(new THREE.BoxGeometry(.34, .06, .22), M.ruby, .26, -.08, 0), 1, 1, 1));
    for (const z of [1, -1]) {
      // Nostrils + golden whiskers + fangs + golden antlers + glowing eyes + side mane fins
      head.add(mesh(new THREE.SphereGeometry(.055, 8, 6), M.green, .52, .09, z * .1));
      head.add(rot(mesh(new THREE.ConeGeometry(.035, .13, 5), M.white, .46, -.06, z * .11), Math.PI, 0, 0));
      head.add(rot(mesh(new THREE.CylinderGeometry(.016, .006, .48, 6), M.gold, .48, .02, z * .24), z * .75, .35 * z, -.2));
      const horn = rot(mesh(new THREE.ConeGeometry(.055, .48, 8), M.gold, -.12, .34, z * .14), z * -.18, 0, .62); head.add(horn);
      head.add(rot(mesh(new THREE.ConeGeometry(.032, .2, 6), M.gold, -.22, .36, z * .16), 0, 0, 1.1));
      head.add(mesh(new THREE.SphereGeometry(.068, 10, 8), M.gold, .16, .14, z * .22));
      head.add(mesh(new THREE.SphereGeometry(.042, 8, 6), M.pupil, .2, .14, z * .24));
      head.add(rot(mesh(new THREE.BoxGeometry(.22, .05, .08), M.gold, .16, .22, z * .21), z * .3, 0, -.2));
    }
    // Central dorsal mane crest spikes
    for (let i = 0; i < 4; i++) {
      g.add(rot(mesh(new THREE.ConeGeometry(.055, .22, 6), p2, -.02 + i * .1, .26 + i * .11, 0), 0, 0, .65));
    }
    return g;
  },

  ram() {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.ConeGeometry(.28, .82, 6), M.steel, .35, .02, 0), Math.PI / 4, 0, -Math.PI / 2));
    for (const z of [1, -1]) {
      const curl = rot(mesh(new THREE.TorusGeometry(.19, .065, 8, 16, Math.PI * 1.45), M.gold, .14, .06, z * .2), 0, z * .2, -.4);
      g.add(curl);
    }
    return g;
  },

  unicorn(p1, p2) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.CylinderGeometry(.18, .24, .46, 12), M.white, .12, .14, 0), 0, 0, -.55));
    g.add(scl(mesh(new THREE.SphereGeometry(.23, 14, 12), M.white, .28, .32, 0), 1.25, .95, .85));
    g.add(rot(mesh(new THREE.CylinderGeometry(.12, .17, .38, 12), M.white, .52, .25, 0), 0, 0, -Math.PI / 2 + .22));
    g.add(rot(mesh(new THREE.ConeGeometry(.065, .68, 12), M.gold, .56, .58, 0), 0, 0, -.75));
    for (let i = 0; i < 3; i++) g.add(rot(mesh(new THREE.ConeGeometry(.08, .26, 8), i % 2 ? M.pink : p2, .05 + i * .07, .24 + i * .1, 0), 0, 0, .85));
    addEyes(g, .36, .36, .17, .055);
    return g;
  },

  swordfish() {
    const g = new THREE.Group();
    g.add(rot(scl(mesh(new THREE.ConeGeometry(.27, .72, 14), M.cyan, .28, .04, 0), 1, .88, .82), 0, 0, -Math.PI / 2));
    g.add(rot(mesh(new THREE.ConeGeometry(.045, 1.05, 10), M.steel, 1.02, .04, 0), 0, 0, -Math.PI / 2));
    const sailFin = scl(mesh(new THREE.ConeGeometry(.18, .44, 6), M.gold, .12, .32, 0), 1.2, 1, .18); sailFin.rotation.z = .35; g.add(sailFin);
    addEyes(g, .34, .1, .18, .06);
    return g;
  },

  croc() {
    const g = new THREE.Group();
    g.add(scl(mesh(new THREE.BoxGeometry(.48, .26, .42), M.green, .16, .08, 0), 1, 1, 1));
    g.add(scl(mesh(new THREE.BoxGeometry(.62, .14, .34), M.green, .56, .06, 0), 1, 1, 1));
    g.add(rot(mesh(new THREE.BoxGeometry(.55, .09, .3), M.greenDark, .52, -.09, 0), 0, 0, -.16));
    for (let i = 0; i < 4; i++) for (const z of [1, -1]) {
      g.add(rot(mesh(new THREE.ConeGeometry(.03, .09, 5), M.white, .36 + i * .13, -.01, z * .14), Math.PI, 0, 0));
    }
    for (const z of [1, -1]) {
      g.add(mesh(new THREE.SphereGeometry(.085, 10, 8), M.green, .24, .23, z * .14));
      g.add(mesh(new THREE.SphereGeometry(.055, 8, 6), M.gold, .28, .24, z * .16));
      g.add(mesh(new THREE.SphereGeometry(.03, 6, 6), M.pupil, .31, .24, z * .17));
    }
    return g;
  },

  narwhal() {
    const g = new THREE.Group();
    g.add(scl(mesh(new THREE.SphereGeometry(.3, 16, 14), M.cyan, .26, .06, 0), 1.35, .95, .95));
    g.add(rot(mesh(new THREE.ConeGeometry(.052, 1.15, 12), M.ivory, .98, .14, 0), 0, 0, -Math.PI / 2 + .08));
    for (let i = 0; i < 5; i++) g.add(rot(mesh(new THREE.TorusGeometry(.045 * (1 - i / 6), .012, 6, 10), M.gold, .54 + i * .16, .11 + i * .014, 0), 0, Math.PI / 2, 0));
    addEyes(g, .42, .12, .22, .058);
    return g;
  },

  tiger() {
    const g = new THREE.Group();
    g.add(scl(mesh(new THREE.SphereGeometry(.31, 16, 14), M.tigerOrange, .24, .1, 0), 1.15, 1, 1.05));
    g.add(scl(mesh(new THREE.BoxGeometry(.32, .2, .34), M.white, .48, .02, 0), 1, 1, 1));
    g.add(mesh(new THREE.SphereGeometry(.065, 8, 6), M.pink, .64, .09, 0));
    for (const z of [1, -1]) {
      g.add(rot(mesh(new THREE.CylinderGeometry(.09, .09, .05, 10), M.tigerOrange, .12, .36, z * .22), 0, 0, Math.PI / 2));
      g.add(rot(mesh(new THREE.ConeGeometry(.035, .12, 6), M.white, .54, -.09, z * .11), Math.PI, 0, 0));
      g.add(mesh(new THREE.BoxGeometry(.18, .04, .36), M.black, .22, .24, z * .16));
    }
    addEyes(g, .42, .18, .17, .06);
    return g;
  },

  hammerhead() {
    const g = new THREE.Group();
    g.add(rot(scl(mesh(new THREE.ConeGeometry(.26, .68, 12), M.sharkGrey, .24, .05, 0), 1, .8, .85), 0, 0, -Math.PI / 2));
    const bar = scl(mesh(new THREE.BoxGeometry(.26, .16, 1.08), M.sharkGrey, .52, .08, 0), 1, 1, 1); g.add(bar);
    for (const z of [1, -1]) {
      g.add(mesh(new THREE.SphereGeometry(.07, 10, 8), M.eye, .56, .09, z * .54));
      g.add(mesh(new THREE.SphereGeometry(.04, 8, 6), M.pupil, .6, .09, z * .56));
    }
    return g;
  },

  dolphin() {
    const g = new THREE.Group();
    g.add(rot(scl(mesh(new THREE.SphereGeometry(.28, 16, 12), M.cyan, .26, .14, 0), 1.45, .92, .88), 0, 0, .18));
    g.add(rot(mesh(new THREE.CapsuleGeometry(.08, .28, 6, 10), M.cyan, .62, .12, 0), 0, 0, -Math.PI / 2 + .08));
    const fin = scl(mesh(new THREE.ConeGeometry(.14, .34, 6), M.cyan, .12, .38, 0), 1.1, 1, .2); fin.rotation.z = .35; g.add(fin);
    addEyes(g, .44, .2, .19, .055);
    return g;
  },

  penguin() {
    const g = new THREE.Group();
    g.add(rot(scl(mesh(new THREE.CapsuleGeometry(.22, .32, 8, 14), M.black, .22, .14, 0), 1, 1, .95), 0, 0, -.45));
    g.add(rot(scl(mesh(new THREE.SphereGeometry(.19, 12, 10), M.white, .29, .1, 0), .85, 1.15, .82), 0, 0, -.45));
    g.add(mesh(new THREE.SphereGeometry(.2, 14, 12), M.black, .36, .38, 0));
    g.add(rot(mesh(new THREE.ConeGeometry(.075, .24, 10), M.orange, .58, .36, 0), 0, 0, -Math.PI / 2));
    addEyes(g, .48, .42, .11, .05);
    return g;
  },

  icebreaker() {
    const g = new THREE.Group();
    const wedge = rot(mesh(new THREE.ConeGeometry(.38, .88, 4), M.ice, .36, .06, 0), Math.PI / 4, 0, -Math.PI / 2);
    g.add(wedge);
    for (const [x, y, z, s] of [[.22, .26, .16, .22], [.22, .26, -.16, .22], [.45, .22, 0, .26]]) {
      g.add(rot(mesh(new THREE.OctahedronGeometry(s, 0), M.ice, x, y, z), .3, .4, -.3));
    }
    return g;
  },

  cannon() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.34, .18, .36), M.woodDark, .12, -.04, 0));
    const barrel = rot(mesh(new THREE.CylinderGeometry(.15, .21, .78, 16), M.dark, .42, .14, 0), 0, 0, -Math.PI / 2 + .24);
    g.add(barrel);
    const muzzle = rot(mesh(new THREE.TorusGeometry(.155, .035, 8, 16), M.gold, .78, .23, 0), 0, Math.PI / 2, .24);
    g.add(muzzle);
    return g;
  },

  lotus() {
    // Multi-layered 3D blooming Vietnamese Pink & Gold Lotus flower!
    const g = new THREE.Group();
    g.add(scl(mesh(new THREE.CylinderGeometry(.34, .22, .12, 16), M.green, .24, -.02, 0), 1.1, 1, 1.1));
    g.add(mesh(new THREE.SphereGeometry(.16, 12, 10), M.gold, .26, .14, 0));
    for (let ring = 0; ring < 2; ring++) {
      const n = ring === 0 ? 8 : 6, r = ring === 0 ? .26 : .17, tilt = ring === 0 ? .92 : .52;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * .4;
        const piv = new THREE.Group(); piv.position.set(.26, .06, 0); piv.rotation.y = a;
        const pet = scl(mesh(new THREE.ConeGeometry(.14, .42, 8), ring === 0 ? M.pink : M.pinkSoft, 0, .18, r * .45), 1, 1, .38);
        pet.rotation.x = tilt; piv.add(pet); g.add(piv);
      }
    }
    return g;
  },
};

/* ============================================================
   5 TOP ACCESSORIES
   ============================================================ */
const TOP = {
  none() { return null; },
  sail(p1, p2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.048, .062, 3.3, 10), M.steel, 0, 1.65, 0));
    // Boom spar
    g.add(rot(mesh(new THREE.CylinderGeometry(.035, .035, 1.68, 8), M.wood, -.82, .42, 0), 0, 0, Math.PI / 2));
    // Billowing 3D curved mainsail + forward jib!
    const s = new THREE.Shape(); s.moveTo(.06, .42); s.lineTo(.06, 3.18); s.quadraticCurveTo(1.05, 1.6, 1.68, .42); s.lineTo(.06, .42);
    const sg = new THREE.ShapeGeometry(s, 10);
    const sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const u = sp.getX(i) / 1.7, v = (sp.getY(i) - .42) / 2.76;
      sp.setZ(i, Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) * Math.sin(Math.min(1, Math.max(0, v)) * Math.PI) * .22);
    }
    sg.computeVertexNormals();
    const sail = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({color: p2.color, side: THREE.DoubleSide, roughness: .55}));
    sail.rotation.y = Math.PI; g.add(sail);
    // Forward white jib sail
    const j = new THREE.Shape(); j.moveTo(.08, .52); j.lineTo(.08, 2.65); j.quadraticCurveTo(.68, 1.35, 1.15, .52); j.lineTo(.08, .52);
    const jib = new THREE.Mesh(new THREE.ShapeGeometry(j, 8), new THREE.MeshStandardMaterial({color: '#ffffff', side: THREE.DoubleSide, roughness: .55}));
    g.add(jib);
    g.userData.sail = sail; return g;
  },
  canopy(p1, p2) {
    const g = new THREE.Group();
    for (const x of [-.68, .52]) for (const z of [-.58, .58]) g.add(mesh(new THREE.CylinderGeometry(.032, .032, 1.25, 8), M.steel, x, .62, z));
    const roof = mesh(new THREE.CylinderGeometry(.76, .76, 1.55, 18, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({color: p2.color, side: THREE.DoubleSide, roughness: .55}), -.08, 1.16, 0);
    roof.rotation.z = Math.PI / 2; roof.scale.set(1, 1, .42); g.add(roof); return g;
  },
  spoiler(p1, p2) {
    const g = new THREE.Group();
    for (const z of [-.48, .48]) {
      const strut = rot(mesh(new THREE.BoxGeometry(.14, .76, .06), M.dark, -1.25, .38, z), 0, 0, .25); g.add(strut);
      g.add(mesh(new THREE.BoxGeometry(.58, .24, .05), p2, -1.36, .76, z * 1.72));
    }
    g.add(rot(mesh(new THREE.BoxGeometry(.52, .07, 1.66), p2, -1.35, .76, 0), 0, 0, -.12));
    return g;
  },
  umbrella(p1, p2) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.CylinderGeometry(.035, .035, 1.95, 8), M.steel, -.15, .96, 0), 0, 0, .08));
    const u = mesh(new THREE.ConeGeometry(1.15, .48, 12, 1, true), new THREE.MeshStandardMaterial({color: p2.color, side: THREE.DoubleSide, roughness: .5}), -.22, 1.96, 0);
    u.rotation.z = .08; g.add(u);
    g.add(mesh(new THREE.SphereGeometry(.08, 10, 8), M.gold, -.24, 2.22, 0));
    return g;
  },
};

/* ============================================================
   15 REAR ENGINES (with transom bracket + animated spinning rotors/flames)
   ============================================================ */
function motorUnit(matTop, z = 0, scale = 1) {
  const g = new THREE.Group(); g.position.z = z; g.scale.setScalar(scale);
  // Transom clamp + lower leg + cowling + prop
  g.add(mesh(new THREE.BoxGeometry(.28, .26, .24), M.dark, .18, .28, 0));
  g.add(rot(mesh(new THREE.BoxGeometry(.26, .72, .16), M.dark, -.04, -.02, 0), 0, 0, -.15));
  g.add(scl(mesh(new THREE.BoxGeometry(.54, .38, .44), matTop, -.05, .48, 0), 1, 1, 1));
  g.add(mesh(new THREE.BoxGeometry(.56, .08, .46), M.white, -.05, .36, 0));
  return g;
}

const BACK = {
  motor(p1, p2) { return motorUnit(p2, 0, 1); },
  twin(p1, p2) { const g = new THREE.Group(); g.add(motorUnit(p2, .38, .95), motorUnit(p2, -.38, .95)); return g; },
  outboard(p1, p2) { return motorUnit(p1, 0, 1.12); },
  fan(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.32, .85, .34), M.dark, .18, .42, 0));
    const ring = rot(mesh(new THREE.TorusGeometry(.76, .055, 10, 28), M.steel, -.05, 1.24, 0), 0, Math.PI / 2, 0); g.add(ring);
    const ring2 = rot(mesh(new THREE.TorusGeometry(.76, .03, 8, 28), p2, .05, 1.24, 0), 0, Math.PI / 2, 0); g.add(ring2);
    const blades = new THREE.Group(); blades.position.set(0, 1.24, 0);
    blades.add(rot(mesh(new THREE.CylinderGeometry(.1, .1, .2, 10), M.gold, 0, 0, 0), 0, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      const piv = new THREE.Group(); piv.rotation.x = i * Math.PI / 2;
      piv.add(rot(mesh(new THREE.BoxGeometry(.04, .66, .16), p2, 0, .34, 0), 0, .3, 0));
      blades.add(piv);
    }
    g.add(blades); spin.push(blades); return g;
  },
  jet(p1, p2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.3, .36, .4), M.dark, .15, .25, 0));
    g.add(rot(mesh(new THREE.CylinderGeometry(.32, .38, .92, 16), M.steel, -.12, .56, 0), 0, 0, Math.PI / 2));
    g.add(rot(mesh(new THREE.TorusGeometry(.33, .045, 8, 18), p2, .28, .56, 0), 0, Math.PI / 2, 0));
    g.add(rot(mesh(new THREE.ConeGeometry(.24, .58, 12), M.flame, -.82, .56, 0), 0, 0, Math.PI / 2));
    g.add(rot(mesh(new THREE.ConeGeometry(.14, .36, 10), M.flameCore, -.72, .56, 0), 0, 0, Math.PI / 2));
    return g;
  },
  rocket() {
    const g = new THREE.Group();
    for (const z of [.32, -.32]) {
      g.add(rot(mesh(new THREE.CylinderGeometry(.22, .26, .95, 14), M.red, -.1, .52, z), 0, 0, Math.PI / 2));
      g.add(rot(mesh(new THREE.CylinderGeometry(.265, .265, .16, 14), M.white, .1, .52, z), 0, 0, Math.PI / 2));
      g.add(rot(mesh(new THREE.CylinderGeometry(.18, .25, .22, 12), M.dark, -.62, .52, z), 0, 0, Math.PI / 2));
      g.add(rot(mesh(new THREE.ConeGeometry(.18, .52, 10), M.flame, -.94, .52, z), 0, 0, Math.PI / 2));
    }
    g.add(mesh(new THREE.BoxGeometry(.26, .24, .88), M.steel, .14, .38, 0));
    return g;
  },
  paddle(p1, p2, spin) {
    const g = new THREE.Group();
    for (const z of [.48, -.48]) g.add(rot(mesh(new THREE.BoxGeometry(.78, .12, .08), M.woodDark, -.15, .36, z), 0, 0, -.15));
    const wheel = new THREE.Group(); wheel.position.set(-.45, .34, 0);
    for (const z of [.38, -.38]) wheel.add(rot(mesh(new THREE.TorusGeometry(.52, .045, 8, 20), M.wood, 0, 0, z), 0, 0, 0));
    wheel.add(rot(mesh(new THREE.CylinderGeometry(.08, .08, .88, 10), M.steel, 0, 0, 0), Math.PI / 2, 0, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const blade = mesh(new THREE.BoxGeometry(.18, .05, .74), p2, Math.cos(a) * .5, Math.sin(a) * .5, 0);
      blade.rotation.z = a; wheel.add(blade);
    }
    g.add(wheel); spin.push({obj: wheel, axis: 'z'}); return g;
  },
  dragontail(p1, p2, spin, sway) {
    const g = new THREE.Group();
    const piv = new THREE.Group(); piv.position.set(.1, .34, 0); g.add(piv);
    for (let i = 0; i < 5; i++) {
      const r = .26 * (1 - i * .14);
      piv.add(rot(mesh(new THREE.CylinderGeometry(r * .82, r, .34, 10), M.green, -.16 - i * .26, i * .09, 0), 0, 0, Math.PI / 2 - .24));
      piv.add(rot(mesh(new THREE.ConeGeometry(.06, .2, 6), M.gold, -.16 - i * .26, .2 + i * .09, 0), 0, 0, .35));
    }
    piv.add(rot(scl(mesh(new THREE.OctahedronGeometry(.26, 0), M.ruby, -1.46, .52, 0), 1.4, .9, .3), 0, 0, .3));
    sway.push({obj: piv, amp: .24, freq: 5.5});
    return g;
  },
  hover(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(scl(rot(mesh(new THREE.TorusGeometry(.55, .16, 10, 22), M.black, -.18, .12, 0), Math.PI / 2, 0, 0), .85, 1.35, 1));
    for (const z of [.42, -.42]) {
      g.add(rot(mesh(new THREE.CylinderGeometry(.34, .34, .28, 16, 1, true), p2, -.15, .64, z), 0, 0, Math.PI / 2));
      const fan = new THREE.Group(); fan.position.set(-.15, .64, z);
      for (let i = 0; i < 3; i++) {
        const piv = new THREE.Group(); piv.rotation.x = i * Math.PI * 2 / 3;
        piv.add(mesh(new THREE.BoxGeometry(.035, .3, .1), M.steel, 0, .15, 0)); fan.add(piv);
      }
      g.add(fan); spin.push(fan);
    }
    return g;
  },
  nitro() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.25, .28, .74), M.dark, .12, .32, 0));
    for (const z of [.26, -.26]) {
      g.add(rot(mesh(new THREE.CapsuleGeometry(.16, .52, 8, 12), M.cyan, -.05, .56, z), 0, 0, Math.PI / 2 - .35));
      g.add(rot(mesh(new THREE.CylinderGeometry(.08, .11, .32, 10), M.steel, -.46, .42, z), 0, 0, Math.PI / 2));
      g.add(rot(mesh(new THREE.ConeGeometry(.11, .45, 10), M.blueFlame, -.78, .42, z), 0, 0, Math.PI / 2));
    }
    return g;
  },
  v8(p1, p2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.65, .44, .58), p2, -.08, .42, 0));
    g.add(mesh(new THREE.BoxGeometry(.48, .2, .34), M.steel, -.06, .72, 0));
    g.add(rot(mesh(new THREE.CylinderGeometry(.11, .11, .14, 12), M.ruby, .2, .74, 0), 0, 0, Math.PI / 2));
    for (const z of [1, -1]) for (let i = 0; i < 4; i++) {
      g.add(rot(mesh(new THREE.CylinderGeometry(.038, .045, .46, 8), M.steel, -.26 + i * .14, .62, z * .36), z * -.38, 0, .35));
    }
    return g;
  },
  eco(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(scl(mesh(new THREE.BoxGeometry(.52, .48, .54), M.white, -.05, .44, 0), 1, 1, 1));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(.04, .08, .34), M.green, -.32, .34 + i * .11, 0));
    const prop = new THREE.Group(); prop.position.set(-.34, .1, 0);
    for (let i = 0; i < 3; i++) { const piv = new THREE.Group(); piv.rotation.x = i * Math.PI * 2 / 3; piv.add(mesh(new THREE.BoxGeometry(.03, .22, .08), M.cyan, 0, .11, 0)); prop.add(piv); }
    g.add(prop); spin.push(prop);
    return g;
  },
  pedal(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.34, .32, .72), p2, .08, .32, 0));
    const drum = new THREE.Group(); drum.position.set(-.28, .22, 0);
    drum.add(rot(mesh(new THREE.CylinderGeometry(.32, .32, .62, 14), M.white, 0, 0, 0), Math.PI / 2, 0, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; drum.add(rot(mesh(new THREE.BoxGeometry(.12, .04, .64), p1, Math.cos(a) * .34, Math.sin(a) * .34, 0), 0, 0, a)); }
    g.add(drum); spin.push({obj: drum, axis: 'z'}); return g;
  },
  ice(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.ConeGeometry(.32, .85, 6), M.ice, -.18, .48, 0), 0, 0, Math.PI / 2));
    const cr = new THREE.Group(); cr.position.set(-.58, .48, 0);
    for (let i = 0; i < 6; i++) { const piv = new THREE.Group(); piv.rotation.x = i * Math.PI / 3; piv.add(mesh(new THREE.OctahedronGeometry(.14, 0), M.ice, 0, .24, 0)); cr.add(piv); }
    g.add(cr); spin.push(cr); return g;
  },
  gold(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.CylinderGeometry(.28, .34, .78, 16), M.gold, -.12, .48, 0), 0, 0, Math.PI / 2));
    for (const z of [1, -1]) g.add(rot(scl(mesh(new THREE.ConeGeometry(.2, .62, 6), M.gold, -.1, .72, z * .36), 1, 1, .22), z * -.5, 0, .45));
    const prop = new THREE.Group(); prop.position.set(-.56, .48, 0);
    for (let i = 0; i < 4; i++) { const piv = new THREE.Group(); piv.rotation.x = i * Math.PI / 2; piv.add(mesh(new THREE.BoxGeometry(.035, .32, .1), M.gold, 0, .16, 0)); prop.add(piv); }
    g.add(prop); spin.push(prop); return g;
  },
};

/* ============================================================
   WAVING 3D PENNANT / FLAG
   ============================================================ */
const flagTex = {};
export function flagMesh(kind, c2) {
  const key = kind + c2;
  if (!flagTex[key]) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 84; const g = c.getContext('2d');
    g.fillStyle = c2; g.fillRect(0, 0, 128, 84);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 78);
    g.font = '56px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(FLAG_EMOJI[kind] || '⭐', 64, 44);
    flagTex[key] = new THREE.CanvasTexture(c); flagTex[key].colorSpace = THREE.SRGBColorSpace;
  }
  const geo = new THREE.PlaneGeometry(.82, .52, 8, 1); geo.translate(.41, 0, 0);
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({map: flagTex[key], side: THREE.DoubleSide, roughness: .65}));
}

/* ============================================================
   16 PRECISION HEAD-HUGGING 3D HATS
   Origin (0,0,0) = center of the sailor's spherical head (R = 0.21).
   Forehead / temple line is y ≈ 0.08, top of skull is y = 0.21, facing +X.
   ============================================================ */
const HAT = {
  helmet(p2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(.232, 16, 12, 0, Math.PI * 2, 0, Math.PI * .56), p2, 0, .02, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.222, .022, 8, 20), M.white, 0, .04, 0), Math.PI / 2, 0, 0));
    g.add(mesh(new THREE.BoxGeometry(.32, .045, .07), M.white, .04, .22, 0));
    return g;
  },
  cap(p2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * .52), p2, 0, .04, 0));
    const visor = scl(mesh(new THREE.CylinderGeometry(.22, .22, .035, 16, 1, false, -Math.PI * .42, Math.PI * .84), p2, .12, .06, 0), 1.15, 1, .95);
    visor.rotation.y = Math.PI / 2; g.add(visor);
    g.add(mesh(new THREE.SphereGeometry(.032, 8, 6), M.white, 0, .265, 0));
    return g;
  },
  pirate() {
    const g = new THREE.Group();
    // Classic tricorne brim + crown + gold trim + front white skull badge
    g.add(mesh(new THREE.CylinderGeometry(.17, .215, .18, 14), M.black, 0, .17, 0));
    const brim = rot(mesh(new THREE.CylinderGeometry(.38, .38, .055, 3), M.black, -.02, .12, 0), 0, Math.PI / 6, 0);
    g.add(brim);
    g.add(rot(mesh(new THREE.CylinderGeometry(.39, .39, .022, 3), M.gold, -.02, .15, 0), 0, Math.PI / 6, 0));
    g.add(mesh(new THREE.SphereGeometry(.055, 10, 8), M.white, .21, .18, 0));
    return g;
  },
  party(p2) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.TorusGeometry(.21, .032, 8, 18), M.gold, 0, .1, 0), Math.PI / 2, 0, 0));
    g.add(mesh(new THREE.ConeGeometry(.2, .48, 14), p2, 0, .34, 0));
    g.add(mesh(new THREE.SphereGeometry(.065, 10, 8), M.pink, 0, .59, 0));
    return g;
  },
  crown() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.225, .215, .15, 16), M.gold, 0, .16, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.218, .025, 8, 20), M.gold, 0, .09, 0), Math.PI / 2, 0, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(.055, .16, 6), M.gold, Math.cos(a) * .205, .3, Math.sin(a) * .205));
      g.add(mesh(new THREE.SphereGeometry(.032, 8, 6), i % 2 ? M.ruby : M.cyan, Math.cos(a) * .222, .16, Math.sin(a) * .222));
    }
    return g;
  },
  captain() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.215, .215, .1, 16), M.dark, 0, .12, 0));
    g.add(scl(mesh(new THREE.CylinderGeometry(.27, .22, .12, 16), M.white, .02, .22, 0), 1.08, 1, 1.04));
    const visor = mesh(new THREE.CylinderGeometry(.22, .22, .03, 16, 1, false, -Math.PI * .4, Math.PI * .8), M.black, .1, .08, 0);
    visor.rotation.y = Math.PI / 2; g.add(visor);
    g.add(mesh(new THREE.SphereGeometry(.045, 8, 6), M.gold, .22, .15, 0));
    return g;
  },
  grad() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.215, .215, .12, 14), M.black, 0, .13, 0));
    g.add(rot(mesh(new THREE.BoxGeometry(.52, .035, .52), M.black, 0, .21, 0), 0, Math.PI / 4, 0));
    g.add(mesh(new THREE.SphereGeometry(.032, 8, 6), M.gold, 0, .235, 0));
    g.add(mesh(new THREE.CylinderGeometry(.016, .025, .22, 6), M.gold, .16, .14, .22));
    return g;
  },
  propeller(p2, spin) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(.224, 16, 12, 0, Math.PI * 2, 0, Math.PI * .52), p2, 0, .04, 0));
    g.add(mesh(new THREE.CylinderGeometry(.022, .022, .12, 8), M.steel, 0, .29, 0));
    const rotor = new THREE.Group(); rotor.position.set(0, .35, 0);
    rotor.add(mesh(new THREE.BoxGeometry(.44, .022, .065), M.gold, 0, 0, 0));
    rotor.add(mesh(new THREE.SphereGeometry(.038, 8, 6), M.red, 0, .01, 0));
    g.add(rotor); if (spin) spin.push({obj: rotor, axis: 'y'});
    return g;
  },
  wizard() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.38, .4, .03, 18), M.purple, 0, .09, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.215, .028, 8, 16), M.gold, 0, .11, 0), Math.PI / 2, 0, 0));
    g.add(mesh(new THREE.ConeGeometry(.215, .42, 14), M.purple, 0, .3, 0));
    g.add(rot(mesh(new THREE.ConeGeometry(.11, .28, 12), M.purple, -.07, .56, 0), 0, 0, .42));
    return g;
  },
  nonla(p2) {
    // Authentic Vietnamese conical Nón Lá with bamboo rings + silk chin ribbon!
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(.44, .34, 24, 1, true), M.bamboo, 0, .23, 0));
    for (let i = 0; i < 3; i++) {
      const r = .42 - i * .12, y = .08 + i * .1;
      g.add(rot(mesh(new THREE.TorusGeometry(r, .012, 6, 24), M.wood, 0, y, 0), Math.PI / 2, 0, 0));
    }
    const strap = rot(mesh(new THREE.TorusGeometry(.21, .016, 6, 16, Math.PI), p2, .02, .04, 0), Math.PI, Math.PI / 2, 0);
    g.add(strap);
    return g;
  },
  astronaut() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(.275, 18, 16), M.white, 0, .04, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.23, .035, 8, 18), M.steel, 0, -.16, 0), Math.PI / 2, 0, 0));
    const visor = mesh(new THREE.SphereGeometry(.245, 16, 12, -Math.PI * .36, Math.PI * .72, Math.PI * .2, Math.PI * .52), M.visorGold, .045, .05, 0);
    visor.rotation.y = Math.PI / 2; g.add(visor);
    return g;
  },
  dino() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(.238, 16, 12, 0, Math.PI * 2, 0, Math.PI * .58), M.green, 0, .04, 0));
    g.add(scl(mesh(new THREE.BoxGeometry(.22, .12, .28), M.green, .16, .16, 0), 1, 1, 1));
    for (let i = 0; i < 4; i++) {
      const a = .2 + i * .45;
      g.add(rot(mesh(new THREE.ConeGeometry(.045, .14, 5), M.orange, Math.cos(a) * -.22, .12 + Math.sin(a) * .18, 0), 0, 0, a - .4));
    }
    return g;
  },
  shark() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(.236, 16, 12, 0, Math.PI * 2, 0, Math.PI * .58), M.cyan, 0, .04, 0));
    const fin = scl(mesh(new THREE.ConeGeometry(.1, .28, 6), M.cyan, -.02, .34, 0), 1.1, 1, .24); fin.rotation.z = .25; g.add(fin);
    return g;
  },
  cowboy() {
    const g = new THREE.Group();
    const brim = scl(mesh(new THREE.CylinderGeometry(.38, .4, .035, 18), M.wood, 0, .09, 0), 1.12, 1, .92);
    g.add(brim);
    for (const z of [1, -1]) g.add(rot(mesh(new THREE.CylinderGeometry(.1, .1, .34, 10, 1, false, 0, Math.PI), M.wood, 0, .12, z * .32), 0, Math.PI / 2, Math.PI / 2));
    g.add(mesh(new THREE.CylinderGeometry(.19, .22, .2, 16), M.wood, 0, .19, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.215, .024, 8, 16), M.woodDark, 0, .11, 0), Math.PI / 2, 0, 0));
    return g;
  },
  straw(p2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.39, .39, .03, 20), M.bamboo, 0, .09, 0));
    g.add(mesh(new THREE.CylinderGeometry(.215, .218, .17, 18), M.bamboo, 0, .18, 0));
    g.add(mesh(new THREE.CylinderGeometry(.222, .222, .05, 18), p2, 0, .12, 0));
    return g;
  },
  viking() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(.232, 16, 12, 0, Math.PI * 2, 0, Math.PI * .55), M.steel, 0, .03, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.224, .026, 8, 18), M.brass, 0, .05, 0), Math.PI / 2, 0, 0));
    for (const z of [1, -1]) {
      const horn = rot(mesh(new THREE.ConeGeometry(.065, .36, 10), M.ivory, .02, .22, z * .28), z * -.72, 0, -.15);
      g.add(horn);
    }
    return g;
  },
};

/* ============================================================
   MAIN 3D BOAT FACTORY
   ============================================================ */
export function makeBoat(cfg) {
  mats();
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const p1 = new THREE.MeshStandardMaterial({color: cfg.c1, roughness: .28, metalness: .08});
  const p2 = new THREE.MeshStandardMaterial({color: cfg.c2, roughness: .34, metalness: .08, emissive: '#000'});
  p1.color.set(cfg.c1); p2.color.set(cfg.c2);
  p1.userData.hex = cfg.c1;

  const spin = [], sway = [];
  const S = (TYPES[cfg.type] || TYPES.speed)(body, p1, p2, spin, sway, cfg);

  // 1. Bow Figurehead mounted cleanly on the hull's prow centerline with a 3D escutcheon collar!
  const bowObj = BOW[cfg.bow] && BOW[cfg.bow](p1, p2);
  if (bowObj && S.bow) {
    const bowMount = new THREE.Group();
    bowMount.position.set(S.bow.x, S.bow.y, 0);
    bowMount.rotation.z = S.bow.pitch || 0;
    if (S.bow.scale) bowMount.scale.setScalar(S.bow.scale);
    if (S.bow.collar) bowMount.add(makeProwCollar(p2));
    bowMount.add(bowObj);
    body.add(bowMount);
  }

  // 2. Top accessory
  const top = TOP[cfg.top] && TOP[cfg.top]({color: cfg.c1}, {color: cfg.c2});
  if (top && S.top) {
    top.position.set(S.top[0], S.top[1], 0);
    body.add(top);
  }

  // 3. Rear Engine (centered on stern Z=0)
  const backObj = BACK[cfg.back] && BACK[cfg.back](p1, p2, spin, sway);
  if (backObj && S.back) {
    const bx = typeof S.back === 'number' ? S.back : S.back.x;
    const by = typeof S.back === 'number' ? 0 : (S.back.y || 0);
    backObj.position.set(bx, by, 0);
    body.add(backObj);
  }

  // 4. Flag on stern pole
  const pole = mesh(new THREE.CylinderGeometry(.028, .032, 1.42, 8), M.steel, S.flag[0], S.flag[1] + .7, S.flag[2]);
  pole.add(mesh(new THREE.SphereGeometry(.055, 8, 6), M.gold, 0, .72, 0));
  body.add(pole);
  const flag = flagMesh(cfg.flag, cfg.c2);
  flag.position.set(S.flag[0], S.flag[1] + 1.16, S.flag[2]);
  flag.rotation.y = Math.PI;
  body.add(flag);

  // 5. Expressive 3D Sailor + Precision Hat Socket on Head Center (0, 0.52, 0)
  const drv = new THREE.Group(); drv.position.set(S.driver[0], S.driver[1], 0); body.add(drv);
  // Life vest & torso + cute arms
  drv.add(mesh(new THREE.CapsuleGeometry(.22, .32, 6, 12), p1, 0, .02, 0));
  drv.add(scl(mesh(new THREE.CylinderGeometry(.245, .25, .24, 14), p2, 0, .08, 0), 1, 1, 1.04));
  for (const z of [1, -1]) {
    const arm = rot(mesh(new THREE.CapsuleGeometry(.068, .26, 4, 8), p1, .16, .12, z * .22), 0, z * -.22, -1.1);
    drv.add(arm);
    drv.add(mesh(new THREE.SphereGeometry(.07, 8, 6), M.skin, .32, .05, z * .16));
  }
  // Head sphere (R = 0.21) centered at (0, 0.52, 0) + ears + glossy eyes
  drv.add(mesh(new THREE.SphereGeometry(.21, 18, 14), M.skin, 0, .52, 0));
  for (const z of [1, -1]) {
    drv.add(mesh(new THREE.SphereGeometry(.048, 8, 6), M.skin, 0, .51, z * .205));
    drv.add(mesh(new THREE.SphereGeometry(.042, 8, 6), M.pupil, .185, .54, z * .078));
    drv.add(mesh(new THREE.SphereGeometry(.016, 6, 6), M.white, .215, .555, z * .085));
  }
  // Snug hat socket anchored directly to the head center!
  const hatSocket = new THREE.Group();
  hatSocket.position.set(0, .52, 0);
  hatSocket.rotation.z = .04;
  const hat = (HAT[cfg.hat] || HAT.helmet)(p2, spin);
  hatSocket.add(hat);
  drv.add(hatSocket);

  const fp = flag.geometry.attributes.position, base = fp.array.slice();

  // Water grounding: contact shadow, frothy waterline foam collar, night neon headlight beam
  const waterGroup = new THREE.Group(); root.add(waterGroup);
  const wq = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadMat = new THREE.MeshBasicMaterial({map: boatShadowTexture(), transparent: true, depthWrite: false, opacity: .88});
  const shadow = new THREE.Mesh(wq, shadMat);
  const wLen = cfg.type === 'basket' ? 3.5 : BOAT_LEN * 1.1, wWid = cfg.type === 'basket' ? 3.5 : cfg.type === 'cat' ? 2.8 : 2.3;
  shadow.scale.set(wLen, 1, wWid); shadow.position.y = .03; shadow.renderOrder = 1; waterGroup.add(shadow);

  const collarMat = new THREE.MeshBasicMaterial({map: waterlineFoamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55});
  const collar = new THREE.Mesh(wq, collarMat);
  collar.scale.set(wLen * 1.14, 1, wWid * 1.14); collar.position.y = .044; collar.renderOrder = 2; waterGroup.add(collar);

  const headMat = new THREE.MeshBasicMaterial({map: headlightTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .78});
  const headlight = new THREE.Mesh(wq, headMat);
  headlight.scale.set(5.4, 1, 3.3); headlight.position.set(BOAT_LEN * .82, .048, 0); headlight.renderOrder = 2; headlight.visible = false; waterGroup.add(headlight);

  const setTheme = name => {
    const on = name === 'night';
    p2.emissive.set(on ? cfg.c2 : '#000'); p2.emissiveIntensity = on ? .45 : 0;
    headlight.visible = on;
  };
  const activeSail = (top && top.userData.sail) || (body.userData.autoSail && body.userData.autoSail.userData.sail);
  const tagTop = cfg.type === 'sail' || cfg.top === 'sail' ? 3.65 : cfg.type === 'unicorn' ? 3.45 : cfg.type === 'sub' ? 3.35 : 3.15;

  return {
    root, body, cfg, color: cfg.c1, tagY: tagTop,
    wave(t, speed) {
      for (let i = 0; i < fp.count; i++) {
        const x = base[i * 3];
        fp.array[i * 3 + 2] = Math.sin(t * (6 + speed * 2) + x * 7) * .085 * x * (1 + speed * .28);
      }
      fp.needsUpdate = true;
      for (const s of spin) {
        if (s.obj) s.obj.rotation[s.axis || 'x'] += .22 + speed * .05;
        else s.rotation.x += .25 + speed * .055;
      }
      for (const sw of sway) {
        sw.obj.rotation.y = Math.sin(t * (sw.freq + speed * .45)) * sw.amp;
      }
      if (activeSail) activeSail.rotation.y = Math.PI + Math.sin(t * .85) * .08;
      collarMat.opacity = Math.min(.86, .4 + speed * .045);
    },
    setTheme,
    setNight(on) { setTheme(on ? 'night' : 'day'); },
    setWaterY(wy, bobNorm = 0) {
      waterGroup.position.y = wy;
      const sh = Math.max(.72, 1 - bobNorm * .22);
      shadow.scale.set(wLen * sh, 1, wWid * sh);
      shadMat.opacity = Math.max(.45, .88 - bobNorm * .35);
    },
    setQuality() {},
  };
}
