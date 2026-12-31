"""The same rules, written another way: each client keeps the moments at which its requests expire."""
import time
from collections import deque


class RateLimiter:
    def __init__(self, limit, window, clock=time.monotonic):
        if not (limit > 0 and window > 0):
            raise ValueError("both settings have to be above zero")
        self.limit, self.window, self.clock = limit, window, clock
        self.expiries = {}

    def _live(self, client, now):
        queue = self.expiries.setdefault(client, deque())
        while queue and queue[0] <= now:
            queue.popleft()
        return queue

    def allow(self, client):
        now = self.clock()
        queue = self._live(client, now)
        allowed = len(queue) < self.limit
        if allowed:
            queue.append(now + self.window)
        return allowed

    def retry_after(self, client):
        now = self.clock()
        queue = self._live(client, now)
        return queue[0] - now if len(queue) >= self.limit else 0
