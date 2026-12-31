import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { hostname } from 'node:os';
import path from 'node:path';
import { loadCatalog } from './catalog.js';
import { createDocker } from './docker.js';
import { createHistory, createInterviews } from './interview.js';
import { proxyRequest, proxyUpgrade } from './proxy.js';
import { createSessions } from './sessions.js';

const PUBLIC = path.resolve(import.meta.dirname, '../public');
const ASSETS = { 'app.css': 'text/css', 'menu.js': 'text/javascript', 'play.js': 'text/javascript', 'interview.js': 'text/javascript', 'interview-menu.js': 'text/javascript', 'review.js': 'text/javascript' };
const ACTIONS = {
  resume: (s, id) => s.resume(id), test: (s, id) => s.test(id), hint: (s, id) => s.hint(id), 'give-up': (s, id) => s.giveUp(id),
  'show-step': (s, id, b) => s.showStep(id, b.step), 'apply-step': (s, id, b) => s.applyStep(id, b.step), 'restore-mine': (s, id) => s.restoreMine(id),
  save: (s, id) => s.save(id), reset: (s, id) => s.reset(id), finish: (s, id) => s.finish(id), app: (s, id) => s.app(id),
  'review-comment': (s, id, b) => s.reviewComment(id, b), 'review-delete': (s, id, b) => s.reviewDelete(id, b), 'review-send': (s, id) => s.reviewSend(id),
};
const INTERVIEW = {
  begin: (i, id) => i.begin(id), submit: (i, id) => i.submit(id), retry: (i, id) => i.retry(id), end: (i, id) => i.end(id),
  answer: (i, id, b) => i.answer(id, b.question), report: (i, id) => i.report(id), save: (i, id) => i.save(id), finish: (i, id) => i.finish(id),
};
/** Inside Docker the extension of the editor calls the launcher by this name. */
const INTERNAL_HOST = 'launcher:17300';

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) throw Object.assign(new Error('Request too large'), { code: 413 });
  }
  try { return body ? JSON.parse(body) : {}; } catch { throw Object.assign(new Error('Invalid JSON'), { code: 400 }); }
}

/**
 * Three hosts, and nothing in common between them:
 * - localhost and 127.0.0.1 are the launcher: menu, API and editor.
 * - <token>.localhost is the application of one session, which is code of the learner. It only reaches that application.
 * - launcher:17300 is the internal channel of the editor extension.
 */
