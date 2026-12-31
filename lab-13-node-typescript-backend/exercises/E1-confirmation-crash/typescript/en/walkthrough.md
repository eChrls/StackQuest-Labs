# Guide: the API goes down after some orders

## What you are being asked

A secondary task (an e-mail) takes down the whole service. You have to find why an error that seems to be caught is not, and keep the response fast while you fix it.

## Diagnosis

1. The log of the dead process ends with `Error: The mail service answered 503`, from `sendEmail`.
2. The route has a `try/catch` around `sendConfirmation`, yet the message of the `catch` is not there.
3. `sendConfirmation` is `async`. Calling it returns at once with a pending promise, the `try` block ends, and the handler answers the customer. The failure happens later, when nobody is inside a `try` any more.
4. A rejected promise without a handler is an **unhandled rejection**. Since Node 15 the default is to throw it, which ends the process.

Express 5 passes the errors of an `async` handler to the error middleware, but only if the handler's own promise is rejected. This promise was never returned nor awaited.

## Step 1: Give the background task its own error handler

`.catch()` attaches the handler to the promise itself, so it works whenever the failure arrives. The order is already committed, so the right answer is still `201`; the failure is logged with the order number, which is what someone needs to send the e-mail again.

## Common mistakes

- **`await sendConfirmation(...)`.** The crash goes away, but now a slow mail service makes every purchase slow, and a failing one returns an error for an order that was stored. The customer tries again and buys twice.
- **`process.on('unhandledRejection', () => {})`.** It hides this failure and every other one, with no clue about which order was affected.
- **`try { sendConfirmation(...) } catch`**, again: without `await` it cannot work.

## Alternatives

- Store a "confirmation pending" row in the same transaction as the order and let a worker send it, with retries (the *outbox* pattern). That survives a restart; `.catch()` does not retry anything.
- A job queue (BullMQ, a cloud queue) does the same with more machinery.
- The `no-floating-promises` rule of typescript-eslint finds this kind of line before it reaches production.

## Follow-up questions

- **What is the difference between `uncaughtException` and `unhandledRejection`?** The first is a synchronous error that reached the event loop; the second a promise nobody handled. In both cases the safe reaction is to log and restart, not to carry on.
- **Is `void sendConfirmation(...)` enough?** No. It only tells the linter that the omission is intended; a rejection is still unhandled.
- **What would you do if the e-mail must never be lost?** The outbox pattern: the intention to send is part of the order's transaction, and sending is retried until it works. The receiver must then tolerate a duplicate.
