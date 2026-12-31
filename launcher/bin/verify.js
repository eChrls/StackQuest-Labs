// Checks every playable exercise: red at the start, green after the guide, and nothing else broken.
// A code review is different: its tests pass with the change, and its proof shows that each problem is real.
// Usage: docker compose run --rm launcher node bin/verify.js [lab-10/E1 | lab-10 ...]
import { randomBytes } from 'node:crypto';
import { access, cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadCatalog, loadExercise } from '../src/catalog.js';
import { createDocker, MEMORY } from '../src/docker.js';
import { parseJUnit } from '../src/junit.js';
import { checkReview, unproven } from '../src/review.js';
import { applyStep, stage } from '../src/staging.js';

const repoRoot = process.env.STACKQUEST_REPO ?? '/repo';
const { hasAnchor } = createRequire(import.meta.url)(path.join(repoRoot, 'workbench/common/extension/anchor.js'));
// Its own network: on the sessions' network, two databases with the same name would mix.
const docker = createDocker({ repoRoot, registry: process.env.STACKQUEST_REGISTRY, network: `stackquest-verify-${randomBytes(4).toString('hex')}` });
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
  /** The application has to start on its own, with the exercise as it is. */
  const opens = async (when) => {
    await docker.stopApp(id);
    await docker.startApp(id, variant.app);
    const end = Date.now() + 120_000;
    let status = null;
    while (status?.state !== 'ready' && status?.state !== 'failed' && Date.now() < end) {
      await new Promise((r) => setTimeout(r, 1000));
      status = await docker.appStatus(id);
    }
    if (status?.state !== 'ready') problems.push(`the app does not open ${when}: ${JSON.stringify(status?.processes ?? 'no answer').slice(-1500)}`);
  };
  const green = (when, r) => {
    if (r.code !== 0 || !r.total || r.failed) problems.push(`${when}, ${r.failed} of ${r.total} fail: ${[...r.broken].join(', ')}\n${r.output.slice(-1500)}`);
  };
  /** The tests of the author pass, and still every problem of the list is real. */
  const review = async (touched) => {
    problems.push(...checkReview(variant));
    const suiteBefore = await run(variant.test);
    green('with the change', suiteBefore);
    const proof = (await readdir(variant.proofDir, { recursive: true, withFileTypes: true }))
      .filter((f) => f.isFile()).map((f) => path.relative(variant.proofDir, path.join(f.parentPath, f.name)));
    for (const f of proof) if (await access(path.join(done, f)).then(() => true, () => false)) problems.push(`the proof replaces ${f}`);
    await docker.writeFiles(id, variant.proofDir, proof);
    const before = await run(variant.proof);
    problems.push(...unproven(variant.review.problems, before.cases));
    await docker.writeFiles(id, done, touched);
    const after = await run(variant.proof);
    green('the proof, after the guide', after);
    if (after.total !== before.total) problems.push(`the proof has ${before.total} tests with the change and ${after.total} after the guide`);
    const removed = await docker.exec(id, `rm ${proof.map((f) => `'${f}'`).join(' ')}`, 20_000);
    if (removed.code !== 0) problems.push(removed.output);
    const suiteAfter = await run(variant.test);
    green('the suite, after the guide', suiteAfter);
    if (suiteAfter.total < suiteBefore.total) problems.push(`the guide removes tests: ${suiteBefore.total} to ${suiteAfter.total}`);
    return `${variant.review.problems.length} problems, proof ${before.failed}/${before.total} red and then ${after.total - after.failed}/${after.total} green, whole suite ${suiteBefore.failed} to ${suiteAfter.failed} failures of ${suiteAfter.total}`;
  };
  try {
    await stage(repoRoot, variant, base);
    await readFile(path.join(base, variant.open));
    for (const [i, h] of variant.hints.entries()) {
      if (!hasAnchor(await readFile(path.join(base, h.file), 'utf8'), h.anchor)) problems.push(`hint ${i + 1}: "${h.anchor}" not found in ${h.file}`);
    }
    await cp(base, done, { recursive: true });
    const touched = new Set();
    for (const step of variant.steps) for (const f of await applyStep(done, step.patch)) touched.add(f);

    const image = await docker.workImage(variant.image);
    await docker.createWorkspace(id);
    await docker.writeWorkspace(id, base, image, variant.links);
    for (const s of variant.services) await docker.startService(id, s);
    await docker.startWorkbench(id, { image, env: variant.env, token: '-', memory: MEMORY[variant.image] ?? '3g', hosts: variant.hosts });
    if (variant.review) {
      const summary = await review([...touched]);
      console.log(`${problems.length ? 'FAIL' : 'PASS'} ${key} ${variant.id}: ${summary}`);
    } else {
      if (variant.app) await opens('at the start');
  
      const before = await run(variant.test);
      if (!before.failed) problems.push(`at least one test should fail at the start (${before.total} run)\n${before.output.slice(-1500)}`);
      const suiteBefore = await run(variant.suite);
      await docker.writeFiles(id, done, [...touched]);
      if (variant.app) await opens('after the guide');
      const after = await run(variant.test);
      if (after.code !== 0 || !after.total || after.failed) problems.push(`after the guide, ${after.failed} of ${after.total} fail: ${[...after.broken].join(', ')}\n${after.output.slice(-1500)}`);
      const suiteAfter = await run(variant.suite);
      const fresh = [...suiteAfter.broken].filter((n) => !suiteBefore.broken.has(n));
      if (fresh.length) problems.push(`the guide breaks: ${fresh.join(', ')}`);
      if (suiteAfter.total < suiteBefore.total) problems.push(`the guide removes tests: ${suiteBefore.total} to ${suiteAfter.total}`);
      console.log(`${problems.length ? 'FAIL' : 'PASS'} ${key} ${variant.id}: ${before.failed}/${before.total} red, ${after.total - after.failed}/${after.total} green, whole suite ${suiteBefore.failed} to ${suiteAfter.failed} failures of ${suiteAfter.total}`);
    }
  } catch (e) {
    problems.push(e.message);
    console.log(`FAIL ${key} ${variant.id}`);
  } finally {
    await docker.remove(id).catch((e) => problems.push(e.message));
    await rm(dir, { recursive: true, force: true });
  }
  problems.forEach((p) => console.log(`  - ${p}`));
  return problems.length === 0;
}

const wanted = process.argv.slice(2);
const { labs } = await loadCatalog(repoRoot);
const playable = labs.flatMap((l) => l.exercises.filter((e) => e.playable).map((e) => ({ lab: l.id, key: e.key })));
const unknown = wanted.filter((w) => !playable.some((e) => w === e.key || w === e.lab));
if (unknown.length) { console.log(`Nothing to check for: ${unknown.join(', ')}`); process.exit(1); }
const keys = playable.filter((e) => !wanted.length || wanted.includes(e.key) || wanted.includes(e.lab)).map((e) => e.key);
await docker.ensureNetwork();
let ok = true;
for (const key of keys) for (const variant of (await loadExercise(repoRoot, key)).variants) ok = await verify(key, variant) && ok;
await docker.removeNetwork().catch((e) => console.log(e.message));
process.exit(ok ? 0 : 1);
