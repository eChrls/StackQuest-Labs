# Recovery after a partial failure

A worker crashed in the middle of copying payments to Elasticsearch. Two endpoints exist to
recover:

- `POST /api/elasticsearch/reconcile` reports `checked`, `missing` and `stale` payments.
- `POST /api/elasticsearch/repair` rewrites only what needs it and reports `repaired` and `skipped`.

After a repair, operations still finds a payment in search with an old amount and status.

## Expected behaviour

- A document is **stale** when it differs in any field from what PostgreSQL holds now.
- Repair fixes missing and stale documents, and nothing else.
- Running repair again changes nothing: `repaired: 0`.

Elasticsearch starts with the exercise; from the terminal it is at `http://elasticsearch:9200`.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
