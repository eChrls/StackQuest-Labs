# Guide: recovery after a partial failure

## What happens

Reconciliation only asks whether each document exists. The `stale` list is declared, returned and
used by repair, but nothing ever adds to it.

## Step 1: Compare content, not existence

Comparing the whole document avoids a list of "important fields" that goes out of date. Repair
already rewrites `missing` and `stale` by their stable id, so it is idempotent with no further
change.

## Follow-up questions

- **This reads one document per payment. What about millions?** Page through both stores, use `_mget`,
  or compare a version or hash per document.
- **What if a payment was deleted in PostgreSQL?** This only walks the database, so orphan documents
  stay. A second pass over the index is needed.
- **What if a payment changes during the repair?** Use external versioning in Elasticsearch so an
  older write cannot overwrite a newer one.
- **How would you avoid needing this?** A transactional outbox: the change and the "to be indexed"
  event are committed together and retried until done.
