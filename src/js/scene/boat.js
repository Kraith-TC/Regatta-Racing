/* ============================================================
   BOAT: 3D boats built from code, customisable in the phone garage.
   5 hull types + swappable parts on fixed sockets (bow, top, back, flag, hat).
   Bow points to +X, origin = waterline. Looks only: every type races the same.
   ============================================================ */
import * as THREE from 'three';
import {FLAG_EMOJI} from '../core/garage.js';
import {boatShadowTexture, waterlineFoamTexture, headlightTexture} from './textures.js';

export const BOAT_LEN = 4.6;

/* ---------- shared geometry + materials ---------- */
const M = {};
function mats() {
  if (M.deck) return M;
  Object.assign(M, {
    deck: new THREE.MeshStandardMaterial({color: '#e8d6b0', roughness: .7}),
    wood: new THREE.MeshStandardMaterial({color: '#a8743f', roughness: .8}),
    seat: new THREE.MeshStandardMaterial({color: '#2a3140', roughness: .6}),
    glass: new THREE.MeshStandardMaterial({color: '#bfe9ff', transparent: true, opacity: .45, roughness: .05, metalness: .2}),
    skin: new THREE.MeshStandardMaterial({color: '#f1c49b', roughness: .7}),
    dark: new THREE.MeshStandardMaterial({color: '#20242c', roughness: .35, metalness: .4}),
    steel: new THREE.MeshStandardMaterial({color: '#cfd6df', metalness: .7, roughness: .25}),
    white: new THREE.MeshStandardMaterial({color: '#f6f8fb', roughness: .35}),
    gold: new THREE.MeshStandardMaterial({color: '#ffcf3a', metalness: .7, roughness: .25}),
    black: new THREE.MeshStandardMaterial({color: '#15161a', roughness: .6}),
    orange: new THREE.MeshStandardMaterial({color: '#ff9a1a', roughness: .5}),
    eye: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: .2}),
    pupil: new THREE.MeshStandardMaterial({color: '#111111', roughness: .2}),
  });
  return M;
}
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };

/** Parametric V hull: L long, W wide, D deep, top at y=deck. Vertex colours: rail / paint / white bottom. */
function hull(L, W, D, deck, paint) {
  const nu = 20, nv = 12, pos = [], col = [], idx = [];
  const c1 = new THREE.Color(paint), white = new THREE.Color('#f6f8fb'), dark = new THREE.Color('#1b2333');
  const hw = u => W / 2 * (u < .55 ? .9 + .1 * u / .55 : Math.sqrt(Math.max(.002, 1 - ((u - .55) / .45) ** 2)));
  const ky = u => -D * (u < .6 ? 1 : 1 - ((u - .6) / .4) ** 1.6 * .8);
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, x = -L / 2 + u * L;
    for (let j = 0; j <= nv; j++) {
      const s = -1 + 2 * j / nv, y = deck - (deck - ky(u)) * (1 - Math.abs(s) ** 3);
      pos.push(x, y, s * hw(u)); const c = y > deck - .09 ? dark : y > .02 ? c1 : white; col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const base = pos.length / 3; pos.push(-L / 2, (deck + ky(0)) / 2, 0); col.push(c1.r, c1.g, c1.b);
  for (let j = 0; j < nv; j++) idx.push(base, j + 1, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const h = new THREE.Mesh(g, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .35, side: THREE.DoubleSide}));
  // deck cap
  const s = new THREE.Shape();
  for (let i = 0; i <= nu; i++) { const u = i / nu, x = -L / 2 + u * L; i ? s.lineTo(x, hw(u)) : s.moveTo(x, hw(u)); }
  for (let i = nu; i >= 0; i--) { const u = i / nu; s.lineTo(-L / 2 + u * L, -hw(u)); }
  const dg = new THREE.ShapeGeometry(s); dg.rotateX(-Math.PI / 2); dg.translate(0, deck + .005, 0);
  const grp = new THREE.Group(); grp.add(h, new THREE.Mesh(dg, mats().deck)); return grp;
}

