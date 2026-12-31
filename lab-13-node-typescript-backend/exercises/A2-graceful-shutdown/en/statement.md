# Orders are lost on every deploy

The shop deploys several times a day. The platform starts the new version, sends `SIGTERM` to the old one and, thirty seconds later, kills it if it is still there. At every deploy some customers get a broken connection and support cannot tell whether they bought or not.

## What happens

The old process disappears the moment it is told to stop, with requests half done.

## What should happen

When the process receives `SIGTERM` (or `SIGINT`, Ctrl+C):

1. It stops accepting new connections.
2. The requests in progress finish and get their answer.
3. It closes the database connections and exits with code `0`, within a second or two of the last answer. An idle process exits at once.
4. If something is still running after `SHUTDOWN_TIMEOUT_MS` milliseconds (10000 by default, already in `src/config.ts`), it exits anyway with a code other than `0`.

## Rules

- Do not change the tests.
- No fixed waits: exit as soon as the work is done.

## How to investigate

1. In one terminal: `npm run fakes`. In another: `npm run db:reset`, then `node --import tsx src/server.ts`. In a third: `pkill -TERM -f src/server.ts`.
2. To have a slow request, lock a product in `psql` (`BEGIN; SELECT * FROM products WHERE id = 1 FOR UPDATE;`), order it with `curl`, stop the API and then type `COMMIT;`.
3. Press **Test**. The tests of this exercise are in `tests/shutdown.test.ts`.

## It is solved when

- The tests of the exercise are green.
- You can explain what keeps a Node process alive.
