# Guide: duplicate payments

## Diagnosis

The script groups only by the reference, so two orders that share one lose a payment, and all the cash
payments form a single group of NULL. It also keeps the lowest id, which is not always the first copy.

## Step 1: Delete only the extra copies

`row_number` numbers the rows of each `(order_id, provider_ref)` group in the order of the business
rule. Everything after the first is a copy. Rows without a reference are excluded before numbering.

Before running a destructive statement on real data: run it as a `SELECT`, count the rows, and execute
it inside a transaction so that you can look at the result before `COMMIT`.

## Step 2: Make the database refuse the next one

A cleanup without a constraint has to be repeated forever. A unique index on `(order_id,
provider_ref)` rejects the second insert, even when two requests arrive at the same moment, which a
"look first, then insert" check in the application cannot do. PostgreSQL treats NULL values as
distinct, so cash payments are not affected.

The application then writes with `INSERT ... ON CONFLICT DO NOTHING`, and a repeated notification
becomes harmless.

## Follow-up questions

- **How would you create the index on a large live table?** `CREATE UNIQUE INDEX CONCURRENTLY`, which
  does not block writes. It cannot run in a transaction and leaves an invalid index if it fails.
- **What if a copy is referenced by a refund?** The foreign key blocks the delete. Move the reference
  to the kept payment first, in the same transaction.
- **How do you make NULL values collide when you want that?** `UNIQUE NULLS NOT DISTINCT`, available
  since PostgreSQL 15.
