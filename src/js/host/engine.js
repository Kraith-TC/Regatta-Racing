/* ============================================================
   ENGINE: race rules
   lobby -> countdown -> question -> review -> question ... -> end
   Correct = boost (fastest correct = biggest boost), wrong = slow,
   no answer = cruise. Hard questions (or every N-th) carry an item box:
   everyone who answers it correctly gets an item (shield / rocket / sea mine).
   ============================================================ */
import {G, saveS, freshState, ranking, rankOf, freeLane, laneOrder} from './state.js';
import {ITEMS, AVATARS, MAX_PLAYERS, BOAT_COLORS} from '../core/config.js';
import {cleanBoat, randomBoat} from '../core/garage.js';
import {typedOk, optOrder, formatTypedAnswer, numberBlanks} from '../core/questions.js';
import {shuffle, mkCode, rnd, clamp} from '../core/util.js';
import {AU} from '../core/audio.js';
import {t} from '../core/i18n.js';
import {SCENE} from '../scene/scene.js';
import {ART} from '../scene/art.js';
import {UI} from './ui.js';
import {sendTo, broadcast, NETH} from './net.js';

const now = () => performance.now();
const P = () => G.P;
const S = () => G.S;
export const curQ = () => G.BANK[S().order[S().qi]];

/* ---------- derived numbers ---------- */
export function maxStep() { return 1 + P().fastBonus / 100; }
export function finishFor(nQ) { return Math.max(4, nQ * maxStep() * clamp(P().finishPct, 20, 100) / 100); }
export function activeIds() { return Object.keys(S().players); }
export function onlineIds() { return Object.entries(S().players).filter(([, p]) => p.online).map(([id]) => id); }

/* ---------- players ---------- */
/** main colours already used by other boats */
export const takenColors = except => Object.entries(S().players).filter(([id, q]) => id !== except && q.boat).map(([, q]) => q.boat.c1);
/** tell every connected phone which main colours are currently taken by other players */
export function broadcastTaken(except = null) {
  broadcast(id => id === except ? null : {t: 'taken', taken: takenColors(id)});
}
/** sanitise a boat config from a phone and make sure its main colour is unique in this race without jumping unexpectedly */
export function fitBoat(pid, cfg, wantColorChange = true) {
  const cur = S().players[pid]?.boat?.c1;
  const b = cleanBoat(cfg), used = takenColors(pid);
  // If the player only changed an accessory (or kept their existing colour), NEVER steal their colour away!
  if (cur && (!wantColorChange || b.c1 === cur)) { b.c1 = cur; return b; }
  // If they tried to pick a colour already taken by another boat, keep their own current colour first instead of jumping to index 0
  if (used.includes(b.c1)) {
    b.c1 = (cur && !used.includes(cur)) ? cur : (BOAT_COLORS.find(c => !used.includes(c)) || cur || b.c1);
  }
  return b;
}
export function setBoat(pid, cfg, part = '') {
  const p = S().players[pid]; if (!p || S().phase !== 'lobby' || P().garage === false) return false;
  const prevC1 = p.boat?.c1;
  p.boat = fitBoat(pid, cfg, !part || part === 'c1' || part === 'dice');
  if (p.boat.c1 !== prevC1) broadcastTaken(pid);
  syncScene(); UI.renderAll(); saveS(); return true;
}
export function addPlayer(pid, name, bot = false, boat = null) {
  const s = S(); let p = s.players[pid];
  if (p) { p.name = name; p.online = true; if (boat && s.phase === 'lobby' && P().garage !== false) p.boat = fitBoat(pid, boat, false); broadcastTaken(pid); return p; }
  if (Object.keys(s.players).length >= MAX_PLAYERS) return null;   // MAX_PLAYERS is Infinity: no cap
  const lane = freeLane(); if (lane < 0) return null;
  p = s.players[pid] = {name, lane, prog: 0, item: null, shield: -1, correct: 0, online: true, bot, av: AVATARS[lane % AVATARS.length], joinedAt: Date.now(), last: null};
  { const used = takenColors(pid); const c1 = BOAT_COLORS.find(c => !used.includes(c)) || BOAT_COLORS[lane % BOAT_COLORS.length]; p.boat = boat && P().garage !== false ? fitBoat(pid, boat, true) : (bot ? randomBoat(c1) : cleanBoat({...randomBoat(c1), c1})); if (!boat) p.boat.c1 = c1; }
  if (s.phase !== 'lobby') { p.prog = 0; p.late = true; }   // late joiner starts at 0 hidden progress; rank is calculated from hidden score
  syncScene(); broadcastTaken(pid); return p;
}
export function removePlayer(pid) {
  delete S().players[pid]; delete S().ans[pid];
  broadcastTaken(); syncScene(); UI.renderAll(); saveS(); checkAllAnswered();
}
export function renamePlayer(pid, name) {
  const p = S().players[pid], nm = String(name || '').normalize('NFC').replace(/[<>]/g, '').trim().slice(0, 20); if (!p || !nm) return;
  p.name = nm; sendTo(pid, {t: 'welcome', pid, sid: S().sid, ...meFor(pid), phase: S().phase});
  syncScene(); UI.renderAll(); saveS();
}
export function addBots(n = 2) {
  for (let i = 0; i < n; i++) { const id = 'bot_' + mkCode(6), k = Object.values(S().players).filter(p => p.bot).length + 1; if (!addPlayer(id, 'Bot ' + k, true)) break; }
  AU.play('join'); broadcastTaken(); UI.renderAll(); saveS();
}
export function clearBots() { for (const id in S().players) if (S().players[id].bot) delete S().players[id]; broadcastTaken(); syncScene(); UI.renderAll(); saveS(); }
export function kickOffline() { for (const id in S().players) { const p = S().players[id]; if (!p.online && !p.bot) delete S().players[id]; } broadcastTaken(); syncScene(); UI.renderAll(); saveS(); }
export function nudge(pid, d) {   // teacher fix: move a boat forward / back by d steps
  const p = S().players[pid]; if (!p) return;
  p.prog = Math.max(0, p.prog + d); SCENE.moveTo(pid, p.prog, d > 0 ? 'boost' : 'hit', 900); afterMove();
}
export function syncScene() {
  ART.img = P().boatImg !== false; SCENE.setUnit(P().stepDist); SCENE.setBoatSize(P().boatSize);
  SCENE.syncBoats(laneOrder().map(([pid, p]) => ({pid, color: UI.color(p), boat: p.boat, name: p.name, prog: p.prog, online: p.online || p.bot})));
  refreshTags();
}
export function refreshTags() { ranking().forEach((pid, i) => { const p = S().players[pid]; SCENE.setTag(pid, i + 1, p.item ? ITEMS[p.item].icon : ''); }); }

