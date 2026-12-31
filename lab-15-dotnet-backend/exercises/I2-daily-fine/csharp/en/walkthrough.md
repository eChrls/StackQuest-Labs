# Guide: the fines

## What you are being asked

A **captive dependency**: a long-lived service holds a short-lived one, and so makes it live as long as itself.

## Diagnosis

1. `AddDbContext` registers the context as **scoped**: one per request.
2. `FineService` is a **singleton**, and it takes the context from the root `IServiceProvider`. It gets one instance and keeps it for ever.
3. A context tracks what it has read. The second `SingleAsync` on the rules does query the database, but finds the entity already tracked and returns the old object. Hence the old price.
4. A context is not thread safe. Two requests at once: "A second operation was started on this context instance".

ASP.NET Core checks this in Development, and here the check was switched off.

## Step 1: Make the service scoped

`FineService` asks for the context in its constructor and is registered with `AddScoped`. Every request gets its own service and its own context: fresh data and no sharing.

## Step 2: Let the container check again

Without the line that disables `ValidateScopes`, the same mistake fails on the first run in Development.

## Common mistakes

- `AsNoTracking` only: the price is now fresh, but the context is still shared and busy hours still fail.
- A `lock` or `SemaphoreSlim` around the queries: every request waits for the others, and the stale data stays.
- Registering the context as a singleton, "so that the lifetimes match".

## Alternatives

- If the service really must be a singleton (it keeps a cache, or a background service uses it), inject `IServiceScopeFactory` and create a scope for each operation, or use `IDbContextFactory<LibraryDbContext>`.
- Caching the rules is reasonable, with an expiry or an invalidation when they change.

## Follow-up questions

- **Singleton, scoped, transient?** One per application, one per scope (a request), one per injection.
- **What happens to a transient `IDisposable` resolved from the root provider?** The container keeps it until the application stops: a slow memory leak.
- **How does a `BackgroundService` use a `DbContext`?** It is a singleton, so it creates a scope for each unit of work.
