# An inactive customer completes tasks

Accounts that stop paying are marked as inactive, and from then on nobody should change their tasks. Finance found that one of those accounts keeps completing them.

## What happens

Customer 2 is inactive. Their task 3, `Renew licence`, can still be completed with a direct request:

```
POST /api/tasks/3/complete?customer=2
```

## What should happen

- A completion for an inactive customer is rejected as `Forbidden` (403) and the task does not change.
- Active customers complete their own tasks as today.
- Nobody completes the task of another customer.
- A rejected request leaves nothing half done: no open transaction.

## Rules

- Do not change the database schema or the tests.

## How to investigate

1. Press **View app**, open the browser developer tools, **Console** tab, choose the frame of the app and run `fetch('/api/tasks/3/complete?customer=2', {method: 'POST'}).then(r => r.status)`.
2. Press **Test** and read what was expected.

## It is solved when

- The tests of the exercise are green.
- The request above answers 403.
- You can explain why hiding a button is not enough.
