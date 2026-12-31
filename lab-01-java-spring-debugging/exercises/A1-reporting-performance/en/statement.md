# Reporting performance in PostgreSQL

The merchant summary you built in I2, already done here, works. But one merchant has reached a million payments and the query **loads all million into memory to return three numbers**.

## What you need to achieve

- PostgreSQL does the calculations and the application receives only the result.
- The response is exactly the same as before, including the 404.

## Rules

- Do not change the API contract.
- Time limits are not evidence: they depend on the computer. The evidence is how many payments are loaded and which plan PostgreSQL follows.
- Add an index only if the execution plan shows that it helps.

## How to investigate

1. Press **Test**: the test counts how many `Payment` entities the application loads.
2. After testing, the database stays available in the editor terminal. Type `psql` to get in.
3. Put `EXPLAIN (ANALYZE, BUFFERS)` in front of a query to see how it runs.

## Solved when

- The exercise tests are green.
- You have looked at the plan with a lot of data and can explain it.
- You can justify whether an index is needed.
