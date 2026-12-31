# Contributing

Thank you for helping make StackQuest Labs realistic, reproducible, and useful. By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Workflow

1. Search Issues and Discussions and discuss large changes first.
2. Read the [editorial guide](docs/INTERVIEW_RESEARCH_AND_EDITORIAL_GUIDE.md) and [Lab specification](docs/LAB_SPEC.md).
3. Create one focused branch and coherent change.
4. Validate Compose, documentation, relevant tests, and the intended challenge baseline.
5. Open a pull request with evidence and no solution leakage.

## Attempts are not contributions

Practise in [StackQuest Web](README.md): your code lives in the session and never touches the repository. Saved copies go to `attempts/`, which Git ignores. Pull requests are for new exercises, better hints or guides, and project improvements.

## Web exercises

An exercise becomes playable when it has the files below and a `path` in `launcher/catalog.yaml`. Copy an existing one, such as `lab-10-leetcode-interview/exercises/easy/E1-pair-transactions`.

| File | Content |
|---|---|
| `exercise.yaml` | Level, minutes and, per variant, image, source, file to open, test commands and services. Optional `keep`: paths to `compose.yml`, `Dockerfile` or `.dockerignore` files that the session should show; they are left out by default |
| `en/statement.md` | Symptom, expected behaviour, rules and acceptance criteria. Never the cause |
| `<variant>/en/hints.yaml` | At least three hints, from vague to concrete, each anchored to a snippet of the starting code |
| `<variant>/en/walkthrough.md` | The explained solution, with one `## Step N: title` section per patch |
| `<variant>/steps/NN.patch` | One small, commented change per step |

If an exercise continues another one, add `after: I2` to its variant: the session starts with the steps of that guide already applied. See A1 in `lab-01-java-spring-debugging`.

If it needs starting files that do not belong to the Lab itself, put them in `<variant>/start/`: they are copied over the Lab code when the session starts. See T5 in `lab-02-java-legacy-refactoring`.

Check it with `docker compose run --rm launcher node bin/verify.js lab-10/E1`. The tests must fail at the start, pass after the steps, and no other test may break. CI runs the same check.

## Exercises with an interface

Exercises whose application can be seen in a browser declare it in `exercise.yaml`, and the learner gets a **View app** button that opens it next to the editor. Copy T1 in `lab-03-react-spring-fullstack` (React and Spring) or E1 in `lab-05-vue-php` (Vue and PHP).

| Key of the variant | Use |
|---|---|
| `image` | `web-java`: Node and Java, for labs 03 and 04. `web`: Node, PHP and a headless browser for the tests, for labs 05 and 09 |
| `links` | Dependencies that the image already has, such as `frontend/node_modules: /opt/stackquest/modules/lab-03/node_modules` |
| `hosts` | Names that point to the session itself, when the code calls `backend` or `cms-api` |
| `app.port` | The port that the view shows |
| `app.processes` | What to start: `name`, `in` (folder), `run` (a single command), `env` and `ready` (an address that must answer) |
| `watch`, `restart` | Only for processes that do not reload by themselves: a change there refreshes the view and, with `restart`, restarts the process. Watch `src` in React too: its hot reload keeps the data already on the screen, so a correct fix looks as if it did nothing |

- Port 8080 belongs to the editor and 7999 to StackQuest: use others. For Spring, `run: stackquest-spring com.example.Application` compiles and starts the project.
- Sessions have no internet access. A new dependency goes in the package file of the Lab and in the image, `workbench/web/Dockerfile` or `workbench/web-java/Dockerfile`, with its line in `.dockerignore`.
- The page must call its backend with relative addresses (`/api/...`) through the proxy of Vite or Angular. With a Spring backend that has CORS rules, set `changeOrigin: false` in the proxy, or writes are rejected.
- After an edit the view must change by itself. In Angular, `ng serve` with a production build ignores hot updates: add `--no-hmr`.
- For browser tests, use Playwright from the `web` image. It runs without root and without a sandbox of its own.
- `verify.js` also checks that the application opens at the start and after the guide.

## Code review exercises

With `format: review` in its `exercise.yaml`, an exercise is a change to review instead of code to fix: the learner comments on its lines, sends the review and compares it with the real problems. Copy E1 in `lab-16-code-review`. Besides the usual files, each variant has:

| File | Content |
|---|---|
| `change.patch` | The change, over the project in `source`: 60 to 200 lines, with its own tests, all green |
| `en/review.yaml` | `problems`: 4 to 7, each with `severity` (`blocking`, `important` or `minor`), `kind` and `at`, its places. `fine`: one or two things that look wrong and are right, each with `title`, `text` and `at` |
| `en/walkthrough.md` and `steps/NN.patch` | One step per problem, **in the same order as in `review.yaml`**. Each step has a paragraph that begins with `**Impact.**` and a better version of the code |
| `proof/` | Tests that show that each problem is real, with the folders of the project. Their names begin with `problem_N`. The key `proof` of `exercise.yaml` runs them |

- `en/statement.md` is the author's description. It has to say what the reader needs to tell a problem from a decision: rules, sizes, who calls. Never where the problems are.
- A place is a `file` and a piece of a line that appears only once in the change, `from`, with an optional `to`. With only `file`, it is the whole file: for missing tests.
- If a problem can be seen in two places, such as a query and the method that uses it, give both.
- The rest of the change has to be good. If a reader finds a problem that is not on the list, put it on the list or fix it.
- The list and the guide never enter a session until the review is sent or the learner gives up. `proof/` never does.
- A review does not appear in interview mode, which measures with tests.

`verify.js` checks that the tests of the author pass, that every `problem_N` fails with the change and passes after the guide, that the places exist, and that an empty review or one that marks everything does not pass.

## Work images

Each folder of `workbench/` is an image with the editor and the tools of a language. Their Dockerfiles start with `FROM workbench-base`, or `FROM workbench-jvm` for Java: the launcher builds that one first. To build one by hand, use `docker compose run --rm launcher node bin/images.js build python`.

- Everything the exercises need goes in the image: sessions have no internet. Each file it copies also needs a line in `.dockerignore`.
- Keep the last steps (StackQuest extension, settings and `setup.sh`) at the end, so that changing them does not download everything again.
- Pin the versions of the editor extensions. The tag of an image is a hash of its Dockerfile and its files: whatever is not pinned can change without anyone noticing.

After adding exercises to `launcher/catalog.yaml`, draw the map of the README again: `npm ci` in `launcher/`, then `node tools/readme/labs-map.mjs`.

## New Labs and challenges

Official directories use `lab-NN-stack-focus`. A proposal may target an official roadmap Lab or a Community/Future idea and should state:

- stack, focus, difficulty, and challenge type;
- realistic context, acceptance criteria, hints, and follow-up discussion;
- Docker portability and reproducible baseline;
- external services, possible cost, secrets handling, and offline/local path;
- public source inspiration and how originality is preserved;
- README context needed for the Agent Continuity Test.

Do not copy confidential material or substantial wording, datasets, or exact business rules. A baseline may deliberately fail, but accidental failures are unacceptable. Temporarily prove a solution, restore the challenge state, and record verification. The only place for a published solution is the guide of a web exercise.

Never commit secrets, generated artifacts, or solutions outside those guides. Preserve documented behavior and avoid unrelated Lab edits.
