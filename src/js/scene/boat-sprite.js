/* ============================================================
   BOAT (pictures): a boat is a picture standing on the water, facing the camera.
   Magenta in the picture is replaced by the player's main colour, green by the accent colour.
   Bow / engine parts are separate pictures stuck on fixed sockets. Falls back to the 3D model.
   Same interface as makeBoat() in boat.js: {root, body, cfg, color, wave, setNight, tagY, sprite}.
   ============================================================ */
import * as THREE from 'three';
import {tex, size, ART} from './art.js';
import {makeBoat, flagMesh} from './boat.js';
import {boatShadowTexture, waterlineFoamTexture, headlightTexture} from './textures.js';

/** the TV camera looks at the race from the near side, turned CAM_YAW degrees towards the finish (0 = straight from the side), ELEV_DEG above the water */
export const CAM_ELEV = 23.5, DEF_YAW = 46;
export const CAM_DIR = new THREE.Vector3(), FACE_Q = new THREE.Quaternion();   // both are updated in place by setCamAngles()
export const CAM = {yaw: DEF_YAW, elev: CAM_ELEV};
/** turn and tilt the camera: yaw (-75..75 deg from side view), elev (10..64 deg above water). */
export function setCamAngles(yawDeg, elevDeg = CAM.elev) {
  const yaw = Math.max(-75, Math.min(75, +yawDeg || 0));
  const elev = Math.max(10, Math.min(64, +elevDeg || CAM_ELEV));
  CAM.yaw = yaw; CAM.elev = elev;
  CAM_DIR.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(-yaw));
  const z = CAM_DIR.clone(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  FACE_Q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
export function setCamYaw(deg) { setCamAngles(deg, CAM.elev); }
setCamAngles(DEF_YAW, CAM_ELEV);

/** per hull type: picture, width in world units, bow socket + stern socket, head = [centre x, centre y, width] of the driver's head (fractions of the picture, y from top) */
const TYPE = {
  speed: {img: 'boat-speed', w: 5.6, bow: [.95, .36], stern: [.06, .48], mount: [.15, .52], head: [.45, .10, .20], headBoost: [.51, .165, .15], flag: [.30, .42]},
  cat: {img: 'boat-cat', w: 6, bow: [.96, .34], stern: [.08, .62], head: [.47, .115, .095], flag: [.27, .52]},
  jetski: {img: 'boat-jetski', w: 4.4, bow: [.94, .48], stern: [.06, .72], head: [.51, .10, .18], flag: [.30, .62]},
  sail: {img: 'boat-sail', w: 6.6, bow: [.95, .44], stern: [.07, .86], head: [.35, .42, .12], flag: [.10, .86]},
  duck: {img: 'boat-duck', w: 4.6, bow: [.93, .45], stern: [.06, .82], head: [.31, .345, .17], flag: [.12, .60]},
};
const names = (kind, list) => Object.fromEntries(list.split(' ').map(k => [k, kind + '-' + k]));
const BOW = names('bow', 'shark dragon ram unicorn swordfish croc narwhal tiger hammerhead dolphin penguin icebreaker cannon lotus');
const BACK = names('back', 'twin fan jet rocket paddle dragontail hover nitro v8 eco outboard pedal ice gold');
const HAT = names('hat', 'helmet cap pirate crown party captain grad propeller wizard nonla astronaut dino shark cowboy straw viking');
export const SPRITE_PARTS = {bow: ['plain', ...Object.keys(BOW)], back: ['motor', ...Object.keys(BACK)], hat: Object.keys(HAT)};   // what exists as pictures
/** fit of each part picture. bow: size multiplier. back: [x of the clamp (fraction of the picture width), y of the clamp (from the top), size multiplier]; the clamp goes on the stern socket.
 *  hat: [width as a multiple of the head width, how far the hat drops over the head (in head widths)] */
const BOWFIT = {ram: 1.1, swordfish: 1.2, narwhal: 1.1, croc: 1.1, hammerhead: 1.1, dolphin: 1.05, penguin: .95, cannon: .95, lotus: .95, icebreaker: .95};
const BACKFIT = {twin: [.7, .3, 1], fan: [.7, .3, 1],
  jet: [.9, .42, 1.1], rocket: [.93, .42, 1.1], paddle: [.93, .42, 1.05], dragontail: [.95, .5, 1.1], hover: [.92, .55, 1], nitro: [.9, .62, 1], v8: [.92, .65, 1], eco: [.93, .68, 1.1],
  outboard: [.85, .4, .85], pedal: [.9, .45, .95], ice: [.93, .5, 1], gold: [.88, .4, .85]};
const HATFIT = {helmet: [1.35, .3], cap: [1.35, .3], pirate: [1.35, .3], crown: [1.35, .3],
  party: [1.1, .2], captain: [1.55, .35], grad: [1.6, .2], propeller: [1.4, .3], wizard: [1.9, .3], nonla: [2.0, .4], astronaut: [1.5, .45], dino: [1.6, .55],
  shark: [1.6, .55], cowboy: [1.9, .4], straw: [1.9, .4], viking: [1.65, .4]};
const hex = h => { const c = new THREE.Color(h); const o = {r: 0, g: 0, b: 0}; c.getRGB(o, THREE.SRGBColorSpace); return new THREE.Vector3(o.r, o.g, o.b); };
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `
  uniform sampler2D uMap; uniform vec3 uC1, uC2, uDim; uniform vec4 uRim; uniform float uGlow; varying vec2 vUv;
  vec3 rgb2hsv(vec3 c){ vec4 K = vec4(0., -1./3., 2./3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-10)), d / (q.x + 1e-10), q.x); }
  void main(){
    vec4 c = texture2D(uMap, vUv); if (c.a < .05) discard;
    vec3 hsv = rgb2hsv(c.rgb); float L = dot(c.rgb, vec3(.3, .59, .11));
    float mag = smoothstep(.72, .77, hsv.x) * (1. - smoothstep(.90, .95, hsv.x)) * smoothstep(.28, .5, hsv.y) * smoothstep(.25, .45, hsv.z);
    float grn = smoothstep(.22, .27, hsv.x) * (1. - smoothstep(.40, .45, hsv.x)) * smoothstep(.5, .7, hsv.y) * smoothstep(.45, .65, hsv.z);
    float sh = clamp(L / .5, 0., 1.5);
    vec3 a = uC1 * min(sh, 1.) + max(sh - 1., 0.) * .7, b = uC2 * min(sh * 1.15, 1.) + max(sh * 1.15 - 1., 0.) * .7;
    vec3 col = mix(c.rgb, a, mag); col = mix(col, b, grn);
    float sheen = smoothstep(.42, 1., vUv.y) * .45;
    vec3 lit = col * uDim + uRim.rgb * uRim.a * sheen + (uC1 * mag + uC2 * grn) * uGlow;
    gl_FragColor = vec4(lit, c.a);
  }`;
const FRAG_REFL = `
  uniform sampler2D uMap; uniform vec3 uC1, uC2, uDim, uSeaTint; uniform float uT, uReflAlpha; varying vec2 vUv;
  void main(){
    float wv = sin(vUv.y * 26. + uT * 4.5) * .022 * (1. - vUv.y);
    vec2 uv = vec2(clamp(vUv.x + wv, 0., 1.), 1. - vUv.y);
    vec4 c = texture2D(uMap, uv); if (c.a < .08) discard;
    float L = dot(c.rgb, vec3(.3, .59, .11));
    float mag = smoothstep(.18, .42, min(c.r, c.b) - c.g);
    float grn = smoothstep(.22, .45, c.g - max(c.r, c.b));
    float sh = clamp(L / .5, 0., 1.4);
    vec3 col = mix(c.rgb, uC1 * min(sh, 1.), mag); col = mix(col, uC2 * min(sh * 1.15, 1.), grn);
    col = mix(col * uDim, uSeaTint, .38);
    float fade = smoothstep(.05, .92, vUv.y) * uReflAlpha;
    gl_FragColor = vec4(col, c.a * fade);
  }`;
function tinted(name, cfg, themeU) {
  return new THREE.ShaderMaterial({transparent: true, depthWrite: true, side: THREE.DoubleSide,
    uniforms: {uMap: {value: tex(name, {raw: true})}, uC1: {value: hex(cfg.c1)}, uC2: {value: hex(cfg.c2)}, uDim: themeU.dim, uRim: themeU.rim, uGlow: themeU.glow}, vertexShader: VERT, fragmentShader: FRAG});
}
const quad = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);   // bottom-centre anchored
const waterQuad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const reflQuad = new THREE.PlaneGeometry(1, 1).translate(0, -.5, 0).rotateX(-Math.PI / 2);   // anchored at waterline, extends along +Z

