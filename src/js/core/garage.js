/* ============================================================
   GARAGE: boat customisation options (looks only, never speed)
   A boat config: {type, c1, c2, bow, top, back, flag, hat, trail}
   c1 = main colour (unique per race, also the player's colour on the TV), c2 = accent colour.
   ============================================================ */
export const BOAT_COLORS = [
  '#ff3b4f', '#ffb000', '#2fd06b', '#b36bff', '#ff6fd0', '#ff7a1a', '#00c2d1', '#f5f5f5',
  '#3d7bff', '#c8ff3d', '#8b5a2b', '#ff9e9e', '#1f9e5a', '#ffe14d', '#5b5bd6',
  '#00e5a3', '#ff2e93', '#7a5cff', '#38bdf8', '#a3e635', '#fb923c', '#e879f9', '#f43f5e', '#14b8a6',
];

export const BOAT_TYPES = ['speed', 'cat', 'jetski', 'sail', 'duck', 'unicorn', 'shark', 'banana', 'basket', 'sub'];
export const ACCENTS = ['#ffffff', '#1b2333', '#ffd23a', '#ff3b4f', '#3db8ff', '#2fd06b', '#b36bff', '#ff8a1a', '#ff6fd0', '#00c2d1', '#c0c7d1', '#8b5a2b'];
export const PARTS = {
  bow: ['plain', 'shark', 'dragon', 'ram', 'unicorn', 'swordfish', 'croc', 'narwhal', 'tiger', 'hammerhead', 'dolphin', 'penguin', 'icebreaker', 'cannon', 'lotus'],
  top: ['none', 'sail', 'canopy', 'spoiler', 'umbrella'],
  back: ['motor', 'twin', 'fan', 'jet', 'rocket', 'paddle', 'dragontail', 'hover', 'nitro', 'v8', 'eco', 'outboard', 'pedal', 'ice', 'gold'],
  flag: ['star', 'heart', 'bolt', 'smile', 'crown', 'anchor', 'paw', 'music'],
  hat: ['helmet', 'cap', 'pirate', 'party', 'crown', 'captain', 'grad', 'propeller', 'wizard', 'nonla', 'astronaut', 'dino', 'shark', 'cowboy', 'straw', 'viking'],
  trail: ['white', 'rainbow', 'sparkle'],
};
export const FLAG_EMOJI = {star: '⭐', heart: '❤️', bolt: '⚡', smile: '😀', crown: '👑', anchor: '⚓', paw: '🐾', music: '🎵'};
export const PART_ICON = {
  type: {speed: '🚤', cat: '⛴️', jetski: '🛵', sail: '⛵', duck: '🦆', unicorn: '🦄', shark: '🦈', banana: '🍌', basket: '🧺', sub: '🤿'},
  bow: {plain: '▫️', shark: '🦈', dragon: '🐉', ram: '🔱', unicorn: '🦄', swordfish: '🗡️', croc: '🐊', narwhal: '🦭', tiger: '🐯', hammerhead: '🦈🔨', dolphin: '🐬', penguin: '🐧', icebreaker: '🧊', cannon: '🎉', lotus: '🪷'},
  top: {none: '✖️', sail: '⛵', canopy: '⛱️', spoiler: '🏎️', umbrella: '☂️'},
  back: {motor: '⚙️', twin: '⚙️⚙️', fan: '🌀', jet: '✈️', rocket: '🚀', paddle: '☸️', dragontail: '🔥', hover: '💨', nitro: '🧯', v8: '🏎️', eco: '🔋', outboard: '🛥️', pedal: '🚲', ice: '❄️', gold: '🥇'},
  flag: FLAG_EMOJI,
  hat: {helmet: '⛑️', cap: '🧢', pirate: '🏴‍☠️', party: '🥳', crown: '👑', captain: '⚓', grad: '🎓', propeller: '🚁', wizard: '🧙', nonla: '🌾', astronaut: '👨‍🚀', dino: '🦖', shark: '🦈', cowboy: '🤠', straw: '👒', viking: '🪓'},
  trail: {white: '🌊', rainbow: '🌈', sparkle: '✨'},
};
const pick = a => a[Math.random() * a.length | 0];
export function randomBoat(c1) {
  return {type: pick(BOAT_TYPES), c1: c1 || pick(BOAT_COLORS), c2: pick(ACCENTS), bow: 'plain', top: 'none', back: 'motor', flag: pick(PARTS.flag), hat: pick(PARTS.hat), trail: 'white'};
}
/** keep only known values (anything a phone sends is untrusted) */
export function cleanBoat(b) {
  b = b && typeof b === 'object' ? b : {};
  const one = (v, list, d) => list.includes(v) ? v : d;
  return {
    type: one(b.type, BOAT_TYPES, 'speed'), c1: one(b.c1, BOAT_COLORS, BOAT_COLORS[0]), c2: one(b.c2, ACCENTS, ACCENTS[0]),
    bow: one(b.bow, PARTS.bow, 'plain'), top: one(b.top, PARTS.top, 'none'), back: one(b.back, PARTS.back, 'motor'),
    flag: one(b.flag, PARTS.flag, 'star'), hat: one(b.hat, PARTS.hat, 'helmet'), trail: one(b.trail, PARTS.trail, 'white'),
  };
}
export const boatKey = b => b ? [b.type, b.c1, b.c2, b.bow, b.top, b.back, b.flag, b.hat, b.trail].join('|') : '';
