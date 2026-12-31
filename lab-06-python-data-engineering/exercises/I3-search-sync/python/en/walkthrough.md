# Guide: elasticsearch synchronisation

## What happens

Two problems with the same symptom. The sync selects only `CAPTURED` payments, and it answers
before Elasticsearch has refreshed the index, so an immediate search can miss a document that was
accepted.

## Step 1: Project every payment

A projection that silently drops some states gives "not found" for payments that exist. Listing
more statuses would break again the day a new one appears.

## Step 2: Answer only when search can see it

Elasticsearch is *near* real time: documents become searchable after a refresh, about once a
second. `wait_for` waits for it without forcing an expensive one. The `PUT` to a fixed id already
makes the sync repeatable: a second run overwrites instead of adding.

## Follow-up questions

- **Is `wait_for` good for a large sync?** Not one document at a time. Use the `_bulk` API and one
  refresh at the end.
- **What happens if the sync fails halfway?** Some documents are new and some old. Because ids are
  stable, running it again is safe.
- **How would you avoid full resyncs?** Record changes in an outbox table in the same transaction and
  have a worker apply them to Elasticsearch, with retries.
