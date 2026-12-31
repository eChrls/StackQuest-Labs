# Rise and fall

A campaign works if a user's activity **rises to a peak and then falls**. Marketing wants to measure how many days fit that pattern.

Implement the function: pick days in order, not necessarily consecutive, so that activity always rises up to a peak and then always falls. Return the maximum length.

## Example

| Activity | Result | One possible pattern |
|---|---|---|
| `3, 9, 5, 12, 7, 15, 4, 2` | `6` | 3, 9, 12, 15, 4, 2 |
| `1, 2, 3, 4` | `4` | rise only |
| `1, 1, 1` | `1` | a single day |

## Rules

- The rise and the fall are strict: two equal values do not count.
- Either side may be missing: only rising or only falling is also valid.
- An empty list returns `0`.

## Solved when

- All the exercise tests are green.
- The cost is **O(n²)** or better.
- You can explain why the peak is subtracted once.
