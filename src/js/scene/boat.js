/* ============================================================
   BOAT: High-craft Full 3D stylized boats built with Three.js.
   - 10 watertight 3D hulls (zero open tubes or deck slits) with rich PBR finishes:
     teak wood planks + bump, woven bamboo + bump, matte stitched fabric/leather,
     riveted brushed metal, tinted glass, navigation lights, gauges & rigging.
   - 15 prow-collared bow figureheads, 5 tops, 15 animated engines, 8 waving flags, 16 snug hats.
   Bow points to +X, origin = waterline. Looks only: every type races the same.
   ============================================================ */
import * as THREE from 'three';
import {FLAG_EMOJI} from '../core/garage.js';
import {
  boatShadowTexture, waterlineFoamTexture, headlightTexture,
  bambooWeaveTexture, bambooBumpTexture, teakDeckTexture, teakBumpTexture,
  metalRivetsBumpTexture, fabricBumpTexture,
} from './textures.js';
import {BLENDER_BOWS, BLENDER_BOATS, makeBlenderSlot} from './blender-parts.js';

export const BOAT_LEN = 4.6;

/* ---------- shared PBR materials (distinct wood / bamboo / matte fabric / brushed metal / clearcoat) ---------- */
const M = {};
function mats() {
  if (M.deck) return M;
  const fab = fabricBumpTexture(), riv = metalRivetsBumpTexture();
  Object.assign(M, {
    deck: new THREE.MeshStandardMaterial({map: teakDeckTexture(), bumpMap: teakBumpTexture(), bumpScale: .035, roughness: .74, metalness: .02}),
    bamboo: new THREE.MeshStandardMaterial({map: bambooWeaveTexture(), bumpMap: bambooBumpTexture(), bumpScale: .045, roughness: .84, metalness: .0, side: THREE.DoubleSide}),
    tar: new THREE.MeshStandardMaterial({color: '#191b20', bumpMap: fab, bumpScale: .02, roughness: .78, metalness: .04}),
    wood: new THREE.MeshStandardMaterial({color: '#8f5b2c', bumpMap: teakBumpTexture(), bumpScale: .02, roughness: .76, metalness: .02}),
    woodDark: new THREE.MeshStandardMaterial({color: '#4e2e14', roughness: .82, metalness: .02}),
    seat: new THREE.MeshStandardMaterial({color: '#222834', bumpMap: fab, bumpScale: .028, roughness: .86, metalness: .02}),
    rubber: new THREE.MeshStandardMaterial({color: '#1a1f28', bumpMap: fab, bumpScale: .02, roughness: .72, metalness: .05}),
    glass: new THREE.MeshPhysicalMaterial({color: '#1c4d73', roughness: .06, metalness: .15, clearcoat: 1, transparent: true, opacity: .72}),
    visorGold: new THREE.MeshStandardMaterial({color: '#ffcf38', roughness: .14, metalness: .9}),
    skin: new THREE.MeshStandardMaterial({color: '#f2c196', roughness: .72, metalness: .0}),
    cheek: new THREE.MeshStandardMaterial({color: '#f28b8b', roughness: .78}),
    dark: new THREE.MeshStandardMaterial({color: '#1f2530', bumpMap: riv, bumpScale: .015, roughness: .42, metalness: .65}),
    steel: new THREE.MeshStandardMaterial({color: '#cfd8e3', bumpMap: riv, bumpScale: .012, metalness: .86, roughness: .22}),
    white: new THREE.MeshStandardMaterial({color: '#f2f5f9', roughness: .42, metalness: .04}),
    cream: new THREE.MeshStandardMaterial({color: '#f7eedc', roughness: .52, metalness: .02}),
    gold: new THREE.MeshStandardMaterial({color: '#f7c42d', metalness: .85, roughness: .22}),
    brass: new THREE.MeshStandardMaterial({color: '#d99e2e', bumpMap: riv, bumpScale: .015, metalness: .82, roughness: .26}),
    black: new THREE.MeshStandardMaterial({color: '#16181e', roughness: .72, metalness: .08}),
    orange: new THREE.MeshStandardMaterial({color: '#f58014', roughness: .52}),
    red: new THREE.MeshStandardMaterial({color: '#e52b38', roughness: .42, metalness: .08}),
    navRed: new THREE.MeshStandardMaterial({color: '#ff2b3a', emissive: '#ff1a2a', emissiveIntensity: .7, roughness: .2}),
    navGreen: new THREE.MeshStandardMaterial({color: '#20e66b', emissive: '#14d45c', emissiveIntensity: .7, roughness: .2}),
    pink: new THREE.MeshStandardMaterial({color: '#f567ad', roughness: .5}),
    pinkSoft: new THREE.MeshStandardMaterial({color: '#fca8cf', roughness: .55}),
    green: new THREE.MeshStandardMaterial({color: '#25a84e', roughness: .55}),
    greenDark: new THREE.MeshStandardMaterial({color: '#186b32', roughness: .65}),
    cyan: new THREE.MeshStandardMaterial({color: '#29c7e6', roughness: .38, metalness: .12}),
    ice: new THREE.MeshPhysicalMaterial({color: '#8ee8ff', emissive: '#167fa3', emissiveIntensity: .3, roughness: .14, metalness: .15, clearcoat: .9, transparent: true, opacity: .92}),
    purple: new THREE.MeshStandardMaterial({color: '#7c3fed', bumpMap: fab, bumpScale: .02, roughness: .78}),
    sharkGrey: new THREE.MeshStandardMaterial({color: '#5a6e85', roughness: .52, metalness: .06}),
    tigerOrange: new THREE.MeshStandardMaterial({color: '#eb7d17', roughness: .62}),
    ivory: new THREE.MeshStandardMaterial({color: '#f5efdc', roughness: .42}),
    flame: new THREE.MeshBasicMaterial({color: '#ff9624'}),
    flameCore: new THREE.MeshBasicMaterial({color: '#fff4a8'}),
    blueFlame: new THREE.MeshBasicMaterial({color: '#36e2ff'}),
    ruby: new THREE.MeshStandardMaterial({color: '#f5203c', emissive: '#9c0018', emissiveIntensity: .45, roughness: .18, metalness: .25}),
    lampOn: new THREE.MeshBasicMaterial({color: '#fff2a0'}),
    gaugeFace: new THREE.MeshBasicMaterial({color: '#d8f6ff'}),
    eye: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: .18}),
    pupil: new THREE.MeshStandardMaterial({color: '#10131a', roughness: .15}),
  });
  return M;
}
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const rot = (o, rx = 0, ry = 0, rz = 0) => { o.rotation.set(rx, ry, rz); return o; };
const scl = (o, sx = 1, sy = 1, sz = 1) => { o.scale.set(sx, sy, sz); return o; };

/** Watertight V-hull with matching sheer-conforming teak deck, closed transom, boot stripe & 3D rub-rail molding! */
function hull(L, W, D, deck, paint, trimColor) {
  const nu = 28, nv = 14, pos = [], col = [], idx = [];
  const c1 = new THREE.Color(paint), c2 = new THREE.Color(trimColor || '#ffffff'), white = new THREE.Color('#eef3f8'), dark = new THREE.Color('#19202e');
  const hw = u => W / 2 * (u < .52 ? .88 + .12 * Math.sin(u / .52 * Math.PI * .5) : Math.pow(Math.max(.001, 1 - Math.pow((u - .52) / .48, 1.85)), .58));
  const ky = u => -D * (u < .58 ? 1 : 1 - Math.pow((u - .58) / .42, 1.65) * .85);
  const sheer = u => deck + (u > .5 ? Math.pow((u - .5) / .5, 1.5) * .16 : (.5 - u) * .04);

  for (let i = 0; i <= nu; i++) {
    const u = i / nu, x = -L / 2 + u * L, topY = sheer(u), w = hw(u);
    for (let j = 0; j <= nv; j++) {
      const s = -1 + 2 * j / nv, y = topY - (topY - ky(u)) * (1 - Math.pow(Math.abs(s), 2.65));
      pos.push(x, y, s * w);
      const c = y > topY - .07 ? dark : (y > topY - .16 && y < topY - .07) ? c2 : y > .06 ? c1 : (y > -.02 ? dark : white);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  // Solid watertight transom cap at stern (i = 0)
  const base = pos.length / 3; pos.push(-L / 2, sheer(0), 0); col.push(c1.r, c1.g, c1.b);
  for (let j = 0; j < nv; j++) idx.push(base, j + 1, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const h = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .34, metalness: .06, clearcoat: .72, clearcoatRoughness: .16, side: THREE.DoubleSide}));

  // Watertight teak deck conforming EXACTLY to the sheer(u) gunwale curve (zero gap or slit!)
  const dPos = [], dUv = [], dIdx = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, x = -L / 2 + u * L, w = hw(u), yEdge = sheer(u) - .012;
    const crown = .035 * Math.sin(u * Math.PI);
    dPos.push(x, yEdge, -w, x, yEdge + crown, 0, x, yEdge, w);
    dUv.push(u * 2.2, 0, u * 2.2, .5, u * 2.2, 1);
  }
  for (let i = 0; i < nu; i++) {
    const r = i * 3, r2 = (i + 1) * 3;
    dIdx.push(r, r2, r + 1, r2, r2 + 1, r + 1, r + 1, r2 + 1, r + 2, r2 + 1, r2 + 2, r + 2);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
  dg.setAttribute('uv', new THREE.Float32BufferAttribute(dUv, 2));
  dg.setIndex(dIdx); dg.computeVertexNormals();

  const grp = new THREE.Group();
  grp.add(h, new THREE.Mesh(dg, mats().deck));

  // Crisp 3D dark-rubber + chrome gunwale rub-rail molding around both sides
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new THREE.Vector3(-L / 2 + u * L, sheer(u), side * (hw(u) + .018))); }
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .042, 6, false), M.rubber);
    grp.add(rail);
  }
  return grp;
}

