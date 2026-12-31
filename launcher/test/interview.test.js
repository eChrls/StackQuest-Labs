import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHistory, createInterviews } from '../src/interview.js';
import { createSessions } from '../src/sessions.js';
import { repoRoot, setup } from './fakes/docker.js';

const MIN = 60_000;
const xml = (cases) => `<testsuite>${Object.entries(cases).map(([n, st]) => `<testcase name="${n}">${st === 'fail' ? '<failure message="bad"/>' : ''}</testcase>`).join('')}</testsuite>`;
const until = async (ok) => { for (let i = 0; i < 400; i += 1) { if (await ok()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('It never happened'); };
/** Lets several rounds of file and timer work happen. */
const settle = () => new Promise((r) => setTimeout(r, 60));

/** An interview with fake Docker, a clock that only moves by hand and tests with the results that are asked for. */
async function lab({ random = () => 0 } = {}) {
  const time = { now: 1_000_000 };
  const results = { test: { a: 'fail' }, suite: { a: 'fail', old: 'pass', other: 'fail' }, gate: null, last: null };
  const ran = [];
  const fake = await setup({ exec: async (id, cmd) => {
    if (cmd.startsWith('cat')) return { code: 0, output: xml(results[results.last]) };
    results.last = /tests$/.test(cmd) ? 'suite' : 'test';
    ran.push(results.last);
    if (results.gate) await results.gate;
    return { code: Object.values(results[results.last]).includes('fail') ? 1 : 0, output: 'text' };
  } });
  const build = async () => {
    const history = createHistory(fake.dirs.stateDir);
    await history.load();
    const sessions = createSessions({ docker: fake.docker, repoRoot, ...fake.dirs, editorTtlMs: 0, autosaveMs: 0, onDone: history.mark });
    await sessions.init();
    const interviews = createInterviews({ sessions, history, repoRoot, stateDir: fake.dirs.stateDir, now: () => time.now, random });
    await interviews.init();
    return { sessions, interviews, history };
  };
  const world = { ...fake, ...await build(), time, results, ran };
  /** Python algorithms: with random 0 the first is lab-10/E1 (25 min) and, for 60 minutes, E2 (25 min) follows. */
  world.open = async (over = {}) => {
    const v = await world.interviews.create({ profile: 'algorithms', stack: 'python', minutes: 45, ...over });
    await world.sessions.idle();
    return v.id;
  };
  world.phase = async (id, wanted) => { await until(async () => (await world.interviews.view(id)).phase === wanted); return world.interviews.view(id); };
  world.restart = async ({ reboot = true } = {}) => {
    await world.interviews.shutdown();
    if (reboot) { await world.sessions.shutdown(); fake.alive.clear(); }
    Object.assign(world, await build());
  };
  return world;
}
const code = (n) => ({ code: n });

test('the clock starts by hand, after everything is prepared', async () => {
  const w = await lab(); const { id } = await w.interviews.create({ profile: 'algorithms', stack: 'python', minutes: 45 });
  assert.equal((await w.interviews.view(id)).phase, 'preparing');
  await assert.rejects(w.interviews.begin(id), code(409), 'not before it is ready');
  await w.sessions.idle();
  w.time.now += 30 * MIN;
  let v = await w.interviews.view(id);
  assert.deepEqual([v.phase, v.leftMs, v.index, v.total, v.profile, v.minutes], ['ready', 45 * MIN, 0, 2, 'Algorithms', 45]);
  assert.deepEqual(w.ran, ['suite', 'suite'], 'the first run to compare with is also before the clock');
  v = await w.interviews.begin(id);
  w.time.now += 5 * MIN;
  v = await w.interviews.view(id);
  assert.deepEqual([v.phase, v.leftMs], ['running', 40 * MIN]);
  await assert.rejects(w.interviews.begin(id), code(409), 'the clock does not start twice');
});

test('the task is not shown before the clock starts, and nothing says how hard it is', async () => {
  const w = await lab(); const id = await w.open(); const { session } = await w.interviews.view(id);
  // The page needs the name of the file to load the editor behind the cover.
  const before = JSON.stringify([{ ...await w.interviews.sessionView(session), open: '' }, await w.interviews.view(id), await w.interviews.list()]);
  assert.doesNotMatch(before, /pair|<h1|lab-10|"easy"|"level"/i);
  await w.interviews.begin(id);
  const v = await w.interviews.sessionView(session);
  assert.match(v.statement, /<h1/);
  assert.equal(v.interview.phase, 'running');
  assert.doesNotMatch(JSON.stringify({ ...v, open: '' }), /lab-10|"easy"|"level"|"minutes":25|setdefault/i);
});

test('during an interview the server gives no help, in any phase before the report', async () => {
  const w = await lab(); const id = await w.open({ minutes: 45 }); const { session } = await w.interviews.view(id);
  const refused = async (when) => {
    for (const action of ['hint', 'give-up', 'show-step', 'apply-step', 'restore-mine', 'save', 'reset', 'finish', 'toString']) {
      await assert.rejects(async () => w.interviews.act(action, session, { step: 1 }), code(403), `${action} ${when}`);
    }
    const v = await w.interviews.sessionView(session);
    assert.deepEqual([v.guide, v.hints, v.hintsTotal], [null, [], 0], when);
  };
  await refused('ready');
  await assert.rejects(async () => w.interviews.act('test', session), code(409), 'no tests before the clock');
  await w.interviews.begin(id); await refused('running');
  await w.interviews.submit(id); await refused('submitting');
  await w.phase(id, 'break'); await refused('break');
  await w.interviews.end(id); await refused('questions');
  await assert.rejects(async () => w.interviews.act('test', session), code(409));
  await w.interviews.report(id);
  assert.ok((await w.interviews.sessionView(session)).guide.steps.length);
  await w.sessions.resume(session);
  assert.equal((await w.interviews.act('apply-step', session, { step: 1 })).guide.applied, 1);
  for (const action of ['hint', 'give-up', 'reset', 'save', 'finish']) await assert.rejects(async () => w.interviews.act(action, session), code(403), `${action} at the end`);
});

test('a whole interview: runs, exercises, questions and a report that matches', async () => {
  const w = await lab(); const id = await w.open({ minutes: 60 }); const first = (await w.interviews.view(id)).session;
  await w.interviews.begin(id);
  w.time.now += 10 * MIN; await w.interviews.act('test', first);
  w.time.now += 5 * MIN; w.results.test = { a: 'pass' }; await w.interviews.act('test', first);
  w.time.now += 5 * MIN; w.results.suite = { a: 'pass', old: 'fail', other: 'fail' };
  await writeFile(path.join(w.ws[first], 'app/new.py'), '1\n2\n');
  assert.equal((await w.interviews.submit(id)).phase, 'submitting');
  let v = await w.phase(id, 'break');
  w.time.now += 90 * MIN;
  v = await w.interviews.view(id);
  assert.deepEqual([v.index, v.leftMs], [1, 40 * MIN], 'the clock is stopped between exercises');
  assert.notEqual(v.session, first);
  await until(async () => (await w.sessions.get(v.session)).status === 'running');
  assert.equal((await w.sessions.get(first)).status, 'stopped', 'one exercise in memory at a time');
  w.results.test = { a: 'fail' };
  await w.interviews.begin(id); w.time.now += 7 * MIN; await w.interviews.submit(id);
  // Algorithms has short exercises: a third one may follow.
  await until(async () => ['break', 'questions'].includes((await w.interviews.view(id)).phase));
  if ((await w.interviews.view(id)).phase === 'break') await w.interviews.end(id);
  v = await w.phase(id, 'questions');
  assert.equal(v.report, null);
  assert.equal(v.questions.length, 3);
  assert.ok(v.questions.every((q) => q.question && q.answer === null));
  v = await w.interviews.answer(id, 1);
  assert.deepEqual(v.questions.map((q) => q.answer !== null), [false, true, false]);
  await assert.rejects(w.interviews.answer(id, 9), code(404));
  v = await w.interviews.report(id);
  assert.equal(v.phase, 'done');
  const [one, two] = v.report.rounds;
  assert.equal(v.report.usedMs, 27 * MIN);
  assert.deepEqual([one.title, one.level, one.ended, one.usedMs], ['Transaction pair', 'easy', 'submitted', 20 * MIN]);
  assert.deepEqual(one.runs.map((r) => [r.atMs, r.passed, r.total, r.ok]), [[10 * MIN, 0, 1, false], [15 * MIN, 1, 1, true]]);
  assert.deepEqual([one.tests.passed, one.tests.total], [1, 1]);
  assert.deepEqual(one.suite.compared, { before: 1, broken: ['old'], missing: [] });
  assert.deepEqual(one.changes, { files: [{ file: 'app/new.py', added: 2, removed: 0 }], added: 2, removed: 0 });
  assert.deepEqual([two.usedMs, two.runs, two.tests.passed, two.tests.failed], [7 * MIN, [], 0, ['a']]);
});

test('when time runs out it submits by itself, with the page closed', async () => {
  const w = await lab(); const id = await w.open(); const { session } = await w.interviews.view(id);
  await w.interviews.begin(id);
  w.time.now += 45 * MIN - 1; w.interviews.tick();
  assert.equal((await w.interviews.view(id)).phase, 'running');
  await writeFile(path.join(w.ws[session], 'app/new.py'), 'last line\n');
  w.time.now += 500; w.interviews.tick();
  const v = await w.phase(id, 'questions');
  assert.equal(v.leftMs, 0);
  const { report } = await w.interviews.report(id);
  assert.deepEqual([report.rounds[0].ended, report.usedMs, report.rounds[0].changes.added], ['time', 45 * MIN, 1]);
  assert.equal(report.rounds[1].opened, false, 'there was no time for the second one');
  assert.equal(report.rounds[1].usedMs, undefined);
});

test('late requests do not win time', async () => {
  const w = await lab(); const id = await w.open(); const { session } = await w.interviews.view(id);
  await w.interviews.begin(id); w.time.now += 46 * MIN;
  await assert.rejects(async () => w.interviews.act('test', session), code(409));
  await w.interviews.submit(id).catch(() => {});
  await w.phase(id, 'questions');
  const { report } = await w.interviews.report(id);
  assert.deepEqual([report.rounds[0].ended, report.usedMs, report.rounds[0].runs], ['time', 45 * MIN, []]);
});

test('time runs out in the middle of a test run: it finishes, counts, and the code is the one of that moment', async () => {
  const w = await lab(); const id = await w.open(); const { session } = await w.interviews.view(id);
  await w.interviews.begin(id); w.time.now += 44 * MIN;
  await writeFile(path.join(w.ws[session], 'app/new.py'), 'in time\n');
  let release; w.results.gate = new Promise((r) => { release = r; }); w.ran.length = 0;
  const pressed = w.interviews.act('test', session);
  await until(() => w.ran.length === 1);
  w.time.now += 2 * MIN; w.interviews.tick();
  await until(() => !w.interviews.mayEdit(session));
  await writeFile(path.join(w.ws[session], 'app/new.py'), 'too\nlate\n');
  assert.deepEqual(w.ran, ['test'], 'the final run waits');
  w.results.gate = null; release();
  await pressed;
  await w.phase(id, 'questions');
  assert.deepEqual(w.ran, ['test', 'test', 'suite']);
  const { report } = await w.interviews.report(id);
  assert.deepEqual(report.rounds[0].runs.map((r) => r.atMs), [44 * MIN]);
  assert.equal(report.rounds[0].changes.added, 1);
});

test('after a restart time goes on and the exercise starts by itself', async () => {
  const w = await lab(); const id = await w.open(); await w.interviews.begin(id); const { session } = await w.interviews.view(id);
  w.time.now += 10 * MIN; await w.interviews.act('test', session);
  await w.restart(); w.time.now += 5 * MIN;
  await until(async () => (await w.interviews.sessionView(session)).status === 'running');
  const v = await w.interviews.view(id);
  assert.deepEqual([v.phase, v.leftMs], ['running', 30 * MIN]);
  assert.equal((await w.interviews.sessionView(session)).resumes, 1, 'the page knows that the editor has to load again');
  await w.interviews.submit(id); await w.phase(id, 'break'); await w.interviews.end(id);
  assert.equal((await w.interviews.report(id)).report.rounds[0].runs.length, 1);
});

test('if time ran out with the launcher stopped, it submits when it comes back', async () => {
  const w = await lab(); const id = await w.open(); await w.interviews.begin(id);
  w.time.now += 10 * MIN; await w.interviews.shutdown(); await w.sessions.shutdown(); w.time.now += 90 * MIN;
  await w.restart();
  await w.phase(id, 'questions');
  assert.equal((await w.interviews.report(id)).report.usedMs, 45 * MIN);
});

test('a restart in the middle of the final tests repeats them on the same code', async () => {
  const w = await lab(); const id = await w.open(); await w.interviews.begin(id); const { session } = await w.interviews.view(id);
  await writeFile(path.join(w.ws[session], 'app/new.py'), '1\n');
  let release; w.results.gate = new Promise((r) => { release = r; }); w.ran.length = 0; w.time.now += MIN;
  await w.interviews.submit(id);
  await until(() => w.ran.length === 1);
  await writeFile(path.join(w.ws[session], 'app/new.py'), '1\n2\n3\n');
  const old = w.interviews;
  const stopping = w.restart();
  w.results.gate = null; release();
  await stopping;
  assert.notEqual(old, w.interviews);
  await w.phase(id, 'break'); await w.interviews.end(id);
  const { report } = await w.interviews.report(id);
  assert.deepEqual([report.rounds[0].usedMs, report.rounds[0].tests.total, report.rounds[0].changes.added], [MIN, 1, 1]);
});

test('if Docker fails while submitting, the code stays and it can be tried again', async () => {
  const w = await lab(); const id = await w.open(); await w.interviews.begin(id);
  const read = w.docker.readWorkspace; w.docker.readWorkspace = async () => { throw new Error('Docker has stopped'); };
  await w.interviews.submit(id);
  await until(async () => (await w.interviews.view(id)).error);
  assert.match((await w.interviews.view(id)).error, /Docker has stopped/);
  assert.equal((await w.interviews.view(id)).phase, 'submitting');
  w.docker.readWorkspace = read;
  await w.interviews.retry(id);
  assert.equal((await w.phase(id, 'break')).error, null);
});

test('a container that stops during the final tests is not reported as failed tests', async () => {
  const w = await lab(); const id = await w.open(); await w.interviews.begin(id); const { session } = await w.interviews.view(id);
  const { running } = w.docker; w.docker.running = async () => false;
  await w.interviews.submit(id);
  await until(async () => (await w.interviews.view(id)).error);
  w.docker.running = running; w.alive.add(session);
  await w.interviews.retry(id);
  await w.phase(id, 'break');
});

test('learn mode waits while an interview is open, and comes back afterwards', async () => {
  const w = await lab(); const id = await w.open();
  assert.throws(() => w.interviews.checkFree(), code(409));
  await assert.rejects(w.interviews.create({ profile: 'sql', minutes: 45 }), code(409));
  await w.interviews.begin(id); await w.interviews.submit(id); await w.phase(id, 'break');
  assert.throws(() => w.interviews.checkFree(), code(409));
  await w.interviews.end(id);
  w.interviews.checkFree();
});

test('only the current exercise can be continued', async () => {
  const w = await lab(); const id = await w.open({ minutes: 60 }); await w.interviews.begin(id);
  const first = (await w.interviews.view(id)).session;
  await w.interviews.submit(id); await w.phase(id, 'break');
  await assert.rejects(async () => w.interviews.act('resume', first), code(403));
  assert.equal(w.interviews.mayEdit(first), false);
  assert.equal(w.interviews.mayEdit((await w.interviews.view(id)).session), true);
  assert.equal(w.interviews.mayEdit('beef'), true, 'learn mode is not its business');
});

test('freezing cuts the connection of the editor', async () => {
  const w = await lab(); const id = await w.open(); await w.interviews.begin(id); const { session } = await w.interviews.view(id);
  let closed = 0; const socket = { once() {}, destroy() { closed += 1; } };
  w.interviews.track(session, socket); w.interviews.track('beef', socket);
  await w.interviews.submit(id); await w.phase(id, 'break');
  assert.equal(closed, 1);
});

test('exercises already seen do not come back, unless asked for', async () => {
  const w = await lab(); const id = await w.open({ minutes: 60 }); await w.interviews.begin(id); await w.interviews.finish(id);
  assert.deepEqual([...w.history.done], ['lab-10/E1'], 'the second one was never shown');
  await w.restart();
  assert.ok(w.history.done.has('lab-10/E1'));
  const { fresh, total } = (await w.interviews.options()).find((p) => p.id === 'algorithms').counts.python[45];
  assert.equal(total - fresh, 1);
  for (const key of ['E1', 'E2', 'E3', 'I1', 'I2', 'I3', 'I4', 'I5']) w.history.mark(`lab-10/${key}`);
  await assert.rejects(w.open(), /done every/);
  assert.ok(await w.open({ repeat: true }));
});

test('an exercise open in learn mode is not offered', async () => {
  const w = await lab(); await w.sessions.start({ exercise: 'lab-10/E1', variant: 'python' }); await w.sessions.idle();
  const { fresh, total } = (await w.interviews.options()).find((p) => p.id === 'algorithms').counts.python[45];
  assert.equal(total - fresh, 1);
});

test('saving writes the report and the submitted code together, only at the end', async () => {
  const w = await lab(); const id = await w.open(); await w.interviews.begin(id); const { session } = await w.interviews.view(id);
  await assert.rejects(w.interviews.save(id), code(409));
  await writeFile(path.join(w.ws[session], 'app/new.py'), 'mine\n'); w.time.now += 3 * MIN;
  await w.interviews.submit(id); await w.phase(id, 'break'); await w.interviews.end(id); await w.interviews.report(id);
  // With the guide applied, the tests pass. The copy is about what was submitted.
  await w.sessions.resume(session); w.results.test = { a: 'pass' }; await w.interviews.act('test', session);
  const { saved } = await w.interviews.save(id);
  assert.match(saved, /interview-algorithms$/);
  const dir = path.join(w.dirs.attemptsDir, saved);
  assert.deepEqual((await readdir(dir)).sort(), ['lab-10-E1-python', 'report.json', 'report.md']);
  assert.equal(JSON.parse(await readFile(path.join(dir, 'lab-10-E1-python/summary.json'))).passed, false);
  assert.match(await readFile(path.join(dir, 'report.md'), 'utf8'), /03:00 of 45:00/);
  assert.equal(JSON.parse(await readFile(path.join(dir, 'report.json'))).usedMs, 3 * MIN);
});

test('discarding deletes everything it created, in any phase', async () => {
  const w = await lab();
  for (const phase of ['preparing', 'ready', 'running', 'submitting', 'questions', 'done']) {
    const { id } = await w.interviews.create({ profile: 'devops', minutes: 45, repeat: true });
    if (phase !== 'preparing') await w.sessions.idle();
    if (!['preparing', 'ready'].includes(phase)) await w.interviews.begin(id);
    if (['submitting', 'questions', 'done'].includes(phase)) await w.interviews.submit(id);
    if (['questions', 'done'].includes(phase)) { await w.phase(id, 'break'); await w.interviews.end(id); }
    if (phase === 'done') await w.interviews.report(id);
    await w.interviews.finish(id);
    await settle();
    assert.deepEqual(await w.interviews.list(), [], phase);
    assert.deepEqual(await readdir(w.dirs.stateDir), ['interviews'], phase);
    assert.ok((await readdir(path.join(w.dirs.stateDir, 'interviews'))).every((f) => f === 'history.json'), phase);
    assert.equal(w.alive.size, 0, phase);
    await assert.rejects(w.interviews.view(id), code(404));
  }
});

test('a preparation that fails says why and does not block', async () => {
  const w = await lab(); w.docker.workImage = async () => { throw new Error('no network'); };
  const id = await w.open(); const v = await w.interviews.view(id);
  assert.equal(v.phase, 'failed'); assert.match(v.error, /no network/);
  w.interviews.checkFree();
});
