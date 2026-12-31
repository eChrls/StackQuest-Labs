# Lab 15 — C# and .NET backend

A small HTTP API of a public library, in C# on .NET 10 (the current LTS) with ASP.NET Core, Entity Framework Core and PostgreSQL: members, books, loans, fines, reminders and receipts. It works, mostly. Six tickets ask you to fix what a .NET interview asks about.

## Play in the browser

All six exercises are playable in [StackQuest Web](../README.md#play-in-the-browser), with progressive hints and a step-by-step solution. The rest of this page is for working on the Lab in your own editor.

| Exercise | Level | Symptom | Topic |
|---|---|---|---|
| E1 | Easy | The overdue reminders report nothing sent | `async void` and `CancellationToken` |
| E2 | Easy | The sign-up desk gets server errors | Nullable references and model validation |
| I1 | Intermediate | The catalogue search gets slower | Queries evaluated in memory and N+1 |
| I2 | Intermediate | The fines ignore the new rules | Dependency lifetimes and `DbContext` |
| A1 | Advanced | The same copy lent to two people | Concurrency and transactions |
| A2 | Advanced | Receipts disappear on every deploy | `BackgroundService` and graceful shutdown |

`IDisposable` and `decimal` against `double` are not covered here.

## Layout

```text
src/Library.Api/
  Program.cs       services, lifetimes and startup
  Controllers/     HTTP: bind the request, call a service, answer
  Services/        business rules, e-mail and the receipt worker
  Data/            DbContext and sample data
  Domain/          entities
  Contracts/       requests and responses
tests/Library.Tests/   xUnit, one file per ticket plus SmokeTests.cs; a real PostgreSQL
```

## Run

From this folder (Docker only):

```sh
docker compose up --build api                        # API on http://localhost:18115
docker compose --profile test run --rm test          # all tests
```

Without Docker you need the .NET 10 SDK and PostgreSQL: set `ConnectionStrings__Library`, then `dotnet run --project src/Library.Api` and `dotnet test tests/Library.Tests`. The tests use a database of their own, with `_test` at the end of its name, and empty it.

## The editor

In StackQuest Web, C# support is the open build of the extension, [muhammad-sammy.csharp](https://open-vsx.org/extension/muhammad-sammy/csharp), with the OmniSharp server and the netcoredbg debugger, all MIT. Microsoft's C# Dev Kit is licensed only for Visual Studio Code, so it is not used.

## Baseline

The six tickets fail on purpose and are independent: fixing one does not fix another. `SmokeTests.cs` is green from the start and has to stay green. A failure to start PostgreSQL or to restore packages is not part of the challenge.

## Completion criteria

A ticket is done when its test file and the smoke tests pass and you can answer the follow-up questions of its guide.
