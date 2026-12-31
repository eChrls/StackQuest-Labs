# Guide: sign-ups for the food bank shifts

## How to read this change

The description makes promises: never more than the capacity, repeating changes nothing, 0 closes a shift, once per shift. Look for the line that keeps each one, and try to break it with two requests at once, with an error half way and with the smallest value allowed. "Two copies behind a gateway" is not decoration either: it rules out anything that lives in the memory of one process.

Six problems. The first three block the merge.

## Step 1: The last place can go to two volunteers

`signUp` counts, compares and then inserts. Between the count and the `INSERT` there is a trip to the database, and another request fits there: both read "1 of 2 taken", both insert, and the shift has 3. The primary key only prevents the same volunteer twice.

**Impact.** Somebody arrives at seven in the morning and has no seat in the van. It happens exactly when it matters, with the shifts that fill up fast.

Locking the row of the shift makes the second request wait for the first to finish:

```ts
await client.query('BEGIN');
const { rows: [shift] } = await client.query('SELECT capacity FROM shifts WHERE id = $1 FOR UPDATE', [shiftId]);
// count, compare and insert with the same client
await client.query('COMMIT');
```

## Step 2: The order of the list lets anybody write SQL

`sort` goes from the address to the text of the query without anybody looking at it. `pool.query` with a single text accepts several statements, so `?sort=starts_at; DELETE FROM shifts` deletes every shift. The type `string` protects from nothing: it is what an attacker sends.

**Impact.** Any volunteer can read, change or delete the whole database.

A column name cannot be a parameter (`$1`), so it is chosen from a closed list:

```ts
export const SORTS = ['starts_at', 'place'] as const;
const Sort = z.enum(SORTS).default('starts_at');

res.json(await listShifts(pool, Sort.parse(req.query.sort)));
```

## Step 3: Nobody waits for the reminders

`forEach` ignores what its function returns. With an `async` function, that is a promise that nobody waits for: `sendReminders` answers `{ shifts: 3 }` before the emails have gone out. If one fails, the error is an unhandled rejection, and Node.js ends the process.

The test passes by luck: the fake mailer answers at once, and the first email leaves before the first `await`.

**Impact.** The job sees a `200` and the alarm never sounds, although nobody has received anything. And an error of the mail provider takes down the whole API.

A `for...of` loop waits, and each shift handles its own error:

```ts
for (const shift of shifts) {
  try {
    for (const email of shift.emails) await mailer.send(email, `Your shift in ${shift.place} is coming up`);
    await pool.query('UPDATE shifts SET reminded_at = now() WHERE id = $1', [shift.id]);
    reminded += 1;
  } catch (error) {
    console.error(`The reminder of shift ${shift.id} failed`, error);
  }
}
```

## Step 4: A shift cannot be closed

`changes.capacity || shift.capacity` takes the second value whenever the first is "falsy", and `0` is. The schema accepts the `0` on purpose, but it is lost here, and the answer is `200` with the old capacity.

**Impact.** The coordinator closes a shift, the API says yes, and volunteers keep signing up.

`??` only replaces `null` and `undefined`:

```ts
const capacity = changes.capacity ?? shift.capacity;
```

## Step 5: The list loads every sign-up in history

`SELECT shift_id FROM signups` has no `WHERE`: it brings all the rows to Node.js, past shifts included, and then goes through all of them once per shift.

**Impact.** With the 40,000 sign-ups that are about to be imported and 50 shifts to come, that is two million comparisons for each visit to the main page. In Node.js, meanwhile, no other request moves forward.

The database counts, and only for the shifts of the list:

```ts
const { rows } = await pool.query<{ shift_id: number; taken: number }>(
  'SELECT shift_id, count(*)::int AS taken FROM signups WHERE shift_id = ANY($1) GROUP BY shift_id',
  [shifts.map((shift) => shift.id)],
);
```

## Step 6: The test of the full shift cannot fail

If `signUp` accepts the volunteer, nothing is thrown, the `catch` does not run and the test ends in green. It only checks **which** error there is, if there is one. Besides, the risky parts have no test: two requests at once, capacity 0 and an email that fails.

**Impact.** The most important rule of the change has a test that gives confidence and protects nothing.

```ts
await expect(signUp(pool, shift, 3)).rejects.toMatchObject({ status: 409 });
```

## Other fair comments

They are not on the list, but they are good questions for Oriol:

- If the third email of a shift fails, the next hour writes again to the first two. For a reminder it is acceptable; for an invoice it would not be.
- If two copies of the job ran at once, both would send. A `FOR UPDATE SKIP LOCKED` over the shifts would avoid it.

## How to say it

Put first what blocks, and separate it from the rest: "Before merging: 1, 2 and 3. The others can go in this pull request or in another one today." For the first problem, the sequence of both requests convinces more than the words "race condition".

## Follow-up questions

- **Why not a `Set` of shifts being processed, in memory?** Two copies of the API run. Each one has its own memory, so both would let their request through. The lock has to be in what they share, the database.
- **Is there an alternative to `FOR UPDATE`?** Yes: a counter in `shifts` with `UPDATE ... SET taken = taken + 1 WHERE id = $1 AND taken < capacity`, checking that it changed one row. It is faster, and in exchange there is one more value to keep in step.
- **How would you detect `forEach` with `async` automatically?** With the rule `no-misused-promises` of typescript-eslint. What a tool can find should not depend on somebody's eyes.
- **Would you ask for a test of the race?** Yes. Three requests with `Promise.allSettled` and only one place are enough. It does not prove that there is no race, but it fails almost always if somebody removes the lock.
