# Guide: a null reference breaks the response

## What you are being asked

To read a stack trace and tell **wrong data** apart from **code that does not handle valid data**. This is the second.

## Diagnosis

The exception is a `NullPointerException`, and the first line of your own code in the trace is in `PaymentMapper.toResponse`. That rules out the controller, the query and the database: the payment had already been read.

The line calls `trim()` on `getProviderReference()`. Captured payments hold text; the pending one holds `null`, and you cannot call a method on `null`.

## Step 1: Accept that the reference may be missing

The reference is stored in a variable and cleaned only if it exists. If it is null, the response has none either, which is exactly what happens in reality.

The check belongs in the mapper because the mapper assumes there is always text. It is a small change and does not affect the other fields.

## Common mistakes

- Returning `""` or `"N/A"`: whoever consumes the API has to guess what it means.
- Filling in the reference in the database: it hides that the payment is pending.
- Catching `NullPointerException`: it hides this bug and any similar one.

## Alternatives

- `Optional.ofNullable(...).map(String::trim).orElse(null)` does the same. It is a matter of style.
- Trimming spaces when the payment is **saved** avoids repeating it on every read, but old data would stay untrimmed.

## Follow-up questions

- **`null`, or omit the field?** This project omits nulls in the JSON. What matters is that it is the same across the whole API and is documented.
- **How would you stop it happening again?** With annotations such as `@Nullable` and static analysis that warns at compile time.
- **Should the `Payment` getter return an `Optional`?** It makes the missing value visible to whoever calls it. In a JPA entity the field itself must stay a plain `String`, because `Optional` is not a type that can be persisted.
