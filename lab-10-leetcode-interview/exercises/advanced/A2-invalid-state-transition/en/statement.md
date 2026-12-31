# Invalid state transition

Support found a transfer that was `COMPLETED` yesterday and is `PENDING` today. The payment
engine picked it up again.

A transfer is created as `PENDING` and ends as `COMPLETED` or `FAILED`. Its status changes with
`PATCH /api/transfers/{id}/status`.

## Expected behaviour

- `PENDING` can become `COMPLETED` or `FAILED`.
- `COMPLETED` and `FAILED` are final: the change is rejected (`422`) and nothing is modified.
- The rule holds for every caller, not only for HTTP requests.

## Working on it

The **Test** button runs the tests of this exercise.
