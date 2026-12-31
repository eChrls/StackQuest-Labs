# Guide: the order list

## What you are being asked

This is the **N+1 query** problem: one query for the list, then more queries for each element. Each is fast; the number of round trips is what hurts.

## Diagnosis

For a page of N orders with L lines in total: 1 query for the orders, N for their lines, L for the product names and 1 for the total. With 50 orders of 3 lines that is 202.

`await` inside a `for` also runs them one after another, so the latency of the network adds up.

## Step 1: Bring the name with the line

A `JOIN` with `products` returns the name in the same row. The L queries are gone: a page now needs N + 2.

## Step 2: Load the lines of the whole page at once

`itemsOfOrders` receives all the ids and uses `ANY($1::int[])`, one parameter however long the page is. The service groups the lines by order with a `Map`. A page now takes three queries: orders, lines, total.

The `Map` starts with an empty list for every order, so an order without lines still appears.

## Common mistakes

- **`Promise.all` over the orders.** Faster on the clock, same number of queries, and it takes many connections of the pool at once.
- **One big `JOIN` with `LIMIT`.** The limit counts rows, not orders: pages come out short and an order can be cut in half.
- **`INNER JOIN` from orders to lines.** Orders without lines vanish.
- **Loading all lines of the table** and filtering in JavaScript.

## Alternatives

- One query that aggregates the lines with `json_agg` in a `LEFT JOIN LATERAL`: a single round trip, with more SQL to read.
- With an ORM, ask for the relation to be loaded with the list (`include` in Prisma, `relations` in TypeORM) and check the SQL it really sends.
- DataLoader batches the lookups of one tick automatically; common in GraphQL.

## Follow-up questions

- **How would you notice this in production?** Traces or query logs that count statements per request; a number that grows with the page size is the sign.
- **Which index does the new query need?** `order_items (order_id)`, which the schema already has. `EXPLAIN ANALYZE` shows whether it is used.
- **Is `count(*)` free?** No. On a large table it reads many rows; consider a cached or estimated total, or "is there a next page" by asking for one row more.
