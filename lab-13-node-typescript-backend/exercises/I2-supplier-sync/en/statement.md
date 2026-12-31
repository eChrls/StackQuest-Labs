# The supplier sync fails

Every night `POST /api/supplier-sync` copies the stock that the supplier reports for each product. It worked while the shop had a handful of products. Now it answers `502` and the stock stays old.

## What happens

The supplier's logs show a burst of requests from the shop, most of them answered `429 Too Many Requests`.

## What should happen

- The supplier accepts **at most five requests at once**. Never go over it.
- Use those five: the sync must not take longer than needed.
- A product that fails does not stop the others. The answer is `200` with `{"updated": 28, "failed": ["SKU-3", "SKU-17"]}`.
- A slow product does not hold back the others.

## Rules

- Do not change the tests.
- `p-limit` is installed, in case you want it.

## How to investigate

1. In one terminal: `npm run db:reset`, then `npm run fakes`. In another: `npm run dev`.
2. `curl -s -X POST localhost:3000/api/supplier-sync`
3. Press **Test**. The tests of this exercise are in `tests/supplier-sync.test.ts`.

## It is solved when

- The tests of the exercise are green.
- You can explain what starts all the requests at once.
