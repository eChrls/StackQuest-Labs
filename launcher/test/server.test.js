import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createServer } from '../src/server.js';

const calls = [];
const sessions = {
  start: async (b) => ({ id: 'abcd', ...b }), list: async () => [], touch: async () => {}, get: async (id) => ({ id }),
  hint: async (id) => { calls.push(['hint', id]); return { id }; }, showStep: async (id, n) => { calls.push(['show', id, n]); return { id }; },
  internalState: async (t) => { if (t !== 'good') throw Object.assign(new Error('Invalid token'), { code: 403 }); return { hints: [] }; },
};
let server; let editor; let port; let cookie;
const request = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ port, path: p, method, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
  });
  req.on('error', reject); req.end(body);
});
const auth = (extra) => ({ cookie, ...extra });

before(async () => {
  editor = http.createServer((q, r) => { r.setHeader('x-path', q.url); r.end(q.headers.cookie ?? 'no cookie'); });
  editor.on('upgrade', (q, s) => { s.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n'); s.pipe(s); });
  await new Promise((r) => editor.listen(0, r));
  const probe = http.createServer(); await new Promise((r) => probe.listen(0, r)); port = probe.address().port; await new Promise((r) => probe.close(r));
  server = createServer({ sessions, repoRoot: path.resolve(import.meta.dirname, '../..'), port, targetFor: () => ({ host: '127.0.0.1', port: editor.address().port }) });
  await new Promise((r) => server.listen(port, r));
  cookie = (await request('/')).headers['set-cookie'][0].split(';')[0];
});
after(() => { server.closeAllConnections(); server.close(); editor.closeAllConnections(); editor.close(); });

test('the page sets a strict cookie', async () => {
  const r = await request('/');
  assert.equal(r.status, 200);
  assert.match(r.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/);
});

test('rejects other hosts, other origins and requests without a cookie', async () => {
  assert.equal((await request('/', { headers: { host: 'evil.example' } })).status, 403);
  assert.equal((await request('/api/catalog')).status, 403);
  assert.equal((await request('/api/sessions/abcd/hint', { method: 'POST', headers: auth({ origin: 'http://evil.example' }) })).status, 403);
  assert.equal((await request(`/edit/abcd/`)).status, 403);
  assert.deepEqual(calls, []);
});

test('the API works with the cookie and the same origin', async () => {
  assert.equal(JSON.parse((await request('/api/catalog', { headers: auth() })).text).labs.length, 10);
  assert.equal((await request('/api/sessions/abcd/hint', { method: 'POST', headers: auth({ origin: `http://127.0.0.1:${port}` }) })).status, 200);
  await request('/api/sessions/abcd/show-step', { method: 'POST', headers: auth(), body: '{"step":2}' });
  assert.deepEqual(calls, [['hint', 'abcd'], ['show', 'abcd', 2]]);
  assert.equal((await request('/api/sessions/abcd/toString', { method: 'POST', headers: auth() })).status, 404);
  assert.equal((await request('/api/sessions', { method: 'POST', headers: auth(), body: '{' })).status, 400);
});

test('the internal channel requires a token', async () => {
  assert.equal((await request('/internal/state')).status, 403);
  assert.equal((await request('/internal/state', { headers: { 'x-stackquest-token': 'bad' } })).status, 403);
  assert.equal((await request('/internal/state', { headers: { host: 'launcher:17300', 'x-stackquest-token': 'good' } })).status, 200);
});

test('serves no files outside the list', async () => {
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/play/../x']) assert.notEqual((await request(p, { headers: auth() })).status, 200, p);
});

test('forwards the editor without its prefix or the launcher cookie', async () => {
  const r = await request('/edit/abcd/x/y?z=1', { headers: auth({ cookie: `${cookie}; other=1` }) });
  assert.equal(r.headers['x-path'], '/x/y?z=1');
  assert.equal(r.text, 'other=1');
});

const upgrade = (headers) => new Promise((resolve) => {
  const req = http.request({ port, path: '/edit/abcd/ws', headers: { host: `127.0.0.1:${port}`, connection: 'Upgrade', upgrade: 'websocket', ...headers } });
  req.on('upgrade', (res, socket) => { socket.on('data', (d) => { socket.destroy(); resolve(String(d)); }); socket.write('echo'); });
  req.on('response', (res) => { res.resume(); resolve(res.statusCode); });
  req.on('error', () => resolve('error')); req.end();
});
test('WebSockets only pass from the page itself', async () => {
  assert.equal(await upgrade({ cookie, origin: `http://127.0.0.1:${port}` }), 'echo');
  assert.equal(await upgrade({ cookie, origin: 'http://evil.example' }), 403);
  assert.equal(await upgrade({ origin: `http://127.0.0.1:${port}` }), 403);
});
