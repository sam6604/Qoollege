import sentry_sdk
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.routing import APIRoute
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# Load environment variables before importing settings
load_dotenv()

# Configure logging before any other imports to suppress noisy loggers
import logging
logging.getLogger("app.support.vectorized_operations").setLevel(logging.ERROR)
logging.getLogger("app.support").setLevel(logging.ERROR)

from app.api.main import api_router
from app.core.config import settings
from app.core.logging import configure_logging, configure_uvicorn_logging
from app.core.middleware import (
    ErrorHandlingMiddleware,
    LoggingMiddleware,
    RateLimitMiddleware,
)

# Configure logging early
configure_logging()
configure_uvicorn_logging()


def custom_generate_unique_id(route: APIRoute) -> str:
    return f"{route.tags[0]}-{route.name}"


if settings.SENTRY_DSN and settings.ENVIRONMENT != "local":
    sentry_sdk.init(dsn=str(settings.SENTRY_DSN), enable_tracing=True)

app = FastAPI(
    swagger_ui_parameters={
        "docExpansion": "none",
        "operationsSorter": "method",
        "tagsSorter": "alpha",
        "displayRequestDuration": True,
        "filter": True,
        "persistAuthorization": True,
    }
)

# Set all CORS enabled origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "*",
        "https://qoollege-frontend.vercel.app",
    ],  # Allow requests from this origin
    allow_credentials=True,  # Allow cookies and other credentials
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all headers
)

# Add custom middleware in the correct order (last registered = first executed)
app.add_middleware(ErrorHandlingMiddleware)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(LoggingMiddleware)

# Add custom exception handler for validation errors
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    print(f"[DEBUG] ===== VALIDATION ERROR HANDLER TRIGGERED =====")
    print(f"[DEBUG] Request URL: {request.url}")
    print(f"[DEBUG] Request method: {request.method}")
    print(f"[DEBUG] Validation errors: {exc.errors()}")

    # Try to get the request body for debugging
    try:
        body = await request.body()
        print(f"[DEBUG] Request body: {body.decode('utf-8')}")
    except Exception as e:
        print(f"[DEBUG] Could not read request body: {e}")

    # Convert errors to JSON-serializable format
    try:
        serializable_errors = []
        for error in exc.errors():
            serializable_error = {}
            for key, value in error.items():
                if isinstance(value, bytes):
                    serializable_error[key] = value.decode('utf-8', errors='replace')
                else:
                    serializable_error[key] = value
            serializable_errors.append(serializable_error)

        print(f"[DEBUG] Serializable errors: {serializable_errors}")

        # Return the error in FastAPI's expected format
        return JSONResponse(
            status_code=422,
            content={"detail": serializable_errors}
        )
    except Exception as json_error:
        print(f"[DEBUG] Error serializing validation errors: {json_error}")
        # Fallback to simple error message
        return JSONResponse(
            status_code=422,
            content={"detail": [{"type": "validation_error", "msg": "Request validation failed"}]}
        )

app.include_router(api_router, prefix=settings.API_V1_STR)
