# StackQuest Web, phase 1: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `docker compose up` opens a menu in the browser with the 67 exercises and lets two complete ones be played: lab 10 E1 (Python and Java) and lab 01 E1.

**Architecture:** A launcher container (Node) reads the repo read-only, creates sessions with the Docker CLI and forwards the editor through a single port. Each session is a volume, a work container with code-server and its services. A custom extension draws the hints and comparisons inside the editor.

**Tech Stack:** Node 24 (ESM, `node:test`), `yaml`, `marked`, Docker CLI, code-server 4.151.0 on Debian, VS Code extension API.

**Spec:** `docs/superpowers/specs/2026-12-26-stackquest-web-design.md`

## Global Constraints

- The user only needs Docker with Compose v2, git and a browser.
- The repo is mounted read-only; the only writable thing is `intentos/`, ignored by git.
- A single port on `127.0.0.1`: `STACKQUEST_PORT`, `17300` by default.
- The root `compose.yml` uses `network_mode: bridge`, so it starts even if no network ranges are left.
- Every Docker resource created carries the label `stackquest=1` and a name `stackquest-*`. Nothing else is ever deleted.
- Session containers do not receive the Docker socket and have a memory limit.
- Editor settings go in `Machine/settings.json`, with `chat.disableAIFeatures: true` and `git.enabled: false`.
- The 67 exercises keep lab, identifier and level.
- Visible texts in English (originally Spanish; see the completion plan). No versioned path contains `solution`, `solved`, `answer` or `backup`.

## Review Focus

- Windows clone with CRLF: patches apply the same and the session receives LF (task 2).
- Docker network ranges exhausted: the session starts with its own subnet (task 3).
- The user changes or deletes the anchor line: the hint appears at the top of the file (task 5).
- Code that does not compile or a test that does not finish: "Test" shows the output and cuts off at 180 s (task 4).
- Restarting the launcher or the PC with a session halfway: "Continue" recovers code, hints and time (task 4).

## File Structure

| Path | Responsibility |
|---|---|
| `compose.yml`, `start.cmd`, `start.sh` | Startup |
| `launcher/catalog.yaml` | The 67 exercises: lab, id, level, title, `path` if converted |
| `launcher/src/catalog.js` | Read and validate catalogue and exercises |
| `launcher/src/staging.js` | Copy an exercise, normalise line endings, apply steps |
| `launcher/src/junit.js` | Interpret test reports |
| `launcher/src/docker.js` | Single door to the Docker CLI; network and preflight checks |
| `launcher/src/sessions.js` | Lifecycle and state of sessions |
| `launcher/src/server.js`, `proxy.js` | API, pages, security and editor forwarding |
| `launcher/public/` | Menu and play screen |
| `launcher/bin/verify.js` | Exercise verification for CI |
| `workbench/common/` | StackQuest settings and extension |
| `workbench/python/`, `workbench/java/` | Work images |

---

### Task 1: Catalogue

**Files:** Create `launcher/package.json`, `launcher/catalog.yaml`, `launcher/src/catalog.js`; Test `launcher/test/catalog.test.js`

**Interfaces — Produces:**
- `loadCatalog(repoRoot): {labs: [{id, dir, title, exercises: [{key, id, level, title, playable, variants: [{id,label}]}]}]}`; `key` is `lab-10/E1`.
- `loadExercise(repoRoot, key): {key, id, title, level, minutes, dir, statement, variants}`; each variant: `{id, label, image, source, exclude, open, test, report, env, services, hints: [{text,file,anchor}], walkthrough, steps: [{title, patch}]}`.

- [ ] Tests: there are 67 exercises and the counts per lab are `7,6,9,4,4,8,6,6,3,14`; keys are unique; `level` is `easy|intermediate|advanced|sql`; `loadExercise` rejects an unknown key and a path that leaves the repo; every exercise with `path` has a statement, at least 3 hints, a guide and at least one step.
- [ ] Run `npm test` in `launcher/`: fails. Implement. Repeat: passes. Commit.

### Task 2: File preparation and results

**Files:** Create `launcher/src/staging.js`, `launcher/src/junit.js`; Test `launcher/test/staging.test.js`, `launcher/test/junit.test.js`

**Interfaces — Produces:**
- `stage(repoRoot, variant, destDir): Promise<void>`: copies `source` without `exclude` or `.git, target, node_modules, __pycache__, .pytest_cache, .devcontainer, .vscode, compose.yml, Dockerfile, .dockerignore, README*, reference`; converts CRLF to LF in text files.
- `applyStep(destDir, patchText): Promise<string[]>`: applies with `patch -p1` and returns the changed files; throws if it does not fit.
- `changedFiles(baseDir, otherDir): Promise<string[]>`.
- `parseJUnit(xml): {total, failed, cases: [{name, status, message}]}`; `status` is `pass|fail|skip`.

