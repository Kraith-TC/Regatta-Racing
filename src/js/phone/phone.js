/* ============================================================
   PHONE (player): join with a name, answer, use items
   URL: ?room=CODE  (+ &fb=host for Firebase, &ps= for own PeerJS server, &net=local for tests)
   ============================================================ */
import {$, $$, el, fitText, clamp, mkCode} from '../core/util.js';
import {t, setLang} from '../core/i18n.js';
import {LS} from '../core/storage.js';
import {ITEMS, GAME} from '../core/config.js';
import {GV} from './garage-ui.js';
import {ART} from '../scene/art.js';
import {URLP, phonePeer, phoneConnect} from '../net/transport.js';

const ROOM = (URLP.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const KEY = GAME + '_phone_' + ROOM;
const BKEY = GAME + '_boat';
const PH = {dirty: false, dirtyAt: 0, sentAt: 0, bseq: 0, boat: null, taken: [], garage: true, peer: null, conn: null, pid: null, name: '', color: '#3db8ff', rank: 0, of: 0, q: null, deadline: 0, dur: 1, locked: false, paused: false, item: null, kicked: false, ctx: null};
const SCR = ['phConnect', 'phJoin', 'phWait', 'phQ', 'phRes', 'phEnd'];
function show(id) { SCR.forEach(s => $('#' + s).classList.toggle('hide', s !== id)); $('#phItem').classList.toggle('hide', !PH.pid || id === 'phJoin' || id === 'phConnect' || id === 'phEnd'); }
function snd(kind) {
  try {
    if (!PH.ctx) PH.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const c = PH.ctx, o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime;
    const map = {tap: [700, .06, 'square', .06], ok: [880, .25, 'sine', .25], bad: [180, .35, 'sawtooth', .15], item: [1320, .3, 'triangle', .2]};
    const [f, d, ty, v] = map[kind] || map.tap; o.type = ty; o.frequency.value = f;
    if (kind === 'ok' || kind === 'item') o.frequency.setValueAtTime(f * 1.5, t0 + .1);
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g).connect(c.destination); o.start(); o.stop(t0 + d);
  } catch (e) {}
}
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const send = m => { if (PH.conn && PH.conn.open) PH.conn.send(m); };
function top() {
  $('#phone').style.setProperty('--pc', PH.color);
  $('#phName').textContent = PH.name || 'Answer Regatta';
  $('#phRank').textContent = PH.rank ? `#${PH.rank}/${PH.of}` : '';
}
/** a boat pick the host has not confirmed yet (it may be lost while the connection is down): the host's older copy must not overwrite it */
const bkeyFor = pid => pid ? `${BKEY}_${pid}` : BKEY;
const loadSavedBoat = pid => (pid && LS.get(bkeyFor(pid), null)) || LS.get(BKEY, null);
const saveBoatLocal = (pid, boat) => { if (!boat) return; LS.set(BKEY, boat); if (pid) LS.set(bkeyFor(pid), boat); };
const pending = () => PH.dirty && Date.now() - PH.dirtyAt < 30000;
function sendBoat(part = '') { PH.dirty = true; PH.dirtyAt = PH.sentAt = Date.now(); PH.bseq++; PH.lastPart = part; send({t: 'boat', boat: PH.boat, seq: PH.bseq, part}); }
function me(m) {
  if (m.boat && !pending()) { PH.boat = m.boat; saveBoatLocal(PH.pid, m.boat); }
  else if (m.boat && Date.now() - PH.sentAt > 3000 && JSON.stringify(m.boat) !== JSON.stringify(PH.boat)) sendBoat(PH.lastPart || '');   // the host still has the old boat: our pick was lost, send it again
  if (m.taken) PH.taken = m.taken; if ('garage' in m) PH.garage = m.garage; if ('art' in m) ART.img = m.art; if (m.color) PH.color = m.color; if (m.rank) PH.rank = m.rank; if (m.of) PH.of = m.of; if (m.name) PH.name = m.name; if ('mates' in m) PH.mates = m.mates || []; if ('item' in m) setItem(m.item); top(); }
