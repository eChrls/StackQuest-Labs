import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadExercise } from '../src/catalog.js';
import { judge, parseChange } from '../src/review.js';
import { FILE, repoRoot, setup } from './fakes/docker.js';

test('starts a session ready to use', async () => {
  const s = await setup(); const id = await s.begin();
  const v = await s.sessions.get(id);
  assert.equal(v.status, 'running');
  assert.equal(v.open, FILE);
  assert.deepEqual([v.hints, v.hintsTotal, v.guide], [[], 4, null]);
  assert.match(v.statement, /<h1/);
  assert.match(await readFile(path.join(s.ws[id], FILE), 'utf8'), /NotImplementedError/);
  assert.ok(!JSON.stringify(v).includes('setdefault'), 'does not leak the solution');
  assert.ok(!JSON.stringify(v).includes('token'));
});

test('rejects unknown exercises and variants', async () => {
  const s = await setup();
  await assert.rejects(s.sessions.start({ exercise: 'lab-10/E9', variant: 'python' }), /does not exist/);
  await assert.rejects(s.sessions.start({ exercise: 'lab-10/E1', variant: 'cobol' }), /does not exist/);
});

test('a preparation failure is explained and leaves nothing in Docker', async () => {
  const s = await setup({ workImage: async () => { throw new Error('no network'); } });
  const id = await s.begin(); const v = await s.sessions.get(id);
  assert.equal(v.status, 'failed'); assert.match(v.error, /no network/);
  assert.ok(s.calls.some((c) => c[0] === 'remove' && c[1] === id));
});

test('hints come one by one and never exceed the total', async () => {
  const s = await setup(); const id = await s.begin();
  for (let i = 1; i <= 6; i += 1) {
    await s.sessions.hint(id);
    assert.equal((await s.sessions.get(id)).hints.length, Math.min(i, 4));
  }
  const inner = await s.sessions.internalState(s.calls.find((c) => c[0] === 'work')[2].token);
  assert.equal(inner.hints.length, 4);
  assert.ok(inner.hints[0].anchor);
});

test('steps are not handed out before giving up', async () => {
  const s = await setup(); const id = await s.begin();
  const { token } = s.calls.find((c) => c[0] === 'work')[2];
  await assert.rejects(s.sessions.showStep(id, 1), /giving up/i);
  await assert.rejects(s.sessions.applyStep(id, 1), /giving up/i);
  await assert.rejects(s.sessions.internalFile(token, 1, FILE), /giving up/i);
  await assert.rejects(s.sessions.internalState('other'), /token/i);
});

test('giving up keeps your version and lets you apply each step', async () => {
  const s = await setup(); const id = await s.begin();
  await writeFile(path.join(s.ws[id], FILE), '# my attempt\n');
  const v = await s.sessions.giveUp(id);
  assert.equal(v.guide.steps.length, 2);
  assert.match(v.guide.intro, /<h/);
  const { token } = s.calls.find((c) => c[0] === 'work')[2];
  await s.sessions.showStep(id, 2);
  const inner = await s.sessions.internalState(token);
  assert.deepEqual([inner.view.step, inner.view.files], [2, [FILE]]);
  assert.match(await s.sessions.internalFile(token, 2, FILE), /setdefault/);
  await assert.rejects(s.sessions.internalFile(token, 2, '../../state.json'), /does not exist|outside/i);
  await s.sessions.applyStep(id, 2);
  assert.match(await readFile(path.join(s.ws[id], FILE), 'utf8'), /setdefault/);
  assert.equal((await s.sessions.get(id)).guide.applied, 2);
  await s.sessions.restoreMine(id);
  assert.equal(await readFile(path.join(s.ws[id], FILE), 'utf8'), '# my attempt\n');
});

test('testing reads the report, limits the time and resets the data', async () => {
  const xml = '<testsuite><testcase classname="a" name="b"><failure message="bad"/></testcase></testsuite>';
  const s = await setup({ exec: async (id, cmd, ms) => { s.calls.push(['exec', id, cmd, ms]);
    return cmd.startsWith('cat') ? { code: 0, output: xml } : { code: 1, output: 'output', timedOut: false }; } });
  const id = await s.begin('lab-01/E1', 'java');
  const v = await s.sessions.test(id);
  assert.equal(v.lastTest.ok, false);
  assert.deepEqual([v.lastTest.total, v.lastTest.failed, v.lastTest.output], [1, 1, 'output']);
  assert.ok(s.calls.some((c) => c[0] === 'reset' && /DROP DATABASE/.test(c[3])));
  assert.equal(s.calls.find((c) => c[0] === 'exec' && /mvn/.test(c[2]))[3], 180_000);
});

