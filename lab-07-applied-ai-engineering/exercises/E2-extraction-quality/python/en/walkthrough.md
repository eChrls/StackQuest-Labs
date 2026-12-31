# Guide: extraction quality

## What happens

One rule adds `SQL` whenever the text contains the word "developer". It is a guess about the job,
presented as a fact from the résumé.

## Step 1: Report only what the text says

The line above already detects `SQL` when it is written. The fix is to delete the inference, not to
filter the name of one candidate or one test case.

## Follow-up questions

- **How would a real model show this problem?** It infers plausible skills. Ask it for the quote that
  supports each one and drop those without a match in the text.
- **Is substring matching enough?** No: "SQL" also appears inside "NoSQL" and "PostgreSQL". Match whole
  words and keep a list of synonyms.
- **Why keep the ground truth fixed?** Changing the answers to make the code pass destroys the only
  measure you have.
