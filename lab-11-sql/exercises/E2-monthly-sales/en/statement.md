# Monthly sales

The sales chart of the first half of 2026 does not match the books. The number of orders is too high,
the average order is too low, some sales of the end of June are missing and the chart sometimes has
fewer than six bars.

## Rules

- Exactly six rows, `2026-01` to `2026-06`, in order.
- Only orders with status `paid` count. The value of an order is the sum of `quantity * unit_price` of
  its lines. An order always has at least one line.
- `orders`: number of orders placed in the month. `revenue`: their total value, `0` if there is none.
- `average_order_value`: revenue divided by orders, rounded to two decimals, **NULL** in a month
  without orders.

## Result, with exactly these columns

`month` (text, `YYYY-MM`), `orders`, `revenue`, `average_order_value`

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

Edit `queries/monthly_sales.sql`. In the terminal, `python run.py queries/monthly_sales.sql` runs it
on the sample data. The **Test** button checks it against small data sets made for each rule.
