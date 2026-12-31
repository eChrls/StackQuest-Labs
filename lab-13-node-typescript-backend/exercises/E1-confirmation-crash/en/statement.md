# The API goes down after some orders

You joined the team of a small online shop. The API has a bad week: several times a day it stops answering, the platform starts it again, and customers who were buying at that moment get an error. It always happens while the company that sends the e-mails is having problems.

## What happens

A customer places an order. The order is stored and the answer arrives. Shortly afterwards the whole API is gone.

## What should happen

- A problem with the mail service never stops the API.
- The order is accepted anyway, with `201`, and the customer does not wait for the mail service.
- When a confirmation cannot be sent, the log says which order it was, with a line that contains `order <id>`.

## Rules

- Do not change the tests.
- The confirmation is still sent for every order.

## How to investigate

1. In one terminal: `npm run db:reset`, then `npm run fakes`. In another: `npm run dev`.
2. Place an order with an address that bounces and watch the terminal of the API:

   ```sh
   curl -i localhost:3000/api/orders -H 'content-type: application/json' \
     -d '{"customerEmail":"x@bounce.test","items":[{"productId":1,"quantity":1}]}'
   ```

3. Press **Test**. The tests of this exercise are in `tests/confirmation.test.ts`.

## It is solved when

- The tests of the exercise are green.
- You can explain why the code that was meant to catch the error did not catch it.