test('a test that never ends is marked as timed out, not as passed', async () => {
  const s = await setup({ exec: async (id, cmd) => (cmd.startsWith('cat') ? { code: 0, output: '' } : { code: 124, output: 'loop', timedOut: true }) });
  const id = await s.begin(); const v = await s.sessions.test(id);
  assert.deepEqual([v.lastTest.ok, v.lastTest.timedOut, v.lastTest.output], [false, true, 'loop']);
});

test('exit code 0 without any test run is not a pass', async () => {
  const s = await setup(); const id = await s.begin();
  assert.equal((await s.sessions.test(id)).lastTest.ok, false);
});

test('starting another session stops the active one', async () => {
  const s = await setup(); const one = await s.begin(); const two = await s.begin('lab-10/E1', 'java');
  assert.equal((await s.sessions.get(one)).status, 'stopped');
  assert.equal((await s.sessions.get(two)).status, 'running');
  await s.sessions.resume(one);
  assert.equal((await s.sessions.get(one)).status, 'running');
  assert.equal((await s.sessions.get(two)).status, 'stopped');
});

test('after a reboot, code, hints and time are recovered', async () => {
  const s = await setup(); const id = await s.begin();
  await s.sessions.hint(id); await s.sessions.touch(id, 1000); await s.sessions.touch(id, 4000); await s.sessions.touch(id, 9_000_000);
  s.alive.clear();
  const again = s.make(); await again.init();
  const v = await again.get(id);
  assert.equal(v.status, 'stopped');
  assert.equal(v.hints.length, 1);
  assert.equal(v.elapsedMs, 3000, 'time with the page closed does not count');
  await again.resume(id);
  assert.equal((await again.get(id)).status, 'running');
});

test('an interrupted preparation is marked as failed', async () => {
  const s = await setup(); const id = await s.begin();
  const file = path.join(s.dirs.stateDir, id, 'state.json');
  await writeFile(file, JSON.stringify({ ...JSON.parse(await readFile(file)), status: 'preparing' }));
  const again = s.make(); await again.init();
  assert.equal((await again.get(id)).status, 'failed');
});

test('saving copies only what changed', async () => {
  const s = await setup(); const id = await s.begin();
  assert.equal((await s.sessions.save(id)).saved, null);
  await writeFile(path.join(s.ws[id], FILE), '# my attempt\n');
  const { saved } = await s.sessions.save(id);
  assert.match(saved, /lab-10-E1-python/);
  const dir = path.join(s.dirs.attemptsDir, saved);
  assert.equal(await readFile(path.join(dir, FILE), 'utf8'), '# my attempt\n');
  assert.deepEqual((await readdir(dir)).sort(), ['app', 'summary.json']);
});

test('resetting goes back to the start and finishing deletes everything', async () => {
  const s = await setup(); const id = await s.begin();
  await writeFile(path.join(s.ws[id], FILE), 'x'); await s.sessions.hint(id); await s.sessions.giveUp(id);
  const v = await s.sessions.reset(id);
  assert.deepEqual([v.hints.length, v.guide, v.elapsedMs, v.lastTest], [0, null, 0, null]);
  assert.match(await readFile(path.join(s.ws[id], FILE), 'utf8'), /NotImplementedError/);
  await s.sessions.finish(id);
  await assert.rejects(s.sessions.get(id), /does not exist/);
  assert.deepEqual(await readdir(s.dirs.stateDir), []);
});

const tokenOf = (s) => s.calls.find((c) => c[0] === 'work')[2].token;
const soon = () => new Promise((r) => setTimeout(r, 30));

test('before testing or saving, the editor writes pending changes', async () => {
  const s = await setup({}, {}); const id = await s.begin(); const token = tokenOf(s);
  await s.sessions.internalState(token);
  const saving = s.sessions.save(id);
  await soon();
  const { flush } = await s.sessions.internalState(token);
  assert.equal(flush, 1);
  await writeFile(path.join(s.ws[id], FILE), '# just written\n');
  s.sessions.internalSaved(token, flush);
  const { saved } = await saving;
  assert.equal(await readFile(path.join(s.dirs.attemptsDir, saved, FILE), 'utf8'), '# just written\n');
});

