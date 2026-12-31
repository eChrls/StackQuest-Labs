# Input data validation

The payments service loads events from a partner file (`app/data/payments.json`) through
`POST /api/ingest`. Finance has found a payment of **0.00 EUR** that no partner ever sent.

| What the batch holds | What should happen |
|---|---|
| Five complete events and one without an amount | `accepted: 5`, `rejected: 1`, `inserted: 5` |
| An event with `"amount": null` | Rejected and not stored |
| An event with `"amount": "0.00"` | Accepted: zero is a real amount |

## Done when

- The tests of this exercise pass.
- A record with no usable amount is counted as rejected and never reaches the database.

## Working on it

The **Test** button runs the tests of this exercise against a fresh database. You can also run
`pytest` in the terminal. The API lives in `app/main.py`.