/** Smooth closed tapered banana loft (ZERO hollow ends!) with realistic 6-sided banana peel ridges. */
function closedBananaLoft(pMat) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.32, .86, 0),
    new THREE.Vector3(-1.35, .36, 0),
    new THREE.Vector3(0, .28, 0),
    new THREE.Vector3(1.42, .38, 0),
    new THREE.Vector3(2.44, 1.06, 0),
  ]);
  const nu = 36, nv = 18;
  const frames = curve.computeFrenetFrames(nu, false);
  const pos = [], uv = [], idx = [];
  const radAt = u => {
    const endFade = Math.sin(Math.pow(u, .88) * Math.PI);
    return .11 + .4 * Math.pow(Math.max(0, endFade), .52);
  };
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, pt = curve.getPointAt(u), N = frames.normals[i], B = frames.binormals[i], r0 = radAt(u);
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * Math.PI * 2;
      // Subtle 6-ridge banana contour
      const r = r0 * (1 + .035 * Math.cos(a * 6));
      const cx = Math.cos(a) * r, cy = Math.sin(a) * r;
      pos.push(pt.x + N.x * cx + B.x * cy, pt.y + N.y * cx + B.y * cy, pt.z + N.z * cx + B.z * cy);
      uv.push(u * 3, j / nv);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  // Solid closed end-caps at u = 0 and u = 1
  const p0 = curve.getPointAt(0), p1 = curve.getPointAt(1);
  const c0 = pos.length / 3; pos.push(p0.x, p0.y, p0.z); uv.push(0, .5);
  const c1 = pos.length / 3; pos.push(p1.x, p1.y, p1.z); uv.push(1, .5);
  for (let j = 0; j < nv; j++) {
    idx.push(c0, j, j + 1);
    const last = nu * (nv + 1);
    idx.push(c1, last + j + 1, last + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, pMat);
}

/** Smooth continuous watertight 3D shark body loft from pointed snout to tail peduncle (zero seam!). */
function closedSharkLoft(c1Hex) {
  const nu = 28, nv = 20, pos = [], col = [], idx = [];
  const topC = new THREE.Color(c1Hex), midC = new THREE.Color(c1Hex).lerp(new THREE.Color('#eef4f9'), .25), bellyC = new THREE.Color('#f4f7fb');
  // x from -1.95 (tail base) to +2.55 (snout tip)
  const profW = u => Math.pow(Math.sin(Math.pow(u, .82) * Math.PI), .68) * .96;
  const profH = u => Math.pow(Math.sin(Math.pow(u, .78) * Math.PI), .72) * .76;
  const cyAt = u => .44 + (u > .65 ? (u - .65) * .32 : 0) - (u < .25 ? (.25 - u) * .15 : 0);
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, x = -1.95 + u * 4.5, w = profW(u), h = profH(u), cy = cyAt(u);
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * Math.PI * 2;
      const py = Math.sin(a) * h, pz = Math.cos(a) * w;
      pos.push(x, cy + py, pz);
      const c = Math.sin(a) > .05 ? topC : Math.sin(a) > -.22 ? midC : bellyC;
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .48, metalness: .06}));
}

/** Cute expressive 3D cartoon eyes pair facing +X */
function addEyes(parent, x, y, zGap, r = .11) {
  for (const s of [1, -1]) {
    parent.add(mesh(new THREE.SphereGeometry(r, 12, 10), M.eye, x, y, s * zGap));
    parent.add(mesh(new THREE.SphereGeometry(r * .56, 10, 8), M.pupil, x + r * .62, y + r * .04, s * (zGap + r * .12)));
    parent.add(mesh(new THREE.SphereGeometry(r * .22, 6, 6), M.white, x + r * .88, y + r * .28, s * (zGap + r * .2)));
  }
}

/** Small marine navigation lights (red port -Z, green starboard +Z) + chrome cleats */
function addNavLights(parent, x, y, zGap) {
  parent.add(mesh(new THREE.SphereGeometry(.055, 8, 6), M.navGreen, x, y, zGap));
  parent.add(mesh(new THREE.SphereGeometry(.055, 8, 6), M.navRed, x, y, -zGap));
}

/* ============================================================
   10 WATERPROOF, HIGH-DETAIL 3D HULL TYPES
   ============================================================ */
