# The refund queue

Several workers send refunds. Each one takes the next pending request, keeps its transaction open
while it calls the bank, and commits. Some customers have been refunded twice.

## Rules

- A worker takes the oldest pending request (`requested_at`); at the same instant, the lowest `id`.
- It marks it `processing` with its name and gets back `refund_id`. With nothing to take, it gets no
  rows.
- Two workers never get the same request.
- A worker **never waits** for another: it takes the next free request.
- If a worker rolls back, its request is free again.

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

Edit `queries/claim_refund.sql`. It stays one statement. In the terminal,
`python run.py queries/claim_refund.sql worker=ana` runs it on the sample data. The **Test** button
uses real, separate connections, some of them with open transactions.

To watch two sessions yourself, read `tests/test_a2_refund_queue.py`: it shows how.
