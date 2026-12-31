# A successful update shows an error

Support agents capture payments from the **Merchant Payments** dashboard. They report that the dashboard shows an error every time, so they try again, and then they get a different one.

## What happens

- Open a payment in `PENDING` and press **Capture** (or **Mark failed**).
- An error message appears in the corner.
- After reloading the page, the payment has the new status: the change **was** saved.

The API team has checked the backend: it saves the change and answers as documented.

## What should happen

- A change that the server accepts shows no error.
- A change that the server rejects still shows one.

## Rules

- Do not change the API.
- Do not change the tests.

## How to investigate

1. Press **View app**, open a pending payment and capture it.
2. In the browser developer tools, **Network** tab, look at the answer of that request. **Console** tab too.
3. Press **Test**.

## It is solved when

- The tests of the exercise are green.
- You can say what the server answered and why the page took it for a failure.

The detail panel may still show the old status after your fix: that is a different ticket.
