# Guide: best sellers by category

## Diagnosis

`row_number` gives different numbers to equal rows and the database chooses the order among them. And
the percentage is calculated after `WHERE`, so its total is the total of the three rows that survived.

## Step 1: Ties

| units | `row_number` | `rank` | `dense_rank` |
|---|---|---|---|
| 9 | 1 | 1 | 1 |
| 5 | 2 | 2 | 2 |
| 5 | 3 | 2 | 2 |
| 2 | 4 | 4 | 3 |

The rule "1, 2, 2, 4" is `rank`. `dense_rank` would let a fourth product in as third.

## Step 2: The share, before the filter

The order of evaluation is `FROM`, `WHERE`, `GROUP BY`, `HAVING`, window functions, `ORDER BY`,
`LIMIT`. A window function only sees the rows that are left at its step. Calculating the share inside
the CTE and filtering outside keeps the whole category in view.

## Follow-up questions

- **Why can't you write `WHERE rank() OVER (...) <= 3`?** Window functions run after `WHERE`, so they
  are only allowed in `SELECT` and `ORDER BY`. That is why the filter needs a CTE or a subquery.
- **What changes if you add `ORDER BY` inside `sum(...) OVER`?** It becomes a running total, with a
  default frame up to the current row and its ties.
- **How would you get the single latest order of each customer?** `row_number` partitioned by customer,
  ordered by date and id, keeping 1; or `DISTINCT ON (customer_id)` in PostgreSQL.
