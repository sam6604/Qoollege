"""
Simple in-memory cache manager for the recommendation system.

This module provides lightweight caching without external dependencies like Redis.
Designed for Priority 3 performance optimizations.
"""

import time
import threading
import logging
from typing import Any, Dict, Optional, Callable
from dataclasses import dataclass
from functools import wraps
import hashlib
import json

from app.constants.scoring import CacheTTLConfig
from app.exceptions import CacheError

logger = logging.getLogger(__name__)


@dataclass
class CacheEntry:
    """Represents a cached item with metadata."""
    value: Any
    created_at: float
    access_count: int = 0
    last_accessed: float = None
    ttl: Optional[int] = None
    
    def __post_init__(self):
        if self.last_accessed is None:
            self.last_accessed = self.created_at
    
    def is_expired(self) -> bool:
        """Check if the cache entry has expired."""
        if self.ttl is None:
            return False
        return time.time() - self.created_at > self.ttl
    
    def access(self):
        """Record access to this cache entry."""
        self.access_count += 1
        self.last_accessed = time.time()


class SimpleCache:
    """
    Simple thread-safe in-memory cache with TTL and LRU-like eviction.
    
    Features:
    - Thread-safe operations
    - TTL (time-to-live) support
    - LRU-like eviction based on access patterns
    - Memory usage tracking
    - Cache hit/miss statistics
    """
    
    def __init__(self, max_size: int = CacheTTLConfig.UNIVERSITY_CACHE_SIZE, default_ttl: int = CacheTTLConfig.UNIVERSITY_CACHE, cleanup_interval: int = 300):
        """
        Initialize cache with configuration.
        
        Args:
            max_size: Maximum number of entries to cache
            default_ttl: Default time-to-live in seconds
            cleanup_interval: How often to run cleanup in seconds
        """
        self.max_size = max_size
        self.default_ttl = default_ttl
        self.cleanup_interval = cleanup_interval
        
        self._cache: Dict[str, CacheEntry] = {}
        self._lock = threading.RLock()
        self._stats = {
            'hits': 0,
            'misses': 0,
            'evictions': 0,
            'cleanups': 0
        }
        
        # Start cleanup thread
        self._cleanup_thread = threading.Thread(target=self._periodic_cleanup, daemon=True)
        self._cleanup_thread.start()
        
        logger.info(f"Initialized cache with max_size={max_size}, default_ttl={default_ttl}s")
    
    def get(self, key: str) -> Optional[Any]:
        """Get value from cache."""
        try:
            with self._lock:
                if key not in self._cache:
                    self._stats['misses'] += 1
                    return None
                
                entry = self._cache[key]
                
                # Check if expired
                if entry.is_expired():
                    del self._cache[key]
                    self._stats['misses'] += 1
                    return None
                
                # Record access and return value
                entry.access()
                self._stats['hits'] += 1
                return entry.value
        except Exception as e:
            logger.error(f"Error getting cache key '{key}': {e}")
            raise CacheError("get", key, e)
    
    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> None:
        """Set value in cache."""
        with self._lock:
            # Use default TTL if not specified
            actual_ttl = ttl if ttl is not None else self.default_ttl
            
            # Create cache entry
            entry = CacheEntry(
                value=value,
                created_at=time.time(),
                ttl=actual_ttl
            )
            
            # Check if we need to evict entries
            if len(self._cache) >= self.max_size:
                self._evict_lru()
            
            # Store entry
            self._cache[key] = entry
            logger.debug(f"Cached key '{key}' with TTL {actual_ttl}s")
    
    def delete(self, key: str) -> bool:
        """Delete key from cache."""
        with self._lock:
            if key in self._cache:
                del self._cache[key]
                return True
            return False
    
    def clear(self) -> None:
        """Clear all cache entries."""
        with self._lock:
            self._cache.clear()
            logger.info("Cache cleared")
    
    def get_stats(self) -> Dict[str, Any]:
        """Get cache statistics."""
        with self._lock:
            total_requests = self._stats['hits'] + self._stats['misses']
            hit_rate = (self._stats['hits'] / total_requests * 100) if total_requests > 0 else 0
            
            return {
                'entries': len(self._cache),
                'max_size': self.max_size,
                'hits': self._stats['hits'],
                'misses': self._stats['misses'],
                'hit_rate_percent': round(hit_rate, 2),
                'evictions': self._stats['evictions'],
                'cleanups': self._stats['cleanups']
            }
    
    def _evict_lru(self) -> None:
        """Evict least recently used entries."""
        if not self._cache:
            return
        
        # Find entries to evict (least recently accessed)
        entries_to_evict = sorted(
            self._cache.items(),
            key=lambda item: (item[1].last_accessed, item[1].access_count)
        )
        
        # Evict 10% of entries or at least 1
        num_to_evict = max(1, len(self._cache) // 10)
        
        for i in range(min(num_to_evict, len(entries_to_evict))):
            key_to_evict = entries_to_evict[i][0]
            del self._cache[key_to_evict]
            self._stats['evictions'] += 1
        
        logger.debug(f"Evicted {num_to_evict} LRU entries")
    
    def _periodic_cleanup(self) -> None:
        """Periodic cleanup of expired entries."""
        while True:
            time.sleep(self.cleanup_interval)
            try:
                self._cleanup_expired()
            except Exception as e:
                logger.error(f"Error during cache cleanup: {e}")
    
    def _cleanup_expired(self) -> None:
        """Remove expired entries from cache."""
        with self._lock:
            expired_keys = []
            current_time = time.time()
            
            for key, entry in self._cache.items():
                if entry.ttl is not None and (current_time - entry.created_at) > entry.ttl:
                    expired_keys.append(key)
            
            for key in expired_keys:
                del self._cache[key]
            
            if expired_keys:
                self._stats['cleanups'] += 1
                logger.debug(f"Cleaned up {len(expired_keys)} expired entries")


class CacheManager:
    """
    Manager for multiple cache instances with different configurations.
    
    Provides caches optimized for different data types and access patterns.
    """
    
    def __init__(self):
        """Initialize cache manager with different cache instances using constants."""
        try:
            # University data cache (long TTL, larger size)
            self.university_cache = SimpleCache(
                max_size=CacheTTLConfig.UNIVERSITY_CACHE_SIZE,
                default_ttl=CacheTTLConfig.UNIVERSITY_CACHE,
                cleanup_interval=600  # 10 minutes
            )
            
            # Programs cache (medium TTL, medium size)
            self.programs_cache = SimpleCache(
                max_size=CacheTTLConfig.PROGRAMS_CACHE_SIZE,
                default_ttl=CacheTTLConfig.PROGRAMS_CACHE,
                cleanup_interval=300  # 5 minutes
            )
            
            # Recommendation cache (short TTL, smaller size)
            self.recommendation_cache = SimpleCache(
                max_size=CacheTTLConfig.RECOMMENDATION_CACHE_SIZE,
                default_ttl=CacheTTLConfig.RECOMMENDATION_CACHE,
                cleanup_interval=60  # 1 minute
            )
            
            # Search criteria cache (very short TTL)
            self.search_cache = SimpleCache(
                max_size=CacheTTLConfig.SEARCH_CACHE_SIZE,
                default_ttl=CacheTTLConfig.SEARCH_CACHE,
                cleanup_interval=30  # 30 seconds
            )
            
        except Exception as e:
            logger.error(f"Error initializing cache manager: {e}")
            raise CacheError("initialization", original_error=e)
        
        logger.info("Cache manager initialized with multiple cache instances")
    
    def get_cache(self, cache_type: str) -> SimpleCache:
        """Get cache instance by type."""
        cache_map = {
            'university': self.university_cache,
            'programs': self.programs_cache,
            'recommendation': self.recommendation_cache,
            'search': self.search_cache
        }
        
        if cache_type not in cache_map:
            raise ValueError(f"Unknown cache type: {cache_type}")
        
        return cache_map[cache_type]
    
    def clear_all(self) -> None:
        """Clear all caches."""
        self.university_cache.clear()
        self.programs_cache.clear()
        self.recommendation_cache.clear()
        self.search_cache.clear()
        logger.info("All caches cleared")
    
    def get_all_stats(self) -> Dict[str, Dict[str, Any]]:
        """Get statistics for all caches."""
        return {
            'university': self.university_cache.get_stats(),
            'programs': self.programs_cache.get_stats(),
            'recommendation': self.recommendation_cache.get_stats(),
            'search': self.search_cache.get_stats()
        }


# Global cache manager instance
cache_manager = CacheManager()


def cached(cache_type: str, ttl: Optional[int] = None, key_func: Optional[Callable] = None):
    """
    Decorator for caching function results.
    
    Args:
        cache_type: Type of cache to use ('university', 'programs', 'recommendation', 'search')
        ttl: Optional TTL override
        key_func: Optional function to generate cache key from function arguments
    """
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            # Get cache instance
            cache = cache_manager.get_cache(cache_type)
            
            # Generate cache key
            if key_func:
                cache_key = key_func(*args, **kwargs)
            else:
                cache_key = _generate_cache_key(func.__name__, args, kwargs)
            
            # Try to get from cache
            cached_result = cache.get(cache_key)
            if cached_result is not None:
                logger.debug(f"Cache hit for {func.__name__}: {cache_key}")
                return cached_result
            
            # Execute function and cache result
            result = func(*args, **kwargs)
            cache.set(cache_key, result, ttl)
            logger.debug(f"Cache miss for {func.__name__}: {cache_key} - result cached")
            
            return result
        
        return wrapper
    return decorator


def _generate_cache_key(func_name: str, args: tuple, kwargs: dict) -> str:
    """Generate a cache key from function name and arguments."""
    # Create a deterministic key from function signature
    key_data = {
        'func': func_name,
        'args': args,
        'kwargs': sorted(kwargs.items()) if kwargs else {}
    }
    
    # Convert to JSON and hash for consistent key
    key_str = json.dumps(key_data, sort_keys=True, default=str)
    key_hash = hashlib.md5(key_str.encode()).hexdigest()
    
    return f"{func_name}:{key_hash}"


def invalidate_cache(cache_type: str, pattern: Optional[str] = None) -> int:
    """
    Invalidate cache entries.
    
    Args:
        cache_type: Type of cache to invalidate
        pattern: Optional pattern to match keys (simple prefix matching)
        
    Returns:
        Number of keys invalidated
    """
    cache = cache_manager.get_cache(cache_type)
    
    if pattern is None:
        # Clear entire cache
        cache.clear()
        return -1  # Unknown count
    
    # Pattern-based invalidation (simple prefix matching)
    with cache._lock:
        keys_to_delete = [
            key for key in cache._cache.keys()
            if key.startswith(pattern)
        ]
        
        for key in keys_to_delete:
            del cache._cache[key]
    
    logger.info(f"Invalidated {len(keys_to_delete)} keys with pattern '{pattern}' from {cache_type} cache")
    return len(keys_to_delete)


def get_cache_stats() -> Dict[str, Dict[str, Any]]:
    """Get statistics for all caches."""
    return cache_manager.get_all_stats()