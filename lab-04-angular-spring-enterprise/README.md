# Lab 04 — Angular & Spring Enterprise

## Play in the browser

The four tickets (E1, E2, I1, I2) are playable in [StackQuest Web](../README.md#play-in-the-browser), with the running app next to the editor. The rest of this page is for working on the Lab in your own VS Code.

## Docker-first setup

Prerequisites: Git, Docker with Compose, VS Code and Dev Containers. Open this Lab and choose **Dev Containers: Reopen in Container**. Java/Maven run in `dev`; Angular/Node run in `frontend`; PostgreSQL runs in `postgres`. Baseline commands are `docker compose --profile test run --rm backend-test` and `docker compose run --rm frontend npm test`. The Angular builder is versioned and installed on a clean image build.

Sources (`backend/src`, `frontend/src`, `frontend/tests`) are mounted into the containers, so edits reach the tests without rebuilding; after editing the backend, `docker compose restart backend` updates the running API. Add `--build` only when `pom.xml`, `package.json` or other configuration files change.

## Visual debugging

Use **Debug Test** or **Lab 04 — Debug Spring** for backend code. Use **Lab 04 — Debug Angular** for a real TypeScript breakpoint, then inspect Network and RxJS/form state in the browser debugger. Confirm Variables, Call Stack, Step Over/Into/Out and Continue before editing a ticket. No Java or Node installation is required on the host.

Docker-first Angular/TypeScript + Java 21/Spring Boot + PostgreSQL lab focused on Reactive Forms, RxJS, HttpClient, REST/DTO contracts, validation, JPA transactions, guards/interceptors and frontend/backend debugging. Distinct from Lab 03: the core exercise is contract and state-flow reasoning.

## Stack and commands

`frontend/` is Angular standalone with strict TypeScript, Reactive Forms and RxJS. `backend/` is Spring Boot 4.1, Maven, JPA, Flyway and PostgreSQL 17. Compose provides `postgres`, `backend`, `frontend` and isolated `postgres-test`/`backend-test`; HTTP uses ports 18084/14204 and PostgreSQL is never exposed. Run `docker compose config`, then `docker compose up --build postgres backend frontend`; tests use `docker compose --profile test run --rm backend-test`, `docker compose run --rm frontend npm run build` and `docker compose run --rm frontend npm test`.

V1 seeds active/inactive customers and one HIGH/OPEN support request of the active one; V2 adds a LOW/OPEN request of the inactive one. The frontend tests in `frontend/tests/` drive the real component with a mocked HTTP backend. The backend tests call the real endpoint and read PostgreSQL; each test creates its own request. The baseline has deliberate failures for four independent tickets: E1 (`E1HighPriorityTest`), E2 and I1 (frontend) and I2 (`I2CloseRulesTest`, several cases). Guard tests stay green. Infrastructure failures are separate.

## Easy

Starting Point: run Compose, inspect `SupportRequestController` → `SupportRequestService`, open the Angular form and reproduce one focused test.

**E1 — HIGH request cannot close.** Observed: seeded HIGH request remains OPEN. Expected: valid request transitions to CLOSED atomically. Hints: (1) inspect the service branch, (2) step through DTO/entity mutation, (3) verify transaction and persisted status.

**E2 — a request can be closed without a subject.** Observed: empty subject reaches the submit path. Expected: invalid form blocks submission and exposes validation state (`aria-invalid="true"` on the field or a `role="alert"` message). Hints: (1) inspect validators, (2) observe `form.invalid`, (3) test the boundary rather than only the template.

## Intermediate

**I1 — a failed close says it worked.** A failed close can leave stale success messaging. Model loading/success/error as mutually consistent states: show `Closed` only after a successful response and `Could not close` after a failed one, keep a single request in flight and do not retry a failed close automatically; inspect `catchError`, retry and cancellation with HttpClient tests. Hints: (1) model stream states, (2) place error handling deliberately, (3) assert no duplicate side effects.

**I2 — the close endpoint accepts anything.** It receives `{"subject": "...", "priority": "LOW|HIGH"}`. A blank or missing subject, a subject over 200 characters, another priority or a missing body answer 400; an inactive customer 403; an unknown request 404. A rejected request changes nothing, and controllers stay thin. Hints: (1) separate transport/domain rules, (2) test inactive customers, (3) use a transaction and explicit exception handler.

Guided debugging: reproduce one backend or frontend failure, inspect the browser network/request DTO, follow the controller and service boundary, observe the RxJS state or transaction, then rerun the focused test before the full profile.

## Learning / Interview / Review

Learning follows breakpoints and focused tests. Interview mode requires explaining evidence, DTO choices, RxJS lifecycle and transaction boundaries. Review mode checks strict typing, accessibility, test isolation, security defaults, rollback and minimal diffs.

### Mentor / AI context

Root causes are intentionally hidden from candidates: E1 service state transition; E2 form boundary; I1 stream/error handling; I2 validation/authorization layering. Equivalent designs are valid if REST contract, atomicity and UI states are preserved. Never weaken a red assertion.

## Validation matrix

| Area | Evidence |
|---|---|
| Compose | `docker compose config`; healthy PostgreSQL |
| Backend | Maven compile/testCompile, Flyway V1, Spring context |
| Frontend | strict TypeScript build and Angular server |
| Baseline | deliberate failures of 4 independent tickets, no accidental failures |
| Green proof | temporary fixes pass focused and full suites |

Troubleshooting: if the API is unavailable, inspect PostgreSQL health, Flyway logs and the backend container before debugging Angular. If the frontend cannot install dependencies, separate npm/network failures from focused browser tests. Use `mvn clean test` in the isolated profile so stale compiled resources cannot mask configuration changes.

## Agent Continuity

Work only inside this directory. Start with Compose and the isolated test profile. Keep tickets independent and restore the red baseline after temporary green validation. Distinguish Angular/node dependency or PostgreSQL health failures from challenge failures. Optional extensions can explore interceptor refresh/idempotency or isolation without weakening assertions.

Acceptance requires reproducible Easy/Intermediate tickets, Hint 1/2/3, Learning/Interview/Review guidance, mentor context and evidence separating infrastructure from challenge failures.
