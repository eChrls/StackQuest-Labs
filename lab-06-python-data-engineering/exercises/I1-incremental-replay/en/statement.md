# Incremental load and replay

`POST /api/ingest/incremental` loads new events and skips the ones already stored. Monitoring says
it inserts far more rows than the table ever gains.

For a batch with one stored event and one new event, the answer must be:

```json
{"accepted": 1, "rejected": 0, "duplicated": 1, "inserted": 1}
```

## Rules

- `accepted`: valid events that are new. `duplicated`: valid events already known.
  `inserted`: rows really created.
- An event repeated inside one batch is stored once and counted as a duplicate the second time.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
