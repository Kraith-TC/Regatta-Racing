/* ============================================================
   FX: pooled particles (spray, smoke, fire, sparks, confetti)
   and pooled foam patches lying on the water (wakes, splashes)
   ============================================================ */
import * as THREE from 'three';
import {foamTexture} from './textures.js';
import {ART, tex} from './art.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor(scene, max = 3000) {
    this.max = max; this.n = 0; this.p = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.al = new Float32Array(max); this.sz = new Float32Array(max);
    this.shp = new Float32Array(max); this.ang = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.al, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.sz, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('shape', new THREE.BufferAttribute(this.shp, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('ang', new THREE.BufferAttribute(this.ang, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {uScale: {value: 600}},
      vertexShader: `attribute float alpha; attribute float size; attribute float shape; attribute float ang; varying float vA; varying float vShp; varying float vAng; varying vec3 vC; uniform float uScale;
        void main(){ vA=alpha; vShp=shape; vAng=ang; vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*uScale/-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; varying float vShp; varying float vAng; varying vec3 vC;
        void main(){ vec2 p=gl_PointCoord-.5; float a=0.;
          if(vShp<.5){ a=smoothstep(.5,.1,length(p))*vA; }
          else if(vShp<1.5){ vec2 ap=abs(p); float core=smoothstep(.20,.02,length(p)); float rays=smoothstep(.05,.0,ap.x*ap.y*14.)*smoothstep(.48,.04,max(ap.x,ap.y)); a=clamp(core+rays*.9,0.,1.)*vA; }
          else { float cs=cos(vAng), sn=sin(vAng); vec2 rp=vec2(p.x*cs-p.y*sn, p.x*sn+p.y*cs); a=(1.-smoothstep(.34,.40,abs(rp.x)))*(1.-smoothstep(.15,.22,abs(rp.y)))*vA; }
          if(a<.01) discard; gl_FragColor=vec4(vC,a); }`,
      transparent: true, depthWrite: false, vertexColors: true,
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
  }
  /** o: {x,y,z,vx,vy,vz,life,size,grow,color,g(ravity),drag,a,shape,rot,spin} */
  add(o) {
    if (this.p.length >= this.max) this.p.shift();
    const c = new THREE.Color(o.color || '#fff');
    this.p.push({x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, life: o.life || 1, max: o.life || 1,
      size: o.size || .4, grow: o.grow || 0, r: c.r, g: c.g, b: c.b, gr: o.g ?? 9, drag: o.drag ?? .98, a: o.a ?? 1,
      shape: o.shape || 0, rot: o.rot ?? rnd(0, 6.28), spin: o.spin || 0, c2: o.color2 ? new THREE.Color(o.color2) : null});
  }
  spray(x, y, z, n, dir = 0, power = 1) {
    for (let i = 0; i < n; i++) this.add({x, y, z, vx: rnd(-1.5, 1.5) + dir * rnd(1, 4), vy: rnd(2.5, 6) * power, vz: rnd(-2.5, 2.5), life: rnd(.5, 1.1), size: rnd(.25, .55), color: '#eaf8ff', g: 12, a: .85});
  }
  smoke(x, y, z, n, color = '#7a7f88') {
    for (let i = 0; i < n; i++) this.add({x: x + rnd(-.3, .3), y, z: z + rnd(-.3, .3), vx: rnd(-.6, .6), vy: rnd(.8, 2), vz: rnd(-.6, .6), life: rnd(.8, 1.8), size: rnd(.6, 1.1), grow: 1.6, color, g: -.3, drag: .96, a: .55});
  }
  fire(x, y, z, n) {
    for (let i = 0; i < n; i++) this.add({x, y, z, vx: rnd(-6, 6), vy: rnd(1, 9), vz: rnd(-6, 6), life: rnd(.35, .8), size: rnd(.6, 1.4), grow: -.6, color: '#ffd04a', color2: '#ff3a10', g: 2, drag: .9});
  }
  sparks(x, y, z, n, color = '#fff6a0', sp = 7) {
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), b = rnd(-1, 1); this.add({x, y, z, vx: Math.cos(a) * sp * rnd(.4, 1), vy: b * sp + 2, vz: Math.sin(a) * sp * rnd(.4, 1), life: rnd(.5, 1.1), size: rnd(.28, .55), color, g: 6, drag: .95, shape: 1}); }
  }
  confetti(x, y, z, n) {
    const cols = ['#ff3b4f', '#ffd23a', '#2fd06b', '#3db8ff', '#b36bff', '#ffffff', '#ff8a1a'];
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28); this.add({x, y, z, vx: Math.cos(a) * rnd(2, 9), vy: rnd(6, 16), vz: Math.sin(a) * rnd(2, 9), life: rnd(1.6, 3), size: rnd(.38, .66), color: cols[i % cols.length], g: 7, drag: .97, shape: 2, spin: rnd(-10, 10)}); }
  }
  boostBurst(x, y, z, color = '#3de7ff') {
    this.spray(x + 1, .3, z, 18, -1, 1.2);
    this.sparks(x - 1.5, y, z, 14, color, 5.5);
  }
  update(dt) {
    const k = Math.pow(1, dt); let j = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i]; q.life -= dt; if (q.life <= 0) { this.p.splice(i, 1); continue; }
      const d = Math.pow(q.drag, dt * 60);
      q.vx *= d; q.vy = q.vy * d - q.gr * dt; q.vz *= d;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.size = Math.max(.02, q.size + q.grow * dt);
      q.rot += q.spin * dt;
      if (q.y < 0 && q.gr > 0) { q.y = 0; q.vy *= -.15; q.life = Math.min(q.life, .15); }
    }
    for (const q of this.p) {
      const f = q.life / q.max;
      this.pos[j * 3] = q.x; this.pos[j * 3 + 1] = q.y; this.pos[j * 3 + 2] = q.z;
      let r = q.r, g = q.g, b = q.b; if (q.c2) { r = q.c2.r + (q.r - q.c2.r) * f; g = q.c2.g + (q.g - q.c2.g) * f; b = q.c2.b + (q.b - q.c2.b) * f; }
      this.col[j * 3] = r; this.col[j * 3 + 1] = g; this.col[j * 3 + 2] = b;
      this.al[j] = q.a * Math.min(1, f * 2.5); this.sz[j] = q.size; this.shp[j] = q.shape; this.ang[j] = q.rot; j++;
    }
    const g = this.pts.geometry; g.setDrawRange(0, j);
    for (const a of ['position', 'color', 'alpha', 'size', 'shape', 'ang']) g.attributes[a].needsUpdate = true;
    void k;
  }
}

