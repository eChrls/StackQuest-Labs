# Lab 14 — Build from scratch

Two take-home style exercises: requirements, an almost empty folder and acceptance tests. Nothing to debug; the design is yours.

| Exercise | Level | Time | Build |
|---|---|---|---|
| I1 | Intermediate | 75 min | An HTTP service for meeting room bookings (TypeScript) |
| A1 | Advanced | 90 min | A command-line tool that turns meter readings into invoices (Python) |

## Play in the browser

Both are playable in [StackQuest Web](../README.md#play-in-the-browser), with progressive hints and a guide that builds a solution in steps.

## Or in your own editor

The statement is in `exercises/<exercise>/en/statement.md`. Write your code in `booking-service/` or `meter-billing/` and run, from this folder:

```sh
docker compose run --rm --build booking-test
docker compose run --rm --build billing-test
```

The booking tests run `npm start` and talk to the port in `PORT`; the billing tests run `python main.py`. Nothing else about your code matters to them.

## Baseline

Every acceptance test that needs behaviour fails at the start: the service listens on nothing and the program only says it is not written.

## How a reviewer would look at it

Beyond green tests: are the rules in one recognisable place, are errors handled once and clearly, are the edges (back to back, half a cent, a bad line) deliberate, and can you say what you would do next with another day?

## Completion criteria

All tests of the exercise green, and an answer for each follow-up question of its guide.
