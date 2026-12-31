# The overdue reminders report "0 sent"

Every morning a librarian presses a button that calls `POST /api/reminders/overdue`. It e-mails the members whose books are late.

## What happens

The answer comes back at once and says that nothing was sent. Some members do get an e-mail, a moment later. The loans are not always marked as reminded, so next morning they are reminded again. Once, when the mail provider was failing, the whole API restarted.

## What should happen

- The answer arrives when the work is done, with the number of reminders sent and failed.
- Every loan that was reminded is stored with the time (`ReminderSentAt`).
- One rejected address does not stop the others.

## Rules

- Do not change the tests.
- `IEmailSender` stands in for the mail provider. Do not change its contract.

## How to investigate

1. In a terminal: `dotnet run --project src/Library.Api`. It creates the tables and some sample data with one overdue loan.
2. In a second terminal: `curl -s -X POST localhost:5000/api/reminders/overdue`, and watch the log of the first.
3. Press **Test**. The tests of this exercise are in `tests/Library.Tests/ReminderTests.cs`.

## It is solved when

- The tests of the exercise are green.
- You can say what the answer was waiting for before your change, and what it waits for now.
