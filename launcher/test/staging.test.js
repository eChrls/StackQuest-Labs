import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stage, applyStep, changedFiles } from '../src/staging.js';

const temp = () => mkdtemp(path.join(tmpdir(), 'sq-'));
async function tree(root, files) {
  for (const [name, data] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), data);
  }
}
const exists = (p) => access(p).then(() => true, () => false);
const PATCH = '--- a/app/x.py\n+++ b/app/x.py\n@@ -1,3 +1,3 @@\n def f():\n-    return 1\n+    return 2\n \n';

test('copia normalizando CRLF y sin tocar binarios', async () => {
  const repo = await temp(); const dest = await temp();
  const binary = Buffer.from([0, 13, 10, 255]);
  await tree(repo, { 'lab/app/x.py': 'def f():\r\n    return 1\r\n\r\n', 'lab/logo.png': binary });
  await stage(repo, { source: 'lab', exclude: [] }, dest);
  assert.equal(await readFile(path.join(dest, 'app/x.py'), 'utf8'), 'def f():\n    return 1\n\n');
  assert.deepEqual(await readFile(path.join(dest, 'logo.png')), binary);
});

test('parte de otro ejercicio ya resuelto', async () => {
  const repo = await temp(); const dest = await temp();
  await tree(repo, { 'lab/app/x.py': 'def f():\n    return 1\n\n' });
  await stage(repo, { source: 'lab', exclude: [], setup: [PATCH] }, dest);
  assert.equal(await readFile(path.join(dest, 'app/x.py'), 'utf8'), 'def f():\n    return 2\n\n');
});

test('los ficheros de start sustituyen y amplían el código del lab', async () => {
  const repo = await temp(); const dest = await temp();
  await tree(repo, { 'lab/app/x.py': 'viejo\n', 'lab/app/y.py': 'igual\n', 'e/start/app/x.py': 'nuevo\n', 'e/start/tests/t.py': 'test\n' });
  await stage(repo, { source: 'lab', exclude: [], start: path.join(repo, 'e/start') }, dest);
  const read = (f) => readFile(path.join(dest, f), 'utf8');
  assert.deepEqual([await read('app/x.py'), await read('app/y.py'), await read('tests/t.py')], ['nuevo\n', 'igual\n', 'test\n']);
});

test('no copia referencias, README, ejercicios ni artefactos', async () => {
  const repo = await temp(); const dest = await temp();
  const hidden = ['reference/s.py', 'README.md', 'README.es.md', 'INTERVIEWER_GUIDE.md', 'exercises/E1/en/hints.yaml',
    'target/a.class', 'node_modules/a/i.js', 'app/__pycache__/x.pyc', 'Dockerfile', 'compose.yml', '.env', 'extra/secret.py'];
  await tree(repo, Object.fromEntries([...hidden, 'app/x.py'].map((f) => [`lab/${f}`, 'x'])));
  await stage(repo, { source: 'lab', exclude: ['extra'] }, dest);
  for (const f of hidden) assert.equal(await exists(path.join(dest, f)), false, f);
  assert.equal(await exists(path.join(dest, 'app/x.py')), true);
});

test('keep brings back only the listed Docker files, also from start and in the changes', async () => {
  const repo = await temp(); const dest = await temp(); const other = await temp();
  await tree(repo, { 'lab/compose.yml': 'a', 'lab/api/Dockerfile': 'b', 'lab/Dockerfile': 'c', 'e/start/.dockerignore': 'd' });
  const keep = ['compose.yml', 'api/Dockerfile', '.dockerignore'];
  await stage(repo, { source: 'lab', exclude: [], keep, start: path.join(repo, 'e/start') }, dest);
  const found = await Promise.all([...keep, 'Dockerfile'].map((f) => exists(path.join(dest, f))));
  assert.deepEqual(found, [true, true, true, false]);
  await tree(other, { 'compose.yml': 'edited', 'api/Dockerfile': 'b', '.dockerignore': 'd' });
  assert.deepEqual(await changedFiles(dest, other, keep), ['compose.yml']);
  assert.deepEqual(await changedFiles(dest, other), []);
});

test('keep rejects anything that could expose a solution or a secret', async () => {
  const repo = await temp(); const dest = await temp();
  await tree(repo, { 'lab/x.py': '1' });
  for (const bad of ['.env', 'README.md', 'INTERVIEWER_GUIDE.md', 'reference', 'exercises/Dockerfile', '../compose.yml', '/compose.yml', '*']) {
    await assert.rejects(stage(repo, { source: 'lab', exclude: [], keep: [bad] }, dest), /keep only accepts/, bad);
  }
});

test('aplica un parche con CRLF sobre ficheros LF', async () => {
  const dest = await temp();
  await tree(dest, { 'app/x.py': 'def f():\n    return 1\n\n' });
  assert.deepEqual(await applyStep(dest, PATCH.replace(/\n/g, '\r\n')), ['app/x.py']);
  assert.equal(await readFile(path.join(dest, 'app/x.py'), 'utf8'), 'def f():\n    return 2\n\n');
});

test('un parche que no encaja lanza y no cambia nada', async () => {
  const dest = await temp();
  await tree(dest, { 'app/x.py': 'otra cosa\n' });
  await assert.rejects(applyStep(dest, PATCH), /no se puede aplicar/);
  assert.equal(await readFile(path.join(dest, 'app/x.py'), 'utf8'), 'otra cosa\n');
});

test('lista ficheros cambiados, nuevos y borrados', async () => {
  const a = await temp(); const b = await temp();
  await tree(a, { 'same.py': '1', 'edit.py': '1', 'gone.py': '1' });
  await tree(b, { 'same.py': '1', 'edit.py': '2', 'new/n.py': '1', 'target/x.class': '1' });
  assert.deepEqual(await changedFiles(a, b), ['edit.py', 'gone.py', 'new/n.py']);
});
