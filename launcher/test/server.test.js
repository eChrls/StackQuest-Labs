import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createServer } from '../src/server.js';

const calls = [];
const APP = 'a'.repeat(32);
let inside = null;
const sessions = {
  app: async (id) => { calls.push(['app', id]); return { host: `${APP}.localhost` }; },
  appTarget: (token) => (token === APP ? { id: 'abcd', port: 1 } : null),
  start: async (b) => ({ id: 'abcd', ...b }), list: async () => [], touch: async () => {}, get: async (id) => ({ id }),
  hint: async (id) => { calls.push(['hint', id]); return { id }; }, showStep: async (id, n) => { calls.push(['show', id, n]); return { id }; },
  internalState: async (t) => { if (t !== 'good') throw Object.assign(new Error('Invalid token'), { code: 403 }); return { hints: [] }; },
};
let server; let editor; let learner; let port; let cookie;
const request = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: p, method, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
  });
  req.on('error', reject); req.end(body);
});
const auth = (extra) => ({ cookie, ...extra });
const same = () => ({ origin: `http://127.0.0.1:${port}` });
const appHost = (token = APP) => `${token}.localhost:${port}`;

before(async () => {
  editor = http.createServer((q, r) => { r.setHeader('x-path', q.url); r.end(q.headers.cookie ?? 'no cookie'); });
  learner = http.createServer((q, r) => {
    r.setHeader('set-cookie', ['stackquest=x; Domain=localhost; Path=/', 'own=1; HttpOnly;domain=.localhost']);
    r.setHeader('x-frame-options', 'DENY'); r.setHeader('content-security-policy', "script-src 'self'");
    r.end(JSON.stringify({ url: q.url, host: q.headers.host, cookie: q.headers.cookie ?? null }));
  });
  learner.on('upgrade', (q, s) => { s.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSet-Cookie: stackquest=x; Domain=localhost\r\n\r\n'); s.pipe(s); });
  await new Promise((r) => learner.listen(0, r));
  editor.on('upgrade', (q, s) => { s.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n'); s.pipe(s); });
  await new Promise((r) => editor.listen(0, r));
  const probe = http.createServer(); await new Promise((r) => probe.listen(0, r)); port = probe.address().port; await new Promise((r) => probe.close(r));
  server = createServer({ sessions, repoRoot: path.resolve(import.meta.dirname, '../..'), port, insideAddress: () => inside,
    targetFor: (id, inner) => ({ host: '127.0.0.1', port: (inner ? learner : editor).address().port }) });
  await new Promise((r) => server.listen(port, r));
  cookie = (await request('/')).headers['set-cookie'][0].split(';')[0];
});
after(() => { server.closeAllConnections(); server.close(); editor.closeAllConnections(); editor.close(); learner.closeAllConnections(); learner.close(); });

test('the page sets a strict cookie', async () => {
  const r = await request('/');
  assert.equal(r.status, 200);
  assert.match(r.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/);
  assert.ok(r.headers['set-cookie'][0].startsWith(`stackquest-${port}=`), 'one cookie per port: launchers on localhost share the jar');
});

test('rejects other hosts, other origins and requests without a cookie', async () => {
  assert.equal((await request('/', { headers: { host: 'evil.example' } })).status, 403);
  assert.equal((await request('/api/catalog')).status, 403);
  assert.equal((await request('/api/sessions/abcd/hint', { method: 'POST', headers: auth({ origin: 'http://evil.example' }) })).status, 403);
  assert.equal((await request(`/edit/abcd/`)).status, 403);
  assert.deepEqual(calls, []);
});

test('the API works with the cookie and the same origin', async () => {
  assert.ok(JSON.parse((await request('/api/catalog', { headers: auth() })).text).labs.length >= 10);
  assert.equal((await request('/api/sessions/abcd/hint', { method: 'POST', headers: auth({ origin: `http://127.0.0.1:${port}` }) })).status, 200);
  await request('/api/sessions/abcd/show-step', { method: 'POST', headers: auth(same()), body: '{"step":2}' });
  assert.deepEqual(calls, [['hint', 'abcd'], ['show', 'abcd', 2]]);
  assert.equal((await request('/api/sessions/abcd/toString', { method: 'POST', headers: auth(same()) })).status, 404);
  assert.equal((await request('/api/sessions', { method: 'POST', headers: auth(same()), body: '{' })).status, 400);
});

test('the internal channel requires a token', async () => {
  assert.equal((await request('/internal/state')).status, 403);
  assert.equal((await request('/internal/state', { headers: { host: 'launcher:17300', 'x-stackquest-token': 'bad' } })).status, 403);
  assert.notEqual((await request('/internal/state', { headers: auth({ 'x-stackquest-token': 'good' }) })).status, 200, 'only by its own name');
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

test('the editor does not forward ports: the application would answer on the address of the launcher', async () => {
  for (const p of ['/edit/abcd/proxy/5173/', '/edit/abcd/absproxy/5173/', '/edit/abcd//Proxy/5173/x']) {
    assert.equal((await request(p, { headers: auth() })).status, 404, p);
    assert.equal(await upgrade({ cookie, origin: `http://127.0.0.1:${port}` }, p), 403, p);
  }
});

const upgrade = (headers, path = '/edit/abcd/ws', onHead = () => {}) => new Promise((resolve) => {
  const req = http.request({ host: '127.0.0.1', port, path, headers: { host: `127.0.0.1:${port}`, connection: 'Upgrade', upgrade: 'websocket', ...headers } });
  req.on('upgrade', (res, socket) => { onHead(res); socket.on('data', (d) => { socket.destroy(); resolve(String(d)); }); socket.write('echo'); });
  req.on('response', (res) => { res.resume(); resolve(res.statusCode); });
  req.on('error', () => resolve('error')); req.end();
});
test('WebSockets only pass from the page itself', async () => {
  assert.equal(await upgrade({ cookie, origin: `http://127.0.0.1:${port}` }), 'echo');
  assert.equal(await upgrade({ cookie, origin: 'http://evil.example' }), 403);
  assert.equal(await upgrade({ origin: `http://127.0.0.1:${port}` }), 403);
});

test('the application of a session answers only on its own host', async () => {
  const r = await request('/api/tasks?x=1', { method: 'POST', headers: { host: appHost(), origin: `http://${appHost()}`, cookie: `${cookie}; mine=1` } });
  assert.deepEqual(JSON.parse(r.text), { url: '/api/tasks?x=1', host: appHost(), cookie: 'mine=1' });
  for (const host of [appHost('b'.repeat(32)), appHost('x'), `a.${appHost()}`, `localhost.${appHost()}`, `${APP}.localhost`, `${APP}.localhost:1`, `${APP}.localhost.evil.example:${port}`, `localhost:1`, 'launcher:17300']) {
    const { status } = await request('/', { headers: { ...auth(), host } });
    assert.ok(status >= 400 && status < 500, `${host}: ${status}`);
  }
});

test('the host of the application never reaches the launcher, the editor or the internal channel', async () => {
  calls.length = 0;
  for (const p of ['/', '/play/abcd', '/play.js', '/api/catalog', '/api/sessions/abcd/hint', '/edit/abcd/x', '/internal/state']) {
    const r = await request(p, { method: p.endsWith('hint') ? 'POST' : 'GET', headers: { ...auth({ 'x-stackquest-token': 'good' }), host: appHost() } });
    assert.equal(JSON.parse(r.text).url, p, 'the learner application answers, whatever the path');
  }
  assert.deepEqual(calls, []);
});

test('the application cannot act on the launcher, not even with the cookie', async () => {
  calls.length = 0;
  const post = (headers) => request('/api/sessions/abcd/hint', { method: 'POST', headers: auth(headers) });
  assert.equal((await post({ origin: `http://${appHost()}` })).status, 403);
  assert.equal((await post({ origin: 'null' })).status, 403);
  assert.equal((await post({})).status, 403, 'a change without Origin');
  for (const site of ['same-site', 'cross-site']) {
    assert.equal((await request('/api/catalog', { headers: auth({ 'sec-fetch-site': site }) })).status, 403);
    assert.equal((await request('/edit/abcd/', { headers: auth({ 'sec-fetch-site': site }) })).status, 403);
  }
  assert.equal((await request('/api/catalog', { headers: auth({ 'sec-fetch-site': 'same-origin' }) })).status, 200);
  assert.deepEqual(calls, []);
});

test('cookies and frames of the application stay in its own host', async () => {
  const r = await request('/', { headers: { host: appHost() } });
  assert.deepEqual(r.headers['set-cookie'], ['stackquest=x; Path=/', 'own=1; HttpOnly']);
  assert.equal(r.headers['x-frame-options'], undefined);
  assert.match(r.headers['content-security-policy'], /script-src 'self'.*frame-ancestors http:\/\/127\.0\.0\.1/);
  const page = (await request('/')).headers['content-security-policy'];
  assert.match(page, /frame-ancestors 'none'/);
  assert.match(page, new RegExp(`frame-src 'self' http://\\*\\.localhost:${port}`));
});

test('the WebSocket of the application asks for its own origin and cannot open the editor', async () => {
  let head;
  assert.equal(await upgrade({ host: appHost(), origin: `http://${appHost()}` }, '/hmr', (res) => { head = res.headers; }), 'echo');
  assert.deepEqual(head['set-cookie'], ['stackquest=x']);
  assert.equal(await upgrade({ host: appHost(), origin: `http://127.0.0.1:${port}` }, '/hmr'), 403);
  assert.equal(await upgrade({ host: appHost() }, '/hmr'), 403);
  assert.equal(await upgrade({ host: appHost('b'.repeat(32)), origin: `http://${appHost('b'.repeat(32))}` }, '/hmr'), 403);
  assert.equal(await upgrade({ cookie, origin: `http://${appHost()}` }), 403, 'the editor from the application');
});

test('what comes through the network of the sessions only gets the internal channel', async () => {
  inside = '127.0.0.1';
  try {
    assert.equal((await request('/')).status, 403);
    assert.equal((await request('/api/catalog', { headers: auth() })).status, 403);
    assert.equal((await request('/', { headers: { host: appHost() } })).status, 403);
    assert.equal(await upgrade({ cookie, ...same() }), 403);
    assert.equal((await request('/internal/state', { headers: { host: 'launcher:17300', 'x-stackquest-token': 'good' } })).status, 200);
  } finally { inside = null; }
});
