# The payment explorer freezes

The **Payment explorer** (top of the dashboard) lists the payments of every merchant. It was fine with sixteen. Two large merchants joined and there are now thirty thousand: the page takes seconds to open and every key pressed in the search box freezes it.

## What should happen

The server does the filtering and sends one page at a time.

`GET /api/payments`

| Parameter | Meaning |
|---|---|
| `merchantId` | Optional |
| `status` | Optional |
| `q` | Optional: text contained in the description, ignoring case, taken literally (`%` and `_` are ordinary characters) |
| `page` | From 0. Default 0 |
| `size` | Default 20, at most 100 |

The answer has the same shape as the other paginated list: `content`, `page`, `size`, `totalElements`, `totalPages`. Newest first; payments of the same instant by id, highest first.

On the screen:

- 20 rows, **Previous** and **Next** (disabled at the ends), `Page 1 of N` and the total as `N payments`;
- changing a filter goes back to the first page;
- typing does not send one request per key;
- the answer to an older search never replaces a newer one;
- with no results it says `No payments match`;
- keep the labels `Merchant`, `Status`, `Description contains` and the table name `Payments`.

## Rules

- The database returns only what the page needs: no filtering or slicing in Java or in the browser.
- Do not change the tests.
- Add a database index only if a plan shows that it helps. A new migration file: never edit one that has already run.

## How to investigate

1. Press **View app** and watch the **Network** tab while the explorer loads.
2. In the editor terminal, `psql` opens the database of the application: try `EXPLAIN (ANALYZE, BUFFERS)` on the queries you care about.
3. Press **Test**.

## It is solved when

- The tests of the exercise are green.
- You can show the plan of the default search before and after any index.
