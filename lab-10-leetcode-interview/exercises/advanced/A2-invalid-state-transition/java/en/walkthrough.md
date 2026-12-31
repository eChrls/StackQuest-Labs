# Guide: invalid state transition

## What happens

The service checks that the new status exists, not that the transfer can move to it from where it
is.

## Step 1: Guard the transition in the service

The rule lives in the service, so it applies to the controller, jobs and message consumers alike.
Blocking only `COMPLETED` to `PENDING` would leave the other impossible moves open.

## Follow-up questions

- **What if two requests finish the same transfer at once?** Both can read `PENDING`. Add a `@Version`
  field (optimistic locking) or update with `WHERE status = 'PENDING'`.
- **How would you model more states?** An enum that declares which targets each state allows, in one
  place, with a test for every pair.
- **Should repeating the current status fail?** It depends on the contract. For retried messages it
  is often friendlier to accept it as a no-op.
