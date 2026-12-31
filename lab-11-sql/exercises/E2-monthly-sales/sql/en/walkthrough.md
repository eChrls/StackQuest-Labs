# Guide: monthly sales

## Diagnosis

The join gives one row per order line, so `count(*)` counts lines and `avg` averages lines. The date
`'2026-06-30'` means midnight at the start of that day. And `GROUP BY` can only produce months that
have rows.

## Step 1: One row per order, and a half-open period

The CTE adds the lines of each order. The filter is `>= start AND < next start`: it works for dates and
timestamps, and needs no knowledge of the last day or of the precision of the column.

## Step 2: Take the months from a calendar

`generate_series` produces the six months and the orders are joined to them. A month without orders
keeps one row with NULL: `count(t.id)` gives 0, `coalesce` gives a revenue of 0, and `avg` stays NULL,
which is right, because there is no average of nothing.

Note that `o.status = 'paid'` lives inside the CTE. In a `WHERE` after the outer join it would remove
the empty months again.

## Follow-up questions

- **Why not `date_trunc('month', ordered_at) = m.starts_at`?** It gives the same result, but a function
  on the column stops an index on `ordered_at` from being used for the range.
- **What about time zones?** With `timestamptz` a month starts at a different instant in each zone.
  Decide which zone the business uses and truncate in it: `ordered_at AT TIME ZONE 'Europe/Madrid'`.
- **How would you add the change over the previous month?** `lag(revenue) OVER (ORDER BY month)` over
  this result. The calendar matters there too: without it, `lag` skips the empty month.
