import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadCatalog, loadExercise } from '../src/catalog.js';

const repo = path.resolve(import.meta.dirname, '../..');

test('conserva los 67 ejercicios de los diez labs', async () => {
  const { labs } = await loadCatalog(repo);
  assert.deepEqual(labs.map((l) => l.exercises.length), [7, 6, 9, 4, 4, 8, 6, 6, 3, 14]);
  const keys = labs.flatMap((l) => l.exercises.map((e) => e.key));
  assert.equal(keys.length, 67);
  assert.equal(new Set(keys).size, 67);
  for (const e of labs.flatMap((l) => l.exercises)) {
    assert.match(e.level, /^(easy|intermediate|advanced|sql)$/);
    assert.ok(e.title);
  }
});

test('todo ejercicio jugable está completo', async () => {
  const { labs } = await loadCatalog(repo);
  const playable = labs.flatMap((l) => l.exercises).filter((e) => e.playable);
  assert.ok(playable.length >= 2);
  for (const { key } of playable) {
    const ex = await loadExercise(repo, key);
    assert.ok(ex.statement.length > 200, key);
    assert.ok(ex.minutes > 0, key);
    assert.ok(ex.variants.length > 0, key);
    for (const v of ex.variants) {
      assert.ok(v.hints.length >= 3, `${key} ${v.id}: pistas`);
      for (const h of v.hints) assert.ok(h.text && h.file && h.anchor, `${key} ${v.id}: pista incompleta`);
      assert.ok(v.walkthrough.length > 200, `${key} ${v.id}: guía`);
      assert.ok(v.steps.length >= 1, `${key} ${v.id}: pasos`);
      for (const s of v.steps) assert.ok(s.title && s.text && s.patch, `${key} ${v.id}: paso incompleto`);
      assert.ok(v.image && v.source && v.open && v.test && v.report, `${key} ${v.id}: configuración`);
    }
  }
});

test('rechaza claves desconocidas y ejercicios sin versión web', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sq-'));
  await mkdir(path.join(dir, 'launcher'));
  await writeFile(path.join(dir, 'launcher/catalog.yaml'),
    'labs:\n  - { id: x, dir: ., title: X, exercises: [{ id: E1, level: easy, title: T }] }\n');
  await assert.rejects(loadExercise(repo, 'lab-99/E1'), /no existe/);
  await assert.rejects(loadExercise(repo, '../../etc'), /no existe/);
  await assert.rejects(loadExercise(dir, 'x/E1'), /versión web/);
});

test('rechaza rutas que salen del repositorio', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sq-'));
  await mkdir(path.join(dir, 'launcher'));
  await writeFile(path.join(dir, 'launcher/catalog.yaml'),
    'labs:\n  - { id: x, dir: ., title: X, exercises: [{ id: E1, level: easy, title: T, path: ../../fuera }] }\n');
  await assert.rejects(loadExercise(dir, 'x/E1'), /fuera del repositorio/);
});
