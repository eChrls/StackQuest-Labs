# Guide: growth streak

## What you are being asked

This is the *longest increasing subsequence*. It assesses whether you recognise **dynamic programming**: solving small cases once and reusing them.

Brute force would try every subset of days, 2ⁿ in total. And always picking the next larger one fails: with `1, 10, 2, 3, 4` it stops at `1, 10`, when the answer is `1, 2, 3, 4`.

## Step 1: The best streak ending on each day

The key is choosing the small case well: `best[i]` is the length of the best streak that **ends** on day `i`.

To calculate it, look at earlier days with a smaller value. Day `i` can be added to any of those streaks, so take the longest and add one. If there is none, the day forms a streak of one.

The answer is the **maximum** of them all: the longest streak can end on any day.

With two loops, the cost is **O(n²)** time and **O(n)** memory. It is usually enough to pass.

## Step 2: Reach O(n log n)

Among all streaks of the same length, only the one ending on the **lowest** value matters, because it is the easiest to extend. `tails[k]` stores that value for streaks of length `k + 1`.

`tails` is always sorted, so the place of each value is found with binary search:

- if it is larger than all of them, it is appended and the maximum streak grows;
- otherwise, it replaces the first one greater than or equal to it, leaving a lower ending for that length.

With `7, 2, 8, 3`, `tails` goes through `[7]`, `[2]`, `[2, 8]` and `[2, 3]`. The result is its length. **Its contents are not a real streak**: they mix endings of different streaks.

## Common mistakes

- Returning the last value instead of the maximum.
- Comparing with `<=`: two equal values would extend the streak.
- Forgetting that `binarySearch` returns a negative number when it does not find the value.

## Alternatives

The O(n²) version is easier to adapt, for instance if the chosen days have to be returned. With little data, its simplicity pays off.

## Follow-up questions

- **How would you return the streak and not only its length?** By storing for each day which one comes before it in its best streak and walking them backwards.
- **What if the days had to be consecutive?** Much easier: a counter that goes back to one when the value does not rise.
- **What if new days keep arriving?** The O(n log n) version is ready for it: each new value updates `tails` with one binary search, without going through the earlier days again.