test('if the editor does not confirm, it warns instead of using old code', async () => {
  const s = await setup({}, { saveLimitMs: 50 }); const id = await s.begin();
  await s.sessions.internalState(tokenOf(s));
  await assert.rejects(s.sessions.test(id), /did not save/);
  assert.ok(!s.calls.some((c) => c[0] === 'exec'));
  assert.equal((await s.sessions.get(id)).testing, false);
});

test('if the extension has not started yet, it leaves time for autosave', async () => {
  const s = await setup({}, { autosaveMs: 150 }); const id = await s.begin();
  const saving = s.sessions.save(id);
  await soon(); await writeFile(path.join(s.ws[id], FILE), '# late\n');
  assert.ok((await saving).saved);
});

test('continuing recreates containers that were cleaned up', async () => {
  const s = await setup(); const id = await s.begin('lab-01/E1', 'java');
  await writeFile(path.join(s.ws[id], 'pom.xml'), 'mine');
  s.alive.clear(); const again = s.make(); await again.init();
  s.pruned.add('work').add('postgres'); s.calls.length = 0;
  await again.resume(id);
  assert.deepEqual(s.calls.map((c) => c[0]), ['service', 'work']);
  assert.equal(await readFile(path.join(s.ws[id], 'pom.xml'), 'utf8'), 'mine');
  assert.equal((await again.get(id)).status, 'running');
});

test('a simultaneous refresh does not revive a finished session', async () => {
  const s = await setup(); const id = await s.begin();
  for (let i = 0; i < 20; i += 1) s.sessions.touch(id, i).catch(() => {});
  const end = s.sessions.finish(id);
  for (let i = 0; i < 20; i += 1) s.sessions.touch(id, 100 + i).catch(() => {});
  await end; await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(await readdir(s.dirs.stateDir), []);
});

test('the application starts on demand and its address dies with the session', async () => {
  const s = await setup(); const id = await s.begin('lab-05/E1', 'vue');
  assert.equal((await s.sessions.get(id)).hasApp, true);
  assert.ok(!s.calls.some((c) => c[0] === 'app'), 'nobody has asked for it yet');
  const { host, state } = await s.sessions.app(id);
  assert.equal(state, 'starting');
  assert.deepEqual(s.calls.at(-1), ['app', id, 5173]);
  const token = host.split('.')[0];
  assert.match(host, /^[a-f0-9]{32}\.localhost$/);
  assert.notEqual(token, tokenOf(s), 'it is not the token of the editor');
  assert.deepEqual(s.sessions.appTarget(token), { id, port: 5173 });
  assert.equal(s.sessions.appTarget(tokenOf(s)), null);
  assert.equal(s.sessions.appTarget(undefined), null);
  const other = await s.begin();
  assert.equal(s.sessions.appTarget(token), null, 'a stopped session does not answer');
  await assert.rejects(s.sessions.app(other), /does not have an application/);
  await s.sessions.resume(id);
  assert.ok(s.sessions.appTarget(token));
  await s.sessions.finish(id);
  assert.equal(s.sessions.appTarget(token), null);
});

test('starting over also restores the data of the application', async () => {
  const s = await setup(); const id = await s.begin('lab-05/E1', 'vue'); s.calls.length = 0;
  await s.sessions.reset(id);
  assert.deepEqual(s.calls, [['stopApp', id], ['recreate', id, 'mysql']]);
});

test('shows the progress of a download while it prepares, and nothing afterwards', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const s = await setup({ workImage: async (_, { progress }) => { progress({ label: 'Downloading', unit: 'bytes', done: 1, total: 2 }); await gate; progress(null); return 'img'; } });
  const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python' });
  while (!(await s.sessions.get(id)).progress) await new Promise((r) => setTimeout(r, 5));
  assert.equal((await s.sessions.get(id)).progress.done, 1);
  release();
  await s.sessions.idle();
  assert.equal((await s.sessions.get(id)).progress, null);
});

test('without a folder for attempts it says how to get one', async () => {
  const s = await setup({}, { attemptsFolder: null });
  const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python' });
  await s.sessions.idle();
  await assert.rejects(s.sessions.save(id), /README/);
});