/* ---------- flow ---------- */
export async function startGame() {
  const s = S();
  if (!G.BANK.length) { UI.say(t('noQ')); return; }
  if (!Object.keys(s.players).length) { UI.say(t('needP')); return; }
  AU.init();
  let order = G.BANK.map((_, i) => i); if (P().shuffleQ) order = shuffle(order);
  if (P().maxQ > 0) order = order.slice(0, P().maxQ);
  Object.assign(s, {order, qi: -1, F: finishFor(order.length), winner: null, ans: {}, paused: false, phase: 'countdown', gen: s.gen + 1});
  G.undo.length = 0;
  for (const [pid, p] of Object.entries(s.players)) { Object.assign(p, {prog: 0, item: null, shield: -1, correct: 0, last: null}); SCENE.shield(pid, false); SCENE.snap(pid, 0); }
  SCENE.clearFx(); SCENE.setCourse(Math.max(2, Object.keys(s.players).length), s.F); syncScene();
  broadcast(pid => ({t: 'wait', ...meFor(pid)}));
  for (const pid in s.players) sendTo(pid, {t: 'item', item: null});
  UI.renderAll(); saveS();
  const g = s.gen;
  AU.play('start');
  for (const n of ['3', '2', '1']) { UI.banner(n, 'count'); AU.play('suspense'); await new Promise(r => setTimeout(r, 800)); if (s.gen !== g) return; }
  UI.banner(t('go'), 'go'); AU.play('boost');
  const dash = clamp(9 / (P().stepDist || 20), .15, .6);   // every boat dashes clear of the start gate, so the gate never hides a boat on question 1
  for (const pid in s.players) SCENE.moveTo(pid, dash, 'boost', 1200);
  for (const p of Object.values(s.players)) p.prog = dash;
  await new Promise(r => setTimeout(r, 900)); if (s.gen !== g) return;
  nextQuestion();
}
export function nextQuestion() {
  const s = S(); clearTimeout(s._autoT);
  if (s.phase === 'end') return;
  if (s.qi + 1 >= s.order.length || Object.values(s.players).some(p => p.prog >= s.F - 1e-6)) { endGame(); return; }
  s.qi++; s.gen++;
  const q = curQ(), anyHard = G.BANK.some(x => x.hard), every = P().itemEvery || (anyHard ? 0 : 4);
  s.hard = !!q.hard || (every > 0 && (s.qi + 1) % every === 0);
  s.perm = optOrder(q, shuffle);   // one order for the TV and every phone, so letters match
  s.ans = {}; s.qStart = now(); s.qDur = P().qTime * 1000; s.paused = false; s.phase = 'question';
  // a shield that blocked a hit during the last question is used up now (an unbroken shield stays up)
  for (const [pid, p] of Object.entries(s.players)) if (p.shield >= 0 && s.qi > p.shield) { p.shield = -1; SCENE.shield(pid, false); }
  SCENE.itemBox(s.hard); if (s.hard) { AU.play('item'); setTimeout(() => UI.hardGlow(true, true), 50); }
  for (const pid in s.players) sendTo(pid, qPayload(pid));
  scheduleBots();
  UI.renderAll(); saveS();
}
export function qPayload(pid) {
  const s = S(), q = curQ(); if (!q) return null;
  const perm = s.perm || q.opts.map((_, i) => i);
  const blanks = q.typed ? (q.blanks ? q.blanks.length : 1) : 0;
  return {t: 'q', qi: s.qi, n: s.qi + 1, total: s.order.length, text: numberBlanks(q.q, blanks), typed: !!q.typed, blanks, hard: s.hard,
    opts: q.typed ? [] : perm.map(i => [i, q.opts[i]]), remain: remaining(), paused: s.paused, ...meFor(pid)};
}
export function remaining() { const s = S(); return s.paused ? s.pausedLeft : Math.max(0, s.qDur - (now() - s.qStart)); }
export function meFor(pid) { const p = S().players[pid]; return p ? {rank: rankOf(pid), of: Object.keys(S().players).length, color: UI.color(p), boat: p.boat, taken: takenColors(pid), garage: P().garage !== false, art: P().boatImg !== false, lane: p.lane, item: p.item, name: p.name, mates: matesFor(pid)} : {}; }
/** other players a phone may aim at: best place first; `auto` = who the item would hit by default */
function matesFor(pid) {
  const s = S(), r = ranking(), it = s.players[pid] && s.players[pid].item; if (it !== 'rocket' && it !== 'mine') return [];
  const auto = it === 'rocket' ? nearest(pid, true) : (nearest(pid, false) || nearest(pid, true));
  return r.filter(id => id !== pid && s.players[id]).map(id => ({pid: id, name: s.players[id].name, color: UI.color(s.players[id]), rank: r.indexOf(id) + 1, auto: id === auto, shield: s.players[id].shield >= 0}));
}

