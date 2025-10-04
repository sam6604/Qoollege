# Middleware Documentation: LoggingMiddleware, RateLimitMiddleware, and ErrorHandlingMiddleware

This document provides a comprehensive overview of three middleware implementations from the Configuration Service that can be used as reference for implementing similar functionality in other projects.

## 1. LoggingMiddleware

### Purpose
Provides structured logging for all HTTP requests with request tracking and performance monitoring.

### Location
`app/core/middleware.py:68-124`

### Key Features
- **Request ID Generation**: Creates unique UUID for each request for tracing
- **Structured Logging**: Uses `structlog` for consistent log formatting
- **Performance Monitoring**: Tracks request duration
- **Error Logging**: Captures and logs exceptions with full stack traces
- **Response Headers**: Adds `x-request-id` header to responses

### Implementation Details

#### Dependencies
```python
import time
import uuid
import structlog
```

#### Core Functionality
1. **Request Start Logging**: Logs method, path, query string, and request ID
2. **Response Logging**: Logs status code, duration, and request ID
3. **Error Handling**: Catches exceptions and logs with error details
4. **Header Injection**: Adds request ID to response headers for client tracking

#### Key Configuration
- Uses `structlog.get_logger()` for structured logging
- No external configuration dependencies

#### Implementation Pattern
```python
class LoggingMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
            
        request_id = str(uuid.uuid4())
        start_time = time.time()
        
        # Log request start
        logger.info("Request started", request_id=request_id, ...)
        
        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                duration = time.time() - start_time
                logger.info("Request completed", ...)
                # Add request ID header
                
        try:
            await self.app(scope, receive, send_wrapper)
        except Exception as exc:
            # Log error with full context
            logger.error("Request failed", ...)
            raise
```

### Benefits
- Request tracing across distributed systems
- Performance monitoring
- Error debugging capabilities
- Consistent log format

## 2. RateLimitMiddleware

### Purpose
Implements basic rate limiting to protect against abuse and ensure fair resource usage.

### Location
`app/core/middleware.py:126-173`

### Key Features
- **IP-based Rate Limiting**: Tracks requests per client IP
- **Time Window Management**: Uses sliding window approach
- **Configurable Limits**: Settings-based request limits and windows
- **Endpoint Exclusions**: Skips rate limiting for health checks and docs
- **Structured Error Responses**: Returns consistent 429 responses

### Implementation Details

#### Dependencies
```python
import time
from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
```

#### Configuration Settings
- `rate_limit_requests`: Maximum requests per window (default: 100)
- `rate_limit_window`: Time window in seconds (default: 60)

#### Core Functionality
1. **Request Counting**: Tracks requests per IP in memory
2. **Window Management**: Resets counters after time window expires
3. **Limit Enforcement**: Returns 429 when limit exceeded
4. **Exemption Handling**: Bypasses rate limiting for specific endpoints

#### Implementation Pattern
```python
class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app):
        super().__init__(app)
        self.request_counts = {}
        self.window_start = time.time()

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Skip exempted endpoints
        if request.url.path in ["/health", "/docs", ...]:
            return await call_next(request)
        
        client_ip = request.client.host
        
        # Reset window if expired
        current_time = time.time()
        if current_time - self.window_start > settings.rate_limit_window:
            self.request_counts.clear()
            self.window_start = current_time
        
        # Check and update rate limit
        if client_ip in self.request_counts:
            if self.request_counts[client_ip] >= settings.rate_limit_requests:
                return JSONResponse(status_code=429, ...)
            self.request_counts[client_ip] += 1
        else:
            self.request_counts[client_ip] = 1
        
        return await call_next(request)
```

### Limitations & Considerations
- **Memory-based Storage**: Uses in-memory dict (not suitable for multi-instance deployments)
- **No Persistence**: Counters reset on service restart
- **Basic Algorithm**: Simple fixed window, not sliding window
- **Scalability**: Comment suggests Redis replacement for production

### Production Improvements
- Replace in-memory storage with Redis
- Implement distributed rate limiting
- Add more sophisticated algorithms (sliding window, token bucket)
- Configure per-endpoint rate limits

## 3. ErrorHandlingMiddleware

### Purpose
Provides global exception handling with consistent error responses and comprehensive logging.

