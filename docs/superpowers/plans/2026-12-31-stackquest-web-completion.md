# StackQuest Web: completion plan

**Goal:** anyone can start an exercise with a single command, and the experience is as close as possible to a real technical interview.

**Starting design:** [StackQuest Web](../specs/2026-12-26-stackquest-web-design.md). The work is split into sessions, listed below. Sessions with design decisions (app view, published images, interview mode, code review) write a short design in `docs/superpowers/specs/` before coding.

## Where we are (2026-12-31)

- 23 of 67 exercises are playable on the web: labs 01 and 02 complete, and 10 of the 14 in lab 10.
- Lab 05 has one more exercise, E3, missing from the catalogue. With it there are 68, so **45 are left to convert**.
- Work images take 2.7 GB (Java) and 1.75 GB (Python) and are built on each computer.
- The README is outdated: it says only two exercises are playable.

## Principles

1. **One command and play.** No cloning, no editor to install, no technical choices.
2. **Two separate modes.** *Learn* has hints and a guide. *Interview* has no help at all, as in real life.
3. **Real work.** An unfamiliar repository, a symptom, tests and an explanation at the end.
4. **No AI in the editor.**
5. **Nothing counts as done until checked:** it fails at the start, passes with the guide and breaks no other test.
6. **English only.** Interface, statements, hints, guides, code, comments, docs, commits and test output. There is no language switch and no Spanish version.

## Sessions

| Wave | Session | Scope | Model and effort | Starts after |
|---|---|---|---|---|
| 1 | `python-data` | Lab 06 (8), lab 07 (6), lab 10 A1, A2, S1, S2 | Sonnet 5.6, high | now |
| 1 | `english` | Translate the 23 existing exercises, labs and docs | Sonnet 5.6, medium | now |
| 1 | `web-platform` | App view, Node, PHP and browser images, English launcher, parallel CI | Opus 5.6, high | now |
| 1 | `devops` | Lab 08 (6) | Sonnet 5.6, high | now |
| 2 | `lab-03` | Lab 03 (9) | Sonnet 5.6, high | `web-platform` |
| 2 | `labs-04-05` | Lab 04 (4), lab 05 (5) | Sonnet 5.6, medium | `web-platform` |
| 2 | `lab-09` | Lab 09 (3) | Sonnet 5.6, medium | `web-platform` |
| 3 | `delivery` | Published images, single command, new README | Opus 5.6, medium | waves 1 and 2 |
| 3 | `sql-and-tests` | SQL lab (6), write-the-tests (3) | Sonnet 5.6, high | wave 1 |
| 3 | `node-backend` | Node.js and TypeScript lab (6), build from scratch (2) | Sonnet 5.6, high | `web-platform` |
| 4 | `interview` | Interview mode | Opus 5.6, high | `delivery` |
| 4 | `dotnet` | C# and .NET lab (6) | Sonnet 5.6, high | the base image of `delivery` |
| 5 | `code-review` | Code review format (4) | Opus 5.6, medium | `interview` |