- [ ] Tests: a CRLF source ends in LF; a binary does not change; `reference/` and README are not copied; a CRLF patch applies over LF; a patch that does not fit throws; pytest and Surefire JUnit with pass, failure, error and skipped.
- [ ] See fail, implement, see pass, commit.

### Task 3: Docker

**Files:** Create `launcher/src/docker.js`; Test `launcher/test/docker.test.js` with a simulated `run` function

**Interfaces — Produces:** `createDocker(run)` with `ensureNetwork()`, `preflight(): {ok, problems: string[]}`, `buildImage(name, onLine)`, `startService(sid, service)`, `startWorkbench(sid, opts)`, `writeVolume(volume, dir)`, `readWorkspace(sid, destDir)`, `exec(sid, cmd, timeoutMs)`, `stop(sid)`, `resume(sid)`, `remove(sid)`.

- [ ] Tests: on `all predefined address pools` it tries `10.231.X.0/24`; on `Pool overlaps` it moves to the next; if none works, the message explains how to free networks and deletes nothing; every `run`, `volume create` and `network create` carries `stackquest=1`; `remove` only touches names of that session.
- [ ] See fail, implement, see pass, commit.

### Task 4: Sessions and server

**Files:** Create `launcher/src/sessions.js`, `launcher/src/proxy.js`, `launcher/src/server.js`, `launcher/Dockerfile`, `compose.yml`, `start.cmd`, `start.sh`; Modify `.gitignore`, `.gitattributes`; Test `launcher/test/sessions.test.js`, `launcher/test/server.test.js`

**Interfaces — Produces:**
- State in `/state/<sid>.json`: `{id, exercise, variant, status, createdAt, elapsedMs, hintsShown, gaveUp, view, lastTest}`; `status` is `preparing|running|stopped|failed`.
- `POST /api/sessions {exercise, variant}` and `POST /api/sessions/:id/{resume|test|hint|give-up|show-step|apply-step|save|reset|finish}`; `GET /api/catalog`, `/api/sessions`, `/api/sessions/:id`.
- `GET /internal/state` and `/internal/file?step=&path=` for the extension, with header `x-stackquest-token`.
- `/edit/<sid>/` forwards HTTP and WebSocket to port 8080 of the work container.

- [ ] Tests: one hint at a time and never more than there are; steps are not delivered before `give-up`; starting another session stops the active one; state survives recreating the manager; `test` cuts off at 180 s and returns the output; `save` writes only the changed files; foreign `Host` or `Origin` get 403; no cookie, 403; `/internal` without token, 403.
- [ ] See fail, implement, see pass, commit.

### Task 5: Images and extension

**Files:** Create `workbench/common/settings.json`, `workbench/common/extension/{package.json,extension.js}`, `workbench/python/Dockerfile`, `workbench/java/Dockerfile`; Test `launcher/test/anchor.test.js`

**Interfaces — Produces:** `findAnchor(text, anchor): number` in `workbench/common/extension/anchor.js`, 0-based line and `0` if absent. The extension polls `/internal/state` every second, creates a comment thread per hint and opens `vscode.diff` when `view` changes.

- [ ] `findAnchor` tests: present, absent, with different indentation, empty file.
- [ ] Build both images with the context at the root. Pilot dependencies are included: tests run with `--network none` except lab 01, which only needs its PostgreSQL.
- [ ] Commit.

### Task 6: Interface

**Files:** Create `launcher/public/{index.html,play.html,app.css,menu.js,play.js}`

- [ ] Menu: labs, levels, filters by level and language, sessions to continue. Unconverted ones show "No web version yet" and link to their README on GitHub.
- [ ] Play: timer, Test, Hint n/N, Give up, Save, Reset, Finish, full screen with `keyboard.lock(['Escape'])`, and a panel with statement, result, hints and guide. Confirm before giving up, resetting or finishing.
- [ ] Commit.

### Task 7: Pilots, verification and CI

**Files:** Modify `lab-10-leetcode-interview/exercises/easy/E1-pair-transactions/exercise.yaml`; Create its content and `lab-01-java-spring-debugging/exercises/E1-captured-total/`; Create `launcher/bin/verify.js`, `.github/workflows/exercises.yml`; Modify `docs/LAB_SPEC.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/INTERVIEW_RESEARCH_AND_EDITORIAL_GUIDE.md`, `README.md`

- [ ] `verify.js`: per variant, tests fail at the start, pass after the steps, and failures in the rest of the suite do not increase.
- [ ] Content for the three pilots, with commented code in each step.
- [ ] CI runs the launcher tests and `verify.js`.
- [ ] Commit.

### Task 8: End-to-end test

- [ ] With automated Chromium, on the three pilots: start, see the file open, test red, ask for hints, give up, apply steps, test green, save, reset and finish.
- [ ] Check: clean `git status`, no AI element or command, no hints or steps in `/workspace`, startup with exhausted networks and zero `stackquest-*` resources after finishing.
- [ ] Repeat the launcher tests in a Linux container on an LF clone.
