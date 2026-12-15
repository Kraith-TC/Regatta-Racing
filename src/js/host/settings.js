/* ============================================================
   SETTINGS PANEL (shared by the host tab and the teacher tab)
   Tabs: Play · Questions · Items · Look · Sound · Network · Data
   Every change is saved at once; the host applies it live
   (the teacher tab saves to localStorage, the TV tab hears the 'storage' event).
   ============================================================ */
import {G, saveP, loadPrefs} from './state.js';
import {DEF, SND_CATS, ITEMS, GAME, SAMPLE_BANK} from '../core/config.js';
import {$, el, clamp, download, fileToDataURL, mkCode} from '../core/util.js';
import {t} from '../core/i18n.js';
import {parseBank, bankToCSV} from '../core/questions.js';
import {AU} from '../core/audio.js';
import {MUSIC} from '../core/music.js';
import {SCENE} from '../scene/scene.js';
import {fbBase, fbHostName} from '../net/firebase-relay.js';
import {baseUrl} from './ui.js';
import {LS, IDB} from '../core/storage.js';
import {CLOUD, signIn, signOut, sync, parseFbConfig} from '../net/cloud.js';

const P = () => G.P;
let TAB = 'play', HOOK = {changed() {}, bank() {}, network() {}, factory() {}};
export function setSettingsHooks(h) { HOOK = {...HOOK, ...h}; }
const changed = (what) => { saveP(); HOOK.changed(what); };

function fld(label, hint, control) {
  return el('div', {class: 'fld'}, el('div', {class: 'lab'}, el('b', {text: label}), hint ? el('small', {text: hint}) : null), control);
}
function slider(get, set, min, max, step, unit = '', after) {
  const v = el('span', {class: 'v num'}), r = el('input', {type: 'range', min, max, step});
  const show = () => { v.textContent = get() + unit; };
  r.value = get(); show();
  r.oninput = () => { set(clamp(+r.value || 0, min, max)); show(); };
  r.onchange = () => { changed(); after && after(); };
  return el('div', {class: 'rng'}, r, v);
}
const sl = (key, min, max, step, unit, after) => slider(() => P()[key], v => P()[key] = v, min, max, step, unit, after);
function seg(opts, cur, pick) {
  const box = el('div', {class: 'seg'});
  for (const [val, label] of opts) { const b = el('button', {class: 'btn' + (val === cur ? ' on' : ''), text: label}); b.onclick = () => { pick(val); [...box.children].forEach(c => c.classList.toggle('on', c === b)); }; box.append(b); }
  return box;
}
function tog(key, after) {
  const b = el('button', {class: 'tog' + (P()[key] ? ' on' : '')});
  b.onclick = () => { P()[key] = !P()[key]; b.classList.toggle('on', P()[key]); changed(key); after && after(); };
  return b;
}
function tin(key, ph = '') {
  const i = el('input', {class: 'tin', value: P()[key] || '', placeholder: ph, spellcheck: 'false'});
  i.onchange = () => { P()[key] = i.value.trim(); changed(key); HOOK.network(); };
  return i;
}