/* ---------- hull types: return sockets ---------- */
const TYPES = {
  speed(b, p1, p2) {
    b.add(hull(4.6, 1.9, .75, .38, p1.color));
    b.add(mesh(new THREE.BoxGeometry(.9, .3, 1.2), M.seat, -.55, .53, 0));
    const scr = mesh(new THREE.BoxGeometry(.06, .5, 1.3), M.glass, .35, .68, 0); scr.rotation.z = -.55; b.add(scr);
    for (const z of [1, -1]) b.add(mesh(new THREE.BoxGeometry(2.5, .08, .04), p2, -.3, .18, z * .96));
    return {deck: .38, bow: [2.05, .42], top: [-.35, .38], back: -2.3, flag: [-1.65, .38, .6], driver: [-.4, .93]};
  },
  cat(b, p1, p2) {
    for (const z of [1, -1]) { const h = hull(4.4, .75, .6, .3, p1.color); h.position.z = z * .9; b.add(h); }
    b.add(mesh(new THREE.BoxGeometry(3.2, .14, 2.3), M.wood, -.3, .42, 0));
    b.add(mesh(new THREE.BoxGeometry(.8, .3, 1), M.seat, -.6, .62, 0));
    for (const z of [1, -1]) b.add(mesh(new THREE.BoxGeometry(3.2, .1, .08), p2, -.3, .52, z * 1.15));
    return {deck: .49, bow: [1.6, .5], top: [-.3, .49], back: -2.0, flag: [-1.7, .49, .95], driver: [-.5, 1.02]};
  },
  jetski(b, p1, p2) {
    const h = hull(3, 1.1, .5, .3, p1.color); b.add(h);
    const seat = mesh(new THREE.CapsuleGeometry(.22, 1.1, 4, 8), p2, -.35, .5, 0); seat.rotation.z = Math.PI / 2; b.add(seat);
    b.add(mesh(new THREE.BoxGeometry(.5, .35, .7), p1, .55, .5, 0));
    const bar = mesh(new THREE.CylinderGeometry(.03, .03, .9, 6), M.dark, .45, .85, 0); bar.rotation.x = Math.PI / 2; b.add(bar);
    return {deck: .3, bow: [1.35, .35], top: [-.6, .55], back: -1.55, flag: [-1.25, .3, .4], driver: [-.15, 1.0]};
  },
  sail(b, p1, p2) {
    b.add(hull(4.4, 2.0, .95, .45, p1.color));
    b.add(mesh(new THREE.BoxGeometry(1.4, .55, 1.2), p2, -1.05, .72, 0));
    b.add(mesh(new THREE.BoxGeometry(1.42, .12, 1.22), M.white, -1.05, 1.02, 0));
    for (const z of [1, -1]) b.add(mesh(new THREE.BoxGeometry(.5, .2, .02), M.glass, -1.05, .8, z * .61));
    return {deck: .45, bow: [1.95, .5], top: [.4, .45], back: -2.2, flag: [-1.9, 1.08, 0], driver: [.4, 1.0]};
  },
  duck(b, p1, p2) {
    const body = mesh(new THREE.SphereGeometry(1, 24, 16), p1, 0, .25, 0); body.scale.set(2.1, .75, 1.3); b.add(body);
    const tail = mesh(new THREE.ConeGeometry(.45, .9, 12), p1, -2.05, .7, 0); tail.rotation.z = Math.PI / 2 + .6; b.add(tail);
    const neck = mesh(new THREE.CylinderGeometry(.45, .55, .9, 14), p1, 1.45, .9, 0); b.add(neck);
    const head = mesh(new THREE.SphereGeometry(.62, 20, 14), p1, 1.6, 1.55, 0); b.add(head);
    const beak = mesh(new THREE.ConeGeometry(.28, .7, 12), M.orange, 2.25, 1.45, 0); beak.rotation.z = -Math.PI / 2; beak.scale.z = .6; b.add(beak);
    for (const z of [1, -1]) { b.add(mesh(new THREE.SphereGeometry(.14, 10, 8), M.eye, 2.0, 1.72, z * .3)); b.add(mesh(new THREE.SphereGeometry(.07, 8, 6), M.pupil, 2.1, 1.74, z * .33)); }
    b.add(mesh(new THREE.TorusGeometry(.95, .08, 8, 30), p2, -.2, .92, 0)).rotation.x = Math.PI / 2;
    return {deck: .9, bow: [2.6, 1.2], top: [-.6, .95], back: -2.0, flag: [-1.6, .95, 0], driver: [-.3, 1.45], noBow: false};
  },
};

