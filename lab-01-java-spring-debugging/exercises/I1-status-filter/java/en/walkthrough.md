# Guide: the status filter is ignored

## What you are being asked

To follow a value through several layers and find **where it gets lost**, without touching the ones that work.

## Diagnosis

1. **Controller:** receives `status`, converts it and passes it to the service. It arrives fine.
2. **Service:** checks whether the status is null, but in both cases calls the same method, the one that does not filter. This is where it is lost.
3. **Repository:** already has the filtered query, and nobody uses it.

A test that only exercises the repository passes even though the application fails. That is why it is worth testing from the entry point.

## Step 1: Use the query that filters

When there is a status, the service calls `findByMerchant_IdAndStatusOrderByCreatedAtDesc`. PostgreSQL returns only the rows needed and the order is kept. Without a status nothing changes.

## Step 2: Answer 400 to an unknown status

The controller received text and converted it with `valueOf`, which throws `IllegalArgumentException`. Nobody handles it, so the client saw a 500 error for its own mistake.

If the parameter is of type `PaymentStatus`, Spring converts it and answers 400 when it cannot. The manual conversion also disappears, and the method signature now says which values it accepts.

## Common mistakes

- Filtering in memory with a stream after loading everything: the result is correct, but with thousands of payments it is wasteful.
- Returning an empty list for an unknown status: the client will not know it was misspelled.
- Catching any `IllegalArgumentException` and turning it into a 400: it would hide internal errors.

## Alternatives

A single query with `(:status is null or p.status = :status)` avoids the condition in the service. In exchange it is less clear and can produce worse execution plans.

## Follow-up questions

- **What if date and amount filters are added?** One method per combination does not scale: move to `Specification` or a dynamic query.
- **What if a merchant has a million payments?** It needs pagination, with an index on merchant, status and date.
- **Which test would have caught it?** One that calls the endpoint with a status and checks that no other status comes back. It needs payments in at least two statuses: with only one, it passes even when the filter is ignored.
