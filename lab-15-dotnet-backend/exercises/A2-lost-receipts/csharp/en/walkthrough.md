# Guide: the lost receipts

## What you are being asked

A **graceful shutdown** of a `BackgroundService`: stop accepting work, finish what is queued, and leave before the platform loses patience.

## Diagnosis

1. The queue is in memory. What is not sent when the process ends does not exist any more.
2. `BackgroundService.StopAsync` cancels `stoppingToken` at once. The worker passes it to `ReadAllAsync`, so the loop ends at the first chance, with items still queued.
3. It passes it to `SendAsync` too, which abandons the e-mail that was half way.
4. The `catch` lets `OperationCanceledException` through without a line in the log.

## Step 1: Drain the queue

`StopAsync` closes the writer of the channel, so `ReadAllAsync` returns what is left and ends. The loop no longer uses `stoppingToken` to read. `StopAsync` waits for `ExecuteTask`, but only until its own token is cancelled, which happens after `ShutdownTimeout`.

The web server stops before this service, so no request adds receipts while it drains.

## Step 2: Give up in an orderly way

`base.StopAsync` cancels `stoppingToken`. Called after the wait, the token now means "time is up": the send in progress is cancelled, and every receipt that remains fails at once and is logged with its address, so that someone can send it.

## Common mistakes

- `Task.Delay` in `StopAsync`: it is too short on a bad day and too long on every other.
- Draining with `CancellationToken.None` and no deadline: a hung provider leaves the send running until the process is killed.
- `while (!stoppingToken.IsCancellationRequested)` around the reading: the same loss with other words.
- A larger `ShutdownTimeout` alone: it changes nothing while the loop stops at once.

## Alternatives

- A queue that survives the process: an **outbox** table written in the same transaction as the loan, or a message broker. It is the only answer to a crash or a `SIGKILL`.
- `IHostApplicationLifetime.ApplicationStopping` to react to the start of the shutdown from other code.

## Follow-up questions

- **What does the graceful shutdown not protect from?** A crash, a `kill -9` or a power cut. Those need a durable queue.
- **Where must `ShutdownTimeout` sit compared with the platform?** Below it, so the application gives up and logs before it is killed.
- **Why is an exception in `ExecuteAsync` dangerous?** By default it stops the whole host.
