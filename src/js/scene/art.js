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

import i_icon_mine from '../../../assets/images/icon-mine.webp';
import i_boom from '../../../assets/images/boom.webp';
import i_rocket_fly from '../../../assets/images/rocket-fly.webp';
import i_trophy from '../../../assets/images/trophy.webp';
import i_podium from '../../../assets/images/podium.webp';
import i_medal_silver from '../../../assets/images/medal-silver.webp';
import i_medal_bronze from '../../../assets/images/medal-bronze.webp';
import i_hat_crown from '../../../assets/images/hat-crown.webp';
import i_hat_pirate from '../../../assets/images/hat-pirate.webp';
import i_hat_cap from '../../../assets/images/hat-cap.webp';
import i_hat_helmet from '../../../assets/images/hat-helmet.webp';
import i_back_fan from '../../../assets/images/back-fan.webp';
import i_flag_star from '../../../assets/images/flag-star.webp';
import i_flag_heart from '../../../assets/images/flag-heart.webp';
import i_flag_bolt from '../../../assets/images/flag-bolt.webp';
import i_flag_smile from '../../../assets/images/flag-smile.webp';
import i_flag_crown from '../../../assets/images/flag-crown.webp';
import i_flag_anchor from '../../../assets/images/flag-anchor.webp';
import i_flag_paw from '../../../assets/images/flag-paw.webp';
import i_flag_music from '../../../assets/images/flag-music.webp';

const URL = {'icon-mine': i_icon_mine, 'boom': i_boom, 'rocket-fly': i_rocket_fly, 'trophy': i_trophy, 'podium': i_podium, 'medal-silver': i_medal_silver, 'medal-bronze': i_medal_bronze, 'hat-crown': i_hat_crown, 'hat-pirate': i_hat_pirate, 'hat-cap': i_hat_cap, 'hat-helmet': i_hat_helmet, 'back-fan': i_back_fan, 'flag-star': i_flag_star, 'flag-heart': i_flag_heart, 'flag-bolt': i_flag_bolt, 'flag-smile': i_flag_smile, 'flag-crown': i_flag_crown, 'flag-anchor': i_flag_anchor, 'flag-paw': i_flag_paw, 'flag-music': i_flag_music, 'boat-speed': speed, 'boat-boost': boost, 'boat-cat': cat, 'boat-jetski': jetski, 'boat-sail': sail, 'boat-duck': duck,
  'bow-shark': shark, 'bow-dragon': dragon, 'back-twin': twin, 'icon-rocket': rocket, splash, 'island-1': island, 'banner-finish': banner, sky, water, foam};
const cache = {};
/** shared art switch: true = pictures, false = the 3D models built from code */
export const ART = {img: true};
export const artUrl = name => URL[name];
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