function setItem(it) {
  const had = PH.item; PH.item = it || null;
  const b = $('#phItem'); b.classList.toggle('none', !PH.item);
  $('#phItemI').textContent = PH.item ? ITEMS[PH.item].icon : '🎁';
  $('#phItemT').innerHTML = PH.item ? `${esc(t(PH.item))} · ${esc(t('pItem'))}<small>${esc(t('d' + PH.item[0].toUpperCase() + PH.item.slice(1)))}</small>` : esc(t('pNoItem'));
  if (PH.item && !had) { snd('item'); vib([40, 30, 40, 30, 120]); PH.kept = false; }
  if (!PH.item) { $('#phChoice').classList.add('hide'); $('#phTarget').classList.add('hide'); }
}
const esc = x => String(x).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[c]));
/** use the held item; rocket / mine first ask who to aim at */
function useItem() {
  if (!PH.item) return;
  snd('tap'); vib(60);
  if ((PH.item === 'rocket' || PH.item === 'mine') && PH.mates && PH.mates.length) return pickTarget();
  send({t: 'use'});
}
function pickTarget() {
  const it = PH.item, mates = PH.mates, auto = mates.find(x => x.auto), box = $('#tgList'); box.innerHTML = '';
  $('#tgI').textContent = ITEMS[it].icon; $('#tgT').textContent = t('tgAim');
  const go = pid => { snd('tap'); vib(60); $('#phTarget').classList.add('hide'); send(pid ? {t: 'use', target: pid} : {t: 'use'}); };
  const a = el('button', {class: 'tg-row tg-auto', html: `<span class="tg-dot">🎯</span><b>${esc(t('tgAuto'))}</b><small>${esc(auto ? auto.name : (it === 'rocket' ? t('tgBoost') : ''))}</small>`}); a.onclick = () => go(null); box.append(a);
  for (const x of mates) {
    const r = el('button', {class: 'tg-row' + (x.auto ? ' def' : ''), html: `<span class="tg-dot" style="background:${esc(x.color)}"></span><b>${esc(x.name)}</b><small>#${x.rank}${x.shield ? ' 🛡' : ''}</small>`});
    r.onclick = () => go(x.pid); box.append(r);
  }
  $('#phTarget').classList.remove('hide');
}
/** after answering: ask whether to use the item now or keep it */
function choose() {
  if (!PH.item || PH.kept || PH.paused === 'x') return;
  const it = PH.item; $('#pcI').textContent = ITEMS[it].icon; $('#pcN').textContent = t(it); $('#pcD').textContent = t('d' + it[0].toUpperCase() + it.slice(1));
  $('#pcUse').textContent = t('pUse'); $('#pcKeep').textContent = t('pKeep'); $('#phChoice').classList.remove('hide');
}
function texts() { $('#tgCancel').textContent = t('tgBack'); $('#phGar').textContent = '🛠 ' + t('pGarage'); $('#gvDone').textContent = t('gDone'); GV.texts(); $('#phNameIn').placeholder = t('pName'); $('#phGo').textContent = t('pJoin'); setItem(PH.item); }

