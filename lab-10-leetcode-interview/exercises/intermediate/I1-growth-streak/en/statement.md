# Growth streak

The operations team looks at the daily volume of a metric and wants to measure its trend: **how many days can be picked, in order, so that the value always goes up**.

Implement the function and return the length of the longest streak. The chosen days do not need to be consecutive.

## Example

| Volumes | Result | One possible streak |
|---|---|---|
| `7, 2, 8, 3, 9, 4, 10, 1, 11` | `5` | 7, 8, 9, 10, 11 |
| `9, 7, 5, 3, 1` | `1` | any single day |
| `1, 2, 2, 3` | `3` | 1, 2, 3 |

## Rules

- You can skip days, but not change their order.
- Each value must be strictly greater than the previous one: two equal values do not count.
- An empty list returns `0`.

## Solved when

- All the exercise tests are green.
- Your solution costs at most **O(n²)**.
- For extra credit, you can reach **O(n log n)** and explain why it works.
