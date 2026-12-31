# Guide: rise and fall

## What you are being asked

This is the *longest bitonic subsequence*. It looks new, but it is the growth streak (I1) used twice. It assesses whether you can break a problem down into others you already know.

If one day is fixed as the peak, what happens before and after are independent. It is enough to solve each side and try every peak.

## Step 1: The best rise up to each day

`rising[i]` is the length of the best rise that ends on day `i`. It comes from looking at earlier days with a smaller value, as in I1.

With this side alone, the cases that only rise are solved.

## Step 2: The best fall from each day, and the join

`falling[i]` is the best fall that **starts** on day `i`. It is the same calculation looking forwards. The days have to be visited **from last to first**, because each one depends on the ones after it.

With `i` as the peak, the total length is `rising[i] + falling[i] - 1`. The minus one is there because the peak counts on both sides.

The one-sided cases come out on their own: the missing side is worth one, which is the peak itself.

The cost is **O(n²)** time and **O(n)** memory.

## Common mistakes

- Not subtracting the peak: the result is one too high.
- Calculating the fall from left to right, using values that are not ready yet.
- Finding the maximum of the list and using it as the peak: the best peak may be another one.

## Alternatives

Each side can be calculated in O(n log n) with the binary search from the second step of I1.

## Follow-up questions

- **What if both a rise and a fall were mandatory?** Only peaks with both sides greater than one count.
- **What if equal values were allowed?** The comparison changes from `<` to `<=` on both sides.
- **How would you return the days and not only the length?** Store for each day which one comes before it in its rise and which one comes after it in its fall. From the best peak, follow one chain backwards and the other forwards.
