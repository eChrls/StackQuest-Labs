# Guide: window scheduling

## What you are being asked

This is *activity selection*. It assesses whether you find the right criterion and, above all, whether you can **justify** it: several look reasonable and fail.

## Step 1: Accept what does not clash

Walk the list remembering when the last accepted window ends. If the next one starts at that moment or later, accept it.

The comparison is "greater than or equal" because the end is not included: `0-2` and `2-3` are compatible.

The result depends on the arrival order. With `1-10, 2-3, 4-5, 6-7` the first is accepted and the rest are lost: it gives 1 instead of 3.

## Step 2: Handle first the one that ends first

Sorting by end time is enough.

**Why it works:** think of any optimal solution and swap its first window for the one that ends first of all. It does not clash with the following ones, because it ends at the same time or earlier, and the total does not drop. Repeating the reasoning with the rest, the choice is always optimal.

Other criteria fail:

- *The one that starts first:* it can last all night.
- *The shortest:* with `1-5, 4-6, 5-9` it picks the middle one and blocks the other two.

The cost is **O(n log n)**, because of the sort.

## Common mistakes

- Sorting by start.
- Comparing with "greater than" and rejecting windows that only touch.
- Sorting the received array: it changes the caller's data. That is why a copy is sorted.

## Alternatives

Dynamic programming also works, but it is more code and does not improve the cost. It is needed if each window has a different value.

## Follow-up questions

- **What if each job has a priority?** The criterion no longer works: it becomes dynamic programming with binary search.
- **What if there are several technicians?** Each window goes to the technician who becomes free latest without clashing.
- **How many technicians would be needed to handle them all?** That is another problem: the maximum number of simultaneous windows.
