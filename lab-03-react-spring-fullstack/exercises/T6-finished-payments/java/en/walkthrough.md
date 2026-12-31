# Guide: finished payments change again

## What you are being asked

A small state machine: one starting state and two endings. The code should say exactly that.

## Diagnosis

1. The guard rejects when the payment is not pending **and** the request is not `CAPTURED`.
2. So `FAILED → CAPTURED` and `REFUNDED → CAPTURED` pass.
3. It also accepts `PENDING → REFUNDED` and `PENDING → PENDING`, which nobody asked for.

## Step 1: Allow the two changes and nothing else

The condition names what is allowed: the payment is pending and the request finishes it. Everything else, including statuses that do not exist yet, is a conflict.

## Common mistakes

- **Only checking that the payment is pending.** `PENDING → REFUNDED` still passes.
- **Adding one more `if` per reported case.** The next combination slips through.
- **Hiding the buttons in the page.** The API is what has to say no.
- **400 instead of 409.** The request is well formed; it conflicts with the current state.

## Alternatives

- Put the rule in the domain (`payment.capture()`, `payment.fail()`) or in the enum (`status.canBecome(next)`), so that no other service can skip it.
- A conditional update, `UPDATE payment SET status = ? WHERE id = ? AND status = 'PENDING'`, which also covers two simultaneous requests.

## Follow-up questions

- **Two requests capture and fail the same payment at once. What happens?** Both may read `PENDING` and both write. Use a lock, a version column or a conditional update.
- **Is `PENDING → PENDING` harmless?** It would write a history line for a change that did not happen.
- **How would refunds fit?** As a new allowed change, `CAPTURED → REFUNDED`, probably through its own endpoint with an amount and a reason.