/** Report of a run: name and status of each test. */
const xml = (cases) => `<testsuite>${Object.entries(cases).map(([n, st]) => `<testcase name="${n}">${st === 'fail' ? '<failure message="bad"/>' : ''}</testcase>`).join('')}</testsuite>`;
const examined = () => setup({}, { editorTtlMs: 0, autosaveMs: 0, onDone: (key) => done.push(key) });
const done = [];
const refused = { code: 403 };

test('a session of an interview has a first run to compare with, and shows nothing that helps', async () => {
  const s = await setup({ exec: async (id, cmd) => { s.calls.push(['exec', id, cmd]); return { code: 1, output: cmd.startsWith('cat') ? xml({ a: 'pass', b: 'fail' }) : '' }; } });
  const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python', interview: 'abcd' });
  await s.sessions.idle();
  const v = await s.sessions.get(id);
  assert.deepEqual([v.status, v.interview, v.hints, v.hintsTotal, v.guide, v.lastTest], ['running', 'abcd', [], 0, null, null]);
  for (const key of ['exercise', 'lab', 'level', 'minutes', 'stepsTotal', 'elapsedMs']) assert.ok(!(key in v), key);
  assert.ok(s.calls.some((c) => c[0] === 'exec' && c[2].endsWith('report.xml tests')), 'the whole suite ran');
  assert.deepEqual(await s.sessions.list(), [], 'the menu shows the interview, not its exercises');
  assert.equal((await s.sessions.internalState(tokenOf(s))).hintsTotal, 0);
});

test('a first run that fails does not stop the interview', async () => {
  const s = await setup({ exec: async () => { throw new Error('no exec'); } });
  const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python', interview: 'abcd' });
  await s.sessions.idle();
  assert.equal((await s.sessions.get(id)).status, 'running');
});

test('the session itself refuses help in an interview, whoever asks', async () => {
  const s = await setup(); const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python', interview: 'abcd' });
  await s.sessions.idle();
  for (const action of ['hint', 'giveUp', 'reset', 'save', 'finish']) await assert.rejects(async () => s.sessions[action](id), refused, action);
  for (const action of ['showStep', 'applyStep', 'restoreMine']) await assert.rejects(s.sessions[action](id, 1), /giving up/, action);
  await assert.rejects(s.sessions.internalFile(tokenOf(s), 1, FILE), /giving up/);
  assert.deepEqual((await s.sessions.internalState(tokenOf(s))).hints, []);
});

test('freezing keeps the code as it was, with its changes, and the guide returns to it', async () => {
  const s = await setup(); const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python', interview: 'abcd' });
  await s.sessions.idle();
  await writeFile(path.join(s.ws[id], FILE), 'one\ntwo\n');
  await writeFile(path.join(s.ws[id], 'app/new.py'), 'x\n');
  const { confirmed, changes } = await s.sessions.freeze(id);
  assert.equal(confirmed, true);
  assert.deepEqual(changes.files.map((f) => [f.file, f.added]), [['app/new.py', 1], [FILE, 2]]);
  await writeFile(path.join(s.ws[id], FILE), 'typed later');
  await s.sessions.openGuide(id);
  const v = await s.sessions.get(id);
  assert.equal(v.guide.steps.length, 2);
  assert.equal(v.level, 'easy');
  await s.sessions.applyStep(id, 2);
  await s.sessions.restoreMine(id);
  assert.equal(await readFile(path.join(s.ws[id], FILE), 'utf8'), 'one\ntwo\n');
});

test('if the editor does not confirm, freezing keeps what is on the disk and says so', async () => {
  const s = await setup({}, { saveLimitMs: 30 }); const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python', interview: 'abcd' });
  await s.sessions.idle();
  await s.sessions.internalState(tokenOf(s));
  assert.equal(s.sessions.editorOpen(id), true);
  assert.equal((await s.sessions.freeze(id)).confirmed, false);
});