export function onAnswer(pid, qi, c, text) {
  const s = S(), p = s.players[pid];
  if (!p || s.phase !== 'question' || qi !== s.qi || s.ans[pid] || s.paused) return;
  const q = curQ(); let ok;
  if (q.typed) ok = typedOk(q, text); else ok = +c === 0;
  s.ans[pid] = {ok, t: now() - s.qStart, c: q.typed ? String(text || '').slice(0, 160) : +c};
  sendTo(pid, {t: 'ack'});
  UI.renderAnswered(); checkAllAnswered();
}
function checkAllAnswered() {
  const s = S(); if (s.phase !== 'question') return;
  const on = onlineIds(); if (on.length && on.every(id => s.ans[id])) { const g = s.gen; setTimeout(() => { if (s.gen === g && s.phase === 'question') resolve(); }, 500); }
}
export function tick() {
  const s = S(); if (!s || s.phase !== 'question' || s.paused) return;
  const left = remaining();
  const sec = Math.ceil(left / 1000); if (sec !== s._lastSec) { s._lastSec = sec; if (sec <= 5 && sec > 0) AU.play('suspense'); }
  if (left <= 0) resolve();
}
export function togglePause() {
  const s = S(); if (s.phase !== 'question') return;
  if (!s.paused) { s.pausedLeft = remaining(); s.paused = true; }
  else { s.paused = false; s.qStart = now() - (s.qDur - s.pausedLeft); }
  broadcast(() => ({t: 'pause', on: s.paused, remain: remaining()})); UI.renderAll();
}

