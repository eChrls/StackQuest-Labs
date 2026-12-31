# Guide: captured payments with no history

## What you are being asked

Two rows that describe one fact must appear together. No ordering of the two writes can guarantee that; only a transaction can.

## Diagnosis

1. `updateStatus` calls `payments.save` and then `audits.save`.
2. The method has no transaction of its own, so each call opens one, and commits before returning.
3. When the second fails, the first is already permanent.

## Step 1: One transaction for the whole operation

`@Transactional` opens a transaction around the method. Both saves join it, and a runtime exception rolls everything back.

## Common mistakes

- **Writing the history first.** Now a failure of the payment leaves history of something that never happened.
- **`try/catch` that restores the old status.** The restore is another write that can fail, and for a moment everybody saw a captured payment.
- **`@Transactional` on a private method**, or calling it from the same class: the proxy is not involved and nothing happens.
- **A checked exception.** By default Spring rolls back only on runtime exceptions and errors; use `rollbackFor`.

## Alternatives

- A database trigger that writes the history. It cannot be forgotten by another application, but the rule becomes invisible from the code.
- `TransactionTemplate`, when only part of a method should be transactional.

## Follow-up questions

- **What if the history had to reach another system?** A transaction does not cover it. Write an event in the same transaction and send it afterwards (outbox pattern).
- **Does the transaction prevent two simultaneous captures?** Not by itself: under `READ COMMITTED` both can read `PENDING`. That needs a lock or a conditional update.
- **Why is a mock-based test weak here?** A mock repository has nothing to roll back, so it can only check the order of the calls.
