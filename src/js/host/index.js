/* ============================================================
   HOST INIT (the TV tab; also a complete single-tab game when opened plainly)
   ?tv=1 hides every teacher button (the teacher tab ?ctl=1 drives it)
   ============================================================ */
import {G, saveP, loadSession, reloadBank, loadPrefs, KEY_P} from './state.js';
import {$, $$} from '../core/util.js';
import {t, setLang, getLang} from '../core/i18n.js';
import {AU} from '../core/audio.js';
import {LS} from '../core/storage.js';
import {URLP} from '../net/transport.js';
import {SCENE} from '../scene/scene.js';
import {launchTwoScreens} from './twoscreen.js';
import * as E from './engine.js';
import {UI, computeK, applySizes, phoneLink} from './ui.js';
import {startHost, kick} from './net.js';
import {fbBase} from '../net/firebase-relay.js';
import {CLOUD, startCloud, reconfig} from '../net/cloud.js';
import {openSettings, buildSettings, setSettingsHooks, openSize, showHowto, makeDraggable} from './settings.js';
import {formatTypedAnswer} from '../core/questions.js';

const IS_TV = URLP.get('tv') === '1';

export function applyPrefs(what = 'all') {
  const P = G.P;
  setLang(P.lang); document.body.dataset.theme = P.theme; applySizes(); AU.setVol();
  if (SCENE.ok && (what === 'all' || what === 'theme') && SCENE.themeName !== P.theme) SCENE.setTheme(P.theme);
  if (SCENE.ok && (what === 'all' || what === 'quality')) SCENE.setAutoQuality(P.quality);
  if (SCENE.ok && what === 'all') SCENE.setYaw(P.camYaw ?? 44);
  if (what === 'size-live' || what === 'size') { UI._qKey = null; }
  UI._qKey = null; if (SCENE.ok) E.syncScene(); UI.renderAll();
}
const BTN = {
  bMain: () => { if (G.S.phase === 'end') { if (E.skipFinale()) return; if ($('#winner').classList.contains('hide')) UI.showWinner(); else E.newGame(); } else E.mainAction(); },
  bPause: () => E.togglePause(),
  bUndo: () => E.undo(),
  bPlayers: () => UI.openPlayers(),
  bSet: () => openSettings(),
  bAcct: () => openSettings('acct'),
  bHow: () => showHowto(0),
  bSize: () => openSize(),
  bMute: () => UI.toggleMute(),
  bMusic: () => UI.toggleMusic(),
  bLang: () => UI.toggleLang(),
  bFull: () => toggleFull(),
  bTwo: () => launchTwoScreens(),
  bNew: async () => { if (await UI.confirm(t('confirmNew'))) E.newGame(); },
  bEnd: async () => { if (G.S.phase !== 'lobby' && await UI.confirm(t('confirmEnd'))) E.endGame(); },
  bBots: () => E.addBots(2),
  bNoBots: () => E.clearBots(),
  wBack: () => UI.hideWinner(),
  wNew: () => E.newGame(),
};
export function toggleFull() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); }

