# Guide: duplicate transfer

## What happens

The key is stored but never checked, and the column has no constraint, so every retry inserts a
new row.

## Step 1: Make the key unique

The database now rejects a second row with the same key, atomically. On an existing database
this is a migration, and the duplicates already stored have to be resolved first.

## Step 2: Answer a repeat with the original

Inserting first and handling the conflict has no window between check and write. The endpoint
already answers `200` when the service says the transfer was not created.

## Follow-up questions

- **Why is checking before inserting not enough?** Two requests can both find nothing and both insert.
  Only the database sees all writers.
- **What if the same key arrives with a different amount?** It is a client bug: answer 409 or 422
  instead of returning the old transfer. Store a hash of the request to detect it.
- **How long do you keep keys?** As long as a client may retry, often 24 hours or more, with a clean-up
  job.
- **What if the transfer calls an external bank?** Save it as pending first, call the bank with the
  same key and reconcile the ones whose answer was lost.
