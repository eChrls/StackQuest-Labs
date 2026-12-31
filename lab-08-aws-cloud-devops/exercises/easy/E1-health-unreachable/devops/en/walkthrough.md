# Guide: nobody can reach the health endpoint

## What you are being asked

Whether you know the difference between a process that is alive and a service that can be reached.

## Diagnosis

The healthcheck runs **inside** the container and calls `127.0.0.1`. Another service arrives through the container's network interface. `app/main.py` binds to `APP_BIND`, which defaults to `127.0.0.1`, so the process only accepts connections from itself.

Every container has its own loopback: `127.0.0.1` in one container is not reachable from another, even on the same network.

## Step 1: Listen on every interface of the container

Set `APP_BIND: "0.0.0.0"` in `compose.yml`. The application does not change: the address it listens on is a deployment decision.

`0.0.0.0` inside the container does not expose anything new to your network. What is reachable from outside is decided by `ports`, which still publishes on the host's `127.0.0.1`.

## Common mistakes

- Changing `ports` to `0.0.0.0:18088:8080`. It exposes the API to your whole network and the other services still cannot connect.
- Using `localhost` or the current container IP in `APP_BIND`: the first is loopback again, the second changes on every restart.
- Disabling the healthcheck, or trusting it as proof that clients can connect.

## Alternatives

Setting `ENV APP_BIND=0.0.0.0` in the `Dockerfile` also works and makes the image usable on its own. Changing the default in the code works too, but then running it on a laptop exposes it to the local network.

## Follow-up questions

- **What does `ports: ["127.0.0.1:18088:8080"]` mean?** Port 18088 of the host's loopback forwards to port 8080 of the container. It plays no part in traffic between services.
- **How would you make the healthcheck catch this?** Call the service by its network name, or check from a dependent service. A loopback check only proves the process answers.
- **What is the difference between liveness and readiness?** Liveness says whether to restart the process; readiness says whether to send it traffic.
