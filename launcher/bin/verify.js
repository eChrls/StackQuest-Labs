// Comprueba cada ejercicio jugable: en rojo al empezar, en verde al aplicar la guía y sin romper el resto.
// Uso: docker compose run --rm launcher node bin/verify.js [lab-10/E1 …]
import { randomBytes } from 'node:crypto';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadCatalog, loadExercise } from '../src/catalog.js';
import { createDocker } from '../src/docker.js';
import { parseJUnit } from '../src/junit.js';
import { applyStep, stage } from '../src/staging.js';

const repoRoot = process.env.STACKQUEST_REPO ?? '/repo';
const { hasAnchor } = createRequire(import.meta.url)(path.join(repoRoot, 'workbench/common/extension/anchor.js'));
// Red propia: con la de las sesiones, dos bases de datos con el mismo nombre se mezclarían.
const docker = createDocker({ repoRoot, network: `stackquest-verify-${randomBytes(4).toString('hex')}` });
const LIMIT = 300_000;

async function verify(key, variant) {
  const id = randomBytes(4).toString('hex');
  const dir = await mkdtemp(path.join(tmpdir(), 'verify-'));
  const base = path.join(dir, 'base');
  const done = path.join(dir, 'done');
  const problems = [];
  const run = async (command) => {
    for (const s of variant.services) if (s.reset) await docker.execService(id, s.name, s.reset);
    const result = await docker.exec(id, `rm -f ${variant.report}; ${command}`, LIMIT);
    const report = parseJUnit((await docker.exec(id, `cat ${variant.report} 2>/dev/null`, 20_000)).output);
    return { ...report, code: result.code, output: result.output, broken: new Set(report.cases.filter((c) => c.status === 'fail').map((c) => c.name)) };
  };
  try {
    await stage(repoRoot, variant, base);
    await readFile(path.join(base, variant.open));
    for (const [i, h] of variant.hints.entries()) {
      if (!hasAnchor(await readFile(path.join(base, h.file), 'utf8'), h.anchor)) problems.push(`pista ${i + 1}: no se encuentra «${h.anchor}» en ${h.file}`);
    }
    await cp(base, done, { recursive: true });
    const touched = new Set();
    for (const step of variant.steps) for (const f of await applyStep(done, step.patch)) touched.add(f);

    const image = await docker.buildImage(variant.image, () => {});
    await docker.createWorkspace(id);
    await docker.writeWorkspace(id, base, image);
    for (const s of variant.services) await docker.startService(id, s);
    await docker.startWorkbench(id, { image, env: variant.env, token: '-', memory: '3g' });

    const before = await run(variant.test);
    if (!before.failed) problems.push(`al empezar debería fallar algún test (${before.total} ejecutados)\n${before.output.slice(-1500)}`);
    const suiteBefore = await run(variant.suite);
    await docker.writeFiles(id, done, [...touched]);
    const after = await run(variant.test);
    if (after.code !== 0 || !after.total || after.failed) problems.push(`con la guía aplicada fallan ${after.failed} de ${after.total}: ${[...after.broken].join(', ')}\n${after.output.slice(-1500)}`);
    const suiteAfter = await run(variant.suite);
    const fresh = [...suiteAfter.broken].filter((n) => !suiteBefore.broken.has(n));
    if (fresh.length) problems.push(`la guía rompe: ${fresh.join(', ')}`);
    if (suiteAfter.total < suiteBefore.total) problems.push(`la guía hace desaparecer tests: ${suiteBefore.total} a ${suiteAfter.total}`);
    console.log(`${problems.length ? 'MAL ' : 'BIEN'} ${key} ${variant.id}: ${before.failed}/${before.total} en rojo, ${after.total - after.failed}/${after.total} en verde, conjunto ${suiteBefore.failed} a ${suiteAfter.failed} fallos de ${suiteAfter.total}`);
  } catch (e) {
    problems.push(e.message);
    console.log(`MAL  ${key} ${variant.id}`);
  } finally {
    await docker.remove(id).catch((e) => problems.push(e.message));
    await rm(dir, { recursive: true, force: true });
  }
  problems.forEach((p) => console.log(`  - ${p}`));
  return problems.length === 0;
}

const wanted = process.argv.slice(2);
const { labs } = await loadCatalog(repoRoot);
const keys = labs.flatMap((l) => l.exercises).filter((e) => e.playable && (!wanted.length || wanted.includes(e.key))).map((e) => e.key);
if (!keys.length) { console.log('No hay ejercicios que comprobar'); process.exit(1); }
await docker.ensureNetwork();
let ok = true;
for (const key of keys) for (const variant of (await loadExercise(repoRoot, key)).variants) ok = await verify(key, variant) && ok;
await docker.removeNetwork().catch((e) => console.log(e.message));
process.exit(ok ? 0 : 1);
