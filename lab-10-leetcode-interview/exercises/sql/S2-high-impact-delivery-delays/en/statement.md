# High-impact delivery delays

Operations wants the orders whose delay was exceptionally high for the month in which they were
placed. Write **one MySQL query**.

## Table

| `orders` | Type |
|---|---|
| `id` | `INT`, primary key |
| `customer_id` | `VARCHAR(255)` |
| `order_date` | `DATE` |
| `expected_delivery_date` | `DATE` |
| `actual_delivery_date` | `DATE` |

## Rules

- The delay of an order is the days from the expected to the actual delivery.
- The monthly average uses **all** orders placed (`order_date`) in the same year and month,
  rounded to two decimals.
- Return the orders whose delay is **greater than** 5 times that rounded average.

## Result, with exactly these columns

`order_id`, `customer_id`, `delay_days`, `average_monthly_delay`

## Sample data

March 2026 has delays of 2, 10 and 2 days (average 4.67). April has 2, 207, 2, 2, 0 and 0 (average
35.50). Expected: only order `2005` (customer `U005`), `207`, `35.50`.

## Working on it

Write your query in `queries/delivery_delays.sql`. In the terminal, `python run.py queries/delivery_delays.sql` prints what it returns on the
sample data. The **Test** button checks it against that data and against other data sets.
