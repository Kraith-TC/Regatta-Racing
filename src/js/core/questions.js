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
  const ansCell = o => !o.typed ? o.opts[0]
    : (o.blanks && o.blanks.length > 1 ? o.blanks.map(al => al.join(' / ')).join('; ') : (o.answers || o.opts).join(' / '));
  return '\ufeff' + ['question,correct,wrong1,wrong2,wrong3,hard'].concat(qs.map(o =>
    [o.q, ansCell(o), o.opts[1] || '', o.opts[2] || '', o.opts[3] || '', o.hard ? 'x' : ''].map(q).join(','))).join('\r\n');
}
const norm = s => String(s).normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"')
  .replace(/\s+/g, ' ').trim().replace(/^[\s.,!?;:"]+|[\s.,!?;:"]+$/g, '');
const cleanPunct = s => norm(s).replace(/[.,!?;:"()[\]{}…–—]/g, ' ').replace(/\s+/g, ' ').trim();
const VI_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const stripVi = s => cleanPunct(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').normalize('NFC');

/** Parse a typed answer cell: ";" splits multiple blanks, "/" splits alternatives per blank. */
export function parseTypedAnswer(raw) {
  const str = Array.isArray(raw) ? raw.map(String).join(' / ') : String(raw || '');
  const segs = str.split(';').map(seg => seg.split('/').map(s => s.trim()).filter(Boolean)).filter(a => a.length);
  if (segs.length > 1) {
    const joined = segs.map(a => a.join(' / ')).join('; ');
    return {opts: [joined], answers: [joined], blanks: segs, typed: true};
  }
  const al = segs[0] || [];
  return {opts: [al[0] || ''], answers: al, blanks: null, typed: true};
}

/** Friendly display string for a typed question's correct answer(s). */
export function formatTypedAnswer(q) {
  if (!q || !q.typed) return q?.opts?.[0] || '';
  if (q.blanks && q.blanks.length > 1) return q.blanks.map((al, i) => `(${i + 1}) ${al[0]}`).join('  ·  ');
  return (q.answers || q.opts || []).join(' / ');
}

/** Number multiple blanks visually in question text: "How long ___ you ___?" -> "How long ___(1) you ___(2)?" */
export function numberBlanks(text, blankCount) {
  if (!blankCount || blankCount <= 1) return String(text || '');
  let idx = 0;
  return String(text || '').replace(/_{2,}|\.{3,}|…+/g, m => (++idx <= blankCount ? `${m}(${idx})` : m));
}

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

/** Check one single blank against its list of acceptable alternatives.
 *  - Case & stray punctuation insensitive (keeps apostrophe strict for English contractions!)
 *  - Accepts English contractions <-> full forms both ways
 *  - For Vietnamese answers, strips all tone/diacritic marks so misplaced tones (hòa/hoà) or unaccented (hoa binh) count!
 *  - If a first-letter hint (e.g. "n___") is provided, typing only the missing suffix also counts. */
function singleBlankOk(alts, text, hints = []) {
  const x = norm(text); if (!x) return false;
  const xc = cleanPunct(x);
  const rawAns = (alts || []).map(norm).filter(Boolean);
  if (!rawAns.length) return false;
  if (rawAns.includes(x) || rawAns.some(a => cleanPunct(a) === xc)) return true;
  const xForms = canonicalForms(xc);
  for (const a of rawAns) {
    const ac = cleanPunct(a);
    for (const af of canonicalForms(ac)) if (xForms.has(af)) return true;
    // Vietnamese diacritic tolerance (hòa bình == hoà bình == hoa binh; đẹp == dep)
    if (VI_RE.test(a) && stripVi(x) === stripVi(a)) return true;
  }
  if (!hints.length) return false;
  return rawAns.some(a => surfaceVariants(a).some(v => hints.some(h =>
    v.length > h.length && v.startsWith(h) && (
      v.slice(h.length) === xc ||
      [...canonicalForms(h + xc)].some(cf => canonicalForms(cleanPunct(a)).has(cf)) ||
      (VI_RE.test(a) && stripVi(h + x) === stripVi(a))
    )
  )));
}

/** Extract per-blank letter hints in order from a question string (e.g. "h___ you k___" -> ['h', 'k']). */
function extractHints(qText) {
  return [...String(qText || '').toLowerCase().matchAll(/([a-z\u00C0-\u024F\u1E00-\u1EFF]{1,4})\s*(?:(?:[-–_.*]\s*){2,}|…+)/g)].map(m => m[1]);
}

/** Typed answer check: supports both single-blank and multi-blank (";" in CSV / "||" from phone boxes). */
export function typedOk(q, text) {
  const hints = extractHints(q.q);
  if (q.blanks && q.blanks.length > 1) {
    const parts = Array.isArray(text)
      ? text.map(s => String(s || ''))
      : String(text || '').split(/\s*\|\|\s*|\s*;\s*/);
    if (parts.length !== q.blanks.length) return false;
    return q.blanks.every((alts, i) => singleBlankOk(alts, parts[i], hints[i] ? [hints[i]] : []));
  }
  return singleBlankOk(q.answers || q.opts, text, hints);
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
    else if (right) qs.push({q: b.q, ...parseTypedAnswer(right), hard: b.hard});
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
        else if (q && al.length) qs.push({q, ...parseTypedAnswer(raw), hard});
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
    else if (q && a) { const tq = parseTypedAnswer(a); if (tq.opts[0]) qs.push({q, ...tq, hard}); else errs.push(i + 1); }
    else errs.push(i + 1);
  });
  return {qs, errs};
}
