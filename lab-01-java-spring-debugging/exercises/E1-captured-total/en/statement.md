# The captured total does not add up

Operations uses the **captured total** query to check that the money received from providers matches the database. Today it does not.

## What happens

Merchant `M1` has two captured payments, of 100.00 and 50.00. Even so, the query answers with a total that is not the sum.

## What should happen

`GET /api/merchants/M1/captured-total` returns exactly **150.00**. Failed and pending payments do not count.

## Rules

- Money is always handled with `BigDecimal`, never with `double`.
- Do not change the sample data or the tests.
- Do not return a fixed value.

## How to investigate

1. Press **Test** and read which value was expected and which one arrived.
2. Set a breakpoint in `calculateCapturedTotal`.
3. Open `PaymentBugBigDecimalTest` and use **Debug Test** to watch the variables change.

## Solved when

- The exercise test is green.
- You can explain where the wrong value came from.
