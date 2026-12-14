/* ============================================================
   ART: Ken's generated pictures (assets/images/*.webp, inlined as data URLs by the build).
   tex(name) -> THREE.Texture (ready flag in userData). Everything has a code-drawn fallback,
   so a missing picture only means the old look is used.
   ============================================================ */
import * as THREE from 'three';
import man from '../../../assets/images/manifest.json';
import speed from '../../../assets/images/boat-speed.webp';
import boost from '../../../assets/images/boat-boost.webp';
import cat from '../../../assets/images/boat-cat.webp';
import jetski from '../../../assets/images/boat-jetski.webp';
import sail from '../../../assets/images/boat-sail.webp';
import duck from '../../../assets/images/boat-duck.webp';
import shark from '../../../assets/images/bow-shark.webp';
import dragon from '../../../assets/images/bow-dragon.webp';
import twin from '../../../assets/images/back-twin.webp';
import rocket from '../../../assets/images/icon-rocket.webp';
import splash from '../../../assets/images/splash.webp';
import island from '../../../assets/images/island-1.webp';
import banner from '../../../assets/images/banner-finish.webp';
import sky from '../../../assets/images/sky.webp';
import foam from '../../../assets/images/foam.webp';
import water from '../../../assets/images/water.webp';

const URL = {'boat-speed': speed, 'boat-boost': boost, 'boat-cat': cat, 'boat-jetski': jetski, 'boat-sail': sail, 'boat-duck': duck,
  'bow-shark': shark, 'bow-dragon': dragon, 'back-twin': twin, 'icon-rocket': rocket, splash, 'island-1': island, 'banner-finish': banner, sky, water, foam};
const cache = {};
/** shared art switch: true = pictures, false = the 3D models built from code */
export const ART = {img: true};
export const size = name => man[name] || [1, 1];
/** raw colours (no sRGB conversion) for the tinted boat shader; sRGB for the rest */
export function tex(name, {raw = false, repeat = false} = {}) {
  const key = name + (raw ? ':raw' : '') + (repeat ? ':rep' : '');
  if (cache[key]) return cache[key];
  const t = new THREE.Texture(); t.userData.ready = false; cache[key] = t;
  t.colorSpace = raw ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const img = new Image();
  img.onload = () => { t.image = img; t.needsUpdate = true; t.userData.ready = true; };
  img.src = URL[name];
  return t;
}
