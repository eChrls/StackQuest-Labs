"""Your tests. Add as many as you need, here or in new test_*.py files."""
from rate_limiter import RateLimiter


class FakeClock:
    """A clock that only moves when you say so."""

    def __init__(self):
        self.now = 1000

    def __call__(self):
        return self.now


def test_the_first_request_is_allowed():
    limiter = RateLimiter(limit=3, window=60, clock=FakeClock())

    assert limiter.allow("ana") is True


# TODO: add the tests that are missing.
