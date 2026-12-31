import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createImages, explain } from '../src/images.js';
import { createMeter, layerSizes, parseRef, pullImage } from '../src/registry.js';

const ok = () => ({ code: 0, stdout: Buffer.alloc(0), stderr: '' });
const bad = (stderr) => ({ code: 1, stdout: Buffer.alloc(0), stderr });

async function repo(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'images-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const put = async (file, text) => { await mkdir(path.dirname(path.join(root, file)), { recursive: true }); await writeFile(path.join(root, file), text); };
  await put('workbench/base/Dockerfile', 'FROM debian\nCOPY workbench/base/trim.sh /tmp/\n');
  await put('workbench/base/trim.sh', 'echo 1\n');
  await put('workbench/python/Dockerfile', 'FROM workbench-base\nCOPY --chown=a:b lab/req.txt /tmp/req.txt\n');
  await put('lab/req.txt', 'pytest\n');
  return { root, put };
}
/** Docker with a list of local images; builds add to it. */
function fake(root, { have = [], registry = 'reg.io/me', pull, build = ok } = {}) {
  const calls = [];
  const local = new Set(have);
  const run = async (args, opts) => {
    calls.push(args);
    if (args[0] === 'image') return local.has(args[2]) ? ok() : bad('No such image');
    const r = build(args, opts);
    if (r.code === 0) local.add(args[args.indexOf('-t') + 1]);
    return r;
  };
  const pulls = [];
  const images = createImages({ run, repoRoot: root, registry, sizes: async () => null,
    pull: async (ref, onEvent) => { pulls.push(ref); await pull?.(ref, onEvent); local.add(ref); } });
  const notes = []; const steps = [];
  return { images, calls, pulls, notes, steps, report: { note: (n) => notes.push(n), progress: (p) => steps.push(p) }, builds: () => calls.filter((a) => a[0] === 'build') };
}
const notFound = async () => { throw new Error('failed to resolve reference "x": x: not found'); };

test('the tag changes with every input, also those of the base, and not with the line endings', async (t) => {
  const { root, put } = await repo(t);
  const { images } = fake(root);
  const tag = async () => (await images.describe('python')).hash;
  const first = await tag();
  await put('lab/req.txt', 'pytest\r\n');
  assert.equal(await tag(), first);
  await put('lab/req.txt', 'pytest==1\n');
  const second = await tag();
  assert.notEqual(second, first);
  await put('workbench/base/trim.sh', 'echo 2\n');
  assert.notEqual(await tag(), second);
});

test('uses the image of this computer without asking anyone', async (t) => {
  const { root } = await repo(t);
  const { own, published } = await fake(root).images.describe('python');
  for (const ref of [own, published]) {
    const f = fake(root, { have: [ref] });
    assert.equal(await f.images.workbench('python', f.report), ref);
    assert.deepEqual([f.pulls.length, f.builds().length], [0, 0]);
  }
});

test('downloads only the image of the language, with bytes on the screen', async (t) => {
  const { root } = await repo(t);
  const f = fake(root, { pull: async (_, on) => { on({ id: 'aaaaaaaaaaaa', status: 'Downloading', progressDetail: { current: 5, total: 10 } }); } });
  const name = await f.images.workbench('python', f.report);
  assert.match(name, /^reg\.io\/me\/stackquest-workbench:python-[a-f0-9]{12}$/);
  assert.deepEqual(f.pulls, [name]);
  assert.equal(f.builds().length, 0);
  assert.deepEqual(f.steps[1], { label: 'Downloading the tools for Python', unit: 'bytes', done: 5, total: 10 });
  assert.equal(f.steps.at(-1), null);
});

test('if it is not published, builds it on top of its base', async (t) => {
  const { root } = await repo(t);
  const f = fake(root, { pull: notFound, build: (args, { onLine }) => { onLine('#7 [2/9] RUN x'); return ok(); } });
  const { own, bases } = await f.images.describe('python');
  assert.equal(await f.images.workbench('python', f.report), own);
  const [base, python] = f.builds();
  assert.ok(base.includes(bases[0].own));
  assert.ok(python.includes(`workbench-base=docker-image://${bases[0].own}`));
  assert.match(f.notes[0], /not published yet/);
  assert.ok(f.steps.some((s) => s?.unit === 'steps' && s.done === 2 && s.total === 9));
});

test('without a registry it never downloads', async (t) => {
  const { root } = await repo(t);
  const f = fake(root, { registry: '' });
  await f.images.workbench('python', f.report);
  assert.equal(f.pulls.length, 0);
  assert.equal(f.builds().length, 2);
});

