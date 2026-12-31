import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { hostname } from 'node:os';
import path from 'node:path';
import { loadCatalog } from './catalog.js';
import { createDocker } from './docker.js';
import { proxyRequest, proxyUpgrade } from './proxy.js';
import { createSessions } from './sessions.js';

const PUBLIC = path.resolve(import.meta.dirname, '../public');
const ASSETS = { 'app.css': 'text/css', 'menu.js': 'text/javascript', 'play.js': 'text/javascript' };
const ACTIONS = {
  resume: (s, id) => s.resume(id), test: (s, id) => s.test(id), hint: (s, id) => s.hint(id), 'give-up': (s, id) => s.giveUp(id),
  'show-step': (s, id, b) => s.showStep(id, b.step), 'apply-step': (s, id, b) => s.applyStep(id, b.step), 'restore-mine': (s, id) => s.restoreMine(id),
  save: (s, id) => s.save(id), reset: (s, id) => s.reset(id), finish: (s, id) => s.finish(id),
};
const PAGE_CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'";

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) throw Object.assign(new Error('Petición demasiado grande'), { code: 413 });
  }
  try { return body ? JSON.parse(body) : {}; } catch { throw Object.assign(new Error('JSON no válido'), { code: 400 }); }
}

export function createServer({ sessions, repoRoot, port, targetFor = (id) => ({ host: `stackquest-${id}-work`, port: 8080 }) }) {
  const secret = randomBytes(24).toString('hex');
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const send = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

  const sameOrigin = (req) => hosts.has(req.headers.host) && (!req.headers.origin || hosts.has(req.headers.origin.replace(/^http:\/\//, '')));
  function hasCookie(req) {
    const value = /(?:^|;\s*)stackquest=([a-f0-9]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
    return value.length === secret.length && timingSafeEqual(Buffer.from(value), Buffer.from(secret));
  }
  function editTarget(url) {
    const m = /^\/edit\/([a-f0-9]+)(\/.*)$/.exec(url);
    return m && { ...targetFor(m[1]), path: m[2] };
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/internal/')) {
      const token = req.headers['x-stackquest-token'];
      if (!token) return send(res, 403, { error: 'Falta el token' });
      if (url.pathname === '/internal/state') return send(res, 200, await sessions.internalState(token));
      if (url.pathname === '/internal/saved') return send(res, 200, sessions.internalSaved(token, Number(url.searchParams.get('seq'))));
      if (url.pathname === '/internal/file') {
        return send(res, 200, { text: await sessions.internalFile(token, Number(url.searchParams.get('step')), url.searchParams.get('path')) });
      }
      return send(res, 404, { error: 'No existe' });
    }
    if (!sameOrigin(req)) return send(res, 403, { error: 'Origen no permitido' });

    if (req.method === 'GET' && (url.pathname === '/' || /^\/play\/[a-f0-9]+$/.test(url.pathname))) {
      const page = await readFile(path.join(PUBLIC, url.pathname === '/' ? 'index.html' : 'play.html'));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': PAGE_CSP,
        'set-cookie': `stackquest=${secret}; Path=/; HttpOnly; SameSite=Strict` });
      return res.end(page);
    }
    const asset = url.pathname.slice(1);
    if (Object.hasOwn(ASSETS, asset)) {
      const body = await readFile(path.join(PUBLIC, asset));
      res.writeHead(200, { 'content-type': `${ASSETS[asset]}; charset=utf-8`, 'cache-control': 'no-cache' });
      return res.end(body);
    }
    if (!hasCookie(req)) return send(res, 403, { error: 'Abre StackQuest desde su página de inicio' });

    const target = editTarget(req.url);
    if (target) return proxyRequest(req, res, target);

    if (url.pathname === '/api/catalog') return send(res, 200, await loadCatalog(repoRoot));
    if (url.pathname === '/api/sessions') {
      if (req.method === 'POST') { const b = await readJson(req); return send(res, 201, await sessions.start(b)); }
      return send(res, 200, await sessions.list());
    }
    const m = /^\/api\/sessions\/([a-f0-9]+)(?:\/([a-z-]+))?$/.exec(url.pathname);
    if (m && !m[2] && req.method === 'GET') { await sessions.touch(m[1]); return send(res, 200, await sessions.get(m[1])); }
    if (m && Object.hasOwn(ACTIONS, m[2] ?? '') && req.method === 'POST') return send(res, 200, await ACTIONS[m[2]](sessions, m[1], await readJson(req)));
    return send(res, 404, { error: 'No existe' });
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (typeof e.code !== 'number') console.error(e);
      if (res.headersSent) res.destroy();
      else send(res, typeof e.code === 'number' ? e.code : /no existe|versión web/.test(e.message) ? 404 : 500, { error: e.message });
    });
  });
  server.on('upgrade', (req, socket, head) => {
    const target = editTarget(req.url);
    if (!target || !req.headers.origin || !sameOrigin(req) || !hasCookie(req)) return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    return proxyUpgrade(req, socket, head, target);
  });
  return server;
}

if (process.argv[1] === import.meta.filename) {
  const repoRoot = process.env.STACKQUEST_REPO ?? '/repo';
  const port = Number(process.env.STACKQUEST_PORT ?? 17300);
  const docker = createDocker({ repoRoot, selfId: hostname(), network: process.env.STACKQUEST_NETWORK });
  const sessions = createSessions({ docker, repoRoot, stateDir: process.env.STACKQUEST_STATE ?? '/state', attemptsDir: process.env.STACKQUEST_ATTEMPTS ?? '/attempts' });
  await sessions.init();
  const server = createServer({ sessions, repoRoot, port });
  server.listen(17300, () => console.log(`\n  StackQuest está listo. Abre http://localhost:${port} en tu navegador.\n`));
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, async () => { server.close(); await sessions.shutdown().catch(() => {}); process.exit(0); });
  }
}
