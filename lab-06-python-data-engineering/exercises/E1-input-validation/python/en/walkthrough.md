# Guide: input validation

## What happens

The row without an amount passes validation because the schema says the field is optional. The
ingestion code then turns "I do not know" into `0.00`, which looks like real data to every report.

## Step 1: Make the amount part of the contract

With no default, Pydantic rejects both a missing key and an explicit `null`. The loop already
counts any validation error as rejected, so nothing else is needed to report it. `0.00` is still
valid, because it is a value somebody sent.

## Step 2: Remove the invented values

The fallbacks are dead code now, and dead code that fabricates money is worth deleting: it would
come back to life if somebody made the field optional again. Both ingestion endpoints had it.

## Follow-up questions

- **Where should validation happen?** At the boundary, before anything is stored. Database constraints
  (`NOT NULL`, `CHECK`) are a second line of defence, not the first error message.
- **What would you do with rejected rows?** Keep them with the reason in a dead-letter table or file,
  so somebody can fix and replay them. A counter alone loses the evidence.
- **Why `Decimal` and not `float`?** Binary floating point cannot represent most decimal amounts
  exactly, and the errors add up in totals.
