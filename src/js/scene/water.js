/* ============================================================
   SEA: stylized tropical water shader
   two scrolling ripple normal maps, deep/shallow colour by view angle,
   sky-colour fresnel, sun glints, soft sparkle; tinted per theme.
   (Cheaper and brighter than a mirror reflection on classroom laptops.)
   ============================================================ */
import * as THREE from 'three';
import {tex} from './art.js';

export function makeSea(normals) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uT: {value: 0}, uDrift: {value: 0}, uN: {value: normals},
      uDeep: {value: new THREE.Color('#0a6f9a')}, uShallow: {value: new THREE.Color('#25d0d0')},
      uSky: {value: new THREE.Color('#8fd3ff')}, uSun: {value: new THREE.Color('#ffffff')}, uSunDir: {value: new THREE.Vector3(0, 1, 0)},
      uScale: {value: .045}, uGlint: {value: 1}, uTex: {value: tex('water', {repeat: true})}, uTexAmt: {value: 0}, uTexMul: {value: new THREE.Vector3(1, 1, 1)},
    }]),
    vertexShader: `
      varying vec3 vW; varying vec3 vV;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vV = cameraPosition - w.xyz;
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uT, uDrift, uScale, uGlint, uTexAmt; uniform sampler2D uN, uTex; uniform vec3 uTexMul; uniform vec3 uDeep, uShallow, uSky, uSun, uSunDir;
      varying vec3 vW; varying vec3 vV;
      #include <fog_pars_fragment>
      vec3 nrm(vec2 p){ return texture2D(uN, p).xyz * 2. - 1.; }
      void main(){
        vec2 wp = vW.xz + vec2(uDrift, 0.);   // the whole sea streams backward, so the boats feel like they are running
        vec2 p = wp * uScale;
        vec3 n1 = nrm(p + vec2(uT * .018, uT * .011)), n2 = nrm(p * 1.9 + vec2(-uT * .013, uT * .021)), n3 = nrm(p * .37 + vec2(uT * .004, -uT * .006));
        vec3 n = normalize(vec3(n1.x + n2.x + n3.x * 1.4, 7., n1.y + n2.y + n3.y * 1.4));
        // now and then a set of big waves rolls through (same maths as SCENE.swell, so the boats ride them)
        float cyc = mod(uT, 22.), env = smoothstep(0., 3., cyc) * (1. - smoothstep(10., 13., cyc));
        float ph = wp.x * .075 + uT * .6;   // crests lie across the track and travel against the boats (toward the start)
        float near = clamp(1. - length(vV) / 700., 0., 1.);
        float crest = pow(max(sin(ph + .6 * sin(wp.y * .05 + uT * .3)), 0.), 9.) * env * near;
        n = normalize(n + vec3(1., 0., 0.) * cos(ph) * env * 1.4 * near);
        vec3 V = normalize(vV);
        float fres = pow(1. - max(dot(n, V), 0.), 3.);
        float dist = length(vV);
        // clear turquoise close by, deep ocean blue towards the horizon, ripples shade the colour a little
        float far = smoothstep(60., 520., dist);
        vec3 water = mix(uShallow, uDeep, clamp(.18 + .5 * (1. - V.y) + .45 * far + n.x * .22, 0., 1.));
        water *= .9 + .2 * smoothstep(-.25, .25, n.z + n.x);
        vec2 tp = wp * .05; vec3 img = (texture2D(uTex, tp + vec2(uT * .006, uT * .004)).rgb + texture2D(uTex, tp * .43 + vec2(-uT * .004, uT * .005) + .37).rgb) * .5;
        water = mix(water, img * uTexMul, clamp(uTexAmt * 1.2, 0., .55) * clamp(1. - dist / 850., .2, 1.));
        vec3 col = mix(water, uSky, clamp(fres * .72, 0., .58));
        vec3 R = reflect(-V, n);
        float s = max(dot(R, normalize(uSunDir)), 0.);
        col += uSun * (pow(s, 180.) * 2.4 + pow(s, 28.) * .28 + pow(s, 8.) * .07) * uGlint;
        float sparkle = smoothstep(.984, 1., n2.y * n1.y) * clamp(1. - dist / 260., 0., 1.);
        float streak = smoothstep(.86, .99, n1.y * n2.x * 1.15) * clamp(1. - dist / 240., 0., 1.) * .14;
        col += vec3(sparkle * .55 + streak);
        float lace = texture2D(uN, wp * .02 + vec2(uT * .01, 0.)).x;   // broken-up foam on the wave crest
        col = mix(col, vec3(1.), clamp(crest * (.3 + .55 * smoothstep(.4, .75, lace)), 0., .85));
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), mat);
  m.rotation.x = -Math.PI / 2;
  return m;
}
