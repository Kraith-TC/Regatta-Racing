/* ============================================================
   CONFIG / DEFAULTS
   ============================================================ */
import SAMPLE_BANK from '../../../data/questions-sample.csv';

export const GAME = 'answerregatta';
export const GAME_NAME = 'Answer Regatta';
export const ID_PREFIX = 'answerregatta-v1-';   // PeerJS id = prefix + room code
export const MAX_PLAYERS = 15;
export { SAMPLE_BANK };

/** One colour per lane (max 15), picked to stay distinct on blue water. */
export const BOAT_COLORS = ['#ff3b4f', '#ffb000', '#2fd06b', '#b36bff', '#ff6fd0', '#ff7a1a', '#00c2d1', '#f5f5f5',
  '#3d7bff', '#c8ff3d', '#8b5a2b', '#ff9e9e', '#1f9e5a', '#ffe14d', '#5b5bd6'];
export const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐰', '🐨', '🐧', '🦄', '🐙', '🦖', '🐳', '🦉', '🐢', '🦈', '🐬', '🦀', '🐶', '🐱'];

/** Items (original names; generic kart-style mechanics). */
export const ITEMS = {
  shield: {icon: '🛡️', color: '#3de7ff'},
  rocket: {icon: '🚀', color: '#ff5a2a'},
  banana: {icon: '🍌', color: '#ffd83d'},
};

export const SND_CATS = ['click', 'join', 'start', 'suspense', 'boost', 'slow', 'item', 'rocket', 'hit', 'banana', 'shield', 'win'];

export const DEF = {
  lang: 'en', theme: 'day', quality: 'auto',
  // play
  qTime: 20, autoNext: false, nextDelay: 6, anim: 3, maxQ: 0, shuffleQ: true,
  finishPct: 75,          // finish line = this % of the distance a perfect, always-fastest boat would cover
  fastBonus: 50,          // extra % for the fastest correct answer (slowest correct gets +0)
  noAnsStep: 30,          // % of a normal step when a player does not answer
  wrongStep: 10,          // % of a normal step when a player answers wrong (slows down)
  itemEvery: 0,           // 0 = item boxes only on hard questions; N = also every N-th question
  itemW: {shield: 30, rocket: 40, banana: 30},
  rocketHit: 80, bananaHit: 50,   // % of a step lost when hit
  shieldQs: 3,            // a shield lasts this many questions (or until it blocks one hit)
  botAcc: 70,
  // sound
  vol: 80, mute: false, ambient: true, catVol: Object.fromEntries(SND_CATS.map(c => [c, 100])),
  // look
  sizes: {ui: 100, q: 100, board: 100, tags: 100},
  // network
  phoneUrl: '', peerServer: '', fbUrl: '', room: '',
  howtoSeen: false, bank: SAMPLE_BANK,
};
