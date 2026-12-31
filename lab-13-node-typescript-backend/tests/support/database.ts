import { readFile } from 'node:fs/promises';
import pg from 'pg';

export const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://lab13:lab13_dev@127.0.0.1:5432/lab13';

export function testPool(options: pg.PoolConfig = {}): pg.Pool {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 5, connectionTimeoutMillis: 1500, ...options });
  // A test may cut connections that the code under test never gave back.
  pool.on('error', () => {});
  pool.on('connect', (client) => client.on('error', () => {}));
  return pool;
}

/** Empty tables, with nobody left holding a lock from an earlier test. */
export async function resetDatabase(db: pg.Pool): Promise<void> {
  await db.query(
    'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()',
  );
  const schema = await readFile(new URL('../../db/schema.sql', import.meta.url), 'utf8');
  await db.query(`DROP SCHEMA public CASCADE; CREATE SCHEMA public; ${schema}`);
}

/** A pool with a connection that was never returned cannot close: do not wait for it. */
export async function closePool(pool: pg.Pool): Promise<void> {
  await Promise.race([pool.end(), new Promise((resolve) => setTimeout(resolve, 300))]);
}

export async function addProduct(db: pg.Pool, sku: string, stock: number, options: { name?: string; tag?: string; priceCents?: number } = {}) {
  const { name = sku, tag = 'misc', priceCents = 1000 } = options;
  const { rows } = await db.query<{ id: number }>(
    'INSERT INTO products (sku, name, tag, price_cents, stock) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [sku, name, tag, priceCents, stock],
  );
  return rows[0]!.id;
}

export async function stockOf(db: pg.Pool, productId: number): Promise<number> {
  const { rows } = await db.query<{ stock: number }>('SELECT stock FROM products WHERE id = $1', [productId]);
  return rows[0]!.stock;
}

export async function count(db: pg.Pool, table: 'orders' | 'order_items'): Promise<number> {
  const { rows } = await db.query<{ total: number }>(`SELECT count(*)::int AS total FROM ${table}`);
  return rows[0]!.total;
}

/**
 * Locks rows of `products` as another transaction would, so that requests queue up behind the lock.
 * Returns the function that releases it.
 */
export async function lockProducts(db: pg.Pool, ...ids: number[]): Promise<() => Promise<void>> {
  const client = await db.connect();
  await client.query('BEGIN');
  await client.query('SELECT id FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [ids]);
  return async () => {
    await client.query('COMMIT');
    client.release();
  };
}

/** Waits until `howMany` database connections are queued behind a lock, or two seconds. */
export async function waitForBlocked(db: pg.Pool, howMany: number): Promise<void> {
  const end = Date.now() + 2000;
  while (Date.now() < end) {
    const { rows } = await db.query<{ blocked: number }>(
      "SELECT count(*)::int AS blocked FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
    );
    if (rows[0]!.blocked >= howMany) return;
    await sleep(25);
  }
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
