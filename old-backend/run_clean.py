#!/usr/bin/env python3
"""
Clean startup script for the application without verbose uvicorn output.
"""

import uvicorn

if __name__ == "__main__":
    # Run with minimal logging output
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0", 
        port=8000,
        reload=True,
        log_level="warning",  # Suppress uvicorn info logs
        access_log=False,     # Disable access logs (we have middleware)
        use_colors=True,
        log_config=None,      # Don't use uvicorn's logging config
    )