# Guide: the catalogue filters

## What you are being asked

Validate at the **boundary**: the point where data from outside enters the program. Past that point the types must be true.

## Diagnosis

1. A query string is always text. `?inStock=false` arrives as the string `"false"`.
2. `z.coerce.boolean()` calls `Boolean(value)`, and every non-empty string is `true`.
3. `z.coerce.number()` accepts `-1`, `1.5` and `100000`. PostgreSQL rejects a negative `LIMIT`, which becomes a `500`.
4. `tag` skips the schema: `req.query.tag as string`. Repeating the parameter gives an array, and arrays have no `toLowerCase`.

TypeScript checks the code, not the data. Types are erased before the program runs, so `as` is a promise you make, not a check.

## Step 1: Say which values are accepted

`z.enum(['true', 'false'])` accepts two words and nothing else, and `transform` turns them into a boolean. The numbers get `.int()` and a range. The `max` also protects the database from a request for the whole table.

## Step 2: Validate the tag with the rest

`tag` moves into the schema, lower-casing included, and the cast disappears. Now nothing reads `req.query` without going through `parse`, and the error middleware turns any failure into a `400`.

## Common mistakes

- `inStock === 'true'`: `?inStock=yes` then means `false`, without telling anyone.
- Clamping (`Math.min(limit, 100)`): the client believes it got what it asked for.
- Checking `typeof tag === 'string'` in the route: it works here, but the rules end up spread over the code.
- Catching the `500` and answering `400`: it also hides real failures of the database.

## Alternatives

- `z.stringbool()` accepts `true/false`, `yes/no`, `1/0` and more: handy, but looser than this contract.
- `z.strictObject` would also reject unknown parameters. Useful to catch typos, risky for tracking parameters added by others.
- Fastify validates the query with a JSON schema before the handler runs.

## Follow-up questions

- **Where else does the boundary apply?** Bodies, headers, path parameters, environment variables, messages from a queue and answers from other services.
- **Why not validate in the service layer?** The service should receive data that is already right; business rules (enough stock) belong there, the shape of the input does not.
- **What is the risk of `LIMIT/OFFSET` on a large table?** The database reads and throws away the skipped rows, and pages shift when rows are inserted. Keyset pagination (`WHERE id > $last`) avoids both.
