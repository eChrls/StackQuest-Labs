import { cp, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSessions } from '../../src/sessions.js';

export const repoRoot = path.resolve(import.meta.dirname, '../../..');
export const temp = () => mkdtemp(path.join(tmpdir(), 'sq-'));
export const FILE = 'app/pair_transactions.py';

/** Fake Docker: the `ws` folder of each session acts as its volume. */
export async function setup(over = {}, options = { editorTtlMs: 0, autosaveMs: 0 }) {
  const calls = []; const ws = {}; const alive = new Set(); const pruned = new Set();
  const docker = {
    ensureNetwork: async () => {}, preflight: async () => ({ ok: true, problems: [] }),
    workImage: async (n) => `img-${n}`,
    serviceImage: async () => {},
    createWorkspace: async (id) => { ws[id] = await temp(); },
    startService: async (id, s) => calls.push(['service', id, s.name]),
    startWorkbench: async (id, o) => { alive.add(id); calls.push(['work', id, o]); },
    writeWorkspace: async (id, dir) => { ws[id] = await temp(); await cp(dir, ws[id], { recursive: true }); },
    writeFiles: async (id, dir, files) => { for (const f of files) await cp(path.join(dir, f), path.join(ws[id], f)); },
    readWorkspace: async (id, dest) => cp(ws[id], dest, { recursive: true }),
    exec: async (id, cmd, ms) => { calls.push(['exec', id, cmd, ms]); return { code: 0, output: '', timedOut: false }; },
    execService: async (id, s, cmd) => calls.push(['reset', id, s, cmd]),
    running: async (id) => alive.has(id),
    appStatus: async () => null, startApp: async (id, app) => calls.push(['app', id, app.port]), stopApp: async (id) => calls.push(['stopApp', id]),
    recreateService: async (id, s) => calls.push(['recreate', id, s.name]),
    exists: async (id, part) => !pruned.has(part),
    stop: async (id) => { alive.delete(id); calls.push(['stop', id]); },
    resume: async (id) => { alive.add(id); calls.push(['resume', id]); },
    remove: async (id) => { alive.delete(id); delete ws[id]; calls.push(['remove', id]); },
    ...over,
  };
  const dirs = { stateDir: await temp(), attemptsDir: await temp() };
  const make = () => createSessions({ docker, repoRoot, ...dirs, ...options });
  const sessions = make(); await sessions.init();
  const begin = async (exercise = 'lab-10/E1', variant = 'python') => {
    const { id } = await sessions.start({ exercise, variant }); await sessions.idle(); return id;
  };
  return { sessions, docker, pruned, calls, ws, alive, dirs, make, begin };
}
