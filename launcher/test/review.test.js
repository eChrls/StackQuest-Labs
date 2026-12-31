import test from 'node:test';
import assert from 'node:assert/strict';
import { checkReview, judge, parseChange, toMarkdown, unproven } from '../src/review.js';

const lines = (n) => Array.from({ length: n }, (_, i) => `+line ${i + 1};`).join('\n');
const PATCH = `diff --git a/src/a.js b/src/a.js
index 111..222 100644
--- a/src/a.js
+++ b/src/a.js
@@ -10,4 +10,4 @@ function a() {
 first
-old
+new
 third
 fourth
@@ -40,2 +40,3 @@
 far
+farther
 farthest
diff --git a/src/b.js b/src/b.js
new file mode 100644
--- /dev/null
+++ b/src/b.js
@@ -0,0 +1,80 @@
${lines(80)}
`;

test('reads files, blocks and line numbers of a change', () => {
  const [a, b] = parseChange(PATCH);
  assert.deepEqual([a.path, a.status, b.path, b.status], ['src/a.js', 'changed', 'src/b.js', 'new']);
  assert.deepEqual(a.rows[0], { block: 0, type: ' ', old: 10, new: 10, text: 'first' });
  assert.deepEqual(a.rows[1], { block: 0, type: '-', old: 11, new: null, text: 'old' });
  assert.deepEqual(a.rows[2], { block: 0, type: '+', old: null, new: 11, text: 'new' });
  assert.deepEqual(a.rows[6], { block: 1, type: '+', old: null, new: 41, text: 'farther' });
  assert.equal(b.rows.length, 80);
  assert.deepEqual([a.added, a.removed, b.added], [2, 1, 80]);
});

test('a deleted file keeps its old path, and Windows line endings do not matter', () => {
  const patch = 'diff --git a/x b/x\r\ndeleted file mode 100644\r\n--- a/x\r\n+++ /dev/null\r\n@@ -1 +0,0 @@\r\n-gone\r\n\\ No newline at end of file\r\n';
  assert.deepEqual(parseChange(patch), [{ path: 'x', status: 'deleted', added: 0, removed: 1, rows: [{ block: 0, type: '-', old: 1, new: null, text: 'gone' }] }]);
});

const at = (n, to) => [{ file: 'src/b.js', from: `line ${n};`, ...(to && { to: `line ${to};` }) }];
const review = {
  problems: [
    { severity: 'blocking', kind: 'security', at: at(10) },
    { severity: 'blocking', kind: 'correctness', at: at(30, 34) },
    { severity: 'important', kind: 'performance', at: [...at(50), { file: 'src/a.js', from: 'farther' }] },
    { severity: 'minor', kind: 'maintainability', at: at(70) },
  ],
  fine: [{ title: 'Looks odd', text: 'It is right', at: at(20) }, { title: 'Also odd', text: 'Right too', at: at(36) }],
};
const change = parseChange(PATCH);
const mark = (n, file = 'src/b.js') => ({ file, row: n - 1, severity: 'important', text: 'x' });
const run = (...marks) => judge(change, review, marks);

test('a mark finds a problem on its lines or up to three lines away', () => {
  assert.deepEqual(run(mark(7)).problems[0].marks, [0]);
  assert.deepEqual(run(mark(13)).problems[0].marks, [0]);
  assert.deepEqual(run(mark(6)).problems[0].marks, []);
  assert.deepEqual(run(mark(32)).problems[1].marks, [0]);
  assert.deepEqual(run().problems[1].place, { file: 'src/b.js', first: 29, last: 33 });
});

test('any of the places of a problem counts, and blocks do not mix', () => {
  assert.deepEqual(run(mark(7, 'src/a.js')).problems[2].marks, [0]);
  assert.deepEqual(run(mark(5, 'src/a.js')).problems[2].marks, [], 'two lines away, but in another block');
});

test('a mark counts once, for the nearest thing', () => {
  const r = run(mark(35), mark(36), mark(33));
  assert.deepEqual(r.problems[1].marks, [0, 2]);
  assert.deepEqual(r.fine[1].marks, [1]);
  assert.deepEqual(r.other, []);
});

test('something fine and something not on the list are told apart', () => {
  const r = run(mark(20), mark(60));
  assert.deepEqual([r.fine[0].marks, r.other], [[0], [1]]);
  assert.equal(r.found, 0);
  assert.deepEqual(run(mark(21)).fine[0].marks, [], 'next to it, the comment may be about something else');
});

