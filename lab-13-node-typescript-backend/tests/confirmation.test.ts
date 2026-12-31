// E1. The mail service belongs to another company and it is not always well.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addProduct, closePool, resetDatabase, sleep, testPool } from './support/database';
import { fakeService, postOrder, startApi } from './support/servers';

const db = testPool();
let mail: Awaited<ReturnType<typeof fakeService>>;
let api: Awaited<ReturnType<typeof startApi>> | undefined;
/** How the mail service behaves in each test. */
let behaviour: 'fails' | 'hangs' = 'fails';
let received = 0;
let mug: number;

beforeAll(async () => {
  mail = await fakeService((_req, res) => {
    received += 1;
    if (behaviour === 'fails') res.writeHead(503).end();
    else setTimeout(() => res.writeHead(503).end(), 8000).unref();
  });
});
beforeEach(async () => {
  await resetDatabase(db);
  mug = await addProduct(db, 'MUG', 50);
  behaviour = 'fails';
  received = 0;
});
afterEach(() => api?.stop());
afterAll(async () => {
  mail.close();
  await closePool(db);
});

const order = (url: string) => postOrder(url, [{ productId: mug, quantity: 1 }]);

async function until(condition: () => boolean) {
  for (let i = 0; i < 80 && !condition(); i += 1) await sleep(25);
}

describe('E1: confirmation e-mails', () => {
  it('the API keeps running when the mail service fails', async () => {
    api = await startApi({ MAIL_URL: mail.url });
    expect((await order(api.url)).status).toBe(201);
    await until(() => received > 0);
    await sleep(500);
    expect(api.running(), `the API stopped:\n${api.output()}`).toBe(true);
    expect((await order(api.url)).status).toBe(201);
  });

  it('the API keeps running when the mail service cannot be reached', async () => {
    const gone = await fakeService(() => {});
    gone.close();
    api = await startApi({ MAIL_URL: gone.url });
    expect((await order(api.url)).status).toBe(201);
    await sleep(800);
    expect(api.running(), `the API stopped:\n${api.output()}`).toBe(true);
  });

  it('the log says which order was left without its e-mail', async () => {
    api = await startApi({ MAIL_URL: mail.url });
    const created = (await (await order(api.url)).json()) as { id: number };
    const line = new RegExp(`order(\\s*id)?["':=#\\s]*${created.id}\\b`, 'i');
    await until(() => line.test(api!.output()));
    expect(api.output()).toMatch(line);
  });

  it('the customer does not wait for the mail service', async () => {
    api = await startApi({ MAIL_URL: mail.url });
    behaviour = 'hangs';
    const start = Date.now();
    expect((await order(api.url)).status).toBe(201);
    expect(Date.now() - start).toBeLessThan(2000);
  });
});