const TYPES = {
  speed(b, p1, p2) {
    b.add(hull(4.75, 1.98, .76, .38, p1.color, p2.color));
    // Sculpted rear engine hatch with louvered vents + swim step
    b.add(scl(mesh(new THREE.CylinderGeometry(.56, .74, 1.18, 16), p1, -1.52, .52, 0), 1.15, .52, 1.12));
    for (const z of [-.52, .52]) {
      for (let v = 0; v < 3; v++) b.add(mesh(new THREE.BoxGeometry(.06, .16, .16), M.dark, -1.35 - v * .16, .58, z));
    }
    b.add(mesh(new THREE.BoxGeometry(.34, .1, 1.52), M.deck, -2.26, .24, 0));
    // Cockpit rim + padded racing bucket seat with side bolsters + dashboard with 3 gauges
    b.add(mesh(new THREE.BoxGeometry(1.36, .22, 1.42), M.rubber, -.42, .44, 0));
    b.add(mesh(new THREE.BoxGeometry(.74, .42, 1.14), M.seat, -.66, .6, 0));
    for (const z of [-.54, .54]) b.add(mesh(new THREE.BoxGeometry(.65, .36, .14), p2, -.62, .62, z));
    b.add(mesh(new THREE.BoxGeometry(.32, .34, 1.24), M.dark, .16, .56, 0));
    for (const gz of [-.24, 0, .24]) {
      b.add(rot(mesh(new THREE.CylinderGeometry(.065, .065, .04, 12), M.steel, -.01, .64, gz), 0, 0, Math.PI / 2));
      b.add(rot(mesh(new THREE.CylinderGeometry(.05, .05, .045, 12), M.gaugeFace, -.02, .64, gz), 0, 0, Math.PI / 2));
    }
    // Wraparound tinted sport windshield + chrome frame & center mullion
    const ws = new THREE.Group(); ws.position.set(.28, .48, 0);
    const glass = mesh(new THREE.CylinderGeometry(.68, .76, .52, 18, 1, true, -Math.PI * .45, Math.PI * .9), M.glass, 0, .2, 0);
    glass.rotation.y = Math.PI / 2; glass.rotation.z = .38; ws.add(glass);
    const rim = mesh(new THREE.TorusGeometry(.69, .038, 8, 22, Math.PI * .92), M.steel, -.08, .43, 0);
    rim.rotation.set(Math.PI / 2, .38, -Math.PI * .46); ws.add(rim);
    b.add(ws);
    // Steering column + spoked wheel
    b.add(rot(mesh(new THREE.CylinderGeometry(.032, .032, .36, 8), M.steel, .04, .65, 0), 0, 0, -.5));
    b.add(rot(mesh(new THREE.TorusGeometry(.16, .028, 8, 16), M.dark, -.05, .73, 0), 0, Math.PI / 2, -.5));
    // Foredeck racing stripe, bow cleats & red/green navigation lights
    b.add(mesh(new THREE.BoxGeometry(1.38, .028, .28), p2, 1.16, .47, 0));
    b.add(mesh(new THREE.BoxGeometry(.22, .07, .07), M.steel, 2.02, .57, 0));
    addNavLights(b, 1.72, .56, .52);
    return {deck: .38, bow: {x: 2.26, y: .52, pitch: .16, scale: 1, collar: true}, top: [-.35, .44], back: {x: -2.38, y: .12}, flag: [-1.88, .58, .58], driver: [-.46, .92]};
  },

  cat(b, p1, p2) {
    for (const z of [1, -1]) {
      const h = hull(4.65, .8, .62, .32, p1.color, p2.color); h.position.z = z * .94; b.add(h);
      // Rubber bow bumper caps on both pontoons
      b.add(mesh(new THREE.SphereGeometry(.18, 10, 8), M.rubber, 2.28, .44, z * .94));
    }
    // Cross-deck & structural aluminum bridge beams
    b.add(mesh(new THREE.BoxGeometry(3.38, .16, 2.3), M.deck, -.18, .45, 0));
    b.add(rot(mesh(new THREE.CylinderGeometry(.13, .14, 1.92, 12), M.steel, 1.62, .46, 0), Math.PI / 2, 0, 0));
    b.add(mesh(new THREE.BoxGeometry(.74, .18, .52), p1, 1.72, .49, 0));
    // Aerodynamic center pod + matte seat + dashboard + tinted visor + chrome safety rails
    b.add(scl(mesh(new THREE.SphereGeometry(.74, 20, 14), p2, -.15, .58, 0), 1.56, .48, .88));
    b.add(rot(mesh(new THREE.BoxGeometry(.08, .44, 1.04), M.glass, .42, .76, 0), 0, 0, -.58));
    b.add(mesh(new THREE.BoxGeometry(.74, .34, .98), M.seat, -.55, .69, 0));
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.CylinderGeometry(.034, .034, 2.86, 8), M.steel, -.2, .72, z * 1.08), 0, 0, Math.PI / 2));
      for (const x of [-1.45, -.2, 1.05]) b.add(mesh(new THREE.CylinderGeometry(.028, .028, .26, 6), M.steel, x, .58, z * 1.08));
    }
    addNavLights(b, 1.55, .58, 1.08);
    return {deck: .5, bow: {x: 2.04, y: .52, pitch: .12, scale: 1, collar: true}, top: [-.3, .54], back: {x: -2.08, y: .22}, flag: [-1.72, .56, .98], driver: [-.42, 1.02]};
  },

  jetski(b, p1, p2) {
    b.add(hull(3.45, 1.26, .52, .3, p1.color, p2.color));
    // Ribbed non-slip matte footwells + contoured 2-piece saddle with bolster
    for (const z of [1, -1]) {
      b.add(mesh(new THREE.BoxGeometry(1.72, .05, .26), M.rubber, -.35, .33, z * .42));
      b.add(mesh(new THREE.BoxGeometry(.42, .12, .06), M.dark, .48, .44, z * .58));
    }
    b.add(rot(mesh(new THREE.CapsuleGeometry(.25, 1.15, 8, 14), M.seat, -.44, .52, 0), 0, 0, Math.PI / 2));
    b.add(mesh(new THREE.BoxGeometry(.32, .18, .46), p2, -.92, .64, 0));
    const hood = scl(mesh(new THREE.ConeGeometry(.46, 1.08, 14), p1, .58, .58, 0), 1, .68, .88);
    hood.rotation.z = -Math.PI / 2 + .25; b.add(hood);
    b.add(rot(mesh(new THREE.BoxGeometry(.07, .3, .58), M.glass, .72, .78, 0), 0, 0, -.5));
    // Handlebars, digital dash display & rubber grips
    b.add(rot(mesh(new THREE.CylinderGeometry(.038, .042, .38, 8), M.steel, .38, .76, 0), 0, 0, -.32));
    b.add(rot(mesh(new THREE.BoxGeometry(.18, .12, .22), M.dark, .36, .92, 0), 0, 0, -.4));
    b.add(rot(mesh(new THREE.BoxGeometry(.14, .09, .18), M.gaugeFace, .32, .93, 0), 0, 0, -.4));
    b.add(rot(mesh(new THREE.CylinderGeometry(.03, .03, .88, 8), M.steel, .28, .9, 0), Math.PI / 2, 0, 0));
    for (const z of [1, -1]) b.add(rot(mesh(new THREE.CylinderGeometry(.046, .046, .22, 8), M.rubber, .28, .9, z * .4), Math.PI / 2, 0, 0));
    return {deck: .32, bow: {x: 1.7, y: .46, pitch: .18, scale: .88, collar: true}, top: [-.65, .56], back: {x: -1.74, y: .08}, flag: [-1.38, .38, .44], driver: [-.22, .98]};
  },

  sail(b, p1, p2, spin, sway, cfg) {
    b.add(hull(4.8, 2.04, .96, .46, p1.color, p2.color));
    // Watertight beveled yacht cabin house (ExtrudeGeometry — zero corner gaps!)
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.15, 0); cabShape.lineTo(.42, 0); cabShape.lineTo(.15, .44); cabShape.lineTo(-1.05, .44); cabShape.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, {depth: 1.12, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 3});
    cabGeo.translate(0, .44, -.56);
    b.add(new THREE.Mesh(cabGeo, M.white));
    // Cabin roof accent trim + teak grab handrails + companionway hatch + brass portholes
    b.add(mesh(new THREE.BoxGeometry(1.12, .05, .96), p2, -.45, .94, 0));
    b.add(mesh(new THREE.BoxGeometry(.08, .36, .46), M.woodDark, -1.18, .66, 0));
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.CylinderGeometry(.024, .024, .92, 6), M.wood, -.45, 1.0, z * .42), 0, 0, Math.PI / 2));
      for (const x of [-.82, -.22]) {
        b.add(rot(mesh(new THREE.CylinderGeometry(.11, .11, .06, 14), M.brass, x, .7, z * .6), Math.PI / 2, 0, 0));
        b.add(rot(mesh(new THREE.CylinderGeometry(.078, .078, .07, 14), M.glass, x, .7, z * .6), Math.PI / 2, 0, 0));
      }
      // Aft cockpit teak bench seats + chrome winch drums
      b.add(mesh(new THREE.BoxGeometry(.85, .14, .28), M.deck, -1.58, .58, z * .62));
      b.add(mesh(new THREE.CylinderGeometry(.07, .08, .14, 10), M.steel, -1.2, .68, z * .78));
    }
    // Bowsprit + chrome bow pulpit rail + yacht wheel in aft cockpit
    b.add(rot(mesh(new THREE.CylinderGeometry(.048, .068, .88, 10), M.wood, 2.38, .62, 0), 0, 0, -Math.PI / 2 + .12));
    b.add(rot(mesh(new THREE.TorusGeometry(.22, .026, 8, 16), M.woodDark, -1.35, .8, 0), 0, Math.PI / 2, 0));
    addNavLights(b, 1.85, .62, .48);
    if (!cfg || cfg.top === 'none') {
      const rig = TOP.sail(p1, p2);
      rig.position.set(.38, .5, 0);
      b.add(rig);
      b.userData.autoSail = rig;
    }
    return {deck: .46, bow: {x: 2.34, y: .6, pitch: .16, scale: .96, collar: true}, top: [.38, .5], back: {x: -2.38, y: .14}, flag: [-2.08, .6, .52], driver: [-1.52, .94]};
  },

  duck(b, p1, p2) {
    // Satin-painted rubber duck (less plastic harshness!) + layered wings + cockpit wheel + rope life-ring
    const duckMat = new THREE.MeshStandardMaterial({color: p1.color, roughness: .54, metalness: .02});
    b.add(scl(mesh(new THREE.SphereGeometry(1.06, 28, 22), duckMat, -.08, .34, 0), 2.02, .82, 1.28));
    b.add(rot(mesh(new THREE.ConeGeometry(.44, .95, 14), duckMat, -2.02, .78, 0), 0, 0, Math.PI / 2 + .62));
    for (const z of [1, -1]) {
      const wing = scl(mesh(new THREE.SphereGeometry(.64, 18, 14), duckMat, -.22, .56, z * 1.18), 1.38, .52, .26);
      wing.rotation.set(z * .18, z * -.12, .15); b.add(wing);
      b.add(scl(mesh(new THREE.SphereGeometry(.42, 14, 10), p2, -.55, .58, z * 1.26), 1.12, .36, .18));
    }
    b.add(rot(mesh(new THREE.CylinderGeometry(.46, .58, .88, 18), duckMat, 1.35, .94, 0), 0, 0, -.18));
    b.add(mesh(new THREE.SphereGeometry(.66, 24, 18), duckMat, 1.54, 1.58, 0));
    b.add(scl(mesh(new THREE.SphereGeometry(.36, 16, 12), M.orange, 2.18, 1.5, 0), 1.32, .48, .92));
    b.add(scl(mesh(new THREE.SphereGeometry(.28, 14, 10), M.orange, 2.08, 1.38, 0), 1.15, .32, .78));
    addEyes(b, 1.96, 1.74, .34, .14);
    for (const z of [1, -1]) b.add(scl(mesh(new THREE.SphereGeometry(.1, 10, 8), M.cheek, 1.98, 1.56, z * .46), .6, .6, 1));
    // Life-ring cockpit collar with 4 white rope lashing bands + steering wheel
    b.add(rot(mesh(new THREE.TorusGeometry(.98, .12, 12, 32), p2, -.28, .88, 0), Math.PI / 2, 0, 0));
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + .4;
      b.add(rot(mesh(new THREE.TorusGeometry(.128, .022, 6, 12), M.white, -.28 + Math.cos(a) * .98, .88, Math.sin(a) * .98), 0, -a, 0));
    }
    b.add(mesh(new THREE.CylinderGeometry(.88, .88, .1, 20), M.seat, -.28, .82, 0));
    b.add(rot(mesh(new THREE.TorusGeometry(.15, .025, 8, 14), M.dark, .22, 1.15, 0), 0, Math.PI / 2, -.4));
    return {deck: .92, bow: {x: 1.88, y: .62, pitch: .08, scale: .74, collar: true}, top: [-.75, .95], back: {x: -2.08, y: .32}, flag: [-1.72, .96, .55], driver: [-.36, 1.36]};
  },

  unicorn(b, p1, p2) {
    // Sculpted fairground carousel unicorn boat with closed saddle, reins, stirrups & golden scrollwork!
    b.add(scl(mesh(new THREE.CylinderGeometry(1.4, 1.26, .46, 28), p2, -.05, .16, 0), 1.72, 1, .96));
    b.add(scl(rot(mesh(new THREE.TorusGeometry(1.38, .08, 10, 36), M.gold, -.05, .37, 0), Math.PI / 2, 0, 0), 1.72, .96, 1));
    b.add(scl(mesh(new THREE.CylinderGeometry(1.26, 1.26, .06, 24), M.deck, -.05, .38, 0), 1.66, 1, .9));
    // Solid horizontal carousel horse body (closed capsule)
    b.add(rot(scl(mesh(new THREE.CapsuleGeometry(.58, 1.56, 12, 20), M.cream, -.12, .78, 0), 1, .88, .86), 0, 0, Math.PI / 2));
    // Solid closed sculpted carousel saddle & saddlecloth with gold trim & stirrups
    b.add(scl(mesh(new THREE.SphereGeometry(.66, 18, 14), p1, -.28, .84, 0), 1.18, .66, .92));
    b.add(mesh(new THREE.BoxGeometry(.82, .12, .96), M.gold, -.28, 1.14, 0));
    b.add(mesh(new THREE.BoxGeometry(.72, .14, .88), M.seat, -.28, 1.2, 0));
    b.add(rot(mesh(new THREE.TorusGeometry(.56, .055, 8, 20), M.gold, .66, .88, 0), 0, Math.PI / 2, -.35));
    // Leaping tucked carousel legs + golden hooves
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.CapsuleGeometry(.13, .66, 6, 10), M.cream, .95, .56, z * .44), 0, 0, -.85));
      b.add(rot(mesh(new THREE.CylinderGeometry(.11, .13, .16, 10), M.gold, 1.32, .38, z * .44), 0, 0, -.85));
      b.add(rot(mesh(new THREE.CapsuleGeometry(.14, .66, 6, 10), M.cream, -1.18, .54, z * .44), 0, 0, .82));
      b.add(rot(mesh(new THREE.CylinderGeometry(.11, .13, .16, 10), M.gold, -1.52, .36, z * .44), 0, 0, .82));
      // Golden carousel reins connecting bridle to rider
      const rein = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(1.78, 1.72, z * .22), new THREE.Vector3(.95, 1.48, z * .34), new THREE.Vector3(.08, 1.44, z * .18)
      ), 10, .022, 6, false), M.gold);
      b.add(rein);
    }
    // Arched neck + noble head + golden bridle + spiral golden horn
    b.add(rot(mesh(new THREE.CylinderGeometry(.34, .5, 1.18, 18), M.cream, 1.06, 1.34, 0), 0, 0, -.36));
    const head = new THREE.Group(); head.position.set(1.42, 1.92, 0); head.rotation.z = -.18; b.add(head);
    head.add(scl(mesh(new THREE.SphereGeometry(.38, 18, 14), M.cream, 0, 0, 0), 1.15, .95, .86));
    head.add(rot(scl(mesh(new THREE.CylinderGeometry(.2, .29, .62, 14), M.cream, .42, -.12, 0), 1, .86, .82), 0, 0, -Math.PI / 2 + .22));
    head.add(rot(mesh(new THREE.TorusGeometry(.23, .03, 8, 16), M.gold, .5, -.14, 0), 0, Math.PI / 2, 0));
    head.add(rot(mesh(new THREE.TorusGeometry(.35, .03, 8, 18), M.gold, .05, -.02, 0), 0, Math.PI / 2, .3));
    for (const z of [1, -1]) {
      head.add(rot(mesh(new THREE.ConeGeometry(.1, .3, 8), M.cream, -.14, .36, z * .2), z * -.25, 0, .2));
      head.add(scl(mesh(new THREE.SphereGeometry(.07, 8, 6), M.pinkSoft, .68, -.12, z * .12), .6, .6, 1));
    }
    addEyes(head, .24, .1, .27, .1);
    const horn = new THREE.Group(); horn.position.set(.24, .32, 0); horn.rotation.z = -.68; head.add(horn);
    horn.add(mesh(new THREE.ConeGeometry(.11, .92, 14), M.gold, 0, .46, 0));
    for (let i = 0; i < 6; i++) horn.add(rot(mesh(new THREE.TorusGeometry(.105 * (1 - i / 6.5), .022, 6, 14), M.ivory, 0, .1 + i * .12, 0), Math.PI / 2 + .22, 0, 0));
    const maneMats = [p1, p2, M.pink, M.cyan, M.gold];
    for (let i = 0; i < 6; i++) {
      const lock = scl(mesh(new THREE.ConeGeometry(.16, .52, 10), maneMats[i % maneMats.length], .74 + i * .1, 1.15 + i * .15, (i % 2 ? 1 : -1) * .06), .7, 1, .45);
      lock.rotation.set(0, 0, .95); b.add(lock);
    }
    for (let i = 0; i < 4; i++) {
      const tl = scl(mesh(new THREE.ConeGeometry(.18, .95, 10), maneMats[i % maneMats.length], -1.62 - i * .14, .88 - i * .08, (i - 1.5) * .08), 1, 1, .55);
      tl.rotation.z = Math.PI / 2 + .45 + i * .1; b.add(tl);
    }
    // Twisted brass carousel pole
    b.add(mesh(new THREE.CylinderGeometry(.05, .05, 2.38, 14), M.brass, .36, 1.38, 0));
    b.add(mesh(new THREE.SphereGeometry(.115, 12, 10), M.gold, .36, 2.6, 0));
    for (let i = 0; i < 7; i++) b.add(rot(mesh(new THREE.TorusGeometry(.064, .016, 6, 12), M.gold, .36, .55 + i * .28, 0), Math.PI / 2 + .3, 0, 0));
    return {deck: 1.02, bow: {x: 2.26, y: .42, pitch: .1, scale: .74, collar: true}, top: [-.85, 1.05], back: {x: -2.35, y: .22}, flag: [-1.85, .5, .75], driver: [-.28, 1.38]};
  },

  shark(b, p1, p2, spin, sway) {
    // Seamless watertight lofted shark torso + fierce jaws + riveted saddle harness + animated tail!
    b.add(closedSharkLoft(p1.color));
    const sharkMat = new THREE.MeshStandardMaterial({color: p1.color, roughness: .48, metalness: .06});
    const mouth = scl(mesh(new THREE.SphereGeometry(.46, 14, 10), M.ruby, 1.92, .34, 0), 1.28, .36, .74);
    b.add(mouth);
    for (let i = 0; i < 6; i++) {
      const tx = 1.66 + i * .12, tz = .34 - i * .042;
      for (const z of [1, -1]) {
        b.add(rot(mesh(new THREE.ConeGeometry(.044, .14, 5), M.white, tx, .44, z * tz), Math.PI, 0, 0));
        b.add(mesh(new THREE.ConeGeometry(.038, .11, 5), M.white, tx, .24, z * (tz * .9)));
      }
    }
    addEyes(b, 1.64, .74, .54, .12);
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.BoxGeometry(.34, .06, .12), sharkMat, 1.68, .86, z * .56), z * .28, 0, -.25));
      for (let g = 0; g < 3; g++) b.add(rot(mesh(new THREE.BoxGeometry(.035, .3, .05), M.dark, .85 - g * .16, .48, z * .88), 0, z * .18, .2));
      const pec = scl(mesh(new THREE.ConeGeometry(.42, 1.28, 10), sharkMat, .35, .2, z * 1.12), .68, 1, .18);
      pec.rotation.set(z * 1.35, 0, -.45); b.add(pec);
    }
    // Tall dorsal fin + closed contoured leather saddle + steel harness & handlebars
    const dorsal = scl(mesh(new THREE.ConeGeometry(.48, 1.18, 10), sharkMat, .32, 1.32, 0), 1.15, 1, .22);
    dorsal.rotation.z = .28; b.add(dorsal);
    b.add(rot(mesh(new THREE.TorusGeometry(.8, .058, 10, 24), M.steel, -.28, .48, 0), 0, Math.PI / 2, 0));
    b.add(scl(mesh(new THREE.SphereGeometry(.56, 16, 12), M.seat, -.38, .92, 0), 1.25, .48, .85));
    b.add(rot(mesh(new THREE.CylinderGeometry(.032, .032, .82, 8), M.steel, .14, 1.16, 0), Math.PI / 2, 0, 0));
    for (const z of [1, -1]) b.add(rot(mesh(new THREE.CylinderGeometry(.045, .045, .18, 8), M.rubber, .14, 1.16, z * .38), Math.PI / 2, 0, 0));
    // Animated crescent tail fin
    const tailPiv = new THREE.Group(); tailPiv.position.set(-1.82, .42, 0); b.add(tailPiv);
    tailPiv.add(rot(scl(mesh(new THREE.ConeGeometry(.38, .88, 12), sharkMat, -.35, 0, 0), 1, .8, .55), 0, 0, Math.PI / 2));
    const upperFluke = scl(mesh(new THREE.ConeGeometry(.35, 1.28, 10), sharkMat, -.92, .5, 0), 1, 1, .2); upperFluke.rotation.z = .68; tailPiv.add(upperFluke);
    const lowerFluke = scl(mesh(new THREE.ConeGeometry(.27, .86, 10), sharkMat, -.86, -.28, 0), 1, 1, .2); lowerFluke.rotation.z = 2.35; tailPiv.add(lowerFluke);
    sway.push({obj: tailPiv, amp: .28, freq: 7});
    return {deck: .94, bow: {x: 2.34, y: .82, pitch: .18, scale: .72, collar: true}, top: [-.92, .9], back: {x: -2.25, y: .16}, flag: [-1.45, .9, .58], driver: [-.36, 1.28]};
  },

  banana(b, p1, p2) {
    // 100% CLOSED watertight tapered banana hull (ZERO hollow end holes!) + rubber inflatable finish + solid seats!
    const bananaMat = new THREE.MeshStandardMaterial({color: p1.color, bumpMap: fabricBumpTexture(), bumpScale: .012, roughness: .58, metalness: .02});
    b.add(closedBananaLoft(bananaMat));
    // Fitted dark-woody banana stem (front) & blossom cap (rear) covering the closed tapered tips seamlessly
    b.add(rot(mesh(new THREE.CylinderGeometry(.11, .22, .46, 12), M.woodDark, 2.58, 1.24, 0), 0, 0, -.72));
    b.add(rot(mesh(new THREE.SphereGeometry(.2, 12, 10), M.woodDark, -2.38, .9, 0), 0, 0, .85));
    // Twin inflatable side stabilizer pontoons with rubber nose-caps, valve discs & sturdy cross-mounts
    const sideMat = new THREE.MeshStandardMaterial({color: p2.color, bumpMap: fabricBumpTexture(), bumpScale: .012, roughness: .58, metalness: .02});
    for (const z of [1, -1]) {
      b.add(rot(mesh(new THREE.CapsuleGeometry(.23, 2.75, 10, 16), sideMat, -.05, .2, z * .88), 0, 0, Math.PI / 2));
      for (const ex of [-1.52, 1.42]) b.add(mesh(new THREE.SphereGeometry(.14, 10, 8), M.rubber, ex, .2, z * .88));
      for (const x of [-1.0, 0, .92]) {
        b.add(rot(mesh(new THREE.CylinderGeometry(.1, .1, .88, 10), M.rubber, x, .25, z * .45), Math.PI / 2, 0, 0));
      }
      // Air valve cap detail
      b.add(mesh(new THREE.CylinderGeometry(.06, .06, .05, 10), M.dark, -1.1, .43, z * .88));
    }
    // Solid closed rubber seat pads + stitched grab handles hugging the banana spine
    for (const [x, y] of [[-1.02, .68], [-.12, .66], [.78, .69]]) {
      b.add(scl(mesh(new THREE.CapsuleGeometry(.24, .38, 6, 12), M.seat, x, y, 0), 1.05, .42, 1.2));
      b.add(rot(mesh(new THREE.TorusGeometry(.16, .032, 8, 16, Math.PI), M.rubber, x + .34, y + .12, 0), 0, Math.PI / 2, 0));
    }
    return {deck: .78, bow: {x: 2.38, y: .94, pitch: .24, scale: .84, collar: true}, top: [-.85, .76], back: {x: -2.15, y: .2}, flag: [-1.62, .52, .88], driver: [-.15, 1.08]};
  },

  basket(b, p1, p2) {
    // Authentic thick-walled double-sided Vietnamese Thuyền Thúng (zero z-fighting, zero thin paper walls!)
    const pts = [];
    // Outer wall from bottom center -> rim -> inner wall back to inner floor center
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * .52;
      pts.push(new THREE.Vector2(Math.sin(a) * 1.68, -.36 + (1 - Math.cos(a)) * 1.08));
    }
    for (let i = 14; i >= 0; i--) {
      const a = (i / 14) * Math.PI * .52;
      pts.push(new THREE.Vector2(Math.sin(a) * 1.56, -.26 + (1 - Math.cos(a)) * 1.0));
    }
    b.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), M.bamboo));
    // Cleanly offset tarred waterproof lower outer shell & painted coastal trim stripe
    const tarPts = [];
    for (let i = 0; i <= 7; i++) { const a = (i / 14) * Math.PI * .52; tarPts.push(new THREE.Vector2(Math.sin(a) * 1.72, -.38 + (1 - Math.cos(a)) * 1.08)); }
    b.add(new THREE.Mesh(new THREE.LatheGeometry(tarPts, 36), M.tar));
    const paintPts = [];
    for (let i = 10; i <= 14; i++) { const a = (i / 14) * Math.PI * .52; paintPts.push(new THREE.Vector2(Math.sin(a) * 1.72, -.36 + (1 - Math.cos(a)) * 1.08)); }
    b.add(new THREE.Mesh(new THREE.LatheGeometry(paintPts, 36), p1));
    // Thick bound bamboo gunwale hoop (vành thúng cạp tre) with rattan lashing rings
    b.add(rot(mesh(new THREE.TorusGeometry(1.64, .125, 14, 40), M.wood, 0, .7, 0), Math.PI / 2, 0, 0));
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const lash = mesh(new THREE.TorusGeometry(.138, .025, 6, 12), p2, Math.cos(ang) * 1.64, .7, Math.sin(ang) * 1.64);
      lash.rotation.y = -ang; b.add(lash);
    }
    // Traditional painted lucky boat eyes at the bow (+X)
    for (const z of [1, -1]) {
      b.add(rot(scl(mesh(new THREE.SphereGeometry(.17, 12, 10), M.white, 1.62, .52, z * .46), .35, .75, 1.15), 0, z * -.28, 0));
      b.add(mesh(new THREE.SphereGeometry(.075, 8, 8), M.black, 1.68, .52, z * .47));
    }
    // Wooden cross-bench (ngáng gỗ) + wooden floorboard duckboards + bamboo oar with rope oarlock
    b.add(mesh(new THREE.BoxGeometry(.62, .09, 3.04), M.deck, -.12, .52, 0));
    for (const fz of [-.42, 0, .42]) b.add(mesh(new THREE.BoxGeometry(2.15, .05, .28), M.wood, 0, -.04, fz));
    const oar = new THREE.Group(); oar.position.set(.2, .85, 1.38); oar.rotation.set(.18, .12, -.14);
    oar.add(rot(mesh(new THREE.CylinderGeometry(.038, .038, 2.75, 10), M.wood, 0, 0, 0), 0, 0, Math.PI / 2));
    oar.add(mesh(new THREE.BoxGeometry(.82, .035, .26), p2, -1.48, 0, 0));
    b.add(oar);
    return {deck: .56, bow: {x: 1.82, y: .7, pitch: .12, scale: .9, collar: true}, top: [-.55, .56], back: {x: -1.82, y: .32}, flag: [-1.42, .74, .82], driver: [-.12, .98]};
  },

  sub(b, p1, p2, spin) {
    // Riveted steel cartoon submarine with smooth conning tower fairing, ladder rungs & shrouded brass prop!
    const subMat = new THREE.MeshStandardMaterial({color: p1.color, bumpMap: metalRivetsBumpTexture(), bumpScale: .028, roughness: .36, metalness: .38});
    b.add(rot(scl(mesh(new THREE.CapsuleGeometry(.88, 2.68, 14, 26), subMat, 0, .38, 0), 1, 1, .96), 0, 0, Math.PI / 2));
    for (const rx of [-.92, .92]) b.add(rot(mesh(new THREE.TorusGeometry(.87, .05, 8, 26), p2, rx, .38, 0), 0, Math.PI / 2, 0));
    // 3 Brass-rimmed glowing warm portholes per side + bow floodlights + dive planes
    for (const z of [1, -1]) {
      for (const x of [-.95, 0, .95]) {
        b.add(rot(mesh(new THREE.CylinderGeometry(.18, .19, .09, 16), M.brass, x, .46, z * .84), Math.PI / 2, 0, 0));
        b.add(rot(mesh(new THREE.CylinderGeometry(.13, .13, .11, 16), M.lampOn, x, .46, z * .84), Math.PI / 2, 0, 0));
      }
      b.add(rot(mesh(new THREE.CylinderGeometry(.12, .15, .18, 12), M.brass, 2.0, .48, z * .34), 0, 0, -Math.PI / 2));
      b.add(mesh(new THREE.SphereGeometry(.1, 10, 8), M.lampOn, 2.08, .48, z * .34));
      b.add(mesh(new THREE.BoxGeometry(.58, .07, .62), p2, 1.44, .38, z * .96));
    }
    // Conning tower with tapered fairing base + side ladder rungs + open hatch rim
    b.add(scl(mesh(new THREE.CylinderGeometry(.56, .76, .92, 20), subMat, -.08, 1.04, 0), 1.38, 1, .92));
    b.add(scl(rot(mesh(new THREE.TorusGeometry(.56, .08, 10, 24), p2, -.08, 1.5, 0), Math.PI / 2, 0, 0), 1.38, .92, 1));
    b.add(scl(mesh(new THREE.CylinderGeometry(.48, .48, .14, 18), M.dark, -.08, 1.46, 0), 1.28, 1, .84));
    for (let lr = 0; lr < 3; lr++) b.add(mesh(new THREE.BoxGeometry(.22, .03, .06), M.steel, -.08, .92 + lr * .22, .62));
    // Chrome periscope behind the hatch
    const peri = new THREE.Group(); peri.position.set(-.58, 1.5, -.22); b.add(peri);
    peri.add(mesh(new THREE.CylinderGeometry(.048, .052, .72, 12), M.steel, 0, .36, 0));
    peri.add(rot(mesh(new THREE.CylinderGeometry(.07, .058, .28, 12), M.steel, .11, .72, 0), 0, 0, -Math.PI / 2));
    peri.add(rot(mesh(new THREE.CylinderGeometry(.052, .052, .05, 12), M.cyan, .24, .72, 0), 0, 0, Math.PI / 2));
    // Stern cruciform rudders + protective brass propeller shroud + spinning 4-blade brass prop
    b.add(mesh(new THREE.BoxGeometry(.65, 1.36, .08), p2, -2.04, .42, 0));
    b.add(mesh(new THREE.BoxGeometry(.65, .08, 1.36), p2, -2.04, .38, 0));
    b.add(rot(mesh(new THREE.TorusGeometry(.44, .042, 8, 22), M.brass, -2.32, .38, 0), 0, Math.PI / 2, 0));
    const prop = new THREE.Group(); prop.position.set(-2.32, .38, 0);
    prop.add(rot(mesh(new THREE.ConeGeometry(.14, .28, 10), M.brass, -.08, 0, 0), 0, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      const piv = new THREE.Group(); piv.rotation.x = i * Math.PI / 2;
      piv.add(rot(scl(mesh(new THREE.SphereGeometry(.22, 10, 8), M.gold, 0, .22, 0), .24, 1.05, .55), .38, 0, 0));
      prop.add(piv);
    }
    b.add(prop); spin.push(prop);
    return {deck: 1.5, bow: {x: 2.24, y: .52, pitch: .08, scale: .88, collar: true}, top: [-.88, 1.05], back: {x: -2.38, y: .32}, flag: [-1.72, .95, 0], driver: [-.04, 1.5]};
  },
};

