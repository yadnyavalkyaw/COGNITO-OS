"""
Security Middleware for COGNITO OS.

Provides:
  - Rate limiting (token bucket algorithm)
  - Input sanitization
  - Security headers
  - Request validation
"""

import time
import re
import html
import logging
from typing import Optional, Callable
from collections import defaultdict
from datetime import datetime, timedelta
import asyncio

from fastapi import Request, Response, HTTPException, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger(__name__)


# ─── Rate Limiting ───────────────────────────────────────────

class TokenBucket:
    """Token bucket rate limiter per client."""
    
    def __init__(self, capacity: int, refill_rate: float):
        """
        Args:
            capacity: Maximum tokens in bucket
            refill_rate: Tokens added per second
        """
        self.capacity = capacity
        self.refill_rate = refill_rate
        self.tokens = capacity
        self.last_refill = time.time()
    
    def consume(self, tokens: int = 1) -> bool:
        """Try to consume tokens. Returns True if successful."""
        self._refill()
        if self.tokens >= tokens:
            self.tokens -= tokens
            return True
        return False
    
    def _refill(self):
        """Refill tokens based on elapsed time."""
        now = time.time()
        elapsed = now - self.last_refill
        refill_amount = elapsed * self.refill_rate
        self.tokens = min(self.capacity, self.tokens + refill_amount)
        self.last_refill = now
    
    def time_until_available(self, tokens: int = 1) -> float:
        """Seconds until tokens will be available."""
        self._refill()
        if self.tokens >= tokens:
            return 0
        needed = tokens - self.tokens
        return needed / self.refill_rate


class RateLimiter:
    """
    Distributed-ready rate limiter with multiple tiers.
    
    Tiers:
      - Global: Overall API rate limit
      - User: Per-user rate limit
      - Endpoint: Per-endpoint rate limit
    """
    
    def __init__(self):
        self._buckets: dict[str, TokenBucket] = {}
        self._lock = asyncio.Lock()
        
        # Rate limit configurations (requests per minute)
        self.limits = {
            "global": {"capacity": 1000, "refill_rate": 16.67},  # 1000/min
            "user": {"capacity": 100, "refill_rate": 1.67},       # 100/min per user
            "auth": {"capacity": 10, "refill_rate": 0.17},        # 10/min for auth endpoints
            "ai": {"capacity": 30, "refill_rate": 0.5},           # 30/min for AI endpoints
            "ingest": {"capacity": 20, "refill_rate": 0.33},      # 20/min for ingestion
        }
    
    def _get_bucket(self, key: str, tier: str) -> TokenBucket:
        """Get or create a token bucket for a key."""
        bucket_key = f"{tier}:{key}"
        if bucket_key not in self._buckets:
            config = self.limits.get(tier, self.limits["user"])
            self._buckets[bucket_key] = TokenBucket(
                capacity=config["capacity"],
                refill_rate=config["refill_rate"]
            )
        return self._buckets[bucket_key]
    
    async def check_rate_limit(
        self,
        client_id: str,
        endpoint: str,
        tier: str = "user"
    ) -> tuple[bool, dict]:
        """
        Check if request is within rate limits.
        
        Returns:
            (allowed, metadata) where metadata includes remaining tokens, reset time, etc.
        """
        async with self._lock:
            bucket = self._get_bucket(client_id, tier)
            allowed = bucket.consume()
            
            return allowed, {
                "remaining": int(bucket.tokens),
                "limit": bucket.capacity,
                "reset": bucket.time_until_available() if not allowed else 0,
                "tier": tier,
            }
    
    async def cleanup_old_buckets(self, max_age_seconds: int = 3600):
        """Remove buckets that haven't been used recently."""
        async with self._lock:
            now = time.time()
            stale_keys = [
                key for key, bucket in self._buckets.items()
                if now - bucket.last_refill > max_age_seconds
            ]
            for key in stale_keys:
                del self._buckets[key]
            return len(stale_keys)


rate_limiter = RateLimiter()


class RateLimitMiddleware(BaseHTTPMiddleware):
    """FastAPI middleware for rate limiting."""
    
    def __init__(self, app, limiter: RateLimiter = rate_limiter):
        super().__init__(app)
        self.limiter = limiter
        
        # Endpoint tier mapping
        self.endpoint_tiers = {
            "/api/auth/": "auth",
            "/api/quiz/generate": "ai",
            "/api/ingest/": "ingest",
            "/api/concepts/search": "ai",
        }
    
    def _get_tier(self, path: str) -> str:
        """Determine rate limit tier for endpoint."""
        for prefix, tier in self.endpoint_tiers.items():
            if path.startswith(prefix):
                return tier
        return "user"
    
    def _get_client_id(self, request: Request) -> str:
        """Extract client identifier from request."""
        # Try to get user ID from token (if authenticated)
        auth_header = request.headers.get("authorization", "")
        if auth_header.startswith("Bearer "):
            # Use token hash as identifier (don't expose full token)
            import hashlib
            token_hash = hashlib.sha256(auth_header.encode()).hexdigest()[:16]
            return f"user:{token_hash}"
        
        # Fall back to IP address
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return f"ip:{forwarded.split(',')[0].strip()}"
        
        client_host = request.client.host if request.client else "unknown"
        return f"ip:{client_host}"
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Skip rate limiting for health checks
        if request.url.path == "/api/health":
            return await call_next(request)
        
        client_id = self._get_client_id(request)
        tier = self._get_tier(request.url.path)
        
        allowed, metadata = await self.limiter.check_rate_limit(
            client_id, request.url.path, tier
        )
        
        if not allowed:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "detail": "Rate limit exceeded",
                    "retry_after": metadata["reset"],
                },
                headers={
                    "X-RateLimit-Limit": str(metadata["limit"]),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(int(metadata["reset"])),
                    "Retry-After": str(int(metadata["reset"]) + 1),
                },
            )
        
        response = await call_next(request)
        
        # Add rate limit headers to response
        response.headers["X-RateLimit-Limit"] = str(metadata["limit"])
        response.headers["X-RateLimit-Remaining"] = str(metadata["remaining"])
        
        return response


