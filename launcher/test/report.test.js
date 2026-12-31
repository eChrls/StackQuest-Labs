import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadCatalog, loadExercise } from '../src/catalog.js';
import { compare, followUps, share, toMarkdown } from '../src/report.js';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const run = (cases) => ({ total: Object.keys(cases).length, cases: Object.entries(cases).map(([name, status]) => ({ name, status })) });

test('broken is what passed before and fails now, not what already failed', () => {
  const before = run({ a: 'pass', b: 'pass', c: 'fail', d: 'skip', gone: 'pass', off: 'pass' });
  const after = run({ a: 'pass', b: 'fail', c: 'fail', d: 'fail', extra: 'fail', off: 'skip' });
  assert.deepEqual(compare(before, after), { before: 4, broken: ['b'], missing: ['gone', 'off'] });
  assert.deepEqual(compare(before, before), { before: 4, broken: [], missing: [] });
});

test('without results on one side there is nothing to compare', () => {
  assert.equal(compare(null, run({ a: 'pass' })), null);
  assert.equal(compare(run({}), run({ a: 'pass' })), null);
  assert.equal(compare(run({ a: 'pass' }), run({})), null, 'code that does not compile did not break each test');
  assert.equal(compare(run({ a: 'pass' }), null), null);
});

test('separates each follow-up question from its answer', () => {
  const guide = '## Common mistakes\n\n- **Not this?** No.\n\n## Follow-up questions\n\n- **`null`, or omit it?** Omit.\n  Always **the same**.\n- **Why?** Because.\n\n## Other\n\n- **Nor this?** No.\n';
  assert.deepEqual(followUps(guide), [{ question: '`null`, or omit it?', answer: 'Omit.\n  Always **the same**.' }, { question: 'Why?', answer: 'Because.' }]);
  assert.deepEqual(followUps('## Other'), []);
});

test('every guide of the catalogue has at least two questions with answers', async () => {
  const { labs } = await loadCatalog(repoRoot);
  for (const { key } of labs.flatMap((l) => l.exercises).filter((e) => e.playable)) {
    for (const v of (await loadExercise(repoRoot, key)).variants) {
      const list = followUps(v.outro);
      assert.ok(list.length >= 2, `${key} ${v.id}: ${list.length}`);
      assert.ok(list.every((q) => q.question.length > 3 && q.answer.length > 1), `${key} ${v.id}`);
    }
  }
});

test('three questions are shared between the exercises, in turns', () => {
  const q = (...names) => names.map((question) => ({ question, answer: '-' }));
  const names = (lists) => share(lists, 3).map((x) => `${x.round}${x.question}`);
  assert.deepEqual(names([q('a', 'b', 'c', 'd')]), ['0a', '0b', '0c']);
  assert.deepEqual(names([q('a', 'b'), q('c', 'd')]), ['0a', '0b', '1c']);
  assert.deepEqual(names([q('a'), q('b'), q('c')]), ['0a', '1b', '2c']);
  assert.deepEqual(names([q('a', 'b')]), ['0a', '0b']);
});

const report = { profile: 'Java backend', minutes: 45, usedMs: 1_510_000, startedAt: Date.UTC(2026, 11, 31, 10), ended: 'submitted', rounds: [{
  title: 'A `null` reference', level: 'easy', variant: 'Java', opened: true, usedMs: 1_510_000, ended: 'submitted', confirmed: true,
  tests: { total: 3, passed: 2, failed: ['shows the merchant'], timedOut: false }, suite: { total: 40, compared: { before: 30, broken: ['adds up'], missing: [] } },
  runs: [{ atMs: 600_000, passed: 1, total: 3, ok: false, timedOut: false }, { atMs: 1_400_000, passed: 0, total: 0, ok: false, timedOut: false }],
  changes: { files: [{ file: 'src/A.java', added: 5, removed: 1 }], added: 5, removed: 1 },
}, { title: 'Second', level: 'sql', variant: 'SQL', opened: false }] };

test('the text of the report has the facts and no verdict', () => {
  const text = toMarkdown(report);
  for (const fact of ['Java backend', '25:10 of 45:00', 'A `null` reference', 'Easy', '2 of 3', 'shows the merchant', 'adds up', '1 of the 30', '10:00', '23:20', 'src/A.java', '+5 -1', 'not opened']) assert.ok(text.includes(fact), fact);
  assert.doesNotMatch(text, /hire|score|undefined|null,|NaN/i);
});

test('tests that no longer run are in the headline, also when there are many', () => {
  const [round] = report.rounds;
  const text = toMarkdown({ ...report, rounds: [{ ...round, suite: { total: 4, compared: { before: 30, broken: [], missing: Array.from({ length: 26 }, (_, i) => `t${i}`) } } }] });
  assert.match(text, /0 of the 30 that passed at the start fail, and 26 no longer run/);
});

test('the report says what could not be known', () => {
  const [round] = report.rounds;
  const text = toMarkdown({ ...report, ended: 'time', rounds: [{ ...round, ended: 'time', confirmed: false, runs: [], tests: { total: 0, passed: 0, failed: [], timedOut: true }, suite: { total: 0, compared: null }, changes: { files: [], added: 0, removed: 0 } }] });
  for (const fact of [/time ran out/i, /did not finish/i, /could not be compared/i, /did not confirm/i, /never/i, /no file/i]) assert.match(text, fact);
});