export function createServer({ sessions, interviews, repoRoot, port, insideAddress = () => null, targetFor = (id, inner = 8080) => ({ host: `stackquest-${id}-work`, port: inner }) }) {
  const secret = randomBytes(24).toString('hex');
  // Browsers share cookies between the ports of localhost: with the port in the name, two launchers do not log each other out.
  const cookie = new RegExp(`(?:^|;\\s*)stackquest-${port}=([a-f0-9]+)`, 'g');
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const apps = `http://*.localhost:${port}`;
  const pageCsp = `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ${apps}; frame-src 'self' ${apps}; frame-ancestors 'none'`;
  const frameAncestors = [...hosts].map((h) => `http://${h}`).join(' ');
  const send = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

  const ownOrigin = (req) => /^http:\/\/(.+)$/.exec(req.headers.origin ?? '')?.[1];
  /** Anything that changes something has to say where it comes from: SameSite is not enough, because *.localhost may count as the same site. */
  const sameOrigin = (req) => hosts.has(req.headers.host) && (req.headers.origin === undefined ? ['GET', 'HEAD'].includes(req.method) : hosts.has(ownOrigin(req)));
  const fromElsewhere = (req) => ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']);
  const hasCookie = (req) => [...(req.headers.cookie ?? '').matchAll(cookie)]
    .some(([, value]) => value.length === secret.length && timingSafeEqual(Buffer.from(value), Buffer.from(secret)));
  /** Connections that arrive through the network of the sessions can only use the internal channel. */
  const fromSession = (req) => insideAddress() !== null && req.socket.localAddress?.replace(/^::ffff:/, '') === insideAddress();
  /** Token of the application if the host is one, valid or not. */
  function appToken(req) {
    const [name, ...rest] = (req.headers.host ?? '').split('.');
    return rest.join('.') === `localhost:${port}` ? name : null;
  }
  function appTarget(req) {
    const app = /^[a-f0-9]{32}$/.test(appToken(req)) && req.url.startsWith('/') ? sessions.appTarget(appToken(req)) : null;
    return app && { ...targetFor(app.id, app.port), path: req.url, frameAncestors };
  }
  /** The editor could also forward ports, and would show the application on the address of the launcher. */
  function editTarget(url) {
    const m = /^\/edit\/([a-f0-9]+)(\/.*)$/.exec(url);
    return m && !/^\/+(abs)?proxy(\/|$)/i.test(m[2]) && { id: m[1], ...targetFor(m[1]), path: m[2] };
  }

  async function handle(req, res) {
    if (appToken(req) !== null && !fromSession(req)) {
      const app = appTarget(req);
      return app ? proxyRequest(req, res, app) : send(res, 404, { error: 'This application is not running' });
    }
    const url = new URL(req.url, 'http://localhost');
    if (req.headers.host === INTERNAL_HOST && url.pathname.startsWith('/internal/')) {
      const token = req.headers['x-stackquest-token'];
      if (!token) return send(res, 403, { error: 'Missing token' });
      if (url.pathname === '/internal/state') return send(res, 200, await sessions.internalState(token));
      if (url.pathname === '/internal/saved') return send(res, 200, sessions.internalSaved(token, Number(url.searchParams.get('seq'))));
      if (url.pathname === '/internal/file') {
        return send(res, 200, { text: await sessions.internalFile(token, Number(url.searchParams.get('step')), url.searchParams.get('path')) });
      }
      return send(res, 404, { error: 'Not found' });
    }
    if (fromSession(req) || !sameOrigin(req)) return send(res, 403, { error: 'Origin not allowed' });

    if (req.method === 'GET' && (url.pathname === '/' || /^\/play\/[a-f0-9]+$/.test(url.pathname))) {
      const page = await readFile(path.join(PUBLIC, url.pathname === '/' ? 'index.html' : 'play.html'));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': pageCsp,
        'set-cookie': `stackquest-${port}=${secret}; Path=/; HttpOnly; SameSite=Strict` });
      return res.end(page);
    }
    const asset = url.pathname.slice(1);
    if (Object.hasOwn(ASSETS, asset)) {
      const body = await readFile(path.join(PUBLIC, asset));
      res.writeHead(200, { 'content-type': `${ASSETS[asset]}; charset=utf-8`, 'cache-control': 'no-cache' });
      return res.end(body);
    }
    if (fromElsewhere(req)) return send(res, 403, { error: 'Origin not allowed' });
    if (!hasCookie(req)) return send(res, 403, { error: 'Open StackQuest from its home page' });

    const target = editTarget(req.url);
    if (target && !interviews.mayEdit(target.id)) return send(res, 403, { error: 'This exercise is already submitted' });
    if (target) return proxyRequest(req, res, target);

    if (url.pathname === '/api/catalog') return send(res, 200, await loadCatalog(repoRoot));
    if (url.pathname === '/api/sessions') {
      if (req.method === 'POST') { 
        const { exercise, variant } = await readJson(req);
        interviews.checkFree();
        return send(res, 201, await sessions.start({ exercise, variant }));
      }
      return send(res, 200, await sessions.list());
    }
    if (url.pathname === '/api/interviews') {
      if (req.method === 'POST') return send(res, 201, await interviews.create(await readJson(req)));
      return send(res, 200, { profiles: await interviews.options(), open: await interviews.list() });
    }
    const [, interview, step] = /^\/api\/interviews\/([a-f0-9]+)\/([a-z]+)$/.exec(url.pathname) ?? [];
    if (interview && Object.hasOwn(INTERVIEW, step) && req.method === 'POST') return send(res, 200, await INTERVIEW[step](interviews, interview, await readJson(req)));

    const m = /^\/api\/sessions\/([a-f0-9]+)(?:\/([a-z-]+))?$/.exec(url.pathname);
    const known = m && Object.hasOwn(ACTIONS, m[2] ?? '') && req.method === 'POST';
    if (m && interviews.owns(m[1])) {
      if (!m[2] && req.method === 'GET') return send(res, 200, await interviews.sessionView(m[1]));
      if (known) return send(res, 200, await interviews.act(m[2], m[1], await readJson(req)));
    }
    if (known && m[2] === 'resume') interviews.checkFree();
    if (m && !m[2] && req.method === 'GET') { await sessions.touch(m[1]); return send(res, 200, await sessions.get(m[1])); }
    if (known) return send(res, 200, await ACTIONS[m[2]](sessions, m[1], await readJson(req)));
    return send(res, 404, { error: 'Not found' });
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (typeof e.code !== 'number') console.error(e);
      if (res.headersSent) res.destroy();
      else send(res, typeof e.code === 'number' ? e.code : /does not exist|web version/.test(e.message) ? 404 : 500, { error: e.message });
    });
  });
  server.on('upgrade', (req, socket, head) => {
    const refuse = () => socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    if (fromSession(req)) return refuse();
    if (appToken(req) !== null) {
      const app = appTarget(req);
      return app && ownOrigin(req) === req.headers.host ? proxyUpgrade(req, socket, head, app) : refuse();
    }
    const target = editTarget(req.url);
    if (!target || !req.headers.origin || !sameOrigin(req) || !hasCookie(req) || !interviews.mayEdit(target.id)) return refuse();
    interviews.track(target.id, socket);
    return proxyUpgrade(req, socket, head, target);
  });
  return server;
}

if (process.argv[1] === import.meta.filename) {
  const repoRoot = process.env.STACKQUEST_REPO ?? '/repo';
  const port = Number(process.env.STACKQUEST_PORT ?? 17300);
  const docker = createDocker({ repoRoot, selfId: hostname(), network: process.env.STACKQUEST_NETWORK, registry: process.env.STACKQUEST_REGISTRY });
  const attemptsDir = process.env.STACKQUEST_ATTEMPTS ?? '/attempts';
  // The published image brings its exercises, so the owner of the attempts is known by their folder and not by the clone.
  const published = process.env.STACKQUEST_PUBLISHED === '1';
  const stateDir = process.env.STACKQUEST_STATE ?? '/state';
  const history = createHistory(stateDir);
  await history.load();
  const sessions = createSessions({ docker, repoRoot, stateDir, attemptsDir, onDone: history.mark,
    attemptsFolder: published ? await docker.attemptsFolder(attemptsDir) : 'attempts', ownerOf: published ? attemptsDir : repoRoot });
  await sessions.init();
  // Editors that were already open need the launcher on their network.
  await docker.ensureNetwork().catch((e) => console.error(e.message));
  const interviews = createInterviews({ sessions, history, repoRoot, stateDir });
  await interviews.init();
  // The clock of an interview does not need the page.
  setInterval(interviews.tick, 1000).unref();
  const server = createServer({ sessions, interviews, repoRoot, port, insideAddress: docker.insideAddress });
  server.listen(17300, () => console.log(`\n  StackQuest is ready. Open http://localhost:${port} in your browser.\n`));
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, async () => { server.close(); await interviews.shutdown().catch(() => {}); await sessions.shutdown().catch(() => {}); process.exit(0); });
  }
}
