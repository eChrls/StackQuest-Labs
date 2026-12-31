# Guide: customer balances

## Two different problems

The missing rows and the high counts have separate causes. An inner join drops every customer without
an order or without a captured payment. And joining orders with payments repeats an order once per
payment, so `count` counts rows, not orders.

## Step 1: Keep every customer

`LEFT JOIN` keeps the customer and fills the other side with NULL. The status filters move into `ON`:
a `WHERE p.status = 'captured'` runs after the join and removes the NULL rows again, which turns the
outer join back into an inner one. `count(o.id)` ignores NULL, so it gives 0, and `coalesce` does the
same for the sum.

## Step 2: One row per order

The payments are added per order in a CTE first. Each order now joins with at most one row, so neither
the count nor the sum is multiplied.

`count(DISTINCT o.id)` would also repair the count. It does nothing for a sum of an order column, and
`sum(DISTINCT amount)` is wrong: two real payments of the same amount would be added once. Aggregating
before the join is the habit that always works.

## Follow-up questions

- **What is the difference between `count(*)` and `count(o.id)` here?** `count(*)` counts rows,
  including the NULL row of a customer without orders, so it would say 1.
- **How do you find customers without orders only?** `NOT EXISTS`, or `LEFT JOIN ... WHERE o.id IS
  NULL`. Avoid `NOT IN` with a column that can hold NULL: it returns no rows at all.
- **How do you detect fan-out early?** Check the number of rows before grouping, and ask of each join
  whether it can match more than one row.
