# Guide: evaluation metric

## What happens

Recall is computed exactly like precision: it divides by what was predicted. A prompt that returns
one correct skill out of ten gets a recall of 1.0.

## Step 1: Divide by what was expected

The guard changes too: it has to protect against an empty `e`, not an empty `p`.

## Follow-up questions

- **When does precision matter more than recall?** When a false positive is expensive, such as
  stating a certification somebody does not have.
- **What is F1?** The harmonic mean of both; it is low if either one is low.
- **How do you average over many documents?** Macro averages each document equally; micro adds all
  true positives first and favours long documents.
