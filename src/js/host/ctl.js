/* ============================================================
   TEACHER TAB (?ctl=1): controls + answer key; the TV tab runs the game.
   Commands go over BroadcastChannel; settings go through localStorage.
   ============================================================ */
import {G} from './state.js';
import {$, $$, el, clamp} from '../core/util.js';
import {t, setLang, getLang} from '../core/i18n.js';
import {qrSVG} from '../core/qr.js';
import {ITEMS} from '../core/config.js';
import {computeK, applySizes, UI} from './ui.js';
import {playerCard, keepCards} from './pcard.js';
import {openSettings, setSettingsHooks, buildSettings, openSize, showHowto, makeDraggable} from './settings.js';
import {saveP, loadPrefs} from './state.js';
import {CLOUD, startCloud, reconfig} from '../net/cloud.js';
import {openTvWindow} from './twoscreen.js';

let CHN = null, SNAP = null, lastSnapAt = 0, TV = null, ctQrFor = '', ctQrZoom = 1;
const cmd = (c, extra) => CHN && CHN.postMessage({t: 'cmd', c, ...extra});
const toggleFull = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); };
const hasBots = s => !!s && s.players.some(p => p.bot);
/** the race buttons (Start / Next ...) act on the TV tab; New and End ask first, like on the one-screen host */
async function askThen(c, txt) { if (await UI.confirm(txt)) cmd(c); }

