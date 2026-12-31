# The query includes finished tasks

A new mobile app uses the same API as **Task desk** to show the pending work of each customer. Its users see tasks that were finished weeks ago.

## What happens

`GET /api/tasks?customer=1` is documented as "the open tasks of the customer". It also returns `Archive contract`, which is `DONE`. The web page does not show it.

## What should happen

- The API returns only the open tasks of the customer.
- The order stays the same.
- Each customer only receives their own tasks.

## Rules

- Do not change the database schema or the tests.
- Fix the server: other clients call the API.

## How to investigate

1. Press **View app**, open the browser developer tools, **Network** tab, reload the view and read the answer of `tasks`. Compare it with the page.
2. Press **Test** and read which tasks were expected.

## It is solved when

- The tests of the exercise are green.
- The API answer matches what the page shows.
- You can explain why nobody noticed it on the web page.
