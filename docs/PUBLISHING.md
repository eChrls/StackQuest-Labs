# Publishing

`.github/workflows/publish.yml` builds, scans and publishes the images on each change to `main`. It publishes two packages:

| Package | Tags |
|---|---|
| `ghcr.io/echrls/stackquest-labs` | `latest` and one per commit |
| `ghcr.io/echrls/stackquest-workbench` | `<language>-<hash>`, one per version of its content. They are never replaced |

## The first time

Only the owner can do this:

1. Merge to `main` and wait for **Publish images** in the Actions tab.
2. GitHub creates packages as private. In your profile, **Packages**, open each of the two, **Package settings**, **Change visibility**, **Public**. This cannot be undone.
3. Try the command of the README on a computer that is not signed in to GHCR.

Until then the command of the README does not work, but a clone does: it builds what it cannot download.

## What it does

1. On an Intel/AMD runner and on an ARM runner: builds each missing image, scans it and uploads it with `-amd64` or `-arm64` at the end of the tag. A `HIGH` or `CRITICAL` problem in the system packages that already has a fix stops it.
2. Joins both under the final tag.
3. Signs the provenance. Anyone can check it: `gh attestation verify oci://ghcr.io/echrls/stackquest-labs:latest --owner eChrls`.
4. Moves `latest`.

If a run fails halfway, use **Re-run failed jobs**, not **Re-run all jobs**: the second one finds nothing new to sign and stops there.

Images that have not changed are not built again. To renew the system packages, change the date in `workbench/base/Dockerfile`.

## The menu files

The README links to the files of the latest release. After changing one, publish a new release with both:

```sh
gh release create v1.0.1 StackQuest.cmd stackquest.sh --title "StackQuest 1.0.1" --generate-notes
```

## Try it without publishing

With a registry on this computer. It needs bash, Node 24 and `npm ci` done in `launcher/`:

```sh
docker run -d --name stackquest-registry -p 127.0.0.1:5021:5000 registry:2
REGISTRY=localhost:5021/test bash tools/publish/build.sh amd64
```

With the images of both architectures there, `REGISTRY=localhost:5021/test bash tools/publish/join.sh` joins them.
