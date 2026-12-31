# The fines ignore the new rules, and fail at busy hours

`GET /api/members/{id}/fines` says what a member owes for late books. The librarians set the price per day with `PUT /api/rules`.

## What happens

- The price was raised on Monday. All week the API has kept answering with the old one, until someone restarted it.
- At busy hours some requests answer `500`. Trying again works.

## What should happen

- A new price applies to the next request.
- Many requests at the same time all get their answer.

## Rules

- Do not change the tests.
- Keep the HTTP contract.
- Restarting the API is not a solution.

## How to investigate

1. In a terminal: `dotnet run --project src/Library.Api`.
2. In a second terminal: `curl -s localhost:5000/api/members/1/fines`, then `curl -i -X PUT localhost:5000/api/rules -H 'Content-Type: application/json' -d '{"loanDays":21,"maxActiveLoans":3,"dailyFine":1}'`, then ask for the fines again.
3. Press **Test**. The tests of this exercise are in `tests/Library.Tests/FineTests.cs`. Read the messages of the three failures.

## It is solved when

- The tests of the exercise are green.
- You can say how long each service of this API lives.
