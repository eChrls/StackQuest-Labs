# Interview mode: design

Date: 2026-12-31. Extends [StackQuest Web](2026-12-26-stackquest-web-design.md). Scope approved in the [completion plan](../plans/2026-12-31-stackquest-web-completion.md); the decisions below were taken by the builder.

## What it is and why

Learn mode teaches: hints, guide, no hurry. A hiring test has none of that. Interview mode gives a random exercise, a countdown and no help, and afterwards the facts of what happened. It is for someone who already practises here and wants to know how they do under those conditions.

**Not goals:** a score, a "hireable" verdict, advice about the code, or stopping a person who wants to cheat on their own computer.

**It would be a failure if** the candidate lost code, waiting for Docker used up their time, or the report said something that did not happen.

## How it is used

1. **Menu, "Start an interview".** Profile, technology if the profile has several, and 45, 60 or 90 minutes. The dialog says how many exercises are left.
2. **Preparing.** Images, containers and a first run of the tests. The clock has not started.
3. **Ready.** The editor is loaded behind the page. "Start the clock" shows the task.
4. **During.** Task, editor, **Test**, **View app** when there is one, countdown and **Submit**.
5. **Between exercises**, if there is another one: the clock is stopped until "Start exercise 2".
6. **Follow-up questions.** Up to three. Each answer is sent only when asked for.
7. **Report**, and then the full guide next to the submitted code, with **Save copy** and **Finish**.

```text
preparing -> ready -> running -> submitting -> questions -> done
     |                   ^            |
   failed                +-- break <--+   (another exercise and time left)
```

## Approaches

| Approach | For | Against |
|---|---|---|
| **A. An interview module on top of the sessions (chosen)** | One session per exercise, with the containers, editor, tests and saving that already exist. Learn mode barely changes. The code review format can do the same | Two objects to keep in step |
| B. A `mode` inside `sessions.js` | Fewer files | Clock, phases, questions and report mixed with containers, in a file of 400 lines |
| C. A separate page and API | Learn mode is not touched at all | A second copy of the editor page and of the session code |

- `launcher/src/profiles.js`: profiles, which exercises fit, and the random choice.
- `launcher/src/interview.js`: phases, clock, permissions, history and saving.
- `launcher/src/report.js`: comparison of test runs, follow-up questions and the text of the report. No Docker, no clock.
- `launcher/public/interview.js` and `interview-menu.js`: what the pages add. `play.js` hands over to them only if the session belongs to an interview.

`sessions.js` gains a mark on the session, `interview`, and refuses by itself whatever is help.

## Decisions

### Choosing

1. **An interview has one to three exercises.** One DevOps exercise takes 15 to 30 minutes: alone it cannot fill 90. The first is chosen at random among all that fit, so that each has the same chance. Others are added, also at random, while the total is under 75 % of the time and something fits in the rest.
2. **One at a time and in order**, without going back. It is how a live interview goes, and only one exercise is in memory at a time.
3. **Fits** means that the minutes of `exercise.yaml` are not more than the time chosen.
4. **Profiles live in code, not in the catalogue.** They are lists such as `lab-03/T4` that a test checks against the catalogue. `catalog.yaml` does not change.
5. **Node.js, C# and SQL are profiles too:** each has four or more exercises that fit in 45 minutes.
6. **Technology is a second, optional choice** when a profile mixes several (React, Angular and Vue; Python and Java). Nobody is hired for "any framework".
7. **Done** means: solved or its guide opened in learn mode, or its task shown in an interview. An exercise still open in learn mode is not offered either. The list is `interviews/history.json` in the state volume. Learn mode kept no history, so older exercises count only if their session is still open.
8. **Few or none left.** With one or two left, or if they do not fill half of the time, the dialog says so and the interview can start. With none, it cannot: it offers another profile or time, or "Include the ones I have done". The server applies the same rule.

### Time

9. **Everything slow happens before the clock.** Every exercise of the interview is prepared in advance, the last one first, so that the first ends up running. "Start the clock" appears when the editor extension has answered, not when the container has started.
10. **The deadline is a date kept by the server** and written to disk. The page only draws it. A closed tab, a reload or a restart of the launcher do not stop it.
11. **After a restart the launcher starts the exercise again by itself**, without waiting for the page, because the clock is running.
12. **Between exercises the clock stops,** because opening the next editor is waiting, not working. The next task is not shown until the clock runs.
13. **Submitting counts from the click.** What the tests take afterwards is not the candidate's time.
14. **When time runs out**, the server submits, with the page open or not. A test run in progress is not cancelled: it started in time, so it finishes and counts. The code is frozen first.
15. If time ran out with the launcher stopped, it submits when it starts again. Nobody could edit in the meantime, because the editor goes through the launcher.

### Never losing the code

16. **Freezing:** ask the editor to save, copy the code to the state volume, and close the connection with the editor. The final tests, the changes and the saved copy all use that code. If the editor does not confirm, the last saved version is used and the report says so.
17. The copy is kept until the interview is finished by hand. If Docker fails, the interview stays in "submitting" with "Try again".
18. **A restart in the middle of a submission** repeats the final tests on the frozen code.

### No help

19. **The server refuses hints, guide, steps, "Give up", "Start over" and saving** during an interview with 403, and the views carry no exercise key, level, estimated minutes or number of hints. Before the clock starts they do not carry the task either.
20. **The extension does not change**, so nobody downloads the images again: it only draws what the launcher gives it, and in an interview it gives no hints or steps.
21. **Learn mode is closed while an interview is open**, because opening another exercise stops the containers of the interview. The menu says so and leaves the interview at hand.

### The report

22. **Broken tests need a "before".** Most labs share a suite in which the tests of other exercises already fail. The suite runs once while preparing. *Broken* is a test that passed then and fails now; *missing* is one that no longer exists. If the first run gave no results, the report says that it could not compare.
23. **Facts:** time used, how it ended, tests of the exercise passed, tests broken, each press of "Test" with its minute and result, and files and lines changed. The level is shown here, and no judgement.
24. **Follow-up questions** are shared between the exercises that were opened, in turns. Fifteen guides have only two questions: then two are shown, and none is invented.
25. **"Save copy" writes the whole interview** in one folder of `attempts/`: `report.md`, `report.json` and one folder per exercise with the submitted code. The report is saved even if no file was changed.

## Limits

- Some files of lab 10 carry the identifier of the exercise in their name (`test_easy_e1_...`). Hiding it means changing the exercises.
- The estimated minutes are those of learn mode.
- Nothing stops somebody from opening the guide on GitHub.
- The next editor loads behind the page while the clock is stopped, so somebody who opens its address by hand sees the files early. The page itself shows nothing and keeps the keyboard out of it.
- Discarding an interview does not give back its exercises: their task has been seen.

## Checks

- Tests with an injected clock: phases, time over with a run in progress, restart in each phase, permissions, choice, and report.
- Direct requests to the server for hints, guide and steps in every phase.
- A real interview of 45 minutes in the browser, with a reload and a restart of the launcher.
