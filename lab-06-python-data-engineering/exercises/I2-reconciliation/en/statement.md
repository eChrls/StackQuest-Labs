# Data reconciliation

`POST /api/reconcile` receives what the partner says it sent and compares it with the database:
count, total and a breakdown per status, plus a list of discrepancies.

The report does not show everything that is stored. In the example of the test, a failed payment
of 30.00 was stored as 10.00 and the report does not point it out.

## Expected behaviour

- `persisted_statuses` describes **every** row in the database, whatever its status, including
  statuses the source never sent.
- `discrepancies` lists what differs. The endpoint only reports: it changes no data.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
