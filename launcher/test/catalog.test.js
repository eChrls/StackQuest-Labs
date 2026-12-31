import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadCatalog, loadExercise } from '../src/catalog.js';

const repo = path.resolve(import.meta.dirname, '../..');

test('keeps the 77 exercises of the twelve Labs', async () => {
  const { labs } = await loadCatalog(repo);
  assert.deepEqual(labs.map((l) => l.exercises.length), [7, 6, 9, 4, 5, 8, 6, 6, 3, 14, 6, 3]);
  const keys = labs.flatMap((l) => l.exercises.map((e) => e.key));
  assert.equal(keys.length, 77);
  assert.equal(new Set(keys).size, 77);
  for (const e of labs.flatMap((l) => l.exercises)) {
    assert.match(e.level, /^(easy|intermediate|advanced|sql)$/);
    assert.ok(e.title);
  }
});

test('every playable exercise is complete', async () => {
  const { labs } = await loadCatalog(repo);
  const playable = labs.flatMap((l) => l.exercises).filter((e) => e.playable);
  assert.ok(playable.length >= 2);
  for (const { key } of playable) {
    const ex = await loadExercise(repo, key);
    assert.ok(ex.statement.length > 200, key);
    assert.ok(ex.minutes > 0, key);
    assert.ok(ex.variants.length > 0, key);
    for (const v of ex.variants) {
      assert.ok(v.hints.length >= 3, `${key} ${v.id}: hints`);
      for (const h of v.hints) assert.ok(h.text && h.file && h.anchor, `${key} ${v.id}: incomplete hint`);
      assert.ok(v.walkthrough.length > 200, `${key} ${v.id}: guide`);
      assert.ok(v.steps.length >= 1, `${key} ${v.id}: steps`);
      for (const s of v.steps) assert.ok(s.title && s.text && s.patch, `${key} ${v.id}: incomplete step`);
      assert.ok(v.image && v.source && v.open && v.test && v.report, `${key} ${v.id}: configuration`);
    }
  }
});

test('rejects unknown keys and exercises without a web version', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sq-'));
  await mkdir(path.join(dir, 'launcher'));
  await writeFile(path.join(dir, 'launcher/catalog.yaml'),
    'labs:\n  - { id: x, dir: ., title: X, exercises: [{ id: E1, level: easy, title: T }] }\n');
  await assert.rejects(loadExercise(repo, 'lab-99/E1'), /does not exist/);
  await assert.rejects(loadExercise(repo, '../../etc'), /does not exist/);
  await assert.rejects(loadExercise(dir, 'x/E1'), /web version/);
});

test('rejects paths outside the repository', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sq-'));
  await mkdir(path.join(dir, 'launcher'));
  await writeFile(path.join(dir, 'launcher/catalog.yaml'),
    'labs:\n  - { id: x, dir: ., title: X, exercises: [{ id: E1, level: easy, title: T, path: ../../outside }] }\n');
  await assert.rejects(loadExercise(dir, 'x/E1'), /outside the repository/);
});