test('the final run has the tests of the exercise and the suite, and waits for a run in progress', async () => {
  let release; const gate = new Promise((r) => { release = r; }); const order = []; let started = false;
  const s = await setup({ exec: async (id, cmd) => {
    if (cmd.startsWith('cat')) return { code: 0, output: xml(order.at(-1) === 'suite' ? { a: 'pass', b: 'pass', c: 'fail' } : { a: 'pass' }) };
    order.push(cmd.includes('test_easy_e1') ? 'test' : 'suite');
    if (started && order.length === 2) await gate;
    return { code: 0, output: '' };
  } });
  const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python', interview: 'abcd' });
  await s.sessions.idle();
  started = true;
  const pressed = s.sessions.test(id);
  while (order.length < 2) await soon();
  const final = s.sessions.finalRun(id);
  await soon();
  assert.deepEqual(order, ['suite', 'test']);
  release();
  await pressed;
  const { tests, suite } = await final;
  assert.deepEqual(order, ['suite', 'test', 'test', 'suite']);
  assert.deepEqual([tests.total, tests.ok, suite.total, suite.failed], [1, true, 3, 1]);
  assert.equal((await s.sessions.get(id)).lastTest.total, 1, 'the page shows the tests of the exercise');
});

test('an interview is saved in one folder, with the frozen code', async () => {
  const s = await setup(); const { id } = await s.sessions.start({ exercise: 'lab-10/E1', variant: 'python', interview: 'abcd' });
  await s.sessions.idle();
  await writeFile(path.join(s.ws[id], FILE), 'mine\n');
  await s.sessions.freeze(id);
  await writeFile(path.join(s.ws[id], FILE), 'the guide');
  const { saved } = await s.sessions.saveTogether([id], 'interview-python', { 'report.md': '# Facts\n' });
  assert.match(saved, /interview-python$/);
  const dir = path.join(s.dirs.attemptsDir, saved);
  assert.deepEqual((await readdir(dir)).sort(), ['lab-10-E1-python', 'report.md']);
  assert.equal(await readFile(path.join(dir, 'lab-10-E1-python', FILE), 'utf8'), 'mine\n');
  assert.equal(await readFile(path.join(dir, 'report.md'), 'utf8'), '# Facts\n');
});

test('learn mode tells which exercises are done: solved or with the guide open', async () => {
  const s = await examined();
  const one = await s.begin(); assert.deepEqual(done, []);
  await s.sessions.giveUp(one);
  assert.deepEqual(done, ['lab-10/E1']);
  const good = await setup({ exec: async (_, cmd) => ({ code: 0, output: cmd.startsWith('cat') ? xml({ a: 'pass' }) : '' }) }, { editorTtlMs: 0, autosaveMs: 0, onDone: (key) => done.push(key) });
  await good.sessions.test(await good.begin('lab-10/E2'));
  assert.deepEqual(done, ['lab-10/E1', 'lab-10/E2']);
  done.length = 0;
  const again = good.make(); await again.init();
  assert.deepEqual(done, ['lab-10/E2'], 'also from sessions of an earlier version');
});

const REVIEW = ['lab-16/E1', 'python'];
const everything = async (dir) => {
  const names = await readdir(dir, { recursive: true, withFileTypes: true });
  return (await Promise.all(names.filter((f) => f.isFile()).map(async (f) => `${f.name}\n${await readFile(path.join(f.parentPath, f.name), 'latin1')}`))).join('\n');
};
const secrets = async () => {
  const { variants: [v] } = await loadExercise(repoRoot, REVIEW[0]);
  return [...v.steps.map((s) => s.title), ...v.review.fine.flatMap((f) => [f.title, f.text.slice(0, 40)]), 'severity: blocking', 'problem_1', 'review.yaml'];
};
const place = async (n) => {
  const { variants: [v] } = await loadExercise(repoRoot, REVIEW[0]);
  const { file, first } = judge(parseChange(v.change), v.review, []).problems[n].place;
  return { file, row: first };
};

test('a review shows the change, already applied, and nothing of the list', async () => {
  const s = await setup(); const id = await s.begin(...REVIEW);
  await s.sessions.reviewComment(id, { ...await place(0), severity: 'blocking', text: 'Path traversal' });
  await s.sessions.hint(id);
  const v = await s.sessions.get(id);
  assert.ok(v.review.files.some((f) => f.path === 'app/photos.py' && f.status === 'new'));
  assert.deepEqual([v.review.result, v.guide, v.stepsTotal], [null, null, undefined], 'one step per problem: their number is a clue');
  assert.match(await readFile(path.join(s.ws[id], 'app/photos.py'), 'utf8'), /def add_photo/);
  const { token } = s.calls.find((c) => c[0] === 'work')[2];
  const seen = [JSON.stringify(v), JSON.stringify(await s.sessions.internalState(token)), await everything(s.ws[id]), JSON.stringify(s.calls)].join('\n');
  for (const secret of await secrets()) assert.ok(!seen.includes(secret), secret);
  await assert.rejects(s.sessions.showStep(id, 1), /giving up/i);
  await assert.rejects(s.sessions.internalFile(token, 1, 'app/photos.py'), /giving up/i);
});

