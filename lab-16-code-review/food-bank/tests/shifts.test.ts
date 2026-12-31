import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { addShift, app, as, COORDINATOR, inHours, reset } from './support.ts';

beforeEach(reset);

test('lists the shifts to come, the nearest first', async () => {
  await addShift({ place: 'South store', hours: 72 });
  await addShift({ place: 'North store', hours: 24 });
  await addShift({ place: 'Yesterday', hours: -24 });
  const { body } = await request(app).get('/shifts').set(as(2));
  expect(body.map((s: { place: string }) => s.place)).toEqual(['North store', 'South store']);
});

test('only a coordinator creates shifts', async () => {
  const shift = { place: 'North store', startsAt: inHours(48), capacity: 3 };
  expect((await request(app).post('/shifts').set(as(2)).send(shift)).status).toBe(403);
  expect((await request(app).post('/shifts').set(COORDINATOR).send(shift)).status).toBe(201);
  expect((await request(app).post('/shifts').set(COORDINATOR).send({ ...shift, capacity: 0 })).status).toBe(400);
});
