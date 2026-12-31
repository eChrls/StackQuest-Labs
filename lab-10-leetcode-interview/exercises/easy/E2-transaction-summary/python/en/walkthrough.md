# Guide: transaction summary

## What you are being asked

This is a data reading and aggregation exercise. What is assessed is care: what you do with dirty data, which type you choose for money and whether you avoid hiding errors.

It is worth asking before writing whether a wrong line should stop the process or just be ignored. Here it is ignored.

## Step 1: Add up the correct lines

Each line is split into fields. If there are not exactly four, or the status is not `APPROVED`, move on to the next. The rest accumulates in a dictionary from user to total.

Because an entry is only created when an approved amount is found, users with none are left out without special handling.

The total uses `Decimal`, built from the text. With floating point, `0.1 + 0.2` gives `0.30000000000000004`, and with money that error accumulates.

One case still fails: an amount such as `abc` stops the whole batch.

## Step 2: Ignore amounts that are not numbers

The conversion is wrapped in a `try/except` for `InvalidOperation`. **That** error is caught and not just any: if something else fails, you want to see it.

`Decimal("NaN")` and `Decimal("Infinity")` are valid text for Python, but they are not amounts. `is_finite()` discards them.

The cost is **O(n)** time, with n lines, and **O(u)** memory, with u users.

## Common mistakes

- Using `float` for money.
- Catching `ValueError`: `Decimal` raises `InvalidOperation`, which is not a subclass of it.
- Catching any exception, so a programming error looks like a dirty line.
- Comparing the status case-insensitively: `approved` is not valid.

## Alternatives

With a huge file there is no need to hold it all in memory: reading it line by line is enough, because only the totals are kept.

## Follow-up questions

- **How would anyone know that lines were ignored?** By counting them and logging the number. Ignoring silently is dangerous in a financial process.
- **What if there are several currencies?** The key becomes user and currency: they cannot be added together.
- **What if the same transaction arrives twice?** An identifier is needed; with these four fields it cannot be told apart from two identical purchases.
