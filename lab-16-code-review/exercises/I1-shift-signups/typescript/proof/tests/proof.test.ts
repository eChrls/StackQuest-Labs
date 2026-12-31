/** One proof per problem of review.yaml. Never copied to a session. */
import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { sendReminders } from '../src/reminders.ts';
import { signUp } from '../src/signups.ts';
import { addShift, app, as, COORDINATOR, pool, reset } from './support.ts';

beforeEach(reset);

test('problem_1 the last place goes to one volunteer', async () => {
  await Promise.all(Array.from({ length: 5 }, () => pool.query('SELECT pg_sleep(0.05)')));
  for (let round = 0; round < 10; round += 1) {
    const shift = await addShift({ capacity: 1 });
    await Promise.allSettled([1, 2, 3, 4].map((volunteer) => signUp(pool, shift, volunteer)));
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM signups WHERE shift_id = $1', [shift]);
    expect(rows[0].n).toBe(1);
  }
});

test('problem_2 the order is not a door to the database', async () => {
  await addShift();
  await request(app).get('/shifts').query({ sort: 'starts_at; DELETE FROM shifts' }).set(as(2));
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM shifts');
  expect(rows[0].n).toBe(1);
});

test('problem_3 the answer waits for the emails', async () => {
  const shift = await addShift({ hours: 12 });
  await signUp(pool, shift, 2);
  await signUp(pool, shift, 3);
  const done: string[] = [];
  const slow = { async send(to: string) { await new Promise((r) => setTimeout(r, 30)); done.push(to); } };
  await sendReminders(pool, slow, 24);
  const sentBeforeTheAnswer = done.length;
  await new Promise((r) => setTimeout(r, 200));
  expect(sentBeforeTheAnswer).toBe(2);
});

test('problem_4 capacity 0 closes a shift', async () => {
  const shift = await addShift({ capacity: 2 });
  const { body } = await request(app).patch(`/shifts/${shift}`).set(COORDINATOR).send({ capacity: 0 });
  expect(body.capacity).toBe(0);
});

test('problem_5 the list does not read every sign-up of the food bank', async () => {
  await addShift();
  const old = await addShift({ hours: -24 });
  await pool.query("INSERT INTO volunteers (name, email) SELECT 'V', n || '@example.org' FROM generate_series(1, 500) AS n");
  await pool.query('INSERT INTO signups SELECT $1, id FROM volunteers', [old]);
  const query = pool.query.bind(pool) as (...args: unknown[]) => Promise<{ rows: unknown[] }>;
  let read = 0;
  Object.assign(pool, { query: async (...args: unknown[]) => { const result = await query(...args); read += result.rows.length; return result; } });
  try { await request(app).get('/shifts').set(as(2)); } finally { Object.assign(pool, { query }); }
  expect(read).toBeLessThan(10);
});
