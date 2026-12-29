/* ============================================================
   ITEM MESHES: 3D crystal mystery box, 3D rocket, 3D spiked sea mine,
   3D hexagonal energy bubble shield, and flying item icons
   ============================================================ */
import * as THREE from 'three';
import {itemBoxTexture, emojiTexture} from './textures.js';
import {tex, ART} from './art.js';

export function makeItemBox() {
  const g = new THREE.Group();
  const tx = itemBoxTexture();
  const boxWrap = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.35, 2.35),
    new THREE.MeshStandardMaterial({map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .52, transparent: true, opacity: .95, roughness: .15, metalness: .1}));
  boxWrap.add(core);
  // Golden 3D corner cage edges so the box reads as a real sculptural 3D treasure chest/cube
  const goldM = new THREE.MeshStandardMaterial({color: '#ffd84d', metalness: .82, roughness: .2, emissive: '#aa6600', emissiveIntensity: .2});
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const e1 = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.48, 8), goldM); e1.position.set(sx * 1.18, sy * 1.18, 0); e1.rotation.x = Math.PI / 2; boxWrap.add(e1);
    const e2 = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.48, 8), goldM); e2.position.set(sx * 1.18, 0, sy * 1.18); boxWrap.add(e2);
    const e3 = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.48, 8), goldM); e3.position.set(0, sx * 1.18, sy * 1.18); e3.rotation.z = Math.PI / 2; boxWrap.add(e3);
  }
  g.add(boxWrap);
  const haloWrap = new THREE.Group();
  const halo1 = new THREE.Mesh(new THREE.TorusGeometry(2.25, .095, 10, 48), new THREE.MeshBasicMaterial({color: '#fff6a0', transparent: true, opacity: .85}));
  halo1.rotation.x = Math.PI / 2; haloWrap.add(halo1);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(2.5, .06, 8, 48), new THREE.MeshBasicMaterial({color: '#3de7ff', transparent: true, opacity: .65}));
  halo2.rotation.set(Math.PI / 3, .4, 0); haloWrap.add(halo2);
  g.add(haloWrap);
  g.userData = {box: boxWrap, halo: haloWrap};
  return g;
}

export function makeRocket() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({color: '#ef2d2d', roughness: .26, metalness: .25});
  const white = new THREE.MeshStandardMaterial({color: '#f5f8fc', roughness: .26, metalness: .15});
  const gold = new THREE.MeshStandardMaterial({color: '#ffd23a', roughness: .25, metalness: .75});
  const dark = new THREE.MeshStandardMaterial({color: '#202632', roughness: .35, metalness: .5});
  // Fuselage + striped band + red nosecone + brass porthole
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.38, .34, 1.65, 16), white); body.rotation.z = -Math.PI / 2; g.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(.39, .39, .36, 16), red); stripe.rotation.z = -Math.PI / 2; stripe.position.x = .22; g.add(stripe);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.38, .82, 16), red); nose.rotation.z = -Math.PI / 2; nose.position.x = 1.23; g.add(nose);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(.24, .34, .28, 14), dark); nozzle.rotation.z = -Math.PI / 2; nozzle.position.x = -.92; g.add(nozzle);
  for (const z of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .08, 12), gold); win.rotation.x = Math.PI / 2; win.position.set(.22, .05, z * .37); g.add(win);
  }
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.58, .06, .52), red); fin.position.set(-.66, 0, 0);
    fin.rotation.x = i * Math.PI / 2; fin.geometry.translate(0, 0, .38); g.add(fin);
  }
  const flameOut = new THREE.Mesh(new THREE.ConeGeometry(.28, .85, 12), new THREE.MeshBasicMaterial({color: '#ff8a1a'}));
  flameOut.rotation.z = Math.PI / 2; flameOut.position.x = -1.42; g.add(flameOut);
  const flameIn = new THREE.Mesh(new THREE.ConeGeometry(.16, .52, 10), new THREE.MeshBasicMaterial({color: '#fff6a8'}));
  flameIn.rotation.z = Math.PI / 2; flameIn.position.x = -1.25; g.add(flameIn);
  return g;
}

export function makeMine() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(.74, 22, 16), new THREE.MeshStandardMaterial({color: '#252e3c', roughness: .36, metalness: .68}));
  g.add(body);
  // Bolted equatorial steel seam ring
  const seam = new THREE.Mesh(new THREE.TorusGeometry(.74, .055, 8, 28), new THREE.MeshStandardMaterial({color: '#556275', roughness: .35, metalness: .75}));
  seam.rotation.x = Math.PI / 2; g.add(seam);
  const spike = new THREE.ConeGeometry(.15, .54, 10), mat = new THREE.MeshStandardMaterial({color: '#9aa8ba', roughness: .28, metalness: .8});
  const tipMat = new THREE.MeshBasicMaterial({color: '#ff4d4d'});
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1]];
  for (const d of dirs) {
    const v = new THREE.Vector3(...d).normalize(), m = new THREE.Mesh(spike, mat);
    m.position.copy(v).multiplyScalar(.92); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(m);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.055, 6, 6), tipMat);
    tip.position.copy(v).multiplyScalar(1.18); g.add(tip);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.19, 12, 10), new THREE.MeshBasicMaterial({color: '#ff2e2e'}));
  lamp.position.set(0, .78, 0); g.add(lamp);
  return g;
}

export function makeShield() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {uT: {value: 0}, uC: {value: new THREE.Color('#3de7ff')}},
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vP=position; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f=pow(1.-abs(dot(vN,vV)),2.1); float hex=.5+.5*sin(vP.x*7.+uT*3.5)*sin(vP.y*7.-uT*2.5)*sin(vP.z*7.); float band=smoothstep(.88,1.,sin(vP.y*9.-uT*4.))*.25; float a=f*.92+.09+hex*.09+band; gl_FragColor=vec4(uC*(1.1+f)+vec3(band),a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat); m.scale.set(3.25, 1.95, 2.25); m.position.y = .6;
  return m;
}

const iconTex = {};
export function itemIcon(kind, emoji) {
  const pic = ART.img && {shield: 'icon-shield', rocket: 'icon-rocket', mine: 'icon-mine'}[kind];
  const t = pic ? tex(pic) : iconTex[kind] || (iconTex[kind] = emojiTexture(emoji));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false, transparent: true})); s.scale.set(2.2, 2.2, 1); s.renderOrder = 10;
  return s;
}
