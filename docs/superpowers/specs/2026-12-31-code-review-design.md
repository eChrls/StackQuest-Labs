# Code review exercises: design

Date: 2026-12-31. Extends [StackQuest Web](2026-12-26-stackquest-web-design.md). Scope approved in the [completion plan](../plans/2026-12-31-stackquest-web-completion.md); the decisions below were taken by the builder.

## What it is and why

Many hiring processes ask you to review somebody else's change. The learner gets a pull request in an unfamiliar project, comments on the lines with a problem and sends the review. Then StackQuest compares it with the list of real problems.

**Not goals:** judging what the learner wrote, a discussion with the author, or approving and merging.

**It would be a failure if** the list could be read before the end, a review that marks everything looked good, or StackQuest claimed to understand the text of a comment.

## How it is used

1. The menu, the preparation and the editor are those of every exercise. **Task** has the description of the pull request.
2. The middle of the page opens on **Changes**: the change, line by line. **Project** shows the editor with the change already applied, to read the rest of the code and to run it.
3. A click on a line, or the arrows and Enter, opens a comment: what is wrong, and whether it is blocking, important or minor. Comments can be edited and deleted.
4. **Send review** closes the comments and opens the comparison: problems found and missed, comments on something that is right, and comments that are not on the list. Each problem shows the learner's words next to the explanation, the impact and a better version.
5. **Guide** opens as after giving up: one step per problem, which can be compared with the project or applied.

**Hint**, **Give up**, **Save copy**, **Start over** and **Finish** work as everywhere. Giving up also shows the comparison with the comments made so far.

## Where to mark

| Approach | For | Against |
|---|---|---|
| **A. The page draws the change, next to the editor (chosen)** | Looks like a pull request on GitHub or GitLab, where reviews happen. Works with mouse and keyboard. No change in the images | No syntax colours in the change; they are in **Project** |
| B. Comments of VS Code | Inside the editor | Changes the extension, so everybody downloads every image again. Adding a comment with the keyboard needs the command palette |
| C. Special comments in the code, or a `REVIEW.md` | Nothing to build | Not how anybody reviews. Lines move while writing |

## Decisions

### Judging

1. **Only the place is judged.** The text and the severity are shown next to ours, and the page says that the learner has to compare them.
2. **A comment counts for a problem if it is on its lines or up to three lines away** in the same block of the change. People mark the signature, the call or the line below. Problems can have several places: a missing check can be marked in the endpoint or in the query.
3. **One comment counts for one problem at most:** the nearest, and among equals the one with fewer lines. Two comments on the same problem are not a mistake.
4. **Things that look wrong and are right** have their own places and explanation. Only their very lines count, without margin: a comment next to them may be about something else.
5. **Any other comment is "not on our list"**, not "wrong": the list is not perfect, and the page says so. It does count against the review, or marking everything would be free.
6. **A good review** finds every blocking problem and at least 60 % of all of them, with at most one comment out of place for every two problems found. So marking everything fails, and so does one comment every few lines; one or two honest doubts do not.
7. **The number of problems is not shown before the end.** Nobody says it in real life.
8. **A review is sent once.** After it the answers are open. "Start over" gives a new attempt.
9. **Missing tests** can be marked anywhere in the test file of the change. The page says to mark the place where something should be.

### Files

10. **`change.patch` is applied when the session is prepared,** with the code that already existed for `after`. The page draws that same file, so the lines of both always match.
11. **The guide is the only copy of each explanation.** `review.yaml` has places, severity and kind; problem *n* is step *n* of `walkthrough.md`, with its patch. The comparison reuses the title and the text of the step.
12. **Proofs.** `proof/` has tests that fail with the change as proposed and pass after the guide, one or more per problem (`problem_1`, `problem_2`...). They are never copied to a session. A problem of kind `tests` needs none: that the suite passes with all the other problems inside is its proof.

### Secrets

13. **The page gets the list only after sending or giving up,** built by the server at that moment. Before, the session has the change, the learner's comments and nothing else. The work container never has the list: `exercises/` is not copied, and the internal channel gives hints one by one, as in the others.

### The rest

14. **"Test" is hidden.** The tests of the change pass, as in most real reviews: a green result would look like "solved". They can be run in the terminal of **Project**, and the task says how.
15. **Not in interview mode.** Its report is about tests passed and broken, and its "Submit" freezes code and runs the suite. A review has neither. `pool()` skips these exercises whatever the profiles say, and a test checks it. To add them, an interview needs its own kind of round.
16. **Save copy** also writes `review.md`, with the comments and, after the end, the comparison.

## Pieces

- `launcher/src/review.js`: reads the change, finds the places, judges and checks the format. No Docker, no files.
- `launcher/public/review.js`: what the page adds. `play.js` hands over to it only if the session is a review.
- `catalog.js`: `format: review` in `exercise.yaml` loads `change.patch` and `review.yaml`.
- `sessions.js`: comments, sending and the view.
- `verify.js`: what a review needs, instead of "red and then green".

## Checks

`verify.js`, for each exercise: the change applies, has 60 to 200 lines and its suite passes; 4 to 7 problems, one step each; every place exists in the change; the exact place of each problem finds that problem; an empty review, one that marks every line and one that marks every sixth line do not pass, and the complete one does; every proof fails before the guide and passes after it, and the suite still passes.

## Limits

- Somebody who comments on the right line for the wrong reason gets it as found. Reading both texts is the exercise.
- The repository is public: nothing stops anybody from reading the list on GitHub.
