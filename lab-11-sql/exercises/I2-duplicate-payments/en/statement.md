# Duplicate payments

The payment provider sometimes sends the same notification twice and both are stored, so some orders
look paid twice. A colleague wrote a cleanup script and tried it on a copy of the data: it deleted
payments that were not duplicates.

## Rules

- Two payments are the same when they have the same `order_id` and the same `provider_ref`.
- Cash payments have no `provider_ref`. They are never duplicates of each other.
- Of each group of copies keep the one that arrived first (`received_at`); at the same instant, the
  one with the lowest `id`.
- After the script has run, the database itself must reject a new copy. Legitimate payments must
  still be accepted.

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

Edit `queries/remove_duplicates.sql`; it can hold several statements. In the terminal,
`python run.py queries/remove_duplicates.sql` runs it on the sample data and prints the payments that
remain. The **Test** button runs it on small data sets made for each rule.
