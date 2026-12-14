/* ============================================================
   ITEM MESHES: mystery box, rocket, banana, bubble shield, item icons
   ============================================================ */
import * as THREE from 'three';
import {itemBoxTexture, emojiTexture} from './textures.js';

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
export function makeBanana() {
  const pts = []; for (let i = 0; i <= 10; i++) { const a = -1 + i / 5; pts.push(new THREE.Vector3(a * .9, (1 - a * a) * .45, 0)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .2, 8);
  const pos = geo.attributes.position; const cols = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); const tip = Math.abs(x) > .78; cols.push(...(tip ? [.35, .22, .1] : [1, .84, .18])); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .5}));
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
  const t = iconTex[kind] || (iconTex[kind] = emojiTexture(emoji));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false, transparent: true})); s.scale.set(2, 2, 1); s.renderOrder = 10;
  return s;
}
