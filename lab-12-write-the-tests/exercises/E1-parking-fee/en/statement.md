# Write the tests: car park fee

`ParkingFee` works and is about to be changed. It has almost no tests. Write them, so that whoever
changes it finds out when a rule breaks.

## Rules of the fee

1. A stay of 15 minutes or less is free.
2. A longer stay costs 2.50 for every started hour, counted from the entry: the first 15 minutes are
   included in the time. 60 minutes are one hour; 60 minutes and 1 second are two.
3. A period of 24 hours costs at most 18.00.
4. A stay of more than 24 hours is charged period by period: 18.00 for each full 24 hours, plus what is
   left, charged by rules 2 and 3 with no free minutes.
5. An electric car pays 20% less: the discount applies to the final amount.
6. A lost ticket costs 30.00, whatever the times and the car.
7. An exit before the entry is rejected with `IllegalArgumentException`, always.

The result is a `BigDecimal` with two decimals.

## How it is checked

**Test** runs your tests several times:

- against the correct code, where they must all pass;
- against a second correct implementation, written differently, where they must also pass;
- against several broken versions, each breaking one of the rules: at least one of your tests must fail
  on each.

The result names the rules that your tests do not cover yet. Your tests run against the packed copy of
the code, so changing `ParkingFee` has no effect. Do not edit the `grading` files.

## Working on it

Write your tests in `ParkingFeeTest`, or in new test classes of the same package. JUnit 5 is available,
parameterized tests included. In the terminal, `mvn -o test -Dtest=ParkingFeeTest` runs only yours.