# ─── Input Sanitization ──────────────────────────────────────

class InputSanitizer:
    """Sanitizes user input to prevent XSS, injection attacks."""
    
    # Patterns for dangerous content
    SCRIPT_PATTERN = re.compile(r'<script[^>]*>.*?</script>', re.IGNORECASE | re.DOTALL)
    EVENT_PATTERN = re.compile(r'\bon\w+\s*=', re.IGNORECASE)
    SQL_PATTERN = re.compile(
        r"(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALTER|CREATE|EXEC)\b)",
        re.IGNORECASE
    )
    
    @classmethod
    def sanitize_string(cls, value: str, allow_html: bool = False) -> str:
        """Sanitize a string value."""
        if not isinstance(value, str):
            return value
        
        # Remove null bytes
        value = value.replace('\x00', '')
        
        if not allow_html:
            # Escape HTML entities
            value = html.escape(value)
        else:
            # Remove script tags and event handlers
            value = cls.SCRIPT_PATTERN.sub('', value)
            value = cls.EVENT_PATTERN.sub('', value)
        
        # Trim excessive whitespace
        value = ' '.join(value.split())
        
        return value
    
    @classmethod
    def sanitize_dict(cls, data: dict, allow_html_fields: set = None) -> dict:
        """Recursively sanitize dictionary values."""
        allow_html_fields = allow_html_fields or set()
        sanitized = {}
        
        for key, value in data.items():
            if isinstance(value, str):
                allow_html = key in allow_html_fields
                sanitized[key] = cls.sanitize_string(value, allow_html)
            elif isinstance(value, dict):
                sanitized[key] = cls.sanitize_dict(value, allow_html_fields)
            elif isinstance(value, list):
                sanitized[key] = [
                    cls.sanitize_dict(v, allow_html_fields) if isinstance(v, dict)
                    else cls.sanitize_string(v) if isinstance(v, str)
                    else v
                    for v in value
                ]
            else:
                sanitized[key] = value
        
        return sanitized
    
    @classmethod
    def validate_email(cls, email: str) -> bool:
        """Validate email format."""
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        return bool(re.match(pattern, email))
    
    @classmethod
    def validate_url(cls, url: str) -> bool:
        """Validate URL format."""
        pattern = r'^https?://[^\s<>"{}|\\^`\[\]]+$'
        return bool(re.match(pattern, url))
    
    @classmethod
    def check_sql_injection(cls, value: str) -> bool:
        """Check for potential SQL injection patterns."""
        return bool(cls.SQL_PATTERN.search(value))


sanitizer = InputSanitizer()


# ─── Security Headers Middleware ─────────────────────────────

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Add security headers to all responses."""
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        response = await call_next(request)
        
        # Security headers
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        
        # Content Security Policy (adjust for your frontend)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: https:; "
            "font-src 'self' data:; "
            "connect-src 'self' https://generativelanguage.googleapis.com;"
        )
        
        # HSTS (only in production with HTTPS)
        # response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        
        return response


# ─── Request Validation Middleware ───────────────────────────

class RequestValidationMiddleware(BaseHTTPMiddleware):
    """Validate and sanitize incoming requests."""
    
    MAX_BODY_SIZE = 10 * 1024 * 1024  # 10MB
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Check content length
        content_length = request.headers.get("content-length")
        if content_length and int(content_length) > self.MAX_BODY_SIZE:
            return JSONResponse(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                content={"detail": "Request body too large"},
            )
        
        # Validate content type for POST/PUT/PATCH
        if request.method in ("POST", "PUT", "PATCH"):
            content_type = request.headers.get("content-type", "")
            
            # Allow JSON and form data
            allowed_types = [
                "application/json",
                "multipart/form-data",
                "application/x-www-form-urlencoded",
            ]
            
            if not any(ct in content_type for ct in allowed_types):
                # Still allow empty content type for simple requests
                if content_type and content_type not in allowed_types:
                    logger.warning(f"Unusual content type: {content_type}")
        
        return await call_next(request)
