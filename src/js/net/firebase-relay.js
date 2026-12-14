/* Firebase Realtime Database relay (alternative to WebRTC), taken from Answer Clash.
   Works on any Wi-Fi that can open websites. Paths live under regatta/rooms/<ROOM> so one Firebase project can be shared with Answer Clash (rooms/<ROOM>). Mimics the small part of the PeerJS API the game uses. */
export function fbBase(s) {
  s = String(s || '').trim(); const loc = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(s);   // plain http only for local testing
  s = s.replace(/^https?:\/\//, '').replace(/[\/?#].*$/, '');
  return s ? (loc ? 'http://' : 'https://') + s : '';
}
export function fbHostName(s) { const b = fbBase(s); return b.startsWith('http://') ? b : b.replace(/^https:\/\//, ''); }
export class FBEmitter {
  constructor() { this._h = {}; }
  on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; }
  emit(ev, ...a) { (this._h[ev] || []).slice().forEach(fn => { try { fn(...a); } catch (e) { console.warn('fb handler', ev, e); } }); }
}
/* one direction of messages under a path, serial sending with retries */
class FBOut {
  constructor(base, path, onFail) { this.base = base; this.path = path; this.seq = 0; this.q = []; this.busy = false; this.onFail = onFail; this.dead = false; }
  push(m) {
    this.q.push({k: String(++this.seq).padStart(8, '0'), m: JSON.stringify(m)});
    if (!this.busy) this.run();
  }
  async run() {
    this.busy = true;
    while (this.q.length && !this.dead) {
      const it = this.q[0]; let ok = false;
      for (let i = 0; i < 4 && !ok && !this.dead; i++) {
        try {
          const r = await fetch(`${this.base}/${this.path}/${it.k}.json`, {method: 'PUT', body: JSON.stringify({m: it.m})});
          ok = r.ok;
        } catch (e) {}
        if (!ok) await new Promise(r => setTimeout(r, 600 * (i + 1)));
      }
      if (!ok) { this.q.length = 0; this.busy = false; if (this.onFail) this.onFail(); return; }
      this.q.shift();
    }
    this.busy = false;
  }
}
/* stream of children under `path`; calls cb(connId,key,msgObj) once per message in order, queues deletions */
class FBIn {
  constructor(base, path, cb, onState, nested) {
    this.base = base; this.path = path; this.cb = cb; this.onState = onState; this.nested = nested;   // nested: path/<connId>/<key> else path/<key>
    this.seen = new Set(); this.dels = new Set(); this.es = null; this.closed = false;
    this.delT = setInterval(() => this.flush(), 1500);
  }
  open() {
    if (this.es) { try { this.es.close(); } catch (e) {} }
    const es = this.es = new EventSource(`${this.base}/${this.path}.json`);
    es.onopen = () => this.onState && this.onState(true);
    es.onerror = () => { if (this.es !== es) return; try { es.close(); } catch (e) {} this.es = null; this.onState && this.onState(false); };
    const ev = e => { try { const d = JSON.parse(e.data); if (d) this.handle(d.path || '/', d.data); } catch (x) {} };
    es.addEventListener('put', ev); es.addEventListener('patch', ev);
    es.addEventListener('cancel', () => { if (this.es === es) { try { es.close(); } catch (e) {} this.es = null; this.onState && this.onState(false); } });
  }
  handle(path, data) {
    const segs = path.split('/').filter(Boolean);
    const depth = this.nested ? 2 : 1;
    if (data === null || data === undefined) return;
    const walk = (segs, data) => {
      if (segs.length >= depth) {
        const ids = segs.slice(0, depth);
        if (data && typeof data === 'object' && typeof data.m === 'string') this.deliver(ids, data.m);
        else if (data && typeof data === 'object' && segs.length === depth && data.m !== undefined) this.deliver(ids, String(data.m));
        return;
      }
      if (data && typeof data === 'object') Object.keys(data).sort().forEach(k => walk([...segs, k], data[k]));
    };
    walk(segs, data);
  }
  deliver(ids, m) {
    const id = ids.join('/'); if (this.seen.has(id)) return;
    this.seen.add(id); this.dels.add(id);
    let msg; try { msg = JSON.parse(m); } catch (e) { return; }
    this.cb(this.nested ? ids[0] : '', this.nested ? ids[1] : ids[0], msg);
  }
  async flush() {
    if (!this.dels.size) return;
    const body = {}; this.dels.forEach(k => body[k] = null); this.dels.clear();
    try { await fetch(`${this.base}/${this.path}.json`, {method: 'PATCH', body: JSON.stringify(body), keepalive: true}); } catch (e) { Object.keys(body).forEach(k => this.dels.add(k)); }
  }
  close() { this.closed = true; clearInterval(this.delT); if (this.es) { try { this.es.close(); } catch (e) {} this.es = null; } }
}
/* ---------- host side: looks like a PeerJS Peer that receives connections ---------- */
export class FBHost extends FBEmitter {
  constructor(room, dbHost) {
    super(); this.room = room; this.base = fbBase(dbHost); this.destroyed = false; this.open = false; this.disconnected = false;
    this.conns = new Map();
    if (!this.base) { this.disconnected = true; setTimeout(() => this.emit('error', {type: 'network'}), 0); return; }
    this.start();
  }
  async start() {
    try { await fetch(`${this.base}/regatta/rooms/${this.room}.json`, {method: 'DELETE'}); }
    catch (e) { if (!this.destroyed) { this.disconnected = true; this.emit('error', {type: 'network'}); } return; }
    if (this.destroyed) return;
    this.inp = new FBIn(this.base, `regatta/rooms/${this.room}/up`, (cid, key, msg) => this.onUp(cid, msg), ok => {
      if (this.destroyed) return;
      if (ok) { this.open = true; this.disconnected = false; this.emit('open', this.room); }
      else { this.open = false; this.disconnected = true; this.emit('disconnected'); }
    }, true);
    this.inp.open();
    this.hb = setInterval(() => {
      const now = Date.now();
      this.conns.forEach((c, cid) => {
        if (now - c._seen > 15000) this.drop(cid);
        else if (c.open) c.out.push({t: '__hb'});
      });
    }, 5000);
  }
  reconnect() { if (!this.destroyed && this.inp) this.inp.open(); }
  onUp(cid, msg) {
    if (!msg || typeof msg !== 'object') return;
    let c = this.conns.get(cid);
    if (msg.t === '__bye') { if (c) this.drop(cid); return; }
    if (!c) {
      c = new FBConn(this, cid); this.conns.set(cid, c);
      this.emit('connection', c);
      c.open = true; c.emit('open');
    }
    c._seen = Date.now();
    if (msg.t === '__hb' || msg.t === '__open') return;
    c.emit('data', msg);
  }
  drop(cid) {
    const c = this.conns.get(cid); if (!c) return;
    this.conns.delete(cid); const was = c.open; c.open = false; c.out.dead = true;
    fetch(`${this.base}/regatta/rooms/${this.room}/down/${cid}.json`, {method: 'DELETE', keepalive: true}).catch(() => {});
    fetch(`${this.base}/regatta/rooms/${this.room}/up/${cid}.json`, {method: 'DELETE', keepalive: true}).catch(() => {});
    if (was) c.emit('close');
  }
  destroy() {
    if (this.destroyed) return; this.destroyed = true; this.open = false; clearInterval(this.hb);
    this.conns.forEach(c => { c.open = false; c.out.dead = true; });
    if (this.inp) this.inp.close();
    try { fetch(`${this.base}/regatta/rooms/${this.room}.json`, {method: 'DELETE', keepalive: true}).catch(() => {}); } catch (e) {}
  }
}
class FBConn extends FBEmitter {
  constructor(host, cid) {
    super(); this.host = host; this.cid = cid; this.open = false; this._seen = Date.now();
    this.out = new FBOut(host.base, `regatta/rooms/${host.room}/down/${cid}`, () => host.drop(cid));
  }
  send(m) { if (this.open) this.out.push(m); }
  close() { if (this.open) { this.out.push({t: '__bye'}); const h = this.host, id = this.cid; setTimeout(() => h.drop(id), 400); } }
}
/* ---------- phone side: looks like a PeerJS Peer that can connect() ---------- */
export class FBPeer extends FBEmitter {
  constructor(dbHost) {
    super(); this.base = fbBase(dbHost); this.destroyed = false; this.open = true; this.disconnected = false;
    setTimeout(() => { if (!this.destroyed) this.emit('open', 'fb'); }, 0);
  }
  connect(room) { return new FBPhoneConn(this, room); }
  reconnect() {}
  destroy() { this.destroyed = true; this.open = false; }
}
class FBPhoneConn extends FBEmitter {
  constructor(peer, room) {
    super(); this.peer = peer; this.room = room; this.open = false; this.closed = false;
    this.cid = Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
    const b = peer.base;
    this.out = new FBOut(b, `regatta/rooms/${room}/up/${this.cid}`, () => this.fail());
    this._seen = Date.now();
    this.inp = new FBIn(b, `regatta/rooms/${room}/down/${this.cid}`, (id, key, msg) => this.onDown(msg), ok => { if (!ok && !this.closed) setTimeout(() => { if (!this.closed && this.inp) this.inp.open(); }, 1500); }, false);
    this.inp.open();
    this.hello = () => { if (!this.open && !this.closed) { this.out.push({t: '__open'}); } };
    this.hello(); this.helloT = setInterval(this.hello, 2500);
    this.hb = setInterval(() => {
      if (this.closed) return;
      if (Date.now() - this._seen > 16000) { this.fail(); return; }
      if (this.open) this.out.push({t: '__hb'});
    }, 4000);
  }
  onDown(msg) {
    if (!msg || typeof msg !== 'object') return;
    this._seen = Date.now();
    if (!this.open) { this.open = true; clearInterval(this.helloT); this.emit('open'); }
    if (msg.t === '__hb') return;
    if (msg.t === '__bye') { this.fail(); return; }
    this.emit('data', msg);
  }
  send(m) { if (!this.closed) this.out.push(m); }
  fail() { if (this.closed) return; const was = this.open; this.teardown(); this.emit(was ? 'close' : 'error', {type: 'network'}); }
  teardown() {
    this.closed = true; this.open = false; clearInterval(this.helloT); clearInterval(this.hb);
    this.out.dead = true; if (this.inp) this.inp.close();
  }
  close() {
    if (this.closed) return;
    const b = this.peer.base, p = `regatta/rooms/${this.room}/up/${this.cid}`;
    try { fetch(`${b}/${p}/99999999.json`, {method: 'PUT', body: JSON.stringify({m: JSON.stringify({t: '__bye'})}), keepalive: true}).catch(() => {}); } catch (e) {}
    this.teardown();
  }
}
