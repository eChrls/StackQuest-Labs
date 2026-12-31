import { describe, expect, it } from 'vitest';
import { call, create, newDate, useService } from './support';

useService();

describe('3. one meeting at a time', () => {
  it.each([
    ['the same hours', '10:00', '12:00'],
    ['a start inside it', '11:00', '13:00'],
    ['an end inside it', '09:00', '11:00'],
    ['a booking inside it', '10:30', '11:30'],
    ['a booking around it', '09:00', '13:00'],
  ])('answers 409 to %s', async (_name, from, to) => {
    const date = newDate();
    expect((await create(date, '10:00', '12:00')).status).toBe(201);
    const answer = await create(date, from, to);
    expect(answer.status).toBe(409);
    expect(answer.body.error).toEqual(expect.any(String));
    expect((await call('GET', `/bookings?room=atlas&date=${date}`)).body).toHaveLength(1);
  });

  it('allows meetings back to back', async () => {
    const date = newDate();
    await create(date, '10:00', '11:00');
    expect((await create(date, '11:00', '12:00')).status).toBe(201);
    expect((await create(date, '09:00', '10:00')).status).toBe(201);
  });

  it('allows the same hours in another room or on another day', async () => {
    const date = newDate();
    await create(date, '10:00', '11:00');
    expect((await create(date, '10:00', '11:00', { room: 'borealis' })).status).toBe(201);
    expect((await create(newDate(), '10:00', '11:00')).status).toBe(201);
  });

  it('frees the hours of a cancelled booking', async () => {
    const date = newDate();
    const first = await create(date, '10:00', '11:00');
    await call('DELETE', `/bookings/${first.body.id}`);
    expect((await create(date, '10:00', '11:00')).status).toBe(201);
  });

  it('books a slot once when many ask at the same moment', async () => {
    const date = newDate();
    const answers = await Promise.all(Array.from({ length: 10 }, () => create(date, '10:00', '11:00')));
    expect(answers.filter((a) => a.status === 201)).toHaveLength(1);
    expect(answers.filter((a) => a.status === 409)).toHaveLength(9);
  });
});
