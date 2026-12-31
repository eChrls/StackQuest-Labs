# The order list gets slower every week

The back office of the shop shows orders with `GET /api/orders?page=1&pageSize=50`. On the first day it was instant. The database team complains: opening one page sends more than a hundred statements to PostgreSQL.

## What happens

The answer is correct. It is just more work than it should be, and it grows with the size of the page.

## What should happen

- The same answer as today: the orders of the page, newest first, each with its lines and the names of the products, plus `page`, `pageSize` and `total`.
- An order without lines is listed with `"items": []`.
- A page needs at most **four** queries, and as many for 2 orders as for 100.

## Rules

- Do not change the tests.
- Keep the HTTP contract. `GET /api/orders/:id` keeps working.
- No cache: the list must show the current data.

## How to investigate

1. In a terminal: `npm run db:reset`, then `npm run dev`, and `curl -s 'localhost:3000/api/orders?pageSize=2'`.
2. Count the statements: put a `console.log` next to each query in `src/data` and load one page.
3. Press **Test**. The tests of this exercise are in `tests/order-list.test.ts`.

## It is solved when

- The tests of the exercise are green.
- You can say how many queries a page needed before and how many it needs now.
