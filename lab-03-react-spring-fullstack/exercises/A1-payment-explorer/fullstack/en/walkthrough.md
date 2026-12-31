# Guide: the payment explorer freezes

## What you are being asked

"Fast on both sides" means little data leaves the database, little travels and little is drawn. Then come the details that only appear once the data is remote: order, limits and answers out of order.

## Diagnosis

1. One request brings all thirty thousand payments, several megabytes.
2. The browser filters the array on every render and draws a row for each result.
3. On the server, `findAll` builds thirty thousand entities for each visit.

## Step 1: Filter and page in the database

Each filter that arrives becomes a condition; `findAll(specification, pageable)` adds `LIMIT` and `OFFSET` and runs a count. The sort includes the id, so that equal dates cannot move rows between pages. The text is escaped before it goes into `LIKE`.

## Step 2: Ask for one page from the browser

The text is debounced, the effect cancels its own request when anything changes, and every filter goes back to page 0 in the same event.

## Step 3: Index the default view

With thirty thousand rows, `EXPLAIN (ANALYZE, BUFFERS)` of the unfiltered first page shows a sequential scan and a sort that read about 350 buffers, some 6 ms here. With `(created_at DESC, id DESC)` it reads 4 buffers through the index, under 0.1 ms. The merchant view was already served by `payment_merchant_created_idx`.

## Common mistakes

- **`findAll()` and `subList`.** The answer is small and the server still loads everything.
- **Sorting only by date.** Ties have no defined order, so rows repeat or vanish between pages.
- **Passing `size` through.** `size=1000000` brings the old problem back.
- **A debounce without cancelling.** It only makes the wrong order less frequent.
- **`:status is null or status = :status`.** One query for every combination gets a generic plan, and PostgreSQL may not even know the type of a null parameter.

## Alternatives

- Keyset pagination (`where (created_at, id) < (?, ?)`): every page costs the same and new rows do not shift pages, but there is no "go to page 700".
- A trigram index (`pg_trgm`) for `%text%` searches, which a B-tree cannot help.
- Dropping the exact total: the count reads every matching row.

## Follow-up questions

- **Why is page 1,000 slow with `OFFSET`?** The database produces and throws away all the earlier rows.
- **What does the index cost?** Space and work on every insert and update of those columns.
- **How do you keep the filters after a reload?** Put them in the address of the page, which also makes searches shareable.
