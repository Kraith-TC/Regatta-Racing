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
import {parseBank, bankToCSV, parseTypedAnswer} from '../core/questions.js';
import {AU} from '../core/audio.js';
import {MUSIC} from '../core/music.js';
import {SCENE} from '../scene/scene.js';
import {fbBase, fbHostName} from '../net/firebase-relay.js';
import {baseUrl} from './ui.js';
import {LS, IDB} from '../core/storage.js';
import {CLOUD, signIn, signOut, sync, parseFbConfig} from '../net/cloud.js';

const P = () => G.P;
let TAB = 'play', Q_MODE = 'vis', Q_FIND = '', Q_KIND = 'all', LIB_FIND = '', LIB_TAG = 'all', SET_FIND = '';
let HOOK = {changed() {}, bank() {}, network() {}, factory() {}};
export function setSettingsHooks(h) { HOOK = {...HOOK, ...h}; }
const changed = (what) => { saveP(); HOOK.changed(what); };

const AI_PROMPT = `Hãy tạo bộ câu hỏi tiếng Anh dạng CSV cho game đua thuyền lớp học theo cấu trúc cột chính xác sau (dòng đầu là tiêu đề):
question,correct,wrong1,wrong2,wrong3,hard

Quy tắc:
1. Câu trắc nghiệm: điền đáp án đúng vào cột correct, 3 đáp án gây nhiễu vào wrong1, wrong2, wrong3.
2. Câu Đúng/Sai: cột correct ghi True hoặc False, cột wrong1 ghi từ còn lại, để trống wrong2 và wrong3.
3. Câu điền từ (có dấu ___ trong câu hỏi):
   - 1 chỗ trống: ghi đáp án đúng vào cột correct (nhiều đáp án thay thế ngăn bằng /), để trống wrong1, wrong2, wrong3.
   - 2 chỗ trống trở lên (ví dụ "How long ___ you ___ (know)...?"): ngăn đáp án từng chỗ trống bằng dấu ; (ví dụ: have; known hoặc didn't go / did not go; stayed), để trống wrong1, wrong2, wrong3.
4. Cột hard: đánh dấu x cho khoảng 25% câu nâng cao (để mở hộp vật phẩm), các câu thường để trống.
5. Nếu câu hỏi có dấu phẩy thì bọc câu đó trong dấu ngoặc kép "...". Chỉ xuất nội dung CSV trong khung code để tôi copy dán thẳng vào game.

Nội dung bài học / chủ đề cần tạo (20 câu): `;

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

export function openSettings(tab) { if (tab) { TAB = tab; SET_FIND = ''; } $('#settings').classList.remove('hide'); buildSettings(); }
export function buildSettings() {
  $('#setTitle').textContent = '⚙️ ' + t('settings');
  const qCnt = parseBank(P().bank).qs.length;
  const tabs = [
    ['play', '▶ ' + t('tPlay')],
    ['q', `📝 ${t('tQ')} (${qCnt})`],
    ['items', '🎁 ' + t('tItems')],
    ['look', '🎨 ' + t('tLook')],
    ['sound', '🔊 ' + t('tSound')],
    ['net', '📶 ' + t('tNet')],
    ['acct', '👤 ' + t('tAcct')],
    ['data', '💾 ' + t('tData')],
  ];
  const nav = $('#setTabs'); nav.innerHTML = '';
  for (const [id, label] of tabs) {
    nav.append(el('button', {class: 'btn' + (!SET_FIND && id === TAB ? ' on' : ''), text: label, onclick: () => { TAB = id; SET_FIND = ''; buildSettings(); }}));
  }
  const sBox = el('input', {type: 'search', class: 'tin set-find', value: SET_FIND, placeholder: '🔍 ' + t('setFind')});
  sBox.oninput = () => {
    SET_FIND = sBox.value;
    renderPane(tabs);
  };
  nav.append(el('div', {class: 'set-find-w'}, sBox));
  renderPane(tabs);
}

