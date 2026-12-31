# Guide: the overdue reminders

## What you are being asked

This is **fire and forget** by accident. An `async` lambda given to `List<T>.ForEach` becomes `async void`: it starts, returns to the caller at its first real `await`, and nobody can wait for it or catch what it throws.

## Diagnosis

1. `ForEach` calls the lambda once per loan. Each call returns as soon as the e-mail starts.
2. `SaveChangesAsync` runs before any reminder has been marked, and the method answers `0, 0`.
3. The lambdas continue after the request has finished, when the `DbContext` of the request may already be disposed.
4. An exception that is not caught inside an `async void` method cannot be observed by anyone: it ends the process.

The compiler does not warn: `async void` is legal, and it exists for event handlers.

## Step 1: Await each send

A `foreach` keeps the `await` in the method. The answer is sent after the last e-mail, the counters are right, and `ReminderSentAt` is set before it is saved. The `try` around each send keeps one failure from stopping the rest.

## Step 2: Stop when nobody is waiting

ASP.NET Core fills a `CancellationToken` parameter with a token that is cancelled if the client goes away. Pass it down to the query and to the send. The final save does not get it: the e-mails that left must be recorded, or they are sent twice.

## Common mistakes

- `.Wait()` or `.Result` inside the loop: it blocks a thread of the pool for each send, and it throws `AggregateException`, which the `catch` does not expect.
- A `Task.Delay` before answering: it hides the problem until the provider is slower than the delay.
- `Task.Run` or `_ = SendAsync()`: still nobody waits, and the scoped services are gone when it runs.
- Using the `DbContext` from several sends at once: it is not thread safe.

## Alternatives

- `Task.WhenAll` over `overdue.Select(async loan => …)` sends them at once. Put a limit on it (`Parallel.ForEachAsync` with `MaxDegreeOfParallelism`), or a thousand overdue loans become a thousand calls to the provider.
- For a large library, answer `202 Accepted` and let a background service send them from a durable queue.

## Follow-up questions

- **When is `async void` right?** In an event handler, where the signature requires it. Put a `try` around its whole body.
- **What is the problem with `.Result` in ASP.NET Core?** There is no synchronisation context to deadlock on, but the thread is blocked while it waits, and under load the pool runs out of threads.
- **What if saving fails after the e-mails were sent?** They are sent again next morning. To narrow the window, save after each send; to close it, the provider would need an idempotency key.