const WHITE = [1, 1, 1];
/** Flat foam patches on the water (instanced; fade by colour with additive blending). */
export class Foam {
  constructor(scene, max = 1800) {
    this.max = max; this.list = [];
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this.codeTex = foamTexture();
    const mat = new THREE.MeshBasicMaterial({map: this.codeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff'});
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.renderOrder = 2; scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.v = new THREE.Vector3(); this.c = new THREE.Color(); this.up = new THREE.Vector3(0, 1, 0);
  }
  /** o: {x,z,vx,vz,s0,s1,life,a} */
  add(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({vx: 0, vz: 0, s0: 1, s1: 3, life: 2, a: .6, rot: Math.random() * 6.28, ...o, max: o.life || 2}); }
  ring(x, z, n = 10, r = 1.5, a = .5) { for (let i = 0; i < n; i++) { const t = i / n * 6.28; this.add({x: x + Math.cos(t) * r * .4, z: z + Math.sin(t) * r * .4, vx: Math.cos(t) * r, vz: Math.sin(t) * r, s0: 1, s1: 2.6, life: 1.6, a}); } }
  update(dt, drift = 0) {   // drift: how fast the sea streams backward (foam rides with the water)
    let j = 0;
    const want = ART.img && tex('foam').userData.ready ? tex('foam') : this.codeTex, mat = this.mesh.material;   // Ken's foam picture when available
    if (mat.map !== want) { mat.map = want; mat.needsUpdate = true; }
    for (let i = this.list.length - 1; i >= 0; i--) { const f = this.list[i]; f.life -= dt; if (f.life <= 0) this.list.splice(i, 1); }
    for (const f of this.list) {
      const k = 1 - f.life / f.max; f.x += (f.vx - drift) * dt; f.z += f.vz * dt; f.vx *= .985; f.vz *= .985;
      const s = f.s0 + (f.s1 - f.s0) * Math.sqrt(k);
      this.q.setFromAxisAngle(this.up, f.rot); this.s.set(s, 1, s); this.v.set(f.x, .045, f.z);
      this.m.compose(this.v, this.q, this.s); this.mesh.setMatrixAt(j, this.m);
      const a = f.a * (want === this.codeTex ? 1 : .42) * (k < .1 ? k / .1 : 1 - (k - .1) / .9); const cc = f.rgb || WHITE; this.c.setRGB(a * cc[0], a * cc[1], a * cc[2]); this.mesh.setColorAt(j, this.c); j++;
    }
    this.mesh.count = j; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