async function openTv() {
  TV = await openTvWindow();
  $('#ctHint').textContent = TV ? t('tvHint') : t('twoBlocked');
}
function render() {
  const s = SNAP, live = s && Date.now() - lastSnapAt < 2500;
  $('#ctTitle').textContent = t('ctlTitle');
  $('#ctTv').textContent = live ? '🟢 ' + t('ctlTvOk') + (s.room ? ' · ' + s.room : '') : '🔴 ' + t('ctlNoTv');
  $('#ctOpen').textContent = '📺 ' + t('openTv'); $('#ctLang').textContent = getLang() === 'en' ? 'VI' : 'EN';
  const btns = ['#ctMain', '#ctGo', '#ctPause', '#ctUndo', '#ctNew', '#ctEnd', '#ctBots', '#ctNoBots', '#ctMute', '#ctMusic', '#ctPlayers']; btns.forEach(b => $(b).disabled = !live);
  $('#ctNoBots').textContent = '🤖✕ ' + t('clearBots'); $('#ctNoBots').title = t('clearBots');
  $('#ctOpen').title = t('openTv');
  if (!s) return;
  $('#ctMain').textContent = {lobby: '▶ ' + t('start'), countdown: '…', question: '⏭ ' + t('skip'), review: s.qi + 1 >= s.total ? '🏁 ' + t('end') : '▶ ' + t('next'), end: s.finale ? '⏭ ' + t('skipFin') : '🔁 ' + t('nextRound')}[s.phase] || '▶';
  $('#ctGo').textContent = $('#ctMain').textContent; $('#ctGo').disabled = !live || s.phase === 'countdown';
  $('#ctNoBots').disabled = !live || !hasBots(s);
  $('#ctMute').textContent = s.mute ? '🔇' : '🔊'; $('#ctMusic').classList.toggle('off', !s.music); $('#ctMusic').title = t('music');
  $('#ctEnd').disabled = !live || s.phase === 'lobby';
  if (!$('#players').classList.contains('hide')) renderPlayers();
  $('#ctPause').textContent = s.paused ? '▶ ' + t('resume') : '⏸ ' + t('pause'); $('#ctPause').disabled = !live || s.phase !== 'question';
  $('#ctUndo').disabled = !live || !s.undo; $('#ctBots').textContent = '🤖 ' + t('addBots');
  $('#ctQn').textContent = s.qi >= 0 && s.phase !== 'lobby' ? `${t('q')} ${s.qi + 1} ${t('of')} ${s.total}${s.hard ? ' · 🎁 ' + t('hard') : ''}` : `${t('room')} ${s.room} · ${s.link}`;
  $('#ctQrBox').classList.toggle('hide', !s.link);
  if (s.link) {
    if (ctQrFor !== s.link) { ctQrFor = s.link; $('#ctQr').innerHTML = qrSVG(s.link); }
    $('#ctQrCode').textContent = s.room || '';
    $('#ctQrLbl').textContent = t('qrLate');
    $('#ctQrIn').title = t('qrZoomIn');
    $('#ctQrOut').title = t('qrZoomOut');
    $('#ctQrIn').disabled = ctQrZoom >= 2.2;
    $('#ctQrOut').disabled = ctQrZoom <= 0.7;
    $('#ctQrBox').style.setProperty('--cqz', ctQrZoom.toFixed(2));
  }
  $('#ctQt').textContent = s.phase === 'lobby' ? t('join') : s.q;
  $('#ctAns').textContent = s.phase === 'lobby' ? '' : '✔ ' + s.ans;
  $('#ctAnswered').textContent = s.phase === 'question' ? `${s.nAns}/${s.nOn} ${t('answered')}` : '';
  const ob = $('#ctOpts'); ob.innerHTML = '';
  (s.opts || []).forEach(o => ob.append(el('div', {class: 'opt' + (o.ok ? ' ok' : '')}, el('b', {text: o.L}), el('span', {text: o.text}), el('em', {text: o.n}))));
  $('#ctAuto').textContent = (s.autoNext ? '🔁 ✓ ' : '🔁 ') + t('autoNext');
  const box = $('#ctPl'); if (box.querySelector('input')) return;   // somebody is renaming
  const sig = [getLang(), s.phase, s.players.map(p => [p.pid, p.name, p.online, p.bot, p.item, p.correct, p.prog, p.type, p.color, p.a ? p.a.c + p.a.t : ''].join('~')).join('|')].join('#');
  if (box.dataset.sig === sig) return;   // unchanged: do not rebuild, so a click is never lost
  box.dataset.sig = sig; const cards = [];
  const inGame = s.phase !== 'lobby', rk = new Map([...s.players].sort((a, b) => b.prog - a.prog).map((p, i) => [p.pid, i + 1]));   // race position (hidden progress)
  // players who just answered float to the top, fastest first; the rest keep the race order
  [...s.players].sort((a, b) => !inGame ? a.lane - b.lane : (a.a && b.a) ? a.a.t - b.a.t || b.prog - a.prog : a.a ? -1 : b.a ? 1 : b.prog - a.prog).forEach(p => {
    const c = playerCard({pid: p.pid, name: p.name, color: p.color, type: p.type, online: p.online, bot: p.bot, correct: inGame ? p.correct : null, item: p.item, rank: inGame ? rk.get(p.pid) : 0,
      onRename: v => cmd('rename', {pid: p.pid, name: v}), onKick: () => cmd('kick', {pid: p.pid}), onNudge: inGame ? d => cmd('nudge', {pid: p.pid, d}) : null});
    if (p.a) c.querySelector('.pmid').append(el('span', {class: 'ans ' + (p.a.ok ? 'y' : 'n'), text: `${p.a.ok ? '✓' : '✗'} ${p.a.c} · ${p.a.t}s`}));
    else if (s.phase === 'question') c.querySelector('.pmid').append(el('span', {class: 'ans', text: '…'}));
    cards.push(c);
  });
  keepCards(box, cards); box.innerHTML = '';
  if (!s.players.length) box.append(el('div', {class: 'info', text: t('noPlayersT')}));
  box.append(...cards);
}
/* 👥 the same players window as on the one-screen host, fed by the TV tab's snapshot */
function renderPlayers() {
  const s = SNAP, body = $('#plBody'); $('#plTitle').textContent = '👥 ' + t('fix'); if (!s) return;
  const inGame = s.phase !== 'lobby';
  const sig = [getLang(), s.phase, s.players.map(p => [p.pid, p.name, p.online, p.bot, p.item, p.correct, p.prog].join('~')).join('|')].join('#');
  if (body.querySelector('input') || body.dataset.sig === sig) return;
  body.dataset.sig = sig; const old = el('div'); old.append(...body.querySelectorAll('.pcard')); body.innerHTML = '';
  body.append(el('div', {class: 'row'},
    el('button', {class: 'btn', text: '🤖 ' + t('addBots'), onclick: () => cmd('bots')}),
    el('button', {class: 'btn', text: t('clearBots'), disabled: !hasBots(s), onclick: () => cmd('nobots')}),
    el('button', {class: 'btn', text: t('kickOff'), onclick: () => cmd('kickoff')})));
  if (!s.players.length) body.append(el('div', {class: 'info', text: t('noPlayersT')}));
  const grid = el('div', {class: 'pgrid'}); body.append(grid);
  const list = inGame ? [...s.players].sort((a, b) => b.prog - a.prog) : [...s.players].sort((a, b) => a.lane - b.lane);
  list.forEach((p, i) => grid.append(...keepCards(old, [playerCard({pid: p.pid, name: p.name, color: p.color, type: p.type, online: p.online, bot: p.bot, correct: inGame ? p.correct : null, item: p.item, rank: inGame ? i + 1 : 0,
    onRename: v => cmd('rename', {pid: p.pid, name: v}), onKick: () => cmd('kick', {pid: p.pid}), onNudge: inGame ? d => cmd('nudge', {pid: p.pid, d}) : null})])));
}
export function initCtl() {
  document.body.dataset.mode = 'ctl'; $('#ctl').classList.remove('hide');
  setLang(G.P.lang); computeK(); applySizes(); document.body.dataset.theme = G.P.theme;
  CHN = new BroadcastChannel('answerregatta-ctl');
  CHN.onmessage = e => { if (e.data && e.data.t === 'snap') { SNAP = e.data; lastSnapAt = Date.now(); G.P.mute = SNAP.mute; G.P.music = SNAP.music; G.P.autoNext = SNAP.autoNext; render(); } };
  CHN.postMessage({t: 'ping'});
  setInterval(render, 1000);
  $('#ctOpen').onclick = openTv;
  $('#ctSet').onclick = () => openSettings();
  $('#ctAcct').onclick = () => openSettings('acct');
  $('#ctHow').onclick = () => showHowto(0);
  $('#ctSize').onclick = () => openSize(); makeDraggable($('#sizeP'), $('#sizeP .drag'));
  UI.initQrZoom();
  const setCtQrZoom = v => { ctQrZoom = clamp(v, 0.7, 2.2); $('#ctQrBox').style.setProperty('--cqz', ctQrZoom.toFixed(2)); $('#ctQrIn').disabled = ctQrZoom >= 2.2; $('#ctQrOut').disabled = ctQrZoom <= 0.7; };
  $('#ctQr').onclick = () => { if (SNAP && SNAP.link) UI.openQrZoom(SNAP.link, SNAP.room || ''); };
  $('#ctQrIn').onclick = () => setCtQrZoom(ctQrZoom + 0.3);
  $('#ctQrOut').onclick = () => setCtQrZoom(ctQrZoom - 0.3);
  $('#ctPlayers').onclick = () => { $('#players').classList.remove('hide'); $('#plBody').dataset.sig = ''; renderPlayers(); };
  $('#ctFull').onclick = toggleFull;   // fullscreen for this (teacher) tab; the TV tab uses F on its own window
  $('#ctMute').onclick = () => cmd('mute');
  $('#ctMusic').onclick = () => cmd('music');   // the sound plays on the TV tab
  $('#ctGo').onclick = () => cmd('main');
  $('#ctNew').onclick = () => askThen('new', t('confirmNew'));
  $('#ctEnd').onclick = () => { if (SNAP && SNAP.phase !== 'lobby') askThen('end', t('confirmEnd')); };
  $('#ctLang').onclick = () => { G.P.lang = getLang() === 'en' ? 'vi' : 'en'; setLang(G.P.lang); saveP(); render(); if (!$('#settings').classList.contains('hide')) buildSettings(); };
  const B = {ctMain: 'main', ctPause: 'pause', ctUndo: 'undo', ctBots: 'bots', ctNoBots: 'nobots'};
  $('#ctAuto').onclick = () => cmd('auto');
  for (const [id, c] of Object.entries(B)) $('#' + id).onclick = () => cmd(c);
  $$('[data-close]').forEach(b => b.onclick = () => b.closest('.ovl, #sizeP').classList.add('hide'));
  setSettingsHooks({changed: what => { if (what === 'size-live') saveP();   // the size sliders reach the TV tab live
    applySizes(); document.body.dataset.theme = G.P.theme; setLang(G.P.lang); }, clearPlayers: () => cmd('clearPlayers'), network: () => reconfig()});
  CLOUD.hooks.adopt = np => { G.P = loadPrefs(np); applySizes(); document.body.dataset.theme = G.P.theme; setLang(G.P.lang); render(); if (!$('#settings').classList.contains('hide')) buildSettings(); };   // settings from the account (the TV tab hears the storage event)
  startCloud();
  addEventListener('resize', computeK);
  render(); void TV;
}
