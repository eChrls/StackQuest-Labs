# A captured payment is not recognised

A payment is **captured** when the charge has been made. Processing it means marking it as processed, leaving an audit record and notifying the merchant.

## What happens

`POST /api/payments/{id}/process` rejects payments that are captured in the database. The message says *"Only captured payments can be processed"*.

The odd thing is that the tests with hand-made objects have never seen that error.

## What should happen

Every payment with status `CAPTURED`, from an active merchant and with a positive amount, is processed. It does not matter whether it has a provider reference.

## Rules

- Do not change the data or the rules: pending, failed or refunded payments are still rejected.
- There are other bugs in this class. Only this one is for now.

## How to investigate

1. Press **Test**. The tests read the payment from PostgreSQL.
2. Set a breakpoint in `processPayment` and look at `currentStatus`. The text is the right one.
3. Ask yourself what exactly each condition compares.

## Solved when

- The exercise tests are green.
- You can explain why it failed with the database and not with hand-made objects.
