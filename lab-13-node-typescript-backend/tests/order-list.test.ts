// I1. The list is the same with ten orders as with a million; the work to build it should be too.
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { addProduct, closePool, resetDatabase, testPool } from './support/database';

const db = testPool();
const app = createApp({ pool: db, mailUrl: 'http://127.0.0.1:9', supplierUrl: 'http://127.0.0.1:9' });
const ORDERS = 25;
let withoutLines: number;

beforeAll(async () => {
  await resetDatabase(db);
  const mug = await addProduct(db, 'MUG', 100, { name: 'Mug', priceCents: 900 });
  const pen = await addProduct(db, 'PEN', 100, { name: 'Pen', priceCents: 200 });
  // Order n has two lines: n mugs and one pen.
  await db.query(
    "INSERT INTO orders (customer_email, total_cents) SELECT 'c' || n || '@example.com', n * 900 + 200 FROM generate_series(1, $1::int) n",
    [ORDERS],
  );
  await db.query(
    `INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents)
     SELECT o.id, p.id, CASE WHEN p.id = $1 THEN o.id ELSE 1 END, p.price_cents
     FROM orders o JOIN products p ON p.id IN ($1, $2) ORDER BY o.id, p.id`,
    [mug, pen],
  );
  // A cancelled order: all its lines were removed.
  const { rows } = await db.query("INSERT INTO orders (customer_email, total_cents) VALUES ('empty@example.com', 0) RETURNING id");
  withoutLines = rows[0].id;
});
afterAll(() => closePool(db));

const page = async (query: string) => (await request(app).get(`/api/orders${query}`).expect(200)).body;

async function queriesFor(query: string) {
  const spy = vi.spyOn(pg.Client.prototype, 'query');
  try {
    await page(query);
    return spy.mock.calls.length;
  } finally {
    spy.mockRestore();
  }
}

describe('I1: the order list', () => {
  it('pages over orders, newest first, each with all its lines', async () => {
    const body = await page('?page=2&pageSize=3');
    expect(body).toMatchObject({ page: 2, pageSize: 3, total: ORDERS + 1 });
    expect(body.data.map((o: { id: number }) => o.id)).toEqual([23, 22, 21]);
    expect(body.data[0].items).toEqual([
      { productId: 1, name: 'Mug', quantity: 23, unitPriceCents: 900 },
      { productId: 2, name: 'Pen', quantity: 1, unitPriceCents: 200 },
    ]);
    expect(body.data[0]).toMatchObject({ customerEmail: 'c23@example.com', status: 'confirmed', totalCents: 20900 });
    expect(body.data[0].createdAt).toEqual(expect.any(String));
  });

  it('keeps an order that has no lines', async () => {
    const body = await page('?pageSize=2');
    expect(body.data[0]).toMatchObject({ id: withoutLines, items: [] });
    expect(body.data).toHaveLength(2);
  });

  it('answers an empty page after the last one', async () => {
    expect((await page('?page=99')).data).toEqual([]);
  });

  it('needs the same number of queries for 2 orders as for 26', async () => {
    const small = await queriesFor('?pageSize=2');
    const large = await queriesFor('?pageSize=26');
    expect(large, `${small} queries for 2 orders and ${large} for 26`).toBe(small);
  });

  it('needs no more than four queries for a page', async () => {
    expect(await queriesFor('?pageSize=26')).toBeLessThanOrEqual(4);
  });
});
