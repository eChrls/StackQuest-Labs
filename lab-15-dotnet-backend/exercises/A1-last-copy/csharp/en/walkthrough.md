# Guide: the last copy

## What you are being asked

Two **check-then-act** races: on the copies of a book and on the loans of a member. Each request reads, decides in C#, and writes later. Another request can do all of it in between.

## Diagnosis

1. Two requests read `AvailableCopies = 1`. Both pass the check.
2. Both insert a loan, and both write `AvailableCopies = 0`: Entity Framework sends the value, not "one less". This is a **lost update**.
3. The limit is the same story with a `COUNT`.

## Step 1: Check and subtract in one statement

`ExecuteUpdateAsync` sends `UPDATE … SET AvailableCopies = AvailableCopies - 1 WHERE Id = … AND AvailableCopies > 0`. PostgreSQL locks the row while it updates it; a second request waits, checks the condition again with the new value and changes nothing. Zero rows means no copies.

The transaction keeps the counter and the loan together: if saving the loan fails, the copy goes back. Note that the book is now read with `AsNoTracking`: `ExecuteUpdate` does not refresh tracked entities.

## Step 2: One loan at a time for each member

There is no row that holds "how many books this member has", so lock the member: `SELECT … FOR UPDATE`, before counting. Other requests of the same member wait there until the commit, and then count the new loan. Other members are not affected.

## Step 3: The return writes the same counter

The return becomes two updates that do not read first: mark the loan as returned only if it was not, and add one to the counter only in that case. A double click no longer invents a copy.

## Common mistakes

- `lock` or `SemaphoreSlim`: it protects one process. With two instances there are two locks.
- Checking again just before saving: the window is smaller, not closed.
- A concurrency token on the book and no retry: a member is refused while ten copies are on the shelf.
- Protecting the book and forgetting the member.
- Letting the conflict surface as a `500`.

## Alternatives

- **Optimistic concurrency**: a `xmin` row version on `Book` (`IsRowVersion()`), catch `DbUpdateConcurrencyException`, reload and retry a few times. No locks held while the application thinks; better when conflicts are rare.
- **Serializable transactions**: PostgreSQL detects both races and aborts one request with error `40001`, which you must retry.
- An `ActiveLoans` column on the member, updated like the copies.
- A constraint `CHECK ("AvailableCopies" >= 0)` as a last line of defence.

## Follow-up questions

- **Optimistic or pessimistic?** Optimistic assumes conflicts are rare and pays with a retry; pessimistic pays with waiting and can deadlock.
- **Can this design deadlock?** Two transactions that take locks in different orders can. Here every loan locks the member first and the book second.
- **What does `READ COMMITTED` guarantee?** That you do not read uncommitted data. It does not stop another transaction from changing what you have just read.
