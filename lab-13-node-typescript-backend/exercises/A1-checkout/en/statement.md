# The shop stops taking orders

Yesterday a popular mug sold out during a campaign. Minutes later the shop could not take any order, not even for other products, until someone restarted the API. In the morning, the warehouse found two more orders for the last mugs than there were mugs.

## What happens

- After some "out of stock" answers, `POST /api/orders` starts answering `500`.
- Customers who buy at the same moment can buy the same unit.

## What should happen

- A rejected order (`404`, `409`) changes nothing in the database, and the API keeps working, however many there are.
- A unit is sold once, however many customers ask for it at the same moment.
- Two orders for the same products succeed if there is stock for both, whatever the order of their lines.

## Rules

- Do not change the tests.
- Several copies of the API run behind a load balancer: a lock in the memory of one process is not enough.
- Do not make the pool bigger to hide the problem.

## How to investigate

1. Read `createOrder` from top to bottom and follow what happens when it throws half way.
2. In a terminal: `npm run db:reset`, `npm run dev`, then order a sold-out product (`productId` 2) more than ten times and try another one. `psql -c "SELECT state, query FROM pg_stat_activity WHERE datname = 'lab13'"` shows what each connection is doing.
3. Press **Test**. The tests of this exercise are in `tests/checkout.test.ts`.

## It is solved when

- The tests of the exercise are green.
- You can explain what a connection of the pool has to do with a transaction.
