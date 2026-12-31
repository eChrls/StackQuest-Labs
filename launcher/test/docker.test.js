import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createDocker } from '../src/docker.js';

const ok = (stdout = '') => ({ code: 0, stdout: Buffer.from(stdout), stderr: '' });
const bad = (stderr) => ({ code: 1, stdout: Buffer.alloc(0), stderr });
function fake(handler) {
  const calls = [];
  const run = async (args, opts) => { calls.push(args); return handler(args, opts) ?? ok(); };
  return { run, calls, docker: createDocker({ run, repoRoot: path.resolve(import.meta.dirname, '../..') }) };
}
const noNetwork = (args) => (args[1] === 'inspect' && args[0] === 'network' ? bad('not found') : null);

test('with no free ranges it creates the network with its own subnet', async () => {
  const f = fake((a) => noNetwork(a) ?? (a[1] === 'create' && !a.includes('--subnet')
    ? bad('Error response from daemon: all predefined address pools have been fully subnetted')
    : a[1] === 'create' && a.includes('10.231.0.0/24') ? bad('Pool overlaps with other one on this address space') : null));
  await f.docker.ensureNetwork();
  const creates = f.calls.filter((a) => a[0] === 'network' && a[1] === 'create');
  assert.equal(creates.length, 3);
  assert.ok(creates[2].includes('10.231.1.0/24'));
});

test('if no subnet works it explains why and deletes nothing', async () => {
  const f = fake((a) => noNetwork(a) ?? (a[1] === 'create'
    ? bad(a.includes('--subnet') ? 'Pool overlaps' : 'all predefined address pools have been fully subnetted') : null));
  await assert.rejects(f.docker.ensureNetwork(), /Docker networks/);
  assert.ok(!f.calls.some((a) => a.includes('rm') || a.includes('prune')));
});

test('warns when the network comes from a version that did not isolate it', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  for (const internal of ['true', 'false']) await fake((a) => (a[1] === 'inspect' ? ok(`${internal}\n`) : null)).docker.ensureNetwork();
  assert.equal(warn.mock.callCount(), 1);
});

test('reuses the network if it exists', async () => {
  const f = fake(() => null);
  await f.docker.ensureNetwork();
  assert.ok(!f.calls.some((a) => a[1] === 'create'));
});

test('everything it creates is labelled, limited and without the socket', async () => {
  const f = fake((a) => noNetwork(a));
  await f.docker.ensureNetwork();
  await f.docker.createWorkspace('ab12');
  await f.docker.startService('ab12', { name: 'postgres', image: 'postgres:17-alpine', aliases: ['postgres'], env: { A: 'b' }, ready: 'true' });
  await f.docker.startWorkbench('ab12', { image: 'img', env: { X: '1' }, token: 't', memory: '3g' });
  const created = f.calls.filter((a) => a[0] === 'run' || a[1] === 'create');
  assert.ok(created.length >= 4);
  for (const args of created) {
    assert.ok(args.includes('stackquest=1'), args.join(' '));
    assert.ok(!args.join(' ').includes('docker.sock'));
  }
  for (const args of created.filter((a) => a[0] === 'run')) {
    assert.ok(args.includes('--memory'));
    assert.ok(!args.includes('-p') && !args.includes('--publish'));
    assert.match(args[args.indexOf('--name') + 1], /^stackquest-ab12-/);
  }
});

test('removing a session only touches its own resources', async () => {
  const f = fake((a) => (a[0] === 'ps' ? ok('c1\nc2\n') : null));
  await f.docker.remove('ab12');
  assert.ok(f.calls.find((a) => a[0] === 'ps').includes('label=stackquest.session=ab12'));
  assert.deepEqual(f.calls.filter((a) => a[0] === 'rm'), [['rm', '-f', '-v', 'c1', 'c2']]);
  assert.deepEqual(f.calls.filter((a) => a[1] === 'rm'), [['volume', 'rm', '-f', 'stackquest-ab12-workspace']]);
  await assert.rejects(f.docker.remove('../x'), /Invalid session/);
});

test('warns when memory is low', async () => {
  const f = fake((a) => (a[0] === 'info' ? ok('1500000000') : null));
  const { ok: fine, problems } = await f.docker.preflight();
  assert.equal(fine, true);
  assert.match(problems.join(' '), /memory/);
});

test('without Docker nothing can start', async () => {
  const f = fake((a) => (a[0] === 'info' ? bad('Cannot connect to the Docker daemon') : null));
  const { ok: fine, problems } = await f.docker.preflight();
  assert.equal(fine, false);
  assert.match(problems[0], /Docker/);
});

test('exec stops at the limit and keeps the output', async () => {
  const f = fake((a) => (a[0] === 'exec' ? { code: 124, stdout: Buffer.from('something'), stderr: '' } : null));
  const r = await f.docker.exec('ab12', 'mvn test', 180_000);
  assert.deepEqual(r, { code: 124, output: 'something', timedOut: true });
  assert.ok(f.calls[0].includes('timeout') && f.calls[0].includes('180'));
});

test('written files carry the current date so that Maven recompiles them', async () => {
  const f = fake(() => null);
  const dir = path.resolve(import.meta.dirname);
  await f.docker.writeFiles('ab12', dir, ['docker.test.js']);
  await f.docker.writeWorkspace('ab12', path.join(dir, '../bin'), 'img');
  const extract = f.calls.filter((a) => a.join(' ').includes('-C /workspace'));
  assert.equal(extract.length, 2);
  for (const a of extract) assert.match(a.join(' '), /-C \/workspace -xmf -/);
});

test('the session network is internal and the launcher knows its own address there', async () => {
  const f = fake((a) => noNetwork(a) ?? (a[0] === 'inspect' ? ok('10.0.0.2\n') : null));
  const docker = createDocker({ run: f.run, repoRoot: '/', selfId: 'me', network: 'net' });
  assert.equal(docker.insideAddress(), null);
  await docker.ensureNetwork();
  assert.ok(f.calls.find((a) => a[1] === 'create').includes('--internal'));
  assert.equal(docker.insideAddress(), '10.0.0.2');
});

test('links dependencies of the image and resolves service names to the session', async () => {
  const f = fake(() => null);
  await f.docker.writeWorkspace('ab12', path.resolve(import.meta.dirname), 'img', { 'frontend/node_modules': '/opt/m/node_modules' });
  assert.deepEqual(f.calls[0].slice(-3), ['sh', 'frontend/node_modules', '/opt/m/node_modules']);
  await f.docker.startWorkbench('ab12', { image: 'img', env: {}, token: 't', memory: '3g', hosts: ['backend'] });
  assert.ok(f.calls[1].join(' ').includes('--add-host backend:127.0.0.1'));
});

test('the state of the application is not trusted', async () => {
  const answer = (text) => fake((a) => (a[0] === 'exec' ? ok(text) : null)).docker.appStatus('ab12');
  assert.equal(await answer(''), null);
  assert.equal(await answer('{"state":"<b>"}'), null);
  assert.deepEqual(await answer('{"state":"ready","generation":2,"extra":1,"processes":[{"name":"a","state":"ready","log":"x","y":1}]}'),
    { state: 'ready', generation: 2, processes: [{ name: 'a', state: 'ready', log: 'x' }] });
});
