import http from 'node:http';

/** The launcher cookie is never forwarded. */
function cleanHeaders(headers) {
  const out = { ...headers };
  if (out.cookie) {
    out.cookie = out.cookie.split(';').filter((c) => !c.trim().startsWith('stackquest=')).join(';').trim();
    if (!out.cookie) delete out.cookie;
  }
  return out;
}

/** A cookie of the application stays on its own host: without Domain it cannot reach the launcher. */
const hostOnly = (cookies) => [cookies].flat().map((c) => c.split(';').filter((part, i) => i === 0 || !/^\s*domain\s*(=|$)/i.test(part)).join(';'));

function appHeaders(headers, frameAncestors) {
  const out = { ...headers };
  if (out['set-cookie']) out['set-cookie'] = hostOnly(out['set-cookie']);
  delete out['x-frame-options'];
  out['content-security-policy'] = [out['content-security-policy'] ?? []].flat().concat(`frame-ancestors ${frameAncestors}`);
  return out;
}

export function proxyRequest(req, res, { host, port, path, frameAncestors }) {
  const upstream = http.request({ host, port, path, method: req.method, headers: cleanHeaders(req.headers) }, (r) => {
    res.writeHead(r.statusCode, frameAncestors ? appHeaders(r.headers, frameAncestors) : { ...r.headers, 'x-frame-options': 'SAMEORIGIN' });
    r.pipe(res);
  });
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(frameAncestors ? 'The application is not responding' : 'The editor is not responding yet');
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
}

export function proxyUpgrade(req, socket, head, { host, port, path }) {
  const upstream = http.request({ host, port, path, method: req.method, headers: cleanHeaders(req.headers) });
  const answer = (r) => {
    const headers = Object.entries({ ...r.headers, ...(r.headers['set-cookie'] && { 'set-cookie': hostOnly(r.headers['set-cookie']) }) });
    socket.write(`HTTP/1.1 ${r.statusCode} ${r.statusMessage}\r\n${headers.flatMap(([k, v]) => [v].flat().map((x) => `${k}: ${x}\r\n`)).join('')}\r\n`);
  };
  upstream.on('upgrade', (r, inner, first) => {
    answer(r);
    if (first.length) socket.write(first);
    if (head.length) inner.write(head);
    inner.pipe(socket);
    socket.pipe(inner);
    inner.on('error', () => socket.destroy());
    inner.on('close', () => socket.destroy());
    socket.on('close', () => inner.destroy());
  });
  upstream.on('response', (r) => { r.resume(); socket.end(`HTTP/1.1 ${r.statusCode} ${r.statusMessage}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
  upstream.end();
}
