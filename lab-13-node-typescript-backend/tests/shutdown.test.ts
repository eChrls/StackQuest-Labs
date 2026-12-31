// A2. Every deploy stops the old process with SIGTERM while customers are using it.
import http from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addProduct, closePool, count, lockProducts, resetDatabase, sleep, testPool, waitForBlocked } from './support/database';
import { postOrder, startApi, workingMail } from './support/servers';

const db = testPool();
let api: Awaited<ReturnType<typeof startApi>> | undefined;
let release: (() => Promise<void>) | undefined;
let mug: number;
let mail: Awaited<ReturnType<typeof workingMail>>;

beforeAll(async () => {
  mail = await workingMail();
});

beforeEach(async () => {
  await resetDatabase(db);
  mug = await addProduct(db, 'MUG', 10);
});
afterEach(async () => {
  await release?.();
  release = undefined;
  await api?.stop();
});
afterAll(async () => {
  mail.close();
  await closePool(db);
});

/** A request on a connection of its own, as a new customer would open it. */
const newVisitor = (url: string) =>
  new Promise<string>((resolve) => {
    http
      .get(`${url}/health`, { agent: false }, (res) => {
        res.resume();
        resolve(`answered ${res.statusCode}`);
      })
      .on('error', () => resolve('refused'));
  });

/** The exit of the process, or "still running" after `ms`. */
const exitWithin = (ms: number) =>
  Promise.race([api!.exited.then((exit) => exit.code ?? exit.signal), sleep(ms).then(() => 'still running')]);

/** An order that stays half done until the lock is released. */
async function orderInProgress() {
  release = await lockProducts(db, mug);
  const answer = postOrder(api!.url, [{ productId: mug, quantity: 1 }]).then(
    (response) => response.status,
    () => 'connection lost',
  );
  await waitForBlocked(db, 1);
  // Wrapped, or awaiting this function would wait for the answer too.
  return { status: answer };
}

describe('A2: stopping the API', () => {
  it.each(['SIGTERM', 'SIGINT'] as const)('finishes the order in progress after %s, then exits with code 0', async (signal) => {
    api = await startApi({ MAIL_URL: mail.url });
    const answer = await orderInProgress();
    api.child.kill(signal);
    await sleep(500);
    await release!();
    release = undefined;
    expect(await answer.status).toBe(201);
    expect(await exitWithin(3000)).toBe(0);
    expect(await count(db, 'orders')).toBe(1);
  });

  it('takes no new requests while it finishes the ones it has', async () => {
    api = await startApi({ MAIL_URL: mail.url });
    const answer = await orderInProgress();
    api.child.kill('SIGTERM');
    await sleep(300);
    expect(await newVisitor(api.url)).toBe('refused');
    await release!();
    release = undefined;
    await answer.status;
  });

  it('exits at once when there is nothing to finish', async () => {
    api = await startApi({ MAIL_URL: mail.url });
    await fetch(`${api.url}/api/products`);
    api.child.kill('SIGTERM');
    expect(await exitWithin(2000)).toBe(0);
  });

  it('gives up after SHUTDOWN_TIMEOUT_MS if a request never finishes', async () => {
    api = await startApi({ MAIL_URL: mail.url, SHUTDOWN_TIMEOUT_MS: '1500' });
    const answer = await orderInProgress();
    api.child.kill('SIGTERM');
    expect(await exitWithin(800)).toBe('still running');
    const code = await exitWithin(2500);
    expect(code).not.toBe('still running');
    expect(code).not.toBe(0);
    await answer.status;
  });
});
