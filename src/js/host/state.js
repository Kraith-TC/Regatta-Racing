/* ============================================================
   HOST STATE: prefs (P), live game state (S), question bank, network
   Two localStorage keys: answerregatta_prefs (kept forever) and
   answerregatta_session (scores/positions, survives a reload).
   ============================================================ */
import {LS, deepMerge} from '../core/storage.js';
import {DEF, GAME, MAX_PLAYERS} from '../core/config.js';
import {parseBank} from '../core/questions.js';
import {mkCode} from '../core/util.js';

export const KEY_P = GAME + '_prefs', KEY_S = GAME + '_session';
export const G = {
  P: loadPrefs(LS.get(KEY_P, {})),
  S: null,
  BANK: [],
  NET: {peer: null, conns: new Map(), status: 'connecting', retries: 0},
  undo: [],
  onSaveP: null,   // set by the cloud account: called after every settings save
};
export function loadPrefs(saved) {
  saved = saved || {};   // old saves: the banana became the sea mine
  if (saved.itemW && 'banana' in saved.itemW) { saved.itemW.mine = saved.itemW.banana; delete saved.itemW.banana; }
  if ('bananaHit' in saved) { saved.mineHit = saved.bananaHit; delete saved.bananaHit; }
  // One-time upgrade from old 2D-sprite default saves to Full 3D Three.js models
  if ('bank' in saved && !saved.v3d) saved = {...saved, boatImg: false, v3d: 2};
  const p = deepMerge(DEF, saved);
  if (!p.bank || !String(p.bank).trim()) p.bank = DEF.bank;
  if (!Array.isArray(p.banks)) p.banks = [];
  return p;
}
export function freshState() {
  return {phase: 'lobby', players: {}, qi: -1, order: [], hard: false, ans: {}, qStart: 0, qDur: 0, paused: false, pausedLeft: 0,
    F: 20, winner: null, sid: mkCode(8), gen: 0, lastRes: null};
}
export function saveP() { LS.set(KEY_P, G.P); if (G.onSaveP) G.onSaveP(); }
let _t = 0;
export function saveS() {
  clearTimeout(_t);
  _t = setTimeout(() => { const c = {...G.S, ans: {}, gen: 0, savedAt: Date.now()}; LS.set(KEY_S, c); }, 150);
}
export function loadSession() {
  const s = LS.get(KEY_S, null);
  if (!s || !s.players || Date.now() - (s.savedAt || 0) > 6 * 3600e3) return freshState();
  const S = {...freshState(), ...s, ans: {}, paused: false};
  for (const p of Object.values(S.players)) { p.online = !!p.bot; if (p.item === 'banana') p.item = 'mine'; }
  if (S.phase === 'question' || S.phase === 'countdown') S.phase = S.qi >= 0 ? 'review' : 'lobby';
  return S;
}
export function reloadBank() { G.BANK = parseBank(G.P.bank).qs; return G.BANK; }

/* ---------- player helpers ---------- */
export const players = () => Object.entries(G.S.players);
export function laneOrder() { return players().sort((a, b) => a[1].lane - b[1].lane); }
export function freeLane() {
  const used = new Set(Object.values(G.S.players).map(p => p.lane));
  for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) return i;   // always ends: fewer players than lanes tried
  return -1;
}
/** ranking: furthest first; ties -> more correct answers -> lower lane */
export function ranking() {
  return players().sort((a, b) => (b[1].prog - a[1].prog) || (b[1].correct - a[1].correct) || (a[1].lane - b[1].lane)).map(([id]) => id);
}
export function rankOf(pid) { return ranking().indexOf(pid) + 1; }
