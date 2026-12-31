# Guide: a failed close says it worked

## What you are being asked

To model loading, success and error so that they can never contradict each other.

## Diagnosis

1. `catchError` turns the error into the text `Could not close`.
2. `map`, which comes after it, turns every value into `Closed`, including that one.
3. Nothing clears the message when a new request starts, and nothing stops a second one.

## Step 1: Map first, catch after

With `map` before `catchError`, only real answers become `Closed`.

## Step 2: One request at a time

A `pending` signal blocks a second submit and disables the button. The old message is cleared when a new request starts. `finalize` releases the button on success and on error.

## Common mistakes

- **Adding `retry` to a POST.** The server may have done the work before failing: the action would run twice.
- **Only disabling the button.** A form can also be sent with Enter; check the state in `submit` too.
- **Releasing `pending` only in the success callback.** After an error the button stays dead.

## Alternatives

- A `Subject` of clicks with `exhaustMap` ignores clicks while a request is running, with the state inside the stream. `catchError` then has to be inside `exhaustMap`, or the stream ends on the first error.
- `switchMap` cancels the previous request in the browser, but the server may already have run it: it suits searches, not writes.

## Follow-up questions

- **`switchMap`, `concatMap`, `mergeMap` or `exhaustMap` for a submit?** `exhaustMap`: later clicks are ignored while one is in progress.
- **Does cancelling an HTTP request undo it?** No. The browser stops waiting; the server may finish.
- **How would you make a retry safe?** With an idempotency key that the server remembers.
