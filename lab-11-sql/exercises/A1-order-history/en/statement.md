# Slow order history

Support opens a customer by email and sees their 20 latest orders of a year. With the real volume the
screen is slow for everybody, and the database spends a large part of the day on this one query.

## Rules

- The result stays the same: the orders of that customer in that calendar year, newest first (at the
  same instant, highest `id` first), 20 at most.
- The email is not case sensitive. An email belongs to one customer, whatever its case.
- The work does not grow with the number of orders: a customer with 100,000 orders and a customer with
  five must both be cheap.

## Result, with exactly these columns

`order_id`, `ordered_at`, `status`

## The shop

| Table | Columns |
|---|---|
| `customers` | `id`, `name`, `email`, `created_at` |
| `products` | `id`, `name`, `category`, `price` |
| `orders` | `id`, `customer_id`, `status` (`pending`, `paid`, `cancelled`), `ordered_at` |
| `order_items` | `order_id`, `product_id`, `quantity`, `unit_price` |
| `payments` | `id`, `order_id`, `amount`, `status` (`captured`, `failed`), `provider_ref`, `received_at` |
| `refunds` | `id`, `payment_id`, `amount`, `status` (`pending`, `processing`, `done`), `worker`, `requested_at` |

The full definition is in `schema/schema.sql`.

## How it is checked

The result is checked on a few rows. Then 300,000 orders are loaded, your indexes are created and the
query runs under `EXPLAIN (ANALYZE, BUFFERS)`: it may read **60 pages** at most. Time is not measured.

## Working on it

You may change both `queries/order_history.sql` and `queries/order_history_indexes.sql`. To see the
plan on the large data set:

```sh
python run.py --plan queries/order_history.sql email=customer7@example.com year=2025
```

Try `customer8@example.com` too.
