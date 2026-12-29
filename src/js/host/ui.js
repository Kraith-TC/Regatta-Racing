/* ============================================================
   HOST UI (HTML over the 3D canvas): header, question panel, lobby,
   leaderboard, mini map, banners, winner card, players panel
   ============================================================ */
import {G, saveP, ranking, laneOrder} from './state.js';
import {BOAT_COLORS, ITEMS} from '../core/config.js';
import {$, $$, el, esc, fitText, clamp} from '../core/util.js';
import {t, getLang, setLang} from '../core/i18n.js';
import {qrSVG} from '../core/qr.js';
import {formatTypedAnswer, numberBlanks} from '../core/questions.js';
import {AU} from '../core/audio.js';
import {fbBase, fbHostName} from '../net/firebase-relay.js';
import {LOCAL} from '../net/transport.js';
import {SCENE} from '../scene/scene.js';
import {artUrl} from '../scene/art.js';
import * as E from './engine.js';
import {kick} from './net.js';
import {playerCard, keepCards} from './pcard.js';

const S = () => G.S, P = () => G.P;
const NET_LABEL = {online: 'online', connecting: 'connecting', error: 'offline'};

export function baseUrl() {
  if (/^https?:/.test(location.protocol)) return location.origin + location.pathname;
  return (P().phoneUrl || '').trim().split('?')[0];
}
export function phoneLink() {
  const b = baseUrl(); if (!b) return '';
  let u = `${b}?room=${P().room}`;
  if (LOCAL) u += '&net=local';
  else if (fbBase(P().fbUrl)) u += '&fb=' + encodeURIComponent(fbHostName(P().fbUrl));
  else if (P().peerServer) u += '&ps=' + encodeURIComponent(P().peerServer);
  return u;
}
export function computeK() {
  // Floor at 0.7: when the window is small (or the browser is zoomed in) the UI stops shrinking and the page scrolls instead,
  // so browser zoom really enlarges buttons and text and nothing becomes unreachable.
  const k = Math.max(0.7, Math.min(innerWidth / 1920, innerHeight / 1080));
  document.documentElement.style.setProperty('--k', k.toFixed(4));
}
// question panel + leaderboard cover less of the race (Ken 2026-12-16): the question is a wide, low strip
// (full race-column width, heights x Q_SCALE, answers in one row); the leaderboard is narrow (width x BOARD_SCALE,
// text x BOARD_FONT) but its rows keep their full height. Display size sliders scale on top (100% = this size)
export const Q_SCALE = .72, BOARD_SCALE = .7, BOARD_FONT = .82;
const crowd = () => { const n = G.S ? Object.keys(G.S.players).length : 0; return n > 10 ? .78 : n > 6 ? .9 : 1; };
export function applySizes() {
  const z = P().sizes, r = document.documentElement.style;
  r.setProperty('--su', z.ui / 100); r.setProperty('--sq', z.q / 100); r.setProperty('--sqp', z.q / 100 * Q_SCALE); r.setProperty('--sqw', z.q / 100); r.setProperty('--sb', z.board / 100 * BOARD_SCALE); r.setProperty('--sbh', z.board / 100); r.setProperty('--sbf', z.board / 100 * BOARD_FONT); r.setProperty('--st', z.tags / 100 * crowd());
}

