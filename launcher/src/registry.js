import { request } from 'node:http';

const HUB = 'registry-1.docker.io';
const INDEX = ['application/vnd.oci.image.index.v1+json', 'application/vnd.docker.distribution.manifest.list.v2+json'];
const MANIFEST = ['application/vnd.oci.image.manifest.v1+json', 'application/vnd.docker.distribution.manifest.v2+json'];

/** Splits "ghcr.io/owner/name:tag" the way Docker does: without a server, it is Docker Hub. */
export function parseRef(ref) {
  const [, name, tag = 'latest'] = /^(.+?)(?::([^:/]+))?$/.exec(ref);
  const [first, ...rest] = name.split('/');
  if (rest.length && /[.:]|^localhost$/.test(first)) return { host: first, name: rest.join('/'), tag };
  return { host: HUB, name: rest.length ? name : `library/${name}`, tag };
}

/** Compressed size of each layer, by the short id that Docker shows, or null: the download works without it, only the bar is less exact. */
export async function layerSizes(ref, arch = process.arch === 'x64' ? 'amd64' : process.arch, get = fetch) {
  const { host, name, tag } = parseRef(ref);
  const root = `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https'}://${host}/v2/${name}/manifests/`;
  const headers = { accept: [...INDEX, ...MANIFEST].join(', ') };
  const ask = (reference) => get(root + reference, { headers, signal: AbortSignal.timeout(5000) });
  try {
    let res = await ask(tag);
    if (res.status === 401) {
      const { realm, ...query } = Object.fromEntries([...(res.headers.get('www-authenticate') ?? '').matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
      const { token, access_token: other } = await (await get(`${realm}?${new URLSearchParams(query)}`, { signal: AbortSignal.timeout(5000) })).json();
      headers.authorization = `Bearer ${token ?? other}`;
      res = await ask(tag);
    }
    let manifest = await res.json();
    if (manifest.manifests) manifest = await (await ask(manifest.manifests.find((m) => m.platform?.os === 'linux' && m.platform.architecture === arch).digest)).json();
    return new Map(manifest.layers.map((l) => [l.digest.replace('sha256:', '').slice(0, 12), l.size]));
  } catch { return null; }
}

/** Adds up the events of a download. Docker reports each layer on its own. */
export function createMeter(sizes) {
  const layers = new Map([...(sizes ?? [])].map(([id, total]) => [id, { total, done: 0 }]));
  return {
    add({ id, status, progressDetail: detail }) {
      if (!/^[a-f0-9]{12}$/.test(id ?? '')) return;
      if (/^Already exists/.test(status)) { layers.delete(id); return; }
      const layer = layers.get(id) ?? { total: 0, done: 0 };
      if (/^Downloading/.test(status) && detail?.current) {
        layer.done = detail.current;
        layer.total = detail.total || Math.max(layer.total, layer.done);
      } else if (/^(Download complete|Verifying|Extracting|Pull complete)/.test(status)) layer.done = layer.total;
      layers.set(id, layer);
    },
    read() {
      const all = [...layers.values()];
      return { done: all.reduce((n, l) => n + l.done, 0), total: all.reduce((n, l) => n + l.total, 0) };
    },
  };
}

/** Downloads an image through the API of Docker, which gives bytes; the `docker pull` command only gives them on a terminal. */
export function pullImage(ref, onEvent = () => {}, socketPath = '/var/run/docker.sock') {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath, method: 'POST', path: `/images/create?fromImage=${encodeURIComponent(ref)}` }, (res) => {
      let rest = '';
      let error = null;
      const line = (text) => {
        if (!text.trim()) return;
        const event = JSON.parse(text);
        error = event.error ?? (res.statusCode >= 400 ? event.message : null) ?? error;
        if (!error) onEvent(event);
      };
      res.setEncoding('utf8');
      res.on('data', (d) => {
        const lines = (rest + d).split('\n');
        rest = lines.pop();
        try { lines.forEach(line); } catch (e) { req.destroy(e); }
      });
      res.on('error', reject);
      res.on('end', () => {
        try { line(rest); } catch (e) { reject(e); return; }
        if (error || res.statusCode >= 400) reject(new Error(error ?? `Docker answered ${res.statusCode}`)); else resolve();
      });
    });
    req.on('error', reject);
    req.end();
  });
}
