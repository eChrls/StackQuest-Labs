# Merchant report

Operations asks for the captured total of a merchant with
`GET /api/merchants/{merchant_id}/report?status=CAPTURED`, and the numbers are too high.

Merchant `M-AGG` has two captured payments (100 and 50) and one failed payment (30).

| Request | Expected `count` | Expected `total` |
|---|---|---|
| `status=CAPTURED` | 2 | `150.00` |
| `status=FAILED` | 1 | `30.00` |

## Done when

- The tests of this exercise pass.
- A merchant without payments still returns 404.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
