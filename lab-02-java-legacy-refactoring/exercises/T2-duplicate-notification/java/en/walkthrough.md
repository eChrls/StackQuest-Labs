# Guide: duplicate notification

## What you are being asked

Whether you can locate and check a **side effect**: something the method does that does not show in what it returns.

## Diagnosis

The Mockito message says almost everything: it expected one call to `notifyProcessed` and there were two, on the same line of the processor. The notification service does not resend anything by itself.

There are two paths. Payments without a reference go through `shouldNotifyMerchant` and notify once. Those with a reference enter another branch earlier, and there the call is written twice on a line with five statements.

## Step 1: Leave a single call

The repeat is deleted. That is the whole change: the branch still marks the payment, notifies, saves the audit record and saves the payment.

Resist reorganising the line now. A small fix is reviewed in seconds; mixed with a clean-up, it is not.

## Common mistakes

- Deleting both calls or removing the notification from the wrong branch: that is why there is a test for each path.
- Filtering repeats inside the notification service: it hides the bug and adds state where none was needed.
- Changing the test so that it accepts two calls.

## Alternatives

- **A single notification point** for every path. It would make this bug impossible, and it is what the refactoring in T5 achieves. To do it safely, you need tests first.

## Follow-up questions

- **What if the process is repeated by a retry?** The payment is already marked as processed and is rejected, so there is no second notification.
- **What if the notification goes out but the transaction rolls back?** The merchant would know about a payment that is not recorded as processed. It is usually solved by saving the pending notification in the same transaction and sending it afterwards. This is known as the *outbox* pattern.
- **What does a mock not tell you here?** It counts the calls to the service, not the messages that reach the merchant. If the network fails and the sender retries, the merchant can still get two. That is why notifications usually carry an identifier that the receiver can use to discard repeats.
