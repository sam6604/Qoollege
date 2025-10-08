"""
Middleware implementations for request logging, rate limiting, and error handling.
Based on the Configuration Service middleware documentation.
"""

import time
import uuid
from typing import Callable

from fastapi import Request, Response, HTTPException
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger("middleware")


class LoggingMiddleware:
    """
    Provides structured logging for all HTTP requests with request tracking and performance monitoring.
    
    Features:
    - Request ID generation for tracing
    - Structured logging with consistent format
    - Performance monitoring with request duration
    - Error logging with full stack traces
    - Response headers with request ID
    """
    
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
            
        # Generate unique request ID
        request_id = str(uuid.uuid4())
        start_time = time.time()
        
        # Extract request information
        method = scope["method"]
        path = scope["path"]
        query_string = scope.get("query_string", b"").decode("utf-8")
        client_ip = None
        
        # Get client IP from headers or connection info
        for header_name, header_value in scope.get("headers", []):
            if header_name == b"x-forwarded-for":
                client_ip = header_value.decode("utf-8").split(",")[0].strip()
                break
            elif header_name == b"x-real-ip":
                client_ip = header_value.decode("utf-8")
                break
        
        if not client_ip and "client" in scope:
            client_ip = scope["client"][0] if scope["client"] else "unknown"
        
        # Log request start
        logger.info(
            "Request started",
            request_id=request_id,
            method=method,
            path=path,
            query_string=query_string,
            client_ip=client_ip,
        )
        
        # Wrapper to capture response information
        response_logged = False
        
        async def send_wrapper(message):
            nonlocal response_logged
            
            if message["type"] == "http.response.start" and not response_logged:
                duration = time.time() - start_time
                status_code = message["status"]
                
                # Add request ID header
                headers = list(message.get("headers", []))
                headers.append([b"x-request-id", request_id.encode("utf-8")])
                message["headers"] = headers
                
                # Log response
                logger.info(
                    "Request completed",
                    request_id=request_id,
                    method=method,
                    path=path,
                    status_code=status_code,
                    duration_ms=round(duration * 1000, 2),
                    client_ip=client_ip,
                )
                response_logged = True
                
            await send(message)
        
        try:
            await self.app(scope, receive, send_wrapper)
        except Exception as exc:
            if not response_logged:
                duration = time.time() - start_time
                logger.error(
                    "Request failed",
                    request_id=request_id,
                    method=method,
                    path=path,
                    error=str(exc),
                    error_type=type(exc).__name__,
                    duration_ms=round(duration * 1000, 2),
                    client_ip=client_ip,
                    exc_info=True,
                )
            raise


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Implements basic rate limiting to protect against abuse and ensure fair resource usage.
    
    Features:
    - IP-based rate limiting
    - Time window management with sliding window approach
    - Configurable limits via settings
    - Endpoint exclusions for health checks and docs
    - Structured error responses
    """
    
    def __init__(self, app):
        super().__init__(app)
        self.request_counts = {}
        self.window_start = time.time()
        # Exempted endpoints that don't count towards rate limits
        self.exempted_paths = {
            "/health",
            "/docs",
            "/openapi.json",
            "/redoc",
            "/favicon.ico",
        }

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Skip rate limiting for exempted endpoints
        if request.url.path in self.exempted_paths:
            return await call_next(request)
        
        # Get client IP
        client_ip = self._get_client_ip(request)
        
        # Reset window if expired
        current_time = time.time()
        if current_time - self.window_start > settings.rate_limit_window:
            self.request_counts.clear()
            self.window_start = current_time
        
        # Check and update rate limit
        current_count = self.request_counts.get(client_ip, 0)
        
        if current_count >= settings.rate_limit_requests:
            logger.warning(
                "Rate limit exceeded",
                client_ip=client_ip,
                current_count=current_count,
                limit=settings.rate_limit_requests,
                window_seconds=settings.rate_limit_window,
                path=request.url.path,
                method=request.method,
            )
            return JSONResponse(
                status_code=429,
                content={
                    "error": "rate_limit_exceeded",
                    "message": "Too many requests. Please try again later.",
                    "retry_after": int(settings.rate_limit_window - (current_time - self.window_start)),
                },
                headers={
                    "Retry-After": str(int(settings.rate_limit_window - (current_time - self.window_start))),
                    "X-RateLimit-Limit": str(settings.rate_limit_requests),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(int(self.window_start + settings.rate_limit_window)),
                }
            )
        
        # Increment request count
        self.request_counts[client_ip] = current_count + 1
        
        # Add rate limit headers to response
        response = await call_next(request)
        
        # Add rate limit headers
        remaining = max(0, settings.rate_limit_requests - self.request_counts[client_ip])
        response.headers["X-RateLimit-Limit"] = str(settings.rate_limit_requests)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        response.headers["X-RateLimit-Reset"] = str(int(self.window_start + settings.rate_limit_window))
        
        return response
    
    def _get_client_ip(self, request: Request) -> str:
        """Extract client IP address from request headers or connection info."""
        # Check forwarded headers first
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip
        
        # Fall back to direct connection IP
        if request.client and request.client.host:
            return request.client.host
        
        return "unknown"


class ErrorHandlingMiddleware(BaseHTTPMiddleware):
    """
    Provides global exception handling with consistent error responses and comprehensive logging.
    
    Features:
    - Global exception catching for all unhandled exceptions
    - Environment-aware responses (detailed in debug, generic in production)
    - Structured error logging with full context
    - HTTP exception passthrough (preserves FastAPI's handling)
    - Consistent error response format
    """
    
    def __init__(self, app):
        super().__init__(app)

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        try:
            return await call_next(request)
            
        except HTTPException:
            # Re-raise HTTP exceptions to let FastAPI handle them
            raise
            
        except Exception as exc:
            # Log the error with full context
            logger.error(
                "Unhandled exception",
                error=str(exc),
                error_type=type(exc).__name__,
                path=request.url.path,
                method=request.method,
                query_params=dict(request.query_params),
                client_ip=self._get_client_ip(request),
                user_agent=request.headers.get("user-agent"),
                exc_info=True,
            )
            
            # Return appropriate response based on environment
            if settings.ENVIRONMENT == "local" or getattr(settings, 'debug', False):
                # Include detailed error information in development
                return JSONResponse(
                    status_code=500,
                    content={
                        "error": "internal_server_error",
                        "message": str(exc),
                        "type": type(exc).__name__,
                        "path": request.url.path,
                    }
                )
            else:
                # Generic error message in production
                return JSONResponse(
                    status_code=500,
                    content={
                        "error": "internal_server_error",
                        "message": "An unexpected error occurred. Please try again later.",
                    }
                )
    
    def _get_client_ip(self, request: Request) -> str:
        """Extract client IP address from request headers or connection info."""
        # Check forwarded headers first
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip
        
        # Fall back to direct connection IP
        if request.client and request.client.host:
            return request.client.host
        
        return "unknown"