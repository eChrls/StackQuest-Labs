// Empties the database and loads the sample data: npm run db:reset
import { readFile } from 'node:fs/promises';
import { loadConfig } from '../src/config';
import { createPool } from '../src/db';

const pool = createPool(loadConfig().DATABASE_URL);
const sql = (name: string) => readFile(new URL(`../db/${name}`, import.meta.url), 'utf8');

await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await pool.query(await sql('schema.sql'));
await pool.query(await sql('seed.sql'));
await pool.end();
console.log('Database ready');
