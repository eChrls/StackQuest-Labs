# Guide: transaction pair

## What you are being asked

This is the classic *Two Sum*. In an interview the trick matters less than the path: say the simple version out loud, see why it is slow and improve it for a reason.

Before writing, it is worth confirming three doubts: what to return if there is no pair, whether amounts can be repeated and whether it matters which pair is chosen when there are several. The statement answers them, but asking shows method.

## Step 1: A simple version that works

Two `for` loops over indices try each pair exactly once. The second starts at `i + 1`, which solves two rules at once: no transaction is paired with itself and the indices come out already sorted.

The tests pass. The problem is the cost: with 200,000 amounts it would be about 20 billion comparisons, that is, **O(n²)**.

## Step 2: Remember what you have seen

For each amount, the partner you are looking for is one specific number: `target - amount`. The second loop only served to find it, and a `HashMap` answers that question in constant time.

The order inside the loop is the key:

1. Calculate what is missing.
2. Check whether you have already seen it. If so, you are done.
3. Only then store the current amount.

If you stored before checking, with an amount of 30 and a target of 60 you would find the same 30 and count it twice.

The cost drops to **O(n)** time, in exchange for **O(n)** memory.

## Common mistakes

- Storing the amount before checking it: it pairs a transaction with itself.
- Forgetting the no-pair case: `null` must be returned when the loop ends.
- Sorting the list and losing the original indices.

## Alternatives

Sorting and moving forward with two pointers takes O(n log n) and forces you to keep the original indices. It pays off if the list already arrives sorted or if memory is very limited.

## Follow-up questions

- **What if the amounts have decimals?** With floating point, `0.1 + 0.2` is not exactly `0.3`. For real money use `BigDecimal` or cents in a `long`.
- **What if there are repeated amounts?** `putIfAbsent` keeps the first position; any of them would be valid.
- **What if they ask for every pair?** You have to store every position of each amount.
