import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSessions } from '../src/sessions.js';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const temp = () => mkdtemp(path.join(tmpdir(), 'sq-'));
const FILE = 'app/pair_transactions.py';

/** Fake Docker: the `ws` folder of each session acts as its volume. */
async function setup(over = {}, options = { editorTtlMs: 0, autosaveMs: 0 }) {
  const calls = []; const ws = {}; const alive = new Set(); const pruned = new Set();
  const docker = {
    ensureNetwork: async () => {}, preflight: async () => ({ ok: true, problems: [] }),
    workImage: async (n) => `img-${n}`,
    serviceImage: async () => {},
    createWorkspace: async (id) => { ws[id] = await temp(); },
    startService: async (id, s) => calls.push(['service', id, s.name]),
    startWorkbench: async (id, o) => { alive.add(id); calls.push(['work', id, o]); },
    writeWorkspace: async (id, dir) => { ws[id] = await temp(); await cp(dir, ws[id], { recursive: true }); },
    writeFiles: async (id, dir, files) => { for (const f of files) await cp(path.join(dir, f), path.join(ws[id], f)); },
    readWorkspace: async (id, dest) => cp(ws[id], dest, { recursive: true }),
    exec: async (id, cmd, ms) => { calls.push(['exec', id, cmd, ms]); return { code: 0, output: '', timedOut: false }; },
    execService: async (id, s, cmd) => calls.push(['reset', id, s, cmd]),
    running: async (id) => alive.has(id),
    appStatus: async () => null, startApp: async (id, app) => calls.push(['app', id, app.port]), stopApp: async (id) => calls.push(['stopApp', id]),
    recreateService: async (id, s) => calls.push(['recreate', id, s.name]),
    exists: async (id, part) => !pruned.has(part),
    stop: async (id) => { alive.delete(id); calls.push(['stop', id]); },
    resume: async (id) => { alive.add(id); calls.push(['resume', id]); },
    remove: async (id) => { alive.delete(id); delete ws[id]; calls.push(['remove', id]); },
    ...over,
  };
  const dirs = { stateDir: await temp(), attemptsDir: await temp() };
  const make = () => createSessions({ docker, repoRoot, ...dirs, ...options });
  const sessions = make(); await sessions.init();
  const begin = async (exercise = 'lab-10/E1', variant = 'python') => {
    const { id } = await sessions.start({ exercise, variant }); await sessions.idle(); return id;
  };
  return { sessions, docker, pruned, calls, ws, alive, dirs, make, begin };
}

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
