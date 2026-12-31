# Guide: the refund queue

## Diagnosis

Both workers run the subquery while the row is still `pending` for everyone else, so both choose it.
The second `UPDATE` waits for the first; after the commit it checks its own `WHERE id = ...`, which is
still true, and takes the request again.

## Step 1: Lock the row when you choose it

`FOR UPDATE` in the subquery locks the chosen row. The second worker now waits, sees that the row is no
longer `pending` and moves on. No more double refunds, but every worker queues behind the first one for
as long as the bank takes. A queue with eight workers works like a queue with one.

## Step 2: Skip what is taken

`SKIP LOCKED` leaves out the rows that another transaction holds, so each worker gets a different one
at once. If a worker rolls back or dies, PostgreSQL releases the lock and the row, never committed as
`processing`, is available again.

`SKIP LOCKED` gives an inconsistent view on purpose. It is right for queues and wrong for reports or
balances.

## Follow-up questions

- **What does `NOWAIT` do instead?** It fails at once with an error if the row is locked. The worker
  would have to retry and would hit the same row again.
- **Is it safe to call the bank inside the transaction?** The bank call cannot be rolled back. Usually
  you commit the claim first, call with an idempotency key, then record the result, and reclaim rows
  that stay in `processing` too long.
- **What is a deadlock and how do you avoid it?** Two transactions each waiting for a lock the other
  holds. PostgreSQL aborts one. Lock rows in the same order everywhere and keep transactions short.
- **Which index does this query want?** A partial one: `(requested_at, id) WHERE status = 'pending'`.
