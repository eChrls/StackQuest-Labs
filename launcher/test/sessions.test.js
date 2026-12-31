import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSessions } from '../src/sessions.js';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const temp = () => mkdtemp(path.join(tmpdir(), 'sq-'));
const FILE = 'app/pair_transactions.py';

/** Docker simulado: la carpeta `ws` de cada sesión hace de volumen. */
async function setup(over = {}, options = { editorTtlMs: 0, autosaveMs: 0 }) {
  const calls = []; const ws = {}; const alive = new Set(); const pruned = new Set();
  const docker = {
    ensureNetwork: async () => {}, preflight: async () => ({ ok: true, problems: [] }),
    buildImage: async (n) => `img-${n}`,
    createWorkspace: async (id) => { ws[id] = await temp(); },
    startService: async (id, s) => calls.push(['service', id, s.name]),
    startWorkbench: async (id, o) => { alive.add(id); calls.push(['work', id, o]); },
    writeWorkspace: async (id, dir) => { ws[id] = await temp(); await cp(dir, ws[id], { recursive: true }); },
    writeFiles: async (id, dir, files) => { for (const f of files) await cp(path.join(dir, f), path.join(ws[id], f)); },
    readWorkspace: async (id, dest) => cp(ws[id], dest, { recursive: true }),
    exec: async (id, cmd, ms) => { calls.push(['exec', id, cmd, ms]); return { code: 0, output: '', timedOut: false }; },
    execService: async (id, s, cmd) => calls.push(['reset', id, s, cmd]),
    running: async (id) => alive.has(id),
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

test('empieza una sesión lista para jugar', async () => {
  const s = await setup(); const id = await s.begin();
  const v = await s.sessions.get(id);
  assert.equal(v.status, 'running');
  assert.equal(v.open, FILE);
  assert.deepEqual([v.hints, v.hintsTotal, v.guide], [[], 4, null]);
  assert.match(v.statement, /<h1/);
  assert.match(await readFile(path.join(s.ws[id], FILE), 'utf8'), /NotImplementedError/);
  assert.ok(!JSON.stringify(v).includes('setdefault'), 'no filtra la resolución');
  assert.ok(!JSON.stringify(v).includes('token'));
});

test('rechaza ejercicios y variantes desconocidos', async () => {
  const s = await setup();
  await assert.rejects(s.sessions.start({ exercise: 'lab-10/E9', variant: 'python' }), /no existe/);
  await assert.rejects(s.sessions.start({ exercise: 'lab-10/E1', variant: 'cobol' }), /no existe/);
});

test('un fallo al preparar se explica y no deja nada en Docker', async () => {
  const s = await setup({ buildImage: async () => { throw new Error('sin red'); } });
  const id = await s.begin(); const v = await s.sessions.get(id);
  assert.equal(v.status, 'failed'); assert.match(v.error, /sin red/);
  assert.ok(s.calls.some((c) => c[0] === 'remove' && c[1] === id));
});

test('las pistas salen de una en una y no se pasan del total', async () => {
  const s = await setup(); const id = await s.begin();
  for (let i = 1; i <= 6; i += 1) {
    await s.sessions.hint(id);
    assert.equal((await s.sessions.get(id)).hints.length, Math.min(i, 4));
  }
  const inner = await s.sessions.internalState(s.calls.find((c) => c[0] === 'work')[2].token);
  assert.equal(inner.hints.length, 4);
  assert.ok(inner.hints[0].anchor);
});

test('los pasos no se entregan antes de rendirse', async () => {
  const s = await setup(); const id = await s.begin();
  const { token } = s.calls.find((c) => c[0] === 'work')[2];
  await assert.rejects(s.sessions.showStep(id, 1), /rend/i);
  await assert.rejects(s.sessions.applyStep(id, 1), /rend/i);
  await assert.rejects(s.sessions.internalFile(token, 1, FILE), /rend/i);
  await assert.rejects(s.sessions.internalState('otro'), /token/i);
});

test('rendirse conserva tu versión y deja aplicar cada paso', async () => {
  const s = await setup(); const id = await s.begin();
  await writeFile(path.join(s.ws[id], FILE), '# mi intento\n');
  const v = await s.sessions.giveUp(id);
  assert.equal(v.guide.steps.length, 2);
  assert.match(v.guide.intro, /<h/);
  const { token } = s.calls.find((c) => c[0] === 'work')[2];
  await s.sessions.showStep(id, 2);
  const inner = await s.sessions.internalState(token);
  assert.deepEqual([inner.view.step, inner.view.files], [2, [FILE]]);
  assert.match(await s.sessions.internalFile(token, 2, FILE), /setdefault/);
  await assert.rejects(s.sessions.internalFile(token, 2, '../../state.json'), /no existe|fuera/i);
  await s.sessions.applyStep(id, 2);
  assert.match(await readFile(path.join(s.ws[id], FILE), 'utf8'), /setdefault/);
  assert.equal((await s.sessions.get(id)).guide.applied, 2);
  await s.sessions.restoreMine(id);
  assert.equal(await readFile(path.join(s.ws[id], FILE), 'utf8'), '# mi intento\n');
});

test('probar interpreta el informe, limita el tiempo y reinicia los datos', async () => {
  const xml = '<testsuite><testcase classname="a" name="b"><failure message="mal"/></testcase></testsuite>';
  const s = await setup({ exec: async (id, cmd, ms) => { s.calls.push(['exec', id, cmd, ms]);
    return cmd.startsWith('cat') ? { code: 0, output: xml } : { code: 1, output: 'salida', timedOut: false }; } });
  const id = await s.begin('lab-01/E1', 'java');
  const v = await s.sessions.test(id);
  assert.equal(v.lastTest.ok, false);
  assert.deepEqual([v.lastTest.total, v.lastTest.failed, v.lastTest.output], [1, 1, 'salida']);
  assert.ok(s.calls.some((c) => c[0] === 'reset' && /DROP DATABASE/.test(c[3])));
  assert.equal(s.calls.find((c) => c[0] === 'exec' && /mvn/.test(c[2]))[3], 180_000);
});

test('un test que no termina se marca como cortado y no como aprobado', async () => {
  const s = await setup({ exec: async (id, cmd) => (cmd.startsWith('cat') ? { code: 0, output: '' } : { code: 124, output: 'bucle', timedOut: true }) });
  const id = await s.begin(); const v = await s.sessions.test(id);
  assert.deepEqual([v.lastTest.ok, v.lastTest.timedOut, v.lastTest.output], [false, true, 'bucle']);
});

test('código 0 sin ningún test ejecutado no es un aprobado', async () => {
  const s = await setup(); const id = await s.begin();
  assert.equal((await s.sessions.test(id)).lastTest.ok, false);
});

test('empezar otra sesión detiene la activa', async () => {
  const s = await setup(); const one = await s.begin(); const two = await s.begin('lab-10/E1', 'java');
  assert.equal((await s.sessions.get(one)).status, 'stopped');
  assert.equal((await s.sessions.get(two)).status, 'running');
  await s.sessions.resume(one);
  assert.equal((await s.sessions.get(one)).status, 'running');
  assert.equal((await s.sessions.get(two)).status, 'stopped');
});

test('tras reiniciar el equipo se recuperan código, pistas y tiempo', async () => {
  const s = await setup(); const id = await s.begin();
  await s.sessions.hint(id); await s.sessions.touch(id, 1000); await s.sessions.touch(id, 4000); await s.sessions.touch(id, 9_000_000);
  s.alive.clear();
  const again = s.make(); await again.init();
  const v = await again.get(id);
  assert.equal(v.status, 'stopped');
  assert.equal(v.hints.length, 1);
  assert.equal(v.elapsedMs, 3000, 'no cuenta el tiempo con la página cerrada');
  await again.resume(id);
  assert.equal((await again.get(id)).status, 'running');
});

test('una preparación interrumpida queda como fallida', async () => {
  const s = await setup(); const id = await s.begin();
  const file = path.join(s.dirs.stateDir, id, 'state.json');
  await writeFile(file, JSON.stringify({ ...JSON.parse(await readFile(file)), status: 'preparing' }));
  const again = s.make(); await again.init();
  assert.equal((await again.get(id)).status, 'failed');
});

test('guardar copia solo lo cambiado', async () => {
  const s = await setup(); const id = await s.begin();
  assert.equal((await s.sessions.save(id)).saved, null);
  await writeFile(path.join(s.ws[id], FILE), '# mi intento\n');
  const { saved } = await s.sessions.save(id);
  assert.match(saved, /lab-10-E1-python/);
  const dir = path.join(s.dirs.attemptsDir, saved);
  assert.equal(await readFile(path.join(dir, FILE), 'utf8'), '# mi intento\n');
  assert.deepEqual((await readdir(dir)).sort(), ['app', 'resumen.json']);
});

test('reiniciar vuelve al principio y terminar borra todo', async () => {
  const s = await setup(); const id = await s.begin();
  await writeFile(path.join(s.ws[id], FILE), 'x'); await s.sessions.hint(id); await s.sessions.giveUp(id);
  const v = await s.sessions.reset(id);
  assert.deepEqual([v.hints.length, v.guide, v.elapsedMs, v.lastTest], [0, null, 0, null]);
  assert.match(await readFile(path.join(s.ws[id], FILE), 'utf8'), /NotImplementedError/);
  await s.sessions.finish(id);
  await assert.rejects(s.sessions.get(id), /no existe/);
  assert.deepEqual(await readdir(s.dirs.stateDir), []);
});

const tokenOf = (s) => s.calls.find((c) => c[0] === 'work')[2].token;
const soon = () => new Promise((r) => setTimeout(r, 30));

test('antes de probar o guardar, el editor escribe lo pendiente', async () => {
  const s = await setup({}, {}); const id = await s.begin(); const token = tokenOf(s);
  await s.sessions.internalState(token);
  const saving = s.sessions.save(id);
  await soon();
  const { flush } = await s.sessions.internalState(token);
  assert.equal(flush, 1);
  await writeFile(path.join(s.ws[id], FILE), '# recién escrito\n');
  s.sessions.internalSaved(token, flush);
  const { saved } = await saving;
  assert.equal(await readFile(path.join(s.dirs.attemptsDir, saved, FILE), 'utf8'), '# recién escrito\n');
});

test('si el editor no confirma, avisa en vez de usar código viejo', async () => {
  const s = await setup({}, { saveLimitMs: 50 }); const id = await s.begin();
  await s.sessions.internalState(tokenOf(s));
  await assert.rejects(s.sessions.test(id), /no ha guardado/);
  assert.ok(!s.calls.some((c) => c[0] === 'exec'));
  assert.equal((await s.sessions.get(id)).testing, false);
});

test('si la extensión aún no ha arrancado, da margen al autoguardado', async () => {
  const s = await setup({}, { autosaveMs: 150 }); const id = await s.begin();
  const saving = s.sessions.save(id);
  await soon(); await writeFile(path.join(s.ws[id], FILE), '# tarde\n');
  assert.ok((await saving).saved);
});

test('continuar recrea los contenedores si se han limpiado', async () => {
  const s = await setup(); const id = await s.begin('lab-01/E1', 'java');
  await writeFile(path.join(s.ws[id], 'pom.xml'), 'mío');
  s.alive.clear(); const again = s.make(); await again.init();
  s.pruned.add('work').add('postgres'); s.calls.length = 0;
  await again.resume(id);
  assert.deepEqual(s.calls.map((c) => c[0]), ['service', 'work']);
  assert.equal(await readFile(path.join(s.ws[id], 'pom.xml'), 'utf8'), 'mío');
  assert.equal((await again.get(id)).status, 'running');
});

test('un refresco simultáneo no resucita una sesión terminada', async () => {
  const s = await setup(); const id = await s.begin();
  for (let i = 0; i < 20; i += 1) s.sessions.touch(id, i).catch(() => {});
  const end = s.sessions.finish(id);
  for (let i = 0; i < 20; i += 1) s.sessions.touch(id, 100 + i).catch(() => {});
  await end; await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(await readdir(s.dirs.stateDir), []);
});
