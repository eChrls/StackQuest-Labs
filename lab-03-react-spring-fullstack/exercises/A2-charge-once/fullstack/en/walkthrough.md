# Guide: customers charged twice

## What you are being asked

"Never twice" cannot be promised by the page: it can be reloaded, duplicated or bypassed. The page avoids needless requests and names its intention; the server, with the database, guarantees the result.

## Diagnosis

1. The service reads the status, calls the provider for most of a second and only then writes. Every request that arrives meanwhile reads `PENDING`.
2. Nothing tells a retry from a new charge.
3. The button stays enabled, and a retry is a new request.

## Step 1: Make the server charge once

Inside one transaction:

1. lock the payment row, so that requests for the same payment queue up;
2. claim the key in `charge_request`, whose primary key makes a second use impossible, also for another payment;
3. if the key was taken, answer what the first request answered;
4. otherwise charge the provider, store the reference and capture.

If the provider fails, the transaction rolls back, the claim disappears and the same key can be retried.

## Step 2: Make the page repeat, not restart

The button is disabled while it works, keeps one key for as long as that payment is on screen, and treats a 409 as news to show: it reads the payment again.

## Common mistakes

- **Only disabling the button.** It covers one of the three complaints.
- **A new key on every click.** The server cannot recognise the retry.
- **`synchronized`.** It works with one copy of the application and fails with two.
- **Checking the key with a `SELECT` and then inserting.** Two requests can both find nothing.
- **Saving the key in its own transaction before charging.** A failed attempt stays "used" for ever.

## Alternatives

- A conditional update to an intermediate status (`PENDING → CHARGING`), committed before calling the provider. No lock is held during the call, at the price of handling payments stuck in `CHARGING`.
- A version column (`@Version`): the second writer fails, but only after it has already charged, unless the version is bumped first.

## What this does not cover

If the application dies after the provider took the money and before the commit, the records disagree. Real providers accept an idempotency key too: send one derived from your payment, and reconcile with their records. Holding a row lock during a slow call also holds a database connection, and the provider call uses a second one: with enough simultaneous charges the pool can run out. Set timeouts.

## Follow-up questions

- **Is it "exactly once"?** No: it is at most once, with safe retries. Exactly once across two systems needs the other one to cooperate.
- **How long should keys be kept?** At least as long as a client may retry, often a day or more.
- **Why 409 and not 200 for another key?** That caller did not make the charge; it must look at the current state.