/* ============================================================
   PROW MOUNTING COLLAR + ALL 15 BOW FIGUREHEADS
   ============================================================ */
function makeProwCollar(p2) {
  const g = new THREE.Group();
  g.add(rot(scl(mesh(new THREE.CylinderGeometry(.24, .32, .38, 14), M.brass, -.12, 0, 0), 1, 1, .92), 0, 0, -Math.PI / 2));
  g.add(rot(mesh(new THREE.TorusGeometry(.24, .044, 8, 18), p2, .05, 0, 0), 0, Math.PI / 2, 0));
  return g;
}

const BOW = {
  plain() { return null; },
  shark() {
    const g = new THREE.Group();
    g.add(rot(scl(mesh(new THREE.ConeGeometry(.34, .95, 14), M.sharkGrey, .42, .04, 0), 1, .9, .88), 0, 0, -Math.PI / 2 + .08));
    g.add(rot(scl(mesh(new THREE.ConeGeometry(.26, .65, 12), M.white, .36, -.08, 0), 1, .7, .78), 0, 0, -Math.PI / 2));
    const fin = scl(mesh(new THREE.ConeGeometry(.2, .52, 6), M.sharkGrey, .1, .38, 0), 1.1, 1, .22); fin.rotation.z = .3; g.add(fin);
    for (let i = 0; i < 4; i++) for (const z of [1, -1]) g.add(rot(mesh(new THREE.ConeGeometry(.035, .11, 5), M.white, .32 + i * .11, -.02, z * (.18 - i * .03)), Math.PI, 0, 0));
    addEyes(g, .38, .15, .21, .065);
    return g;
  },
  dragon(p1, p2) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.CylinderGeometry(.22, .27, .58, 12), M.green, .14, .14, 0), 0, 0, -.68));
    g.add(rot(mesh(new THREE.CylinderGeometry(.16, .2, .54, 10), M.gold, .18, .1, 0), 0, 0, -.68));
    const head = new THREE.Group(); head.position.set(.38, .34, 0); g.add(head);
    head.add(scl(mesh(new THREE.SphereGeometry(.29, 14, 12), M.green, 0, .04, 0), 1.2, .95, .95));
    head.add(scl(mesh(new THREE.BoxGeometry(.48, .2, .34), M.green, .32, .02, 0), 1, 1, .92));
    head.add(rot(mesh(new THREE.BoxGeometry(.4, .11, .28), M.greenDark, .28, -.14, 0), 0, 0, -.18));
    head.add(mesh(new THREE.BoxGeometry(.34, .06, .22), M.ruby, .26, -.08, 0));
    for (const z of [1, -1]) {
      head.add(mesh(new THREE.SphereGeometry(.055, 8, 6), M.green, .52, .09, z * .1));
      head.add(rot(mesh(new THREE.ConeGeometry(.035, .13, 5), M.white, .46, -.06, z * .11), Math.PI, 0, 0));
      head.add(rot(mesh(new THREE.CylinderGeometry(.016, .006, .48, 6), M.gold, .48, .02, z * .24), z * .75, .35 * z, -.2));
      head.add(rot(mesh(new THREE.ConeGeometry(.055, .48, 8), M.gold, -.12, .34, z * .14), z * -.18, 0, .62));
      head.add(rot(mesh(new THREE.ConeGeometry(.032, .2, 6), M.gold, -.22, .36, z * .16), 0, 0, 1.1));
      head.add(mesh(new THREE.SphereGeometry(.068, 10, 8), M.gold, .16, .14, z * .22));
      head.add(mesh(new THREE.SphereGeometry(.042, 8, 6), M.pupil, .2, .14, z * .24));
      head.add(rot(mesh(new THREE.BoxGeometry(.22, .05, .08), M.gold, .16, .22, z * .21), z * .3, 0, -.2));
    }
    for (let i = 0; i < 4; i++) g.add(rot(mesh(new THREE.ConeGeometry(.055, .22, 6), p2, -.02 + i * .1, .26 + i * .11, 0), 0, 0, .65));
    return g;
  },
  ram() {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.ConeGeometry(.28, .82, 6), M.steel, .35, .02, 0), Math.PI / 4, 0, -Math.PI / 2));
    for (const z of [1, -1]) g.add(rot(mesh(new THREE.TorusGeometry(.19, .065, 8, 16, Math.PI * 1.45), M.gold, .14, .06, z * .2), 0, z * .2, -.4));
    return g;
  },
  unicorn(p1, p2) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.CylinderGeometry(.18, .24, .46, 12), M.cream, .12, .14, 0), 0, 0, -.55));
    g.add(scl(mesh(new THREE.SphereGeometry(.23, 14, 12), M.cream, .28, .32, 0), 1.25, .95, .85));
    g.add(rot(mesh(new THREE.CylinderGeometry(.12, .17, .38, 12), M.cream, .52, .25, 0), 0, 0, -Math.PI / 2 + .22));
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
    g.add(mesh(new THREE.BoxGeometry(.48, .26, .42), M.green, .16, .08, 0));
    g.add(mesh(new THREE.BoxGeometry(.62, .14, .34), M.green, .56, .06, 0));
    g.add(rot(mesh(new THREE.BoxGeometry(.55, .09, .3), M.greenDark, .52, -.09, 0), 0, 0, -.16));
    for (let i = 0; i < 4; i++) for (const z of [1, -1]) g.add(rot(mesh(new THREE.ConeGeometry(.03, .09, 5), M.white, .36 + i * .13, -.01, z * .14), Math.PI, 0, 0));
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
    g.add(mesh(new THREE.BoxGeometry(.32, .2, .34), M.white, .48, .02, 0));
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
    g.add(mesh(new THREE.BoxGeometry(.26, .16, 1.08), M.sharkGrey, .52, .08, 0));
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
    g.add(rot(mesh(new THREE.ConeGeometry(.38, .88, 4), M.ice, .36, .06, 0), Math.PI / 4, 0, -Math.PI / 2));
    for (const [x, y, z, s] of [[.22, .26, .16, .22], [.22, .26, -.16, .22], [.45, .22, 0, .26]]) g.add(rot(mesh(new THREE.OctahedronGeometry(s, 0), M.ice, x, y, z), .3, .4, -.3));
    return g;
  },
  cannon() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.34, .18, .36), M.woodDark, .12, -.04, 0));
    g.add(rot(mesh(new THREE.CylinderGeometry(.15, .21, .78, 16), M.dark, .42, .14, 0), 0, 0, -Math.PI / 2 + .24));
    g.add(rot(mesh(new THREE.TorusGeometry(.155, .035, 8, 16), M.brass, .78, .23, 0), 0, Math.PI / 2, .24));
    return g;
  },
  lotus() {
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
   5 TOP ACCESSORIES (with matte woven sails & steel rigging)
   ============================================================ */
const TOP = {
  none() { return null; },
  sail(p1, p2) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(.05, .066, 3.35, 10), M.steel, 0, 1.67, 0));
    // Mast spreader bar + rigging stays
    g.add(rot(mesh(new THREE.CylinderGeometry(.02, .02, .72, 6), M.steel, 0, 2.05, 0), Math.PI / 2, 0, 0));
    g.add(rot(mesh(new THREE.CylinderGeometry(.038, .038, 1.72, 8), M.wood, -.84, .44, 0), 0, 0, Math.PI / 2));
    // Matte woven cloth sails (fabric bump, zero plastic shine!)
    const fab = fabricBumpTexture();
    const s = new THREE.Shape(); s.moveTo(.06, .44); s.lineTo(.06, 3.2); s.quadraticCurveTo(1.05, 1.62, 1.7, .44); s.lineTo(.06, .44);
    const sg = new THREE.ShapeGeometry(s, 10);
    const sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const u = sp.getX(i) / 1.7, v = (sp.getY(i) - .44) / 2.76;
      sp.setZ(i, Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) * Math.sin(Math.min(1, Math.max(0, v)) * Math.PI) * .22);
    }
    sg.computeVertexNormals();
    const sail = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({color: p2.color, bumpMap: fab, bumpScale: .018, side: THREE.DoubleSide, roughness: .84}));
    sail.rotation.y = Math.PI; g.add(sail);
    const j = new THREE.Shape(); j.moveTo(.08, .54); j.lineTo(.08, 2.68); j.quadraticCurveTo(.68, 1.38, 1.18, .54); j.lineTo(.08, .54);
    const jib = new THREE.Mesh(new THREE.ShapeGeometry(j, 8), new THREE.MeshStandardMaterial({color: '#f5f6f8', bumpMap: fab, bumpScale: .016, side: THREE.DoubleSide, roughness: .86}));
    g.add(jib);
    g.userData.sail = sail; return g;
  },
  canopy(p1, p2) {
    const g = new THREE.Group();
    for (const x of [-.68, .52]) for (const z of [-.58, .58]) g.add(mesh(new THREE.CylinderGeometry(.032, .032, 1.25, 8), M.steel, x, .62, z));
    const roof = mesh(new THREE.CylinderGeometry(.76, .76, 1.55, 18, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({color: p2.color, bumpMap: fabricBumpTexture(), bumpScale: .02, side: THREE.DoubleSide, roughness: .82}), -.08, 1.16, 0);
    roof.rotation.z = Math.PI / 2; roof.scale.set(1, 1, .42); g.add(roof); return g;
  },
  spoiler(p1, p2) {
    const g = new THREE.Group();
    for (const z of [-.48, .48]) {
      g.add(rot(mesh(new THREE.BoxGeometry(.14, .76, .06), M.dark, -1.25, .38, z), 0, 0, .25));
      g.add(mesh(new THREE.BoxGeometry(.58, .24, .05), p2, -1.36, .76, z * 1.72));
    }
    g.add(rot(mesh(new THREE.BoxGeometry(.52, .07, 1.66), p2, -1.35, .76, 0), 0, 0, -.12));
    return g;
  },
  umbrella(p1, p2) {
    const g = new THREE.Group();
    g.add(rot(mesh(new THREE.CylinderGeometry(.035, .035, 1.95, 8), M.steel, -.15, .96, 0), 0, 0, .08));
    const u = mesh(new THREE.ConeGeometry(1.15, .48, 12, 1, true), new THREE.MeshStandardMaterial({color: p2.color, bumpMap: fabricBumpTexture(), bumpScale: .02, side: THREE.DoubleSide, roughness: .8}), -.22, 1.96, 0);
    u.rotation.z = .08; g.add(u);
    g.add(mesh(new THREE.SphereGeometry(.08, 10, 8), M.gold, -.24, 2.22, 0));
    return g;
  },
};

