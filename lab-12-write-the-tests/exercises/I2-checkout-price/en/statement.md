# Write the tests: checkout price

`priceCart` decides what customers pay. It works, a redesign of the pricing is coming and there is one
test. Write the tests that would catch a mistake in any of the rules.

## Rules of the price

`priceCart(lines, today, coupon?)` returns `{ subtotal, discount, shipping, total }`. All amounts are
whole cents; `today` and `expires` are `YYYY-MM-DD`; percentages are whole numbers.

1. `subtotal` is the sum of `unitPrice * quantity`, before any discount.
2. A line with 10 or more units gets 10% off that line.
3. A coupon takes its percentage off what is left after the line discounts, and only if that amount is
   at least the coupon's `minimum`.
4. A coupon can be used up to and including its `expires` day.
5. Each discount (each line, and the coupon) is rounded to the nearest cent, half up. `discount` is
   their sum.
6. Shipping is 499, and free when the amount after all discounts is 5000 or more. An empty cart costs
   nothing, shipping included.
7. A quantity that is not a positive whole number makes `priceCart` throw an error.

`total` is the subtotal minus the discount plus the shipping.

## How it is checked

**Test** runs your tests several times:

- against the correct code, where they must all pass;
- against a second correct implementation, written differently, where they must also pass;
- against several broken versions, each breaking one of the rules: at least one of your tests must fail
  on each.

The result names the rules that your tests do not cover yet. Your tests run against the packed copy of
the code, so changing `src/checkout.ts` has no effect. Do not edit the `grading` files.

## Working on it

Write your tests in `tests/checkout.test.ts`, or in new `*.test.ts` files in that folder. Vitest is
available. In the terminal, `npx vitest run` runs only yours.
