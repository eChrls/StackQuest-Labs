# Guide: car park fee

## How to think about it

Test the rules, not the code. For each rule ask: what is the smallest input that would give another
result if the rule were wrong? Those inputs are the limits.

| Rule | Values worth testing |
|---|---|
| 1 | 15:00 and 15:01 |
| 2 | 1:00:00 and 1:00:01 |
| 3 | enough hours to pass 18.00; exactly 24 hours |
| 4 | 24 hours and 10 minutes; 48 hours |
| 5 | an electric car at the maximum: 14.40, not 18.00 and not 16.00 |
| 6 | a lost ticket with a short stay and an electric car |
| 7 | one minute before the entry |

## Step 1: The limits of time

Each test asserts both sides of a limit. A test of 30 minutes alone would pass with `<` or `<=`, with
rounding up or down, and with the free minutes subtracted or not.

## Step 2: Where rules meet

The order of the daily maximum and the electric discount is only visible when both apply. The free
minutes on the second day only show when less than 15 minutes are left. These are the cases that code
changes break without anyone noticing.

## Follow-up questions

- **Is 100% line coverage enough?** No. The first test of the file already runs most lines. Coverage
  says what ran, not what was checked. Mutation testing, which this exercise imitates, measures the
  second.
- **Why compare `new BigDecimal("2.50")` with `assertEquals`?** `equals` also compares the scale, so
  `2.5` differs from `2.50`. Here two decimals are part of the contract; otherwise use `compareTo`.
- **How would you test code that reads the current time?** Pass the instants in, as this class does, or
  inject a `Clock`.
