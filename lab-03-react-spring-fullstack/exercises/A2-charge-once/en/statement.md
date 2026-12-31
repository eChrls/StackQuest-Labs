# Customers charged twice

Support has three complaints of double charges this week: one operator double-clicked **Charge**, one got an error on a bad connection and pressed it again, and one had the same payment open in two tabs.

## What happens

`POST /api/payments/{id}/charge` calls the payment provider (`PaymentProvider`, do not change it) and marks the payment as captured. Every call to the provider takes money; the table `provider_charge` is the provider's record of it.

## What should happen

A payment is charged **at most once**, whatever the screens do.

The page sends a header `Idempotency-Key` with each charge. It identifies one intention to charge: a repeat of the same request carries the same key.

| Situation | Answer of the API |
|---|---|
| Pending payment, new key | `200` with `paymentId`, `status`, `providerReference` |
| Same key and payment again, later or at the same time | `200` with the same body, no new charge |
| Another key on a payment already charged | `409` |
| A key already used for another payment | `409`, nothing is charged |
| The provider call failed | An error; the same key can be tried again |
| No `Idempotency-Key` | `400` |
| Unknown payment | `404` |

On the screen:

- while a charge is running the button cannot be pressed again;
- after a failure (no answer, or a server error) there is an alert and the button works again; retrying sends the same key;
- another payment uses another key;
- on `409` the panel shows the real status of the payment and says it was already charged.

## Rules

- The protection must survive a restart and work with several copies of the application: `synchronized` and in-memory maps are not valid, although the tests cannot detect them.
- Do not change `PaymentProvider` or the tests. Add tables with a new migration file.

## How to investigate

1. Press **View app**, pick `Cedar & Co`, open a pending payment and click **Charge** twice.
2. In the editor terminal: `psql -c 'select * from provider_charge'`
3. Read the two test files, then press **Test**.

## It is solved when

- The tests of the exercise are green.
- You can say what stops the second charge in each of the three complaints.
