# Guide: graceful shutdown

## What you are being asked

A **graceful shutdown**: stop taking work, finish the work you have, release resources, and leave before the platform loses patience.

## Diagnosis

1. The handler calls `process.exit(0)` at once. Open sockets are cut, whatever they were doing.
2. `pool.end()` returns a promise that nobody waits for, so it does nothing useful either.
3. `SIGINT` has no handler: the default ends the process immediately.
4. A Node process lives while something keeps the event loop busy: a listening server, open sockets, timers, the pool's connections. If you close them all, it exits on its own, with code 0.

## Step 1: Close the server, then the pool

`server.close()` stops listening immediately and calls back when the last connection ends. Only then is it safe to end the pool. There is no `process.exit` here: with nothing left to do, Node leaves by itself. The `stopping` flag ignores a second signal.

## Step 2: Do not wait for idle keep-alive connections

The test stayed red because the client keeps its connection open after receiving the answer. It is idle, but `close()` waits until it ends, about five more seconds. `closeIdleConnections()` closes only those without a request in progress; calling it every 100 ms catches each connection as soon as it finishes.

## Step 3: A deadline

A request stuck on a lock or on another service would keep the old process for ever. A timer exits with code 1 after `SHUTDOWN_TIMEOUT_MS`, which tells the platform that something was cut. `unref()` stops the timer from delaying a normal exit.

## Common mistakes

- `pool.end()` before the requests finish: they fail with "Cannot use a pool after calling end".
- `setTimeout(() => process.exit(0), 10000)` without `close()`: new requests keep arriving, and every deploy takes ten seconds.
- `server.closeAllConnections()`: it cuts the requests you wanted to keep.
- Starting the app with `npm start` as the only process in a container and assuming the signal reaches Node: check it, or run `node` directly.

## Alternatives

- Answer with `Connection: close` while stopping, so clients do not reuse the connection.
- Libraries such as `http-terminator` or `@godaddy/terminus` wrap these steps.
- Behind a load balancer, first make the readiness check fail and wait a moment, then close: this avoids requests routed to a server that has just stopped listening.

## Follow-up questions

- **Why not `SIGKILL`?** It cannot be caught. It is what the platform uses when the grace period ends.
- **What about background work, such as the confirmation e-mails?** Track the pending promises and wait for them too, or better, move them to a queue that survives the process.
- **Should an `uncaughtException` use the same path?** Stop taking work and exit with an error, yes; but the state may be corrupt, so use a short deadline.
