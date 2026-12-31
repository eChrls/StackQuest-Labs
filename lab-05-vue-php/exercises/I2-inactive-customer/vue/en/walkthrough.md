# Guide: an inactive customer completes tasks

## What you are being asked

To enforce a business rule where it cannot be skipped, and to leave the database clean when you reject a request.

## Diagnosis

1. A direct `POST` completes the task, so no page can protect it.
2. `complete` reads `c.active` and never looks at it.
3. Both `throw` statements leave the transaction open.

## Step 1: Reject before changing anything

The condition also requires an active customer. It stays inside the transaction, before the `UPDATE`. `index.php` already turns `Forbidden` into a 403.

## Step 2: Close the transaction on every error

A `try` around the whole operation rolls back and throws the same error again. In this web server the connection closes after each request, but a worker or a long-running process would keep the transaction and its locks.

## Common mistakes

- **Checking in the Vue page or in `index.php` only.** The next caller of the service skips it.
- **Updating first and checking later** without rolling back.
- **Answering 200** and doing nothing: the client thinks it worked.

## Alternatives

- Putting the rule in the `UPDATE` (`... WHERE id=? AND EXISTS (SELECT 1 FROM customers WHERE ... active)`) and checking the affected rows makes it atomic in one statement.
- Locking the rows with `SELECT ... FOR UPDATE` in MySQL prevents the customer from being deactivated between the check and the update.

## Follow-up questions

- **What is the difference between 401 and 403?** 401: we do not know who you are. 403: we know, and you may not.
- **The customer id comes from the URL. Is that safe?** No. It should come from the authenticated session.
- **What can happen between the check and the update?** Another transaction deactivates the customer: lock the row or make the update conditional.