/* ---------- parts ---------- */
const BOW = {
  plain() { return null; },
  shark(p1, p2) {
    const g = new THREE.Group();
    const fin = mesh(new THREE.ConeGeometry(.35, .9, 3), new THREE.MeshStandardMaterial({color: '#7f8c99', roughness: .5}), -.3, .45, 0); fin.scale.z = .3; g.add(fin);
    for (let i = 0; i < 5; i++) for (const z of [1, -1]) { const t = mesh(new THREE.ConeGeometry(.06, .16, 4), M.white, -.15 - i * .13, -.08, z * (.18 + i * .07)); t.rotation.x = Math.PI; g.add(t); }
    for (const z of [1, -1]) g.add(mesh(new THREE.SphereGeometry(.08, 8, 6), M.pupil, -.55, .05, z * .42));
    return g;
  },
  dragon(p1, p2) {
    const g = new THREE.Group();
    const head = mesh(new THREE.BoxGeometry(.7, .45, .45), p2, .1, .35, 0); g.add(head);
    const snout = mesh(new THREE.BoxGeometry(.45, .25, .35), p2, .5, .27, 0); g.add(snout);
    for (const z of [1, -1]) {
      const horn = mesh(new THREE.ConeGeometry(.07, .45, 6), M.gold, -.1, .72, z * .15); horn.rotation.z = .6; g.add(horn);
      g.add(mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshStandardMaterial({color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: .6}), .3, .45, z * .2));
    }
    const neck = mesh(new THREE.CylinderGeometry(.15, .2, .6, 8), p2, -.2, .05, 0); neck.rotation.z = -.6; g.add(neck);
    return g;
  },
  ram() { const c = mesh(new THREE.ConeGeometry(.35, .9, 4), M.steel, .25, .05, 0); c.rotation.z = -Math.PI / 2; c.rotation.x = Math.PI / 4; return c; },
};
const TOP = {
  none() { return null; },
  sail(p1, p2) {
    const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.05, .06, 3.2, 8), M.steel, 0, 1.6, 0));
    const s = new THREE.Shape(); s.moveTo(.08, .35); s.lineTo(.08, 3.1); s.quadraticCurveTo(1.0, 1.4, 1.6, .35); s.lineTo(.08, .35);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshStandardMaterial({color: p2.color, side: THREE.DoubleSide, roughness: .8}));
    sail.rotation.y = Math.PI; sail.position.x = 0; g.add(sail); g.userData.sail = sail; return g;
  },
  canopy(p1, p2) {
    const g = new THREE.Group();
    for (const x of [-.7, .5]) for (const z of [-.6, .6]) g.add(mesh(new THREE.CylinderGeometry(.03, .03, 1.2, 6), M.steel, x, .6, z));
    const roof = mesh(new THREE.CylinderGeometry(.75, .75, 1.5, 16, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({color: p2.color, side: THREE.DoubleSide, roughness: .7}), -.1, 1.15, 0);
    roof.rotation.z = Math.PI / 2; roof.scale.set(1, 1, .4); g.add(roof); return g;
  },
  spoiler(p1, p2) {
    const g = new THREE.Group();
    for (const z of [-.5, .5]) g.add(mesh(new THREE.BoxGeometry(.08, .7, .08), M.dark, -1.4, .35, z));
    g.add(mesh(new THREE.BoxGeometry(.5, .06, 1.6), p2, -1.45, .72, 0)); return g;
  },
  umbrella(p1, p2) {
    const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.03, .03, 1.9, 6), M.white, 0, .95, 0));
    const u = mesh(new THREE.ConeGeometry(1.1, .45, 8, 1, true), new THREE.MeshStandardMaterial({color: p2.color, side: THREE.DoubleSide, roughness: .6}), 0, 1.95, 0); g.add(u);
    g.add(mesh(new THREE.SphereGeometry(.07, 8, 6), M.white, 0, 2.2, 0)); return g;
  },
};
function motor(p2, z = 0) {
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(.45, .7, .5), M.dark, 0, .1, z)); g.add(mesh(new THREE.BoxGeometry(.55, .25, .58), p2, 0, .52, z));
  return g;
}
const BACK = {
  motor(p1, p2) { return motor(p2); },
  twin(p1, p2) { const g = new THREE.Group(); g.add(motor(p2, .38), motor(p2, -.38)); return g; },
  fan(p1, p2, spin) {
    const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(.3, .9, .3), M.dark, .25, .45, 0));
    const ring = mesh(new THREE.TorusGeometry(.75, .05, 8, 28), M.steel, 0, 1.3, 0); ring.rotation.y = Math.PI / 2; g.add(ring);
    const blades = new THREE.Group(); blades.position.set(0, 1.3, 0);
    for (let i = 0; i < 3; i++) { const bl = mesh(new THREE.BoxGeometry(.04, .65, .16), p2, 0, .32, 0); const piv = new THREE.Group(); piv.rotation.x = i * Math.PI * 2 / 3; piv.add(bl); blades.add(piv); }
    g.add(blades); spin.push(blades); return g;
  },
};
const flagTex = {};
export function flagMesh(kind, c2) {
  const key = kind + c2;
  if (!flagTex[key]) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 80; const g = c.getContext('2d');
    g.fillStyle = c2; g.fillRect(0, 0, 128, 80); g.font = '58px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(FLAG_EMOJI[kind] || '⭐', 64, 44);
    flagTex[key] = new THREE.CanvasTexture(c); flagTex[key].colorSpace = THREE.SRGBColorSpace;
  }
  const geo = new THREE.PlaneGeometry(.75, .48, 6, 1); geo.translate(.375, 0, 0);
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({map: flagTex[key], side: THREE.DoubleSide, roughness: .8}));
}
const HAT = {
  helmet(p2) { return mesh(new THREE.SphereGeometry(.235, 14, 10, 0, Math.PI * 2, 0, Math.PI * .58), p2, 0, .02, 0); },
  cap(p2) { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(.22, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), p2, 0, .05, 0)); g.add(mesh(new THREE.BoxGeometry(.3, .03, .32), p2, .2, .06, 0)); return g; },
  pirate() { const g = new THREE.Group(); const br = mesh(new THREE.CylinderGeometry(.36, .36, .05, 3), M.black, 0, .12, 0); g.add(br); g.add(mesh(new THREE.CylinderGeometry(.16, .2, .22, 10), M.black, 0, .24, 0)); g.add(mesh(new THREE.SphereGeometry(.05, 8, 6), M.white, .16, .24, 0)); return g; },
  party(p2) { return mesh(new THREE.ConeGeometry(.16, .5, 12), p2, 0, .38, 0); },
  crown() { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.2, .2, .18, 8, 1, true), M.gold, 0, .2, 0)); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(mesh(new THREE.ConeGeometry(.04, .14, 4), M.gold, Math.cos(a) * .2, .35, Math.sin(a) * .2)); } return g; },
};

