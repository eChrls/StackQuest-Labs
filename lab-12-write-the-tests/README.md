# Lab 12 — Write the tests

Working code with almost no tests. You write them, as in the many interviews that ask for it.

## Play in the browser

Run [StackQuest Web](../README.md#play-in-the-browser) and pick an exercise of Lab 12.

| Ticket | Level | Language | Code under test |
|---|---|---|---|
| E1 Car park fee | Easy | Java, JUnit 5 | Time limits and how rules combine |
| I1 Rate limiter | Intermediate | Python, pytest | Sliding window with a controllable clock |
| I2 Checkout price | Intermediate | TypeScript, Vitest | Discounts, rounding and shipping |

## How your tests are judged

They must pass on the correct code and on a second correct implementation, and fail on each of several
broken versions. The result names the rules that are not covered, not the test to write.

## Maintaining the hidden versions

The versions are stored compressed in `<language>/.grading/versions.dat`, so that a learner does not
read them by browsing the project. Anyone who sets out to decode the file can: this is a practice tool.

Their sources are `reference/pack.py` (each broken version is one replacement in the correct code) and
`reference/equivalent.*`. After changing them or the code under test, run:

```sh
python reference/pack.py
```
