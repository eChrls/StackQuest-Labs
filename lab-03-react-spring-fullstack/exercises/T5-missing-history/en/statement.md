# Captured payments with no history

Auditors found payments marked as `CAPTURED` with no entry in their history. Each one dates from the minutes of last week when the database was rejecting writes to the history table.

## What happens

Every status change writes two things: the new status of the payment and a line in its history (`GET /api/payments/{id}/audit`). When the second write fails, the request fails, but the payment has already changed.

## What should happen

- A payment changes only if its history line is written.
- A history line is written only if the payment changes.
- A failed change answers with an error.

## Rules

- Do not change the API or the database tables.
- Do not change the tests.

## How to investigate

1. Read `PaymentAuditAtomicityTest`: it makes the database itself refuse one of the writes, as in the incident.
2. Press **Test**.
3. In the code, follow one `PATCH` and note each moment at which something becomes permanent.

## It is solved when

- The tests of the exercise are green.
- You can say at which moment the change becomes permanent.
