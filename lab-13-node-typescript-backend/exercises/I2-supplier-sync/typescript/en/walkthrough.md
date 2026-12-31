# Guide: the supplier sync

## What you are being asked

Do many asynchronous tasks with a **bounded concurrency**, and treat each result on its own.

## Diagnosis

1. `products.map(async ...)` starts every request immediately. With 30 products, 30 requests are open at once.
2. The supplier answers `429` from the sixth on.
3. `Promise.all` rejects at the first error. The other calls are not cancelled: they go on, and some still write to the database after the endpoint has answered `502`.

## Step 1: Never more than five at once

`pLimit(5)` returns a function that queues tasks and keeps five running. When one ends, the next starts, so a slow product only occupies one of the five places.

## Step 2: Report each failure and keep the rest

`Promise.allSettled` never rejects: it returns, for each product in the same order, whether it worked. The failed SKUs are logged and returned, and the answer is `200` because the sync did its job.

## Common mistakes

- **A `for` loop with `await`.** It respects the limit and takes five times as long.
- **Groups of five with `Promise.all`.** Each group waits for its slowest member while four places are idle.
- **Retrying the `429` in a loop.** It hammers the supplier and can get the shop blocked.
- **A new limiter for each product.** Every limiter allows five, so nothing is limited.

## Alternatives

- Without a library: start five "workers" that take products from a shared array until it is empty.

  ```ts
  const queue = [...products];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let product; (product = queue.shift()); ) await update(product);
  }));
  ```

  Each worker needs its own `try/catch`.
- A queue with a rate limit (BullMQ) when the limit is per second or shared by several processes.

## Follow-up questions

- **Two copies of the API run the sync: is the limit still respected?** No, the limiter is per process. It needs a shared limiter (for example in Redis) or a single worker that owns the sync.
- **What would you retry?** Timeouts, `429` and `5xx`, a few times, with exponential back-off and random jitter, honouring `Retry-After`. Not `404`.
- **Why do the calls have a timeout?** Without one, a request that never answers keeps a place for ever, and five of those stop the sync.
