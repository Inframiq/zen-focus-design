import json
import functools
from typing import Callable, Any
import aioredis


def redis_cache(ttl: int = 3600, key_prefix: str = "cache"):
    """Async decorator that caches the return value of a coroutine in Redis."""
    def decorator(func: Callable) -> Callable:
        @functools.wraps(func)
        async def wrapper(*args, redis: aioredis.Redis, **kwargs):
            # Build cache key from prefix + stringified positional args
            cache_key = f"{key_prefix}:{func.__name__}:{':'.join(str(a) for a in args)}"
            cached = await redis.get(cache_key)
            if cached:
                return json.loads(cached)
            result = await func(*args, redis=redis, **kwargs)
            await redis.setex(cache_key, ttl, json.dumps(result, default=str))
            return result
        return wrapper
    return decorator


async def invalidate_cache(redis: aioredis.Redis, pattern: str):
    """Delete all keys matching a pattern (use sparingly)."""
    keys = await redis.keys(pattern)
    if keys:
        await redis.delete(*keys)
