# The same copy lent to two people

`POST /api/loans` lends a book: `{ "memberId": 1, "bookId": 2 }`. It answers `201` with the loan, or `409` if there are no copies left or the member already has the maximum number of books.

## What happens

On Saturdays the shelves and the database disagree. A book with one copy has been lent to two members. A member with a limit of three books went home with five, having used the self-service machine and the desk at the same moment.

## What should happen

- A book is never lent more times than it has copies.
- While there are copies, nobody is refused.
- A member never goes over the limit, however many requests arrive at once.
- The counter of available copies always matches the loans.
- A request that cannot be served answers `409`, never `500`.

## Rules

- Do not change the tests.
- The library runs **two copies of the API** on the same database. A protection that lives in the memory of one of them (`lock`, `SemaphoreSlim`, a dictionary) does not count, even if you find a way to make the tests accept it.

## How to start

1. Press **Test**. The tests of this exercise are in `tests/Library.Tests/ConcurrentLoanTests.cs`: they start two instances of the API and fire requests at once.
2. Write on paper what two simultaneous requests for the last copy read and write, step by step.

## It is solved when

- The tests of the exercise are green.
- You can explain what stops the second request, and at which line it waits or fails.
