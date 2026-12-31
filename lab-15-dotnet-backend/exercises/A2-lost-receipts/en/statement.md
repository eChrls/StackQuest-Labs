# Loan receipts disappear on every deploy

When a book is borrowed, the API answers at once and a background service e-mails the receipt afterwards. The library deploys during opening hours: the platform sends `SIGTERM` to the old process and, some seconds later, kills it if it is still there.

## What happens

After each deploy some members did not get their receipt. Nothing is in the log.

## What should happen

When the application is asked to stop:

1. The receipts that are waiting, and the one being sent, are sent.
2. An application with nothing to do stops at once.
3. There is a limit: `HostOptions.ShutdownTimeout` (the setting `ShutdownTimeoutSeconds`). When it runs out, a send that is still in progress is cancelled, and each receipt that could not be sent is written to the log.

## Rules

- Do not change the tests.
- No fixed waits: stop as soon as the work is done.

## How to investigate

1. In a terminal: `dotnet run --project src/Library.Api`.
2. In a second one, borrow a few books quickly: `for i in 2 3 4; do curl -s -X POST localhost:5000/api/loans -H 'Content-Type: application/json' -d "{\"memberId\":2,\"bookId\":$i}"; done`, then press `Ctrl+C` in the first at once.
3. Press **Test**. The tests of this exercise are in `tests/Library.Tests/ShutdownTests.cs`.

## It is solved when

- The tests of the exercise are green.
- You can say what each `CancellationToken` of a `BackgroundService` means.
