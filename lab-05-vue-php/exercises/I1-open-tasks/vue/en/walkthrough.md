# Guide: the query includes finished tasks

## What you are being asked

To check the server against its own contract instead of trusting what one client shows.

## Diagnosis

1. The answer of the API contains a task with `"status": "DONE"`.
2. The page filters `status !== 'DONE'`, which hides the problem.
3. The query excludes `'CLOSED'`, a status that does not exist here, so nothing is excluded.

## Step 1: Ask for the status that is wanted

`status = 'OPEN'` states what the method returns. A future status will not slip into the list by accident.

## Common mistakes

- **Filtering in the client.** The other clients keep receiving the wrong rows.
- **Filtering in PHP after the query.** It works, but reads rows only to throw them away.

## Alternatives

- `status <> 'DONE'` passes the tests today, but any new status, such as `CANCELLED`, would be listed as open.
- A constant or an enum for the statuses avoids misspelled values.

## Follow-up questions

- **Which index would you add?** One on `(customer_id, status, id)`: it serves the filter and the order.
- **Why is `=` usually better than `<>` for an index?** An equality narrows the index to one range; an inequality does not.
- **Should the page keep its own filter?** It is harmless and covers tasks completed in this session, but it must not replace the server filter.