/* ---------- link with the teacher tab ---------- */
let CHN = null;
function snap() {
  const s = G.S, q = E.curQ();
  const perm = s.perm || (q ? q.opts.map((_, i) => i) : []);
  const opts = q && !q.typed ? perm.map((i, k) => ({L: 'ABCD'[k], text: q.opts[i], ok: i === 0, n: Object.values(s.ans).filter(a => a.c === i).length})) : [];
  const aOf = pid => { const a = s.ans[pid]; if (!a) return null; return {ok: a.ok, t: +(a.t / 1000).toFixed(1), c: q && !q.typed ? 'ABCD'[perm.indexOf(a.c)] || '?' : String(a.c)}; };
  return {t: 'snap', phase: s.phase, qi: s.qi, total: s.order.length, paused: s.paused, room: G.P.room, net: G.NET.status, link: phoneLink(),
    q: q ? q.q : '', ans: q ? formatTypedAnswer(q) : '', hard: s.hard, nAns: Object.keys(s.ans).length, nOn: E.onlineIds().length, undo: G.undo.length,
    players: Object.entries(s.players).map(([pid, p]) => ({pid, name: p.name, color: UI.color(p), prog: +p.prog.toFixed(2), online: p.online || p.bot, bot: p.bot, item: p.item, correct: p.correct, lane: p.lane, type: p.boat && p.boat.type, a: aOf(pid)})), finale: !!s.finale, opts, autoNext: !!G.P.autoNext, mute: !!G.P.mute, music: !!G.P.music,
    F: s.F, bank: G.BANK.length, qrZoom: !$('#qrZoom').classList.contains('hide'), qrScale: UI._qrScale || 1};
}
function viewCmd(z) {
  if (!SCENE.ok) return;
  if (z === 'in') SCENE.viewBy(1.35, 0); else if (z === 'out') SCENE.viewBy(1 / 1.35, 0);
  else if (z === 'l') SCENE.viewBy(1, -1); else if (z === 'r') SCENE.viewBy(1, 1); else SCENE.viewAuto();
}
function initView(stage) {
  const frame = () => { const r = stage.getBoundingClientRect(); return {cx: r.left + r.width / 2, hw: Math.max(50, r.width) / 2}; };
  stage.style.touchAction = 'none'; stage.style.cursor = 'grab';
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('selectstart', e => e.preventDefault());
  stage.addEventListener('wheel', e => {   // smooth: zoom by how far the wheel / touchpad moved, around the cursor
    e.preventDefault(); if (!SCENE.ok) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, f = frame();
    SCENE.zoomAt(Math.exp(-Math.max(-120, Math.min(120, dy)) * .0022), (e.clientX - f.cx) / f.hw);
  }, {passive: false});
  const ptr = new Map(); let pinch = 0;
  const gap = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    window.getSelection?.()?.removeAllRanges?.();
    const pan = e.button === 2 || e.shiftKey;   // Left-drag rotates the 3D view; Right-drag or Shift+Left-drag pans along the track
    ptr.set(e.pointerId, {x: e.clientX, y: e.clientY, pan}); try { stage.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    stage.style.cursor = 'grabbing';
    SCENE.dragging = true; pinch = ptr.size === 2 ? gap() : 0;
  });
  const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = 0; if (!ptr.size) { SCENE.dragging = false; stage.style.cursor = 'grab'; } };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p || !SCENE.ok) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptr.size === 2) {   // pinch: zoom around the middle of the two fingers
      const [a, b] = [...ptr.values()], d = gap(), f = frame();
      if (pinch > 0 && d > 0) SCENE.zoomAt(d / pinch, ((a.x + b.x) / 2 - f.cx) / f.hw);
      pinch = d;
    } else if (dx || dy) {
      if (p.pan || e.shiftKey) SCENE.panPx(dx);
      else SCENE.orbitPx(dx, dy);
    }
  });
  stage.addEventListener('dblclick', () => viewCmd('auto'));
  $$('#zoomB [data-z]').forEach(b => b.onclick = () => viewCmd(b.dataset.z));
}
function initTvLink() {
  if (!('BroadcastChannel' in window)) return;
  CHN = new BroadcastChannel('answerregatta-ctl');
  CHN.onmessage = e => {
    const m = e.data || {};
    if (m.t === 'ping') CHN.postMessage(snap());
    else if (m.t === 'cmd') {
      AU.init();
      const c = m.c;
      if (c === 'main') BTN.bMain(); else if (c === 'pause') E.togglePause(); else if (c === 'undo') E.undo();
      else if (c === 'new') E.newGame(); else if (c === 'end') E.endGame(); else if (c === 'bots') E.addBots(2); else if (c === 'nobots') E.clearBots();
      else if (c === 'nudge') E.nudge(m.pid, m.d); else if (c === 'kick') kick(m.pid); else if (c === 'kickoff') E.kickOffline();
      else if (c === 'auto') { G.P.autoNext = !G.P.autoNext; saveP(); } else if (c === 'rename') E.renamePlayer(m.pid, m.name); else if (c === 'view') viewCmd(m.z); else if (c === 'qr') { if (m.act === 'toggle') UI.toggleQrZoom(); else if (m.act === 'in') UI.stepQrZoom(.2); else if (m.act === 'out') UI.stepQrZoom(-.2); else if (m.act === 'close') UI.closeQrZoom(); else UI.openQrZoom(); } else if (c === 'clearPlayers') E.clearPlayers(); else if (c === 'full') toggleFull(); else if (c === 'mute') UI.toggleMute(); else if (c === 'music') UI.toggleMusic();
      CHN.postMessage(snap());
    }
  };
  setInterval(() => CHN.postMessage(snap()), 500);
}
/* settings changed in the teacher tab: reload them here */
function onStorage(e) {
  if (e.key !== KEY_P) return;
  adoptPrefs(loadPrefs(LS.get(KEY_P, {})));
}
/** new settings arrived (teacher tab, or the cloud account): apply them to the running page */
function adoptPrefs(np) {
  const old = G.P;
  G.P = np; AU.bind(np);
  if (np.bank !== old.bank) { reloadBank(); if (G.S.phase === 'lobby') G.S.F = E.finishFor(np.maxQ > 0 ? Math.min(np.maxQ, G.BANK.length) : G.BANK.length); }
  if (np.fbUrl !== old.fbUrl || np.peerServer !== old.peerServer || np.room !== old.room) startHost();
  applyPrefs('all');
  if (!$('#settings').classList.contains('hide')) buildSettings();
}

