# Elasticsearch synchronisation

PostgreSQL is the source of truth; Elasticsearch holds a searchable copy. `POST /api/sync`
refreshes the copy and `GET /api/search?source_event_id=...` reads from it.

Support cannot find some payments, even right after a successful sync.

## Expected behaviour

- A sync sends **every** stored payment and reports how many it sent.
- When the sync answers, the payments can already be found by search.
- Running it again, also after a payment changed, leaves one up-to-date document per payment.

Elasticsearch starts with the exercise; from the terminal it is at `http://elasticsearch:9200`.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
