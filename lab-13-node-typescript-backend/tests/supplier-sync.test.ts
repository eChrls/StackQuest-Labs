// I2. The supplier is a real company with a real limit: five requests at once.
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { addProduct, closePool, resetDatabase, stockOf, testPool } from './support/database';
import { fakeService } from './support/servers';

const PRODUCTS = 30;
const db = testPool();
let supplier: Awaited<ReturnType<typeof fakeService>>;
let app: ReturnType<typeof createApp>;
let ids: number[];

let open = 0;
let most = 0;
let asked: string[] = [];
let broken = new Set<string>();
let slow: string | null = null;
/** How many products had been asked for when the slow one answered. */
let askedBeforeSlow = 0;

beforeAll(async () => {
  supplier = await fakeService((req, res) => {
    const sku = decodeURIComponent(req.url!.split('/').pop()!);
    if (open >= 5) return void res.writeHead(429).end();
    open += 1;
    most = Math.max(most, open);
    asked.push(sku);
    setTimeout(
      () => {
        open -= 1;
        if (sku === slow) askedBeforeSlow = asked.length;
        if (broken.has(sku)) return void res.writeHead(500).end();
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ stock: 42 }));
      },
      sku === slow ? 1500 : 40,
    );
  });
  app = createApp({ pool: db, mailUrl: 'http://127.0.0.1:9', supplierUrl: supplier.url });
});
beforeEach(async () => {
  await resetDatabase(db);
  ids = [];
  for (let i = 1; i <= PRODUCTS; i += 1) ids.push(await addProduct(db, `SKU-${i}`, 1));
  [open, most, asked, broken, slow, askedBeforeSlow] = [0, 0, [], new Set(), null, 0];
});
afterAll(async () => {
  supplier.close();
  await closePool(db);
});

const sync = () => request(app).post('/api/supplier-sync').expect(200);

describe('I2: supplier sync', () => {
  it('updates every product without going over the limit of the supplier', async () => {
    const answer = await sync();
    expect(answer.body).toEqual({ updated: PRODUCTS, failed: [] });
    expect(most).toBeLessThanOrEqual(5);
    expect(await Promise.all(ids.map((id) => stockOf(db, id)))).toEqual(ids.map(() => 42));
  });

  it('uses the five requests the supplier allows', async () => {
    await sync();
    expect(most).toBe(5);
  });

  it('a product that fails does not stop the others', async () => {
    broken = new Set(['SKU-3', 'SKU-17']);
    const answer = await sync();
    expect(answer.body.updated).toBe(PRODUCTS - 2);
    expect([...answer.body.failed].sort()).toEqual(['SKU-17', 'SKU-3']);
    expect(await stockOf(db, ids[2]!)).toBe(1);
    expect(await stockOf(db, ids[29]!)).toBe(42);
  });

  it('a slow product does not hold back the others', async () => {
    slow = 'SKU-1';
    await sync();
    expect(askedBeforeSlow, 'products asked for while the slow one was still waiting').toBe(PRODUCTS);
  });
});
