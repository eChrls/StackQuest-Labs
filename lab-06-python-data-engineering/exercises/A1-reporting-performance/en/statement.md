# Merchant leaderboard performance

`GET /api/reports/merchant-leaderboard?status=CAPTURED&date_from=...&date_to=...&limit=10` ranks
merchants by amount. It was fine with sample data. With hundreds of thousands of payments it takes
far too long and the database is busy the whole time.

The test loads about 200,000 rows, calls the endpoint and checks how the database works for it.

## Expected behaviour

- The same results as today.
- The cost in the database no longer grows with the number of merchants.
- The filtered aggregation does not read the whole table.

Schema changes go in a new Alembic migration under `alembic/versions/`.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