/* ---------- connection ---------- */
function connect() {
  show('phConnect'); $('#phConnMsg').textContent = t('pConn');
  if (PH.peer && !PH.peer.destroyed) { openConn(); return; }
  try { PH.peer = phonePeer(); } catch (e) { $('#phConnMsg').textContent = 'This browser cannot connect (WebRTC).'; return; }
  PH.peer.on('open', openConn);
  clearTimeout(PH.slowT);
  PH.slowT = setTimeout(function chk() { if (PH.conn && PH.conn.open) return; $('#phConnMsg').textContent = PH.peer && PH.peer.open ? t('pSlowHost') : t('pSlowNet'); PH.slowT = setTimeout(chk, 6000); }, 12000);
  PH.peer.on('error', e => {
    if (e.type === 'peer-unavailable') { $('#phConnMsg').textContent = t('pNoRoom'); setTimeout(openConn, 3000); }
    else if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(e.type)) { $('#phConnMsg').textContent = t('pLost'); setTimeout(() => { try { PH.peer.destroy(); } catch (x) {} PH.peer = null; connect(); }, 2500); }
  });
  PH.peer.on('disconnected', () => { try { PH.peer.reconnect(); } catch (e) {} });
}
function openConn() {
  if (PH.kicked) return;
  if (PH.conn) { try { PH.conn.close(); } catch (e) {} }
  const c = phoneConnect(PH.peer, ROOM); PH.conn = c;
  c.on('data', onMsg);
  const lost = () => { if (PH.conn !== c || PH.kicked) return; PH.conn = null; show('phConnect'); $('#phConnMsg').textContent = t('pLost'); setTimeout(() => { if (!PH.conn) openConn(); }, 2000); };
  c.on('close', lost); c.on('error', lost);
  setTimeout(() => { if (PH.conn === c && !c.open) { try { c.close(); } catch (e) {} PH.conn = null; openConn(); } }, 9000);
}
function onMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (m.lang) { setLang(m.lang); texts(); }
  switch (m.t) {
    case 'hello': {
      if (PH.pendingJoin) { const pj = PH.pendingJoin; PH.pendingJoin = null; send({t: 'join', pid: pj.pid, name: pj.name, boat: loadSavedBoat(pj.pid)}); break; }
      const saved = LS.get(KEY, null);
      if (saved && saved.pid && saved.sid === m.sid) { PH.pid = saved.pid; PH.name = saved.name; send({t: 'join', pid: PH.pid, name: PH.name, boat: loadSavedBoat(PH.pid)}); }
      else { if (saved) LS.del(KEY); show('phJoin'); top(); }
      break;
    }
    case 'taken': PH.taken = m.taken || []; GV.setTaken(PH.taken); break;
    case 'reset': $('#phChoice').classList.add('hide'); LS.del(KEY); Object.assign(PH, {pid: null, name: '', rank: 0, q: null}); setItem(null); $('#phNameIn').value = ''; show('phJoin'); top(); break;
    case 'welcome': {
      PH.pid = m.pid;
      if (m.phase !== 'lobby' || m.bseq === PH.bseq) PH.dirty = false;   // confirmed, or the garage is closed now: the host's boat is the truth
      const keep = pending();
      if (keep && m.bseq === undefined) sendBoat();   // reconnected with a pick the host never got: send it again
      me(m); GV.update(keep ? null : m.boat, m.taken); LS.set(KEY, {pid: PH.pid, name: PH.name, sid: m.sid}); wait(m.phase === 'lobby'); break; }
    case 'wait': me(m); wait(m.lobby); break;
    case 'q': me(m); PH.kept = false; $('#phChoice').classList.add('hide'); question(m); break;
    case 'ack': $('#phQm').textContent = '✔ ' + t('pSent'); setTimeout(choose, 350); break;
    case 'pause': PH.paused = m.on; if (!m.on) { PH.deadline = performance.now() + m.remain; } $('#phQm').textContent = m.on ? t('pPaused') : (PH.locked ? t('pSent') : ''); break;
    case 'res': me(m); result(m); setTimeout(choose, 900); break;
    case 'pos': me(m); if (!$('#phWait').classList.contains('hide')) wait(false); break;
    case 'item': if ('mates' in m) PH.mates = m.mates || []; setItem(m.item); break;
    case 'hit': vib([200, 80, 200]); snd('bad'); break;
    case 'end': me(m); end(m); break;
    case 'full': show('phConnect'); $('.spin').classList.add('hide'); $('#phConnMsg').textContent = 'The race is full.'; break;
    case 'kicked': PH.kicked = true; LS.del(KEY); show('phConnect'); $('.spin').classList.add('hide'); $('#phConnMsg').textContent = t('pKicked'); break;
  }
}
/* ---------- screens ---------- */
function wait(lobby) {
  $('#phBoat').style.background = PH.color;
  $('#phWaitT').textContent = lobby ? t('pLane') : (PH.rank ? `${t('pPos')} #${PH.rank}/${PH.of}` : t('pWait'));
  $('#phWaitM').textContent = t('pWait');
  const r = $('#phRen'); r.innerHTML = '';
  if (lobby) {   // students can fix a typo in their name before the race starts
    const i = el('input', {class: 'ph-in', value: PH.name, maxlength: 20});
    r.append(i, el('button', {class: 'btn', text: '✔', onclick: () => { const n = i.value.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 20); if (n) send({t: 'rename', name: n}); }}));
  }
  $('#phGar').classList.toggle('hide', !(lobby && PH.garage));
  show('phWait');
}
function question(m) {
  PH.q = m; PH.locked = false; PH.paused = !!m.paused; PH.dur = Math.max(1, m.remain); PH.deadline = performance.now() + m.remain;
  $('#phQn').textContent = `${t('q')} ${m.n}/${m.total}`;
  $('#phHard').classList.toggle('hide', !m.hard); $('#phHard').textContent = '🎁 ' + t('hard');
  $('#phQt').textContent = m.text; $('#phQm').textContent = PH.paused ? t('pPaused') : '';
  const box = $('#phOpts'); box.innerHTML = '';
  if (m.typed) {
    const nBlanks = Math.max(1, +m.blanks || 1);
    box.className = nBlanks > 1 ? 'typed multi' : 'typed';
    const go = el('button', {class: 'btn big go', text: '✔ ' + t('pSend')});
    if (nBlanks > 1) {
      const wrap = el('div', {class: 'ph-blanks'});
      const inps = [];
      for (let i = 0; i < nBlanks; i++) {
        const inp = el('input', {
          type: 'text', maxlength: 60, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
          enterkeyhint: i < nBlanks - 1 ? 'next' : 'send',
          placeholder: `${t('pType')} (${i + 1})`, class: 'ph-in',
        });
        inp.oninput = () => { inp.style.borderColor = ''; };
        inps.push(inp);
        wrap.append(el('label', {class: 'ph-brow'}, el('span', {class: 'ph-bnum num', text: String(i + 1)}), inp));
      }
      const sendAll = () => {
        if (PH.locked || PH.paused) return;
        const vals = inps.map(x => x.value.trim());
        const miss = vals.findIndex(v => !v);
        if (miss >= 0) { inps[miss].style.borderColor = '#ff4d5e'; inps[miss].focus(); return; }
        PH.locked = true; snd('tap'); vib(30);
        inps.forEach(x => x.disabled = true); go.disabled = true;
        $('#phQm').textContent = '…';
        send({t: 'ans', qi: m.qi, text: vals.join(' || ')});
      };
      inps.forEach((inp, i) => {
        inp.onkeydown = e => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (i < inps.length - 1) inps[i + 1].focus();
          else sendAll();
        };
      });
      go.onclick = sendAll;
      box.append(wrap, go); show('phQ'); fit(); setTimeout(() => inps[0].focus(), 150); return;
    }
    const inp = el('input', {type: 'text', maxlength: 80, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: t('pType'), class: 'ph-in'});
    const sendIt = () => { const v = inp.value.trim(); if (!v || PH.locked || PH.paused) return; PH.locked = true; snd('tap'); vib(30); inp.disabled = go.disabled = true; $('#phQm').textContent = '…'; send({t: 'ans', qi: m.qi, text: v}); };
    go.onclick = sendIt; inp.onkeydown = e => { if (e.key === 'Enter') sendIt(); };
    box.append(inp, go); show('phQ'); fit(); setTimeout(() => inp.focus(), 150); return;
  }
  const longest = Math.max(...m.opts.map(o => String(o[1]).length));
  const landscape = innerWidth > innerHeight * 1.1;
  // On 16:9 laptops/tablets keep 2x2 grid for 3-4 options so long sentences get huge width AND twice the vertical height!
  box.className = (!landscape && longest > 16) || (m.opts.length <= 2 && !landscape) ? 'n1' : '';
  m.opts.forEach(([id, txt], i) => {
    const b = el('button', {class: 'o o' + i}, el('span', {class: 'l', text: 'ABCD'[i]}), el('div', {class: 'ot'}, el('div', {text: txt})));
    b.onclick = () => {
      if (PH.locked || PH.paused) return; PH.locked = true; snd('tap'); vib(30);
      b.classList.add('pick'); box.classList.add('locked'); $('#phQm').textContent = '…';
      send({t: 'ans', qi: m.qi, c: id});
    };
    box.append(b);
  });
  show('phQ'); fit();
}
function fit() {
  requestAnimationFrame(() => {
    if (PH.q && !PH.q.typed) {
      const longest = Math.max(...PH.q.opts.map(o => String(o[1]).length));
      const landscape = innerWidth > innerHeight * 1.1;
      $('#phOpts').className = (!landscape && longest > 16) || (PH.q.opts.length <= 2 && !landscape) ? 'n1' : '';
    }
    const qMax = Math.min(56, Math.max(24, innerHeight * .075));
    const oMax = Math.min(44, Math.max(20, innerHeight * .06));
    fitText($('#phQt'), qMax, 11);
    const ds = $$('#phOpts .ot div');
    ds.forEach(d => fitText(d, oMax, 10));
    const mn = Math.min(...ds.map(d => parseFloat(d.style.fontSize) || 99));
    if (isFinite(mn) && mn < 99) ds.forEach(d => d.style.fontSize = mn + 'px');
  });
}
function timer() {
  if (PH.q && !$('#phQ').classList.contains('hide') && !PH.paused) {
    const left = PH.deadline - performance.now(); $('#phTi i').style.transform = `scaleX(${clamp(left / PH.dur, 0, 1)})`;
    if (left <= 0 && !PH.locked) $('#phQm').textContent = t('pTooLate');
  }
  requestAnimationFrame(timer);
}
function result(m) {
  $('#phRi').textContent = m.ok ? (m.place === 1 ? '⚡' : '✅') : m.answered ? '❌' : '⏰';
  $('#phRt').textContent = m.ok ? t('pRight') : m.answered ? t('pWrong') : t('pNoAns');
  $('#phRt').style.color = m.ok ? '#7dffb0' : '#ff9aa5';
  $('#phRm').textContent = m.kind === 'boostFast' ? t('pBoostFast') : m.kind === 'boost' ? t('pBoost') : m.kind === 'slow' ? t('pSlow') : t('pCruise');
  $('#phRc').innerHTML = '';
  $('#phRc').append(el('div', {}, t('pCorrect') + ' ', el('span', {class: 'ok', text: m.correct})), el('div', {class: 'num', text: `${t('pPos')} #${m.rank}/${m.of}`}));
  if (m.item) $('#phRc').append(el('div', {text: `🎁 ${t('pGot')} ${ITEMS[m.item].icon} ${t(m.item)}`}));
  m.ok ? (snd('ok'), vib(80)) : (snd('bad'), vib([100, 60, 100]));
  show('phRes');
}
function end(m) {
  $('#phEi').textContent = m.place === 1 ? '🏆' : m.place <= 3 ? ['', '🥇', '🥈', '🥉'][m.place] : '🏁';
  $('#phEt').textContent = m.place === 1 ? t('pWin') : `${t('pRank')} #${m.place}/${m.of}`;
  $('#phEc').innerHTML = ''; $('#phEc').append(el('div', {class: 'num', text: `✓ ${m.correct}/${m.total}`}), el('div', {text: `🏆 ${m.winner}`}));
  if (m.place === 1) vib([80, 50, 80, 50, 200]);
  show('phEnd');
}
export function initPhone() {
  document.body.dataset.mode = 'phone'; $('#phone').classList.remove('hide');
  document.title = 'Answer Regatta · ' + ROOM;
  setLang('en'); texts(); top();
  $('#phGo').onclick = () => {
    const n = $('#phNameIn').value.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!n) { $('#phNameIn').focus(); $('#phNameIn').style.borderColor = '#ff4d5e'; return; }
    snd('tap'); PH.name = n; PH.pid = PH.pid || ('p_' + mkCode(10));
    try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
    if (!PH.conn || !PH.conn.open) { PH.pendingJoin = {pid: PH.pid, name: n}; connect(); return; }
    PH.pendingJoin = null;
    send({t: 'join', pid: PH.pid, name: n, boat: LS.get(bkeyFor(PH.pid), null)});
  };
  $('#phNameIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#phGo').click(); });
  $('#phGar').onclick = () => { snd('tap'); GV.open(PH.boat, PH.taken, (cfg, part) => { PH.boat = cfg; saveBoatLocal(PH.pid, cfg); sendBoat(part || ''); }); };
  $('#gvDone').onclick = () => GV.close();
  $('#gvDice').onclick = () => GV.dice();
  $('#pcUse').onclick = () => { $('#phChoice').classList.add('hide'); useItem(); };
  $('#pcKeep').onclick = () => { PH.kept = true; $('#phChoice').classList.add('hide'); };
  $('#phItem').onclick = () => useItem();
  $('#tgCancel').onclick = () => { snd('tap'); $('#phTarget').classList.add('hide'); };
  addEventListener('resize', () => { if (PH.q) fit(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (!PH.conn || !PH.conn.open) && !PH.kicked) connect(); });
  connect(); requestAnimationFrame(timer);
}