The new content is in labs 11 (SQL), 12 (write the tests), 13 (Node.js), 14 (build from scratch), 15 (C#) and 16 (code review).

At most four sessions run at once: Docker has 8 CPUs and 12 GB of memory here.

## Rules for every session

- Work on your own branch, in your own worktree. Never touch `main`, never push, never open a PR. Branches such as `intento1` and `rama-1` belong to learners.
- Only change the files in your scope. In shared files (`launcher/catalog.yaml`, `.dockerignore`, workbench Dockerfiles) change only the lines of your labs.
- Set your own values before any `docker compose` command, so that sessions do not mix: `COMPOSE_PROJECT_NAME=sq-<session>`, `STACKQUEST_TAG=<session>`, `STACKQUEST_NETWORK=sq-<session>` and a `STACKQUEST_PORT` of your own (the user's launcher uses 17300).
- Rebuild the launcher with your tag after changing `launcher/`: `docker compose build -q launcher`.
- Check an exercise with `docker compose run --rm -T launcher node bin/verify.js lab-02/T1 </dev/null`. Run one check at a time per session. The whole set takes minutes: run it in the background.
- Launcher tests need git, so use `node:24`, not `node:24-alpine`.
- Clean up only the containers, volumes and networks you created. Never delete those of other projects, even if Docker runs out of network ranges: use your own subnet (`10.213.<n>.0/24`).
- `CONTRIBUTING.md` describes the exercise format. Use an existing exercise as a model, such as those in `lab-02-java-legacy-refactoring/exercises`.
- Statements never reveal the cause. Hints go from vague to concrete. Guides explain why, and close with "Follow-up questions" (three or more, with short answers).
- Tests must compile without the solution and check behaviour, not the shape of the code. Try at least one plausible wrong fix per exercise and confirm that it stays red.
- Never download anything during an exercise: dependencies go in the work image.
- Commit often, with English messages. Finish with a clean tree and a report: branch, what was verified with its output, and what was not.

## Wave 1: details

**`python-data`.** Python image dependencies for labs 06 and 07, and Elasticsearch as an exercise service where needed, with a memory limit. Remove `referenceMode` and `LAB_REFERENCE_MODE` from lab 10: they show the solution.

**`web-platform`.** In exercises with an interface, a "View app" button opens the running application next to the editor and refreshes on save. It goes through the launcher on the same port, on its own `<token>.localhost` address, so that learner code cannot reach the launcher. Work images with Node, PHP and a browser for the tests, plus Java where the lab needs it. CI verification runs in parallel jobs, one per lab: 17 exercises took 12 minutes, with a limit of 40.

**`devops`.** Terraform and checks without an AWS account and without Docker access from the session.

## Wave 2: details

- Lab 03, A1 and A2 repeat those of lab 01. They become full-stack: A1, a table with server-side pagination and filters; A2, a screen that never charges twice, even on a double click or a retry.
- Lab 04, I2 has no tests. They have to be written.
- Lab 05: remove Laravel from `composer.json`, rename the folder to `lab-05-vue-php` and add E3 to the catalogue.

**Phase done when** all 68 exercises pass verification and at least one of each lab has been opened in the browser.

## Wave 3: details

**`delivery`.**

1. Images for Intel/AMD and ARM on GHCR, built and scanned by GitHub on each change to `main`. Without a connection to GHCR they are built locally, as now. Publishing needs the owner's permission.
2. A single command, without cloning: the launcher image includes the exercises.
3. Only what is needed is downloaded: choosing an exercise fetches the image for its language, with progress on screen. Images are slimmed down first.
4. A new README: a short GIF made from real captures (test, hint and "Give up"), the command and an infographic of the labs. Technical details move to another document. The warning about Docker access stays visible.

Done when a single command reaches the menu on a clean computer. Target: under a minute to the menu and under three to the first exercise at 100 Mb/s, measured before and after.

**New content.** SQL: joins, aggregation, windows, duplicates, indexes and locks. Node.js: six exercises on an existing API. Write the tests: Java, Python and TypeScript, reusing the system of lab 02 T5, which runs your tests against broken code. Build from scratch: requirements, an almost empty folder and acceptance tests.

## Waves 4 and 5: details

**Interview mode.** Before: a profile (Java backend, full-stack, frontend, Python and data, algorithms or DevOps) and 45, 60 or 90 minutes; StackQuest picks random exercises that fit and have not been done. During: statement, editor, visible tests and a countdown; no hints, no guide, no difficulty label; "Submit" also runs the whole suite; time runs even if the tab is closed. After: three follow-up questions taken from the guide, a report with facts (time, tests passed, tests broken, runs, changes) and the full guide. No "hireable" score: the program cannot judge that.

Done when a full 45-minute interview works, with a page reload halfway, and the report matches what happened.

**Code review.** The learner marks the problems in a change and compares them with a list. Java, Python, TypeScript and SQL.

**Not now:** Go, Rust, mobile and Kubernetes. Each needs its own maintenance. Java already has the most exercises.

## Risks

- **Memory.** Java, Node and Elasticsearch together may not fit on a laptop. Each exercise starts only what it uses.
- **Large images.** If the Java image does not shrink enough, the three-minute target will be missed and the README has to say so.
- **Docker access.** The launcher controls Docker on the computer.
