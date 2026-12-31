# Failed audit

Every processed payment must have its audit record. It is a legal requirement: a payment marked as processed **without** an audit record cannot be justified.

## What happens

Processed payments with no audit record have appeared. They coincide with moments when saving audit records failed. All of them are payments without a provider reference.

## What should happen

If the audit record cannot be saved, the payment is **not** left as processed, so it can be retried later.

## Rules

- When auditing works, everything stays the same.
- Do not remove the audit or make it optional.
- You decide how the caller finds out. Be ready to defend it.

## How to investigate

1. Press **Test**: the test simulates an audit that fails.
2. Find in `processPayment` what happens after that failure.

## Solved when

- The exercise tests are green.
- You can explain what happens to the transaction when an exception leaves the method.
