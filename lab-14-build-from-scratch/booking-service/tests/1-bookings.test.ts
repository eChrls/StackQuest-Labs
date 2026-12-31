import { describe, expect, it } from 'vitest';
import { booking, call, create, newDate, useService } from './support';

useService();

describe('1. booking a room', () => {
  it('creates a booking and returns it with an id', async () => {
    const date = newDate();
    const answer = await create(date, '09:00', '10:00');
    expect(answer.status).toBe(201);
    expect(answer.body).toEqual({ id: expect.anything(), ...booking(date, '09:00', '10:00') });
  });

  it('gives each booking its own id', async () => {
    const date = newDate();
    const first = await create(date, '09:00', '10:00');
    const second = await create(date, '11:00', '12:00');
    expect(second.body.id).not.toBe(first.body.id);
  });

  it('reads a booking by its id', async () => {
    const created = await create(newDate(), '09:00', '10:00');
    const answer = await call('GET', `/bookings/${created.body.id}`);
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual(created.body);
  });

  it('answers 404 for a booking that does not exist', async () => {
    expect((await call('GET', '/bookings/nothing-here')).status).toBe(404);
  });

  it('lists the bookings of a room on a day, earliest first', async () => {
    const date = newDate();
    await create(date, '15:00', '16:00', { title: 'Later' });
    await create(date, '09:00', '10:00', { title: 'Sooner' });
    await create(date, '11:00', '12:00', { room: 'borealis' });
    await create(newDate(), '11:00', '12:00', { title: 'Another day' });
    const answer = await call('GET', `/bookings?room=atlas&date=${date}`);
    expect(answer.status).toBe(200);
    expect(answer.body.map((b: { title: string }) => b.title)).toEqual(['Sooner', 'Later']);
  });

  it('cancels a booking', async () => {
    const date = newDate();
    const created = await create(date, '09:00', '10:00');
    expect((await call('DELETE', `/bookings/${created.body.id}`)).status).toBe(204);
    expect((await call('GET', `/bookings/${created.body.id}`)).status).toBe(404);
    expect((await call('GET', `/bookings?room=atlas&date=${date}`)).body).toEqual([]);
    expect((await call('DELETE', `/bookings/${created.body.id}`)).status).toBe(404);
  });
});
