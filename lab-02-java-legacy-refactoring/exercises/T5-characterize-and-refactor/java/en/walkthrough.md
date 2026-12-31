# Guide: characterize and refactor

## What you are being asked

How to change code you do not fully understand **without breaking whoever depends on it**. The method counts, not only the result.

A characterization test does not say what the code *should* do, but what it **does**. It is a safety net: if a clean-up changes something, it tells you.

## Step 1: Describe what it does today

The tests come from a list of effects: result, payment state, audit records and notifications.

- The two successful paths, with and without a reference.
- The five rejections, each with its audit record and no notification.
- Manual review and its exact limit: 10,000 is not reviewed and 10,000.01 is.
- The rule for merchants whose name starts with "Old".

Writing them reveals a surprise: a payment of more than 10,000 **with a provider reference** never goes to manual review. Is it a bug or a decision? Unknown. Leave it written in a test and ask.

At this point your own tests already catch every broken version. Only the two simplicity checks remain red.

## Step 2: Delete what nobody uses

`merchantRoute`, `isHighValue`, `shouldWriteDiagnostic` and `writeDiagnostic` only call each other. They are private, so nobody else can use them and they can be deleted without risk.

Start here because every line that disappears is one less to understand later.

## Step 3: Separate the decision from the effects

Three changes, which in practice are made one at a time:

1. **The rejections.** `findRejection` returns the reason, if any, and changes nothing. `processPayment` audits and throws the error in a single place.
2. **Manual review.** The exception for payments with a reference moves to `requiresManualReview`, in plain sight and with a comment.
3. **The ending.** With that difference isolated, the two routes are identical and only one remains.

Now `processPayment` reads like a summary: find, reject, review, notify, audit and save.

There is a trap in the rejections: the status is checked twice, before and after the amount and the merchant. It looks repeated, but it decides which reason is given when there are several. With an unknown status and an inactive merchant, today the answer is "Merchant is inactive". Merging the two checks would change that.

## Common mistakes

- Refactoring first and writing the tests afterwards: they then describe the new code.
- Fixing odd behaviour in the middle of the clean-up. If something fails later, you will not know which of the two changes did it.
- Rewriting the whole class at once.
- Checking only what the method returns and forgetting audit records and notifications.

## Alternatives

- **One class per rejection rule.** It makes sense if the rules grow or vary per customer. With five fixed conditions, a method is easier to follow.
- **Comparing with the old version,** as `RefactoringTest` does. Very useful when there are too many combinations to write by hand.

## Follow-up questions

- **When would you stop?** When the next change you are asked for is easy to make. It does not need to be perfect.
- **Are the audit records of rejections saved?** In practice, no. After saving the audit record an exception is thrown, and `@Transactional` rolls everything back. Tests with mocked objects do not see it. It is a good finding to report and fix separately.
- **How would you take it to production?** In several small changes, each with green tests and easy to revert.
