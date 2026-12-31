# Guide: the shop stops taking orders

## What you are being asked

Two faults in the same function: a **connection leak** and a **race condition**. A real interview expects both, and the difference between them.

## Diagnosis

1. `pool.connect()` lends a connection. `release()` is only reached on success. Every `404` or `409` keeps one for ever.
2. When the pool is empty, the next order waits until `connectionTimeoutMillis` and fails. Nothing else in the API can use the database either.
3. The transaction of a leaked connection stays open: `pg_stat_activity` shows `idle in transaction`, holding its locks.
4. Separately, `SELECT stock` followed by `UPDATE stock - n` is *check then act*. In PostgreSQL's default isolation level two transactions can both read the same stock.

## Step 1: One place that always ends the transaction

`inTransaction` takes a connection, runs `BEGIN`, the work and `COMMIT`, runs `ROLLBACK` on any error and releases in `finally`. If even `ROLLBACK` fails, the connection is broken and `release(true)` discards it.

All the queries of the transaction use that `client`: a `pool.query` would go to another connection, outside the transaction. The final read happens afterwards, so that the request never needs two connections at once.

## Step 2: Lock the rows before deciding

`SELECT ... FOR UPDATE` locks the rows until `COMMIT`. A second order waits there and then reads the new stock. Reading all the products of the order in one statement with `ORDER BY id` means that every transaction locks in the same order, so there is no circular wait (**deadlock**).

## Common mistakes

- `release()` in `finally` **without `ROLLBACK`**: the connection returns with the transaction open, and the next request commits the half-done order.
- A check in JavaScript with a `Set` or a mutex: it protects one process only.
- Locking product by product in the order the customer sent: it works until two orders cross.
- A transaction without locks: atomic, but it still oversells.

## Alternatives

- A conditional update, `UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2`, and check that one row changed. No separate read; sort the lines by id to avoid deadlocks.
- `SERIALIZABLE` isolation and retry on error `40001`.
- A `CHECK (stock >= 0)` constraint as a safety net. On its own it turns the race into a `500`.

## Follow-up questions

- **What is the difference between a row lock and a table lock here?** `FOR UPDATE` blocks only the products of this order; other sales continue.
- **What if the payment provider must be called during the checkout?** Never inside the transaction: it would hold locks while waiting for the network. Reserve the stock, commit, charge, then confirm or release.
- **How would you detect a leak in production?** Watch `pool.totalCount`, `idleCount` and `waitingCount`, set `idle_in_transaction_session_timeout`, and alert on connection timeouts.