/* ---------- results ---------- */
function snapshot() {
  const s = S(); G.undo.push(JSON.stringify({qi: s.qi, hard: s.hard, perm: s.perm, players: s.players, phase: s.phase}));
  if (G.undo.length > 50) G.undo.shift();
}
export function undo() {
  const s = S(), raw = G.undo.pop(); if (!raw) return;
  const o = JSON.parse(raw); clearTimeout(s._autoT); s.gen++;
  for (const [pid, p] of Object.entries(o.players)) if (s.players[pid]) Object.assign(s.players[pid], {prog: p.prog, item: p.item, shield: p.shield, correct: p.correct, last: p.last});
  s.qi = o.qi; s.hard = o.hard; s.perm = o.perm; s.phase = 'question'; s.ans = {}; s.qStart = now(); s.qDur = P().qTime * 1000; s.paused = true; s.pausedLeft = s.qDur; s.winner = null;
  SCENE.clearFx();
  for (const [pid, p] of Object.entries(s.players)) { SCENE.moveTo(pid, p.prog, 'hit', 800); SCENE.shield(pid, p.shield >= 0); sendTo(pid, {t: 'item', item: p.item, mates: matesFor(pid)}); sendTo(pid, qPayload(pid)); }
  SCENE.itemBox(s.hard); UI.hideWinner(); UI.renderAll(); refreshTags(); saveS();
}
/** weighted draw. The race leader is LEADER_SHIELD times as likely to get a shield (not always: a rocket or a mine can still come);
 *  a leader whose shield is already up gets no second one */
const LEADER_SHIELD = 3;
const pickItem = (leader = false, hasShield = false) => {
  const w = {...P().itemW};
  if (leader) w.shield = hasShield ? 0 : (+w.shield || 0) * LEADER_SHIELD;
  const keys = Object.keys(ITEMS), tot = keys.reduce((a, k) => a + Math.max(0, +w[k] || 0), 0);
  let r = Math.random() * (tot || 1);
  for (const k of keys) { r -= Math.max(0, +w[k] || 0); if (r <= 0) return k; }
  return 'rocket';
};
export function resolve() {
  const s = S(); if (s.phase !== 'question') return;
  snapshot();
  s.phase = 'review'; s.gen++; s.paused = false;
  const q = curQ(), ids = activeIds();
  const right = ids.filter(id => s.ans[id] && s.ans[id].ok).sort((a, b) => s.ans[a].t - s.ans[b].t);
  const n = right.length, fb = P().fastBonus / 100, ms = P().moveSec * 1000, gained = [], leader = ranking()[0];
  for (const id of ids) {
    const p = s.players[id], a = s.ans[id]; let d, kind;
    if (a && a.ok) { const i = right.indexOf(id), f = n > 1 ? 1 - i / (n - 1) : 1; d = 1 + fb * f; kind = i === 0 ? 'boostFast' : 'boost'; p.correct++; }
    else if (a) { d = P().wrongStep / 100; kind = 'slow'; }
    else { d = P().noAnsStep / 100; kind = 'cruise'; }
    if (a && a.ok && s.hard) { if (!p.item) { p.item = pickItem(id === leader, p.shield >= 0); gained.push({pid: id, item: p.item}); } else d += .25; }
    p.prog += d; p.last = {kind, ok: !!(a && a.ok), d, place: a && a.ok ? right.indexOf(id) + 1 : 0};
    SCENE.moveTo(id, p.prog, kind, ms * (kind === 'boostFast' ? 1 : kind === 'boost' ? 1.05 : 1.15));
  }
  if (s.hard) { if (gained.length) { SCENE.burstBox(gained, Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, v.icon]))); AU.play('item'); } else SCENE.itemBox(false); }
  AU.play(n ? 'boost' : 'slow');
  s.lastRes = {right, gained: gained.map(g => g.pid)};
  const correctText = formatTypedAnswer(q);
  for (const id of ids) {
    const p = s.players[id], a = s.ans[id];
    sendTo(id, {t: 'res', ok: !!(a && a.ok), answered: !!a, correct: correctText, kind: p.last.kind, place: p.last.place, item: gained.some(g => g.pid === id) ? p.item : null, ...meFor(id)});
  }
  UI.renderAll(); UI.reveal(); UI.setMoving(true); UI.hardGlow(false); refreshTags(); saveS();
  const g = s.gen;
  setTimeout(() => {
    if (s.gen !== g) return;
    afterMove(); UI.setMoving(false);
    const done = Object.values(s.players).some(p => p.prog >= s.F - 1e-6);
    if (done) { setTimeout(() => { if (s.gen === g) endGame(); }, 900); return; }
    if (P().autoNext) s._autoT = setTimeout(() => { if (s.gen === g && s.phase === 'review') nextQuestion(); }, P().nextDelay * 1000);
  }, ms + 200);
}
/** after boats moved: update ranks everywhere */
export function afterMove() { refreshTags(); UI.renderBoard(); UI.renderMini(); for (const id in S().players) sendTo(id, {t: 'pos', ...meFor(id)}); saveS(); }

