# The screen keeps the old status

A supervisor captured a payment, saw it still marked as `PENDING`, and asked a colleague to capture it again.

## What happens

- Open a payment in `PENDING` and press **Capture** (or **Mark failed**).
- No error appears, yet the detail panel still says `PENDING` and offers the same buttons.
- The row in the list says `PENDING` too.
- After reloading the page, everything shows the new status.

## What should happen

- After a change that the server accepts, the detail panel and the list show the new status, without reloading the page.
- After a change that the server rejects, they keep the old one.

## Rules

- Do not change the API.
- Do not reload the whole page.
- Do not change the tests.

## How to investigate

1. Press **View app** and capture a pending payment.
2. In the **Network** tab, check which requests happen after the click, and which do not.
3. Press **Test**.

## It is solved when

- The tests of the exercise are green.
- You can explain why React did not repaint although the object held the new value.
