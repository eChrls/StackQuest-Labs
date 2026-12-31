# Guide: the rollback brought back the wrong build

## What you are being asked

Whether you understand artifact identity: promotion and rollback only work if a name always refers to the same bytes.

## Diagnosis

Every build is tagged `lab08:latest`. Each one takes the name away from the previous one, so "yesterday's image" no longer exists under any name, and a running `latest` says nothing about its source.

## Step 1: Name the image after its commit

Tag it `lab08:${{ github.sha }}`. Two commits give two names, and a name leads straight back to the code. `push` stays `false`.

## Common mistakes

- Using the branch name: it moves exactly like `latest`.
- Keeping `latest` as a second tag and then deploying it.
- Using the run number: it identifies the execution, not the code, and restarts if the workflow is recreated.
- Turning on `push` or adding AWS keys to "test it properly".

## Alternatives

Deploy by digest (`image@sha256:...`), which identifies the bytes themselves; keep a readable tag such as a version next to it. In ECR, enable tag immutability so that a tag cannot be overwritten at all.

## Follow-up questions

- **Is a commit tag enough to get identical images?** No. Rebuilding the same commit can pull a newer base image. Build once and promote that artifact.
- **What is the difference between a tag and a digest?** A tag is a name that can be moved; a digest is the hash of the image content.
- **How would CI authenticate to ECR without long-lived keys?** With OpenID Connect: GitHub gets short-lived credentials for an IAM role.
