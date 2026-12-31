import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile, statfs } from 'node:fs/promises';
import path from 'node:path';

const LABEL = ['--label', 'stackquest=1'];
const GIB = 1024 ** 3;
/** Memory limit of each work image. */
export const MEMORY = { java: '3g', python: '2g', web: '3g', 'web-java': '4g' };

/** Runs a program and returns its code, output and errors without throwing. */
export function runProcess(program, args, { input, onLine } = {}) {
  return new Promise((resolve) => {
    const child = spawn(program, args, { stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
    const out = [];
    let err = '';
    const lines = (d) => onLine && String(d).split(/\r?\n/).filter((l) => l.trim()).forEach(onLine);
    child.stdout.on('data', (d) => { out.push(d); lines(d); });
    child.stderr.on('data', (d) => { err += d; lines(d); });
    child.on('error', (e) => resolve({ code: 127, stdout: Buffer.alloc(0), stderr: String(e) }));
    child.on('close', (code) => resolve({ code: code ?? 1, stdout: Buffer.concat(out), stderr: err }));
    if (input) { child.stdin.on('error', () => {}); child.stdin.end(input); }
  });
}

const sidOk = (sid) => { if (!/^[a-f0-9]{4,16}$/.test(sid)) throw new Error('Invalid session'); return sid; };
const name = (sid, part) => `stackquest-${sidOk(sid)}-${part}`;
const envArgs = (env) => Object.entries(env ?? {}).flatMap(([k, v]) => ['--env', `${k}=${v}`]);

async function filesUnder(full) {
  const entries = await readdir(full, { withFileTypes: true }).catch(() => null);
  if (!entries) return [full];
  return (await Promise.all(entries.map((e) => filesUnder(path.join(full, e.name))))).flat();
}

export function createDocker({ run = (args, opts) => runProcess('docker', args, opts), repoRoot, selfId, network = 'stackquest' }) {
  let inside = null;
  async function must(args, opts) {
    const r = await run(args, opts);
    if (r.code !== 0) throw new Error(`Docker: ${r.stderr.trim().split('\n').slice(-3).join(' ') || `exit code ${r.code}`}`);
    return r;
  }

  async function ensureNetwork() {
    const existing = await run(['network', 'inspect', '--format', '{{.Internal}}', network]);
    if (existing.code !== 0) {
      // Internal: sessions reach their services and the launcher, but neither the internet nor the ports of this computer.
      const create = (extra = []) => run(['network', 'create', '--internal', ...LABEL, ...extra, network]);
      let r = await create();
      const retry = (e) => /address pool|overlap|subnetted/i.test(e);
      for (let i = 0; i < 32 && r.code !== 0 && retry(r.stderr); i += 1) r = await create(['--subnet', `10.231.${i}.0/24`]);
      if (r.code !== 0) {
        throw new Error(retry(r.stderr)
          ? 'There are no free Docker networks left. List them with "docker network ls" and remove the ones you no longer need. StackQuest never deletes networks of other projects.'
          : `The network could not be created: ${r.stderr.trim()}`);
      }
    } else if (existing.stdout.toString().trim() === 'false') {
      console.warn(`\n  The Docker network "${network}" comes from an earlier version and lets the exercises reach the internet and this computer.\n  To renew it, finish the exercises and run: docker compose down, docker network rm ${network}, and start again.\n`);
    }
    if (selfId) {
      const r = await run(['network', 'connect', '--alias', 'launcher', network, selfId]);
      if (r.code !== 0 && !/already exists/i.test(r.stderr)) throw new Error(`The launcher could not be connected: ${r.stderr.trim()}`);
      const own = await run(['inspect', '--format', `{{(index .NetworkSettings.Networks "${network}").IPAddress}}`, selfId]);
      inside = own.stdout.toString().trim() || null;
    }
  }

  async function preflight() {
    const info = await run(['info', '--format', '{{.MemTotal}}']);
    if (info.code !== 0) return { ok: false, problems: ['Cannot connect to Docker. Check that it is running.'] };
    const problems = [];
    const memory = Number(info.stdout.toString().trim());
    if (memory && memory < 4 * GIB) problems.push(`Docker only has ${(memory / GIB).toFixed(1)} GB of memory. Java exercises need about 4 GB.`);
    const disk = await statfs('/').catch(() => null);
    if (disk && disk.bavail * disk.bsize < 6 * GIB) problems.push('Docker has less than 6 GB of disk left. The first build may not fit.');
    return { ok: true, problems };
  }

  /** Builds the image only if something it contains has changed. */
  async function buildImage(image, onLine) {
    const dockerfile = path.join(repoRoot, 'workbench', image, 'Dockerfile');
    const source = (await readFile(dockerfile, 'utf8')).replace(/\r\n/g, '\n');
    const copied = [...source.matchAll(/^COPY (?!.*--from=)(?:--\S+ )*(.+) \S+$/gm)].flatMap((m) => m[1].split(/\s+/));
    const files = (await Promise.all(copied.map((c) => filesUnder(path.join(repoRoot, c))))).flat().sort();
    const hash = createHash('sha256').update(source);
    for (const f of files) hash.update(path.relative(repoRoot, f).split(path.sep).join('/')).update((await readFile(f, 'latin1')).replace(/\r\n/g, '\n'));
    const tag = `stackquest/workbench-${image}:${hash.digest('hex').slice(0, 12)}`;
    if ((await run(['image', 'inspect', tag])).code !== 0) {
      await must(['build', '--progress', 'plain', ...LABEL, '-t', tag, '-f', dockerfile, repoRoot], { onLine });
    }
    return tag;
  }

  const workspace = (sid) => name(sid, 'workspace');
  const work = (sid) => name(sid, 'work');
  const session = (sid) => [...LABEL, '--label', `stackquest.session=${sidOk(sid)}`];

  async function containers(sid) {
    const r = await must(['ps', '-a', '-q', '--filter', `label=stackquest.session=${sidOk(sid)}`]);
    return r.stdout.toString().split('\n').filter(Boolean);
  }

  async function waitReady(sid, service) {
    if (!service.ready) return;
    for (let i = 0; i < 90; i += 1) {
      if ((await run(['exec', name(sid, service.name), 'sh', '-c', service.ready])).code === 0) return;
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error(`The service ${service.name} did not start in time`);
  }

  return {
    ensureNetwork,
    /** Address of the launcher on the session network: what arrives there comes from a session. */
    insideAddress: () => inside,
    removeNetwork: () => must(['network', 'rm', network]),
    preflight,
    buildImage,
    waitReady,
    createWorkspace: (sid) => must(['volume', 'create', ...session(sid), workspace(sid)]),

    async startService(sid, service) {
      const aliases = (service.aliases ?? [service.name]).flatMap((a) => ['--network-alias', a]);
      await must(['run', '-d', '--name', name(sid, service.name), ...session(sid), '--network', network, ...aliases,
        '--memory', service.memory ?? '1g', ...envArgs(service.env), service.image]);
      await waitReady(sid, service);
    },

    startWorkbench: (sid, { image, env, token, memory, hosts = [] }) => must(['run', '-d', '--name', work(sid), ...session(sid),
      '--network', network, '--memory', memory, '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      ...hosts.flatMap((h) => ['--add-host', `${h}:127.0.0.1`]),
      ...envArgs({ ...env, STACKQUEST_TOKEN: token, STACKQUEST_URL: 'http://launcher:17300' }),
      '-v', `${workspace(sid)}:/workspace`, image]),

    /** Makes the contents of `dir` the only working copy of the session, with links to the dependencies of the image. */
    async writeWorkspace(sid, dir, image, links = {}) {
      const tar = await runProcess('tar', ['-C', dir, '-cf', '-', '.']);
      if (tar.code !== 0) throw new Error(tar.stderr);
      await must(['run', '--rm', '-i', '--name', name(sid, 'copy'), ...session(sid), '--network', 'none', '--memory', '512m', '--user', '0',
        '-v', `${workspace(sid)}:/workspace`, '--entrypoint', 'sh', image, '-c',
        `find /workspace -mindepth 1 -delete && tar -C /workspace -xmf - && while [ $# -gt 0 ]; do mkdir -p "$(dirname "/workspace/$1")" && ln -s "$2" "/workspace/$1" && shift 2 || exit 1; done && chown -hR 1000:1000 /workspace`,
        'sh', ...Object.entries(links).flat()], { input: tar.stdout });
    },

    /** Writes single files with the current date: otherwise Maven does not recompile them. */
    async writeFiles(sid, dir, files) {
      const tar = await runProcess('tar', ['-C', dir, '--owner=1000', '--group=1000', '-cf', '-', ...files]);
      if (tar.code !== 0) throw new Error(tar.stderr);
      await must(['exec', '-i', work(sid), 'tar', '-C', '/workspace', '-xmf', '-'], { input: tar.stdout });
    },

    async readWorkspace(sid, destDir) {
      const r = await must(['exec', work(sid), 'tar', '-C', '/workspace', '--exclude=target', '--exclude=node_modules',
        '--exclude=__pycache__', '--exclude=vendor', '--exclude=dist', '--exclude=.angular', '-cf', '-', '.']);
      const x = await runProcess('tar', ['-C', destDir, '-xf', '-'], { input: r.stdout });
      if (x.code !== 0) throw new Error(x.stderr);
    },

    async exec(sid, command, timeoutMs) {
      const r = await run(['exec', work(sid), 'timeout', '-k', '5', String(Math.ceil(timeoutMs / 1000)), 'sh', '-c', command]);
      return { code: r.code, output: r.stdout.toString() + r.stderr, timedOut: r.code === 124 || r.code === 137 };
    },

    execService: (sid, service, command) => must(['exec', name(sid, service), 'sh', '-c', command]),

    /** Starts the application of the exercise. A second call while it runs does nothing. */
    startApp: (sid, app) => must(['exec', '-d', work(sid), 'stackquest-app', JSON.stringify(app)]),

    async stopApp(sid) {
      await run(['exec', work(sid), 'sh', '-c', 'pkill -TERM -f /usr/local/bin/[s]tackquest-app; for i in $(seq 40); do curl -s -m 1 127.0.0.1:7999/status >/dev/null || exit 0; sleep 0.25; done']);
    },

    /** State of the application, or null if it has not been started. It comes from the learner's container: only known fields pass. */
    async appStatus(sid) {
      const r = await run(['exec', work(sid), 'curl', '-s', '-m', '3', '--max-filesize', '100000', 'http://127.0.0.1:7999/status']);
      try {
        const { state, generation, processes } = JSON.parse(r.stdout.toString());
        if (!['starting', 'ready', 'failed'].includes(state)) return null;
        return { state, generation: Number(generation), processes: processes.map((p) => ({ name: String(p.name), state: String(p.state), log: String(p.log) })) };
      } catch { return null; }
    },

    /** Back to the initial data: the container and its anonymous volume are created again. */
    async recreateService(sid, service) {
      await must(['rm', '-f', '-v', name(sid, service.name)]);
      await this.startService(sid, service);
    },

    async running(sid) {
      const r = await run(['inspect', '--format', '{{.State.Running}}', work(sid)]);
      return r.code === 0 && r.stdout.toString().trim() === 'true';
    },

    async stop(sid) {
      const ids = await containers(sid);
      if (ids.length) await must(['stop', '-t', '5', ...ids]);
    },

    exists: async (sid, part) => (await run(['container', 'inspect', name(sid, part)])).code === 0,

    async resume(sid, services, withWork = true) {
      await must(['start', ...services.map((s) => name(sid, s.name)), ...(withWork ? [work(sid)] : [])]);
      for (const s of services) await waitReady(sid, s);
    },

    async remove(sid) {
      const ids = await containers(sid);
      if (ids.length) await must(['rm', '-f', '-v', ...ids]);
      await must(['volume', 'rm', '-f', workspace(sid)]);
    },
  };
}
