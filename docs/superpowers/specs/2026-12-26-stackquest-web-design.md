# StackQuest Web: design

Date: 2026-12-26. Status: approved, on condition that every existing exercise and level is kept.

Updated by the [completion plan](../plans/2026-12-31-stackquest-web-completion.md): everything is now English only.

## What it is and why

StackQuest goes from a repository of challenges you set up by hand to a game that opens in the browser: you pick an exercise, press "Start" and practise in a full-screen VS Code without AI, as in many technical interviews. If you get stuck, you ask for hints. If you give up, you see the solution explained.

What was asked for:

1. As portable as possible, without depending on the user's VS Code or their `settings.json`.
2. A full-screen web editor, without AI, already open on the exercise.
3. A light bulb: a comment helps with the next step.
4. A complete solution, with comments, guide and step by step.
5. Attempts are session code. Saving them locally is optional and git ignores them.
6. Third-party exercises and improvements come in by PR.
7. Every exercise and level each lab already has is kept.

## Limits

**Out of the first version:** using the local VS Code, a public website, user accounts, scores, and hints that analyse the code written.

**Must never happen:**

- practising leaves pending changes in git;
- Java, Node, Python, PHP or VS Code have to be installed;
- StackQuest deletes Docker resources of other projects;
- the solution is visible before giving up;
- a published exercise is impossible to pass.

## Catalogue that is kept

The 67 current exercises keep their lab, identifier and level. None is removed or merged.

| Lab | Easy | Intermediate | Advanced | Total |
|---|---|---|---|---|
| 01 Java/Spring | E1 E2 E3 | I1 I2 | A1 A2 | 7 |
| 02 Legacy Java | T1 T2 T3 T4 | T5 | T6 | 6 |
| 03 React + Spring | T1 T2 T3 T4 | T5 T6 T7 | A1 A2 | 9 |
| 04 Angular + Spring | E1 E2 | I1 I2 | | 4 |
| 05 Vue + PHP | E1 E2 | I1 I2 | | 4 |
| 06 Python data | E1 E2 E3 | I1 I2 I3 | A1 A2 | 8 |
| 07 Applied AI | E1 E2 E3 | I1 I2 I3 | | 6 |
| 08 AWS/DevOps | E1 E2 E3 | I1 I2 I3 | | 6 |
| 09 Frontend | Landing | Catalogue | Product | 3 |
| 10 Interview | E1 E2 E3 | I1 to I7 | A1 A2 | 12, plus SQL S1 and S2 |

The menu shows them all from the first version, grouped by lab and level. Those not converted yet appear as "No web version yet" and link to their README. Those that exist in Java and Python let you choose the language.

## Approaches considered

| Approach | For | Against |
|---|---|---|
| **A. VS Code web in Docker (chosen)** | The same for everyone; ignores the user's settings | Large images the first time |
| B. Local VS Code with a clean profile | Lighter | Depends on each person's installation |
| C. Public website | Nothing to install | Paid servers and running other people's code |

## How it is used

1. `docker compose up` in the repo root. `start.cmd` and `start.sh` do the same and also open the browser.
2. The menu shows the exercises by lab, level and language, and the unfinished sessions.
3. "Start" prepares the session and opens the editor on the exercise file.

```text
+--------------------------------------------------------------------+
| E1 Transaction pair  12:41      [Test] [Hint 1/3] [Give up]        |
+-----------+--------------------------------------+-----------------+
| Files     | def find_pair(amounts, target):      | Statement       |
|           |   (hint) What do you need to         | Examples        |
|           |          remember about each amount? | Criteria        |
+-----------+--------------------------------------+-----------------+
```

- **Test:** runs the exercise tests on the current code and shows the result.
- **Hint:** reveals one at a time. It appears as a comment anchored to the line, without modifying the file. Hints are fixed and follow an order: they do not read what you wrote.
- **Give up:** asks for confirmation. Opens the guide and compares your code with that of each step. It can be applied step by step; your previous version is kept in the session.
- **Save attempt:** copies your changed files to `intentos/<date>-<exercise>/`.
- **Reset / Finish:** goes back to the start, or deletes the session after confirming.

Closing the browser loses nothing: the session stays under "Continue".

## Architecture

### Launcher

A container with a small Node server and a static page. It mounts:

- the repo **read-only**, so practising cannot dirty it;
- `intentos/` writable, included in `.gitignore`;
- the Docker socket, to create the sessions.

It publishes a single fixed port on `127.0.0.1`, configurable with `STACKQUEST_PORT`, and forwards each session's editor through it.

### Preflight checks

Before creating a session it checks the Docker connection, memory, disk and networks. If Docker has no free ranges, it tries its own subnets that do not collide with existing ones. If it still cannot, it explains why and deletes nothing.

### Session

Each session has its own volume with a copy of the exercise, a work container and the services it needs, such as PostgreSQL. The copy excludes hints, solutions, `reference/` and READMEs with spoilers.

The editor, the language, the tests and the debugger share a container and files. This avoids the current bug in labs 04, 05, 07 and 08, where tests use an old copy of the code.

