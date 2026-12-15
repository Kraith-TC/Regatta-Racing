/* ============================================================
   MUSIC: background music for the TV.
   - built in: an original 8-bit pirate jig (6/8, D minor), played live with WebAudio
     (square lead, triangle bass, noise drums), so no file is needed
   - or the teacher's own file (any audio file), kept in IndexedDB, looped
   Goes through AU.master, so the main volume and mute apply too.
   ============================================================ */
import {IDB} from './storage.js';

const NOTE = {C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11};
const hz = n => { const m = /^([A-G][#b]?)(\d)$/.exec(n); return m ? 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12) : 0; };

/* one bar = 6 eighth notes. "-" holds the note before, "." is a rest */
const LEAD = [
  'D5 - A4 D5 E5 F5', 'E5 - D5 C5 - A4', 'G4 - C5 E5 - C5', 'G5 - F5 E5 - .',
  'F5 - D5 Bb4 - D5', 'F5 - G5 F5 E5 D5', 'E5 - C#5 A4 - C#5', 'E5 - - A4 . .',
  'D5 E5 F5 A5 - F5', 'G5 - Bb5 G5 - D5', 'E5 F5 G5 C6 - G5', 'A5 - F5 C5 - .',
  'D5 - F5 Bb5 - A5', 'G5 F5 E5 D5 - Bb4', 'C#5 - E5 A5 - G5', 'F5 E5 C#5 D5 - .',
];
/* chord per bar: [root, fifth, third] for the bass "oom-pah" and the soft arpeggio */
const CH = {Dm: ['D2', 'A2', 'F3'], C: ['C2', 'G2', 'E3'], Bb: ['Bb1', 'F2', 'D3'], A: ['A1', 'E2', 'C#3'], Gm: ['G1', 'D2', 'Bb2'], F: ['F2', 'C3', 'A3']};
const CHORDS = ['Dm', 'Dm', 'C', 'C', 'Bb', 'Bb', 'A', 'A', 'Dm', 'Gm', 'C', 'F', 'Bb', 'Gm', 'A', 'Dm'];
const EIGHTH = 60 / 116 / 3;   // dotted quarter = 116 bpm

/** the jig as a list of events: [step, voice, note, length in steps] */
function score() {
  const ev = [];
  LEAD.forEach((bar, b) => {
    const st = bar.split(/\s+/);
    st.forEach((n, i) => {
      if (n === '-' || n === '.') return;
      let len = 1; while (st[i + len] === '-') len++;
      ev.push([b * 6 + i, 'lead', n, len]);
    });
    const [r, f, th] = CH[CHORDS[b]];
    ev.push([b * 6, 'bass', r, 2], [b * 6 + 3, 'bass', f, 2], [b * 6 + 2, 'arp', th.replace(/\d/, d => +d + 1), 1], [b * 6 + 5, 'arp', th.replace(/\d/, d => +d + 1), 1]);
    ev.push([b * 6, 'kick'], [b * 6 + 3, 'snare'], [b * 6 + 1, 'hat'], [b * 6 + 2, 'hat'], [b * 6 + 4, 'hat'], [b * 6 + 5, 'hat']);
  });
  return ev;
}
const SCORE = score(), STEPS = LEAD.length * 6;

export const MUSIC = {
  AU: null, gain: null, timer: 0, playing: '', step: 0, nextT: 0, buf: null, bufRev: -1, src: null, hasFile: false,
  bind(AU) { this.AU = AU; IDB.get('music_file').then(v => { this.hasFile = !!v; }); },
  /** start / stop / switch so that what plays matches the settings */
  async sync() {
    const AU = this.AU, P = AU && AU.P, c = AU && AU.ctx; if (!c) return;
    if (!this.gain) { this.gain = c.createGain(); this.gain.connect(AU.master); }
    this.gain.gain.setTargetAtTime(P ? (P.musicVol ?? 40) / 100 : 0, c.currentTime, .05);
    let want = P && P.music && !P.mute ? (P.musicSrc === 'file' ? 'file' : 'pirate') : '';
    if (want === 'file' && !(await this.loadFile(P.musicRev || 0))) want = 'pirate';   // no file uploaded yet: the built-in tune
    if (want === this.playing) return;
    this.stop();
    if (want === 'pirate') { this.playing = 'pirate'; this.step = 0; this.nextT = c.currentTime + .1; this.timer = setInterval(() => this.pump(), 60); this.pump(); }
    else if (want === 'file') { const s = c.createBufferSource(); s.buffer = this.buf; s.loop = true; s.connect(this.gain); s.start(); this.src = s; this.playing = 'file'; }
  },
  stop() {
    clearInterval(this.timer); this.timer = 0;
    if (this.src) { try { this.src.stop(); } catch (e) {} this.src = null; }
    this.playing = '';
  },
  async loadFile(rev) {
    if (this.buf && this.bufRev === rev) return true;
    const d = await IDB.get('music_file'); this.hasFile = !!d; if (!d) { this.buf = null; return false; }
    try { const r = await fetch(d); this.buf = await this.AU.ctx.decodeAudioData(await r.arrayBuffer()); this.bufRev = rev; if (this.playing === 'file') this.stop(); return true; }
    catch (e) { console.warn('music file failed', e); this.buf = null; return false; }
  },
  async setFile(dataUrl) {
    if (dataUrl) await IDB.set('music_file', dataUrl); else await IDB.del('music_file');
    this.hasFile = !!dataUrl; this.buf = null; this.bufRev = -1; if (this.playing === 'file') this.stop();
  },
  /** schedule the jig a little ahead of time (a timer can be late; the audio clock is not) */
  pump() {
    const c = this.AU.ctx; if (!c || this.playing !== 'pirate') return;
    if (this.nextT < c.currentTime - .5) this.nextT = c.currentTime + .05;   // the tab slept: do not play a burst of missed notes
    while (this.nextT < c.currentTime + .35) {
      const st = this.step % STEPS, t = this.nextT;
      for (const e of SCORE) if (e[0] === st) this.voice(e, t);
      this.step++; this.nextT += EIGHTH;
    }
  },
  voice([, v, n, len], t) {
    const c = this.AU.ctx, out = this.gain;
    const note = (type, f, d, vol, slide = 0) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008);
      g.gain.setValueAtTime(vol, t + d * .7); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + .02);
    };
    const hit = (d, vol, type, f) => {
      const s = c.createBufferSource(); s.buffer = this.AU.noiseBuf();
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      s.connect(fl).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + .02);
    };
    if (v === 'lead') { note('square', hz(n), len * EIGHTH * .92, .075); note('square', hz(n) * 1.004, len * EIGHTH * .92, .03); }
    else if (v === 'bass') note('triangle', hz(n), len * EIGHTH * .9, .22);
    else if (v === 'arp') note('square', hz(n), EIGHTH * .5, .025);
    else if (v === 'kick') { note('sine', 150, .14, .35, .3); }
    else if (v === 'snare') hit(.12, .16, 'bandpass', 1800);
    else if (v === 'hat') hit(.03, .05, 'highpass', 7000);
  },
};
