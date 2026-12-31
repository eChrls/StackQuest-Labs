# How StackQuest works

For anyone who wants to know what the command does, change something or solve a problem. To practise you do not need any of this.

## The menu

`StackQuest.cmd` (Windows) and `stackquest.sh` (macOS and Linux) are text files that run the command below for you. They install nothing. Each option also works without the menu: `StackQuest.cmd play`, `download`, `update` or `stop`.

If port 17300 is taken they use the next free one, and StackQuest keeps running when you close the window.

## What the command does

```text
docker run --rm --name stackquest \
  -p 127.0.0.1:17300:17300                       only this computer can open it
  -v /var/run/docker.sock:/var/run/docker.sock   lets StackQuest start the exercises
  -v stackquest-state:/state                     remembers your open exercises
  -v "$HOME/StackQuest:/attempts"                your saved copies go to this folder
  ghcr.io/echrls/stackquest-labs
```

The image has the menu and every exercise. When you start one, StackQuest downloads the tools of that language only (editor, compiler, libraries) and opens a container with them. After that it works without internet.

## Docker access

Mounting the Docker socket gives StackQuest full control over Docker on your computer. In practice that is almost the same as administrator access: whoever controls Docker can read and change your files. It needs it to create and delete the containers of the exercises, and that is all it does with it.

What limits the risk:

- The port is open only on `127.0.0.1`, so nobody on your network can reach it.
- Other web pages cannot give it orders: it checks where each request comes from and needs a cookie of its own.
- The page can only ask for exercises of the catalogue, never for commands.
- Your code runs in separate containers, with no internet, no Docker access and a memory limit.
- StackQuest never deletes containers, images or networks that it did not create.

If you prefer not to give that access, each lab can also be run by hand: its README explains how.

## Where things are

| What | Where |
|---|---|
| Saved copies | `StackQuest` in your home folder, or `attempts/` in a clone |
| Open exercises | Docker volumes `stackquest-<id>-workspace` |
| Tools | Docker images `ghcr.io/echrls/stackquest-workbench`, or `stackquest/workbench-*` if they were built here |

## Code reviews

- **Your comments** are saved in the session as you write them. The project is there too, to look around and run its tests, but nothing you change in it counts.
- **The comparison** looks only at the lines you marked, with a small margin. It does not read your text.
- **The answers** stay in StackQuest until you send the review or give up: neither the page nor the container of the exercise has them before.
- **Save copy** writes your review and its result to `review.md`, next to the project.

## Interview mode

- **Choice.** One to three exercises at random, whose estimated time fits in yours, one after the other. An exercise counts as done if you solved it, opened its guide or saw it in an interview. If none is left, you can include the ones you have done.
- **Before the clock.** StackQuest downloads the tools, opens each exercise and runs all its tests once, to know which ones already failed. None of that is your time.
- **The clock** is kept by StackQuest, not by the page. Closing the tab, reloading or restarting StackQuest does not stop it. It stops only between two exercises, until you start the next one.
- **When time runs out,** your code is submitted as it is. A test run in progress finishes and counts.
- **Submitting** closes the editor, keeps a copy of your code, and runs the tests of the exercise and the whole suite.
- **The report** has facts only. "Tests broken" are the ones that passed at the start and fail with your code.
- **Save copy** writes the report and your submitted code to one folder. Until you press **Finish**, everything is kept.
- While an interview is open, learn mode does not open other exercises. **Discard** in the menu ends it.

Your list of done exercises is in the `stackquest-state` volume (`stackquest_state` in a clone), in `interviews/history.json`.

## Update, stop and remove

Use the menu, or `Ctrl+C` and these commands if you started it by hand. Your open exercises are kept.

Update:

```sh
docker pull ghcr.io/echrls/stackquest-labs
```

`latest` is the newest version. To stay on one, write its number at the end of the image, such as `ghcr.io/echrls/stackquest-labs:1.0.0`.

Remove it completely: finish your exercises in the menu, stop it, and delete its images and its volume:

```sh
docker images --filter label=stackquest=1
docker rmi <the images of that list>
docker volume rm stackquest-state
```

## If something fails

| Message or symptom | What to do |
|---|---|
| `Cannot connect to the Docker daemon` or `error during connect` | Docker is not running. Open Docker Desktop and wait until it is ready |
| `port is already allocated` | StackQuest is already open at <http://localhost:17300>, or another program uses the port. To use another one, write `-p 127.0.0.1:17301:17300 -e STACKQUEST_PORT=17301` and open that port |
| `The container name "/stackquest" is already in use` | It is still running from before: open <http://localhost:17300>, or run `docker stop stackquest` |
| Git Bash on Windows changes the paths | Use PowerShell, or write `MSYS_NO_PATHCONV=1` before the command |
| Linux with rootless Docker | Replace the first `/var/run/docker.sock` with `$XDG_RUNTIME_DIR/docker.sock` |
| Fedora, RHEL: `permission denied` on the socket | Add `--security-opt label=disable` |
| The download answers `denied` | Docker is using an old sign-in to GitHub: run `docker logout ghcr.io` and try again. The images are public |
| The application view does not open | Use Chrome, Edge or Firefox, and allow `*.localhost` in your VPN or DNS filter |

Java exercises need about 4 GB of memory for Docker, and React or Angular with Spring about 5 GB.

## Run it from a clone

Contributors use the repository. On Windows open `start.cmd`; on macOS and Linux run `./start.sh`. Both run `docker compose up --build` and open the browser. The exercises come from your folder, so an edit shows up as soon as you start the exercise again.

| Variable | Use |
|---|---|
| `STACKQUEST_PORT` | Another port, for example `17301` |
| `STACKQUEST_REGISTRY` | Where the tools are downloaded from. Empty: always build them here |
| `DOCKER_SOCKET` | Path of the socket with rootless Docker |

The tools are downloaded if they were published with exactly your files. If you change something they contain, such as a `pom.xml`, they are built on your computer.

Design: [StackQuest Web](superpowers/specs/2026-12-26-stackquest-web-design.md), [application view](superpowers/specs/2026-12-31-app-view-design.md), [interview mode](superpowers/specs/2026-12-31-interview-mode-design.md) and [delivery](superpowers/specs/2026-12-31-delivery-design.md). To publish: [PUBLISHING.md](PUBLISHING.md).
