# Guide: the close endpoint accepts anything

## What you are being asked

To separate two kinds of checks: the shape of the message, at the boundary, and the business rules, in the service.

## Diagnosis

1. The controller declares no body, so whatever the client sends is ignored.
2. The service reads the request and changes it without looking at its customer.
3. `orElseThrow()` raises `NoSuchElementException`, which becomes a 500.

## Step 1: Validate the body

A `CloseRequest` record declares the limits. `@Valid @RequestBody` makes Spring answer 400 before the service is called, also when the body is missing.

## Step 2: Answer 404 for an unknown request

`ResponseStatusException` carries the status to the answer.

## Step 3: Refuse inactive customers

The rule is checked in the service, inside the transaction and before the change, and answers 403.

## Common mistakes

- **`@NotNull` on the subject.** `"   "` passes: `@NotBlank` is the one that rejects it.
- **Annotations without `@Valid`.** Nothing is checked.
- **Checking the customer after changing the status** without rolling back.
- **Catching the exception and answering 200.**

## Alternatives

- Own exceptions plus a `@RestControllerAdvice` keep HTTP out of the service and give every error the same JSON shape. It is the better choice when the API grows.
- A `priority` enum in the record replaces the `@Pattern`.

## Follow-up questions

- **403 or 404 for a request of another customer?** 404 hides that it exists; 403 is clearer. Decide it once for the whole API.
- **Where should the identity come from?** From the authenticated session, not from the body or the address.
- **Why check the rule inside the transaction?** So that the check and the change see the same data. Under concurrency a lock or a version column is also needed.
