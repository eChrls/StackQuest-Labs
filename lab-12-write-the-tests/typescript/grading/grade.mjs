// Checks your tests: they must pass with correct versions of the code and fail with each broken one.
// Do not edit. The versions are packed so that you do not read them by accident.
import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { inflateSync } from 'node:zlib';

const root = path.resolve(import.meta.dirname, '..');
const report = process.argv[2] ?? '/tmp/stackquest/report.xml';
const packed = Buffer.from(readFileSync(path.join(root, '.grading/versions.dat'), 'utf8'), 'base64');
const versions = new Map(inflateSync(packed).toString('utf8').split('\u0001').slice(1)
  .map((block) => [block.slice(0, block.indexOf('\n')), block.slice(block.indexOf('\n') + 1)]));
const modules = realpathSync(path.join(root, 'node_modules'));

/** Runs your tests in a copy of the project that holds one version of the code. */
function run(version) {
  const copy = mkdtempSync(path.join(tmpdir(), 'grade-'));
  const skipped = new Set(['node_modules', 'grading', '.grading']);
  cpSync(root, copy, { recursive: true, filter: (source) => !skipped.has(path.relative(root, source)) });
  symlinkSync(modules, path.join(copy, 'node_modules'));
  writeFileSync(path.join(copy, 'src/checkout.ts'), versions.get(version));
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(modules, 'vitest/vitest.mjs'), 'run', '--no-cache', '--root', copy],
      { cwd: copy, timeout: 60_000 }, (error, stdout, stderr) => {
        rmSync(copy, { recursive: true, force: true });
        resolve({ passed: !error, output: `${stdout}${stderr}`.slice(-2000) });
      });
  });
}

const cases = [];
const add = (name, problem) => {
  cases.push({ name, problem });
  console.log(`${problem ? 'FAIL' : 'PASS'}  ${name}${problem ? `: ${problem}` : ''}`);
};

const correct = await run('correct');
add('your tests pass with the correct code', correct.passed ? null : `they fail:\n${correct.output}`);
const equivalent = await run('equivalent');
add('your tests pass with another correct implementation', equivalent.passed ? null
  : `they fail, although it follows every rule: test what the rules say, not how the code does it\n${equivalent.output}`);

const broken = [...versions.keys()].filter((v) => v.startsWith('rule'));
const results = [];
for (let i = 0; i < broken.length; i += 4) results.push(...await Promise.all(broken.slice(i, i + 4).map(run)));
for (const [i, version] of broken.entries()) {
  const [, rule, letter] = version.match(/^rule(\d+)([a-z]?)$/);
  const name = `rule ${rule}${letter ? ` (case ${letter.toUpperCase()})` : ''} is covered`;
  if (!correct.passed) add(name, 'first make your tests pass with the correct code');
  else add(name, results[i].passed ? `rule ${rule} is not covered: your tests still pass with a version of the code that breaks it` : null);
}

const escape = (s) => s.replace(/\u001b\[[0-9;]*m/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const failures = cases.filter((c) => c.problem).length;
mkdirSync(path.dirname(report), { recursive: true });
writeFileSync(report, `<testsuite name="grading" tests="${cases.length}" failures="${failures}">\n${cases.map((c) =>
  `<testcase classname="grading" name="${escape(c.name)}">${c.problem ? `<failure message="${escape(c.problem.split('\n')[0])}">${escape(c.problem)}</failure>` : ''}</testcase>`).join('\n')}\n</testsuite>\n`);
process.exitCode = failures ? 1 : 0;
