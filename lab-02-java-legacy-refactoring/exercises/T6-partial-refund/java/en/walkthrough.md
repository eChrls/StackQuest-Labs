# Guide: partial refund and concurrency

## What you are being asked

Two things: whether you can build a small feature guided by the tests, and whether you see that a rule about a **sum** does not hold by itself when requests are simultaneous.

## Step 1: Refund one at a time

- `RefundController` receives the request. The annotations on `RefundRequest` reject with a 400 the amounts that are missing, not positive or have more than two decimals.
- `RefundService` finds the payment (404), checks its status (409) and compares the amount with what is left (409).
- `totalRefunded` adds up in the database. With `coalesce`, a payment without refunds gives zero and not null.

Money is handled with `BigDecimal` and compared with `compareTo`. With `double` phantom cents appear, and `equals` treats 25.0 and 25.00 as different.

All tests now pass except the concurrency one. With eight refunds of 25 at once, this happens:

| Refund A | Refund B |
|---|---|
| Reads the sum: 75 | |
| | Reads the sum: 75 |
| It fits, saves 25 | |
| | It fits, saves 25 |

125 has been refunded from a payment of 100. `@Transactional` does not prevent it: each transaction does not see what the other has not yet committed.

## Step 2: Queue on the payment row

`findForUpdate` reads the payment with `SELECT … FOR UPDATE`. The first one locks the row, and the others wait on that line until it commits. When their turn comes, they read the updated sum.

You cannot lock "the sum", nor refunds that do not exist yet. You lock something they all share and that is always there: the payment row. Refunds of other payments do not wait.

The order is essential: **lock first and read the sum afterwards**.

## Common mistakes

- Locking after calculating what is left: the figure may already be stale.
- Using `synchronized`: it only protects within one copy of the application.
- Loading every refund into memory to add them up.
- Always saving and correcting afterwards if it went over.

## Alternatives

- **Store the refunded amount on the payment** and update it with a condition: `UPDATE … SET refunded = refunded + :x WHERE refunded + :x <= amount`. It is fast and safe, but adds a value that has to be kept equal to the sum.
- **`SERIALIZABLE` isolation:** PostgreSQL detects the conflict and cancels one of the transactions. The application has to know how to retry.
- **Optimistic locking with `@Version`:** you have to force every refund to change the payment's version, and also retry.

## Follow-up questions

- **What if the client does not receive the response and repeats?** Two valid refunds would be created. It needs an idempotency key per request, as in exercise A2 of lab 01.
- **Can there be a deadlock?** Not here, because each transaction locks a single row. If several had to be locked, always in the same order.
- **What if the refund depends on an external provider?** Do not call over the network with the row locked. Save it as pending, commit the transaction and send it afterwards.
