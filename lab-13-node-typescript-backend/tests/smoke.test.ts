// What already works and has to keep working.
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { addProduct, closePool, resetDatabase, stockOf, testPool } from './support/database';
import { fakeService } from './support/servers';

const db = testPool();
let services: Awaited<ReturnType<typeof fakeService>>;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  services = await fakeService((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ stock: 7 }));
  });
  app = createApp({ pool: db, mailUrl: services.url, supplierUrl: services.url });
});
beforeEach(() => resetDatabase(db));
afterAll(async () => {
  services.close();
  await closePool(db);
});

describe('Guard: the shop API', () => {
  it('answers the health check', async () => {
    await request(app).get('/health').expect(200, { status: 'ok' });
  });

  it('creates an order, takes the stock and lets you read it', async () => {
    const mug = await addProduct(db, 'MUG', 10, { name: 'Mug', priceCents: 900 });
    const created = await request(app)
      .post('/api/orders')
      .send({ customerEmail: 'ana@example.com', items: [{ productId: mug, quantity: 3 }] })
      .expect(201);
    expect(created.body).toMatchObject({ totalCents: 2700, items: [{ productId: mug, name: 'Mug', quantity: 3, unitPriceCents: 900 }] });
    expect(await stockOf(db, mug)).toBe(7);
    const read = await request(app).get(`/api/orders/${created.body.id}`).expect(200);
    expect(read.body.items).toHaveLength(1);
  });

  it('rejects an order without enough stock', async () => {
    const mug = await addProduct(db, 'MUG', 1);
    const answer = await request(app)
      .post('/api/orders')
      .send({ customerEmail: 'ana@example.com', items: [{ productId: mug, quantity: 2 }] })
      .expect(409);
    expect(answer.body.error).toBe('out_of_stock');
  });

  it('answers 404 for an order that does not exist', async () => {
    await request(app).get('/api/orders/999').expect(404);
  });

  it('filters the catalogue by tag, whatever the capitals', async () => {
    await addProduct(db, 'MUG', 1, { tag: 'kitchen' });
    await addProduct(db, 'PEN', 1, { tag: 'office' });
    const answer = await request(app).get('/api/products?tag=Kitchen').expect(200);
    expect(answer.body.data.map((p: { sku: string }) => p.sku)).toEqual(['MUG']);
  });

  it('copies the stock of the supplier', async () => {
    const mug = await addProduct(db, 'MUG', 1);
    const answer = await request(app).post('/api/supplier-sync').expect(200);
    expect(answer.body).toEqual({ updated: 1, failed: [] });
    expect(await stockOf(db, mug)).toBe(7);
  });
});
