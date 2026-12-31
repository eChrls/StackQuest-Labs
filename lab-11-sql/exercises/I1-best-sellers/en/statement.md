# Best sellers by category

The home page shows the top three products of each category. Product managers complain that a product
with the same sales as another appears or disappears at random, and that the percentages shown next to
the three products always add up to 100, even in categories that sell many other things.

## Rules

- A sale is a line of a `paid` order. `units` is the total quantity sold of the product.
- Products without sales do not appear.
- `position` is the place inside the category by units. Products with the same units have the same
  position, and the next position skips: 1, 2, 2, 4.
- Show every product with position 3 or better, ties included.
- `share_pct`: the units of the product as a percentage of **all** units sold in its category,
  rounded to one decimal.
- Order by `category`, `position`, `product`.

## Result, with exactly these columns

`category`, `product`, `units`, `position`, `share_pct`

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

Edit `queries/best_sellers.sql`. In the terminal, `python run.py queries/best_sellers.sql` runs it on
the sample data. The **Test** button checks it against small data sets made for each rule.