/* ---------- items ---------- */
/** p.shield: -1 = none, SHIELD_UP = up until something hits it, a question index = it blocked during that question (blocks everything until the next one) */
export const SHIELD_UP = 1e9;
/** where a hit boat ends up: it slides back the full amount through open water, but every boat it falls behind halves what is left,
 *  so a runaway leader drops back to the pack without being thrown far behind it. Nobody else moves. */
export function pushBack(pid, back, players = S().players) {
  const me = players[pid], behind = Object.entries(players).filter(([id, q]) => id !== pid && q.prog < me.prog).map(([, q]) => q.prog).sort((a, b) => b - a);
  let pos = me.prog, left = back;
  for (const x of behind) {
    const gap = pos - x; if (left <= gap) break;
    pos = x; left = (left - gap) * .5;
  }
  return Math.max(0, pos - left);
}
const inPlay = () => ['question', 'review'].includes(S().phase);
function nearest(pid, ahead) {
  const s = S(), me = s.players[pid], r = ranking(), myR = r.indexOf(pid);
  const cands = r.filter((id, i) => id !== pid && (ahead ? i < myR : i > myR));
  if (!cands.length) return null;
  return ahead ? cands[cands.length - 1] : cands[0];   // the one right in front / right behind
  void me;
}
export async function useItem(pid, pick) {
  const s = S(), p = s.players[pid]; if (!p || !p.item || !inPlay()) return;
  const it = p.item; p.item = null; sendTo(pid, {t: 'item', item: null}); refreshTags();
  const g = s.gen;
  if (it === 'shield') {
    p.shield = SHIELD_UP; SCENE.shield(pid, true); AU.play('shield'); UI.itemFx('shield', p.name, '', UI.color(p)); UI.feed(`${ITEMS.shield.icon} ${p.name}`, UI.color(p)); saveS(); return;
  }
  const chosen = pick && pick !== pid && s.players[pick] ? pick : null;   // picked on the phone; else the old rule
  let target = chosen || (it === 'rocket' ? nearest(pid, true) : (nearest(pid, false) || nearest(pid, true)));
  if (it === 'rocket' && !target) {   // leader: rocket becomes a boost
    UI.itemFx('rocket', p.name, '', UI.color(p)); p.prog += .45; SCENE.moveTo(pid, p.prog, 'boost', 1400); SCENE.rocketBoost(pid, 1400); AU.play('rocket');
    UI.feed(`${ITEMS.rocket.icon} ${p.name} ⚡`, UI.color(p)); setTimeout(afterMove, 1500); return;
  }
  if (!target) return;
  const tp = s.players[target], blocked = tp.shield >= 0;
  AU.play(it === 'rocket' ? 'rocket' : 'mine'); UI.itemFx(it, p.name, tp.name, UI.color(p));
  UI.feed(`${ITEMS[it].icon} ${p.name} → ${tp.name}`, UI.color(p));
  await (it === 'rocket' ? SCENE.rocket(pid, target, blocked) : SCENE.mine(pid, target, blocked));
  if (!s.players[target]) return;
  UI.impact(!blocked);
  if (blocked) { if (tp.shield === SHIELD_UP) tp.shield = s.qi; AU.play('shield'); UI.banner(t('blocked'), 'blk'); }   // still blocks every throw of this question, gone at the next one
  else {
    const back = (it === 'rocket' ? P().rocketHit : P().mineHit) / 100;
    tp.prog = pushBack(target, back); SCENE.moveTo(target, tp.prog, 'hit', 1000); AU.play('hit'); UI.banner(t('hit'), 'hit');
    sendTo(target, {t: 'hit', by: p.name, item: it});
  }
  setTimeout(() => { afterMove(); void g; }, 1050);
}