The editor's source control is disabled: there are no changes "pending commit".

The labs' web applications are reachable on free ports published only on `127.0.0.1`.

### Work images

Four images on Debian with code-server: Java and Node, Python, PHP and Node, and web with Playwright. They include the Open VSX extensions already installed, the StackQuest extension and the editor settings. They install nothing when a session opens.

AI is removed with `chat.disableAIFeatures` and by deleting the Copilot extension that code-server ships. The setting goes in `Machine/settings.json`: in `User/settings.json` with a custom directory it did not apply in the tests. Settings are restored on every session.

### StackQuest extension

Draws the statement, hints, results and guide inside the editor. It asks the launcher for each hint or step at the moment of use, so the content is not in the session beforehand.

### Full screen

The browser only allows it after a click, and that click is "Start". The editor is embedded in the page to keep it while loading. On Chrome and Edge `Esc` is captured so it does not leave full screen while coding. If the browser refuses, it continues in the normal window with a button to retry.

### Security

The Docker socket gives full control over Docker on that machine. That is why the launcher only listens on `127.0.0.1`, uses a `SameSite=Strict` cookie with a per-start token, validates `Host` and `Origin`, and only accepts exercises from the catalogue, never commands sent by the browser. Session containers do not receive the socket and have a memory limit.

## Exercise format

```text
lab-NN-.../exercises/E1-name/
  exercise.yaml        title, level, minutes, image, services,
                       starting file, test command
  en/statement.md      statement, examples and criteria
  <variant>/en/hints.yaml       ordered hints: text, file and anchor
  <variant>/en/walkthrough.md   guide: diagnosis, steps, alternatives, mistakes
  <variant>/steps/01.patch ...  commented code for each step
```

A variant is a language or stack, such as `python` or `java`. Every exercise has at least one.

A hint's anchor is a snippet of code, not a line number. If the user has already changed it, the hint is shown at the top of the file.

The `exercise.yaml` files that already exist in lab 10 are extended.

## Contributions

- Every external exercise or improvement comes in by PR.
- `main` is protected by requiring a PR and green CI; the owner keeps the exception for maintenance. It is not protected today. It is a GitHub setting and permission will be asked before enabling it.
- CI checks for each changed exercise that its tests fail at the start, pass after applying all the steps and that no other test breaks. This catches impossible tests and tests that pass with the defect present.
- `LAB_SPEC.md`, `CONTRIBUTING.md`, the PR template, the editorial guide and `workspace-integrity.yml`, which currently forbid publishing solutions, are updated. Personal attempts are still forbidden.
- Spoilers leave the READMEs. The lab 02 one currently explains the cause of T1 to T4 in the visible part.

## Phases

1. **Base and pilot:** launcher, sessions, extension, CI and two complete exercises: lab 10 E1 (Python and Java) and lab 01 E1 (with PostgreSQL).
2. **Conversion:** labs 01, 02, 03, 06, 07 and the rest of 10.
3. **Repair and conversion:** labs 04, 05 and 09.
   - 04 and 05: four frontend checks with the bug written by hand.
   - 05: one test passes with the filter inverted, and the backend is not Laravel although the documentation says so.
   - 09: the Angular catalogue does not start on a clean clone because the mount hides its dependencies.
4. **Special cases:** lab 08, whose E1 and E2 challenges are about the Compose configuration itself, and the SQL exercises, which have no runtime.

Phase 1 also adds `.gitattributes` so that scripts work on Linux when cloned from Windows. Each phase has its own plan. The READMEs and the current way of use stay valid until each lab is converted.

## When phase 1 is ready

- On a machine with only Docker, git and a browser, `docker compose up` leads to the menu.
- Both pilots can be started, tested, solved, reset, saved and abandoned.
- Editing a file changes the result of "Test" without rebuilding anything.
- After a full session, `git status` is clean, also after saving the attempt.
- No AI chat, panel or command appears in the editor.
- The session contains no hints or solutions without asking.
- It starts with Docker's network ranges exhausted.
- It works on Windows and Linux. macOS and ARM are checked before announcing support.

## Checked and to be checked

**Checked on 2026-12-26 on Windows:** code-server 4.151.0 opens the exercise file directly; the setting hides the chat; the Python extension installs; it works embedded in another page; a container can use Docker with the repo read-only; the copy in a volume is editable; a custom subnet avoids the exhausted networks error; the code-server image exists for amd64 and arm64.

**Checked afterwards on Chromium 1248:** full screen, `Esc` capture, editor behind the single port and no AI elements with the machine settings.

**To be checked:** Firefox (it did not load in an automated test with mismatched versions), Safari, and startup on Linux, macOS and ARM.

## Own decisions, to be corrected if they do not fit

- Hints and guides in one language first; the format admits more. (Superseded: English only.)
- Images are built on each machine. Publishing prebuilt ones is left for later.
- Sessions last until they are finished by hand.
- Timer and number of hints used are informative.
- Only one active session at a time; the others stay stopped to save memory.

## At the builder's discretion

Menu look, internal server structure, interface texts and memory limit values.