/* ============================================================
   15 REAR ENGINES
   ============================================================ */
function motorUnit(matTop, z = 0, scale = 1) {
  const g = new THREE.Group(); g.position.z = z; g.scale.setScalar(scale);
  g.add(mesh(new THREE.BoxGeometry(.28, .26, .24), M.dark, .18, .28, 0));
  g.add(rot(mesh(new THREE.BoxGeometry(.26, .72, .16), M.dark, -.04, -.02, 0), 0, 0, -.15));
  g.add(mesh(new THREE.BoxGeometry(.54, .38, .44), matTop, -.05, .48, 0));
  g.add(mesh(new THREE.BoxGeometry(.56, .08, .46), M.steel, -.05, .36, 0));
  return g;
}

const BACK = {
  motor(p1, p2) { return motorUnit(p2, 0, 1); },
  twin(p1, p2) { const g = new THREE.Group(); g.add(motorUnit(p2, .38, .95), motorUnit(p2, -.38, .95)); return g; },
  outboard(p1, p2) { return motorUnit(p1, 0, 1.12); },
  fan(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.32, .85, .34), M.dark, .18, .42, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.76, .055, 10, 28), M.steel, -.05, 1.24, 0), 0, Math.PI / 2, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.76, .03, 8, 28), p2, .05, 1.24, 0), 0, Math.PI / 2, 0));
    const blades = new THREE.Group(); blades.position.set(0, 1.24, 0);
    blades.add(rot(mesh(new THREE.CylinderGeometry(.1, .1, .2, 10), M.gold, 0, 0, 0), 0, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) { const piv = new THREE.Group(); piv.rotation.x = i * Math.PI / 2; piv.add(rot(mesh(new THREE.BoxGeometry(.04, .66, .16), p2, 0, .34, 0), 0, .3, 0)); blades.add(piv); }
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
    for (const z of [.38, -.38]) wheel.add(mesh(new THREE.TorusGeometry(.52, .045, 8, 20), M.wood, 0, 0, z));
    wheel.add(rot(mesh(new THREE.CylinderGeometry(.08, .08, .88, 10), M.steel, 0, 0, 0), Math.PI / 2, 0, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; wheel.add(rot(mesh(new THREE.BoxGeometry(.18, .05, .74), p2, Math.cos(a) * .5, Math.sin(a) * .5, 0), 0, 0, a)); }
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
    sway.push({obj: piv, amp: .24, freq: 5.5}); return g;
  },
  hover(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(scl(rot(mesh(new THREE.TorusGeometry(.55, .16, 10, 22), M.rubber, -.18, .12, 0), Math.PI / 2, 0, 0), .85, 1.35, 1));
    for (const z of [.42, -.42]) {
      g.add(rot(mesh(new THREE.CylinderGeometry(.34, .34, .28, 16, 1, true), p2, -.15, .64, z), 0, 0, Math.PI / 2));
      const fan = new THREE.Group(); fan.position.set(-.15, .64, z);
      for (let i = 0; i < 3; i++) { const piv = new THREE.Group(); piv.rotation.x = i * Math.PI * 2 / 3; piv.add(mesh(new THREE.BoxGeometry(.035, .3, .1), M.steel, 0, .15, 0)); fan.add(piv); }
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
    for (const z of [1, -1]) for (let i = 0; i < 4; i++) g.add(rot(mesh(new THREE.CylinderGeometry(.038, .045, .46, 8), M.steel, -.26 + i * .14, .62, z * .36), z * -.38, 0, .35));
    return g;
  },
  eco(p1, p2, spin) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(.52, .48, .54), M.white, -.05, .44, 0));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(.04, .08, .34), M.navGreen, -.32, .34 + i * .11, 0));
    const prop = new THREE.Group(); prop.position.set(-.34, .1, 0);
    for (let i = 0; i < 3; i++) { const piv = new THREE.Group(); piv.rotation.x = i * Math.PI * 2 / 3; piv.add(mesh(new THREE.BoxGeometry(.03, .22, .08), M.cyan, 0, .11, 0)); prop.add(piv); }
    g.add(prop); spin.push(prop); return g;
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
    g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 78);
    g.font = '56px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(FLAG_EMOJI[kind] || '⭐', 64, 44);
    flagTex[key] = new THREE.CanvasTexture(c); flagTex[key].colorSpace = THREE.SRGBColorSpace;
  }
  const geo = new THREE.PlaneGeometry(.82, .52, 8, 1); geo.translate(.41, 0, 0);
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({map: flagTex[key], side: THREE.DoubleSide, roughness: .8}));
}

