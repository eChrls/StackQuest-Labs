# Publishing

`.github/workflows/publish.yml` builds, scans and publishes the images on each change to `main`. It publishes two packages:

| Package | Tags |
|---|---|
| `ghcr.io/echrls/stackquest-labs` | `latest`, one per release (`1.0.0`) and one per commit |
| `ghcr.io/echrls/stackquest-workbench` | `<language>-<hash>`, one per version of its content. They are never replaced |

## What it does

1. On an Intel/AMD runner and on an ARM runner: builds each missing image, scans it and uploads it with `-amd64` or `-arm64` at the end of the tag. A `HIGH` or `CRITICAL` problem in the system packages that already has a fix stops it.
2. Joins both under the final tag.
3. Signs the provenance. Anyone can check it: `gh attestation verify oci://ghcr.io/echrls/stackquest-labs:latest --owner eChrls`.
4. Moves `latest`.

If a run fails halfway, use **Re-run failed jobs**, not **Re-run all jobs**: the second one finds nothing new to sign and stops there.

Images that have not changed are not built again. To renew the system packages, change the date in `workbench/base/Dockerfile`.

## Releases

The README downloads the menu from the latest release, so each release carries both files. Wait until **Publish images** has finished on `main`, and then:

```sh
gh release create v1.0.1 StackQuest.cmd stackquest.sh --target main --title "StackQuest 1.0.1" --generate-notes
```

`.github/workflows/release.yml` gives the image of that commit the same number. A release is needed when the menu files change, or to mark a version; the exercises reach everyone through `latest` without one.

In a fork, GitHub creates the packages as private: change it in **Packages**, **Package settings**, **Change visibility**.

## Try it without publishing

With a registry on this computer. It needs bash, Node 24 and `npm ci` done in `launcher/`:

```sh
docker run -d --name stackquest-registry -p 127.0.0.1:5021:5000 registry:2
REGISTRY=localhost:5021/test bash tools/publish/build.sh amd64
```

With the images of both architectures there, `REGISTRY=localhost:5021/test bash tools/publish/join.sh` joins them.