export const UI = {
  color: p => p.boat?.c1 || BOAT_COLORS[p.lane % BOAT_COLORS.length],
  _fitQ: 0,
  renderAll() {
    if (!S()) return;
    applySizes();
    this.renderTop(); this.renderNet();
    const ph = S().phase, lobby = ph === 'lobby';
    $('#lobby').classList.toggle('hide', !lobby);
    $('#qPanel').classList.toggle('hide', lobby || ph === 'countdown' || S().qi < 0);
    if (lobby) this.renderLobby(); else if (S().qi >= 0) this.renderQuestion();
    this.renderLateQr(lobby);
    this.renderBoard(); this.renderMini();
    $('#msg').classList.add('hide');
    this.hardGlow(S().hard && ph === 'question');
    if (ph !== 'review' && ph !== 'end') this.setMoving(false);
    if (!$('#players').classList.contains('hide')) this.renderPlayers();
  },
  /** the question panel slides away while boats run */
  setMoving(on) { document.body.classList.toggle('moving', !!on); },
  /** hard question: running coloured border + light-up */
  hardGlow(on, flash = false) {
    const g = $('#glow'); g.classList.toggle('on', !!on);
    if (on && flash) { g.classList.remove('flash'); void g.offsetWidth; g.classList.add('flash'); }
  },
  /** thrown item: big icon + names sweep across the screen */
  itemFx(kind, from, to, color) {
    const f = $('#itemfx'); f.classList.remove('go'); void f.offsetWidth; f.innerHTML = '';
    f.style.setProperty('--c', ITEMS[kind].color || color || '#fff');
    const pic = artUrl({shield: 'icon-shield', rocket: 'icon-rocket', mine: 'icon-mine'}[kind]);
    const ic = pic ? el('span', {class: 'ic'}, el('img', {src: pic, alt: ITEMS[kind].icon})) : el('span', {class: 'ic', text: ITEMS[kind].icon});
    f.append(ic, el('span', {class: 'tx', text: to ? `${from} → ${to}` : from}));
    f.classList.add('go');
  },
  /** impact: white flash + 3D camera shake */
  impact(heavy = true) {
    const fl = $('#flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    if (SCENE.ok) SCENE.shake(heavy ? 1.1 : .55, heavy ? 550 : 350);
  },
  renderTop() {
    const s = S(), ph = s.phase;
    $('#qNum').textContent = s.qi >= 0 && ph !== 'lobby' ? `${t('q')} ${s.qi + 1} ${t('of')} ${s.order.length}` : t('sub');
    const main = $('#bMain');
    main.textContent = {lobby: '▶ ' + t('start'), countdown: '…', question: '⏭ ' + t('skip'), review: s.qi + 1 >= s.order.length ? '🏁 ' + t('end') : '▶ ' + t('next'), end: '🏆 ' + t('winner')}[ph];
    main.disabled = ph === 'countdown';
    const pb = $('#bPause'); pb.classList.toggle('hide', ph !== 'question'); pb.textContent = s.paused ? '▶ ' + t('resume') : '⏸ ' + t('pause');
    $('#bUndo').disabled = !G.undo.length;
    $('#bMute').textContent = P().mute ? '🔇' : '🔊'; $('#bMusic').classList.toggle('off', !P().music); $('#bMusic').title = t('music');
    $('#bLang').textContent = getLang() === 'en' ? 'VI' : 'EN';
    $('#bTwo').textContent = '🖥️ ' + t('twoScreens'); $('#bTwo').title = t('twoScreensT');
  },
  renderNet() {
    const st = G.NET.status, n = $('#net');
    n.className = 'chip ' + (st === 'online' ? 'on' : st === 'error' ? 'err' : '');
    n.textContent = (st === 'online' ? '🟢 ' : st === 'error' ? '🔴 ' : '🟡 ') + (st === 'online' && P().room ? P().room : t(NET_LABEL[st] || 'connecting'));
    n.title = t(NET_LABEL[st] || 'connecting');
  },
  renderLobby() {
    const link = phoneLink();
    if (this._qrFor !== link) { this._qrFor = link; $('#qr').innerHTML = link ? qrSVG(link) : ''; }
    $('#lbTitle').textContent = t('join'); $('#lbSub').textContent = t('scan');
    $('#lbRoomL').textContent = t('room'); $('#lbRoom').textContent = P().room || '…';
    $('#lbLink').textContent = link ? link.replace(/^https?:\/\//, '').replace(/\?.*$/, '') : '(Settings → Network → web address)'; $('#lbLink').title = link;   // short: the QR and the room code carry the rest
    this._link = link;
    $('#bBots').textContent = '🤖 ' + t('addBots'); $('#bNoBots').textContent = t('clearBots');
    $('#bNoBots').classList.toggle('hide', !Object.values(S().players).some(p => p.bot));
    const list = laneOrder();
    $('#lbPh').textContent = `${t('players')}: ${list.length}`;
    const box = $('#lbList');
    const sig = list.map(([id, p]) => [id, p.name, p.online, p.bot, p.boat && p.boat.type, this.color(p)].join('~')).join('|') + getLang();
    if (box.querySelector('input') || this._lbSig === sig) return;   // keep the cards still while somebody renames or a click is landing
    this._lbSig = sig; const cards = keepCards(box, list.map(([id]) => this.card(id, 0, false))); box.innerHTML = ''; box.classList.toggle('many', list.length > 6);
    if (!list.length) box.append(el('div', {class: 'info', text: t('noPlayers')}));
    box.append(...cards);
  },
  renderLateQr(lobby) {
    const box = $('#lateQr'); if (!box) return;
    const link = phoneLink();
    const show = !lobby && !!link;
    box.classList.toggle('hide', !show);
    if (!show) return;
    if (this._lqrFor !== link) { this._lqrFor = link; $('#lateQrSvg').innerHTML = qrSVG(link); }
    $('#lateQrCode').textContent = P().room || '';
    $('#lateQrLbl').textContent = t('qrLate');
  },
  /** click the QR: big view for the back of the class; click again or Esc closes */
  _qrScale: 1,
  initQrZoom() {
    const z = $('#qrZoom'), close = () => z.classList.add('hide');
    const setScale = v => {
      this._qrScale = clamp(v, .55, 1.45);
      z.style.setProperty('--qz', this._qrScale.toFixed(2));
      const b = $('#qrBig'); if (b) b.style.width = `${Math.round(Math.min(innerHeight * .64, innerWidth * .7) * this._qrScale)}px`;
    };
    const open = (link = phoneLink(), room = P().room || '') => {
      if (!link) return;
      $('#qrBig').innerHTML = qrSVG(link);
      $('#qzCode').textContent = room;
      $('#qzLink').textContent = link.replace(/^https?:\/\//, '').replace(/[?#].*$/, '');
      setScale(1);
      z.classList.remove('hide');
    };
    const toggle = () => { if (z.classList.contains('hide')) open(); else close(); };
    const step = d => {
      if (d > 0) { if (z.classList.contains('hide')) open(); else setScale(this._qrScale + d); }
      else if (!z.classList.contains('hide')) { if (this._qrScale <= .65) close(); else setScale(this._qrScale + d); }
    };
    this.openQrZoom = open; this.closeQrZoom = close; this.toggleQrZoom = toggle; this.stepQrZoom = step;
    const lb = $('.lb-qr'); if (lb) lb.onclick = () => open();
    const lq = $('#lateQr'); if (lq) lq.onclick = () => open();
    const zin = $('#qzIn'), zout = $('#qzOut');
    if (zin) { zin.onclick = e => { e.stopPropagation(); step(.2); }; zin.title = t('qrZoomIn'); }
    if (zout) { zout.onclick = e => { e.stopPropagation(); step(-.2); }; zout.title = t('qrZoomOut'); }
    z.onclick = close; addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  },
  renderQuestion() {
    const s = S(), q = E.curQ(); if (!q) return;
    $('#qHard').classList.toggle('hide', !s.hard); $('#qHard').textContent = '🎁 ' + t('hard');
    const key = [s.qi, s.order[s.qi], (s.perm || []).join(''), getLang()].join(':');
    if (this._qKey !== key) {
      this._qKey = key;
      const bCnt = q.typed && q.blanks ? q.blanks.length : 0;
      $('#qText').textContent = numberBlanks(q.q, bCnt);
      const box = $('#qOpts'); box.innerHTML = ''; box.className = q.typed ? 'typed' : '';
      if (q.typed) box.append(el('div', {class: 'opt o3', 'data-i': 0}, el('span', {class: 'L', text: '✎'}), el('div', {class: 'T'}, el('div', {text: s.phase === 'question' ? '…' : formatTypedAnswer(q)}))));
      else (s.perm || q.opts.map((_, i) => i)).forEach((oi, k) => box.append(el('div', {class: 'opt o' + k, 'data-i': oi}, el('span', {class: 'L', text: 'ABCD'[k]}), el('div', {class: 'T'}, el('div', {text: q.opts[oi]})))));
      this.fitQ();
    }
    const rev = s.phase !== 'question';
    $$('#qOpts .opt').forEach(o => { const right = +o.dataset.i === 0; o.classList.toggle('right', rev && right); o.classList.toggle('dim', rev && !right); });
    if (q.typed && rev) { const d = $('#qOpts .T div'), ansTxt = formatTypedAnswer(q); if (d.textContent !== ansTxt) { d.textContent = ansTxt; this.fitQ(); } }
    this.renderAnswered();
  },
  fitQ() {
    cancelAnimationFrame(this._fitQ);
    this._fitQ = requestAnimationFrame(() => {
      const k = innerHeight / 1080, sq = P().sizes.q / 100 * Q_SCALE;
      fitText($('#qText'), 80 * k * sq, 12);
      const ds = $$('#qOpts .T div'); ds.forEach(d => fitText(d, 40 * k * sq, 10));
      const mn = Math.min(...ds.map(d => parseFloat(d.style.fontSize) || 99)); if (isFinite(mn)) ds.forEach(d => d.style.fontSize = mn + 'px');
    });
  },
  renderAnswered() {
    const s = S(), on = E.onlineIds().length, n = Object.keys(s.ans).length;
    $('#qCount').textContent = s.phase === 'question' ? `${n}/${on} ${t('answered')}` : '';
  },
  /** after a question: highlight the answer, list the fastest sailors */
  reveal() {
    this.renderQuestion(); this.banner(t('timeUp'), 'time');
    const s = S(), r = (s.lastRes && s.lastRes.right) || [];
    r.slice(0, 3).forEach((pid, i) => { const p = s.players[pid]; if (p) setTimeout(() => this.feed(`${['🥇', '🥈', '🥉'][i]} ${p.name}${i === 0 ? ' · ' + t('fastest') : ''}`, this.color(p)), 300 + i * 250); });
  },
  /* leaderboard rows are kept per sailor (never rebuilt, so names don't blink); when somebody moves up the row
     slides into its new place (FLIP), flashes in the boat colour and shows ▲ + places gained */
  _bd: new Map(), _bdRank: new Map(),
  renderBoard() {
    const s = S(), r = ranking(); $('#bdH').textContent = '🏁 ' + t('pos');
    const ol = $('#bdList'), first = new Map();
    for (const [pid, li] of this._bd) if (li.isConnected) first.set(pid, li.getBoundingClientRect().top);
    const n = Math.max(r.length, 5);
    ol.style.setProperty('--fs', `calc(var(--u) * ${clamp(26 - (n - 10) * .8, 18, 26).toFixed(1)} * var(--sbf))`);
    const keep = new Set(r);
    for (const [pid, li] of this._bd) if (!keep.has(pid)) { li.remove(); this._bd.delete(pid); this._bdRank.delete(pid); }
    const quiet = s.phase === 'lobby' || s.phase === 'countdown' || s.qi < 0;   // new round: no overtakes to show
    const set = (node, txt) => { if (node.textContent !== txt) node.textContent = txt; };
    const moved = [];
    r.forEach((pid, i) => {
      const p = s.players[pid];
      let li = this._bd.get(pid);
      if (!li) { li = el('li', {}, el('span', {class: 'r'}), el('span', {class: 'd'}), el('span', {class: 'n'}), el('span', {class: 'up'}), el('span', {class: 'x'})); this._bd.set(pid, li); }
      li.classList.toggle('lead', i === 0); li.classList.toggle('off', !(p.online || p.bot));
      const [rk, , nm, , x] = li.children;
      set(rk, String(i + 1)); set(nm, p.name); set(x, (p.shield >= 0 ? '🛡️' : '') + (p.item ? ITEMS[p.item].icon : ''));
      const c = this.color(p); if (li.style.getPropertyValue('--c') !== c) li.style.setProperty('--c', c);
      if (ol.children[i] !== li) ol.insertBefore(li, ol.children[i] || null);
      const old = this._bdRank.get(pid);
      if (!quiet && old != null && old !== i) moved.push([li, old - i]);
      this._bdRank.set(pid, i);
    });
    // slide every row from where it was to where it is now
    for (const [pid, top] of first) {
      const li = this._bd.get(pid); if (!li) continue;
      const dy = top - li.getBoundingClientRect().top;
      if (Math.abs(dy) > 1 && li.animate) li.animate([{transform: `translateY(${dy}px)`}, {transform: 'none'}], {duration: 750, easing: 'cubic-bezier(.25,.9,.3,1.12)'});
    }
    for (const [li, d] of moved) {
      const cls = d > 0 ? 'pass' : 'drop', up = li.children[3];
      li.classList.remove('pass', 'drop'); void li.offsetWidth; li.classList.add(cls);
      if (d > 0) { up.textContent = '▲' + (d > 1 ? d : ''); up.classList.remove('go'); void up.offsetWidth; up.classList.add('go'); }
      clearTimeout(li._mvT); li._mvT = setTimeout(() => { li.classList.remove('pass', 'drop'); up.classList.remove('go'); up.textContent = ''; }, 2600);
    }
  },
  renderMini() {
    const s = S(), box = $('#miniDots'); box.innerHTML = '';
    for (const [, p] of laneOrder()) { const d = el('i', {title: p.name}); d.style.setProperty('--c', this.color(p)); d.style.left = clamp(p.prog / (s.F || 1), 0, 1) * 100 + '%'; box.append(d); }
  },
  banner(txt, cls = '') {
    const b = $('#banner'); b.className = ''; void b.offsetWidth; b.textContent = txt; b.className = 'show ' + cls;
  },
  feed(txt, color = '#fff') {
    const d = el('div', {text: txt}); d.style.setProperty('--c', color); $('#feed').prepend(d);
    setTimeout(() => d.remove(), 5000); while ($('#feed').children.length > 5) $('#feed').lastChild.remove();
  },
  say(msg) { const m = $('#msg'); m.textContent = msg; m.classList.remove('hide'); clearTimeout(this._sayT); this._sayT = setTimeout(() => m.classList.add('hide'), 4000); },
  /** podium: 1-2-3 on medal stands, everybody else in a list below */
  showWinner() {
    const s = S(), r = ranking(), P1 = s.players[r[0]]; if (!P1) return;
    const w = $('#winner'); w.style.setProperty('--wc', this.color(P1));
    $('#podTitle').textContent = '🏆 ' + t('podiumTitle');
    const stand = $('#podium'); stand.innerHTML = '';
    const podPic = artUrl('podium');
    stand.classList.toggle('has-img', !!podPic);
    if (podPic) stand.append(el('img', {class: 'pod-bg', src: podPic, alt: ''}));
    [[1, 1], [0, 0], [2, 2]].forEach(([idx, k]) => {   // visual order: 2nd, 1st, 3rd
      const pid = r[idx], p = s.players[pid]; if (!p) return;
      const medal = ['🥇', '🥈', '🥉'][idx], mpic = artUrl(['trophy', 'medal-silver', 'medal-bronze'][idx]);
      const st = el('div', {class: 'stand r' + (idx + 1)},
        el('div', {class: 'who'},
          el('div', {class: 'medal'}, mpic ? el('img', {src: mpic, alt: medal}) : medal),
          el('div', {class: 'pbadge'}, el('i'), el('b', {class: 'nm', text: p.name})),
          el('small', {text: `✓ ${p.correct} ${t('correctN')}`})),
        podPic ? null : el('div', {class: 'blk'}, el('span', {text: idx + 1})));
      st.style.setProperty('--c', this.color(p)); stand.append(st); void k;
    });
    const rest = $('#podRest'); rest.innerHTML = '';
    r.slice(3).forEach((pid, i) => { const p = s.players[pid]; const row = el('div', {class: 'rr'}, el('span', {class: 'num', text: i + 4}), el('i'), el('b', {text: p.name}), el('small', {text: '✓ ' + p.correct})); row.style.setProperty('--c', this.color(p)); rest.append(row); });
    rest.classList.toggle('hide', r.length < 4);
    $('#wBack').textContent = t('backBoard'); $('#wNew').textContent = '🆕 ' + t('newGame');
    w.classList.remove('hide');
  },
  hideWinner() { $('#winner').classList.add('hide'); SCENE.clearFocus(); if (S() && S().phase === 'end') this.setMoving(false); },
  /** big custom confirm (never window.confirm) */
  confirm(text) {
    return new Promise(res => {
      $('#cfText').textContent = text; $('#cfYes').textContent = t('yes'); $('#cfNo').textContent = t('no');
      $('#confirm').classList.remove('hide');
      const done = v => { $('#confirm').classList.add('hide'); res(v); };
      $('#cfYes').onclick = () => done(true); $('#cfNo').onclick = () => done(false);
    });
  },
  /* ---------- players panel (rename, nudge, kick) ---------- */
  openPlayers() { $('#players').classList.remove('hide'); this.renderPlayers(); },
  renderPlayers() {
    const s = S(), body = $('#plBody'); $('#plTitle').textContent = '👥 ' + t('fix');
    const ids = s.phase === 'lobby' ? laneOrder().map(([id]) => id) : ranking();
    const sig = [s.phase, getLang(), ids.map(id => { const p = s.players[id]; return [id, p.name, p.online, p.bot, p.correct, p.item, p.prog.toFixed(1)].join('~'); }).join('|')].join('#');
    if (body.querySelector('input') || this._plSig === sig) return;   // nothing changed (or somebody is typing): keep the buttons still so clicks land
    this._plSig = sig; const old = el('div'); old.append(...body.querySelectorAll('.pcard')); body.innerHTML = '';
    body.append(el('div', {class: 'row'},
      el('button', {class: 'btn', text: '🤖 ' + t('addBots'), onclick: () => E.addBots(2)}),
      el('button', {class: 'btn', text: t('clearBots'), onclick: () => E.clearBots()}),
      el('button', {class: 'btn', text: t('kickOff'), onclick: () => E.kickOffline()})));
    if (!ids.length) body.append(el('div', {class: 'info', text: t('noPlayersT')}));
    const grid = el('div', {class: 'pgrid'}); body.append(grid);
    grid.append(...keepCards(old, ids.map((pid, i) => this.card(pid, s.phase === 'lobby' ? 0 : i + 1, s.phase !== 'lobby'))));
  },
  /** one player card wired to the engine */
  card(pid, rank, nudge) {
    const p = S().players[pid];
    return playerCard({pid, name: p.name, color: this.color(p), type: p.boat && p.boat.type, online: p.online, bot: p.bot, correct: nudge ? p.correct : null, item: p.item, rank,
      onRename: v => E.renamePlayer(pid, v), onKick: () => kick(pid), onNudge: nudge ? d => E.nudge(pid, d) : null});
  },
  /** timer bar + clock, every frame */
  timerLoop() {
    const s = S();
    if (s && s.phase === 'question') {
      const left = E.remaining(), k = clamp(left / s.qDur, 0, 1);
      $('#qBar i').style.transform = `scaleX(${k})`;
      const sec = Math.ceil(left / 1000); const c = $('#qClock'); c.textContent = sec; c.classList.toggle('low', sec <= 5);
    } else if (s && s.phase === 'review') { $('#qBar i').style.transform = 'scaleX(0)'; $('#qClock').textContent = '✔'; $('#qClock').classList.remove('low'); }
    requestAnimationFrame(() => this.timerLoop());
  },
  toggleLang() { P().lang = getLang() === 'en' ? 'vi' : 'en'; setLang(P().lang); saveP(); this._qKey = null; this.renderAll(); },
  toggleMusic() { P().music = !P().music; AU.init(); AU.setVol(); saveP(); this.renderTop(); },
  toggleMute() { P().mute = !P().mute; AU.setVol(); saveP(); this.renderTop(); },
};
export {esc};
