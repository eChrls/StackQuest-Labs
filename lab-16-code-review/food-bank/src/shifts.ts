import type pg from 'pg';

export interface Shift {
  id: number;
  place: string;
  starts_at: Date;
  capacity: number;
}

export async function listShifts(pool: pg.Pool): Promise<Shift[]> {
  const { rows } = await pool.query<Shift>('SELECT id, place, starts_at, capacity FROM shifts WHERE starts_at > now() ORDER BY starts_at');
  return rows;
}

export async function createShift(pool: pg.Pool, shift: { place: string; startsAt: string; capacity: number }): Promise<Shift> {
  const { rows } = await pool.query<Shift>(
    'INSERT INTO shifts (place, starts_at, capacity) VALUES ($1, $2, $3) RETURNING id, place, starts_at, capacity',
    [shift.place, shift.startsAt, shift.capacity],
  );
  return rows[0]!;
}
