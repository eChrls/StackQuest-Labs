# Inactive merchant

A deactivated merchant cannot process payments.

## What happens

Merchant `M3` is inactive and yet its payment `55555555-…` gets processed. It also leaves no audit record. With a payment without a provider reference, the rejection does work.

## What should happen

If the merchant is inactive, the payment is rejected with *"Merchant is inactive"*. The payment does not change and nobody is notified.

## Rules

- Active merchants keep working as before, with or without a reference.
- The other rejections keep their message.

## How to investigate

1. The check exists in `processPayment`. Find out why this payment never reaches it.
2. Write down the value of each part of the long condition for the `M3` payment.

## Solved when

- The exercise tests are green.
- The condition that remains can be understood in one read.