/* ============================================================
   16 PRECISION HEAD-HUGGING 3D HATS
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
    g.add(mesh(new THREE.CylinderGeometry(.17, .215, .18, 14), M.black, 0, .17, 0));
    g.add(rot(mesh(new THREE.CylinderGeometry(.38, .38, .055, 3), M.black, -.02, .12, 0), 0, Math.PI / 6, 0));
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
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(.44, .34, 24, 1, true), M.bamboo, 0, .23, 0));
    for (let i = 0; i < 3; i++) g.add(rot(mesh(new THREE.TorusGeometry(.42 - i * .12, .014, 6, 24), M.wood, 0, .08 + i * .1, 0), Math.PI / 2, 0, 0));
    g.add(rot(mesh(new THREE.TorusGeometry(.21, .016, 6, 16, Math.PI), p2, .02, .04, 0), Math.PI, Math.PI / 2, 0));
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
    g.add(mesh(new THREE.BoxGeometry(.22, .12, .28), M.green, .16, .16, 0));
    for (let i = 0; i < 4; i++) { const a = .2 + i * .45; g.add(rot(mesh(new THREE.ConeGeometry(.045, .14, 5), M.orange, Math.cos(a) * -.22, .12 + Math.sin(a) * .18, 0), 0, 0, a - .4)); }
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
    g.add(scl(mesh(new THREE.CylinderGeometry(.38, .4, .035, 18), M.wood, 0, .09, 0), 1.12, 1, .92));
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
    for (const z of [1, -1]) g.add(rot(mesh(new THREE.ConeGeometry(.065, .36, 10), M.ivory, .02, .22, z * .28), z * -.72, 0, -.15));
    return g;
  },
};

/* ============================================================
   SOCKET TABLE + ANIMATED ATTACHMENTS FOR ALL 10 BLENDER BOATS
   ============================================================ */
