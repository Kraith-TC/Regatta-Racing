/* ============================================================
   LOCAL RELAY (?net=local): host and phones as tabs of ONE browser,
   linked with BroadcastChannel. Used by the automated tests and for
   trying the game without phones. Same mini-API as PeerJS.
   ============================================================ */
import {FBEmitter} from './firebase-relay.js';

export class LocalHost extends FBEmitter {
  constructor(room) {
    super(); this.room = room; this.conns = new Map(); this.destroyed = false; this.disconnected = false; this.open = true;
    this.ch = new BroadcastChannel('ar-local-' + room);
    this.ch.onmessage = e => this.onUp(e.data);
    setTimeout(() => this.emit('open', room), 0);
  }
  onUp(d) {
    if (!d || d.dir !== 'up') return;
    let c = this.conns.get(d.cid);
    if (d.m && d.m.t === '__open') {
      if (!c) { c = new LocalConn(this, d.cid); this.conns.set(d.cid, c); this.emit('connection', c); }
      c.open = true; c.out({t: '__ack'}); c.emit('open'); return;
    }
    if (!c) return;
    if (d.m && d.m.t === '__bye') { this.conns.delete(d.cid); c.open = false; c.emit('close'); return; }
    c.emit('data', d.m);
  }
  reconnect() {}
  destroy() { this.destroyed = true; try { this.ch.close(); } catch (e) {} }
}
class LocalConn extends FBEmitter {
  constructor(host, cid) { super(); this.host = host; this.cid = cid; this.open = false; }
  out(m) { this.host.ch.postMessage({dir: 'down', cid: this.cid, m}); }
  send(m) { if (this.open) this.out(JSON.parse(JSON.stringify(m))); }
  close() { this.out({t: '__bye'}); this.open = false; }
}
export class LocalPeer extends FBEmitter {
  constructor() { super(); this.open = true; this.destroyed = false; setTimeout(() => this.emit('open', 'local'), 0); }
  connect(room) { return new LocalPhoneConn(room); }
  reconnect() {}
  destroy() { this.destroyed = true; }
}
class LocalPhoneConn extends FBEmitter {
  constructor(room) {
    super(); this.open = false; this.cid = Math.random().toString(36).slice(2, 10);
    this.ch = new BroadcastChannel('ar-local-' + room);
    this.ch.onmessage = e => {
      const d = e.data; if (!d || d.dir !== 'down' || d.cid !== this.cid) return;
      if (d.m && d.m.t === '__ack') { if (!this.open) { this.open = true; clearInterval(this.hi); this.emit('open'); } return; }
      if (d.m && d.m.t === '__bye') { this.open = false; this.emit('close'); return; }
      this.emit('data', d.m);
    };
    const hello = () => this.ch.postMessage({dir: 'up', cid: this.cid, m: {t: '__open'}});
    hello(); this.hi = setInterval(() => { if (!this.open) hello(); }, 700);
  }
  send(m) { if (this.open) this.ch.postMessage({dir: 'up', cid: this.cid, m}); }
  close() { this.ch.postMessage({dir: 'up', cid: this.cid, m: {t: '__bye'}}); this.open = false; clearInterval(this.hi); try { this.ch.close(); } catch (e) {} }
}
