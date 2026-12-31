# Write the tests: rate limiter

`RateLimiter` protects the public API and works. The team wants to replace it with a faster one and has
no way to tell whether the new one behaves the same. Write the tests that would tell.

## Rules of the limiter

`RateLimiter(limit, window, clock)`, `allow(client)`, `retry_after(client)`. `clock` is a function
without arguments that returns the time in seconds.

1. A client has at most `limit` allowed requests in **any** period of `window` seconds. The period
   moves with time; it does not restart at fixed moments.
2. A request stops counting exactly `window` seconds after it was made.
3. Rejected requests do not count.
4. Each client has its own count.
5. `retry_after(client)` is the number of seconds until a request of that client would be allowed, and
   `0` when it would be allowed now. Asking is not a request.
6. `limit` and `window` must be greater than zero; otherwise the constructor raises `ValueError`.

## How it is checked

**Test** runs your tests several times:

- against the correct code, where they must all pass;
- against a second correct implementation, written differently, where they must also pass;
- against several broken versions, each breaking one of the rules: at least one of your tests must fail
  on each.

The result names the rules that your tests do not cover yet. Your tests run against the packed copy of
the code, so changing `rate_limiter.py` has no effect. Do not edit the `grading` files.

## Working on it

Write your tests in `test_rate_limiter.py`, or in new `test_*.py` files next to it. pytest is available.
Tests must not sleep: move the fake clock. In the terminal, `pytest test_rate_limiter.py` runs only
yours.
