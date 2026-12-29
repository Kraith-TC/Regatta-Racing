/* ============================================================
   QUESTION BANK: same CSV format as Answer Clash
   question,correct,wrong1,wrong2,wrong3,hard
   - multiple choice  -> correct + 1-3 wrong answers
   - true / false     -> correct = True or False, wrong1 = the other (kept in True, False order)
   - fill in the gap  -> no wrong options: students type the answer (alternatives split by "/");
                         a hint like "h___" in the question lets them type the whole word or only the rest
   - hard column x/1/yes/hard/khó -> hard question (item box)
   Also accepts tab / pipe / semicolon separated text and a JSON array.
   ============================================================ */
export function parseCSVLine(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
const HARD_WORD = /^(hard|difficult|khó|kho|★|\*|x2)$/i;
const HARD_COL = /^(hard|difficult|difficulty|khó|kho|level)$/i;
const HARD_YES = /^(x|1|y|yes|true|hard|khó|kho|★|\*|x2|✓|v)$/i;

export function bankToCSV(qs) {
  const q = v => /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  return '﻿' + ['question,correct,wrong1,wrong2,wrong3,hard'].concat(qs.map(o =>
    [o.q, o.typed ? o.answers.join(' / ') : o.opts[0], o.opts[1] || '', o.opts[2] || '', o.opts[3] || '', o.hard ? 'x' : ''].map(q).join(','))).join('\r\n');
}
const norm = s => String(s).normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"')
  .replace(/\s+/g, ' ').trim().replace(/^[\s.,!?;:"]+|[\s.,!?;:"]+$/g, '');

/** Unambiguous English contractions <-> full forms (apostrophe required on contractions). */
const UNAMBIG_CONTR = [
  [/\bcannot\b/g, 'can not'],
  [/\bcan't\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhadn't\b/g, 'had not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bcouldn't\b/g, 'could not'],
  [/\bshouldn't\b/g, 'should not'],
  [/\bmustn't\b/g, 'must not'],
  [/\bneedn't\b/g, 'need not'],
  [/\bmightn't\b/g, 'might not'],
  [/\bdaren't\b/g, 'dare not'],
  [/\bi'm\b/g, 'i am'],
  [/\blet's\b/g, 'let us'],
  [/\b(you|we|they|who|what|where|there|how)'re\b/g, '$1 are'],
  [/\b(i|you|we|they|who|could|would|should|might|must)'ve\b/g, '$1 have'],
  [/\b(i|you|he|she|it|we|they|that|there|who|what)'ll\b/g, '$1 will'],
];
const AMBIG_S = /\b(he|she|it|that|there|here|what|who|where|how|when|why|everyone|everybody|someone|somebody|nobody|nothing|everything)'s\b/;
const AMBIG_D = /\b(i|you|he|she|it|we|they|that|there|who)'d\b/;

/** Expand a normalized phrase into all valid canonical full-form variants (handles 's -> is/has and 'd -> would/had). */
export function canonicalForms(str) {
  let base = norm(str);
  if (!base) return new Set();
  for (const [re, rep] of UNAMBIG_CONTR) base = base.replace(re, rep);
  base = base.replace(/\s+/g, ' ').trim();
  let list = [base];
  const expand = (re, alts) => {
    for (let guard = 0; guard < 4; guard++) {
      let changed = false;
      const next = [];
      for (const item of list) {
        const m = item.match(re);
        if (!m) { next.push(item); continue; }
        changed = true;
        for (const a of alts) next.push(item.slice(0, m.index) + m[1] + ' ' + a + item.slice(m.index + m[0].length));
      }
      list = next;
      if (!changed) break;
    }
  };
  expand(AMBIG_S, ['is', 'has']);
  expand(AMBIG_D, ['would', 'had']);
  return new Set(list.map(s => s.replace(/\s+/g, ' ').trim()));
}

/** Generate surface variants of a single answer so first-letter hints (e.g. c___ -> can't / cannot) also work both ways. */
function surfaceVariants(a) {
  const s = norm(a), out = new Set([s]);
  if (s === "can't") { out.add('cannot'); out.add('can not'); }
  else if (s === 'cannot' || s === 'can not') { out.add("can't"); out.add('cannot'); out.add('can not'); }
  for (const f of canonicalForms(s)) out.add(f);
  return [...out];
}

/** Typed answer check: case/punctuation-insensitive; accepts both contractions (with apostrophe) and full forms;
 *  if the question shows a hint like "n___", the missing part also counts. */
export function typedOk(q, text) {
  const x = norm(text); if (!x) return false;
  const rawAns = (q.answers || q.opts).map(norm).filter(Boolean);
  if (rawAns.includes(x)) return true;
  const xForms = canonicalForms(x);
  for (const a of rawAns) {
    for (const af of canonicalForms(a)) if (xForms.has(af)) return true;
  }
  const hs = [...String(q.q || '').toLowerCase().matchAll(/([a-z]{1,4})\s*(?:(?:[-–_.*]\s*){2,}|…+)/g)].map(m => m[1]);
  if (!hs.length) return false;
  return rawAns.some(a => surfaceVariants(a).some(v => hs.some(h => v.length > h.length && v.startsWith(h) && (v.slice(h.length) === x || [...canonicalForms(h + x)].some(cf => canonicalForms(a).has(cf))))));
}
const TF_T = /^(true|t|yes|right|correct|đúng|dung)$/i, TF_F = /^(false|f|no|wrong|incorrect|sai)$/i;
/** Answer order for one question: shuffled, but a true/false question always shows True first, then False. */
export function optOrder(q, shuffle) {
  const ix = q.opts.map((_, i) => i);
  if (q.opts.length === 2) {
    const t = q.opts.findIndex(o => TF_T.test(String(o).trim())), f = q.opts.findIndex(o => TF_F.test(String(o).trim()));
    if (t >= 0 && f >= 0 && t !== f) return [t, f];
  }
  return shuffle(ix);
}
/** Parse multi-line Word / PDF / ChatGPT quiz blocks:
 *  1. She ___ to school.
 *  A. go   *B. goes   C. going   D. gone   (or Answer: B / Đáp án: B) */
export function parseQuizBlocks(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(s => s.trim());
  const hasOptLine = lines.some(l => /^\*?[A-Da-d][.)]\s+\S/.test(l));
  if (!hasOptLine) return null;
  const blocks = []; let cur = null;
  const optRe = /^(\*)?([A-Da-d])[.)]\s+(.+)$/;
  const inlineOptsRe = /(?:^|\s)(\*?[A-Da-d][.)]\s+[^*]+?)(?=\s+\*?[A-Da-d][.)]\s+|$)/g;
  const ansLineRe = /^(?:answer|ans|correct|key|đáp án|dap an)\s*[:=-]?\s*([A-Da-d])\b/i;
  for (const line of lines) {
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const am = line.match(ansLineRe);
    if (am && cur) { cur.ansLetter = am[1].toUpperCase(); continue; }
    const om = line.match(optRe);
    if (om && cur) {
      // Check if multiple options sit on one line: "A. go   *B. goes   C. going   D. gone"
      const multi = [...line.matchAll(inlineOptsRe)];
      if (multi.length >= 2) {
        for (const m of multi) {
          const mm = m[1].trim().match(optRe);
          if (mm) cur.opts.push({L: mm[2].toUpperCase(), txt: mm[3].replace(/\s*\((?:correct|right|đúng)\)\s*$/i, '').trim(), star: !!mm[1] || /\((?:correct|right|đúng)\)\s*$/i.test(mm[3])});
        }
      } else {
        const rawTxt = om[3].trim(), starred = !!om[1] || /\((?:correct|right|đúng)\)\s*$/i.test(rawTxt) || /\s✓$/.test(rawTxt);
        cur.opts.push({L: om[2].toUpperCase(), txt: rawTxt.replace(/\s*(?:\((?:correct|right|đúng)\)|✓)\s*$/i, '').trim(), star: starred});
      }
      continue;
    }
    // New question line
    let qTxt = line.replace(/^(?:question|câu|cau|q)?\s*\d+[.):-]\s*/i, '').trim();
    let hard = false;
    if (/^\[(hard|khó|kho|\*|★)\]\s*/i.test(qTxt) || /\s*\[(hard|khó|kho|\*|★)\]$/i.test(qTxt)) {
      hard = true; qTxt = qTxt.replace(/\s*\[(hard|khó|kho|\*|★)\]\s*/gi, ' ').trim();
    }
    if (qTxt) { cur = {q: qTxt, hard, opts: [], ansLetter: ''}; blocks.push(cur); }
  }
  const qs = [];
  for (const b of blocks) {
    if (!b.q || !b.opts.length) continue;
    let rightIdx = b.opts.findIndex(o => o.star || (b.ansLetter && o.L === b.ansLetter));
    if (rightIdx < 0) rightIdx = 0;
    const right = b.opts[rightIdx].txt;
    const wrongs = b.opts.filter((_, idx) => idx !== rightIdx).map(o => o.txt).filter(Boolean).slice(0, 3);
    if (right && wrongs.length) qs.push({q: b.q, opts: [right, ...wrongs], hard: b.hard});
    else if (right) qs.push({q: b.q, opts: [right], answers: right.split('/').map(s => s.trim()).filter(Boolean), typed: true, hard: b.hard});
  }
  return qs.length ? {qs, errs: []} : null;
}

export function parseBank(text) {
  const qs = [], errs = [];
  text = String(text || '').replace(/^﻿/, '');
  const tt = text.trim();
  if (tt.startsWith('[')) {
    try {
      JSON.parse(tt).forEach((o, i) => {
        const w = (o.wrong || o.w || []).map(String).map(s => s.trim()).filter(Boolean).slice(0, 3);
        const q = String(o.question || o.q || '').trim();
        const raw = o.answer ?? o.a ?? '';
        const al = (Array.isArray(raw) ? raw.map(String) : String(raw).split('/')).map(s => s.trim()).filter(Boolean);
        const hard = !!(o.hard || o.difficult);
        if (q && al.length && w.length) qs.push({q, opts: [al[0], ...w], hard});
        else if (q && al.length) qs.push({q, opts: [al[0]], answers: al, typed: true, hard});
        else errs.push(i + 1);
      });
      return {qs, errs};
    } catch (e) { /* not JSON: fall through to text */ }
  }
  const blockParsed = parseQuizBlocks(tt);
  if (blockParsed) return blockParsed;
  let hardIdx = -1;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) return;
    let cells;
    if (raw.includes('\t')) cells = raw.split('\t');
    else if (line.includes('|')) cells = line.split('|');
    else if (!line.includes(',') && line.includes(';')) cells = line.split(';');
    else cells = parseCSVLine(line);
    cells = cells.map(s => s.trim());
    while (cells.length && !cells[cells.length - 1]) cells.pop();
    if (qs.length === 0) {
      const h = (cells[0] || '').toLowerCase();
      if (/^(question|câu hỏi|cau hoi|q)$/.test(h)) { hardIdx = cells.findIndex(c => HARD_COL.test(c)); return; }
    }
    let hard = false, body = cells;
    if (hardIdx >= 2) { hard = HARD_YES.test(cells[hardIdx] || ''); body = cells.slice(0, hardIdx); }
    else if (cells.length >= 4 && HARD_WORD.test(cells[cells.length - 1])) { hard = true; body = cells.slice(0, -1); }
    if (hardIdx < 2 && body.length === 3 && HARD_WORD.test(body[2])) { hard = true; body = body.slice(0, 2); }
    const [q, a, ...w] = body; const wr = w.filter(Boolean).slice(0, 3);
    if (q && a && wr.length) qs.push({q, opts: [a, ...wr], hard});
    else if (q && a) { const al = a.split('/').map(s => s.trim()).filter(Boolean); qs.push({q, opts: [al[0]], answers: al, typed: true, hard}); }
    else errs.push(i + 1);
  });
  return {qs, errs};
}
