import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PROGRAM = path.resolve(import.meta.dirname, '../../workbench/common/app/stackquest-app');
const freePort = () => new Promise((resolve) => { const s = http.createServer().listen(0, () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
const SERVER = 'require("node:http").createServer((q, r) => r.end(require("node:fs").readFileSync("src/text", "utf8"))).listen(process.env.PORT)';
const get = async (port) => (await fetch(`http://127.0.0.1:${port}/`)).text();

async function launch(t, extra) {
  const root = await mkdtemp(path.join(tmpdir(), 'sq-app-'));
  await mkdir(path.join(root, 'api/src'), { recursive: true });
  await writeFile(path.join(root, 'api/src/text'), 'one');
  await writeFile(path.join(root, 'api/main.js'), SERVER);
  const [port, statusPort] = [await freePort(), await freePort()];
  const app = { port, processes: [{ name: 'api', in: 'api', run: 'node main.js', env: { PORT: String(port) }, ready: `http://127.0.0.1:${port}/`, ...extra }] };
  const start = () => spawn(process.execPath, [PROGRAM, JSON.stringify(app)], { env: { ...process.env, STACKQUEST_WORKSPACE: root, STACKQUEST_STATUS_PORT: String(statusPort) } });
  const child = start();
  t.after(() => new Promise((r) => { child.on('exit', r); if (child.exitCode !== null || child.signalCode) r(); child.kill('SIGTERM'); }));
  const status = async () => (await fetch(`http://127.0.0.1:${statusPort}/status`)).json();
  const until = async (check) => {
    for (let i = 0; i < 100; i += 1) {
      const s = await status().catch(() => null);
      if (s && check(s)) return s;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out: ${JSON.stringify(await status().catch(String))}`);
  };
  return { root, port, child, start, status, until, write: (f, s) => writeFile(path.join(root, 'api', f), s) };
}

test('a change in a watched file refreshes the view without restarting', async (t) => {
  const a = await launch(t, { watch: ['src'] });
  const { generation } = await a.until((s) => s.state === 'ready');
  await a.write('src/text', 'two!');
  await a.until((s) => s.generation > generation);
  assert.equal(await get(a.port), 'two!');
});

test('a process that needs it is restarted, and recovers after broken code', async (t) => {
  const a = await launch(t, { watch: ['main.js'], restart: true });
  const { generation } = await a.until((s) => s.state === 'ready');
  await a.write('main.js', 'throw new Error("does not compile")');
  const broken = await a.until((s) => s.state === 'failed');
  assert.match(broken.processes[0].log, /does not compile/);
  await a.write('main.js', SERVER.replace('r.end(', 'r.end("new " + '));
  await a.until((s) => s.state === 'ready' && s.generation > generation);
  assert.equal(await get(a.port), 'new one');
});

test('a second copy leaves without touching the first', async (t) => {
  const a = await launch(t, {});
  await a.until((s) => s.state === 'ready');
  const code = await new Promise((r) => { a.start().on('exit', r); });
  assert.equal(code, 0);
  assert.equal(await get(a.port), 'one');
});

test('stopping it stops the application too', async (t) => {
  const a = await launch(t, {});
  await a.until((s) => s.state === 'ready');
  a.child.kill('SIGTERM');
  await new Promise((r) => { a.child.on('exit', r); });
  await assert.rejects(get(a.port));
});

test('stopping it in the middle of a restart leaves nothing on the port', async (t) => {
  const a = await launch(t, { watch: ['src'], restart: true });
  await a.write('main.js', `process.on("SIGTERM", () => setTimeout(() => process.exit(0), 1500)); ${SERVER}`);
  await a.until((s) => s.state === 'ready');
  await a.write('src/text', 'two!');
  await a.until((s) => s.state === 'starting');
  a.child.kill('SIGTERM');
  await new Promise((r) => { a.child.on('exit', r); });
  await assert.rejects(get(a.port), 'the old process is gone when the program leaves');
  await new Promise((r) => setTimeout(r, 1000));
  await assert.rejects(get(a.port), 'and no new one starts');
});
