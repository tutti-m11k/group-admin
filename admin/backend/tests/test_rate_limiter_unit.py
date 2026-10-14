import asyncio
import pytest

from utils.rate_limit import RateLimiter, rate_limit, DISABLE_RATE_LIMIT as RL_DISABLED


def test_rate_limiter_allows_then_blocks():
    rl = RateLimiter(limit=2, window_seconds=60)
    # Two hits ok
    remaining, _ = rl.hit("key1")
    assert remaining == 1
    remaining, _ = rl.hit("key1")
    assert remaining == 0

    # Third should raise 429
    with pytest.raises(Exception) as exc:
        rl.hit("key1")
    assert getattr(exc.value, 'status_code', None) == 429


def test_rate_limiter_window_sliding(monkeypatch):
    # Control time manually
    times = [1000.0, 1000.1, 1060.2]  # last is > window after first
    rl = RateLimiter(limit=1, window_seconds=60)

    import utils.rate_limit as rlmod

    def fake_time():
        return times.pop(0)

    monkeypatch.setattr(rlmod.time, "time", fake_time)

    # First hit ok
    remaining, _ = rl.hit("slot")
    assert remaining == 0
    # Immediately would block
    with pytest.raises(Exception) as exc:
        rl.hit("slot")
    assert getattr(exc.value, 'status_code', None) == 429

    # After window passes, should allow again
    remaining, _ = rl.hit("slot")
    assert remaining == 0


@pytest.mark.anyio
async def test_rate_limit_dependency_sets_headers(monkeypatch):
    # Enable limiter inside dependency by forcing module flag
    import utils.rate_limit as rlmod
    monkeypatch.setattr(rlmod, "DISABLE_RATE_LIMIT", False)
    # Reset limiter cache to isolate test backends
    monkeypatch.setattr(rlmod, "_cache", {})

    dep = rate_limit(limit=1, window_seconds=60, scope="unit_test_unique")

    from starlette.requests import Request
    from starlette.responses import Response

    scope = {
        "type": "http",
        "method": "GET",
        "path": "/ping",
        "client": ("127.0.0.1", 12345),
        "headers": [],
    }
    req = Request(scope)
    resp = Response()
    # First call ok
    await dep(req, resp)
    assert resp.headers.get("X-RateLimit-Limit") == "1"
    assert resp.headers.get("X-RateLimit-Remaining") in {"0", "1"}
    assert resp.headers.get("X-RateLimit-Reset") is not None

    # Second call blocks
    with pytest.raises(Exception) as exc:
        await dep(req, Response())
    assert getattr(exc.value, 'status_code', None) == 429
