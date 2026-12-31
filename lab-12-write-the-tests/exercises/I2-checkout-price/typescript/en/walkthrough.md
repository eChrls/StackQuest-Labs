# Guide: checkout price

## How to think about it

Money rules hide their mistakes in three places: limits, the order of operations and rounding. A test
with round numbers and no discount passes almost every broken version.

## Step 1: Lines, shipping and rounding

- Two lines, of 10 and 9 units, show that the discount belongs to the line, not to the cart.
- Two lines of 11 units at 5 cents each have discounts of 5.5: rounded one by one they give 12, rounded
  together 11.
- A cart of exactly 5000 checks `>=`. A cart of 5000 before discounts and 4500 after them checks which
  amount decides.

## Step 2: Coupon and validation

The coupon test uses a cart with a line discount, so that "before" and "after" differ. The minimum is
tested exactly on the value and one above it.

`toThrow()` without arguments is deliberate: the rules promise an error, not its class or its text.

## Follow-up questions

- **Why integer cents?** `0.1 + 0.2` is not `0.3` in binary floating point. Integers, or a decimal
  library, keep money exact.
- **What is the risk of comparing dates as strings?** It works only because `YYYY-MM-DD` sorts like the
  calendar. Time zones decide which day "today" is, so the caller has to pass it.
- **How would property-based testing help?** Generate random carts and check invariants: the total is
  never negative, and adding a unit never lowers the subtotal.