export function openSettings(tab) { if (tab) TAB = tab; $('#settings').classList.remove('hide'); buildSettings(); }
export function buildSettings() {
  $('#setTitle').textContent = '⚙️ ' + t('settings');
  const tabs = [['play', '▶ ' + t('tPlay')], ['q', '📝 ' + t('tQ')], ['items', '🎁 ' + t('tItems')], ['look', '🎨 ' + t('tLook')], ['sound', '🔊 ' + t('tSound')], ['net', '📶 ' + t('tNet')], ['acct', '👤 ' + t('tAcct')], ['data', '💾 ' + t('tData')]];
  const nav = $('#setTabs'); nav.innerHTML = '';
  for (const [id, label] of tabs) nav.append(el('button', {class: 'btn' + (id === TAB ? ' on' : ''), text: label, onclick: () => { TAB = id; buildSettings(); }}));
  const p = $('#setPane'); p.innerHTML = '';
  ({play: tabPlay, q: tabQ, items: tabItems, look: tabLook, sound: tabSound, net: tabNet, acct: tabAcct, data: tabData})[TAB](p);
}
const grp = (title, ...kids) => el('section', {class: 'sgrp'}, el('h3', {text: title}), ...kids);
function tabPlay(p) {
  const near = [10, 20, 35, 60].reduce((a, v) => Math.abs(v - P().stepDist) < Math.abs(a - P().stepDist) ? v : a, 20);
  p.append(
    grp('⏱ ' + t('grpQ'),
      fld(t('qTime'), '', sl('qTime', 5, 90, 1, ' s')),
      fld(t('maxQ'), t('maxQH'), sl('maxQ', 0, 60, 1, '')),
      fld(t('shuffleQ'), '', tog('shuffleQ')),
      fld(t('autoNext'), '', tog('autoNext')),
      fld(t('nextDelay'), t('nextDelayH'), sl('nextDelay', 2, 30, 1, ' s'))),
    grp('🏁 ' + t('grpTrack'),
      fld(t('trackLen'), t('stepDistH'), seg([[10, t('tShort')], [20, t('tMed')], [35, t('tLong')], [60, t('tEpic')]], near, v => { P().stepDist = v; changed('stepDist'); buildSettings(); })),
      fld(t('stepDist'), '', sl('stepDist', 4, 80, 1, '')),
      fld(t('anim'), '', sl('moveSec', 1, 15, .5, ' s')),
      fld(t('finishPct'), t('finishH'), sl('finishPct', 30, 100, 5, '%'))),
    grp('⚡ ' + t('grpRules'),
      fld(t('fastBonus'), '', sl('fastBonus', 0, 150, 10, '%')),
      fld(t('wrongStep'), '', sl('wrongStep', 0, 100, 5, '%')),
      fld(t('noAnsStep'), '', sl('noAnsStep', 0, 100, 5, '%'))),
    grp('⛵ ' + t('grpPlayers'),
      fld(t('garageOn'), '', tog('garage')),
      fld(t('boatImgOn'), '', tog('boatImg')),
      fld(t('botAcc'), '', sl('botAcc', 0, 100, 5, '%'))),
  );
}
function tabQ(p) {
  p.append(el('div', {class: 'info', text: t('bankH')}));
  const ta = el('textarea', {class: 'bank', spellcheck: 'false'}); ta.value = P().bank;
  const info = el('div', {class: 'info'});
  const show = () => {
    const r = parseBank(ta.value);
    info.innerHTML = '';
    info.append(`✔ ${t('qOk', {n: r.qs.length})} · ⭐ ${t('hardN', {n: r.qs.filter(x => x.hard).length})}`);
    if (r.errs.length) info.append(el('span', {class: 'err', text: ` · ${t('badLines')}: ${r.errs.slice(0, 12).join(', ')}`}));
    return r;
  };
  const apply = () => { show(); P().bank = ta.value; changed('bank'); HOOK.bank(); };
  ta.oninput = show; ta.onchange = apply; show();
  const fi = el('input', {type: 'file', accept: '.csv,.txt,.tsv,.json,text/*', class: 'hide'});
  fi.onchange = async () => { const f = fi.files[0]; if (!f) return; ta.value = (await f.text()).replace(/^﻿/, ''); apply(); fi.value = ''; };
  p.append(ta, info, el('div', {class: 'row'},
    el('button', {class: 'btn go', text: '✔ ' + t('applyQ'), onclick: apply}),
    el('button', {class: 'btn', text: '📂 ' + t('importQ'), onclick: () => fi.click()}),
    el('button', {class: 'btn', text: '💾 ' + t('exportQ'), onclick: () => download('answer_regatta_questions.csv', bankToCSV(parseBank(ta.value).qs), 'text/csv;charset=utf-8')}),
    el('button', {class: 'btn', text: '⬇ ' + t('sampleFile'), onclick: () => download('answer_regatta_sample.csv', '\ufeff' + SAMPLE_BANK.trim().replace(/\r?\n/g, '\r\n'), 'text/csv;charset=utf-8')}),
    el('button', {class: 'btn', text: '↺ ' + t('sampleQ'), onclick: () => { ta.value = DEF.bank; apply(); }}), fi));
}
function tabItems(p) {
  p.append(fld(t('itemEvery'), '', sl('itemEvery', 0, 10, 1, '')));
  for (const k of Object.keys(ITEMS)) p.append(fld(`${ITEMS[k].icon} ${t(k)}`, t(k + 'D'), slider(() => P().itemW[k], v => P().itemW[k] = v, 0, 100, 5, '')));
  p.append(fld(`${ITEMS.rocket.icon} ${t('rocketHit')}`, '', sl('rocketHit', 10, 200, 10, '%')),
    fld(`${ITEMS.mine.icon} ${t('mineHit')}`, '', sl('mineHit', 10, 200, 10, '%')));
}
/** camera turn: slider (live) + three presets */
function camYawCtl() {
  const box = el('div', {class: 'camyaw'}), apply = (v, live) => { P().camYaw = v; if (SCENE.ok) SCENE.setYaw(v, live); };
  const r = el('input', {type: 'range', min: 0, max: 60, step: 1}), val = el('span', {class: 'v num'});
  const show = () => { val.textContent = P().camYaw + '°'; r.value = P().camYaw; };
  r.oninput = () => { apply(+r.value, true); show(); }; r.onchange = () => { apply(+r.value, false); changed(); };
  show();
  const pre = el('div', {class: 'seg'}); for (const [v, l] of [[0, t('camSide')], [44, t('camMid')], [60, t('camDiag')]]) pre.append(el('button', {class: 'btn', text: l, onclick: () => { apply(v, false); show(); changed(); }}));
  box.append(el('div', {class: 'rng'}, r, val), pre); return box;
}
function tabLook(p) {
  p.append(
    fld(t('theme'), '', seg([['day', '🏝️ ' + t('thDay')], ['sunset', '🌅 ' + t('thSunset')], ['night', '🌃 ' + t('thNight')]], P().theme, v => { P().theme = v; changed('theme'); })),
    fld('🎥 ' + t('camYaw'), t('camYawH'), camYawCtl()),
    fld('⛵ ' + t('boatSize'), t('boatSizeH'), slider(() => P().boatSize ?? 125, v => { P().boatSize = v; if (SCENE.ok) SCENE.setBoatSize(v); }, 60, 200, 5, '%')),
    fld(t('quality'), '', seg([['auto', t('qAuto')], ['high', t('qHigh')], ['low', t('qLow')]], P().quality, v => { P().quality = v; changed('quality'); })),
    fld('🔍 ' + t('size'), '', el('button', {class: 'btn', text: t('size'), onclick: () => openSize()})),
  );
}
function tabSound(p) {
  p.append(fld(t('vol'), '', slider(() => P().vol, v => { P().vol = v; AU.setVol(); }, 0, 100, 5, '%')),
    fld(t('mute'), '', tog('mute', () => AU.setVol())), fld(t('ambient'), '', tog('ambient', () => AU.setVol())));
  // background music: the built-in 8-bit pirate jig, or the teacher's own file
  const mf = el('input', {type: 'file', accept: 'audio/*', class: 'hide'});
  mf.onchange = async () => { const f = mf.files[0]; if (!f) return; await MUSIC.setFile(await fileToDataURL(f)); mf.value = ''; P().musicSrc = 'file'; P().musicRev = (P().musicRev || 0) + 1; P().music = true; changed('sound'); AU.init(); AU.setVol(); buildSettings(); };
  p.append(el('h3', {class: 'sub', text: '🎵 ' + t('music')}),
    fld(t('musicOn'), t('musicH'), tog('music', () => { AU.init(); AU.setVol(); })),
    fld(t('musicVol'), '', slider(() => P().musicVol ?? 40, v => { P().musicVol = v; AU.setVol(); }, 0, 100, 5, '%')),
    fld(t('musicSrc'), MUSIC.hasFile ? t('musicHas') : t('musicNone'), el('div', {class: 'row'},
      seg([['pirate', '🏴‍☠️ ' + t('musicPirate')], ['file', '📁 ' + t('musicFile')]], P().musicSrc || 'pirate', v => { P().musicSrc = v; changed('sound'); AU.init(); AU.setVol(); }),
      el('button', {class: 'btn', text: '⬆ ' + t('upload'), onclick: () => mf.click()}),
      MUSIC.hasFile ? el('button', {class: 'btn', text: '🗑', title: t('reset'), onclick: async () => { await MUSIC.setFile(null); P().musicSrc = 'pirate'; P().musicRev = (P().musicRev || 0) + 1; changed('sound'); AU.setVol(); buildSettings(); }}) : null, mf)),
    el('h3', {class: 'sub', text: '🔔 ' + t('effects')}));
  for (const c of SND_CATS) {
    const fi = el('input', {type: 'file', accept: 'audio/*', class: 'hide'});
    fi.onchange = async () => { const f = fi.files[0]; if (!f) return; await AU.setUpload(c, await fileToDataURL(f)); fi.value = ''; changed('sound'); buildSettings(); };
    p.append(fld(c + (AU.uploads[c] ? ' ★' : ''), '', el('div', {class: 'row'},
      slider(() => P().catVol[c] ?? 100, v => P().catVol[c] = v, 0, 150, 10, '%'),
      el('button', {class: 'btn', text: '▶', title: t('play'), onclick: () => AU.play(c)}),
      el('button', {class: 'btn', text: '⬆ ' + t('upload'), onclick: () => fi.click()}),
      AU.uploads[c] ? el('button', {class: 'btn', text: t('reset'), onclick: async () => { await AU.setUpload(c, null); changed('sound'); buildSettings(); }}) : null, fi)));
  }
}
/** a link that sets Firebase up on any other computer: open it once there (settings are saved per browser) */
function setupLink() {
  const fb = fbBase(P().fbUrl); if (!fb) return '';
  const b = baseUrl(); if (!b) return '';
  return `${b}?fb=${encodeURIComponent(fbHostName(P().fbUrl))}` + (P().fbKey ? `&fbk=${encodeURIComponent(P().fbKey)}` : '') + (P().fbAuthDomain ? `&fba=${encodeURIComponent(P().fbAuthDomain)}` : '');
}
function tabNet(p) {
  const copyBtn = el('button', {class: 'btn', text: '📋 ' + t('fbCopy'), onclick: async () => {
    const link = setupLink(); if (!link) { copyBtn.textContent = '⚠ ' + t('fbNone'); return; }
    try { await navigator.clipboard.writeText(link); copyBtn.textContent = '✓ ' + t('fbCopied'); } catch (e) { window.prompt(t('fbCopy'), link); }
    setTimeout(() => { copyBtn.textContent = '📋 ' + t('fbCopy'); }, 2500);
  }});
  p.append(fld(t('fbUrl'), t('fbH'), tin('fbUrl', 'https://xxxx-default-rtdb.firebaseio.com')),
    fld(t('fbCopy'), t('fbCopyH'), copyBtn),
    fld(t('peerServer'), '', tin('peerServer', 'https://my-peer-server.example.com')),
    fld(t('phoneUrl'), '', tin('phoneUrl', 'https://kraith-tc.github.io/Regatta-Racing/')),
    fld(t('newRoom'), P().room, el('button', {class: 'btn', text: '🔄 ' + t('newRoom'), onclick: () => { P().room = mkCode(5); changed('room'); HOOK.network(); buildSettings(); }})));
}
let ACCT_OFF = null;
/** Google account: sign in, settings saved to the account and loaded on every computer */
function tabAcct(p) {
  if (ACCT_OFF) { ACCT_OFF(); ACCT_OFF = null; }
  const status = el('div', {class: 'acct-st'}), btns = el('div', {class: 'row'});
  const paint = () => {
    const u = CLOUD.user, st = CLOUD.state, hh = d => new Date(d).toLocaleTimeString();
    status.className = 'acct-st ' + st;
    status.textContent = st === 'ok' && u ? `✓ ${u.name || u.email} (${u.email}) · ${t('acSaved')} ${hh(CLOUD.last)}`
      : st === 'syncing' ? '⏳ ' + t('acSync') : st === 'error' ? '⚠ ' + t('acErr_' + (CLOUD.msg || 'net')) : st === 'signedout' ? t('acOut') : t('acNo');
    const b = [];
    if (u) b.push(el('button', {class: 'btn go', text: '🔄 ' + t('acNow'), onclick: () => sync()}), el('button', {class: 'btn', text: t('acOutBtn'), onclick: () => signOut()}));
    else if (st !== 'noconfig') b.push(el('button', {class: 'btn go', text: 'G  ' + t('acIn'), onclick: () => signIn()}));
    btns.replaceChildren(...b);
  };
  paint(); ACCT_OFF = CLOUD.sub(() => { if (status.isConnected) paint(); else { ACCT_OFF && ACCT_OFF(); ACCT_OFF = null; } });
  const paste = el('textarea', {class: 'tin', rows: 4, placeholder: 'const firebaseConfig = {\n  apiKey: "...",\n  authDomain: "...",\n  databaseURL: "https://...firebaseio.com", ...', spellcheck: 'false'});
  const applyBtn = el('button', {class: 'btn', text: t('acApply'), onclick: () => {
    const c = parseFbConfig(paste.value); if (!c) { applyBtn.textContent = '⚠ ' + t('acBad'); return; }
    for (const k of ['fbKey', 'fbAuthDomain', 'fbUrl']) if (c[k]) P()[k] = c[k];
    changed('net'); HOOK.network(); buildSettings();
  }});
  const copyBtn = el('button', {class: 'btn', text: '📋 ' + t('fbCopy'), onclick: async () => {
    const link = setupLink(); if (!link) { copyBtn.textContent = '⚠ ' + t('fbNone'); return; }
    try { await navigator.clipboard.writeText(link); copyBtn.textContent = '✓ ' + t('fbCopied'); } catch (e) { window.prompt(t('fbCopy'), link); }
    setTimeout(() => { copyBtn.textContent = '📋 ' + t('fbCopy'); }, 2500);
  }});
  p.append(el('div', {class: 'acct'}, status, btns, el('small', {class: 'acct-h', text: t('acWhat')})),
    fld(t('acPaste'), t('acPasteH'), el('div', {class: 'col'}, paste, applyBtn)),
    fld(t('fbUrl'), '', tin('fbUrl', 'https://xxxx-default-rtdb.firebaseio.com')),
    fld(t('acKey'), t('acKeyH'), tin('fbKey', 'AIza...')),
    fld(t('acDom'), t('acDomH'), tin('fbAuthDomain', 'xxxx.firebaseapp.com')),
    fld(t('fbCopy'), t('acCopyH'), copyBtn));
}
function tabData(p) {
  const fi = el('input', {type: 'file', accept: '.json', class: 'hide'});
  fi.onchange = async () => { try { G.P = loadPrefs(JSON.parse(await fi.files[0].text())); changed('all'); HOOK.bank(); buildSettings(); } catch (e) { console.warn(e); } fi.value = ''; };
  p.append(el('div', {class: 'row'},
    el('button', {class: 'btn', text: '💾 ' + t('exportS'), onclick: () => download('answer_regatta_settings.json', JSON.stringify(P(), null, 1), 'application/json')}),
    el('button', {class: 'btn', text: '📂 ' + t('importS'), onclick: () => fi.click()}), fi),
    el('div', {class: 'row'},
      el('button', {class: 'btn warn', text: '👥 ' + t('clearP'), onclick: () => HOOK.clearPlayers && HOOK.clearPlayers()}),
      el('button', {class: 'btn warn', text: '♻ ' + t('factory'), onclick: async () => {
        if (HOOK.confirm && !(await HOOK.confirm(t('confirmFactory')))) return;
        LS.del(GAME + '_prefs'); await IDB.clear(); AU.uploads = {}; AU.bufs = {};
        const room = P().room; G.P = loadPrefs({}); G.P.room = room; changed('all'); HOOK.bank(); buildSettings();
      }})));
}
/* ---------- display size panel (draggable) ---------- */
export function openSize() {
  const box = $('#sizeP'); box.classList.remove('hide'); $('#szTitle').textContent = '🔍 ' + t('size');
  const b = $('#szBody'); b.innerHTML = '';
  for (const [k, lab] of [['ui', 'sizeUi'], ['q', 'sizeQ'], ['board', 'sizeBoard'], ['tags', 'sizeTags']]) {
    const s = slider(() => P().sizes[k], v => { P().sizes[k] = v; HOOK.changed('size-live'); }, 60, 300, 5, '%');
    const num = el('input', {type: 'number', class: 'tin', min: 60, max: 300, value: P().sizes[k], style: 'width:5em', onfocus: e => e.target.select()});
    num.onchange = () => { P().sizes[k] = clamp(+num.value || 100, 60, 300); changed('size'); openSize(); };
    b.append(fld(t(lab), '', el('div', {class: 'row'}, s, num, el('button', {class: 'btn', text: t('reset'), onclick: () => { P().sizes[k] = 100; changed('size'); openSize(); }}))));
  }
}
export function makeDraggable(box, handle) {
  let sx, sy, ox, oy;
  handle.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; sx = e.clientX; sy = e.clientY; const r = box.getBoundingClientRect(); ox = r.left; oy = r.top; handle.setPointerCapture(e.pointerId); });
  handle.addEventListener('pointermove', e => { if (sx === undefined) return; box.style.left = ox + e.clientX - sx + 'px'; box.style.top = oy + e.clientY - sy + 'px'; box.style.right = 'auto'; });
  handle.addEventListener('pointerup', () => { sx = undefined; });
}
/* ---------- how to play ---------- */
export function showHowto(i = 0) {
  const steps = [['📱', 'howto1'], ['🚤', 'howto2'], ['⚡', 'howto3'], ['🎁', 'howto4']];
  $('#howto').classList.remove('hide'); $('#hwTitle').textContent = '❓ ' + t('howto');
  const [ic, k] = steps[i], b = $('#hwBody'); b.innerHTML = '';
  const cb = el('input', {type: 'checkbox'}); cb.checked = !!P().howtoSeen; cb.onchange = () => { P().howtoSeen = cb.checked; changed(); };
  b.append(el('div', {class: 'hs', text: ic}), el('div', {class: 'hc'}, el('b', {class: 'num', text: `${i + 1}/${steps.length}`}), el('div', {text: t(k)})),
    el('div', {class: 'hb'}, el('label', {class: 'row'}, cb, t('dontShow')), el('div', {class: 'sp'}),
      i > 0 ? el('button', {class: 'btn', text: '◀ ' + t('prev'), onclick: () => showHowto(i - 1)}) : null,
      i < steps.length - 1 ? el('button', {class: 'btn go', text: t('next') + ' ▶', onclick: () => showHowto(i + 1)}) : el('button', {class: 'btn go', text: t('close'), onclick: () => $('#howto').classList.add('hide')})));
}
