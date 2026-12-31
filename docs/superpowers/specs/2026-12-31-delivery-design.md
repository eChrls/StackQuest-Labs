# Delivery: one command, no cloning

Date: 2026-12-31. Part of the [completion plan](../plans/2026-12-31-stackquest-web-completion.md), wave 3.

**Goal.** From nothing to the first exercise with one command. At 100 Mb/s: menu in under one minute, first exercise in under three.

## Two ways to run it

| | Published | Clone |
|---|---|---|
| For | anyone who wants to practise | contributors |
| Start | `docker run ... ghcr.io/echrls/stackquest-labs` | `start.cmd`, `start.sh` or `docker compose up --build` |
| Exercises | inside the launcher image, in `/repo` | the clone, mounted read-only on `/repo` |
| Attempts | `StackQuest` in the home folder | `attempts/` in the clone |

The code is the same: both find a repository in `/repo`. `launcher/Dockerfile` has two targets: `launcher`, and `published`, which adds the files of the repository. The published one is built from `git archive`, so it holds exactly one commit and nothing local.

## Where a work image comes from

Each work image has a tag that is a hash of its inputs: its Dockerfile, the files it copies and the hash of the image it starts from. For every exercise the launcher computes the tag from its own `/repo` and takes the first that works:

1. **Local:** an image with that tag already exists.
2. **Download:** `<registry>/stackquest-workbench:<name>-<hash>`. One package for all of them, so the owner makes only two packages public.
3. **Build** from `/repo/workbench`. The published launcher carries those sources too, so this is always possible.

So versions cannot drift: a launcher only asks for images built from the content it carries, and nobody has to edit a version number. A contributor who changes a `pom.xml` gets another hash, which is not published, and builds locally as before. If nothing changed, the clone downloads too. `STACKQUEST_REGISTRY` chooses the registry; empty means always build.

A tag is published once and never replaced. To pick up system updates, change the date in `workbench/base/Dockerfile`: every hash changes.

## Smaller images

`FROM workbench-<name>` in a Dockerfile means "the image of `workbench/<name>`". The launcher builds it first and passes it to Docker as a named context.

```text
base (Debian, VS Code without Copilot, Node, npm, git, psql)
 ├─ jvm (JDK, Maven, Java extensions) ── java, web-java
 ├─ node
 ├─ python
 ├─ web
 └─ devops
```

`base` and `jvm` are only shared layers: whoever has played Java downloads just the difference for React and Spring. The files that change most, the StackQuest extension and the settings, stay in the last layers of each image, so an update downloads kilobytes.

## Download on screen

The launcher downloads through the Docker API, which reports bytes per layer, and shows one bar with megabytes instead of a log. Databases of an exercise use the same path. Errors are translated into what to do: no connection, no disk space, Docker stopped. If the download fails, it builds and says so.

## Publishing

One workflow, only on `main`. For each architecture, on its own native runner, it builds the missing images with the launcher's own code, scans them and uploads them. Then it joins both architectures under one tag, signs the provenance and, last of all, moves `latest`: it never asks for an image that is not there yet. Each job has only the permissions it needs, and actions are pinned by commit.

## Safety

- The port stays on `127.0.0.1`. The command itself says so, because in published mode nobody reads a `compose.yml`.
- Mounting the Docker socket gives the launcher full control over Docker, which is almost the same as control over the computer. The README says it next to the command and the menu repeats it.
- Sessions never get the socket or the internet, as before.

## Not done

Automatic updates, signed images checked at download, and removing old work images: the documentation gives the commands.
