# The rollback brought back the wrong build

Production broke after a release. The team redeployed the image of the previous day and got the broken code again. Nobody can say which commit any running image was built from.

## Expected behaviour

The pipeline builds a deployable image for every revision, and each image can always be traced to the exact commit it was built from.

## Rules

- The pipeline builds and validates only: it publishes nothing.
- No AWS credentials or registry login.

## What is checked here

Docker and GitHub Actions do not run inside the session. The tests **read** `.github/workflows/ci.yml` and the `Dockerfile`: they work out the tags GitHub would produce for two different commits, and check that nothing is pushed and that this project is what gets built.

## Done when

- The exercise tests are green.
- You can explain why the old tag could not be used to go back.
