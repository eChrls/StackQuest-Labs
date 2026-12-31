# Duplicate notification

When a payment is processed, the merchant is notified **once**.

## What happens

Some merchants receive two notifications for the same payment. It only happens with payments that have a provider reference. The payment and its audit record are correct.

## What should happen

One notification per processed payment, with or without a reference.

## Rules

- Do not change the notification service: it sends what it is asked to.
- The rest of the process stays the same.

## How to investigate

1. Press **Test** and read the failure: Mockito says how many calls it expected and where each one was made.
2. Follow the path of a payment with a reference and that of one without.

## Solved when

- The exercise tests are green.
- You can explain why the method's result did not reveal the bug.