/** Build a boat from a garage config. Returns {root, body, wave(t,speed), setNight(on), cfg} */
export function makeBoat(cfg) {
  mats();
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const p1 = new THREE.MeshStandardMaterial({color: cfg.c1, roughness: .4});
  const p2 = new THREE.MeshStandardMaterial({color: cfg.c2, roughness: .45, emissive: '#000'});
  p1.color.set(cfg.c1); p2.color.set(cfg.c2);
  p1.userData.hex = cfg.c1;
  const spin = [];
  const S = (TYPES[cfg.type] || TYPES.speed)(body, p1, p2);
  const add = (o, x, y, z = 0) => { if (o) { o.position.x += x; o.position.y += y; o.position.z += z; body.add(o); } return o; };
  add(BOW[cfg.bow] && BOW[cfg.bow](p1, p2), S.bow[0], S.bow[1]);
  const top = add(TOP[cfg.top] && TOP[cfg.top]({color: cfg.c1}, {color: cfg.c2}), S.top[0], S.top[1]);
  add(BACK[cfg.back] && BACK[cfg.back](p1, p2, spin), S.back, cfg.type === 'duck' ? .35 : 0);
  // flag on a pole
  const pole = mesh(new THREE.CylinderGeometry(.025, .025, 1.4, 6), M.steel, S.flag[0], S.flag[1] + .7, S.flag[2]); body.add(pole);
  const flag = flagMesh(cfg.flag, cfg.c2); flag.position.set(S.flag[0], S.flag[1] + 1.16, S.flag[2]); flag.rotation.y = Math.PI; body.add(flag);
  // driver
  const drv = new THREE.Group(); drv.position.set(S.driver[0], S.driver[1], 0); body.add(drv);
  drv.add(mesh(new THREE.CapsuleGeometry(.24, .35, 4, 8), p1, 0, 0, 0));
  drv.add(mesh(new THREE.SphereGeometry(.2, 14, 10), M.skin, 0, .5, 0));
  for (const z of [1, -1]) drv.add(mesh(new THREE.SphereGeometry(.035, 6, 5), M.pupil, .17, .55, z * .07));
  const hat = (HAT[cfg.hat] || HAT.helmet)(p2); hat.position.y += .5; drv.add(hat);
  const fp = flag.geometry.attributes.position, base = fp.array.slice();
  const waterGroup = new THREE.Group(); root.add(waterGroup);
  const wq = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadMat = new THREE.MeshBasicMaterial({map: boatShadowTexture(), transparent: true, depthWrite: false, opacity: .88});
  const shadow = new THREE.Mesh(wq, shadMat);
  shadow.scale.set(BOAT_LEN * 1.1, 1, 2.2); shadow.position.y = .03; shadow.renderOrder = 1; waterGroup.add(shadow);
  const collarMat = new THREE.MeshBasicMaterial({map: waterlineFoamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5});
  const collar = new THREE.Mesh(wq, collarMat);
  collar.scale.set(BOAT_LEN * 1.25, 1, 2.5); collar.position.y = .042; collar.renderOrder = 2; waterGroup.add(collar);
  const headMat = new THREE.MeshBasicMaterial({map: headlightTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .72});
  const headlight = new THREE.Mesh(wq, headMat);
  headlight.scale.set(5.2, 1, 3.2); headlight.position.set(BOAT_LEN * .82, .045, 0); headlight.renderOrder = 2; headlight.visible = false; waterGroup.add(headlight);
  const setTheme = name => {
    const on = name === 'night';
    p2.emissive.set(on ? cfg.c2 : '#000'); p2.emissiveIntensity = on ? .45 : 0;
    headlight.visible = on;
  };
  return {
    root, body, cfg, color: cfg.c1, tagY: 3.1,
    wave(t, speed) {
      for (let i = 0; i < fp.count; i++) { const x = base[i * 3]; fp.array[i * 3 + 2] = Math.sin(t * (6 + speed * 2) + x * 7) * .08 * x * (1 + speed * .3); }
      fp.needsUpdate = true;
      for (const s of spin) s.rotation.x += .25 + speed * .05;
      if (top && top.userData.sail) top.userData.sail.rotation.y = Math.PI + Math.sin(t * .8) * .08;
      collarMat.opacity = Math.min(.82, .38 + speed * .04);
    },
    setTheme,
    setNight(on) { setTheme(on ? 'night' : 'day'); },
    setWaterY(wy, bobNorm = 0) {
      waterGroup.position.y = wy;
      const sh = Math.max(.72, 1 - bobNorm * .22);
      shadow.scale.set(BOAT_LEN * 1.1 * sh, 1, 2.2 * sh);
      shadMat.opacity = Math.max(.45, .88 - bobNorm * .35);
    },
    setQuality() {},
  };
}
