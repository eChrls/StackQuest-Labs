# Lab 03 — React + Spring Full-Stack

A merchant payments dashboard: React 19 and TypeScript (Vite), a Spring Boot API on Java 21, and PostgreSQL. Each exercise is a ticket on this application: a symptom to investigate or a feature to build, with tests on the frontend, the backend or both.

## Play in the browser

Start [StackQuest Web](../README.md#play-in-the-browser) and pick an exercise of **React + Spring: full-stack**. The editor opens with the code, the statement, the tests, progressive hints and a step-by-step guide. **View app** shows the running application next to the editor. Nothing else has to be installed.

| Id | Level | Ticket | Minutes | Where you work |
|---|---|---|---|---|
| T1 | Easy | The payment list skips payments | 30 | React |
| T2 | Easy | A successful update shows an error | 25 | React |
| T3 | Easy | The screen keeps the old status | 30 | React |
| T4 | Easy | Wrong merchant name | 30 | Java |
| T5 | Intermediate | Captured payments with no history | 60 | Java |
| T6 | Intermediate | Finished payments change again | 45 | Java |
| T7 | Intermediate | Merchant summary | 90 | React and Java |
| A1 | Advanced | The payment explorer freezes | 120 | React and Java |
| A2 | Advanced | Customers charged twice | 150 | React and Java |

T3 starts with T2 already solved. The statements, hints and guides are in [`exercises/`](exercises); the guides contain the solutions.

## Run it locally

With Docker only:

```bash
docker compose up --build
docker compose --profile test run --rm backend-test
docker compose --profile test run --rm frontend-test
docker compose down
```

The page is at `http://localhost:13003` and the API at `http://localhost:18083`. For `psql`: `docker compose exec postgres psql -U lab3 -d lab3`.

Or open this folder in VS Code with **Dev Containers: Reopen in Container**. For debugging, use **Debug Test** on a JUnit test, **Lab 03 — Debug Spring** for the API and **Lab 03 — Debug React** for the browser code.

The code as delivered has intentional defects, so some tests fail: 3 in the backend and 3 in the frontend.

## Domain

- `Merchant`: `id`, `name`, `active`
- `Payment`: UUID, merchant, amount, status, `createdAt`, nullable description
- `PaymentStatus`: `PENDING`, `CAPTURED`, `FAILED`, `REFUNDED`
- `PaymentAudit`: payment UUID, previous status, new status and createdAt

## API contracts

- `GET /api/merchants`
- `GET /api/merchants/{merchantId}/payments?status&page&size` with zero-based `page` and default `size=5`
- `GET /api/payments/{paymentId}`
- `PATCH /api/payments/{paymentId}/status` with `{ "status": "CAPTURED" }`; responds `204 No Content`
- `GET /api/payments/{paymentId}/audit`

The paginated response shape includes `content`, `page`, `size`, `totalElements` and `totalPages`. CORS is restricted to `http://localhost:13003`.

## Seed data

Flyway creates three merchants and 16 payments. Useful IDs include:

- M1 (`Northstar Market`): 12 payments, including `00000000-0000-0000-0000-000000000003`, `...0007` and `...0010` in `PENDING`
- M2 (`Cedar & Co`): payments `...0013`, `...0014`, `...0015`
- M3 (`Atlas Goods`): payment `...0016`
- Payment `...0001` is used for the captured-detail reproduction; `...0005` is a failed payment