function renderPane(tabs) {
  const p = $('#setPane'); p.innerHTML = '';
  const builders = {play: tabPlay, q: tabQ, items: tabItems, look: tabLook, sound: tabSound, net: tabNet, acct: tabAcct, data: tabData};
  const q = SET_FIND.trim().toLowerCase();
  if (!q) {
    builders[TAB](p);
    return;
  }
  let hits = 0;
  for (const [id, label] of tabs) {
    if (id === 'q') continue;
    const tmp = el('div'); builders[id](tmp);
    const matched = [...tmp.querySelectorAll('.fld')].filter(f => f.textContent.toLowerCase().includes(q));
    if (matched.length) {
      hits += matched.length;
      const sec = el('section', {class: 'sgrp'}, el('h3', {text: label}));
      matched.forEach(m => sec.append(m));
      p.append(sec);
    }
  }
  if (!hits) p.append(el('div', {class: 'info', text: t('setNoMatch')}));
}

const grp = (title, ...kids) => el('section', {class: 'sgrp'}, el('h3', {text: title}), ...kids);
function tabPlay(p) {
  const near = [10, 20, 35, 60].reduce((a, v) => Math.abs(v - P().stepDist) < Math.abs(a - P().stepDist) ? v : a, 20);
  p.append(el('div', {class: 'sgrid'},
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
  ));
}

const isTFQuestion = q => !q.typed && q.opts.length === 2 && q.opts.some(o => /^(true|đúng|dung)$/i.test(String(o).trim())) && q.opts.some(o => /^(false|sai)$/i.test(String(o).trim()));
const qKindOf = q => q.typed ? 'gap' : isTFQuestion(q) ? 'tf' : 'mc';

function syncActiveBank(csvText) {
  P().bank = csvText;
  if (P().bankId && Array.isArray(P().banks)) {
    const cur = P().banks.find(b => b.id === P().bankId);
    if (cur) { cur.csv = csvText; cur.updatedAt = Date.now(); }
  }
  changed('bank'); HOOK.bank();
  const qTabBtn = $('#setTabs .btn:nth-child(2)');
  if (qTabBtn) qTabBtn.textContent = `📝 ${t('tQ')} (${parseBank(csvText).qs.length})`;
}

