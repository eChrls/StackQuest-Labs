# Guide: duplicate ingestion

## What happens

The endpoint inserts every valid row it receives, and the table has no rule about
`source_event_id`. Nothing in the system knows that two rows are the same event.

## Step 1: Put the rule in the database

A unique constraint is checked atomically for every writer, which no check in Python can do.
Duplicates are now an error instead of bad data. In production you would first have to clean the
duplicates that already exist, or the migration fails.

## Step 2: Make the insert idempotent

`ON CONFLICT DO NOTHING` turns a replay into a no-op without raising, so one duplicate does not
abort the whole batch. It also covers repeats inside the same batch. `accepted` still counts valid
records; `inserted` counts new rows.

## Common wrong fixes

- Selecting before inserting: two workers can both see nothing and both insert.
- Keeping a set of seen ids in memory: it is lost on restart and not shared between workers.

## Follow-up questions

- **Is this exactly-once delivery?** No. Delivery is at least once; the constraint makes processing
  idempotent, which gives the same result.
- **What if the replayed event has a different amount?** It is ignored here. If corrections are
  possible, use `ON CONFLICT DO UPDATE` with a version or event timestamp, or record a conflict.
- **What does the constraint cost?** A unique index: extra space and a little work on every insert.
