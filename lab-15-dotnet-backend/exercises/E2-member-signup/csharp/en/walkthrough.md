# Guide: the sign-up desk

## What you are being asked

**Validate at the boundary**: what comes in from outside is checked once, where it comes in, and the code behind it can trust it.

## Diagnosis

1. The request declares `string?`, which is honest, but the controller silences the compiler with `!`. A missing name is a `NullReferenceException`, and that is a `500`.
2. `BirthDate` is a value type. When the JSON has no date, the property keeps its default, `0001-01-01`, and nothing looks wrong.
3. Nothing checks the format or the sense of the values.
4. `FindAsync` returns `Member?`, and the `!` hides that here too.

Nullable reference types are a warning system for the compiler. They check nothing at run time.

## Step 1: Declare what a valid request is

`[Required]` rejects null and blank strings. `BirthDate` becomes `DateOnly?`, so that a missing date is null and `[Required]` can see it. `IValidatableObject` adds the rule about the future, using the `TimeProvider` of the application.

With `[ApiController]`, an invalid model never reaches the action: the answer is a `400` with a `ValidationProblemDetails` that lists the fields. That is why the remaining `!` and `.Value` are now true.

## Step 2: Say "not found"

Both actions check the result of `FindAsync` and answer `404`.

## Common mistakes

- `[Required]` on a non-nullable `DateOnly` or `int`: it never fails.
- Making every property required, including `Phone`.
- A `try`/`catch` that turns any exception into `400`: it hides real server errors and names no field.
- Only checking in the `POST` and forgetting the `PUT`.

## Alternatives

- `[JsonRequired]` or `required` properties make the deserializer fail on a missing field. The error message is less friendly and it does not reject `""`.
- FluentValidation keeps the rules in a class of their own, useful when they grow.
- A record with positional parameters works too: put the attributes on the parameters.

## Follow-up questions

- **Does `[EmailAddress]` prove that the address exists?** No. It checks that there is one `@` with text on both sides. Only a confirmation e-mail proves it.
- **Should the database check as well?** Yes: `NOT NULL`, lengths and a unique index on the e-mail protect the data from any other writer.
- **Two desks register the same e-mail at once. What stops it?** Only a unique index. Catch the violation and answer `409`.