const BOAT_SOCKETS = {
  speed:   {deck: .38, bow: {x: 2.26, y: .52, pitch: .16, scale: 1, collar: true}, top: [-.35, .44], back: {x: -2.38, y: .12}, flag: [-1.88, .58, .58], driver: [-.46, .92]},
  cat:     {deck: .5,  bow: {x: 2.04, y: .52, pitch: .12, scale: 1, collar: true}, top: [-.3, .54],  back: {x: -2.08, y: .22}, flag: [-1.72, .56, .98], driver: [-.42, 1.02]},
  jetski:  {deck: .32, bow: {x: 1.7,  y: .46, pitch: .18, scale: .88, collar: true}, top: [-.65, .56], back: {x: -1.74, y: .08}, flag: [-1.38, .38, .44], driver: [-.22, .98]},
  sail:    {deck: .46, bow: {x: 2.34, y: .6,  pitch: .16, scale: .96, collar: true}, top: [.38, .5],   back: {x: -2.38, y: .14}, flag: [-2.08, .6, .52],  driver: [-1.52, .94]},
  duck:    {deck: .92, bow: {x: 1.88, y: .62, pitch: .08, scale: .74, collar: true}, top: [-.75, .95], back: {x: -2.08, y: .32}, flag: [-1.72, .96, .55], driver: [-.36, 1.36]},
  unicorn: {deck: 1.02,bow: {x: 2.26, y: .42, pitch: .1,  scale: .74, collar: true}, top: [-.85, 1.05],back: {x: -2.35, y: .22}, flag: [-1.85, .5, .75],  driver: [-.28, 1.38]},
  shark:   {deck: .94, bow: {x: 2.34, y: .82, pitch: .18, scale: .72, collar: true}, top: [-.92, .9],  back: {x: -2.25, y: .16}, flag: [-1.45, .9, .58],  driver: [-.36, 1.28]},
  banana:  {deck: .78, bow: {x: 2.38, y: .94, pitch: .24, scale: .84, collar: true}, top: [-.85, .76], back: {x: -2.15, y: .2},  flag: [-1.62, .52, .88], driver: [-.15, 1.08]},
  basket:  {deck: .56, bow: {x: 1.82, y: .7,  pitch: .12, scale: .9,  collar: true}, top: [-.55, .56], back: {x: -1.82, y: .32}, flag: [-1.42, .74, .82], driver: [-.12, .98]},
  sub:     {deck: 1.5, bow: {x: 2.24, y: .52, pitch: .08, scale: .88, collar: true}, top: [-.88, 1.05],back: {x: -2.38, y: .32}, flag: [-1.72, .95, 0],   driver: [-.04, 1.5]},
};

