# Guide: data reconciliation

## What happens

The "expected" side includes every status, while the "persisted" side only reads `CAPTURED` rows.
A comparison of two different things produces false alarms and hides real ones.

## Step 1: Compare like with like

`GROUP BY status` already separates the states. Removing the filter also covers statuses that only
exist in the database, which is exactly what a reconciliation is for. Listing the statuses found
in the source would miss them.

## Follow-up questions

- **Why not overwrite the database with the source?** Because you do not know yet which side is
  wrong. Explain the difference first, then correct it with an auditable operation.
- **The totals match. Is the data right?** Not necessarily: two errors can cancel each other. Compare
  per event (`source_event_id`) when it matters.
- **How would you scope this to one day of data?** Filter both sides by the same window, taking care
  with time zones and late events.
