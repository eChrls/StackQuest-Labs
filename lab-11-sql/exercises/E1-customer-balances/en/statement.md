# Customer balances

Finance uses a report with one row per customer. They say two things: the report has fewer rows than
there are customers, and some customers show more orders than they have.

## Rules

- One row for **every** customer, ordered by `customer_id`.
- `order_count`: their orders that are not cancelled.
- `paid_total`: the sum of the captured payments of those orders, `0` when there is none.
- An order can be paid in more than one part.

## Result, with exactly these columns

`customer_id`, `name`, `order_count`, `paid_total`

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

## Working on it

Edit `queries/customer_balances.sql`. In the terminal, `python run.py queries/customer_balances.sql`
runs it on the sample data. The **Test** button checks it against small data sets made for each rule.