const THEME_VALS = {
  day: {dim: [1.03, 1.02, 1.00], rim: [.95, .99, 1.0, .14], glow: 0, sea: [.15, .72, .82], refl: .30, light: false},
  sunset: {dim: [1.04, .85, .70], rim: [1.0, .68, .28, .34], glow: .05, sea: [.45, .42, .55], refl: .34, light: false},
  night: {dim: [.50, .58, .86], rim: [.35, .85, 1.0, .42], glow: .30, sea: [.10, .26, .48], refl: .38, light: true},
};

export function makeSpriteBoat(cfg) {
  const T = TYPE[cfg.type] || TYPE.speed, [pw, ph] = size(T.img), W = T.w, H = W * ph / pw;
  const root = new THREE.Group(), body = new THREE.Group(), face = new THREE.Group(); root.add(body); body.add(face);
  face.quaternion.copy(FACE_Q); face.userData.face = true; face.position.y = -.25;
  const themeU = {
    dim: {value: new THREE.Vector3(1.03, 1.02, 1.0)},
    rim: {value: new THREE.Vector4(.95, .99, 1.0, .14)},
    glow: {value: 0},
    sea: {value: new THREE.Vector3(.15, .72, .82)},
    refl: {value: .30},
  };
  const mats = [];
  const mk = (name, w, h, x, y, z, flip = false) => {
    const m = tinted(name, cfg, themeU); mats.push(m);
    const o = new THREE.Mesh(quad, m); o.scale.set(flip ? -w : w, h, 1); o.position.set(x, y, z); face.add(o); return o;
  };
  const hull = mk(T.img, W, H, 0, 0, 0);
  const at = ([u, v]) => [(u - .5) * W, (1 - v) * H];   // socket -> plane coordinates
  const parts = [];
  if (BOW[cfg.bow]) { const [bx, by] = at(T.bow), s = Math.min(W * .3, 1.7) * (BOWFIT[cfg.bow] || 1), [w, h] = size(BOW[cfg.bow]); parts.push(mk(BOW[cfg.bow], s, s * h / w, bx - s * .35, by - s * .5 * h / w, .02)); }
  if (BACK[cfg.back]) {   // the picture's clamp (cu, cv) lands a little inside the hull, on the stern socket
    const [sx, sy] = at(T.mount || T.stern), [cu, cv, m] = BACKFIT[cfg.back], [w, h] = size(BACK[cfg.back]), s = (m > 1 || cu > .75 ? Math.min(W * .38, 2.1) : Math.min(W * .3, 1.5)) * m, sh = s * h / w;
    parts.push(mk(BACK[cfg.back], s, sh, sx - (cu - .5) * s + s * .03, sy - (1 - cv) * sh, .03));
  }
  // hat over the driver's head (it covers the helmet / cap that is drawn on the boat); headBoost = where the head is in the splash picture
  let hat = null;
  const placeHat = ([hu, hv, hw], boost = false) => {   // boost: the numbers are fractions of the splash picture, which is drawn bigger and shifted
    const [w, h] = size(HAT[cfg.hat]), W2 = boost ? W * 760 / 720 : W, H2 = boost ? H * 460 / 410 : H, hwW = hw * W2, [hk, hd] = HATFIT[cfg.hat], s = hwW * hk;
    const hx = (hu - .5) * W2 - (boost ? W * .02 : 0), hy = (1 - hv) * H2;
    hat.scale.set(s, s * h / w, 1); hat.position.set(hx, hy - hd * hwW, .05);
  };
  if (HAT[cfg.hat] && T.head) { hat = mk(HAT[cfg.hat], 1, 1, 0, 0, .05); parts.push(hat); placeHat(T.head); }
  // flag on a short pole at the stern: a picture when we have it, else the waving cloth
  const [fx, fy] = at(T.flag), FLAGPIC = 'flag-' + cfg.flag;
  let flag, fp = {count: 0, array: []}, base = [], flagPic = null;
  if (size(FLAGPIC)[0] > 1) {
    const [w, h] = size(FLAGPIC), fh = 1.25; flagPic = tinted(FLAGPIC, {c1: cfg.c2, c2: cfg.c2}, themeU); mats.push(flagPic);
    flag = new THREE.Mesh(quad, flagPic); flag.scale.set(-fh * w / h, fh, 1); flag.position.set(fx - .28 * fh * w / h, fy - .05, .06); face.add(flag);   // mirrored: the pennant streams BACK, away from the bow
  } else {
    flag = flagMesh(cfg.flag, cfg.c2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.3, 6), new THREE.MeshBasicMaterial({color: '#cfd6df'})); pole.position.set(fx, fy + .65, .03);
    flag.position.set(fx, fy + 1.05, .03); flag.scale.setScalar(1.1); face.add(pole, flag);
    fp = flag.geometry.attributes.position; base = fp.array.slice();
  }

  /* ---------- water grounding: contact shadow, waterline foam collar, wavy reflection, night headlight ---------- */
  const waterGroup = new THREE.Group(); root.add(waterGroup);
  const shadMat = new THREE.MeshBasicMaterial({map: boatShadowTexture(), transparent: true, depthWrite: false, opacity: .9});
  const shadow = new THREE.Mesh(waterQuad, shadMat);
  shadow.scale.set(W * .95, 1, W * .42); shadow.position.y = .03; shadow.renderOrder = 1; waterGroup.add(shadow);

  const collarMat = new THREE.MeshBasicMaterial({map: waterlineFoamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55});
  const collar = new THREE.Mesh(waterQuad, collarMat);
  collar.scale.set(W * 1.12, 1, W * .50); collar.position.y = .042; collar.renderOrder = 2; waterGroup.add(collar);

  const headMat = new THREE.MeshBasicMaterial({map: headlightTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .88});
  const headlight = new THREE.Mesh(waterQuad, headMat);
  headlight.scale.set(W * 1.45, 1, W * .58); headlight.position.set(W * .88, .045, 0); headlight.renderOrder = 2; headlight.visible = false; waterGroup.add(headlight);

  const reflGroup = new THREE.Group();
  reflGroup.rotation.y = -THREE.MathUtils.degToRad(CAM.yaw); reflGroup.userData.waterYaw = true;
  const reflMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {uMap: {value: tex(T.img, {raw: true})}, uC1: {value: hex(cfg.c1)}, uC2: {value: hex(cfg.c2)}, uDim: themeU.dim, uSeaTint: themeU.sea, uT: {value: 0}, uReflAlpha: themeU.refl},
    vertexShader: VERT, fragmentShader: FRAG_REFL,
  });
  const refl = new THREE.Mesh(reflQuad, reflMat);
  refl.scale.set(W * .96, 1, H * .72); refl.position.y = .028; refl.renderOrder = 1;
  reflGroup.add(refl); waterGroup.add(reflGroup);

  let boostOn = false, isLow = false, curTheme = 'day';
  const boostTex = T.img === 'boat-speed' ? tex('boat-boost', {raw: true}) : null, normalTex = hull.material.uniforms.uMap.value;
  const setTheme = name => {
    curTheme = THEME_VALS[name] ? name : 'day';
    const v = THEME_VALS[curTheme];
    themeU.dim.value.set(...v.dim);
    themeU.rim.value.set(...v.rim);
    themeU.glow.value = v.glow;
    themeU.sea.value.set(...v.sea);
    themeU.refl.value = v.refl;
    headlight.visible = v.light;
  };
  return {
    root, body, cfg, color: cfg.c1, sprite: true, tagY: Math.max(3.1, H * .9 + .3),
    wave(t, speed, boostAt = 5.5) {
      for (let i = 0; i < fp.count; i++) { const x = base[i * 3]; fp.array[i * 3 + 2] = Math.sin(t * (6 + speed * 2) + x * 7) * .08 * x * (1 + speed * .3); }
      fp.needsUpdate = true;
      if (flagPic) { flag.visible = flagPic.uniforms.uMap.value.userData.ready; flag.rotation.z = Math.sin(t * (4 + speed)) * .05; }
      hull.visible = normalTex.userData.ready;
      refl.visible = !isLow && hull.visible;
      for (const p of parts) p.visible = p.material.uniforms.uMap.value.userData.ready;
      reflMat.uniforms.uT.value = t;
      const pulse = 1 + Math.sin(t * 4.2) * .025 + Math.min(speed * .018, .12);
      collar.scale.set(W * 1.12 * pulse, 1, W * .50 * (1 + Math.sin(t * 4.2) * .03));
      collarMat.opacity = Math.min(.88, .42 + speed * .045);
      // speedboat: the picture with the big splash while it is going fast
      if (boostTex && boostTex.userData.ready) {
        if (!boostOn && speed > boostAt) {
          boostOn = true; hull.material.uniforms.uMap.value = boostTex; hull.scale.set(W * 760 / 720, H * 460 / 410, 1); hull.position.x = -W * .02;
          reflMat.uniforms.uMap.value = boostTex; refl.scale.set(W * .96 * 760 / 720, 1, H * .72 * 460 / 410); refl.position.x = -W * .02;
          if (hat && T.headBoost) placeHat(T.headBoost, true);
        } else if (boostOn && speed < boostAt * .55) {
          boostOn = false; hull.material.uniforms.uMap.value = normalTex; hull.scale.set(W, H, 1); hull.position.x = 0;
          reflMat.uniforms.uMap.value = normalTex; refl.scale.set(W * .96, 1, H * .72); refl.position.x = 0;
          if (hat && T.headBoost) placeHat(T.head);
        }
      }
    },
    setTheme,
    setNight(on) { setTheme(on ? 'night' : 'day'); },
    setWaterY(wy, bobNorm = 0) {
      waterGroup.position.y = wy;
      const sh = Math.max(.72, 1 - bobNorm * .22);
      shadow.scale.set(W * .95 * sh, 1, W * .42 * sh);
      shadMat.opacity = Math.max(.45, .92 - bobNorm * .35);
    },
    setQuality(low) { isLow = !!low; reflGroup.visible = !isLow; },
  };
}
/** the one factory the game uses (new 3D-only hulls always use the 3D builder even if legacy pictures are toggled on) */
export function makeAnyBoat(cfg) { return (ART.img && TYPE[cfg?.type]) ? makeSpriteBoat(cfg) : makeBoat(cfg); }
