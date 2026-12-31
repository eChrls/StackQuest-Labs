# Guide: wishlist products summary

## What is being asked

A join followed by a grouped summary. The trap is that the join repeats each product once per
wishlist row.

## Step 1: Join and group

`INNER JOIN` keeps only products that somebody wished for, and `CASE` turns the flag into the
label. This already counts the wishlist rows.

## Step 2: Count products once

`COUNT(*)` counts joined rows. `COUNT(DISTINCT p.id)` counts different products, however many
times each one repeats.

## Follow-up questions

- **What would a LEFT JOIN change?** Products without wishlists would appear: they would add to
  `total_products`, and `COUNT(*)` would count them as one entry.
- **How do you show a status with zero entries?** `LEFT JOIN` and `COUNT(w.product_id)`, which
  ignores NULL.
- **Which index helps?** One on `wishlists(product_id)`; MySQL creates it with the foreign key.
