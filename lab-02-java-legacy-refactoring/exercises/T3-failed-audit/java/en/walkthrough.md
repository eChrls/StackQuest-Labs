# Guide: failed audit

## What you are being asked

What to do when a **necessary** operation fails. Catching an exception is a decision: you have to know what you do with it.

## Diagnosis

`saveAudit` throws an exception when it cannot save. The `catch` picks it up, writes a warning in the log, marks the payment as processed and returns it. The caller gets a success.

The failure is not entirely lost, because it stays in the log, but nobody using the application can find out.

## Step 1: Let the error out

The `catch` is removed. If the audit fails, the exception leaves `processPayment` before reaching `setProcessed(true)`.

Because the method is `@Transactional`, Spring rolls the transaction back when a `RuntimeException` leaves it. The payment and its audit record are saved together, or neither is saved.

There is another reason not to catch it. With JPA, the `INSERT` is usually sent when the transaction commits, after the method has finished. A `catch` around `save` would not even see that error. The transaction protects in both cases.

## Common mistakes

- Returning the payment unprocessed without saying anything: the test accepts it, but the caller gets a 200 and does not know it must retry.
- Saving the audit record in another transaction: it can leave an audit for a payment that was not processed.
- Catching `Exception` "just in case".

## Alternatives

- **Catch and throw another exception** with your own message, keeping the original as the cause. Useful if the API needs to answer with a specific code.
- **Deferred auditing:** save a pending task in the same transaction. It makes sense if the audit system is external and fails often.

## Follow-up questions

- **Why does `recordAudit` ignore the error?** It is used when rejecting a payment. There, reporting the reason for the rejection matters more than auditing it.
- **What happens to the merchant notification?** It goes out before the audit record is saved, and a sent notification cannot be undone. It should be sent after the transaction commits.
- **Does Spring roll back on any exception?** No. By default, only on unchecked ones and on `Error`. For checked ones you have to say so with `rollbackFor`.
