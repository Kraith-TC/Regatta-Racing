// Unit tests for the question bank parser (same CSV format as Answer Clash). Run: node --test tests/
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBank, bankToCSV, typedOk, optOrder, formatTypedAnswer, numberBlanks} from '../src/js/core/questions.js';

test('sample bank parses with hard questions', () => {
  const {qs, errs} = parseBank(readFileSync(new URL('../data/questions-sample.csv', import.meta.url), 'utf8'));
  assert.equal(errs.length, 0); assert.ok(qs.length >= 20); assert.ok(qs.some(q => q.hard));
  assert.equal(qs[0].opts[0], 'goes');
  const tf = qs.filter(q => q.opts.length === 2 && !q.typed), gap = qs.filter(q => q.typed);
  assert.ok(tf.length >= 4 && gap.length >= 4, 'sample has true/false and fill-in-the-gap rows');
  const sun = qs.find(q => /sun rises/.test(q.q)); assert.deepEqual(sun.opts, ['False', 'True']);
  const h = qs.find(q => /^I'm h___/.test(q.q)); assert.ok(typedOk(h, 'hungry') && typedOk(h, 'ungry') && !typedOk(h, 'happy'));
  const c = qs.find(q => /c___ is blue/.test(q.q)); assert.ok(typedOk(c, 'color') && typedOk(c, 'Colour'));
});
test('true/false keeps True first, other questions shuffle', () => {
  const rev = a => a.slice().reverse();
  assert.deepEqual(optOrder({opts: ['False', 'True']}, rev), [1, 0]);
  assert.deepEqual(optOrder({opts: ['True', 'False']}, rev), [0, 1]);
  assert.deepEqual(optOrder({opts: ['Sai', 'Đúng']}, rev), [1, 0]);
  assert.deepEqual(optOrder({opts: ['a', 'b']}, rev), [1, 0]);
});
test('quoted commas and doubled quotes', () => {
  const {qs} = parseBank('question,correct,wrong1,wrong2,wrong3,hard\n"If it rains, we ___ at home.",will stay,stayed,would stay,staying,x\n"Opposite of ""cheap""",expensive,cheaper,free,small,');
  assert.equal(qs[0].q, 'If it rains, we ___ at home.'); assert.equal(qs[0].hard, true);
  assert.equal(qs[1].q, 'Opposite of "cheap"'); assert.equal(qs[1].hard, false);
});
test('typed answers (no wrong options) and alternatives', () => {
  const {qs} = parseBank('What colour is the sky?,blue / light blue');
  assert.equal(qs[0].typed, true); assert.ok(typedOk(qs[0], ' Blue! ')); assert.ok(typedOk(qs[0], 'light blue')); assert.ok(!typedOk(qs[0], 'red'));
});
test('hint letters: missing part counts', () => {
  const {qs} = parseBank('She is very n___ .,nice');
  assert.ok(typedOk(qs[0], 'nice')); assert.ok(typedOk(qs[0], 'ice'));
});
test('tab, pipe and JSON input', () => {
  assert.equal(parseBank('Q1\tA\tB\tC\tD').qs.length, 1);
  assert.equal(parseBank('Q1|A|B|C|D|hard').qs[0].hard, true);
  assert.equal(parseBank('[{"question":"Q","answer":"A","wrong":["B","C"]}]').qs[0].opts.length, 3);
});
test('CSV export round-trips', () => {
  const a = parseBank('"Hi, you",x,y,z,w,x\nType it,cat / kitten').qs;
  const b = parseBank(bankToCSV(a)).qs;
  assert.deepEqual(b.map(q => [q.q, q.opts[0], q.hard, !!q.typed]), a.map(q => [q.q, q.opts[0], q.hard, !!q.typed]));
});

import {cleanBoat, boatKey, BOAT_TYPES} from '../src/js/core/garage.js';
test('cleanBoat whitelists every field', () => {
  const b = cleanBoat({type: '<script>', c1: 'red', c2: 5, bow: {}, top: 'sail', flag: 'nope', hat: null, back: 'twin', trail: 'rainbow', extra: 1});
  assert.equal(b.type, 'speed'); assert.equal(b.top, 'sail'); assert.equal(b.back, 'twin'); assert.equal(b.trail, 'rainbow');
  assert.equal(b.extra, undefined); assert.ok(BOAT_TYPES.includes(b.type));
  assert.equal(boatKey(cleanBoat(null)), boatKey(cleanBoat({})));
});

test('fill-in hint: with or without the first letter both count', () => {
  const q = {q: 'b..... (the room where you sleep)', opts: ['bedroom'], answers: ['bedroom'], typed: true};
  for (const a of ['bedroom', 'edroom', ' Bedroom ', 'EDROOM', 'edroom.']) assert.ok(typedOk(q, a), a);
  for (const a of ['droom', 'bedrom', 'room', 'xedroom']) assert.ok(!typedOk(q, a), a);
  for (const hint of ['b_ _ _ _ _ _', 'b……', 'b - - - - -', 'B*****']) assert.ok(typedOk({...q, q: hint + ' sleep'}, 'edroom'), hint);
  assert.ok(typedOk({q: 'be.....', opts: ['bedroom'], answers: ['bedroom'], typed: true}, 'droom'), 'a longer hint also counts');
  assert.ok(!typedOk({q: 'Which room has a bed?', opts: ['bedroom'], answers: ['bedroom'], typed: true}, 'edroom'), 'no hint in the question: the first letter is required');
});

test('fill-in contractions and full forms match both ways, strict apostrophe required', () => {
  const mk = (a, q = 'Fill ___') => ({q, opts: [a], answers: [a], typed: true});
  // can't <-> cannot <-> can not
  for (const key of ["can't", 'cannot', 'can not']) {
    const q = mk(key);
    assert.ok(typedOk(q, "can't"), `${key} accepts can't`);
    assert.ok(typedOk(q, 'cannot'), `${key} accepts cannot`);
    assert.ok(typedOk(q, 'can not'), `${key} accepts can not`);
    assert.ok(typedOk(q, 'can’t'), `${key} accepts curly apostrophe can’t`);
    assert.ok(!typedOk(q, 'cant'), `${key} rejects missing apostrophe cant`);
  }
  // don't <-> do not, doesn't <-> does not, didn't <-> did not, won't <-> will not
  const pairs = [
    ["don't", 'do not', 'dont'],
    ["doesn't", 'does not', 'doesnt'],
    ["didn't", 'did not', 'didnt'],
    ["won't", 'will not', 'wont'],
    ["isn't", 'is not', 'isnt'],
    ["aren't", 'are not', 'arent'],
    ["haven't", 'have not', 'havent'],
    ["hasn't", 'has not', 'hasnt'],
    ["couldn't", 'could not', 'couldnt'],
    ["shouldn't", 'should not', 'shouldnt'],
    ["wouldn't", 'would not', 'wouldnt'],
    ["I'm", 'I am', 'Im'],
    ["you're", 'you are', 'youre'],
    ["we're", 'we are', 'were'],
    ["they're", 'they are', 'theyre'],
    ["I've", 'I have', 'Ive'],
    ["she'll", 'she will', 'shell'],
    ["let's", 'let us', 'lets'],
    ["don't go", 'do not go', 'dont go'],
    ["can't swim", 'cannot swim', 'cant swim'],
  ];
  for (const [shortF, fullF, noApos] of pairs) {
    assert.ok(typedOk(mk(shortF), fullF), `${shortF} -> ${fullF}`);
    assert.ok(typedOk(mk(fullF), shortF), `${fullF} -> ${shortF}`);
    assert.ok(!typedOk(mk(shortF), noApos), `${shortF} must reject ${noApos}`);
    assert.ok(!typedOk(mk(fullF), noApos), `${fullF} must reject ${noApos}`);
  }
  // Ambiguous 's / 'd: "he is" accepts "he's" (but not "he has"); "he has gone" accepts "he's gone" (but not "he is gone")
  assert.ok(typedOk(mk('he is'), "he's"));
  assert.ok(!typedOk(mk('he is'), 'he has'));
  assert.ok(typedOk(mk('he has gone'), "he's gone"));
  assert.ok(!typedOk(mk('he has gone'), 'he is gone'));
  assert.ok(typedOk(mk('I would like'), "I'd like"));
  assert.ok(!typedOk(mk('I would like'), 'I had like'));
});

test('multi-line Word / ChatGPT quiz blocks parse directly', () => {
  const txt = `
1. She ___ to school every day.
A. go
*B. goes
C. going
D. gone

2. [Hard] What is the past tense of "buy"?
A) buyed
B) bought
C) buys
D) buying
Answer: B
`;
  const {qs, errs} = parseBank(txt);
  assert.equal(errs.length, 0);
  assert.equal(qs.length, 2);
  assert.deepEqual(qs[0].opts, ['goes', 'go', 'going', 'gone']);
  assert.equal(qs[0].hard, false);
  assert.deepEqual(qs[1].opts, ['bought', 'buyed', 'buys', 'buying']);
  assert.equal(qs[1].hard, true);
});

test('multi-blank fill-in-the-gap: CSV parsing, numbering, contractions & round-trip', () => {
  const csv = [
    'question,correct,wrong1,wrong2,wrong3,hard',
    '"How long ___ you ___ (know) your English teacher?",have; known,,,,x',
    '"She ___ (not/go) out because it ___ (rain).","didn\'t go / did not go; was raining",,,,',
  ].join('\n');
  const {qs, errs} = parseBank(csv);
  assert.equal(errs.length, 0);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].typed, true);
  assert.deepEqual(qs[0].blanks, [['have'], ['known']]);
  assert.equal(qs[0].hard, true);
  assert.equal(numberBlanks(qs[0].q, 2), 'How long ___(1) you ___(2) (know) your English teacher?');
  assert.equal(formatTypedAnswer(qs[0]), '(1) have  ·  (2) known');
  assert.ok(typedOk(qs[0], 'have || known'));
  assert.ok(typedOk(qs[0], 'Have; known.'));
  assert.ok(!typedOk(qs[0], 'have || knew'));
  assert.ok(!typedOk(qs[0], 'have known'));
  assert.ok(typedOk(qs[1], "didn't go || was raining"));
  assert.ok(typedOk(qs[1], 'did not go || was raining'));
  assert.ok(!typedOk(qs[1], 'didnt go || was raining'));
  const again = parseBank(bankToCSV(qs)).qs;
  assert.deepEqual(again[0].blanks, [['have'], ['known']]);
  assert.deepEqual(again[1].blanks, [["didn't go", 'did not go'], ['was raining']]);
});