test('a good review finds what blocks and most of the rest, with few marks out of place', () => {
  assert.equal(run().ok, false, 'empty');
  assert.equal(run(mark(10), mark(30), mark(50), mark(70)).ok, true, 'complete');
  assert.equal(run(mark(10), mark(30), mark(50)).ok, true, '3 of 4');
  assert.equal(run(mark(10), mark(30)).ok, false, '2 of 4');
  assert.equal(run(mark(10), mark(50), mark(70)).ok, false, 'a blocking one is missing');
  assert.equal(run(mark(10), mark(30), mark(50), mark(70), mark(20), mark(60)).ok, true, 'two doubts');
  assert.equal(run(mark(10), mark(30), mark(50), mark(70), mark(20), mark(60), mark(61)).ok, false);
  assert.equal(judge(change, review, change.flatMap((f) => f.rows.map((_, row) => ({ file: f.path, row })))).ok, false, 'everything');
  assert.deepEqual([run(mark(10)).found, run(mark(10)).blockingMissed], [1, 1]);
});

const steps = review.problems.map((_, i) => ({ title: `P${i}`, text: 'Why.\n\n**Impact.** Bad.\n\n```js\nbetter\n```', patch: 'x' }));
const variant = { change: PATCH, review, steps };
test('the format of a review is checked', () => {
  assert.deepEqual(checkReview(variant), []);
  const wrong = (over) => checkReview({ ...variant, ...over }).join('\n');
  assert.match(wrong({ review: { ...review, fine: [] } }), /look wrong and are right/);
  assert.match(wrong({ steps: steps.slice(1) }), /one step per problem/);
  assert.match(wrong({ steps: [{ ...steps[0], text: 'Why.' }, ...steps.slice(1)] }), /problem 1.*impact/i);
  assert.match(wrong({ change: PATCH.replace('+1,80', '+1,50').replace(lines(80), lines(50)) }), /60 to 200/);
  const first = (over) => wrong({ review: { ...review, problems: [{ ...review.problems[0], ...over }, ...review.problems.slice(1)] } });
  assert.match(first({ at: at(99) }), /problem 1.*not in the change/);
  assert.match(first({ at: [{ file: 'src/b.js', from: 'line' }] }), /problem 1.*more than once/);
  assert.match(first({ at: [{ file: 'nope.js' }] }), /problem 1.*not in the change/);
  assert.match(first({ severity: 'huge' }), /problem 1.*severity/);
  assert.match(first({ at: at(30, 34) }), /problem \d.*counts for something else/);
});

test('the saved review has the comments and, at the end, the comparison', () => {
  const marks = [{ ...mark(10), text: 'Injection' }, { ...mark(60), text: 'Hmm' }];
  const draft = toMarkdown({ title: 'T', change, marks, result: null });
  assert.match(draft, /src\/b\.js:10.*important/i);
  assert.match(draft, /Injection/);
  assert.doesNotMatch(draft, /problems found/);
  const judged = judge(change, review, marks);
  const result = { ...judged, problems: judged.problems.map((p, i) => ({ ...p, title: `P${i}` })) };
  const done = toMarkdown({ title: 'T', change, marks, result });
  assert.match(done, /1 of 4 problems found/);
  assert.match(done, /Found: P0/);
  assert.match(done, /Missed: P1/);
});

test('a problem is only proven by its own tests, and all of them have to fail', () => {
  const problems = [{ kind: 'security' }, { kind: 'correctness' }, { kind: 'performance' }, { kind: 'tests' }];
  const cases = [
    { title: 'test_problem_1_the_name_that_pytest_wants', status: 'fail' },
    { title: 'problem_2_one', status: 'fail' }, { title: 'problem_2_other', status: 'pass' },
    { title: 'problem_10_is_not_problem_1', status: 'pass' }, { title: 'something_that_was_right', status: 'fail' },
  ];
  assert.deepEqual(unproven(problems, cases), [
    'problem 2: "problem_2_other" passes with the change',
    'problem 3: no proof',
    '"problem_10_is_not_problem_1" does not belong to any problem',
    '"something_that_was_right" fails with the change',
  ]);
  assert.deepEqual(unproven([{ kind: 'tests' }], []), []);
});
