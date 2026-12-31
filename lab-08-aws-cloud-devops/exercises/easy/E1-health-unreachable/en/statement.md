# Nobody can reach the health endpoint

The API runs as a Compose service. Its healthcheck is green, yet every other service gets an error when it calls it.

## What happens

`GET http://api:8080/health` from another container fails: the connection is refused. The same request made inside the `api` container answers `200`.

## Expected behaviour

`/health` answers both inside the container and to other services on the Compose network. From the host, the port stays available on `127.0.0.1` only.

## Rules

- Fix the deployment. Do not remove or disable the healthcheck.
- Do not publish more ports, and do not expose the existing one to the rest of your network.

## What you can use here

There is no Docker inside the session. The tests read `compose.yml` and the `Dockerfile`, start the application with those variables and call it through this container's network address, as another service would.

## Done when

- The exercise tests are green.
- You can explain why the healthcheck was green while the service was unreachable.
