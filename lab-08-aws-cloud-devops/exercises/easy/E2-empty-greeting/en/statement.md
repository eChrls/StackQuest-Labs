# The greeting is empty

After the last deployment, `/config` answers but the greeting is blank. Nothing fails: the service starts and the logs are clean.

## What happens

`GET /config` returns `{"greeting": ""}`.

## Expected behaviour

It returns `{"greeting": "hello from lab08"}`. The value is not a secret and belongs to this deployment: it must be possible to change it for another environment without rebuilding the image or editing the code.

## What you can use here

There is no Docker inside the session. The tests read `compose.yml`, start the application with the variables the `api` service would receive and call `/config`.

## Done when

- The exercise tests are green.
- You can explain where a container gets its environment from and how to check it on a running one.
