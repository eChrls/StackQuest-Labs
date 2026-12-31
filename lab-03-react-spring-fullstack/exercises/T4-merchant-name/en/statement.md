# Wrong merchant name

Finance exports payment details to send them to merchants. The last batch went out addressed to `M2` instead of `Cedar & Co`.

## What happens

- Open any payment in the dashboard. Under the title it says `M1 · M1` instead of `Northstar Market · M1`.
- `GET /api/payments/{id}` answers with `"merchantName": "M1"`. The list of payments does the same.

## What should happen

- `merchantName` is the name of the merchant and `merchantId` its identifier, in the detail and in the list.
- The rest of the answer does not change.

## Rules

- Keep the names and types of the fields.
- Do not change the tests.

## How to investigate

1. Press **View app** and open a payment.
2. In the editor terminal: `curl -s http://127.0.0.1:8081/api/payments/00000000-0000-0000-0000-000000000014`
3. Press **Test**. The tests call the API exactly as a browser does.

## It is solved when

- The tests of the exercise are green.
- The application still opens payments without errors, and you can explain what else your change needed.
