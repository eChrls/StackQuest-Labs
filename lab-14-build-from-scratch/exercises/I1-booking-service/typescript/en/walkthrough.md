# Guide: a room booking service

## What you are being asked

A take-home test in miniature. The tests say whether it works; a reviewer then looks at how the code is divided, how errors are handled and what you decided about the things the statement leaves open.

## How to plan it

Build in slices that can be tested: the happy path first, then refusing wrong input, then the rule that involves other bookings, then the query. Each step below turns one more test file green.

## Step 1: Create, read, list and cancel

Three files: `store.ts` owns the data, `app.ts` translates HTTP to store calls, `server.ts` wires them and listens. ISO 8601 texts in the same format sort in time order, so no date objects are needed to list them.

## Step 2: Refuse what does not make sense

`rules.ts` describes a valid booking with Zod, including the rules that involve two fields. The routes call `parse`, and a single error middleware turns failures into `400`. Because `parse` returns only the known fields, a client cannot choose its own `id`.

## Step 3: No overlaps

Intervals overlap when each starts before the other ends; `<` and not `<=`, so that meetings can touch. The check and the insert run without any `await` between them, and JavaScript runs one request at a time until the next `await`, so ten simultaneous requests cannot all pass.

## Step 4: Free slots

A single pass over the bookings of the day, which are sorted and cannot overlap. An unknown room in the path is a `404`; a bad `date` in the query is a `400`.

## Common mistakes

- Listing five cases of overlap with `||`. The two-comparison rule covers all of them.
- `new Date('2027-03-01')` and local time: the server's time zone then changes the result.
- An `await` (a database call) between the check and the insert, without a lock or a constraint.
- Everything in one route handler: it passes the tests and fails the review.

## Alternatives

- `node:http` without a framework, a class per room holding its sorted bookings, or a bitmap of quarter hours for each day.
- With PostgreSQL, an exclusion constraint on a `tstzrange` column (`EXCLUDE USING gist`) enforces no overlaps for every copy of the service.

## Follow-up questions

- **Two copies of the service run: what breaks?** Each has its own memory. The data moves to a database and the overlap rule must be enforced there, with a constraint or a lock.
- **What would you do about a client that retries a `POST`?** The retry gets `409` against its own booking. An `Idempotency-Key` header lets the server return the first answer again.
- **How would you support time zones?** Store instants in UTC and the zone of the office separately; "08:00 to 20:00" is a local rule and daylight saving changes its UTC value.
- **What is missing for production?** Authentication (who may cancel), persistence, logs, a health check and limits on the body size.
