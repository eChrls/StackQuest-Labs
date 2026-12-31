# Merchant summary

Account managers add up a merchant's payments by hand before every call. They want the figures on the dashboard.

## What to build

**API.** `GET /api/merchants/{merchantId}/summary`

```json
{
  "merchantId": "M1", "merchantName": "Northstar Market", "totalPayments": 12,
  "capturedCount": 5, "capturedAmount": 625.50,
  "pendingCount": 3, "pendingAmount": 375.00,
  "failedCount": 2, "refundedCount": 2
}
```

An unknown merchant answers `404`. A merchant without payments has zeros.

**Screen.** A card for the selected merchant:

- it is a `<section>` with the accessible name `Merchant summary`;
- it shows the merchant name and the lines `Total payments`, `Captured` (count and amount), `Pending` (count and amount), `Failed` and `Refunded`;
- amounts look like the rest of the dashboard: `$625.50`;
- while loading it says `Loading summary...`;
- if the request fails it shows `Unable to load summary` with `role="alert"`;
- it never shows the figures of a merchant other than the selected one.

## Rules

- Do not change the existing endpoints.
- Amounts are exact: no floating point sums.
- Do not change the tests.

## How to investigate

1. Press **View app** to see where the card belongs.
2. Read `MerchantSummaryTest` and `T7.summary.test.tsx`, then press **Test**.

## It is solved when

- The tests of the exercise are green.
- You can explain where the sums are computed and what happens with a million payments.
