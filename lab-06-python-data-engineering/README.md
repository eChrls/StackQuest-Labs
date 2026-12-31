# Lab 06: Python data engineering

A payments ingestion and reporting service: FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL and
Elasticsearch. It contains eight independent defects.

## Play in the browser

The recommended way is [StackQuest Web](../README.md): each exercise opens a ready editor with its
database, progressive hints and a step-by-step solution.

| Exercise | Level | Topic |
|---|---|---|
| E1 | Easy | Input validation |
| E2 | Easy | Duplicate ingestion |
| E3 | Easy | Merchant report |
| I1 | Intermediate | Incremental load and replay |
| I2 | Intermediate | Data reconciliation |
| I3 | Intermediate | Elasticsearch synchronisation |
| A1 | Advanced | Leaderboard performance |
| A2 | Advanced | Recovery after a partial failure |

## Work locally with Docker

From this folder:

```bash
docker compose up --build postgres elasticsearch app
```

The API answers at `http://localhost:18086`. PostgreSQL and Elasticsearch publish no ports.

```bash
curl -X POST http://localhost:18086/api/ingest
curl "http://localhost:18086/api/merchants/M-ALPHA/report?status=CAPTURED"
```

Run the tests against a separate, disposable database:

```bash
docker compose --profile test up --build --abort-on-container-exit --exit-code-from test test
docker compose --profile test down
```

To debug, open this folder in VS Code and choose **Dev Containers: Reopen in Container**, then use
**Lab 06 — Debug current pytest file** or **Lab 06 — Debug FastAPI**.

## Data

`app/data/payments.json` holds five valid events and one without an amount, for merchants `M-ALPHA`
and `M-BETA`. The `source_event_id` values are stable, so replays can be reproduced.

The tests of every exercise fail until it is solved. The other tests (health, migration, persistence
and basic reports) pass from the start.
