from __future__ import annotations
import time
import threading
from collections import deque, defaultdict
from typing import Tuple, Optional

from fastapi import HTTPException, Request, Response

from config import DISABLE_RATE_LIMIT


class RateLimiter:
    def __init__(self, limit: int, window_seconds: int):
        self.limit = int(limit)
        self.window = int(window_seconds)
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str) -> Tuple[int, int]:
        now = time.time()
        with self._lock:
            q = self._buckets[key]
            cutoff = now - self.window
            while q and q[0] <= cutoff:
                q.popleft()

            if len(q) >= self.limit:
                retry_after = int(max(1, self.window - (now - q[0])))
                raise HTTPException(
                    status_code=429,
                    detail="Too Many Requests",
                    headers={"Retry-After": str(retry_after)},
                )

            q.append(now)
            remaining = self.limit - len(q)
            reset_epoch = int(now + (self.window - (now - q[0]))) if q else int(now + self.window)
            return remaining, reset_epoch


_cache: dict[tuple[int, int], RateLimiter] = {}


def _get_limiter(limit: int, window_seconds: int) -> RateLimiter:
    key = (int(limit), int(window_seconds))
    if key not in _cache:
        _cache[key] = RateLimiter(*key)
    return _cache[key]


def rate_limit(limit: int, window_seconds: int, scope: Optional[str] = None, include_path: bool = True):
    async def _dep(request: Request, response: Response):
        if DISABLE_RATE_LIMIT:
            return
        limiter = _get_limiter(limit, window_seconds)
        ip = request.client.host if request.client else "unknown"
        key_parts = [ip]
        if include_path:
            key_parts.append(request.url.path)
        key = ":".join(key_parts)
        if scope:
            key = f"{scope}:{key}"
        remaining, reset_epoch = limiter.hit(key)
        # Optional headers to help clients
        response.headers.setdefault("X-RateLimit-Limit", str(limit))
        response.headers.setdefault("X-RateLimit-Remaining", str(max(0, remaining)))
        response.headers.setdefault("X-RateLimit-Reset", str(reset_epoch))

    return _dep

