# Guide: duplicate transfer

## What happens

The key is stored but never checked, and the column has no constraint. `synchronized` makes the
inserts happen one after the other, which changes nothing.

## Step 1: Make the key unique

Hibernate creates the unique constraint from the mapping. On an existing database this is a
migration, and the duplicates already stored have to be resolved first.

## Step 2: Answer a repeat with the original

Inserting first and handling the conflict has no window between check and write. `save` runs in
its own transaction, so the lookup afterwards is clean; inside a larger `@Transactional` method
the failed transaction could not be reused. `synchronized` is no longer needed.

## Follow-up questions

- **Why is checking before inserting not enough?** Two requests can both find nothing and both insert.
  Only the database sees all writers.
- **What if the same key arrives with a different amount?** It is a client bug: answer 409 or 422
  instead of returning the old transfer. Store a hash of the request to detect it.
- **How long do you keep keys?** As long as a client may retry, often 24 hours or more, with a clean-up
  job.
- **What if the transfer calls an external bank?** Save it as pending first, call the bank with the
  same key and reconcile the ones whose answer was lost.
