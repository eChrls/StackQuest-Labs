# Guide: grounded answers and citations

## What happens

The retriever always returns the `k` best chunks, even when the best one has a score of zero. The
answer then quotes and cites unrelated text.

## Step 1: Require evidence

Filtering before cutting also fixes the citations: the second result no longer appears just because
`k` is two.

## Follow-up questions

- **Is one shared word enough?** Not in a real system: words such as "the" match everything. Use a
  similarity threshold tuned on an evaluation set.
- **Why cite chunks?** So that a person can check the answer, and so that you can evaluate retrieval
  separately from generation.
- **How does chunk size matter?** Small chunks are precise but lose context; large ones add noise.
  Overlap helps with sentences cut in half.
