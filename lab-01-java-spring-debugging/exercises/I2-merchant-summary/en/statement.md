# Merchant summary

Merchant support opens every case with the same questions: how many payments have been captured, how much they add up to and how many have failed. They want to see it **in a single query**.

## What you need to build

`GET /api/merchants/{id}/summary`

For merchant `M1`, the response is:

```json
{
  "merchantId": "M1",
  "capturedCount": 2,
  "capturedTotal": 150.00,
  "failedCount": 1
}
```

## Rules

- Pending and refunded payments do not count.
- The sum is exact: `BigDecimal` from start to finish.
- A merchant without payments answers with everything at zero.
- A merchant that does not exist answers **404**, like the rest of the API.
- The existing queries do not change.

## How to start

1. Read `MerchantSummaryTest`: it is the contract you must meet.
2. Look at how the captured total query is built and follow the same path.

The method `calculateCapturedTotal` has a known bug, which is exercise E1. Do not rely on it.

## Solved when

- The exercise tests are green.
- You have added at least one test of your own for the rules.
- You can explain what each layer decides.
