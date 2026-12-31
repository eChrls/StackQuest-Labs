import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadCatalog } from '../src/catalog.js';
import { DURATIONS, PROFILES, options, pick, pool } from '../src/profiles.js';

const { labs } = await loadCatalog(path.resolve(import.meta.dirname, '../..'));
const none = new Set();
const keys = (list) => list.map((e) => e.key);

test('every profile and technology has something for every duration', () => {
  assert.deepEqual(PROFILES.map((p) => p.id), ['java', 'fullstack', 'frontend', 'python', 'algorithms', 'devops', 'node', 'dotnet', 'sql']);
  for (const p of PROFILES) {
    for (const s of p.stacks) {
      for (const minutes of DURATIONS) assert.ok(pool(labs, { profile: p.id, stack: s.id, minutes, done: none }).length, `${p.id}/${s.id} ${minutes}`);
    }
  }
});

test('every name in the profiles is a playable exercise with that variant', () => {
  for (const p of PROFILES) {
    for (const s of p.stacks) {
      for (const name of s.exercises) {
        const [where, variant] = name.split(':');
        const found = labs.flatMap((l) => l.exercises).filter((e) => e.playable && (e.key === where || e.key.startsWith(`${where}/`)) && (!variant || e.variants.some((v) => v.id === variant)));
        assert.ok(found.length, `${p.id}: ${name}`);
      }
    }
  }
});

test('only what fits in the time and has not been done', () => {
  const all = pool(labs, { profile: 'devops', minutes: 45, done: none });
  assert.deepEqual(keys(all), ['lab-08/E1', 'lab-08/E2', 'lab-08/E3', 'lab-08/I1', 'lab-08/I2', 'lab-08/I3']);
  assert.equal(pool(labs, { profile: 'devops', minutes: 45, done: new Set(['lab-08/E1']) }).length, 5);
  assert.equal(pool(labs, { profile: 'devops', minutes: 45, done: new Set(keys(all)), repeat: true }).length, 6);
  const java = pool(labs, { profile: 'java', minutes: 45, done: none });
  assert.ok(java.every((e) => e.minutes <= 45));
  assert.ok(!keys(java).includes('lab-01/I1'), 'takes 50 minutes');
});

test('algorithms can be asked for in one language, and leave SQL out', () => {
  const python = pool(labs, { profile: 'algorithms', stack: 'python', minutes: 60, done: none });
  assert.ok(python.every((e) => e.variants.join() === 'python'));
  assert.ok(!keys(python).includes('lab-10/I6'), 'only exists in Java');
  const any = pool(labs, { profile: 'algorithms', minutes: 60, done: none });
  assert.equal(new Set(keys(any)).size, any.length, 'no exercise twice');
  assert.deepEqual(any.find((e) => e.key === 'lab-10/E1').variants.toSorted(), ['java', 'python']);
  assert.ok(!keys(any).some((k) => /\/S/.test(k)));
});

test('reviews never come up in an interview, even if a profile names their lab', () => {
  const sql = PROFILES.find((p) => p.id === 'sql').stacks[0];
  sql.exercises.push('lab-16');
  try {
    assert.ok(labs.find((l) => l.id === 'lab-16').exercises.every((e) => e.playable));
    for (const minutes of DURATIONS) assert.ok(!keys(pool(labs, { profile: 'sql', minutes, done: none, repeat: true })).some((k) => k.startsWith('lab-16/')));
  } finally { sql.exercises.pop(); }
  assert.ok(PROFILES.flatMap((p) => p.stacks).every((s) => !s.exercises.some((e) => e.startsWith('lab-16'))));
});

test('unknown profiles, technologies and durations are refused', () => {
  for (const bad of [{ profile: 'x', minutes: 45 }, { profile: 'sql', stack: 'x', minutes: 45 }, { profile: 'sql', minutes: 46 }, { profile: 'sql', minutes: '45' }, {}, { profile: 'constructor', minutes: 45 }]) {
    assert.throws(() => pool(labs, { done: none, ...bad }), (e) => e.code === 400);
  }
});

const entry = (key, minutes) => ({ key, minutes, variants: ['v'] });
test('fills the time with up to three different exercises and never goes over', () => {
  const list = [entry('a', 15), entry('b', 20), entry('c', 20), entry('d', 30), entry('e', 25)];
  for (let i = 0; i < 300; i += 1) {
    for (const minutes of [45, 60, 90]) {
      const chosen = pick(list, minutes);
      const total = chosen.reduce((n, e) => n + e.minutes, 0);
      assert.ok(chosen.length >= 1 && chosen.length <= 3);
      assert.ok(total <= minutes);
      assert.equal(new Set(keys(chosen)).size, chosen.length);
      assert.ok(total >= minutes * 0.75 || chosen.length === 3 || !list.some((e) => !chosen.includes(e) && total + e.minutes <= minutes), 'time left that could be used');
    }
  }
});

test('one exercise that fills the time comes alone, and every one can come first', () => {
  assert.deepEqual(pick([entry('a', 40)], 45), [{ key: 'a', minutes: 40, variant: 'v' }]);
  assert.equal(pick([entry('a', 40), entry('b', 5)], 45, () => 0).length, 1);
  const first = new Set(Array.from({ length: 200 }, () => pick([entry('a', 40), entry('b', 40), entry('c', 10)], 45)[0].key));
  assert.deepEqual([...first].sort(), ['a', 'b', 'c']);
});

test('the menu knows how many are left for each choice', () => {
  const list = options(labs, new Set(['lab-08/E1', 'lab-08/E2']));
  const devops = list.find((p) => p.id === 'devops');
  assert.deepEqual(devops.counts[''][45], { fresh: 4, total: 6, minutes: 95 });
  const algorithms = list.find((p) => p.id === 'algorithms');
  assert.deepEqual(algorithms.stacks.map((s) => s.id), ['python', 'java']);
  assert.ok(algorithms.counts.python[60].total < algorithms.counts[''][60].total);
  assert.ok(!JSON.stringify(list).includes('lab-'), 'does not say which exercises');
});