test('without disk space it does not try to build', async (t) => {
  const { root } = await repo(t);
  const f = fake(root, { pull: async () => { throw new Error('write /var/lib/x: no space left on device'); } });
  await assert.rejects(f.images.workbench('python', f.report), /no disk space left/);
  assert.equal(f.builds().length, 0);
  assert.equal(f.steps.at(-1), null);
});

test('without a connection it says so, for tools and for databases', async (t) => {
  const { root } = await repo(t);
  const lookup = 'dial tcp: lookup reg.io: no such host';
  const f = fake(root, { pull: async () => { throw new Error(lookup); }, build: () => bad(`#5 ERROR: ${lookup}`) });
  await assert.rejects(f.images.workbench('python', f.report), /Check your internet connection/);
  await assert.rejects(f.images.service('postgres:17-alpine', f.report), /Check your internet connection/);
});

test('each error of Docker says what to do', () => {
  assert.equal(explain('Cannot connect to the Docker daemon at unix:///x').cause, 'docker');
  assert.equal(explain('connect ENOENT /var/run/docker.sock').cause, 'docker');
  assert.equal(explain('toomanyrequests: You have reached your pull rate limit').cause, 'limit');
  assert.equal(explain('failed to do request: Head "https://ghcr.io": dial tcp 1.1.1.1:443: i/o timeout').cause, 'offline');
  assert.equal(explain('denied').cause, 'missing');
  assert.equal(explain('ERROR: "/lab/x": not found', { building: true }).text, 'ERROR: "/lab/x": not found');
});

test('adds up the layers and leaves out the ones already here', () => {
  const m = createMeter(new Map([['aaaaaaaaaaaa', 100], ['bbbbbbbbbbbb', 50], ['cccccccccccc', 7]]));
  m.add({ id: 'cccccccccccc', status: 'Already exists' });
  m.add({ id: 'aaaaaaaaaaaa', status: 'Downloading', progressDetail: { current: 40, total: 100 } });
  m.add({ id: '3.13-slim', status: 'Pulling from library/python' });
  assert.deepEqual(m.read(), { done: 40, total: 150 });
  m.add({ id: 'aaaaaaaaaaaa', status: 'Download complete' });
  m.add({ id: 'bbbbbbbbbbbb', status: 'Pull complete' });
  assert.deepEqual(m.read(), { done: 150, total: 150 });
});

test('understands the names of images', () => {
  assert.deepEqual(parseRef('ghcr.io/me/x:1'), { host: 'ghcr.io', name: 'me/x', tag: '1' });
  assert.deepEqual(parseRef('localhost:5000/x'), { host: 'localhost:5000', name: 'x', tag: 'latest' });
  assert.deepEqual(parseRef('mysql:8.4'), { host: 'registry-1.docker.io', name: 'library/mysql', tag: '8.4' });
});

test('asks for the sizes with an anonymous token and for this architecture', async () => {
  const answer = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers });
  const get = async (url, { headers } = {}) => {
    if (url.startsWith('https://auth/t?')) { assert.match(url, /scope=repo/); return answer({ token: 'T' }); }
    if (headers.authorization !== 'Bearer T') return answer({}, 401, { 'www-authenticate': 'Bearer realm="https://auth/t",service="s",scope="repo:x:pull"' });
    if (url.endsWith('/1')) return answer({ manifests: [{ digest: 'sha256:amd', platform: { os: 'linux', architecture: 'amd64' } }, { digest: 'sha256:arm', platform: { os: 'linux', architecture: 'arm64' } }] });
    assert.ok(url.endsWith('/sha256:arm'));
    return answer({ layers: [{ digest: `sha256:${'a'.repeat(64)}`, size: 9 }] });
  };
  assert.deepEqual([...await layerSizes('ghcr.io/me/x:1', 'arm64', get)], [['aaaaaaaaaaaa', 9]]);
  assert.equal(await layerSizes('ghcr.io/me/x:1', 'arm64', async () => { throw new Error('offline'); }), null);
});

test('an error in the middle of a download is an error', async (t) => {
  const lines = ['{"id":"aaaaaaaaaaaa","status":"Downloading"}', '{"errorDetail":{"message":"boom"},"error":"boom"}'];
  const server = http.createServer((req, res) => res.end(`${req.url.includes('bad') ? lines.join('\r\n') : lines[0]}\r\n`));
  const socket = process.platform === 'win32' ? `\\\\.\\pipe\\stackquest-${process.pid}` : path.join(await mkdtemp(path.join(tmpdir(), 'sock-')), 's');
  await new Promise((r) => server.listen(socket, r));
  t.after(() => server.close());
  const events = [];
  await pullImage('good:1', (e) => events.push(e.status), socket);
  assert.deepEqual(events, ['Downloading']);
  await assert.rejects(pullImage('bad:1', () => {}, socket), /boom/);
});
