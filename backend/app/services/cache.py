"""
Caching Layer for COGNITO OS.

Provides in-memory and Redis-compatible caching for:
  - AI-generated responses (quiz questions, concept extractions)
  - Expensive computations (graph analytics, confidence scoring)
  - API response caching
"""

import hashlib
import json
import logging
from datetime import datetime, timedelta
from typing import Any, Optional, Callable
from functools import wraps
import asyncio

logger = logging.getLogger(__name__)


class CacheEntry:
    """Single cache entry with TTL."""
    
    def __init__(self, value: Any, ttl_seconds: int):
        self.value = value
        self.created_at = datetime.now()
        self.expires_at = self.created_at + timedelta(seconds=ttl_seconds)
    
    def is_expired(self) -> bool:
        return datetime.now() > self.expires_at
    
    def time_remaining(self) -> float:
        return max(0, (self.expires_at - datetime.now()).total_seconds())


class MemoryCache:
    """
    In-memory LRU cache with TTL support.
    
    Features:
      - Time-based expiration
      - Size-limited with LRU eviction
      - Thread-safe operations
      - Cache statistics
    """
    
    def __init__(self, max_size: int = 1000, default_ttl: int = 3600):
        self._cache: dict[str, CacheEntry] = {}
        self._access_order: list[str] = []
        self._max_size = max_size
        self._default_ttl = default_ttl
        self._lock = asyncio.Lock()
        
        # Statistics
        self._hits = 0
        self._misses = 0
    
    async def get(self, key: str) -> Optional[Any]:
        """Get value from cache, returns None if not found or expired."""
        async with self._lock:
            entry = self._cache.get(key)
            
            if entry is None:
                self._misses += 1
                return None
            
            if entry.is_expired():
                del self._cache[key]
                if key in self._access_order:
                    self._access_order.remove(key)
                self._misses += 1
                return None
            
            # Update access order for LRU
            if key in self._access_order:
                self._access_order.remove(key)
            self._access_order.append(key)
            
            self._hits += 1
            return entry.value
    
    async def set(
        self, key: str, value: Any, ttl: Optional[int] = None
    ) -> None:
        """Set value in cache with optional TTL override."""
        async with self._lock:
            ttl = ttl or self._default_ttl
            
            # Evict LRU entries if at capacity
            while len(self._cache) >= self._max_size and self._access_order:
                oldest_key = self._access_order.pop(0)
                self._cache.pop(oldest_key, None)
            
            self._cache[key] = CacheEntry(value, ttl)
            
            if key in self._access_order:
                self._access_order.remove(key)
            self._access_order.append(key)
    
    async def delete(self, key: str) -> bool:
        """Delete entry from cache."""
        async with self._lock:
            if key in self._cache:
                del self._cache[key]
                if key in self._access_order:
                    self._access_order.remove(key)
                return True
            return False
    
    async def clear(self) -> None:
        """Clear all cache entries."""
        async with self._lock:
            self._cache.clear()
            self._access_order.clear()
    
    async def cleanup_expired(self) -> int:
        """Remove all expired entries, returns count removed."""
        async with self._lock:
            expired_keys = [
                key for key, entry in self._cache.items()
                if entry.is_expired()
            ]
            for key in expired_keys:
                del self._cache[key]
                if key in self._access_order:
                    self._access_order.remove(key)
            return len(expired_keys)
    
    def stats(self) -> dict:
        """Get cache statistics."""
        total = self._hits + self._misses
        hit_rate = self._hits / total if total > 0 else 0
        return {
            "size": len(self._cache),
            "max_size": self._max_size,
            "hits": self._hits,
            "misses": self._misses,
            "hit_rate": round(hit_rate, 4),
        }


def generate_cache_key(*args, **kwargs) -> str:
    """Generate a deterministic cache key from arguments."""
    key_data = json.dumps({"args": args, "kwargs": kwargs}, sort_keys=True, default=str)
    return hashlib.sha256(key_data.encode()).hexdigest()[:32]


def cached(
    ttl: int = 3600,
    key_prefix: str = "",
    cache_instance: Optional[MemoryCache] = None
):
    """
    Decorator for caching async function results.
    
    Usage:
        @cached(ttl=1800, key_prefix="quiz")
        async def generate_quiz(concepts: list, count: int):
            ...
    """
    def decorator(func: Callable):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Use global cache if none provided
            cache = cache_instance or ai_response_cache
            
            # Generate cache key
            key = f"{key_prefix}:{func.__name__}:{generate_cache_key(*args, **kwargs)}"
            
            # Check cache
            cached_value = await cache.get(key)
            if cached_value is not None:
                logger.debug(f"Cache hit for {key}")
                return cached_value
            
            # Execute function and cache result
            result = await func(*args, **kwargs)
            await cache.set(key, result, ttl)
            logger.debug(f"Cached result for {key}")
            
            return result
        
        return wrapper
    return decorator


# ─── Specialized Caches ──────────────────────────────────────

# AI Response Cache (quiz generation, concept extraction)
# Longer TTL since AI responses are expensive
ai_response_cache = MemoryCache(max_size=500, default_ttl=7200)  # 2 hours

# Graph Analytics Cache (confidence scores, weak detection)
# Medium TTL since data changes with user activity
analytics_cache = MemoryCache(max_size=200, default_ttl=300)  # 5 minutes

# API Response Cache (frequently accessed endpoints)
# Short TTL to keep data fresh
api_cache = MemoryCache(max_size=1000, default_ttl=60)  # 1 minute


# ─── Cache Manager ───────────────────────────────────────────

class CacheManager:
    """Centralized cache management."""
    
    def __init__(self):
        self.caches = {
            "ai_responses": ai_response_cache,
            "analytics": analytics_cache,
            "api": api_cache,
        }
    
    async def get_all_stats(self) -> dict:
        """Get statistics for all caches."""
        return {name: cache.stats() for name, cache in self.caches.items()}
    
    async def clear_all(self) -> None:
        """Clear all caches."""
        for cache in self.caches.values():
            await cache.clear()
    
    async def cleanup_all(self) -> dict:
        """Cleanup expired entries in all caches."""
        return {
            name: await cache.cleanup_expired()
            for name, cache in self.caches.items()
        }


cache_manager = CacheManager()
