# A failed close says it worked

Operators close requests and move on to the next one. Yesterday the server was down for ten minutes and nobody noticed: every close looked successful.

## What happens

- When the server answers with an error, the page says `Closed`.
- After a successful close, the old message stays on the screen while the next one is being sent.
- Pressing `Close` twice sends two requests.

## What should happen

- `Closed` appears only after a successful answer, and `Could not close` after a failed one.
- While a close is in progress, no result of an earlier one is shown.
- Only one request is in progress at a time.
- A failed close is not repeated automatically.

## Rules

- Do not change the backend or the tests.

## How to investigate

1. Press **View app**. To make the server fail, open the developer tools, **Network** tab, block the request URL and press `Close`.
2. Press **Test** and read each expectation: the test names the moment it checks.

## It is solved when

- The tests of the exercise are green.
- In the app, a blocked request shows `Could not close`.
- You can explain what each operator of the pipe receives and emits.
