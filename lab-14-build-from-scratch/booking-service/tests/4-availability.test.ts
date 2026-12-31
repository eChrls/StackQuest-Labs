import { describe, expect, it } from 'vitest';
import { call, create, newDate, useService } from './support';

useService();

const free = async (room: string, date: string) => call('GET', `/rooms/${room}/availability?date=${date}`);
const slot = (start: string, end: string) => ({ start, end });

describe('4. finding a free slot', () => {
  it('offers the whole day when there are no bookings', async () => {
    const date = newDate();
    const answer = await free('cosmos', date);
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ room: 'cosmos', date, free: [slot('08:00', '20:00')] });
  });

  it('offers the gaps between bookings, in order', async () => {
    const date = newDate();
    await create(date, '13:00', '14:30');
    await create(date, '09:00', '10:00');
    expect((await free('atlas', date)).body.free).toEqual([slot('08:00', '09:00'), slot('10:00', '13:00'), slot('14:30', '20:00')]);
  });

  it('shows no empty gap between meetings back to back or at the edges of the day', async () => {
    const date = newDate();
    await create(date, '08:00', '10:00');
    await create(date, '10:00', '12:00');
    await create(date, '16:00', '20:00');
    expect((await free('atlas', date)).body.free).toEqual([slot('12:00', '16:00')]);
  });

  it('looks only at the room and day asked for', async () => {
    const date = newDate();
    await create(date, '09:00', '10:00', { room: 'borealis' });
    await create(newDate(), '09:00', '10:00');
    expect((await free('atlas', date)).body.free).toEqual([slot('08:00', '20:00')]);
  });

  it('answers 404 for an unknown room and 400 without a valid date', async () => {
    expect((await free('basement', newDate())).status).toBe(404);
    expect((await free('atlas', 'soon')).status).toBe(400);
    expect((await call('GET', '/rooms/atlas/availability')).status).toBe(400);
  });
});