### Location
`app/core/middleware.py:175-218`

### Key Features
- **Global Exception Catching**: Handles all unhandled exceptions
- **Environment-aware Responses**: Different error details for debug vs production
- **Structured Error Logging**: Comprehensive error context logging
- **HTTP Exception Passthrough**: Preserves FastAPI's HTTP exception handling
- **Consistent Error Format**: Standardized error response structure

### Implementation Details

#### Dependencies
```python
from fastapi import Request, Response, HTTPException
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
```

#### Configuration Dependencies
- `settings.debug`: Controls error detail level in responses

#### Core Functionality
1. **Exception Interception**: Catches all unhandled exceptions
2. **HTTP Exception Handling**: Allows FastAPI's HTTPException to pass through
3. **Error Logging**: Logs with request context and stack traces
4. **Response Generation**: Creates consistent error responses
5. **Debug Mode Support**: Includes error details when debugging

#### Implementation Pattern
```python
class ErrorHandlingMiddleware(BaseHTTPMiddleware):
    def __init__(self, app):
        super().__init__(app)

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        try:
            return await call_next(request)
            
        except HTTPException:
            # Re-raise HTTP exceptions (handled by FastAPI)
            raise
            
        except Exception as exc:
            # Log with full context
            logger.error(
                "Unhandled exception",
                error=str(exc),
                path=request.url.path,
                method=request.method,
                exc_info=True,
            )
            
            # Environment-specific response
            if settings.debug:
                return JSONResponse(
                    status_code=500,
                    content={
                        "error": "internal_server_error",
                        "message": str(exc),
                        "type": type(exc).__name__
                    }
                )
            else:
                return JSONResponse(
                    status_code=500,
                    content={
                        "error": "internal_server_error",
                        "message": "An unexpected error occurred"
                    }
                )
```

### Error Response Format

#### Debug Mode
```json
{
    "error": "internal_server_error",
    "message": "Detailed error message",
    "type": "ExceptionClassName"
}
```

#### Production Mode
```json
{
    "error": "internal_server_error",
    "message": "An unexpected error occurred"
}
```

### Benefits
- **Security**: Prevents sensitive error details from leaking in production
- **Debugging**: Provides detailed error information in development
- **Monitoring**: Comprehensive error logging for observability
- **Consistency**: Standardized error response format
- **Graceful Degradation**: Converts crashes to proper HTTP responses

## Implementation Guide for Other Projects

### 1. Dependencies Setup
```python
# Required packages
pip install structlog fastapi starlette pydantic-settings

# Import statements
import time
import uuid
from typing import Callable
import structlog
from fastapi import Request, Response, HTTPException
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
```

### 2. Configuration Settings
```python
class Settings(BaseSettings):
    # Rate limiting
    rate_limit_requests: int = Field(default=100)
    rate_limit_window: int = Field(default=60)
    
    # Error handling
    debug: bool = Field(default=False)
    
    # Logging
    log_level: str = Field(default="INFO")
    log_format: str = Field(default="json")
```

### 3. Middleware Registration Order
The middleware should be registered in this order (last registered = first executed):

```python
app.add_middleware(ErrorHandlingMiddleware)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(LoggingMiddleware)
```

### 4. Production Considerations

#### For LoggingMiddleware
- Configure structured logging with proper log levels
- Consider log aggregation (ELK stack, etc.)
- Add correlation ID propagation for microservices

#### For RateLimitMiddleware
- Replace in-memory storage with Redis for scalability
- Implement more sophisticated rate limiting algorithms
- Add rate limit headers (X-RateLimit-Limit, X-RateLimit-Remaining)
- Consider user-based instead of IP-based limiting for authenticated endpoints

#### For ErrorHandlingMiddleware
- Integrate with error monitoring services (Sentry, etc.)
- Add error categorization and alerting
- Consider PII scrubbing in error logs
- Implement circuit breaker pattern for upstream service errors

### 5. Testing Considerations
- Test rate limiting with concurrent requests
- Verify error handling for various exception types
- Check logging output format and content
- Test middleware order and interaction
- Validate security headers and error information leakage

This documentation provides a solid foundation for implementing similar middleware functionality in other projects while highlighting areas for production improvements.