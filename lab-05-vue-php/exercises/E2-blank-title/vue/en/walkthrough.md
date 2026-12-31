# Guide: a blank title passes validation

## What you are being asked

The server is right to reject the title. The problem is that the page and the server do not agree on what "empty" means.

## Diagnosis

1. The Network tab shows `POST /api/tasks` with `{"title":"   "}` and a 422 answer.
2. `TaskService::create` applies `trim` and rejects an empty result.
3. The page only disables the button when `!title` is true. `'   '` is a non-empty string, so it is truthy.

## Step 1: Use the same rule as the server

`:disabled="!title.trim()"` disables the button while there is no real text. A disabled submit button also blocks sending the form with Enter.

## Common mistakes

- **Relying on `required`.** It accepts spaces, and `novalidate` turns it off anyway.
- **Removing the check on the server** because the page already does it. Anyone can call the API directly.
- **Changing the error message.** The request should not happen at all.

## Alternatives

- `v-model.trim="title"` trims the value itself. It is short and valid, but it changes what is stored in the state.
- Checking `if (!title.value.trim()) return` at the start of `add()`. It stops the request, though the button still looks available.

## Follow-up questions

- **Why validate on both sides?** The page gives immediate feedback; the server is the only check that cannot be skipped.
- **How would you keep both rules in step?** Share a schema, or document the rule in the API contract and test it on both sides.
- **What about a title of 500 characters?** The column holds 200: add `maxlength` to the input and check the length on the server.