export async function initHost() {
  const P = G.P;
  // a link with ?fb=<database host> sets up Firebase on this browser (settings are per browser, so a second computer needs it once)
  const fbq = URLP.get('fb');
  if (fbq && fbBase(fbq) && P.fbUrl !== fbBase(fbq)) { P.fbUrl = fbBase(fbq); saveP(); }
  const fbk = URLP.get('fbk'), fba = URLP.get('fba');   // the same link also carries the Firebase web key (sign-in) and auth domain
  if (fbk && P.fbKey !== fbk) { P.fbKey = fbk; saveP(); }
  if (fba && P.fbAuthDomain !== fba) { P.fbAuthDomain = fba; saveP(); }
  document.body.dataset.mode = 'host'; if (IS_TV) document.body.classList.add('tv');
  setLang(P.lang); computeK(); applySizes(); document.body.dataset.theme = P.theme;
  G.S = loadSession(); reloadBank();
  if (!G.S.order.length) G.S.F = E.finishFor(P.maxQ > 0 ? Math.min(P.maxQ, G.BANK.length) : G.BANK.length);
  AU.bind(P); AU.loadUploads();
  const stage = $('#stage');
  const ok = SCENE.init($('#gl'), {getFree: () => { const r = stage.getBoundingClientRect(); return {x: r.left, y: r.top, w: Math.max(50, r.width), h: Math.max(50, r.height)}; }, tags: $('#tags'), theme: P.theme, quality: P.quality});
  if (ok) SCENE.setYaw(P.camYaw ?? 44);
  if (!ok) $('#nogl').classList.remove('hide'); else initView(stage); UI.initQrZoom();
  if (ok) SCENE.pace = () => {   // how fast the sea streams past: slow in the lobby, steady while a question is open, fast when the boats boost
    const s = G.S, mv = document.body.classList.contains('moving');
    switch (s.phase) { case 'lobby': return 1.4; case 'countdown': return 3; case 'question': return s.paused ? 1.2 : 4.2; case 'review': return mv ? 10 : 4.2; case 'end': return s.finale ? 10 : 2.5; default: return 3; }
  };
  if (ok) { SCENE.setCourse(Math.max(2, Object.keys(G.S.players).length), G.S.F); E.syncScene(); for (const [pid, p] of Object.entries(G.S.players)) { SCENE.snap(pid, p.prog); if (p.shield >= 0) SCENE.shield(pid, true); } }
  for (const [id, fn] of Object.entries(BTN)) { const b = $('#' + id); if (b) b.onclick = () => { AU.init(); AU.play('click'); fn(); }; }
  $$('[data-close]').forEach(b => b.onclick = () => b.closest('.ovl, #sizeP').classList.add('hide'));
  makeDraggable($('#sizeP'), $('#sizeP .drag'));
  setSettingsHooks({
    changed: what => { if (what === 'size-live') { applySizes(); UI.fitQ(); return; } applyPrefs(what === 'theme' || what === 'quality' ? what : 'all'); },
    bank: () => { reloadBank(); if (G.S.phase === 'lobby') G.S.F = E.finishFor(P.maxQ > 0 ? Math.min(G.P.maxQ, G.BANK.length) : G.BANK.length); UI.renderAll(); },
    network: () => { startHost(); reconfig(); },
    confirm: txt => UI.confirm(txt),
    clearPlayers: async () => { if (await UI.confirm(t('clearP') + '?')) E.clearPlayers(); },
  });
  addEventListener('resize', () => { computeK(); UI._qKey = null; UI.renderAll(); });
  addEventListener('storage', onStorage);
  addEventListener('pointerdown', () => AU.init(), {once: true});
  addEventListener('keydown', e => {
    if (e.target.matches('input, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'f') toggleFull(); else if (k === 'm') UI.toggleMute(); else if (k === 'u') E.undo(); else if (k === 'p') E.togglePause();
    else if (k === ' ' || k === 'enter') { e.preventDefault(); BTN.bMain(); }
    else if (k === 'escape') $$('.ovl, #sizeP').forEach(o => o.classList.add('hide'));
  });
  setInterval(E.tick, 100); UI.timerLoop();
  initTvLink(); startHost(); applyPrefs('all');
  if (!IS_TV) {
    CLOUD.hooks.adopt = adoptPrefs;
    CLOUD.sub(() => { const b = $('#bAcct'); if (!b) return; const u = CLOUD.user; b.textContent = u ? (CLOUD.state === 'error' ? '👤⚠' : '👤✓') : '👤'; b.title = u ? `${u.name || u.email} · ${t('acSaved')} ${CLOUD.last ? new Date(CLOUD.last).toLocaleTimeString() : ''}` : t('tAcct'); });
    startCloud();
  }   // account + saved settings (the TV tab hears about changes through the storage event)
  if (G.S.phase === 'end') UI.showWinner();
  if (!P.howtoSeen && !IS_TV) showHowto(0);
  window.__AR = {G, E, SCENE, UI, CLOUD, saveP};   // handy for tests / console
  void getLang; void saveP; void buildSettings;
}
