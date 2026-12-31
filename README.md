# StackQuest Labs

Practise coding interviews with real projects: something fails, you find out why and fix it. You do it in a full VS Code without AI, in your browser, with hints if you get stuck and the solution explained if you give up.

![An exercise in the browser: run the tests, ask for a hint, see the application and open the explained solution](docs/assets/demo.gif)

## Play in the browser

You only need [Docker](https://docs.docker.com/get-docker/).

- **Windows:** download [StackQuest.cmd](https://github.com/eChrls/StackQuest-Labs/releases/latest/download/StackQuest.cmd), open it with a double click and press Enter. Windows may warn you because the file comes from the internet: you can read it first with Notepad.
- **macOS and Linux:** paste this in a terminal and press Enter in the menu:

```sh
curl -fLO https://github.com/eChrls/StackQuest-Labs/releases/latest/download/stackquest.sh && sh stackquest.sh
```

The menu starts Docker if it can, downloads StackQuest (about 100 MB), opens it in your browser, and also updates it and stops it. With Docker installed, it takes about a minute the first time.

<details>
<summary>Without the menu, with one command</summary>

With Docker running (on Windows, in PowerShell). `Ctrl+C` stops it.

```sh
docker run --rm --name stackquest -p 127.0.0.1:17300:17300 -v /var/run/docker.sock:/var/run/docker.sock -v stackquest-state:/state -v "$HOME/StackQuest:/attempts" ghcr.io/echrls/stackquest-labs
```

</details>

Pick an exercise at <http://localhost:17300>. The first time, each language downloads its own tools: between 230 and 670 MB, plus the database if the exercise has one. After that it takes seconds and works without internet. Option 2 of the menu downloads everything at once.

> [!WARNING]
> This gives StackQuest control over Docker on your computer (`docker.sock`), because it opens each exercise in a container. In practice that is almost as much as administrator access, so only run it if you trust this repository. Nobody else on your network can open it: it only answers on `127.0.0.1`. [What it does with that access](docs/HOW-IT-WORKS.md#docker-access).

- **Stop:** option 4 of the menu. Your open exercises are still there the next time.
- **Your code:** the button **Save copy** writes it to the `StackQuest` folder of your user.
- **Update, remove or solve a problem:** [How it works](docs/HOW-IT-WORKS.md). What changed in each version: [releases](https://github.com/eChrls/StackQuest-Labs/releases).

## What you can practise

![Map of the labs, with their exercises by level](docs/assets/labs.svg)

| Lab | Stack | You practise |
|---|---|---|
| [Lab 01: Java and Spring](./lab-01-java-spring-debugging/) | Java 21, Spring Boot, PostgreSQL, JUnit | Debugging a payments API you have never seen |
| [Lab 02: Legacy Java](./lab-02-java-legacy-refactoring/) | Java 21, Spring Boot, JPA, Mockito | Tests before touching old code, refactoring in small steps |
| [Lab 03: React and Spring](./lab-03-react-spring-fullstack/) | React, TypeScript, Spring Boot, PostgreSQL | Bugs that cross from the screen to the database |
| [Lab 04: Angular and Spring](./lab-04-angular-spring-enterprise/) | Angular, RxJS, Spring Boot, PostgreSQL | Forms, state, permissions and transactions |
| [Lab 05: Vue and PHP](./lab-05-vue-php/) | Vue 3, TypeScript, PHP, MySQL | Task workflows, API errors and business rules |
| [Lab 06: Python and data](./lab-06-python-data-engineering/) | Python, FastAPI, PostgreSQL, Elasticsearch | Imports, data quality, reports and search |
| [Lab 07: Applied AI](./lab-07-applied-ai-engineering/) | Python, FastAPI, Pydantic, SQLite | Extraction, evaluation, retrieval and prompt injection |
| [Lab 08: AWS and DevOps](./lab-08-aws-cloud-devops/) | Docker, Terraform, GitHub Actions | Containers, CI/CD and permissions, without an AWS account |
| [Lab 09: Frontend](./lab-09-frontend-experience-engineering/) | Vue 3, Angular, Playwright, axe | Responsive design, accessibility and SEO |
| [Lab 10: Interview simulation](./lab-10-leetcode-interview/) | Python or Java, SQL | Algorithms and live coding, as in a hiring process |
| [Lab 11: SQL](./lab-11-sql/) | PostgreSQL 17, pytest | Joins, aggregation, window functions, duplicates, indexes and locks |
| [Lab 12: Write the tests](./lab-12-write-the-tests/) | Java, Python or TypeScript | Tests that catch real mistakes in code that works |
| [Lab 13: Node.js and TypeScript](./lab-13-node-typescript-backend/) | Node.js, Express, PostgreSQL, Vitest | Errors, validation, slow queries, concurrency and shutdown |
| [Lab 14: Build from scratch](./lab-14-build-from-scratch/) | TypeScript or Python | A take-home test: requirements, an empty folder and acceptance tests |
| [Lab 15: C# and .NET](./lab-15-dotnet-backend/) | .NET 10, ASP.NET Core, EF Core, PostgreSQL | Async, validation, slow queries, lifetimes, concurrency and shutdown |
| [Lab 16: Code review](./lab-16-code-review/) | Java, Python, TypeScript or SQL | Reading a colleague's change, finding what matters and saying how serious it is |

## In each exercise

- **Test** runs the tests on your code.
- **Hint** adds a comment next to the code, from vague to concrete.
- **View app** opens the application next to the editor, in labs that have one.
- **Give up** opens the solution, explained step by step. Your version is kept.
- **Send review** replaces **Test** in the code reviews: it compares your comments with the real problems of the change.

You do not need to install VS Code, and your settings are not touched.

## Interview mode

When you want to know how you do under real conditions, press **Start an interview** in the menu. Choose a profile (Java, full-stack, frontend, Python, algorithms, DevOps, Node.js, C# or SQL) and 45, 60 or 90 minutes.

- You get random exercises that you have not done, a countdown and the tests. No hints, no guide and no level.
- The clock starts when everything is ready, and then it does not stop, not even if you close the page.
- At the end: follow-up questions, a report with what happened (time, tests, changes) and the full guide. There is no score.

## Contribute

Clone the repository and open `start.cmd` on Windows, or run `./start.sh` on macOS and Linux: unlike the menu, they build StackQuest from your folder, with your changes. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to add exercises, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) what we expect from each other. The [roadmap](docs/ROADMAP.md) has ideas to start with.

Never commit credentials, personal data or your attempts. The labs need no paid service.
