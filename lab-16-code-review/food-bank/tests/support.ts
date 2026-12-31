import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';
import { createApp } from '../src/app.ts';
import type { Mailer } from '../src/mailer.ts';

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
export const sent: string[] = [];
export const mailer: Mailer = { async send(to) { sent.push(to); } };
export const app = createApp({ pool, mailer });

export const COORDINATOR = { 'x-role': 'coordinator', 'x-volunteer-id': '1' };
export const as = (volunteer: number) => ({ 'x-role': 'volunteer', 'x-volunteer-id': String(volunteer) });
export const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

/** Empty tables, created with every file of db/, and four volunteers. */
export async function reset(): Promise<void> {
  sent.length = 0;
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  for (const file of (await readdir('db')).sort()) await pool.query(await readFile(`db/${file}`, 'utf8'));
  await pool.query("INSERT INTO volunteers (name, email) SELECT n, lower(n) || '@example.org' FROM unnest(ARRAY['Ana', 'Leo', 'Mia', 'Sam']) AS n");
}

export async function addShift({ place = 'North store', hours = 48, capacity = 2 } = {}): Promise<number> {
  const { rows } = await pool.query('INSERT INTO shifts (place, starts_at, capacity) VALUES ($1, $2, $3) RETURNING id', [place, inHours(hours), capacity]);
  return rows[0].id;
}
