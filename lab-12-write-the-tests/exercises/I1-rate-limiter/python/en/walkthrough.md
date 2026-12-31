# Guide: rate limiter

## How to think about it

The behaviour of this class is about time, so the clock is the main input. `FakeClock` makes every test
exact and instant. The public surface is two methods and a constructor: test only through them. A test
that reads `limiter._requests` breaks with the second implementation, which stores something else.

## Step 1: Allowing and rejecting

- The sliding window needs requests on both sides of a round minute. All requests inside one block
  cannot tell a sliding window from a fixed one.
- The boundary needs two asserts: rejected at 59 seconds, allowed at 60.
- A rejected request in the middle shows whether it pushes the window forward.

## Step 2: retry_after and validation

Use two requests at different moments, so that "the oldest", "the newest" and "the whole window" give
different numbers. Ask twice with room left and then use the room: a method that looks like a question
must not change the state.

## Follow-up questions

- **How would this work with several servers?** The counts must be shared, for example in Redis with a
  sorted set per client and an atomic script.
- **What does it cost in memory?** Up to `limit` timestamps per client. A token bucket keeps two
  numbers per client and allows bursts in a different way.
- **What about clients that never come back?** Their entries stay. Expire them, or the dictionary grows
  without limit.
