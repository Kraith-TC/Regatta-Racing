/* ============================================================
   CONFIG / DEFAULTS
   ============================================================ */
import SAMPLE_BANK from '../../../data/questions-sample.csv';

export const GAME = 'answerregatta';
export const GAME_NAME = 'Answer Regatta';
export const ID_PREFIX = 'answerregatta-v1-';   // PeerJS id = prefix + room code
export const MAX_PLAYERS = Infinity;   // no cap: as many phones as scan in (the race view packs the lanes)
export { SAMPLE_BANK };

/** Boat colours, picked to stay distinct on blue water (after 15 boats colours repeat). */
export {BOAT_COLORS} from './garage.js';
export const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐰', '🐨', '🐧', '🦄', '🐙', '🦖', '🐳', '🦉', '🐢', '🦈', '🐬', '🦀', '🐶', '🐱'];

/** Items (original names; generic kart-style mechanics). */
export const ITEMS = {
  shield: {icon: '🛡️', color: '#3de7ff'},
  rocket: {icon: '🚀', color: '#ff5a2a'},
  mine: {icon: '💣', color: '#ff5a4a'},
};

export const SND_CATS = ['click', 'join', 'start', 'suspense', 'boost', 'slow', 'item', 'rocket', 'hit', 'mine', 'shield', 'win'];

export const DEF = {
  v3d: 2,
  lang: 'en', theme: 'day', quality: 'auto', camYaw: 46, boatSize: 125,   // boatSize: % of the old boat size on the TV   // camYaw: how far the TV camera is turned from the side view towards the finish (0-60 degrees)
  // play
  qTime: 20, garage: true, boatImg: false, autoNext: false, nextDelay: 6, moveSec: 4.5, stepDist: 20, maxQ: 0, shuffleQ: true,
  finishPct: 75,          // finish line = this % of the distance a perfect, always-fastest boat would cover
  fastBonus: 50,          // extra % for the fastest correct answer (slowest correct gets +0)
  noAnsStep: 30,          // % of a normal step when a player does not answer
  wrongStep: 10,          // % of a normal step when a player answers wrong (slows down)
  itemEvery: 0,           // 0 = item boxes only on hard questions; N = also every N-th question
  itemW: {shield: 30, rocket: 40, mine: 30},
  rocketHit: 80, mineHit: 50,   // % of a step lost when hit
  shieldQs: 3,            // a shield lasts this many questions (or until it blocks one hit)
  botAcc: 70,
  // sound
  vol: 80, mute: false, ambient: true, music: true, musicSrc: 'pirate', musicVol: 40, musicRev: 0,   // background music: built-in 8-bit pirate jig or the teacher's file catVol: Object.fromEntries(SND_CATS.map(c => [c, 100])),
  // look
  sizes: {ui: 100, q: 100, board: 100, tags: 100},
  // network
  phoneUrl: '', peerServer: '', fbUrl: '', fbKey: '', fbAuthDomain: '', room: '',
  howtoSeen: false, bank: SAMPLE_BANK, bankId: '', bankName: '', banks: [],
};
