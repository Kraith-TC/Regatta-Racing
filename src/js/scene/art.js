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
import shield from '../../../assets/images/icon-shield.webp';
import splash from '../../../assets/images/splash.webp';
import island from '../../../assets/images/island-1.webp';
import island2 from '../../../assets/images/island-2.webp';
import island3 from '../../../assets/images/island-3.webp';
import banner from '../../../assets/images/banner-finish.webp';
import bannerStart from '../../../assets/images/banner-start.webp';
import sky from '../../../assets/images/sky.webp';
import skySunset from '../../../assets/images/sky-sunset.webp';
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

import i_hat_wizard_ from '../../../assets/images/hat-wizard.webp';
import i_hat_nonla_ from '../../../assets/images/hat-nonla.webp';
import i_hat_astronaut_ from '../../../assets/images/hat-astronaut.webp';
import i_hat_dino_ from '../../../assets/images/hat-dino.webp';
import i_hat_shark_ from '../../../assets/images/hat-shark.webp';
import i_hat_cowboy_ from '../../../assets/images/hat-cowboy.webp';
import i_hat_straw_ from '../../../assets/images/hat-straw.webp';
import i_hat_viking_ from '../../../assets/images/hat-viking.webp';
import i_hat_party_ from '../../../assets/images/hat-party.webp';
import i_hat_captain_ from '../../../assets/images/hat-captain.webp';
import i_hat_grad_ from '../../../assets/images/hat-grad.webp';
import i_hat_propeller_ from '../../../assets/images/hat-propeller.webp';
import i_bow_narwhal_ from '../../../assets/images/bow-narwhal.webp';
import i_bow_tiger_ from '../../../assets/images/bow-tiger.webp';
import i_bow_hammerhead_ from '../../../assets/images/bow-hammerhead.webp';
import i_bow_dolphin_ from '../../../assets/images/bow-dolphin.webp';
import i_bow_penguin_ from '../../../assets/images/bow-penguin.webp';
import i_bow_icebreaker_ from '../../../assets/images/bow-icebreaker.webp';
import i_bow_cannon_ from '../../../assets/images/bow-cannon.webp';
import i_bow_lotus_ from '../../../assets/images/bow-lotus.webp';
import i_bow_ram_ from '../../../assets/images/bow-ram.webp';
import i_bow_unicorn_ from '../../../assets/images/bow-unicorn.webp';
import i_bow_swordfish_ from '../../../assets/images/bow-swordfish.webp';
import i_bow_croc_ from '../../../assets/images/bow-croc.webp';
import i_back_jet_ from '../../../assets/images/back-jet.webp';
import i_back_rocket_ from '../../../assets/images/back-rocket.webp';
import i_back_paddle_ from '../../../assets/images/back-paddle.webp';
import i_back_dragontail_ from '../../../assets/images/back-dragontail.webp';
import i_back_outboard_ from '../../../assets/images/back-outboard.webp';
import i_back_pedal_ from '../../../assets/images/back-pedal.webp';
import i_back_ice_ from '../../../assets/images/back-ice.webp';
import i_back_gold_ from '../../../assets/images/back-gold.webp';
import i_back_hover_ from '../../../assets/images/back-hover.webp';
import i_back_nitro_ from '../../../assets/images/back-nitro.webp';
import i_back_v8_ from '../../../assets/images/back-v8.webp';
import i_back_eco_ from '../../../assets/images/back-eco.webp';

const URL = {'hat-wizard': i_hat_wizard_, 'hat-nonla': i_hat_nonla_, 'hat-astronaut': i_hat_astronaut_, 'hat-dino': i_hat_dino_, 'hat-shark': i_hat_shark_, 'hat-cowboy': i_hat_cowboy_, 'hat-straw': i_hat_straw_, 'hat-viking': i_hat_viking_, 'hat-party': i_hat_party_, 'hat-captain': i_hat_captain_, 'hat-grad': i_hat_grad_, 'hat-propeller': i_hat_propeller_, 'bow-narwhal': i_bow_narwhal_, 'bow-tiger': i_bow_tiger_, 'bow-hammerhead': i_bow_hammerhead_, 'bow-dolphin': i_bow_dolphin_, 'bow-penguin': i_bow_penguin_, 'bow-icebreaker': i_bow_icebreaker_, 'bow-cannon': i_bow_cannon_, 'bow-lotus': i_bow_lotus_, 'bow-ram': i_bow_ram_, 'bow-unicorn': i_bow_unicorn_, 'bow-swordfish': i_bow_swordfish_, 'bow-croc': i_bow_croc_, 'back-jet': i_back_jet_, 'back-rocket': i_back_rocket_, 'back-paddle': i_back_paddle_, 'back-dragontail': i_back_dragontail_, 'back-outboard': i_back_outboard_, 'back-pedal': i_back_pedal_, 'back-ice': i_back_ice_, 'back-gold': i_back_gold_, 'back-hover': i_back_hover_, 'back-nitro': i_back_nitro_, 'back-v8': i_back_v8_, 'back-eco': i_back_eco_, 'icon-mine': i_icon_mine, 'icon-shield': shield, 'boom': i_boom, 'rocket-fly': i_rocket_fly, 'trophy': i_trophy, 'podium': i_podium, 'medal-silver': i_medal_silver, 'medal-bronze': i_medal_bronze, 'hat-crown': i_hat_crown, 'hat-pirate': i_hat_pirate, 'hat-cap': i_hat_cap, 'hat-helmet': i_hat_helmet, 'back-fan': i_back_fan, 'flag-star': i_flag_star, 'flag-heart': i_flag_heart, 'flag-bolt': i_flag_bolt, 'flag-smile': i_flag_smile, 'flag-crown': i_flag_crown, 'flag-anchor': i_flag_anchor, 'flag-paw': i_flag_paw, 'flag-music': i_flag_music, 'boat-speed': speed, 'boat-boost': boost, 'boat-cat': cat, 'boat-jetski': jetski, 'boat-sail': sail, 'boat-duck': duck,
  'bow-shark': shark, 'bow-dragon': dragon, 'back-twin': twin, 'icon-rocket': rocket, splash, 'island-1': island, 'island-2': island2, 'island-3': island3, 'banner-finish': banner, 'banner-start': bannerStart, sky, 'sky-sunset': skySunset, water, foam};
const cache = {};
/** shared art switch: false = full 3D models built with Three.js (default), true = legacy 2D pictures */
export const ART = {img: false};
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
