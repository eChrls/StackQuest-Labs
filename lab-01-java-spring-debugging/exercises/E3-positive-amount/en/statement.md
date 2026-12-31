# The amount must be positive

The API allows payments of **zero or a negative amount** to be created. A negative payment takes money out of the reports without anyone having made a refund.

## What happens

`POST /api/payments` accepts `0.00` and `-10.00`, and saves them.

## What should happen

Both are rejected with **HTTP 400** and nothing is saved. A positive amount, however small, is still accepted.

## Rules

- The amount must be strictly greater than zero.
- The rejection happens when the request is received, not when saving.
- The response says which field is wrong.

## How to investigate

1. Press **Test** and see which HTTP code was expected and which one arrived.
2. Look at how a request without a merchant or a status is rejected today.

## Solved when

- The exercise tests are green.
- You can explain why the rule is there and not only in the database.
