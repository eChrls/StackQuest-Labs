# Guide: high-impact delivery delays

## What is being asked

Comparing each row with an aggregate of its group, which takes two stages: compute the group values,
then join them back to the rows.

## Step 1: Average delay per month

`DATEDIFF(actual, expected)` is positive when the delivery is late. Grouping by year *and* month
keeps January 2025 apart from January 2026.

## Step 2: Compare each order with its month

The CTE is joined back by year and month, so every order sits next to its own average. The
comparison is strict, as required.

## Follow-up questions

- **Could you use a window function?** Yes: `AVG(...) OVER (PARTITION BY YEAR(order_date),
  MONTH(order_date))` in a subquery, then filter outside, because window functions are not allowed
  in `WHERE`.
- **Is the average a good baseline?** Outliers raise it, as order 2005 does. A median or a percentile
  is more robust.
- **What about orders not yet delivered?** `actual_delivery_date` is NULL, `AVG` ignores them and
  they never qualify. Say so, or compare with today.
