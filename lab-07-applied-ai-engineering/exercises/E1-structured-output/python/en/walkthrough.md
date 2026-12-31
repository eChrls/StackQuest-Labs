# Guide: structured output

## What happens

The provider output goes straight into the schema. A lone string or a `null` where a list is
expected is rejected, although the meaning is obvious.

## Step 1: Normalise the unambiguous cases

`list("Python")` would give six one-letter skills, so the string is wrapped, not converted. Objects
and numbers are left alone and Pydantic rejects them.

## Follow-up questions

- **Reject or repair?** Repair only what is unambiguous. Count the repairs: a rising rate means the
  prompt or the model changed.
- **How can you get valid output more often?** Use the structured output or tool schema feature of
  the provider, and still validate on your side.
- **What do you do when validation fails?** Retry once with the error in the prompt, then fail
  clearly or send it to human review.
