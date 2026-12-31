import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createMeter, layerSizes, pullImage } from './registry.js';

const LANGUAGE = { java: 'Java', python: 'Python', node: 'Node.js', web: 'web applications', 'web-java': 'web applications with Java', devops: 'DevOps', dotnet: 'C# and .NET', jvm: 'Java', base: 'every language' };
const BASE = /^FROM workbench-([a-z-]+)/gm;
export const SILENT = { note() {}, progress() {} };

const REASONS = [
  ['disk', /no space left on device|not enough free space|disk quota exceeded/i, 'Docker has no disk space left. Free some space on this computer, or run "docker system df" to see what Docker uses, and try again.'],
  ['docker', /cannot connect to the docker daemon|docker\.sock|is the docker daemon running/i, 'Docker has stopped. Start Docker again and then StackQuest.'],
  ['limit', /toomanyrequests|rate limit/i, 'The server has limited your downloads for a while. Try again in an hour.'],
  ['offline', /no such host|i\/o timeout|dial tcp|connection re(fused|set)|network is unreachable|TLS handshake|unexpected EOF|Client\.Timeout|deadline exceeded|temporary failure|could not resolve|ENOTFOUND|EAI_AGAIN|unknown host|failed to do request/i, 'There is no connection to download what this exercise needs. Check your internet connection, VPN or proxy and try again. It is only needed the first time.'],
  ['missing', /not found|denied|unauthorized|manifest unknown/i, 'The image is not published.'],
];
/** Turns an error of Docker into its cause and what to do about it. */
export function explain(output, { building = false } = {}) {
  const [cause, , text] = REASONS.find(([name, pattern]) => !(building && name === 'missing') && pattern.test(output)) ?? [];
  return cause ? { cause, text } : { cause: 'other', text: String(output).trim().split('\n').slice(-3).join(' ') };
}

async function filesUnder(full) {
  const entries = await readdir(full, { withFileTypes: true }).catch(() => null);
  if (!entries) return [full];
  return (await Promise.all(entries.map((e) => filesUnder(path.join(full, e.name))))).flat();
}

/**
 * Work images. The tag is a hash of everything that goes in, so an image always matches the exercises of this launcher.
 * Order: the one on this computer, the published one, and building it here.
 */
export function createImages({ run, repoRoot, registry = '', pull = pullImage, sizes = layerSizes, labels = [] }) {
  const dockerfile = (image) => path.join(repoRoot, 'workbench', image, 'Dockerfile');
  const local = async (ref) => (await run(['image', 'inspect', ref])).code === 0;

  async function describe(image) {
    const source = (await readFile(dockerfile(image), 'utf8')).replace(/\r\n/g, '\n');
    const bases = await Promise.all([...new Set([...source.matchAll(BASE)].map((m) => m[1]))].map(describe));
    const copied = [...source.matchAll(/^COPY (?!.*--from=)(?:--\S+ )*(.+) \S+$/gm)].flatMap((m) => m[1].split(/\s+/));
    const files = (await Promise.all(copied.map((c) => filesUnder(path.join(repoRoot, c))))).flat().sort();
    const hash = createHash('sha256').update(source);
    for (const b of bases) hash.update(b.hash);
    for (const f of files) hash.update(path.relative(repoRoot, f).split(path.sep).join('/')).update((await readFile(f, 'latin1')).replace(/\r\n/g, '\n'));
    const tag = hash.digest('hex').slice(0, 12);
    return { image, hash: tag, bases, own: `stackquest/workbench-${image}:${tag}`, published: registry && `${registry}/stackquest-workbench:${image}-${tag}` };
  }

  async function download(ref, label, { progress }) {
    const meter = createMeter(await sizes(ref));
    let last = 0;
    progress({ label, unit: 'bytes', ...meter.read() });
    await pull(ref, (event) => {
      meter.add(event);
      if (Date.now() - last < 250) return;
      last = Date.now();
      const now = meter.read();
      progress(now.total && now.done >= now.total ? { label: 'Unpacking', unit: null } : { label, unit: 'bytes', ...now });
    });
  }

  async function build(d, report) {
    const contexts = [];
    for (const b of d.bases) contexts.push('--build-context', `workbench-${b.image}=docker-image://${await obtain(b, report)}`);
    const label = `Building the tools for ${LANGUAGE[d.image] ?? d.image} on this computer`;
    report.progress({ label, unit: null });
    const r = await run(['build', '--progress', 'plain', ...labels, ...contexts, '-t', d.own, '-f', dockerfile(d.image), repoRoot], {
      onLine(line) {
        const [, done, total] = /^#\d+ \[(?:\S+ +)?(\d+)\/(\d+)\]/.exec(line) ?? [];
        if (total) report.progress({ label, unit: 'steps', done: Number(done), total: Number(total) });
        report.note(line);
      },
    });
    if (r.code !== 0) throw new Error(explain(r.stderr, { building: true }).text);
    return d.own;
  }

  async function obtain(d, report) {
    for (const ref of [d.own, d.published]) if (ref && await local(ref)) return ref;
    if (d.published) {
      try {
        await download(d.published, `Downloading the tools for ${LANGUAGE[d.image] ?? d.image}`, report);
        return d.published;
      } catch (e) {
        const { cause, text } = explain(e.message);
        if (cause === 'disk' || cause === 'docker') throw new Error(text);
        report.note(cause === 'missing' ? 'These tools are not published yet: building them here. It takes several minutes.' : `The download failed, so the tools are built here. ${text}`);
      }
    }
    return build(d, report);
  }

  const clear = (report, work) => work.finally(() => report.progress(null));
  return {
    describe,
    /** Leaves a work image ready and returns its name. */
    workbench: (image, report = SILENT) => clear(report, describe(image).then((d) => obtain(d, report))),
    /** Same for a database or another service of an exercise. */
    service: (ref, report = SILENT) => clear(report, (async () => {
      if (await local(ref)) return;
      await download(ref, `Downloading ${ref.split('/').pop().split(':')[0]}`, report).catch((e) => { throw new Error(explain(e.message).text); });
    })()),
  };
}
