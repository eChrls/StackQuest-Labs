# The close endpoint accepts anything

A security review called `POST /api/support-requests/{id}/close` directly. It accepted every request.

## What happens

- A request of an inactive customer is closed.
- An empty subject, or a priority that does not exist, is accepted.
- An identifier that does not exist answers with a server error (500).

## What should happen

The endpoint receives a JSON body: `{"subject": "Printer is down", "priority": "LOW"}`.

| Case | Answer | Stored status |
|---|---|---|
| Valid body, open request of an active customer | 200 | `CLOSED` |
| Customer is inactive | 403 | unchanged |
| Request does not exist | 404 | - |
| Body missing, subject blank or missing, subject over 200 characters, priority other than `LOW` or `HIGH` | 400 | unchanged |

## Rules

- The controller stays thin: business rules belong to the service.
- Keep the address and the fields of the successful answer.
- Do not change the tests.

## How to investigate

1. Press **View app**, open the developer tools, **Console** tab, choose the frame of the app and run `fetch('/api/support-requests/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/close', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"subject":"x","priority":"LOW"}'}).then(r => r.status)`. That request belongs to an inactive customer.
2. Press **Test** and read which cases fail.

## It is solved when

- The tests of the exercise are green.
- The call above answers 403.
- You can explain which checks are about the message and which about the business.
