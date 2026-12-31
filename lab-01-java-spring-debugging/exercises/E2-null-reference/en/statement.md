# A null reference breaks the response

The provider assigns a reference to each payment when it processes it. While a payment is **pending**, that reference does not exist yet.

## What happens

`GET /api/merchants/M1/payments` fails with an internal error. Merchant `M1` has one pending payment, and that single payment is enough to hide all of them.

## What should happen

The query answers with every payment. For the pending one, the reference is absent or `null`, and the others keep theirs.

## Rules

- Do not make up a reference: neither an empty string nor an "N/A".
- The database is correct: the null value is legitimate.
- Do not change the other fields of the response.

## How to investigate

1. Press **Test** and find in the stack trace the first line that belongs to `com.lab1`.
2. Set a breakpoint in that method and compare a captured payment with the pending one.

## Solved when

- The exercise test is green.
- You can explain why the null value is valid and why the code did not expect it.
