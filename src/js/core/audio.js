/* ============================================================
   AUDIO: one shared AudioContext, synthesised "steel drum + sea" sounds,
   optional uploaded file per category (stored in IndexedDB as dataURL)
   ============================================================ */
import {IDB} from './storage.js';
import {SND_CATS} from './config.js';
import {MUSIC} from './music.js';

export const AU = {
  ctx: null, master: null, bufs: {}, uploads: {}, P: null, amb: null,
  bind(P) { this.P = P; MUSIC.bind(this); if (this.ctx) MUSIC.sync(); },
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); this.setVol();
      const kick = () => { if (this.ctx.state === 'suspended') this.ctx.resume(); };   // browsers start audio only after a click: any click wakes it
      addEventListener('pointerdown', kick, true); addEventListener('keydown', kick, true);
    } catch (e) {}
  },
  setVol() {
    if (this.master) this.master.gain.value = (this.P && !this.P.mute) ? this.P.vol / 100 : 0;
    this.ambient(); MUSIC.sync();
  },
  tone(f, d, type = 'sine', v = .3, f2 = null, delay = 0, out) {
    const c = this.ctx; if (!c) return; const t0 = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + d);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + .012); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    o.connect(g).connect(out || this.master); o.start(t0); o.stop(t0 + d + .05);
  },
  /** steel-drum-like pluck: sine + detuned overtone */
  pan(f, d = .5, v = .22, delay = 0, out) { this.tone(f, d, 'sine', v, null, delay, out); this.tone(f * 2.76, d * .4, 'sine', v * .35, null, delay, out); this.tone(f * 1.5, d * .6, 'triangle', v * .2, null, delay, out); },
  noiseBuf() {
    if (!this._nb) {
      const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), ch = b.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; this._nb = b;
    }
    return this._nb;
  },
  noise(d, v = .3, ftype = 'lowpass', f = 1200, f2 = null, delay = 0, out) {
    const c = this.ctx; if (!c) return; const t0 = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf();
    const fl = c.createBiquadFilter(); fl.type = ftype; fl.frequency.setValueAtTime(f, t0);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    const g = c.createGain(); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    s.connect(fl).connect(g).connect(out || this.master); s.start(t0); s.stop(t0 + d + .05);
  },
  bus(cat) { const g = this.ctx.createGain(); g.gain.value = ((this.P.catVol || {})[cat] ?? 100) / 100; g.connect(this.master); return g; },
  synth: {
    click(o) { AU.tone(1100, .05, 'square', .06, null, 0, o); },
    join(o) { AU.pan(784, .3, .2, 0, o); AU.pan(1175, .4, .2, .08, o); },
    start(o) { AU.tone(220, 1.4, 'sawtooth', .16, 230, 0, o); AU.tone(277, 1.4, 'sawtooth', .12, 285, 0, o); AU.tone(110, 1.5, 'square', .08, null, 0, o); AU.noise(1.4, .2, 'bandpass', 300, 900, .1, o); },
    suspense(o) { AU.tone(1300, .05, 'square', .08, null, 0, o); },
    boost(o) { AU.noise(.9, .35, 'bandpass', 400, 3500, 0, o); AU.tone(160, .9, 'sawtooth', .12, 420, 0, o); [523, 659, 784].forEach((f, i) => AU.pan(f, .35, .14, i * .07, o)); },
    slow(o) { AU.tone(300, .7, 'sawtooth', .12, 70, 0, o); AU.noise(.5, .15, 'lowpass', 800, 100, 0, o); },
    item(o) { [880, 1109, 1319, 1760].forEach((f, i) => AU.pan(f, .4, .14, i * .06, o)); },
    rocket(o) { AU.noise(1.1, .35, 'bandpass', 1800, 300, 0, o); AU.tone(900, 1, 'sawtooth', .1, 200, 0, o); },
    hit(o) { AU.noise(1, .7, 'lowpass', 2200, 60, 0, o); AU.tone(120, .8, 'sine', .7, 35, 0, o); AU.noise(1.2, .25, 'highpass', 3000, 800, .15, o); },
    mine(o) { AU.tone(500, .35, 'sine', .25, 1400, 0, o); AU.tone(1400, .4, 'sine', .2, 300, .3, o); AU.noise(.6, .3, 'lowpass', 1500, 200, .45, o); },
    shield(o) { [1319, 1568, 2093].forEach((f, i) => AU.tone(f, .7, 'triangle', .12, f * 1.02, i * .04, o)); },
    win(o) { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => AU.pan(f, i === 5 ? 1 : .3, .22, i * .16, o)); [262, 330, 392].forEach(f => AU.tone(f, 1.4, 'triangle', .09, null, .85, o)); },
  },
  async play(cat) {
    this.init(); if (!this.ctx || !this.P || this.P.mute) return;
    const out = this.bus(cat);
    if (this.uploads[cat]) {
      try {
        if (!this.bufs[cat]) { const r = await fetch(this.uploads[cat]); this.bufs[cat] = await this.ctx.decodeAudioData(await r.arrayBuffer()); }
        const s = this.ctx.createBufferSource(); s.buffer = this.bufs[cat]; s.connect(out); s.start(); return;
      } catch (e) { console.warn('custom sound failed', cat, e); }
    }
    (this.synth[cat] || this.synth.click)(out);
  },
  async loadUploads() { for (const c of SND_CATS) { const v = await IDB.get('snd_' + c); if (v) this.uploads[c] = v; } },
  async setUpload(cat, dataUrl) {
    delete this.bufs[cat];
    if (dataUrl) { this.uploads[cat] = dataUrl; await IDB.set('snd_' + cat, dataUrl); }
    else { delete this.uploads[cat]; await IDB.del('snd_' + cat); }
  },
  /** quiet looping sea wash (filtered noise with a slow swell) */
  ambient() {
    const c = this.ctx; if (!c) return;
    const want = this.P && this.P.ambient && !this.P.mute;
    if (want && !this.amb) {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf(); s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
      const g = c.createGain(); g.gain.value = .05;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .12; lg.gain.value = .035; lfo.connect(lg).connect(g.gain);
      s.connect(f).connect(g).connect(this.master); s.start(); lfo.start(); this.amb = {s, lfo};
    } else if (!want && this.amb) { try { this.amb.s.stop(); this.amb.lfo.stop(); } catch (e) {} this.amb = null; }
  },
};
