# Guide: idempotent concurrent captures

## What you are being asked

An operation is **idempotent** if repeating it changes nothing more. It is a common requirement when receiving notifications over a network, because the sender cannot tell "it did not arrive" from "it arrived, but the answer was lost".

There are two different things to solve: remembering what has already been done, and stopping two simultaneous notifications from slipping through together.

## Step 1: Record every notification in the database

The `payment_capture_events` table stores each notification with `event_id` as the primary key. It is durable evidence: it survives restarts and every copy of the application shares it.

`CaptureService.capture` does everything in one transaction:

1. Find the payment; if it does not exist, 404.
2. If the notification is already stored, check that it is for the same payment and the same reference. If it matches, answer successfully without doing anything; if not, 409.
3. If the payment is not pending, 409.
4. Save the notification and mark the payment as captured.

The order of 2 and 3 matters: on a repeat the payment is already captured, and checking the status first would give a 409 to a correct notification.

Notifications one at a time already work. Simultaneous ones do not: two can pass the check before either has saved.

## Step 2: Make the second notification wait

The payment is now read with a write lock, which in PostgreSQL is `SELECT … FOR UPDATE`. The second notification waits on that line until the first commits. When it continues, it finds the stored notification and follows the repeat path.

The lock is on that row only: notifications for other payments do not wait.

One case remains that the lock does not cover: the same `eventId` at once for **two different payments**, which lock different rows. There the primary key acts: one of the two cannot be saved, its whole transaction rolls back and the answer is 409.

For that, saving must always **insert**. With an identifier set by hand, Spring Data's `save()` first looks for an existing one and, if it finds it, updates it: the second payment would overwrite the first one's notification and both would be captured. `CaptureEvent` implements `Persistable` and always declares itself new, so `save()` inserts and PostgreSQL can reject the duplicate.

## Common mistakes

- Using `synchronized` or an in-memory map: with two copies of the application it stops protecting.
- Checking and saving without a lock, trusting that they "almost never" coincide.
- Locking after checking: the check may already be false.
- Saving the notification in another transaction: if the payment change fails, the notification stays marked as applied and the capture is lost.
- Assuming that `save()` inserts: with your own identifiers it can overwrite.
- Testing concurrency with calls one after another: they never coincide.

## Alternatives

- **Insert first:** `INSERT … ON CONFLICT DO NOTHING` and check whether it inserted. It avoids the explicit lock, but splits the logic between SQL and Java.
- **Optimistic locking with `@Version`:** the second one fails and retries. Better when collisions are rare.

## Follow-up questions

- **What if everything is saved but the answer never arrives?** The provider repeats, the notification is already stored and it gets a 200. This is exactly the case the design is for.
- **Do notifications have to be kept forever?** At least for as long as the provider may repeat them.
- **How do you know the notification comes from the provider?** By verifying its signature. It is not asked here, but in production it is essential.
