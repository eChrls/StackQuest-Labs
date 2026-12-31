# The status filter is ignored

Operations reviews the captured payments of each merchant every day. They ask for the captured ones only and **get all of them**.

## What happens

- `GET /api/merchants/{id}/payments?status=CAPTURED` also returns failed and pending payments.
- `?status=MADEUP` causes an internal error.

## What should happen

- With `status`, only payments in that status arrive.
- Without `status`, all of them keep arriving.
- A status that does not exist is rejected with **HTTP 400**: the request is wrong, the server has not failed.

## Rules

- The order does not change: most recent first.
- The database does the filtering. Do not load every payment and discard afterwards.

## How to investigate

1. Press **Test** and see how many payments were expected and how many arrive.
2. Follow the value of `status` from the controller to the query. At which point is it no longer used?

## Solved when

- The exercise tests are green.
- You can point to the exact layer where the filter was lost.
