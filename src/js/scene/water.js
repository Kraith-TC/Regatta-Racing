/* ============================================================
   SEA: 3D vertex-displaced stylized tropical ocean shader
   - Dense non-uniform 3D mesh (packed tightly around the race course, stretching to the horizon)
   - True 3D rolling wave crests + cross-chop in the vertex shader
   - Subsurface emerald wave-peak translucency, animated turquoise caustics,
     sky Fresnel reflection, golden sun-path sparkles, and broken white foam lace.
   ============================================================ */
import * as THREE from 'three';
import {tex} from './art.js';

export function makeSea(normals) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uT: {value: 0}, uDrift: {value: 0}, uN: {value: normals},
      uDeep: {value: new THREE.Color('#023e7d')}, uShallow: {value: new THREE.Color('#06a7ba')},
      uSky: {value: new THREE.Color('#8cdbff')}, uSun: {value: new THREE.Color('#ffffff')}, uSunDir: {value: new THREE.Vector3(0, 1, 0)},
      uScale: {value: .045}, uGlint: {value: 1}, uTex: {value: tex('water', {repeat: true})}, uTexAmt: {value: 0}, uTexMul: {value: new THREE.Vector3(1, 1, 1)},
    }]),
    vertexShader: `
      uniform float uT, uDrift;
      varying vec3 vW; varying vec3 vV; varying float vH;
      #include <fog_pars_vertex>
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        vec2 wp = w.xz + vec2(uDrift, 0.);
        float dist = length(cameraPosition.xz - w.xz);
        float atten = 1. - smoothstep(140., 850., dist);
        // Rolling wave sets (synchronised with SCENE.swell) + 3D ocean chop
        float cyc = mod(uT, 22.), env = smoothstep(0., 3., cyc) * (1. - smoothstep(10., 13., cyc));
        float swell = sin(wp.x * .075 + uT * .6) * .58 * env;
        float chop1 = sin(wp.x * .19 + wp.y * .14 + uT * 1.65) * .16;
        float chop2 = cos(wp.x * .11 - wp.y * .23 + uT * 1.25) * .13;
        float h = (swell + chop1 + chop2) * atten;
        w.y += h;
        vH = h;
        vW = w.xyz;
        vV = cameraPosition - w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uT, uDrift, uScale, uGlint, uTexAmt; uniform sampler2D uN, uTex; uniform vec3 uTexMul; uniform vec3 uDeep, uShallow, uSky, uSun, uSunDir;
      varying vec3 vW; varying vec3 vV; varying float vH;
      #include <fog_pars_fragment>
      vec3 nrm(vec2 p){ return texture2D(uN, p).xyz * 2. - 1.; }
      // Crisp procedural caustic lattice on clear tropical water
      float caustic(vec2 uv) {
        vec2 p = mod(uv * 6.28318, 6.28318) - 250.;
        vec2 i = p; float c = 1.; float inten = .005;
        for (int n = 0; n < 3; n++) {
          float t = uT * (1. - (3.2 / float(n + 1))) * .32;
          i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
          c += 1. / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
        }
        c /= 3.; c = 1.17 - pow(c, 1.4);
        return clamp(pow(abs(c), 7.), 0., 1.);
      }
      void main(){
        vec2 wp = vW.xz + vec2(uDrift, 0.);
        vec2 p = wp * uScale;
        vec3 n1 = nrm(p + vec2(uT * .02, uT * .012)), n2 = nrm(p * 1.95 + vec2(-uT * .014, uT * .022)), n3 = nrm(p * .36 + vec2(uT * .005, -uT * .007));
        vec3 n = normalize(vec3(n1.x + n2.x + n3.x * 1.5, 5.1, n1.y + n2.y + n3.y * 1.5));
        float dist = length(vV);
        float near = clamp(1. - dist / 700., 0., 1.);
        float cyc = mod(uT, 22.), env = smoothstep(0., 3., cyc) * (1. - smoothstep(10., 13., cyc));
        float ph = wp.x * .075 + uT * .6;
        float crest = pow(max(sin(ph + .55 * sin(wp.y * .05 + uT * .3)), 0.), 7.5) * env * near;
        n = normalize(n + vec3(1., 0., .15) * cos(ph) * env * 1.45 * near);

        vec3 V = normalize(vV);
        float fres = pow(1. - max(dot(n, V), 0.), 3.4);
        float far = smoothstep(65., 580., dist);
        vec3 water = mix(uShallow, uDeep, clamp(.22 + .52 * (1. - V.y) + .46 * far + n.x * .24, 0., 1.));

        // Crisp subsurface emerald glow on raised 3D wave crests + deeper trough contrast
        float sss = clamp(vH * 1.45, 0., 1.) * near;
        water += uShallow * sss * .22;
        water *= .86 + .26 * smoothstep(-.24, .24, n.z + n.x);

        // Crisp tropical caustics near the race lanes (not washed out)
        float caus = caustic(wp * .016 + n1.xy * .03) * clamp(1. - dist / 240., 0., 1.);
        water += mix(uShallow, vec3(.85, 1., 1.), .35) * caus * .16 * uGlint;

        if (uTexAmt > .001) {
          vec2 tp = wp * .05;
          vec3 img = (texture2D(uTex, tp + vec2(uT * .006, uT * .004)).rgb + texture2D(uTex, tp * .43 + vec2(-uT * .004, uT * .005) + .37).rgb) * .5;
          water = mix(water, img * uTexMul, clamp(uTexAmt * 1.1, 0., .45) * clamp(1. - dist / 850., .2, 1.));
        }

        vec3 col = mix(water, uSky, clamp(fres * .54, 0., .44));
        vec3 R = reflect(-V, n);
        float s = max(dot(R, normalize(uSunDir)), 0.);
        col += uSun * (pow(s, 240.) * 2.6 + pow(s, 36.) * .26 + pow(s, 10.) * .05) * uGlint;

        // Crisp sun sparkles & frothy wave-top foam lace
        float sparkle = smoothstep(.985, 1., n2.y * n1.y) * clamp(1. - dist / 280., 0., 1.);
        float chopFoam = smoothstep(.35, .58, vH + n1.x * .18) * clamp(1. - dist / 320., 0., 1.) * .34;
        col += vec3(sparkle * .58);
        float lace = texture2D(uN, wp * .026 + vec2(uT * .012, 0.)).x;
        float foamMask = clamp(crest * (.36 + .58 * smoothstep(.42, .76, lace)) + chopFoam * smoothstep(.38, .72, lace), 0., .86);
        col = mix(col, vec3(.98, .995, 1.), foamMask);

        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  // Non-uniformly subdivided plane: high 3D wave vertex density right over the race course, stretching to +/-4500 at horizon!
  const geo = new THREE.PlaneGeometry(2, 2, 170, 120);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i);
    pos.setX(i, Math.sign(ux) * Math.pow(Math.abs(ux), 2.1) * 4400 + 180);
    pos.setY(i, Math.sign(uy) * Math.pow(Math.abs(uy), 2.2) * 4200);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.frustumCulled = false;
  return m;
}
