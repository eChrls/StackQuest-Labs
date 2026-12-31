# Guide: a successful update shows an error

## What you are being asked

The write works and the screen says it did not. That is worse than a plain failure: people repeat an operation that already happened. The job is to find where a success turns into an error.

## Diagnosis

1. In the Network tab, the `PATCH` answers **204 No Content**. The change is done.
2. The message on screen is about parsing JSON (`Unexpected end of JSON input`), not about the server.
3. `updatePaymentStatus` ends with `return response.json()`. There is nothing to parse, so it rejects, and `changeStatus` cannot tell that rejection from a refused change.
4. The second attempt fails for another reason: the payment is no longer pending.

## Step 1: Do not read a body that is not there

The function only has to say whether the change was accepted. `response.ok` already covers 204, and the rejection for other codes stays.

## Common mistakes

- **Ignoring every error** in the component. The message goes away, also when the server refuses the change.
- **Changing the backend to answer 200 with a body.** It changes a contract that other clients use to work around a client bug.
- **`response.json().catch(() => null)`.** It works, but it hides broken answers of endpoints that should have a body.

## Alternatives

- One small `request()` helper for every call, which returns `undefined` on 204 and parses the rest. Worth it once there are several writes.
- Generating the client from an OpenAPI document, so that the types say which calls return nothing.

## Follow-up questions

- **Why does a second click give a 409 or another error?** The first one worked, so the payment is no longer in the state the second one expects. Retries must be designed, not improvised.
- **Is `response.ok` true for a 204?** Yes: every status from 200 to 299.
- **Does `fetch` reject on a 500?** No. It only rejects when there is no answer at all; the status has to be checked by hand.
