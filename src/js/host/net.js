/* ============================================================
   HOST NETWORK: accepts phone connections (PeerJS / Firebase / local)
   Messages phone -> host: join, rename, ans, use
   Messages host -> phone: hello, welcome, wait, q, ack, pause, res, pos, item, hit, end, reset, kicked
   ============================================================ */
import {G, saveP, saveS} from './state.js';
import {hostPeer} from '../net/transport.js';
import {mkCode} from '../core/util.js';
import {AU} from '../core/audio.js';
import {getLang} from '../core/i18n.js';
import * as E from './engine.js';
import {UI} from './ui.js';

export const NETH = {};
export function startHost() {
  const P = G.P, NET = G.NET;
  if (!P.room) { P.room = mkCode(5); saveP(); }
  if (NET.peer) { try { NET.peer.destroy(); } catch (e) {} }
  NET.status = 'connecting'; UI.renderNet();
  let peer;
  try { peer = hostPeer(P.room, P); } catch (e) { console.warn(e); NET.status = 'error'; UI.renderNet(); return; }
  NET.peer = peer;
  peer.on('open', () => { NET.status = 'online'; NET.retries = 0; UI.renderNet(); });
  peer.on('connection', conn => {
    conn.on('open', () => conn.send({t: 'hello', sid: G.S.sid, lang: getLang(), phase: G.S.phase}));
    conn.on('data', m => onMsg(conn, m));
    conn.on('close', () => onClose(conn));
    conn.on('error', () => onClose(conn));
  });
  peer.on('disconnected', () => { NET.status = 'connecting'; UI.renderNet(); setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) {} }, 1500); });
  peer.on('error', e => {
    console.warn('peer error', e.type, e);
    if (e.type === 'unavailable-id') {   // room code taken (old tab still open): retry, then pick a new code
      NET.retries++; NET.status = 'connecting'; UI.renderNet();
      setTimeout(() => { if (NET.retries > 6) { P.room = mkCode(5); saveP(); UI.renderLobby(); } startHost(); }, 2500);
    } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
      NET.status = 'error'; UI.renderNet();
      setTimeout(() => { if (NET.peer === peer && (peer.disconnected || peer.destroyed)) startHost(); }, 4000);
    }
  });
}
export function sendTo(pid, m) { const c = G.NET.conns.get(pid); if (c && c.open && m) { try { c.send(m); } catch (e) {} } }
export function broadcast(fn) { for (const [pid, c] of G.NET.conns) { const m = fn(pid); if (m && c.open) { try { c.send(m); } catch (e) {} } } }
function onClose(conn) {
  const pid = conn._pid; if (!pid) return;
  if (G.NET.conns.get(pid) === conn) {
    G.NET.conns.delete(pid);
    const p = G.S.players[pid]; if (p) { p.online = false; E.syncScene(); UI.renderAll(); saveS(); }
  }
}
const cleanName = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 20);
function onMsg(conn, m) {
  if (!m || typeof m !== 'object') return;
  const S = G.S;
  if (m.t === 'join') {
    const pid = String(m.pid || '').slice(0, 40); if (!pid) return;
    const p = E.addPlayer(pid, cleanName(m.name) || 'Sailor', false, m.boat);
    if (!p) { conn.send({t: 'full'}); return; }
    const old = G.NET.conns.get(pid); if (old && old !== conn) { try { old.close(); } catch (e) {} }
    conn._pid = pid; G.NET.conns.set(pid, conn);
    AU.play('join');
    conn.send({t: 'welcome', pid, sid: S.sid, ...E.meFor(pid), phase: S.phase});
    sendCurrent(pid);
    E.syncScene(); UI.renderAll(); saveS();
  } else if (m.t === 'boat') {
    if (m.seq !== undefined) { if (m.seq < (conn._bseq || 0)) return; conn._bseq = m.seq; }   // an older pick arriving late must not undo a newer one
    if (E.setBoat(conn._pid, m.boat, m.part)) conn.send({t: 'welcome', pid: conn._pid, sid: G.S.sid, ...E.meFor(conn._pid), phase: G.S.phase, bseq: m.seq});
  } else if (m.t === 'rename') {
    const p = S.players[conn._pid], nm = cleanName(m.name); if (!p || !nm || S.phase !== 'lobby') return;
    p.name = nm; conn.send({t: 'welcome', pid: conn._pid, sid: S.sid, ...E.meFor(conn._pid), phase: S.phase}); E.syncScene(); UI.renderAll(); saveS();
  } else if (m.t === 'ans') E.onAnswer(conn._pid, m.qi, m.c, m.text);
  else if (m.t === 'use') E.useItem(conn._pid, typeof m.target === 'string' ? m.target : null);
}
export function sendCurrent(pid) {
  const S = G.S, p = S.players[pid]; if (!p) return;
  sendTo(pid, {t: 'item', item: p.item, mates: E.meFor(pid).mates});
  if (S.phase === 'question' && !S.ans[pid]) sendTo(pid, E.qPayload(pid));
  else if (S.phase === 'end') { const r = Object.keys(S.players).length; sendTo(pid, {t: 'end', place: E.meFor(pid).rank, of: r, winner: S.players[S.winner]?.name || '', correct: p.correct, total: S.qi + 1, ...E.meFor(pid)}); }
  else sendTo(pid, {t: 'wait', ...E.meFor(pid), lobby: S.phase === 'lobby'});
}
export function kick(pid) {
  sendTo(pid, {t: 'kicked'}); const c = G.NET.conns.get(pid);
  if (c) setTimeout(() => { try { c.close(); } catch (e) {} }, 300);
  G.NET.conns.delete(pid); E.removePlayer(pid);
}
