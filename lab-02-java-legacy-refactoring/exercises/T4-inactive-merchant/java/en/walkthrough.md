# Guide: inactive merchant

## What you are being asked

The **order of validations**. A correct rule is useless if another branch ends the method first.

## Diagnosis

With `merchantIsActive = false` and `hasProviderReference = true`, the long condition becomes:

```
(… || (true && true)) && (true || …)   →   true
```

The method enters an old route, marks the payment as processed and ends. The inactive merchant check is right below and never runs.

## Step 1: Validate before acting

The rejection moves before the branch. From that point on the merchant is known to be active, and everything that talked about inactive merchants is unnecessary:

- The old route can no longer be reached and is deleted.
- The condition is left as "captured and with a reference".

The general rule is to check everything first and only then change something. That way a rejection never leaves half-made changes.

The comparison `currentStatus == CAPTURED` is also suspicious, but it is another bug (T1) and is not touched here.

## Common mistakes

- Adding another condition to one that was already unreadable.
- Repeating the rejection inside the branch and leaving the one below: two copies of the same rule.
- Undoing the change with `setProcessed(false)` instead of not making it.

## Alternatives

- **A method that gathers all the validations** and is called at the start. It is clearer, and it is the path T5 takes.

## Follow-up questions

- **What if someone relied on that old route?** Ask before deleting it. The log writes "old merchant route" every time it is used, so it can be checked in production.
- **What if the merchant is deactivated while the payment is being processed?** The read does not lock it, so it could slip through. If that matters, lock the merchant row or check again at commit.
- **Would a rollback not undo the half-made changes?** Those in the database, yes, if the exception makes the transaction roll back. A notification that has already gone out does not come back. Validating first does not depend on that.
