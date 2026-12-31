# Guide: reporting performance in PostgreSQL

## What you are being asked

To improve something that works, **with evidence and without breaking it**. Saying "it is faster now" is not enough: you have to show what changed in the work being done.

## Diagnosis

The service asks for every payment of the merchant and loops over them. Hibernate creates one object per row. The cost grows with the payments, although the response always has three numbers.

## Step 1: Let PostgreSQL do the adding

A single query calculates all three figures with conditional aggregates. The result arrives in `MerchantTotals`, an interface that Spring Data fills from the aliases of the query.

Two details:

- `count(case when … then 1 end)` counts only the rows that match, because it ignores nulls.
- `sum` over no rows returns null. `coalesce(…, 0)` turns it into zero.

Because it is a single query, the three figures belong to the same instant.

The test you added in I2 changes: it used to fake the list of payments and now it fakes the totals. The rule about which statuses count has moved into the query, and the test with a database covers it.

## Step 2: An index, after looking at the plan

With few rows, PostgreSQL scans the whole table, and that is the right choice. To decide, you need volume. In the terminal, inside `psql`:

```sql
INSERT INTO merchants SELECT 'C' || g, 'Merchant ' || g FROM generate_series(1, 200) g;
INSERT INTO payments
SELECT gen_random_uuid(), 'C' || (g % 200 + 1), 10.00,
       CASE WHEN g % 7 = 0 THEN 'FAILED' ELSE 'CAPTURED' END, 'REF', now()
FROM generate_series(1, 300000) g;
ANALYZE payments;

EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FILTER (WHERE status = 'CAPTURED'),
       sum(amount) FILTER (WHERE status = 'CAPTURED'),
       count(*) FILTER (WHERE status = 'FAILED')
FROM payments WHERE merchant_id = 'C7';
```

An `Aggregate` node appears: the sum happens in the database. Below it there is a sequential scan (`Seq Scan`) that reads all 300,000 rows to keep 1,500. That does justify an index by merchant.

The index starts with `merchant_id`, because it is the filter, and includes `status` and `amount` so it can answer without going to the table. PostgreSQL does not create indexes just because there is a foreign key, which is why it was missing.

Create the index by hand in `psql`, run `VACUUM payments;` and repeat the `EXPLAIN`. Now an `Index Only Scan` appears. In our test it went from reading 2,806 blocks to 11.

Without the `VACUUM`, PostgreSQL still visits the table to check that each row is visible, and the gain is much smaller: about 1,510 blocks. In production `autovacuum` does this on its own.

## Common mistakes

- Running three queries: more round trips and figures from different moments.
- Proving the improvement with a stopwatch on your computer.
- Adding the index without looking at the plan. Every index takes space and slows writes down.
- Forgetting `coalesce`: a merchant without payments would return a null total.

## Alternatives

At very high volume the totals are stored already calculated, in a table updated with each payment or in a materialised view. In exchange they can lag behind or cause waits on write.

## Follow-up questions

- **When would PostgreSQL not use the index?** When a merchant owns a large part of the table: reading it all is cheaper.
- **How would you create it in production?** With `CREATE INDEX CONCURRENTLY`, so that writes are not blocked. It cannot run inside a transaction, so that migration is configured separately.
- **How would you monitor it?** With `pg_stat_statements` and the 95th percentile time of this query.
