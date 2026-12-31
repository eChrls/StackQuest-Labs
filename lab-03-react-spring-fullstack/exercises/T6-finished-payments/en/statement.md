# Finished payments change again

Reconciliation does not add up: there are failed payments that later appear as captured, and payments refunded without ever having been charged.

## What happens

```
PATCH /api/payments/00000000-0000-0000-0000-000000000005/status   {"status": "CAPTURED"}
```

That payment is `FAILED`. The API answers `204` and marks it as captured.

## What should happen

Only two changes exist:

| From | To |
|---|---|
| `PENDING` | `CAPTURED` |
| `PENDING` | `FAILED` |

Any other request answers `409 Conflict` and changes nothing: no status, no history.

## Rules

- Keep the paths and the success answer of the API.
- Do not change the tests.

## How to investigate

1. Press **View app**, then send the request above from the editor terminal:
   `curl -i -X PATCH -H 'Content-Type: application/json' -d '{"status":"CAPTURED"}' http://127.0.0.1:8081/api/payments/00000000-0000-0000-0000-000000000005/status`
2. Press **Test**: it tries every pair of statuses.

## It is solved when

- The tests of the exercise are green.
- A new status added tomorrow would be rejected until somebody allows it.