function tabQ(p) {
  if (!Array.isArray(P().banks)) P().banks = [];
  const statInfo = el('div', {class: 'q-drop-stat'});
  const updateStat = (txt = P().bank) => {
    const r = parseBank(txt);
    statInfo.innerHTML = '';
    statInfo.append(el('span', {class: 'q-ok', text: `✔ ${t('qOk', {n: r.qs.length})} · ⭐ ${t('hardN', {n: r.qs.filter(x => x.hard).length})}`}));
    if (P().bankName) statInfo.append(el('span', {class: 'q-cur-badge', text: `📂 ${P().bankName}`}));
    if (r.errs.length) statInfo.append(el('span', {class: 'err', text: `${t('badLines')}: ${r.errs.slice(0, 8).join(', ')}`}));
    return r;
  };
  updateStat();

  const loadFile = async f => {
    if (!f) return;
    const raw = (await f.text()).replace(/^\ufeff/, '');
    const baseName = f.name.replace(/\.(csv|tsv|txt|json)$/i, '');
    P().bankId = ''; P().bankName = baseName;
    syncActiveBank(raw);
    buildSettings();
  };

  // Hidden file input ALWAYS present in #setPane so instant click & tests/sample.mjs work
  const fi = el('input', {type: 'file', accept: '.csv,.txt,.tsv,.json,text/*', class: 'hide'});
  fi.onchange = async () => { await loadFile(fi.files[0]); fi.value = ''; };

  /* ---------- 1. Fast CSV Upload / Dropzone Hero ---------- */
  const dropZone = el('div', {class: 'q-drop'},
    el('div', {class: 'q-drop-main'},
      el('button', {class: 'btn go', text: '📂 ' + t('importQ'), onclick: () => fi.click()}),
      el('div', {class: 'q-drop-info'},
        el('b', {text: 'Kéo thả file CSV vào đây hoặc bấm nút để nạp nhanh'}),
        statInfo,
      ),
    ),
    el('div', {class: 'q-drop-acts'},
      el('button', {class: 'btn sm', text: '⬇ ' + t('sampleFile'), onclick: () => download('answer_regatta_sample.csv', '\ufeff' + SAMPLE_BANK.trim().replace(/\r?\n/g, '\r\n'), 'text/csv;charset=utf-8')}),
      el('button', {class: 'btn sm', text: '💾 ' + t('exportQ'), onclick: () => download((P().bankName || 'answer_regatta_questions').replace(/[^\w\u00C0-\u024F-]+/g, '_') + '.csv', bankToCSV(parseBank(P().bank).qs), 'text/csv;charset=utf-8')}),
    ),
  );
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('over'));
  dropZone.addEventListener('drop', async e => {
    e.preventDefault(); dropZone.classList.remove('over');
    const f = e.dataTransfer?.files?.[0];
    if (f) await loadFile(f);
  });

  /* ---------- 2. Clean 3-tab Sub-navigation ---------- */
  const qCnt = parseBank(P().bank).qs.length;
  const bar = el('div', {class: 'qbar'},
    seg([
      ['vis', `📋 ${t('qModeVis')} (${qCnt})`],
      ['txt', '📄 ' + t('qModeTxt')],
      ['lib', `📚 ${t('qLib')} (${P().banks.length})`],
    ], Q_MODE, v => { Q_MODE = v; buildSettings(); }),
  );

  /* ---------- 3. Active Sub-tab Content ---------- */
  const body = el('div', {class: 'qbody'});
  if (Q_MODE === 'lib') {
    const libSec = el('section', {class: 'sgrp qlib'});
    const curSet = P().banks.find(b => b.id === P().bankId);
    const nameIn = el('input', {class: 'tin', value: curSet ? curSet.name : (P().bankName || ''), placeholder: t('qSetName')});
    const tagIn = el('input', {class: 'tin qtag-in', value: curSet ? (curSet.tag || '') : '', placeholder: t('qSetTag') + ' (KET, IELTS…)'});
    const saveBtn = el('button', {class: 'btn go sm', text: '💾 ' + t('qSaveSet'), onclick: () => {
      const nm = nameIn.value.trim() || `Set ${P().banks.length + 1}`;
      const tg = tagIn.value.trim() || 'General';
      let item = P().bankId && P().banks.find(b => b.id === P().bankId);
      if (item && item.name.toLowerCase() === nm.toLowerCase()) {
        item.name = nm; item.tag = tg; item.csv = P().bank; item.updatedAt = Date.now();
      } else {
        item = {id: 'b_' + mkCode(8), name: nm, tag: tg, csv: P().bank, updatedAt: Date.now()};
        P().banks.unshift(item); P().bankId = item.id;
      }
      P().bankName = nm; changed('bank'); buildSettings();
    }});
    const newSetBtn = el('button', {class: 'btn sm', text: '➕ ' + t('qNewSet'), onclick: () => {
      const nm = `New Set ${P().banks.length + 1}`;
      const blankCsv = bankToCSV([{q: 'Example: She ___ to school every day.', opts: ['goes', 'go', 'going', 'gone'], hard: false}]).replace(/^\ufeff/, '');
      const item = {id: 'b_' + mkCode(8), name: nm, tag: tagIn.value.trim() || 'KET', csv: blankCsv, updatedAt: Date.now()};
      P().banks.unshift(item); P().bankId = item.id; P().bankName = nm;
      Q_MODE = 'vis'; syncActiveBank(blankCsv); buildSettings();
    }});
    const libSearch = el('input', {type: 'search', class: 'tin qfind', value: LIB_FIND, placeholder: '🔍 ' + t('qLibSearch')});
    const libList = el('div', {class: 'qlib-list'});
    const tagsRow = el('div', {class: 'qtags'});
    const drawLib = () => {
      tagsRow.innerHTML = ''; libList.innerHTML = '';
      const allTags = ['all', ...new Set(['Kids', 'KET', 'Teens', 'IELTS', ...P().banks.map(b => b.tag).filter(Boolean)])];
      for (const tg of allTags) {
        tagsRow.append(el('button', {class: 'qpill' + (LIB_TAG === tg ? ' on' : ''), text: tg === 'all' ? t('qAll') : tg, onclick: () => { LIB_TAG = tg; drawLib(); }}));
      }
      if (!P().banks.length) { libList.append(el('div', {class: 'qempty', text: t('qNoSets')})); return; }
      const q = LIB_FIND.trim().toLowerCase();
      const shown = P().banks.filter(b => (LIB_TAG === 'all' || (b.tag || '').toLowerCase() === LIB_TAG.toLowerCase()) && (!q || b.name.toLowerCase().includes(q) || (b.tag || '').toLowerCase().includes(q) || (b.csv || '').toLowerCase().includes(q)));
      for (const b of shown) {
        const parsed = parseBank(b.csv || '');
        const on = b.id === P().bankId;
        let armed = false;
        const delBtn = el('button', {class: 'qdel', text: '🗑', title: 'Delete', onclick: e => {
          e.stopPropagation();
          if (!armed) { armed = true; delBtn.textContent = '✕?'; delBtn.classList.add('armed'); setTimeout(() => { armed = false; delBtn.textContent = '🗑'; delBtn.classList.remove('armed'); }, 2500); return; }
          P().banks = P().banks.filter(x => x.id !== b.id);
          if (P().bankId === b.id) { P().bankId = ''; P().bankName = ''; }
          changed('bank'); buildSettings();
        }});
        libList.append(el('div', {class: 'qset-card' + (on ? ' on' : ''), onclick: () => {
          P().bankId = b.id; P().bankName = b.name; syncActiveBank(b.csv || ''); buildSettings();
        }},
          el('div', {class: 'qset-top'}, el('b', {text: b.name}), b.tag ? el('span', {class: 'qtag', text: b.tag}) : null),
          el('div', {class: 'qset-sub'}, el('span', {text: `${parsed.qs.length} Q · ⭐${parsed.qs.filter(x => x.hard).length}`}), on ? el('em', {text: '✓ ' + t('qLoadSet')}) : null, delBtn),
        ));
      }
    };
    libSearch.oninput = () => { LIB_FIND = libSearch.value; drawLib(); };
    drawLib();
    libSec.append(
      el('div', {class: 'qlib-save'}, nameIn, tagIn, saveBtn, newSetBtn),
      el('div', {class: 'qlib-head'}, tagsRow, libSearch),
      libList,
    );
    body.append(libSec);
  } else if (Q_MODE === 'txt') {
    const aiBtn = el('button', {class: 'btn sm', text: '🤖 ' + t('qAiBtn'), onclick: async () => {
      try { await navigator.clipboard.writeText(AI_PROMPT); aiBtn.textContent = '✓ ' + t('qAiCopied'); } catch (e) { window.prompt(t('qAiBtn'), AI_PROMPT); }
      setTimeout(() => { aiBtn.textContent = '🤖 ' + t('qAiBtn'); }, 2400);
    }});
    const ta = el('textarea', {class: 'bank', spellcheck: 'false'}); ta.value = P().bank;
    ta.oninput = () => updateStat(ta.value);
    const applyTxt = () => { updateStat(ta.value); syncActiveBank(ta.value); };
    ta.onchange = applyTxt;
    body.append(
      el('div', {class: 'row'},
        el('button', {class: 'btn go sm', text: '✔ ' + t('applyQ'), onclick: applyTxt}),
        aiBtn,
        el('button', {class: 'btn sm', text: '✨ ' + t('qFormatCsv'), onclick: () => {
          const parsed = parseBank(ta.value);
          if (parsed.qs.length) { ta.value = bankToCSV(parsed.qs).replace(/^\ufeff/, ''); applyTxt(); }
        }}),
        el('button', {class: 'btn sm', text: '↺ ' + t('sampleQ'), onclick: () => { P().bankId = ''; P().bankName = 'Sample'; syncActiveBank(DEF.bank); buildSettings(); }}),
      ),
      ta,
    );
  } else {
    let qs = parseBank(P().bank).qs;
    const commitQs = (rebuild = false) => {
      const valid = qs.filter(q => q.q.trim() && (q.typed ? q.answers.some(Boolean) : q.opts[0]?.trim()));
      const csv = bankToCSV(valid).replace(/^\ufeff/, '');
      updateStat(csv);
      syncActiveBank(csv);
      if (rebuild) drawRows();
    };
    const qFindIn = el('input', {type: 'search', class: 'tin qfind', value: Q_FIND, placeholder: '🔍 ' + t('qSearch')});
    const rowsBox = el('div', {class: 'qrows'});
    const addQ = kind => {
      if (kind === 'tf') qs.unshift({q: 'New statement…', opts: ['True', 'False'], hard: false});
      else if (kind === 'gap') qs.unshift({q: 'She ___ swim very well.', opts: ["can't"], answers: ["can't"], typed: true, hard: false});
      else qs.unshift({q: 'New question…', opts: ['Correct', 'Wrong 1', 'Wrong 2', 'Wrong 3'], hard: false});
      Q_FIND = ''; qFindIn.value = ''; Q_KIND = 'all';
      commitQs(true);
    };
    const addBar = el('div', {class: 'qvis-top'},
      qFindIn,
      el('div', {class: 'sp'}),
      el('button', {class: 'btn go sm', text: t('qAddMC'), onclick: () => addQ('mc')}),
      el('button', {class: 'btn sm', text: t('qAddTF'), onclick: () => addQ('tf')}),
      el('button', {class: 'btn sm', text: t('qAddGap'), onclick: () => addQ('gap')}),
    );

    const drawRows = () => {
      rowsBox.innerHTML = '';
      const f = Q_FIND.trim().toLowerCase();
      qs.forEach((item, idx) => {
        const kind = qKindOf(item);
        if (f && !(item.q.toLowerCase().includes(f) || (item.answers || item.opts).some(o => String(o).toLowerCase().includes(f)))) return;

        const star = el('button', {class: 'qstar' + (item.hard ? ' on' : ''), text: '⭐', title: t('hard'), onclick: () => {
          item.hard = !item.hard; star.classList.toggle('on', item.hard); commitQs(false);
        }});
        const qIn = el('input', {class: 'tin qq-in', value: item.q, placeholder: t('qPromptPh')});
        qIn.onchange = () => { item.q = qIn.value.trim(); commitQs(false); };

        const ansBox = el('div', {class: 'qans-box ' + kind});
        if (kind === 'gap') {
          const curVal = item.blanks && item.blanks.length > 1
            ? item.blanks.map(al => al.join(' / ')).join('; ')
            : (item.answers || item.opts).join(' / ');
          const aIn = el('input', {class: 'tin qok-in', value: curVal, placeholder: t('qGapPh') + ' (2 blanks: have; known)'});
          aIn.onchange = () => {
            const parsed = parseTypedAnswer(aIn.value);
            if (parsed.opts[0]) { Object.assign(item, parsed); commitQs(false); }
          };
          ansBox.append(aIn);
        } else if (kind === 'tf') {
          const isTrue = /^(true|đúng|dung)$/i.test(String(item.opts[0]).trim());
          const bT = el('button', {class: 'qtf' + (isTrue ? ' on' : ''), text: '✔ True'});
          const bF = el('button', {class: 'qtf' + (!isTrue ? ' on' : ''), text: '✘ False'});
          bT.onclick = () => { item.opts = ['True', 'False']; commitQs(true); };
          bF.onclick = () => { item.opts = ['False', 'True']; commitQs(true); };
          ansBox.append(bT, bF);
        } else {
          for (let oi = 0; oi < 4; oi++) {
            const oIn = el('input', {class: 'tin ' + (oi === 0 ? 'qok-in' : 'qwr-in'), value: item.opts[oi] || '', placeholder: oi === 0 ? '✔ ' + t('qRightPh') : `✘ ${t('qWrongPh')} ${oi}`});
            oIn.onchange = () => {
              const vals = [...ansBox.querySelectorAll('input')].map(x => x.value.trim());
              item.opts = [vals[0] || item.opts[0], ...vals.slice(1).filter(Boolean)];
              commitQs(false);
            };
            ansBox.append(oIn);
          }
        }
        const badgeTxt = kind === 'gap' ? '✎' : kind === 'tf' ? 'T/F' : 'ABCD';
        const del = el('button', {class: 'qdel', text: '🗑', onclick: () => { qs.splice(idx, 1); commitQs(true); }});
        rowsBox.append(el('div', {class: 'qrow'},
          el('div', {class: 'qrow-h'},
            el('span', {class: 'qidx num', text: `#${idx + 1}`}),
            star,
            el('span', {class: 'qkind ' + kind, text: badgeTxt}),
            qIn,
            del,
          ),
          ansBox,
        ));
      });
    };
    qFindIn.oninput = () => { Q_FIND = qFindIn.value; drawRows(); };
    drawRows();
    body.append(addBar, rowsBox);
  }

  p.append(dropZone, bar, body, fi);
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
