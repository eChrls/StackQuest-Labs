# Guide: a task without a note arrives with an empty one

## What you are being asked

To find where a value changes between the database and the JSON, and to respect the difference between `null` and `""`.

## Diagnosis

1. The seed stores `NULL` in the note of task 1.
2. `fetchAll` returns it as PHP `null`, and `json_encode` would write `null`.
3. In between, `listOpen` replaces `null` with `''`.

## Step 1: Return the rows as they are

The conversion is removed. The database already says which tasks have no note, and JSON can express it.

## Common mistakes

- **Converting `''` back to `null`.** A note that really is empty would be lost.
- **Fixing it in the Vue page.** The other team calls the API, not the page.

## Alternatives

- Keeping the `array_map` and using it only to cast types (`id`, `customer_id`) is fine if the note is left alone.
- A response object with a `?string $note` property makes the contract explicit, and the `Task` model already has that shape.

## Follow-up questions

- **How does SQL compare with `NULL`?** `note = NULL` is never true; you need `IS NULL`.
- **Is changing `""` to `null` a breaking change?** It can be. Check the consumers and the documented contract before releasing.
- **How would you protect the contract?** With a test on the JSON answer, or a schema that the consumers share.
