/* ============================================================
   ITEM MESHES: mystery box, rocket, sea mine, bubble shield, item icons
   ============================================================ */
import * as THREE from 'three';
import {itemBoxTexture, emojiTexture} from './textures.js';
import {tex, ART} from './art.js';

export function makeItemBox() {
  const g = new THREE.Group();
  const tex = itemBoxTexture();
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), new THREE.MeshStandardMaterial({map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .45, transparent: true, opacity: .92, roughness: .2}));
  g.add(box);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.2, .09, 8, 48), new THREE.MeshBasicMaterial({color: '#fff6a0', transparent: true, opacity: .8}));
  halo.rotation.x = Math.PI / 2; g.add(halo);
  g.userData = {box, halo};
  return g;
}
export function makeRocket() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({color: '#e8322a', roughness: .35, metalness: .3});
  const white = new THREE.MeshStandardMaterial({color: '#f4f4f4', roughness: .3});
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 1.6, 12), red); b.rotation.z = -Math.PI / 2; g.add(b);
  const n = new THREE.Mesh(new THREE.ConeGeometry(.32, .7, 12), white); n.rotation.z = -Math.PI / 2; n.position.x = 1.15; g.add(n);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(.5, .04, .45), white); f.position.set(-.7, 0, 0);
    f.rotation.x = i * Math.PI / 2; f.geometry.translate(0, 0, .35); g.add(f);
  }
  const glow = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), new THREE.MeshBasicMaterial({color: '#ffc040'})); glow.position.x = -.85; g.add(glow);
  return g;
}
export function makeMine() {   // spiked sea mine: dark ball, horn spikes, red warning lamp
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(.7, 18, 14), new THREE.MeshStandardMaterial({color: '#2b3340', roughness: .45, metalness: .6}));
  g.add(body);
  const spike = new THREE.ConeGeometry(.15, .5, 8), mat = new THREE.MeshStandardMaterial({color: '#7b8798', roughness: .4, metalness: .7});
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1]];
  for (const d of dirs) {
    const v = new THREE.Vector3(...d).normalize(), m = new THREE.Mesh(spike, mat);
    m.position.copy(v).multiplyScalar(.88); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(m);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), new THREE.MeshBasicMaterial({color: '#ff3b2f'})); lamp.position.set(0, .74, 0); g.add(lamp);
  return g;
}
export function makeShield() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {uT: {value: 0}, uC: {value: new THREE.Color('#3de7ff')}},
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vP=position; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f=pow(1.-abs(dot(vN,vV)),2.2); float hex=.5+.5*sin(vP.x*6.+uT*3.)*sin(vP.y*6.-uT*2.)*sin(vP.z*6.); float a=f*.9+.08+hex*.07; gl_FragColor=vec4(uC*(1.+f),a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), mat); m.scale.set(3.2, 1.9, 2.2); m.position.y = .6;
  return m;
}
const iconTex = {};
export function itemIcon(kind, emoji) {
  const pic = ART.img && {shield: 'icon-shield', rocket: 'icon-rocket', mine: 'icon-mine'}[kind];
  const t = pic ? tex(pic) : iconTex[kind] || (iconTex[kind] = emojiTexture(emoji));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false, transparent: true})); s.scale.set(2, 2, 1); s.renderOrder = 10;
  return s;
}
