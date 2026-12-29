/* ============================================================
   BLENDER-PARTS: Loads all sculpted Blender .glb models (Sailor,
   8 Bow Figureheads, and all 10 Boat Hulls) inlined as base64,
   caches templates via GLTFLoader, and clones with live team colors
   & Three.js 512px PBR textures (teak, bamboo, riveted metal, fabric)!
   ============================================================ */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import sailorB64 from '../../../assets/models/sailor.glb';
import bowsB64 from '../../../assets/models/bows.glb';
import boatsMarineB64 from '../../../assets/models/boats_marine.glb';
import boatsFunB64 from '../../../assets/models/boats_fun.glb';

export const BLENDER_BOWS = new Set([
  'dragon', 'croc', 'shark', 'unicorn', 'tiger', 'ram', 'swordfish', 'dolphin',
]);
export const BLENDER_BOATS = new Set([
  'speed', 'cat', 'jetski', 'sail', 'sub', 'duck', 'unicorn', 'shark', 'banana', 'basket',
]);

const CACHE = new Map();
let readyPromise = null;

function b64ToBuf(b64) {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}

function parseGlb(loader, b64) {
  return new Promise((res, rej) => loader.parse(b64ToBuf(b64), '', res, rej));
}

function cacheGroup(gltf, names) {
  for (const key of names) {
    const obj = gltf.scene.getObjectByName(key);
    if (obj) {
      obj.position.set(0, 0, 0);
      CACHE.set(key, obj);
    }
  }
}

export function preloadBlenderParts() {
  if (readyPromise) return readyPromise;
  const loader = new GLTFLoader();
  readyPromise = Promise.all([
    parseGlb(loader, sailorB64).then(gltf => {
      const obj = gltf.scene.getObjectByName('Sailor') || gltf.scene;
      obj.position.set(0, 0, 0);
      CACHE.set('Sailor', obj);
    }),
    parseGlb(loader, bowsB64).then(gltf => cacheGroup(gltf, [...BLENDER_BOWS].map(k => 'bow_' + k))),
    parseGlb(loader, boatsMarineB64).then(gltf => cacheGroup(gltf, ['boat_speed', 'boat_cat', 'boat_jetski', 'boat_sail', 'boat_sub'])),
    parseGlb(loader, boatsFunB64).then(gltf => cacheGroup(gltf, ['boat_duck', 'boat_unicorn', 'boat_shark', 'boat_banana', 'boat_basket'])),
  ]).catch(err => { console.warn('GLB load failed:', err); });
  return readyPromise;
}

function cloneTinted(tpl, matsMap) {
  const clone = tpl.clone(true);
  clone.position.set(0, 0, 0);
  clone.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const swap = mat => {
      if (!mat || !matsMap) return mat;
      if (matsMap[mat.name]) return matsMap[mat.name];
      if (mat.name === 'mat_c1' && matsMap.c1) return matsMap.c1;
      if (mat.name === 'mat_c2' && matsMap.c2) return matsMap.c2;
      return mat;
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  return clone;
}

/** Synchronously attaches a sculpted Blender model if cached, or swaps it in as soon as parsed (~15ms). */
export function makeBlenderSlot(name, {c1, c2, mats = null, fallback = null, scale = 1} = {}) {
  const matsMap = mats ? {...mats, c1: mats.mat_c1 || c1, c2: mats.mat_c2 || c2} : {c1, c2};
  const slot = new THREE.Group();
  const tpl = CACHE.get(name);
  if (tpl) {
    const m = cloneTinted(tpl, matsMap);
    if (scale !== 1) m.scale.setScalar(scale);
    slot.add(m);
    return slot;
  }
  if (fallback) slot.add(fallback);
  preloadBlenderParts().then(() => {
    const t = CACHE.get(name);
    if (!t) return;
    if (fallback && fallback.parent === slot) slot.remove(fallback);
    const m = cloneTinted(t, matsMap);
    if (scale !== 1) m.scale.setScalar(scale);
    slot.add(m);
  });
  return slot;
}

preloadBlenderParts();