/* ---------- bots ---------- */
function scheduleBots() {
  const s = S(), gen = s.gen, qi = s.qi;
  for (const [id, p] of Object.entries(s.players)) if (p.bot) {
    const d = rnd(.12, .8) * s.qDur;
    setTimeout(() => {
      if (s.gen !== gen || s.qi !== qi) return;
      const q = curQ(), ok = Math.random() * 100 < P().botAcc;
      onAnswer(id, qi, ok ? 0 : 1 + (Math.random() * Math.max(1, q.opts.length - 1) | 0), ok ? (q.answers || q.opts)[0] : 'x');
    }, d);
    if (p.item) setTimeout(() => { if (s.players[id] && s.players[id].item && inPlay()) useItem(id); }, rnd(2000, 9000));
  }
}

/* ---------- end ---------- */
let finT = [];
/** the grand finale: every boat sails home in order, zoom on the winner with fireworks, then the podium */
export function endGame() {
  const s = S(); if (s.phase === 'lobby' && s.qi < 0) return;
  if (s.phase === 'end') { newGame(); return; }   // End pressed again after the race: back to the waiting room for the next round
  clearTimeout(s._autoT); s.gen++; finT.forEach(clearTimeout); finT = [];
  if (!Object.keys(s.players).length) { s.phase = 'lobby'; UI.renderAll(); return; }
  s.phase = 'end'; const r = ranking(); s.winner = r[0]; const g = s.gen;
  SCENE.itemBox(false); UI.hardGlow(false);
  r.forEach((pid, i) => sendTo(pid, {t: 'end', place: i + 1, of: r.length, winner: s.players[s.winner].name, correct: s.players[pid].correct, total: s.qi + 1, ...meFor(pid)}));
  UI.hideWinner(); UI.renderAll(); UI.setMoving(true); saveS();
  // kept short (Ken: the wait for the winner + podium felt long): ~3.5 s sail home however many boats, ~3 s zoom + fireworks
  const n = r.length, base = 2000, step = n > 1 ? Math.min(220, 1300 / (n - 1)) : 0, runMs = base + (n - 1) * step + 200, zoomMs = 3000;
  s.finale = true;
  for (const [i, pid] of r.entries()) s.players[pid].prog = Math.max(s.players[pid].prog, s.F + 2.4 - i * .35);
  afterMove(); SCENE.finishRun(r, s.F, base, step); AU.play('boost'); UI.banner('🏁 ' + t('raceOver'), 'time');
  const at = (ms, fn) => finT.push(setTimeout(() => { if (s.gen === g && s.phase === 'end') fn(); }, ms));
  at(runMs, () => { SCENE.zoomOn(s.winner, zoomMs); AU.play('win'); });
  at(runMs + zoomMs - 400, () => { s.finale = false; UI.showWinner(); });
}
/** teacher presses the button during the finale: jump to the podium */
export function skipFinale() {
  const s = S(); if (s.phase !== 'end' || !s.finale) return false;
  finT.forEach(clearTimeout); finT = []; s.finale = false;
  for (const [pid, p] of Object.entries(s.players)) SCENE.snap(pid, p.prog);
  SCENE.zoomOn(s.winner, 2000); AU.play('win'); UI.showWinner(); return true;
}
export function newGame() {
  const s = S(); clearTimeout(s._autoT); s.gen++; finT.forEach(clearTimeout); finT = []; s.finale = false; UI.setMoving(false);
  Object.assign(s, {phase: 'lobby', qi: -1, order: [], ans: {}, winner: null, paused: false, hard: false});
  G.undo.length = 0;
  for (const [pid, p] of Object.entries(s.players)) { Object.assign(p, {prog: 0, item: null, shield: -1, correct: 0, last: null}); SCENE.shield(pid, false); SCENE.snap(pid, 0); sendTo(pid, {t: 'item', item: null}); }
  SCENE.clearFx(); SCENE.itemBox(false);
  s.F = finishFor(P().maxQ > 0 ? Math.min(P().maxQ, G.BANK.length) : G.BANK.length); SCENE.setCourse(Math.max(2, Object.keys(s.players).length), s.F);
  broadcast(pid => ({t: 'wait', ...meFor(pid), lobby: true}));
  UI.hideWinner(); syncScene(); UI.renderAll(); saveS();
}
export function clearPlayers() {
  broadcast(() => ({t: 'reset'}));
  Object.assign(G.S, freshState()); G.S.F = finishFor(G.BANK.length);
  syncScene(); UI.renderAll(); saveS();
  void NETH;
}
/** one button does the obvious next thing */
export function mainAction() {
  const ph = S().phase;
  if (ph === 'lobby') startGame();
  else if (ph === 'question') resolve();
  else if (ph === 'review') nextQuestion();
  else if (ph === 'end') { if (!skipFinale()) UI.hideWinner(); }
}