test('comments are kept, replaced by line, deleted and checked', async () => {
  const s = await setup(); const id = await s.begin(...REVIEW);
  const at = { file: 'app/photos.py', row: 4 };
  await s.sessions.reviewComment(id, { ...at, severity: 'minor', text: 'one' });
  await s.sessions.reviewComment(id, { ...at, severity: 'important', text: '  two  ' });
  const again = s.make(); await again.init();
  assert.deepEqual((await again.get(id)).review.marks, [{ ...at, severity: 'important', text: 'two' }]);
  for (const bad of [{ row: 9999 }, { row: '4' }, { row: -1 }, { file: '../x' }, { severity: 'huge' }, { text: ' ' }, { text: 7 }, { text: 'x'.repeat(2001) }]) {
    await assert.rejects(s.sessions.reviewComment(id, { ...at, severity: 'minor', text: 'x', ...bad }), (e) => e.code === 400, JSON.stringify(bad));
  }
  assert.deepEqual((await s.sessions.reviewDelete(id, at)).review.marks, []);
});

test('sending a review compares it, opens the guide and closes the comments', async () => {
  const s = await setup(); const id = await s.begin(...REVIEW);
  await assert.rejects(s.sessions.reviewSend(id), /no comments/i);
  await s.sessions.reviewComment(id, { ...await place(1), severity: 'minor', text: 'No check of the author' });
  const v = await s.sessions.reviewSend(id);
  const { result } = v.review;
  assert.deepEqual([result.ok, result.found, result.total, result.blockingMissed, result.sent], [false, 1, 6, 1, true]);
  assert.deepEqual(result.problems[1].marks, [0]);
  assert.match(result.problems[0].text, /Impact/);
  assert.equal(result.problems[0].title, v.guide.steps[0].title);
  assert.match(result.fine[0].text, /<code>/);
  await assert.rejects(s.sessions.reviewComment(id, { ...await place(0), severity: 'minor', text: 'late' }), /already/i);
  await assert.rejects(s.sessions.reviewSend(id), /already/i);
  await s.sessions.applyStep(id, 1);
  assert.match(await readFile(path.join(s.ws[id], 'app/photos.py'), 'utf8'), /only a label/);
  await s.sessions.restoreMine(id);
  assert.doesNotMatch(await readFile(path.join(s.ws[id], 'app/photos.py'), 'utf8'), /only a label/);
  const clean = await s.sessions.reset(id);
  assert.deepEqual([clean.review.marks, clean.review.result, clean.guide], [[], null, null]);
});

test('giving up in a review compares what there is', async () => {
  const s = await setup(); const id = await s.begin(...REVIEW);
  const v = await s.sessions.giveUp(id);
  assert.deepEqual([v.review.result.sent, v.review.result.found, v.guide.steps.length], [false, 0, 6]);
  await assert.rejects(s.sessions.reviewSend(id), /already/i);
});

test('the saved copy of a review has its comments', async () => {
  const s = await setup(); const id = await s.begin(...REVIEW);
  assert.equal((await s.sessions.save(id)).saved, null);
  await s.sessions.reviewComment(id, { ...await place(0), severity: 'blocking', text: 'Path traversal' });
  const draft = path.join(s.dirs.attemptsDir, (await s.sessions.save(id)).saved);
  assert.match(await readFile(path.join(draft, 'review.md'), 'utf8'), /Path traversal/);
  assert.ok(!(await everything(draft)).includes('problems found'));
});

test('a review is not judged by tests, and other exercises have no comments', async () => {
  const s = await setup(); const id = await s.begin(...REVIEW);
  await assert.rejects(s.sessions.test(id), /review/i);
  const other = await s.begin();
  assert.equal('review' in await s.sessions.get(other), false);
  await assert.rejects(s.sessions.reviewComment(other, { file: FILE, row: 0, severity: 'minor', text: 'x' }), (e) => e.code === 404);
  await assert.rejects(s.sessions.reviewSend(other), (e) => e.code === 404);
});
