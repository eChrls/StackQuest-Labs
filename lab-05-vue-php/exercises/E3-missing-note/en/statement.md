# A task without a note arrives with an empty one

Another team reads our open tasks to build a report of tasks that still need a note. The report has been empty since the last release.

## What happens

Task `Prepare invoice` has no note in the database. `GET /api/tasks?customer=1` returns it with `"note": ""`.

## What should happen

- A task without a note is returned with `"note": null`.
- A task with a note returns it unchanged.
- "No note" and "empty note" are different things.

## Rules

- Do not change the database schema or the tests.

## How to investigate

1. Press **View app**, open the browser developer tools, **Network** tab, reload the view and read the answer of `tasks`.
2. Press **Test** and compare the expected value with the received one.

## It is solved when

- The tests of the exercise are green.
- The API returns `null` for a task without a note.
- You can explain who relies on the difference.
