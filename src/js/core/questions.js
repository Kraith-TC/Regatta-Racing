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
/** Typed answer check: case/punctuation-insensitive; if the question shows a hint like "n___", the missing part also counts. */
export function typedOk(q, text) {
  const x = norm(text); if (!x) return false;
  const ans = (q.answers || q.opts).map(norm);
  if (ans.includes(x)) return true;
  const hs = [...String(q.q || '').toLowerCase().matchAll(/([a-z]{1,4})\s*(?:(?:[-–_.*]\s*){2,}|…+)/g)].map(m => m[1]);
  return ans.some(a => hs.some(h => a.length > h.length && a.startsWith(h) && a.slice(h.length) === x));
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
