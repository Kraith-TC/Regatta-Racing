/* ============================================================
   TEACHER TAB (?ctl=1): controls + answer key; the TV tab runs the game.
   Commands go over BroadcastChannel; settings go through localStorage.
   ============================================================ */
import {G} from './state.js';
import {$, $$, el} from '../core/util.js';
import {t, setLang, getLang} from '../core/i18n.js';
import {ITEMS} from '../core/config.js';
import {computeK, applySizes} from './ui.js';
import {openSettings, setSettingsHooks, buildSettings} from './settings.js';
import {saveP} from './state.js';

let CHN = null, SNAP = null, lastSnapAt = 0, TV = null;
const cmd = (c, extra) => CHN && CHN.postMessage({t: 'cmd', c, ...extra});

async function openTv() {
  const url = location.pathname + '?tv=1' + (new URLSearchParams(location.search).get('net') === 'local' ? '&net=local' : '');
  let feat = 'popup=yes,width=1280,height=720';
  try {   // put the TV window on the OTHER screen when the browser allows it
    if ('getScreenDetails' in window) {
      const sd = await window.getScreenDetails(), other = sd.screens.find(s => s !== sd.currentScreen);
      if (other) feat = `popup=yes,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
    }
  } catch (e) { /* permission refused: normal window */ }
  TV = window.open(url, 'answerregatta_tv', feat);
  $('#ctHint').textContent = t('tvHint');
}
function render() {
  const s = SNAP, live = s && Date.now() - lastSnapAt < 2500;
  $('#ctTitle').textContent = t('ctlTitle');
  $('#ctTv').textContent = live ? '🟢 ' + t('ctlTvOk') + (s.room ? ' · ' + s.room : '') : '🔴 ' + t('ctlNoTv');
  $('#ctOpen').textContent = '📺 ' + t('openTv'); $('#ctLang').textContent = getLang() === 'en' ? 'VI' : 'EN';
  const btns = ['#ctMain', '#ctPause', '#ctUndo', '#ctNew', '#ctEnd', '#ctBots']; btns.forEach(b => $(b).disabled = !live);
  if (!s) return;
  $('#ctMain').textContent = {lobby: '▶ ' + t('start'), countdown: '…', question: '⏭ ' + t('skip'), review: s.qi + 1 >= s.total ? '🏁 ' + t('end') : '▶ ' + t('next'), end: '🏆 ' + t('winner')}[s.phase] || '▶';
  $('#ctPause').textContent = s.paused ? '▶ ' + t('resume') : '⏸ ' + t('pause'); $('#ctPause').disabled = !live || s.phase !== 'question';
  $('#ctUndo').disabled = !live || !s.undo; $('#ctBots').textContent = '🤖 ' + t('addBots');
  $('#ctQn').textContent = s.qi >= 0 && s.phase !== 'lobby' ? `${t('q')} ${s.qi + 1} ${t('of')} ${s.total}${s.hard ? ' · 🎁 ' + t('hard') : ''}` : `${t('room')} ${s.room} · ${s.link}`;
  $('#ctQt').textContent = s.phase === 'lobby' ? t('join') : s.q;
  $('#ctAns').textContent = s.phase === 'lobby' ? '' : '✔ ' + s.ans;
  $('#ctAnswered').textContent = s.phase === 'question' ? `${s.nAns}/${s.nOn} ${t('answered')}` : '';
  const ob = $('#ctOpts'); ob.innerHTML = '';
  (s.opts || []).forEach(o => ob.append(el('div', {class: 'opt' + (o.ok ? ' ok' : '')}, el('b', {text: o.L}), el('span', {text: o.text}), el('em', {text: o.n}))));
  $('#ctAuto').textContent = (s.autoNext ? '🔁 ✓ ' : '🔁 ') + t('autoNext');
  const box = $('#ctPl'); if (box.contains(document.activeElement)) return;
  box.innerHTML = '';
  [...s.players].sort((a, b) => b.prog - a.prog).forEach((p, i) => {
    const row = el('div', {class: 'plr'}, el('span', {class: 'num', text: i + 1}), el('b', {text: `${p.online ? '' : '⚪ '}${p.name} ${p.item ? ITEMS[p.item].icon : ''} · ✓${p.correct}`}),
      el('span', {class: 'ans ' + (p.a ? (p.a.ok ? 'y' : 'n') : ''), text: p.a ? `${p.a.ok ? '✓' : '✗'} ${p.a.c} · ${p.a.t}s` : (s.phase === 'question' ? '…' : '')}),
      el('div', {class: 'row'}, el('button', {class: 'btn', text: '⏪', onclick: () => cmd('nudge', {pid: p.pid, d: -1})}), el('button', {class: 'btn', text: '⏩', onclick: () => cmd('nudge', {pid: p.pid, d: 1})}),
        el('button', {class: 'btn warn', text: '✕', onclick: () => cmd('kick', {pid: p.pid})})));
    row.style.setProperty('--c', p.color); box.append(row);
  });
}
export function initCtl() {
  document.body.dataset.mode = 'ctl'; $('#ctl').classList.remove('hide');
  setLang(G.P.lang); computeK(); applySizes(); document.body.dataset.theme = G.P.theme;
  CHN = new BroadcastChannel('answerregatta-ctl');
  CHN.onmessage = e => { if (e.data && e.data.t === 'snap') { SNAP = e.data; lastSnapAt = Date.now(); render(); } };
  CHN.postMessage({t: 'ping'});
  setInterval(render, 1000);
  $('#ctOpen').onclick = openTv;
  $('#ctSet').onclick = () => openSettings();
  $('#ctLang').onclick = () => { G.P.lang = getLang() === 'en' ? 'vi' : 'en'; setLang(G.P.lang); saveP(); render(); if (!$('#settings').classList.contains('hide')) buildSettings(); };
  const B = {ctMain: 'main', ctPause: 'pause', ctUndo: 'undo', ctNew: 'new', ctEnd: 'end', ctBots: 'bots'};
  $$('.ct-z [data-z]').forEach(b => b.onclick = () => cmd('view', {z: b.dataset.z}));
  $('#ctAuto').onclick = () => cmd('auto');
  for (const [id, c] of Object.entries(B)) $('#' + id).onclick = () => cmd(c);
  $$('[data-close]').forEach(b => b.onclick = () => b.closest('.ovl, #sizeP').classList.add('hide'));
  setSettingsHooks({changed: () => { applySizes(); document.body.dataset.theme = G.P.theme; setLang(G.P.lang); }, clearPlayers: () => cmd('clearPlayers')});
  addEventListener('resize', computeK);
  render(); void TV;
}