test('Vietnamese diacritic tolerance & stray punctuation tolerance', () => {
  const viQ = {q: 'Từ trái nghĩa với "chiến tranh" là ___', opts: ['hòa bình'], answers: ['hòa bình'], typed: true};
  assert.ok(typedOk(viQ, 'hòa bình'));
  assert.ok(typedOk(viQ, 'hoà bình'));
  assert.ok(typedOk(viQ, 'hoa binh'));
  assert.ok(typedOk(viQ, 'Hòa bình.'));
  assert.ok(!typedOk(viQ, 'hoa bin'));

  const viD = {q: 'Mùa xuân thật ___', opts: ['đẹp'], answers: ['đẹp'], typed: true};
  assert.ok(typedOk(viD, 'đẹp'));
  assert.ok(typedOk(viD, 'dep'));
  assert.ok(typedOk(viD, 'ĐẸP!'));

  const vi2 = parseBank('question,correct,wrong1,wrong2,wrong3,hard\n"___ và ___",hòa bình; độc lập,,,,').qs[0];
  assert.ok(typedOk(vi2, 'hoà bình || doc lap'));
  assert.ok(typedOk(vi2, 'hoa binh || độc lập'));

  const enQ = {q: 'She ___ swim.', opts: ["can't"], answers: ["can't"], typed: true};
  assert.ok(typedOk(enQ, "can't."));
  assert.ok(typedOk(enQ, 'cannot!'));
  assert.ok(!typedOk(enQ, 'cant'));
});
