// E2. Everything in a query string is text, and anyone can write it.
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { addProduct, closePool, resetDatabase, testPool } from './support/database';

const db = testPool();
const app = createApp({ pool: db, mailUrl: 'http://127.0.0.1:9', supplierUrl: 'http://127.0.0.1:9' });

beforeAll(async () => {
  await resetDatabase(db);
  await addProduct(db, 'MUG', 5, { tag: 'kitchen' });
  await addProduct(db, 'LAMP', 0, { tag: 'office' });
  await addProduct(db, 'PEN', 2, { tag: 'office' });
});
afterAll(() => closePool(db));

const skus = async (query: string) => {
  const answer = await request(app).get(`/api/products${query}`).expect(200);
  return answer.body.data.map((p: { sku: string }) => p.sku);
};

describe('E2: catalogue filters', () => {
  it('inStock=true lists what can be bought', async () => {
    expect(await skus('?inStock=true')).toEqual(['MUG', 'PEN']);
  });

  it('inStock=false lists what is sold out', async () => {
    expect(await skus('?inStock=false')).toEqual(['LAMP']);
  });

  it('pages with limit and offset', async () => {
    expect(await skus('?limit=1&offset=1')).toEqual(['LAMP']);
    expect(await skus('?limit=100')).toEqual(['MUG', 'LAMP', 'PEN']);
  });

  it.each([
    'inStock=yes',
    'inStock=',
    'tag=office&tag=kitchen',
    'q=a&q=b',
    'limit=0',
    'limit=-1',
    'limit=1.5',
    'limit=101',
    'limit=ten',
    'offset=-1',
    'offset=0.5',
  ])('answers 400 with a validation error to ?%s', async (query) => {
    const answer = await request(app).get(`/api/products?${query}`);
    expect(answer.status).toBe(400);
    expect(answer.body.error).toBe('validation_error');
  });
});
