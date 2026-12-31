# Guide: incremental load and replay

## What happens

Two separate things. The response reports the size of the valid input as "inserted". And the
session has `autoflush=False`, so a row added in this batch is invisible to the lookup until
something flushes it.

## Step 1: Report what was inserted

The loop already counts the rows it adds. The list of valid records includes duplicates, so its
length says nothing about the database.

## Step 2: See the rows of the current batch

`flush` writes the pending row inside the current transaction, so the next `SELECT` sees it. The
batch is still atomic: nothing is visible to others until `commit`.

## Follow-up questions

- **Is this safe with two workers?** No. Both can miss each other's uncommitted rows. A unique
  constraint with `ON CONFLICT DO NOTHING` is the durable answer.
- **How would you speed up a batch of 100,000 events?** One multi-row insert with `ON CONFLICT` and
  `RETURNING`, instead of a query and an insert per event.
- **What is a watermark?** The last position processed (time or offset), used to ask the source only
  for newer data. It reduces replays but does not replace idempotency.
