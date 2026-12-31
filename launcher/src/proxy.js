import http from 'node:http';
import net from 'node:net';

/** La cookie del lanzador no se reenvía al editor. */
function cleanHeaders(headers) {
  const out = { ...headers };
  if (out.cookie) {
    out.cookie = out.cookie.split(';').filter((c) => !c.trim().startsWith('stackquest=')).join(';').trim();
    if (!out.cookie) delete out.cookie;
  }
  return out;
}

export function proxyRequest(req, res, { host, port, path }) {
  const upstream = http.request({ host, port, path, method: req.method, headers: cleanHeaders(req.headers) }, (r) => {
    res.writeHead(r.statusCode, { ...r.headers, 'x-frame-options': 'SAMEORIGIN' });
    r.pipe(res);
  });
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('El editor todavía no responde');
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
}

export function proxyUpgrade(req, socket, head, { host, port, path }) {
  const upstream = net.connect(port, host, () => {
    const headers = Object.entries(cleanHeaders(req.headers)).flatMap(([k, v]) => [v].flat().map((x) => `${k}: ${x}\r\n`)).join('');
    upstream.write(`${req.method} ${path} HTTP/1.1\r\n${headers}\r\n`);
    if (head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
  socket.on('close', () => upstream.destroy());
  upstream.on('close', () => socket.destroy());
}
