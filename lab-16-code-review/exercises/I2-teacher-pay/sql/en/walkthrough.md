# Guide: teachers' pay at the music school

## How to read this change

With SQL, reading the query is not enough: bring rows. Three teachers are enough for `monthly_pay.sql`: one with a group, one with a lesson on the last evening and one without lessons. For a migration, the question is always the same: what happens with the rows that are already there?

Six problems. The first three block the merge: one stops the release, and the other two pay wrong amounts.

## Step 1: The migration fails as soon as there are lessons

`ADD COLUMN ... NOT NULL` without a default needs a value for the rows that already exist, and there is none. PostgreSQL refuses it: `column "rate_cents" of relation "lessons" contains null values`. The tests do not see it, because they migrate an empty database.

**Impact.** The release stops on Sunday. The migration runs in a transaction, so nothing is left half done, but the desk application needs the new column on Monday morning.

First the column, then its values, and in the end the constraint:

```sql
ALTER TABLE lessons ADD COLUMN rate_cents integer CHECK (rate_cents > 0);
UPDATE lessons l SET rate_cents = t.rate_cents FROM teachers t WHERE t.id = l.teacher_id;
ALTER TABLE lessons ALTER COLUMN rate_cents SET NOT NULL;
```

Somebody has to decide which rate the old lessons take. Here, today's. It is worth asking.

## Step 2: A group of eight is paid eight times

Each join multiplies rows. A lesson with three students comes out of the join with `attendance` three times, and `sum(l.rate_cents ...)` adds its rate three times. Adjustments do the same: with two, everything is doubled. `count(DISTINCT l.id)` is a sign that somebody saw the repeated rows and fixed only the count.

**Impact.** The school pays several times over for its group lessons, and it notices when the money has already left.

Each table is reduced to one row per lesson **before** joining it:

```sql
LEFT JOIN (SELECT lesson_id, count(*) AS students
           FROM attendance GROUP BY lesson_id) s ON s.lesson_id = l.id
LEFT JOIN (SELECT lesson_id, sum(amount_cents) AS amount_cents
           FROM pay_adjustments GROUP BY lesson_id) a ON a.lesson_id = l.id
```

`sum(DISTINCT l.rate_cents)` is not a fix: two different lessons with the same rate would count as one.

## Step 3: The last day of the month is not paid

The end of the range is 31 March **at 00:00**. `starts_at` has a time, so every lesson of the 31st is outside, except one at midnight. `close_month.sql` uses the right range, and marks those lessons as paid.

**Impact.** Every month, the teachers lose the lessons of the last day. As they are marked as paid, they do not appear in the next payroll either.

A half-open range has no last instant to work out:

```sql
AND l.starts_at >= CAST(:month AS date)
AND l.starts_at < CAST(:month AS date) + INTERVAL '1 month'
```

## Step 4: A teacher without lessons disappears

The `LEFT JOIN` keeps the teacher, with `NULL` in all the columns of `lessons`. Then `WHERE ... NOT l.paid` asks about one of them: `NOT NULL` is `NULL`, which is not true, and the row is thrown away. A condition in `WHERE` on the right-hand table turns the `LEFT JOIN` into an `INNER JOIN`.

**Impact.** The file for the bank has fewer rows than it expects. A teacher on leave, or with everything already paid, is missing instead of having a zero.

The condition is about which lessons to join, so it goes in the `ON`. And the sum of no rows is `NULL`, not 0:

```sql
      AND l.starts_at < CAST(:month AS date) + INTERVAL '1 month'
      AND NOT l.paid
...
coalesce(sum(l.rate_cents + coalesce(a.amount_cents, 0)), 0) AS pay_cents
```

`t.active` does stay in the `WHERE`: it is about the left-hand table.

## Step 5: The foreign key of the adjustments has no index

PostgreSQL creates an index for the primary key, but not for `lesson_id REFERENCES lessons`. Each time a lesson is deleted, `ON DELETE CASCADE` looks for its adjustments by reading the whole table. The other tables of the school do have theirs, such as `attendance_by_student`.

**Impact.** Nobody notices on the first day. In a few years, deleting the lessons of a term that is cancelled takes minutes, with locks held meanwhile.

```sql
CREATE INDEX pay_adjustments_by_lesson ON pay_adjustments (lesson_id);
```

## Step 6: The tests avoid every difficult case

One student per lesson, lessons in the middle of the month, at most one adjustment, and no look at the teachers without lessons. The migration only runs on an empty database. The five problems above live exactly there.

**Impact.** A green build says that the easy cases work. In a payroll, the money is in the others.

Ask for a test for each rule of the description, with the most awkward data that is still normal:

```python
def test_a_lesson_is_paid_once_however_many_students_it_has(db):
    group = lesson(db, 1, "2026-03-03 17:00", 2000)
    db.execute("INSERT INTO attendance VALUES (%s, 2), (%s, 3)", (group, group))
    assert pay_of(db, "Clara")["pay_cents"] == 2000
```

## Other fair comments

They are not on the list, but they are good questions for Irene:

- `close_month.sql` marks what is in the month **now**. A lesson added between the payroll and the transfers would be marked without being paid. It would be safer to keep which lessons went into each payroll.
- All the lessons since 2015 have `paid = false`. The query asks for one month at a time, so they do not appear, but somebody will ask for an old month one day.

## How to say it

A table with three rows explains the second problem better than a paragraph: lesson, student, rate. Attach the query that shows it. And ask for a comparison with last month's spreadsheet before the first transfer: it is the cheapest test of all.

## Follow-up questions

- **How would you detect a multiplied join without reading the query?** By comparing totals: the sum of the rates of the month, asked directly to `lessons`, has to be the same as the payroll without adjustments.
- **Why not `BETWEEN` with `'2026-03-31 23:59:59'`?** It leaves out the last second and depends on the precision of the type. With `>=` and `<` there is no gap and no overlap between one month and the next.
- **Would the migration be safe with the school open?** The `UPDATE` of 90,000 rows locks them until the end, and `SET NOT NULL` reads the table with a strong lock. It takes seconds, so with the school closed it is fine. With millions of rows it would be done in batches, with a `CHECK ... NOT VALID` validated afterwards.
- **Why keep the rate in each lesson if it is already in `teachers`?** Because they are different facts: what is charged today and what was agreed that day. Without the copy, a rise would change payrolls that are already closed.
