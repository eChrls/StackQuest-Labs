# Balanced events

The event log marks with symbols where each block starts and ends. Before processing a line you have to check that **every block is closed, and in the right order**.

Implement the function: return true if the line is balanced and false if not.

The pairs are `()`, `[]`, `{}` and `<>`.

## Example

| Line | Result | Reason |
|---|---|---|
| `PAYMENT[AUTH{OK}]` | balanced | every block closes inside the one that contains it |
| `([)]` | no | brackets and parentheses cross |
| `((` | no | blocks are left open |
| *(empty)* | balanced | there is nothing left unclosed |

## Rules

- Ordinary text is ignored.
- A closing symbol must match the latest block that is still open.

## Solved when

- All the exercise tests are green.
- The line is traversed only once: **O(n)**.
- You can explain why counting symbols is not enough.
