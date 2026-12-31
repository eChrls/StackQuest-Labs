# Guide: leaderboard performance

## How to investigate

With `echo=True` you see one `SELECT DISTINCT` followed by one aggregate per merchant: 401 queries
for 400 merchants (the N+1 pattern). `EXPLAIN ANALYZE` on a single aggregate shows a sequential
scan, so every one of those queries reads the whole table.

## Step 1: Let the database do the grouping

Merchants without matching payments produce no group, so the `count > 0` check disappears too.
Only the top rows travel to Python.

## Step 2: Index the filter

`status` alone matches a quarter of the table, which is not selective enough. Together with a
narrow date range it matches well under 1 %, and the planner switches to the index.

## Follow-up questions

- **Why not only an index?** The endpoint would still run hundreds of queries: each faster, but the
  round trips remain.
- **What does the index cost?** Disk, and slower inserts. On a live table create it with
  `CREATE INDEX CONCURRENTLY` to avoid blocking writes.
- **Could the index answer the query alone?** A covering index with `INCLUDE (merchant_id, amount)`
  allows an index-only scan.
- **When would you precompute?** When the window is wide and queried often: a materialised view or a
  daily summary table, accepting some delay.
