/* ============================================================
   TRANSPORT: picks PeerJS (default), Firebase relay (?fb=) or local relay (?net=local)
   ============================================================ */
import {ID_PREFIX} from '../core/config.js';
import {fbBase, FBHost, FBPeer} from './firebase-relay.js';
import {LocalHost, LocalPeer} from './local-relay.js';

export const URLP = new URLSearchParams(location.search);
export const LOCAL = URLP.get('net') === 'local';

export function peerOpts(server) {
  // several STUN servers + a public TURN relay as a last resort (some Wi-Fi networks block peer-to-peer)
  const o = {debug: 0, config: {iceCandidatePoolSize: 4, iceServers: [
    {urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:global.stun.twilio.com:3478']},
    {urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turns:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject'}]}};
  const s = String(server || '').trim(); if (!s) return o;
  const m = s.replace(/^wss?:\/\/|^https?:\/\//, '').match(/^([^:/]+)(?::(\d+))?(\/.*)?$/); if (!m) return o;
  return {...o, host: m[1], port: +(m[2] || (/^https/.test(s) ? 443 : 9000)), path: m[3] || '/', secure: /^(https|wss):/.test(s)};
}
export function hostPeer(room, P) {
  if (LOCAL) return new LocalHost(room);
  if (fbBase(P.fbUrl)) return new FBHost(room, P.fbUrl);
  return new window.Peer(ID_PREFIX + room, peerOpts(P.peerServer));
}
export function phonePeer() {
  if (LOCAL) return new LocalPeer();
  if (fbBase(URLP.get('fb'))) return new FBPeer(URLP.get('fb'));
  return new window.Peer(peerOpts(URLP.get('ps')));
}
export function phoneConnect(peer, room) {
  if (LOCAL || fbBase(URLP.get('fb'))) return peer.connect(room);
  return peer.connect(ID_PREFIX + room, {reliable: true});
}