/* ============================================================
   MAIN 3D BOAT FACTORY
   ============================================================ */
export function makeBoat(cfg) {
  mats();
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fab = fabricBumpTexture(), riv = metalRivetsBumpTexture();
  const p1 = new THREE.MeshPhysicalMaterial({color: cfg.c1, roughness: .32, metalness: .06, clearcoat: .72, clearcoatRoughness: .16});
  const p1Satin = new THREE.MeshStandardMaterial({color: cfg.c1, bumpMap: fab, bumpScale: .014, roughness: .54, metalness: .02});
  const p1Metal = new THREE.MeshStandardMaterial({color: cfg.c1, bumpMap: riv, bumpScale: .028, roughness: .34, metalness: .38});
  const p2 = new THREE.MeshStandardMaterial({color: cfg.c2, roughness: .38, metalness: .1, emissive: '#000'});
  const p2Satin = new THREE.MeshStandardMaterial({color: cfg.c2, bumpMap: fab, bumpScale: .014, roughness: .56, metalness: .02, emissive: '#000'});
  const suitMat = new THREE.MeshStandardMaterial({color: cfg.c1, bumpMap: fab, bumpScale: .022, roughness: .84, metalness: .0});
  const vestMat = new THREE.MeshStandardMaterial({color: cfg.c2, bumpMap: fab, bumpScale: .022, roughness: .78, metalness: .0});
  p1.color.set(cfg.c1); p2.color.set(cfg.c2);
  p1.userData.hex = cfg.c1;

  const hullMatMap = {
    mat_c1: p1, mat_c1_satin: p1Satin, mat_c1_metal: p1Metal,
    mat_c2: p2, mat_c2_satin: p2Satin,
    mat_deck: M.deck, mat_bamboo: M.bamboo, mat_tar: M.tar,
    mat_wood: M.wood, mat_woodDark: M.woodDark, mat_seat: M.seat, mat_rubber: M.rubber,
    mat_glass: M.glass, mat_steel: M.steel, mat_brass: M.brass, mat_gold: M.gold,
    mat_navRed: M.navRed, mat_navGreen: M.navGreen, mat_lampOn: M.lampOn, mat_gaugeFace: M.gaugeFace,
  };

  const spin = [], sway = [];
  const type = BLENDER_BOATS.has(cfg.type) ? cfg.type : 'speed';
  const S = BOAT_SOCKETS[type];
  body.add(makeBlenderSlot('boat_' + type, {mats: hullMatMap}));

  // Keep dynamic animated parts attached to their Blender hulls (billowing sail, wagging shark tail, spinning sub prop)
  if (type === 'sail' && (!cfg || cfg.top === 'none')) {
    const rig = TOP.sail(p1, p2);
    rig.position.set(.38, .5, 0);
    body.add(rig);
    body.userData.autoSail = rig;
  } else if (type === 'shark') {
    const tailPiv = new THREE.Group(); tailPiv.position.set(-1.82, .42, 0); body.add(tailPiv);
    tailPiv.add(rot(scl(mesh(new THREE.ConeGeometry(.38, .88, 12), p1Satin, -.35, 0, 0), 1, .8, .55), 0, 0, Math.PI / 2));
    const upperFluke = scl(mesh(new THREE.ConeGeometry(.35, 1.28, 10), p1Satin, -.92, .5, 0), 1, 1, .2); upperFluke.rotation.z = .68; tailPiv.add(upperFluke);
    const lowerFluke = scl(mesh(new THREE.ConeGeometry(.27, .86, 10), p1Satin, -.86, -.28, 0), 1, 1, .2); lowerFluke.rotation.z = 2.35; tailPiv.add(lowerFluke);
    sway.push({obj: tailPiv, amp: .28, freq: 7});
  } else if (type === 'sub') {
    const prop = new THREE.Group(); prop.position.set(-2.32, .38, 0);
    prop.add(rot(mesh(new THREE.ConeGeometry(.14, .28, 10), M.brass, -.08, 0, 0), 0, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      const piv = new THREE.Group(); piv.rotation.x = i * Math.PI / 2;
      piv.add(rot(scl(mesh(new THREE.SphereGeometry(.22, 10, 8), M.gold, 0, .22, 0), .24, 1.05, .55), .38, 0, 0));
      prop.add(piv);
    }
    body.add(prop); spin.push(prop);
  }

  // 1. Bow Figurehead mounted cleanly on the hull's prow centerline with a 3D escutcheon collar
  const bowObj = BLENDER_BOWS.has(cfg.bow)
    ? makeBlenderSlot('bow_' + cfg.bow, {c1: p1, c2: p2, fallback: BOW[cfg.bow] ? BOW[cfg.bow](p1, p2) : null})
    : (BOW[cfg.bow] && BOW[cfg.bow](p1, p2));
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
  if (top && S.top) { top.position.set(S.top[0], S.top[1], 0); body.add(top); }

  // 3. Rear Engine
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

  // 5. Sculpted Blender Sailor in team-tinted suit + racing life vest + snug 3D Hat Socket
  const drv = new THREE.Group(); drv.position.set(S.driver[0], S.driver[1], 0); body.add(drv);
  drv.add(makeBlenderSlot('Sailor', {c1: suitMat, c2: vestMat}));
  const hatSocket = new THREE.Group();
  hatSocket.position.set(0, .54, 0);
  hatSocket.rotation.z = .04;
  hatSocket.add((HAT[cfg.hat] || HAT.helmet)(p2, spin));
  drv.add(hatSocket);

  // Enable real-time crisp self-shadowing on all 3D boat meshes!
  body.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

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
    p2Satin.emissive.set(on ? cfg.c2 : '#000'); p2Satin.emissiveIntensity = on ? .35 : 0;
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
      for (const sw of sway) sw.obj.rotation.y = Math.sin(t * (sw.freq + speed * .45)) * sw.amp;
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
