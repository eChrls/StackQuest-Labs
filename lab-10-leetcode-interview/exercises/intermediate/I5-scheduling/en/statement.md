# Window scheduling

The systems team can handle only one maintenance job at a time. Given the windows requested for the night, they want to know **the maximum number they can do without overlaps**.

Implement the function. Each window is a start and an end. Return the maximum number of compatible windows.

## Example

| Windows | Result | One possible selection |
|---|---|---|
| `1-3, 2-4, 3-5, 5-7` | `3` | 1-3, 3-5, 5-7 |
| `1-10, 2-3, 4-5, 6-7` | `3` | 2-3, 4-5, 6-7 |
| `0-2, 2-3` | `2` | one starts just as the other ends |

## Rules

- The start is included and the end is not: `0-2` and `2-3` are compatible.
- Windows can arrive in any order.
- They are all worth the same: what matters is how many are done, not how long they last.
- With no windows, the result is `0`.

## Solved when

- All the exercise tests are green.
- The cost is **O(n log n)**.
- You can justify why your selection criterion always gives the maximum.
