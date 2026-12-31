# Guide: merchant summary

## What you are being asked

A small feature that crosses every layer. The points that separate a good solution: who does the sums, empty cases, and what the screen shows while data travels.

## Diagnosis

There is no endpoint and no card. The data is already there: `payment` has merchant, status and amount.

## Step 1: Compute the summary in the database

One `group by status` query returns at most four rows whatever the number of payments. `sum` over a `numeric` column is exact and arrives as `BigDecimal`. The service turns the rows into a fixed shape, with zeros for missing statuses, and answers 404 for an unknown merchant.

## Step 2: Give the frontend a typed call

The type and the request function live next to the others. A failed status code becomes an error, so the component only has two outcomes to handle.

## Step 3: Show the card

The component clears its data when the merchant changes and ignores the answer of the previous one: the cleanup function of the effect marks it as outdated.

## Common mistakes

- **Loading every payment and adding in Java** (or worse, adding in the browser the five on screen).
- **`double` for money.** Ten times 0.10 is not 1.00.
- **Forgetting the merchant without payments**, which gives a `null` sum or a 404.
- **No guard against late answers.** Click two merchants quickly and the card shows the first one under the name of the second.

## Alternatives

- A single query with `count(*) filter (where status = 'CAPTURED')` and `sum(...) filter (...)` returns one row with every figure.
- A data library (TanStack Query) keys the answer by merchant and solves the late answer and the caching.

## Follow-up questions

- **Is a million payments per merchant a problem?** The aggregate still reads them all. An index on `(merchant_id, status) INCLUDE (amount)` helps; beyond that, keep running totals.
- **Are the figures consistent with the list?** They come from two requests, so a change in between can show. Usually acceptable; say so.
- **Should the card refresh after a capture?** Yes: pass it the same version number that reloads the list.
