"""Limits how many requests each client of the API can send. The rules are in the statement of the exercise."""
import time


class RateLimiter:
    def __init__(self, limit, window, clock=time.monotonic):
        """Allow `limit` requests per client in any `window` seconds. `clock` returns the time in seconds."""
        if limit <= 0 or window <= 0:
            raise ValueError("limit and window must be positive")
        self.limit = limit
        self.window = window
        self.clock = clock
        self._requests = {}

    def allow(self, client):
        """Record the request and return True, or return False if the client has to wait."""
        recent = self._recent(client)
        if len(recent) >= self.limit:
            return False
        recent.append(self.clock())
        return True

    def retry_after(self, client):
        """Seconds until the client may send again; 0 if it may send now."""
        recent = self._recent(client)
        if len(recent) < self.limit:
            return 0
        return recent[0] + self.window - self.clock()

    def _recent(self, client):
        oldest_counted = self.clock() - self.window
        recent = [moment for moment in self._requests.get(client, []) if moment > oldest_counted]
        self._requests[client] = recent
        return recent
