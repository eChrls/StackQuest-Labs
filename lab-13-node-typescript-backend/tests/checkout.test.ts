// A1. Orders arrive at the same time, and some of them cannot be served.
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import {
  addProduct,
  closePool,
  count,
  lockProducts,
  resetDatabase,
  stockOf,
  testPool,
  waitForBlocked,
} from './support/database';
import { workingMail } from './support/servers';

/** Used by the tests to look at the database; the API gets a pool of its own. */
const db = testPool();
let pool: ReturnType<typeof testPool> | undefined;

let mail: Awaited<ReturnType<typeof workingMail>>;

beforeAll(async () => {
  mail = await workingMail();
});
afterAll(() => mail.close());
beforeEach(() => resetDatabase(db));
afterEach(async () => {
  if (pool) await closePool(pool);
  pool = undefined;
});

/** The API with `connections` database connections. */
function api(connections: number) {
  pool = testPool({ max: connections, connectionTimeoutMillis: 1000 });
  return createApp({ pool, mailUrl: mail.url, supplierUrl: 'http://127.0.0.1:9' });
}

const order = (app: ReturnType<typeof createApp>, ...lines: [number, number][]) =>
  request(app)
    .post('/api/orders')
    .send({ customerEmail: 'ana@example.com', items: lines.map(([productId, quantity]) => ({ productId, quantity })) });

describe('A1: checkout', () => {
  it('keeps taking orders after many that cannot be served', async () => {
    const mug = await addProduct(db, 'MUG', 1);
    const app = api(2);
    for (let i = 0; i < 6; i += 1) expect((await order(app, [mug, 5])).status).toBe(409);
    for (let i = 0; i < 3; i += 1) expect((await order(app, [999, 1])).status).toBe(404);
    expect((await order(app, [mug, 1])).status).toBe(201);
  });

  it('a rejected order leaves nothing behind', async () => {
    const mug = await addProduct(db, 'MUG', 10);
    const pen = await addProduct(db, 'PEN', 1);
    const tee = await addProduct(db, 'TEE', 10);
    const app = api(1);
    expect((await order(app, [mug, 2], [pen, 9])).status).toBe(409);
    expect((await order(app, [tee, 1])).status).toBe(201);
    expect(await stockOf(db, mug)).toBe(10);
    expect(await count(db, 'orders')).toBe(1);
    expect(await count(db, 'order_items')).toBe(1);
  });

  it('sells the last unit only once', async () => {
    const mug = await addProduct(db, 'MUG', 1);
    const app = api(5);
    const release = await lockProducts(db, mug);
    // The requests start now and queue up behind the lock.
    const answers = Promise.all(Array.from({ length: 4 }, () => order(app, [mug, 1])));
    await waitForBlocked(db, 4);
    await release();
    expect((await answers).map((a) => a.status).sort()).toEqual([201, 409, 409, 409]);
    expect(await stockOf(db, mug)).toBe(0);
    expect(await count(db, 'orders')).toBe(1);
  });

  it('serves two orders that want the same products in a different order', async () => {
    const mug = await addProduct(db, 'MUG', 10);
    const pen = await addProduct(db, 'PEN', 10);
    const app = api(5);
    const release = await lockProducts(db, mug, pen);
    const first = order(app, [mug, 1], [pen, 1]).then((a) => a);
    await waitForBlocked(db, 1);
    const second = order(app, [pen, 1], [mug, 1]).then((a) => a);
    await waitForBlocked(db, 2);
    await release();
    expect([(await first).status, (await second).status]).toEqual([201, 201]);
    expect(await stockOf(db, mug)).toBe(8);
    expect(await stockOf(db, pen)).toBe(8);
  });
});
