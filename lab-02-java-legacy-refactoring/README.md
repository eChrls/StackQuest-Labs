# Lab 02 — Java Legacy & Refactoring

## Play in the browser

The exercises of this Lab are playable in [StackQuest Web](../README.md#play-in-the-browser), with progressive hints and a step-by-step solution. The rest of this page is for working on the Lab in your own editor.

## Docker-first setup

Prerequisites: Git, Docker with Compose, VS Code and Dev Containers. Java, Maven and PostgreSQL stay inside Docker. Open this Lab in VS Code, run **Dev Containers: Reopen in Container**, then verify `java --version`, `mvn --version` and `docker compose --profile test run --rm test` in the container terminal. The documented baseline is `16 PASS / 13 FAIL`.

## Visual debugging

Open a focused JUnit test and choose **Debug Test** so VS Code launches the exact test JVM. Put the breakpoint in the production method under test and confirm Variables, Watch, Call Stack, Step Over/Into/Out and Continue. For HTTP debugging, select **Lab 02 — Debug Spring** and press `F5`. No JDWP host port or host JDK is used.

## Contract

Monolithic backend: Spring Boot 3.5.4, Java 21, Maven 3.9.9, PostgreSQL 17-alpine, JPA/Flyway, JUnit 5, Mockito and Docker Compose. Investigate, characterize and refactor incrementally; no big-bang rewrite, do not change HTTP or schema contracts, and do not treat Error Lens as the truth.

Architecture: `HTTP -> PaymentController -> LegacyPaymentProcessor -> repositories -> PostgreSQL`, with auditing and notification. Commands:

```bash
docker compose config
docker compose up --build postgres app       # HTTP 127.0.0.1:18082
docker compose --profile test run --rm test
docker compose --profile dev up --build -d postgres dev
docker compose down
```

`postgres-test` is ephemeral and isolated; Flyway applies V1, creates `refund` and loads the seed. PostgreSQL publishes no ports.

## Baseline and Easy

Deliberate baseline: **29 tests, 16 PASS, 13 FAIL**: T1 (2), T2 (1), T3 (1), T4 (2) and T6 (7). All six exercises can also be played on the web; the guide for each one is in `exercises/`.

- **T1 CAPTURED**: reference comparison (`==`) in `LegacyPaymentProcessor`; validated fix: `CAPTURED.equals(currentStatus)`.
- **T2 duplicate notification**: two `notifyProcessed` calls; leave one (verify with Mockito).
- **T3 failed audit**: the `catch` leaves `processed=true`; do not confirm the state if a necessary operation fails.
- **T4 inactive merchant**: the legacy route mutates before checking `active=false`; validate the merchant first.

Starting point: run the suite, follow controller→processor→repository and reproduce with the seed and tests. Hints: 1) stack trace and values, 2) a breakpoint on each `if`, 3) check interactions and persisted state. Common mistake: editing the deliberate test.

Guided debugging: reproduce one focused ticket, capture the stack trace and persisted state, follow a full call with the debugger, form a hypothesis, change a single rule and run the focused test before the suite.

## Intermediate — characterization/refactoring

Add characterization tests for statuses, amount, merchant, provider reference, auditing and notification before moving code. Mandatory **RED → GREEN → REFACTOR** flow: minimal change, suite after each step, reversible diff. Extract validation, decision and side effects without changing contracts. Hints: 1) extract one rule, 2) protect each extraction, 3) compare HTTP, audit records, state and interactions. Do not mix a fix with a rewrite.

## Advanced — Partial Refund and concurrency

TDD for `POST /api/payments/{paymentId}/refunds`, body `{"amount":25.00}`: only CAPTURED, amount > 0, sum ≤ captured, first partial, second up to the full amount and over-refund rejected; cover nonexistent and non-CAPTURED, zero and negative. RED/GREEN/REFACTOR must be demonstrated.

Real Advanced: characterize concurrent refunds (`RefundTest`) and validate before adding locking, isolation or idempotency; the monetary invariant must not be broken. Hints: 1) BigDecimal and balance, 2) atomic persistence, 3) race and retry. Do not add it to the baseline without a design.

## Learning / Interview / Review

Learning uses hints and the debugger; Interview requires explaining evidence, trade-offs and compatibility; Review requires characterization, a small diff, transaction boundaries and a green matrix.

### Mentor / AI spoilers

Verified root causes: T1 reference equality; T2 duplicated call; T3 mutation in catch; T4 late validation. With the guides of T1–T4 and T6 all 29 tests pass. T5/T6 admit several incremental solutions; do not change challenge tests, schema or contracts.

## Validation matrix and troubleshooting

| Area | Evidence |
|---|---|
| Compose | `docker compose config`; postgres healthy |
| Compile | Maven compile/testCompile Java 21 |
| App/Flyway | Spring Boot up, V1/seed queryable |
| Debugger | Debug Test / Lab 02 — Debug Spring inside the Dev Container |
| Baseline | 29 = 16 PASS + 13 deliberate FAIL |
| Temporary green | T1–T4, characterization and refund pass |
| Refactor | contracts, schema and behaviour preserved |

Check healthchecks and ports on Compose failures; the Byte Buddy dynamic-agent warning is tooling/JDK, not the challenge. If the count changes, restore the deliberate tests. Delete only this Lab's local volumes if Flyway becomes stale.

## Agent Continuity

Scope is limited to this directory. Keep the 16/29 baseline. T1–T4 deliberate; T5 characterization plus incremental refactoring; T6 Partial Refund TDD; Advanced may explore concurrency and isolation. Before handing over: Docker suite, `git diff -- lab-02-java-legacy-refactoring` and no temporary solutions.

## Acceptance and continuity

Acceptance requires independently reproducible red tests for each ticket, characterization coverage for existing behaviour, refund rules covered by tests, and an explainable repeatable Docker suite. Reproduce with the commands above, inspect controller → processor → repository, and run focused before full tests. If Compose or Maven fails, inspect health, dependencies and Flyway separately from challenge failures.

Agent Continuity: work only in this directory; preserve the deliberate tests; use RED → GREEN → REFACTOR with reversible edits; review HTTP/schema, persisted state, side effects, transaction boundaries and concurrency. Contributors may add further specialised challenges without changing existing contracts.
