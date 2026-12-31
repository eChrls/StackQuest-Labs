# A high priority request does not close

The support team closes requests from a small **Close request** screen. The most urgent ones are still in the queue the next morning.

## What happens

The request `Cannot login`, of priority `HIGH`, is closed from the screen. The page says `Closed`, but the request is still `OPEN` in the database. Requests of priority `LOW` close fine.

## What should happen

- A valid close of any request changes its status to `CLOSED`, whatever its priority.
- The answer of the API reports the new status, and it is the one that is stored.
- Low priority requests keep closing as today.

## Rules

- Do not change the API: neither the address nor the fields of the answer.
- Do not change the tests.

## How to investigate

1. Press **View app**, write a subject, choose `HIGH` and press `Close`.
2. Open the browser developer tools, **Network** tab, and read the answer of the request.
3. Press **Test** and compare the expected status with the stored one.

## It is solved when

- The tests of the exercise are green.
- In the app, the answer of a high priority request says `CLOSED`.
- You can explain why the page said `Closed` although nothing was closed.
