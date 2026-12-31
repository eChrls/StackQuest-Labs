# Duplicate transfer

A customer pressed "Send" twice on a slow connection and the money left their account twice.

The client sends an `Idempotency-Key` header with `POST /api/transfers`, and reuses the same key
when it retries.

## Expected behaviour

| Request | Answer |
|---|---|
| First one with a key | `201` and the new transfer |
| Repeated key, also at the same moment | `200` and the **same** transfer |
| A different key | `201`, a second transfer |
| No key | `400` |

Several instances of the service share one database, so **the database itself** must refuse a
second transfer with the same key.

## Working on it

The **Test** button runs the tests of this exercise. You can solve it in Java or in Python.
