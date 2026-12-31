import { describe, expect, it } from 'vitest';
import { booking, call, create, newDate, useService } from './support';

useService();

async function rejected(body: unknown) {
  const answer = await call('POST', '/bookings', body);
  expect(answer.status, JSON.stringify(body)).toBe(400);
  expect(answer.body.error).toEqual(expect.any(String));
}

describe('2. refusing what does not make sense', () => {
  it('accepts a booking at the limits of the rules', async () => {
    const date = newDate();
    expect((await create(date, '08:00', '12:00', { attendees: 4 })).status).toBe(201);
    expect((await create(date, '19:45', '20:00', { attendees: 1 })).status).toBe(201);
  });

  it.each(['room', 'title', 'attendees', 'start', 'end'])('requires %s', async (field) => {
    const body: Record<string, unknown> = booking(newDate(), '09:00', '10:00');
    delete body[field];
    await rejected(body);
  });

  it.each([
    ['an unknown room', { room: 'basement' }],
    ['an empty title', { title: '   ' }],
    ['a title that is not text', { title: 7 }],
    ['nobody attending', { attendees: 0 }],
    ['more people than the room holds', { attendees: 5 }],
    ['half a person', { attendees: 2.5 }],
    ['attendees as text', { attendees: '3' }],
    ['a date without a time', { start: '2027-03-01' }],
    ['text that is not a date', { end: 'tomorrow' }],
  ])('rejects %s', async (_name, change) => {
    await rejected({ ...booking(newDate(), '09:00', '10:00'), ...change });
  });

  it.each([
    ['an end before the start', '10:00', '09:00'],
    ['no duration', '10:00', '10:00'],
    ['more than four hours', '09:00', '13:15'],
    ['a start off the quarter hours', '09:05', '10:00'],
    ['an end off the quarter hours', '09:00', '09:50'],
    ['a start before 08:00', '07:45', '09:00'],
    ['an end after 20:00', '19:00', '20:15'],
  ])('rejects %s', async (_name, from, to) => {
    await rejected(booking(newDate(), from, to));
  });

  it('rejects a booking that goes past midnight', async () => {
    await rejected({ ...booking(newDate(), '19:00', '20:00'), end: '2030-01-01T09:00:00Z' });
  });

  it('rejects a body that is not JSON', async () => {
    await rejected('{"room": "atlas",');
  });

  it('stores nothing when it rejects', async () => {
    const date = newDate();
    await create(date, '09:00', '10:00', { attendees: 99 });
    expect((await call('GET', `/bookings?room=atlas&date=${date}`)).body).toEqual([]);
  });

  it.each(['/bookings', '/bookings?room=atlas', '/bookings?date=2027-01-04', '/bookings?room=atlas&date=soon'])(
    'answers 400 to GET %s',
    async (path) => {
      expect((await call('GET', path)).status).toBe(400);
    },
  );
});
