# Idempotent concurrent captures

The provider notifies the application when it captures a payment. If it does not get an answer in time, **it repeats the notification**, and sometimes two copies arrive at once. Each capture must be applied exactly once.

## What you need to build

`POST /api/payments/{paymentId}/capture-callback`

```json
{ "eventId": "evt-123", "providerReference": "PROVIDER-900" }
```

`eventId` identifies the notification and is the same in all its repeats.

## What it answers

| Situation | Response |
|---|---|
| First notification for a pending payment | 200. The payment becomes captured and stores the reference |
| The same notification repeated, also at the same time | 200, with no new effect |
| The same `eventId` with another payment or reference | 409 |
| A different notification for a payment that is no longer pending | 409 |
| A payment that does not exist | 404 |
| `eventId` or `providerReference` is missing | 400 |

## Rules

- The protection must keep working if the application restarts or several copies are running. `synchronized` and an in-memory map are not valid, even though the tests accept them: they cannot detect it.
- The received notification and the payment change are saved together, or neither is saved.

## How to start

1. Read `CaptureCallbackTest`: it checks every row of the table and fires simultaneous notifications.
2. Solve one notification at a time first. Then think about what happens if two go through each check at once.

## Solved when

- The exercise tests are green.
- You can explain what prevents a double capture if two notifications arrive at the same instant.
