# Wishlist products summary

A dashboard needs a summary of the products customers have added to their wishlists, split by
availability. Write **one MySQL query**.

## Tables

| `products` | Type | Meaning |
|---|---|---|
| `id` | `INT` | Primary key |
| `name` | `VARCHAR(255)` | Product name |
| `price` | `DECIMAL(6,2)` | Price |
| `in_stock` | `SMALLINT` | `1` available, `0` out of stock |

| `wishlists` | Type | Meaning |
|---|---|---|
| `product_id` | `INT` | Product added to a wishlist |
| `customer_email` | `VARCHAR(255)` | Who added it |

## Result, with exactly these columns

| Column | Definition |
|---|---|
| `stock_status` | `In Stock` when `in_stock = 1`, otherwise `Out of Stock` |
| `total_products` | Different products that appear in at least one wishlist |
| `total_wishlist_entries` | Wishlist rows for those products |

## Sample data

| product | in_stock | wishlist rows |
|---|---|---|
| 1 Mechanical Mouse | 1 | 3 |
| 2 Desk Lamp | 1 | 2 |
| 3 Running Watch | 0 | 4 |
| 4 USB Hub | 0 | 1 |

Expected: `In Stock, 2, 5` and `Out of Stock, 2, 5`, in any order.

## Working on it

Write your query in `queries/wishlist_summary.sql`. In the terminal, `python run.py queries/wishlist_summary.sql` prints what it returns on the
sample data. The **Test** button checks it against that data and against other data sets.
