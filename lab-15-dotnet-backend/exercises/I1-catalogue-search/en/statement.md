# The catalogue search gets slower with every book

The public catalogue calls `GET /api/books?q=...&page=1&pageSize=20`. With the first hundred books it was instant. The library now has thousands, and the database team sees thousands of statements for one search.

## What happens

The answers are right. The work behind them grows with the size of the catalogue, not with the size of the page.

## What should happen

- The same answer as today: the books whose title or author contains the text, ignoring capitals, ordered by title, each with its author, its available copies and the number of holds; plus `pageNumber`, `pageSize` and `total`.
- What the reader types is searched as written: `100%` finds "100% Wool" and not "1000 Ships".
- A page needs at most **three** queries, and reads from the database little more than the rows that it shows.

## Rules

- Do not change the tests.
- Keep the HTTP contract.
- No cache: the list must show the current data.

## How to investigate

1. In `src/Library.Api/appsettings.json`, set `Microsoft.EntityFrameworkCore.Database.Command` to `Information`: every statement appears in the log.
2. In a terminal: `dotnet run --project src/Library.Api`, and in another `curl -s 'localhost:5000/api/books?q=the&pageSize=2'`.
3. Press **Test**. The tests of this exercise are in `tests/Library.Tests/CatalogueSearchTests.cs`.

## It is solved when

- The tests of the exercise are green.
- You can say which part of a LINQ query runs in the database and which in the application.
