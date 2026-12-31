# The catalogue filters answer the wrong thing

The catalogue page of the shop calls `GET /api/products`. The web team reports odd answers, and the error log has `500`s from addresses that people edited by hand or that a crawler invented.

## What happens

- `?inStock=false` should list the sold-out products. It lists the ones that can be bought.
- Some addresses answer `500`.
- Others accept values that make no sense.

## What should happen

| Parameter | Accepted | Default |
|---|---|---|
| `inStock` | `true` (stock above zero) or `false` (sold out) | not filtered |
| `tag` | one text, capitals do not matter | not filtered |
| `q` | one text, part of the name | not filtered |
| `limit` | whole number from 1 to 100 | 20 |
| `offset` | whole number from 0 | 0 |

Anything else (another value, or the same parameter twice) answers `400` with `{"error": "validation_error", ...}`. No request must answer `500`.

## Rules

- Do not change the tests.
- Keep the shape of a valid answer.
- Reject wrong values: do not silently replace them.

## How to investigate

1. In a terminal: `npm run db:reset`, then `npm run dev`.
2. Try the addresses of the report:

   ```sh
   curl -s 'localhost:3000/api/products?inStock=false'
   curl -s 'localhost:3000/api/products?limit=-1'
   curl -s 'localhost:3000/api/products?tag=office&tag=kitchen'
   ```

3. Press **Test**. The tests of this exercise are in `tests/catalogue-filters.test.ts`.

## It is solved when

- The tests of the exercise are green.
- You can explain why TypeScript did not warn about any of these.
