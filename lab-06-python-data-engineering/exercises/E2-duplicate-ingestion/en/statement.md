# Duplicate ingestion

The partner sometimes sends the same batch twice (a retry after a timeout), and several workers
may be ingesting at once. After a replay, merchant totals double.

`source_event_id` identifies an event.

## Expected behaviour

- Posting the same batch to `POST /api/ingest` a second time inserts nothing: `inserted: 0`.
- An event repeated inside one batch is stored once.
- The guarantee holds with several workers: **the database itself** refuses a second row for the
  same event.

Schema changes go in a new Alembic migration under `alembic/versions/`.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
