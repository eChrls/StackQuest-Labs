# Lab 16 — Code review

A colleague has finished a change and asks for your review. All its tests pass, most of it is well written, and there are a few things in it that must not reach production. Part of a senior interview is exactly this: read code that is not yours, find what matters, say how serious it is, and leave alone what is right.

## Play in the browser

The four reviews are playable in [StackQuest Web](../README.md#play-in-the-browser). You read the change line by line, comment where you see a problem, and send your review. Then you see it next to the list of real problems, each one with its impact and a better version of the code.

| Exercise | Level | Change to review | Stack |
|---|---|---|---|
| E1 | Easy | Photos in a garden journal | Python, FastAPI |
| I1 | Intermediate | Volunteers sign up for food bank shifts | TypeScript, Node.js, PostgreSQL |
| I2 | Intermediate | The teachers' pay at a music school | SQL: a migration and two queries, PostgreSQL |
| A1 | Advanced | Deliveries in a network of parcel lockers | Java, Spring Boot, JPA, PostgreSQL |

## How a review is compared

- **By place, not by words.** A comment finds a problem if it is on its lines or very close to them. StackQuest does not read your text: comparing your reasons with the guide is your part.
- **Marking everything does not work.** Each comment that finds nothing counts against you.
- **A good review** misses no blocking problem, finds at least six of every ten, and has at most one comment out of place for every two problems found.
- Some lines look wrong and are right. The comparison explains why.
- Reviews are not part of interview mode: it measures with tests, and here there is nothing to fix.

## Layout

```text
garden-journal/    E1, the project before the change
food-bank/         I1
music-school/      I2
locker-network/    A1
exercises/<id>/
  en/statement.md         the description that the author wrote
  <variant>/change.patch  the change to review
  <variant>/proof/        tests that show each problem. They never enter a session
```

**If you want to play, do not open `exercises/`**: the answers are there.

## By hand

Without StackQuest Web, apply a change in a branch of your clone, from the root, and read it with your own tools:

```sh
git apply --directory=lab-16-code-review/garden-journal lab-16-code-review/exercises/E1-journal-photos/python/change.patch
```

## Baseline

The tests of each project pass before and after its change. The problems are there on purpose, and `node bin/verify.js lab-16` proves them one by one.

## Completion criteria

You have sent a good review, you have read the explanation of what you missed, and you can answer the follow-up questions of the guide.
