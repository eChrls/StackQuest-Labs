# Reward combination

A loyalty programme hands out rewards of fixed values. To complete a customer's points, they want to use **the smallest possible number of rewards that add up exactly to the requested amount**.

Implement the function and return that number.

## Example

| Rewards | Points | Result | Reason |
|---|---|---|---|
| `1, 5, 10, 25` | `37` | `4` | 25 + 10 + 1 + 1 |
| `1, 3, 4` | `6` | `2` | 3 + 3 |
| `3, 7` | `5` | `-1` | 5 cannot be reached |

## Rules

- Each reward can be used as many times as needed.
- The sum must be exact.
- If it is not possible, return `-1`.
- For `0` points none is needed: return `0`.

## Solved when

- All the exercise tests are green.
- The cost is proportional to points × rewards.
- You can explain why always picking the largest reward does not work.
