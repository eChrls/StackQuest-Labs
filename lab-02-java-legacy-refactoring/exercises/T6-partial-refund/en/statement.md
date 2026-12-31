# Partial refund and concurrency

A merchant can refund a payment in several parts, but **never more than was captured**.

## What you need to build

`POST /api/payments/{paymentId}/refunds`

```json
{ "amount": 25.00 }
```

If accepted, it answers 201 with the created refund: `id`, `paymentId` and `amount`.

## What it answers

| Situation | Response |
|---|---|
| The amount fits in what is left to refund | 201 |
| The amount exceeds what is left | 409 |
| The payment is not in `CAPTURED` status | 409 |
| The payment does not exist | 404 |
| The amount is missing, zero or negative, or has more than two decimals | 400 |

## Rules

- The sum of the refunds never exceeds the payment amount, **even if several arrive at once**.
- The protection must keep working with several copies of the application running. `synchronized` is not valid, even though the test accepts it: it cannot detect it.
- The payment status does not change. The refunded amount is calculated from the `refund` table, which already exists.

## How to start

1. Read `RefundTest`: it covers every row of the table and fires eight simultaneous refunds.
2. Make the tests pass one at a time. Leave the concurrency one for last.

## Solved when

- The exercise tests are green.
- You can explain what happens, step by step, when two refunds arrive at the same instant.
