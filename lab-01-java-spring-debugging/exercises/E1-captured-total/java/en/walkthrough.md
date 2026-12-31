# Guide: the captured total does not add up

## What you are being asked

This is a debugging exercise: the code compiles, throws no errors and returns false data. What counts is that you reach the cause with evidence, not by trying random changes.

## Diagnosis

The test expects `150.00` and gets `0`. That zero already points somewhere: if the status filter were wrong, some amount would be missing or extra. An exact zero suggests that the sum is never stored.

With a breakpoint inside the `if` you can see that:

1. It enters twice, once for each captured payment. The filter works.
2. `payment.getAmount()` is 100.00 and then 50.00. The data is correct.
3. `total` is 0 before the line and still 0 after it. That is the bug.

## Step 1: Store the result of the addition

`BigDecimal` is immutable. `total.add(x)` does not modify `total`: it calculates a new object and returns it. The code threw that value away, so `total` stayed at the initial zero.

Assigning the result to the same variable is enough. It is a one-line change, and it should be: there is no need to touch the controller, the query or the data.

## Common mistakes

- Switching to `double`: the test might pass, but with real money rounding errors would appear.
- Changing the expected value in the test or returning a fixed 150: it hides the bug.
- Rewriting the whole method without having located the cause.

## Alternatives

With streams it can be written without a mutable variable: filter the captured payments, map to the amount and reduce with `BigDecimal.ZERO` and `BigDecimal::add`. It is equivalent and avoids this bug.

With many payments it is better for PostgreSQL to do the adding, with `SUM` and a status filter, so that not every row is loaded into memory.

## Follow-up questions

- **How could you have caught it earlier?** Static analysis tools such as SpotBugs or Error Prone warn when the value returned by an immutable object is ignored.
- **Which other types behave the same way?** `String`, `LocalDate` and `Instant`, among others.
- **What happens if there are no captured payments?** It must return zero, and with this code it does.
