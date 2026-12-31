# Guide: reward combination

## What you are being asked

This is *coin change* with the fewest pieces. It assesses whether you notice that the most natural idea, always taking the largest, gives wrong results.

With `1, 3, 4` and 6 points, starting with the 4 forces you to carry on with 1 + 1: three rewards. But 3 + 3 is two. With other values, such as `1, 5, 10, 25`, the idea does work, which is why it deceives.

## Step 1: Solve every amount, from smallest to largest

`fewest[p]` is the minimum number of rewards that add up to `p` points. To calculate it, try each reward as the **last** one chosen: if it is worth `r`, there were `p - r` points before, and that minimum is already known. Take the best option and add one.

The starting point is `fewest[0] = 0`: nothing is needed for zero points.

The rest start at points + 1, a value no real solution reaches. Using `Integer.MAX_VALUE` would be a mistake: adding one overflows it and it turns negative.

## Step 2: Recognise the impossible

If the requested amount keeps the initial value, no combination reaches it and `-1` is returned. Checking it at the end, and not inside the loop, keeps the calculation simple.

The cost is **O(points × rewards)** time and **O(points)** memory.

## Common mistakes

- Always picking the largest reward.
- Trying every combination with recursion without storing results: it repeats the same calculations thousands of times.
- Forgetting that with 0 points the answer is 0 and not `-1`.

## Alternatives

The same idea can be written recursively while storing the results. It is closer to the reasoning, but with many points it can exhaust the call stack.

## Follow-up questions

- **How would you say which rewards to use?** By storing the last one chosen for each amount and walking back.
- **What if they ask in how many ways it can be added up?** Add the options instead of taking the minimum, and make the rewards loop the outer one so that the same group is not counted in a different order.
- **What if each reward can only be used once?** Walk the table from largest to smallest for each reward.
