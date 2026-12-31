# Transaction pair

The reconciliation team receives a list of amounts and needs to find **the two transactions that add up exactly to a target**.

Implement the function and return the indices of those two transactions, in ascending order. If there is no such pair, say there is no result: `None` in Python or `null` in Java.

## Example

| Amounts | Target | Result | Reason |
|---|---|---|---|
| `20, 70, 110, 150` | `90` | `0, 1` | 20 + 70 = 90 |
| `10, 20, 30` | `100` | no pair | no sum gives 100 |
| `30, 30, 45` | `60` | `0, 1` | two equal amounts are two transactions |

## Rules

- You cannot use the same transaction twice.
- Amounts can be repeated or negative.
- If there are several valid pairs, any of them will do.

## Solved when

- All the exercise tests are green.
- The list is traversed only once: **O(n)** time.
- You can explain what you keep in memory and why.
