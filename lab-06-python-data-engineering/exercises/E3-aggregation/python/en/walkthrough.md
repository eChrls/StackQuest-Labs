# Guide: merchant report

## What happens

The endpoint accepts `status` and even echoes it back, but the query only filters by merchant. A
response that repeats your filter is very easy to trust.

## Step 1: Filter by the requested status

The filter belongs in SQL so that the database adds up only the rows that matter. Hardcoding
`CAPTURED` would fix the first row of the table above and break the second.

## Follow-up questions

- **Should an unknown status be a 404?** Better a validation error: declare `status` with the same
  `Literal` type as the schema and FastAPI answers 422.
- **Which index would help?** One on `(merchant_id, status)`, so the database reads only the rows it
  has to add.
- **Why `coalesce`?** `SUM` of no rows is `NULL`, not zero.
