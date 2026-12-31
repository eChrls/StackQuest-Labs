# Lab 13 — Node.js and TypeScript backend

A small HTTP API of an online shop, in strict TypeScript with PostgreSQL: products, orders, confirmation e-mails and a stock sync with a supplier. It works, mostly. Six tickets ask you to fix what a real backend interview asks about.

## Play in the browser

All six exercises are playable in [StackQuest Web](../README.md#play-in-the-browser), with progressive hints and a step-by-step solution. The rest of this page is for working on the Lab in your own editor.

| Exercise | Level | Symptom | Topic |
|---|---|---|---|
| E1 | Easy | The API goes down after some orders | Promises and errors |
| E2 | Easy | The catalogue filters answer the wrong thing | Validation at the boundary |
| I1 | Intermediate | The order list gets slower every week | N+1 queries and pagination |
| I2 | Intermediate | The supplier sync fails | Bounded concurrency |
| A1 | Advanced | The shop stops taking orders | Transactions, connections and locks |
| A2 | Advanced | Orders are lost on every deploy | Graceful shutdown |

Blocking the event loop and idempotency are not covered here; idempotency is in Lab 01 (A2).

## Why Express

Express 5 is the framework a candidate is most likely to meet in a take-home test or an existing service. It is small, so the exercises are about Node and not about the framework, and version 5 forwards the errors of `async` handlers to the error middleware, which removes an old class of bugs and leaves the ones that still happen. NestJS and Fastify are good choices too; their conventions would hide part of what these exercises practise (validation, for one).

Validation is Zod, database access is `pg` with plain SQL, and tests are Vitest with Supertest.

## Layout

```text
src/
  server.ts        process: configuration, pool, listening, signals
  app.ts           createApp({ pool, mailUrl, supplierUrl })
  routes/          HTTP: parse the request, call a service, answer
  services/        business rules
  data/            SQL
  clients/         mail service and supplier
  validation.ts    Zod schemas
db/                schema and sample data
scripts/           db:reset and the fake mail service and supplier
tests/             one file per ticket, plus smoke.test.ts
```

## Run

From this folder (Docker only):

```sh
docker compose up --build api                        # API on http://localhost:18113
docker compose --profile test run --rm test          # type check and all tests
```

The test command empties the database of the Lab. Without Docker you need Node 24 and PostgreSQL: `npm ci`, set `DATABASE_URL`, then `npm run db:reset`, `npm run fakes` and `npm run dev`.

## Baseline

The six tickets fail on purpose and are independent: fixing one does not fix another. `tests/smoke.test.ts` is green from the start and has to stay green. A failure to start PostgreSQL or to install packages is not part of the challenge.

## Mentor notes

Root causes, for who wants to teach the Lab: E1 a promise neither awaited nor caught; E2 `z.coerce` and an `as` cast; I1 queries inside loops; I2 `Promise.all` over `map`; A1 a connection released only on success and a check-then-act on the stock; A2 `process.exit` in the signal handler. The full explanations are in each `exercises/*/typescript/en/walkthrough.md`.

## Completion criteria

A ticket is done when its test file and the smoke tests pass, `npm run typecheck` is clean and you can answer the follow-up questions of its guide.
