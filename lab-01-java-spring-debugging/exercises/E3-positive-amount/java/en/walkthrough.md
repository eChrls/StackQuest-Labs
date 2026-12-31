# Guide: the amount must be positive

## What you are being asked

Where input rules belong, and whether you mind the **boundaries**. The negative case is obvious; zero is what separates a correct solution from an almost correct one.

## Diagnosis

The controller receives the request with `@Valid`, so validation works: without a merchant it already answers 400. In `PaymentCreateRequest`, the amount only has `@NotNull`. The only rule is that it exists, not that it makes sense.

## Step 1: Declare that the amount is positive

`@Positive` requires a value strictly greater than zero. With that annotation, Spring rejects the request before it reaches the service and `RestExceptionHandler` answers 400 with the field name.

`@NotNull` stays: `@Positive` accepts a null value, because each annotation checks a single thing.

## Common mistakes

- Using `@PositiveOrZero` or `@Min(0)`: they accept zero.
- Removing `@NotNull` in the belief that `@Positive` already covers it.
- Using `@Min(1)`: it would reject 0.50, which is a valid payment.
- Checking it only in the service with an unhandled exception: it would end in a 500 error.

## Alternatives

`@DecimalMin(value = "0.00", inclusive = false)` says the same and helps if the minimum changes, to 0.50 for example.

## Follow-up questions

- **Is validating the request enough?** It protects this entry point. If another process writes to the table, a `CHECK (amount > 0)` constraint in PostgreSQL is also worth having.
- **What if three decimals arrive?** The column stores two and PostgreSQL rounds. `@Digits(integer = 17, fraction = 2)` would reject it instead of changing the amount silently.
- **How is a refund recorded?** With its own operation and status, not with a negative amount.
