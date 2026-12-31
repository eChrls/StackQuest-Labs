# Guide: slow order history

## Diagnosis

The plan reads all of `orders` and all of `customers`, then sorts to keep twenty rows. There is no
index, and both conditions wrap a column in a function.

## Step 1: The indexes

- `customers (lower(email))`: an expression index, matching the comparison. Unique, because an email
  belongs to one customer.
- `orders (customer_id, ordered_at DESC, id DESC)`: equality column first, then the columns of the
  `ORDER BY`. Inside one customer the entries are already in the order of the screen.

Run the plan again: it is better, but still reads far more than needed.

## Step 2: Let the index do the filtering and the sorting

`extract(year FROM ordered_at) = :year` cannot use the index on `ordered_at`: the database has to
calculate it for every entry. The half-open range says the same thing about the column itself.

With a join, PostgreSQL does not know that only one customer can match in the way it needs to keep the
order of the second table, so it collects all their orders and sorts them. With a scalar subquery the
customer is a single value: the index is read from the newest entry of the year and `LIMIT` stops it
after twenty. The `Sort` node disappears.

## How to read the result

Look at `Buffers: shared hit=…` on the top line. It is the number of pages the query touched, and it is
the same on a fast and on a slow computer.

## Common mistakes

- One index per column. The database still reads every order of the customer and then sorts.
- An index on `ordered_at` alone: it looks good for a customer with many orders and reads the whole
  year for a customer with few.
- Testing with one customer only. Data is skewed: check the biggest and the smallest.

## Follow-up questions

- **What would `INCLUDE (status)` add?** An index-only scan, without visiting the table, as long as
  vacuum keeps the visibility map up to date.
- **What does the index cost?** Space, and extra work on every insert and on updates of its columns.
- **How would you page to the next 20?** Keyset pagination: `WHERE (ordered_at, id) < (:last_at,
  :last_id)` with the same index. `OFFSET` reads and throws away all the earlier rows.
