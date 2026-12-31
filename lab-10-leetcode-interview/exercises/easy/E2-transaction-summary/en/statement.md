# Transaction summary

Every night a file with the day's transactions arrives, and the finance team needs to know **how much approved money each user has moved**.

Each line has four fields separated by `|`:

```text
date|user|amount|STATUS
```

Implement the function and return the approved total for each user.

## Example

| Line | Counts? |
|---|---|
| `2026-08-20T10:00\|user-1\|25.50\|APPROVED` | yes |
| `2026-08-20T10:02\|user-2\|40.00\|DECLINED` | no, it is declined |
| `2026-08-20T10:05\|user-1\|15.50\|APPROVED` | yes |

Result: `user-1` with `41.00`.

## Rules

- Only lines with the exact status `APPROVED`, in upper case, count.
- A user with no approved transactions does not appear in the result.
- A malformed line, with a different number of fields or an amount that is not a number, is ignored without stopping the rest.
- The total must be exact: `Decimal` in Python or `BigDecimal` in Java.

## Solved when

- All the exercise tests are green.
- The file is traversed only once.
- You can explain why you do not use floating point for money.
