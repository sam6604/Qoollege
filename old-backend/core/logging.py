"""
Logging configuration for structured logging with structlog.
"""

import logging
import sys
from typing import Any, Dict

import structlog
from structlog.types import Processor

from app.core.config import settings


class CompactConsoleRenderer:
    """Custom console renderer with compact formatting."""
    
    def __init__(self, colors: bool = True, pad_event: int = 30):
        self.colors = colors
        self.pad_event = pad_event
        self._level_to_color = {
            "critical": "\033[1;31m",  # Bold red
            "exception": "\033[1;31m",  # Bold red  
            "error": "\033[31m",       # Red
            "warn": "\033[33m",        # Yellow
            "warning": "\033[33m",     # Yellow
            "info": "\033[32m",        # Green
            "debug": "\033[36m",       # Cyan
            "notset": "\033[37m",      # White
        }
        self._reset = "\033[0m"
        
    def __call__(self, _, __, event_dict):
        timestamp = event_dict.pop("timestamp", "")
        level = event_dict.pop("level", "info")
        logger_name = event_dict.pop("logger", "")
        event = event_dict.pop("event", "")
        
        # Format timestamp
        ts_color = "\033[2m" if self.colors else ""  # Dim
        reset = self._reset if self.colors else ""
        
        # Format level with compact brackets - no extra spaces
        level_color = self._level_to_color.get(level, "") if self.colors else ""
        level_text = f"{level_color}[{level}]{reset}"
        
        # Format logger name
        logger_color = "\033[1;34m" if self.colors else ""  # Bold blue  
        logger_text = f"{logger_color}[{logger_name}]{reset}" if logger_name else ""
        
        # Pad event for alignment
        event_padded = event.ljust(self.pad_event)
        
        # Build the log line - compact format
        line = f"{ts_color}{timestamp}{reset} {level_text} {event_padded}"
        if logger_text:
            line += f" {logger_text}"
        
        # Add remaining fields
        if event_dict:
            field_color = "\033[36m" if self.colors else ""  # Cyan
            value_color = "\033[35m" if self.colors else ""  # Magenta
            
            for key, value in event_dict.items():
                line += f" {field_color}{key}={value_color}{value}{reset}"
        
        return line


class StandardLogFormatter(logging.Formatter):
    """Simple formatter for standard logging to avoid duplicate formatting."""
    
    def __init__(self, colors: bool = True):
        super().__init__()
        self.colors = colors
        self._level_to_color = {
            "CRITICAL": "\033[1;31m",  # Bold red
            "ERROR": "\033[31m",       # Red
            "WARNING": "\033[33m",     # Yellow
            "INFO": "\033[32m",        # Green
            "DEBUG": "\033[36m",       # Cyan
        }
        self._reset = "\033[0m"
    
    def format(self, record):
        # Get level color
        level_color = self._level_to_color.get(record.levelname, "") if self.colors else ""
        reset = self._reset if self.colors else ""
        
        # Format timestamp with proper microseconds
        ts_color = "\033[2m" if self.colors else ""
        from datetime import datetime
        dt = datetime.fromtimestamp(record.created)
        timestamp = dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
        
        # Format logger name (use module name after last dot)
        logger_parts = record.name.split('.')
        logger_name = logger_parts[-1] if logger_parts else record.name
        logger_color = "\033[1;34m" if self.colors else ""
        
        # Build message
        message = record.getMessage()
        
        # Build compact line
        level_text = f"{level_color}[{record.levelname.lower()}]{reset}"
        logger_text = f"{logger_color}[{logger_name}]{reset}"
        
        return f"{ts_color}{timestamp}{reset} {level_text} {message.ljust(30)} {logger_text}"


def configure_logging() -> None:
    """Configure structured logging with structlog."""
    
    # First, configure the standard library logging to use structlog
    timestamper = structlog.processors.TimeStamper(fmt="ISO")
    
    if settings.ENVIRONMENT == "local":        
        structlog.configure(
            processors=[
                structlog.stdlib.filter_by_level,
                structlog.stdlib.add_logger_name,
                structlog.stdlib.add_log_level,
                structlog.stdlib.PositionalArgumentsFormatter(),
                timestamper,
                structlog.processors.StackInfoRenderer(),
                structlog.processors.format_exc_info,
                structlog.processors.UnicodeDecoder(),
                structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
            ],
            context_class=dict,
            logger_factory=structlog.stdlib.LoggerFactory(),
            wrapper_class=structlog.stdlib.BoundLogger,
            cache_logger_on_first_use=True,
        )
    else:
        # JSON output for production
        structlog.configure(
            processors=[
                structlog.stdlib.filter_by_level,
                structlog.stdlib.add_logger_name,
                structlog.stdlib.add_log_level,
                structlog.stdlib.PositionalArgumentsFormatter(),
                timestamper,
                structlog.processors.StackInfoRenderer(),
                structlog.processors.format_exc_info,
                structlog.processors.UnicodeDecoder(),
                structlog.processors.JSONRenderer()
            ],
            context_class=dict,
            logger_factory=structlog.stdlib.LoggerFactory(),
            wrapper_class=structlog.stdlib.BoundLogger,
            cache_logger_on_first_use=True,
        )
    
    # Configure the handler for standard library logging
    handler = logging.StreamHandler(sys.stdout)
    if settings.ENVIRONMENT == "local":
        # Use ProcessorFormatter to properly handle both structlog and standard logging
        handler.setFormatter(structlog.stdlib.ProcessorFormatter(
            processor=CompactConsoleRenderer(colors=True, pad_event=30),
        ))
    else:
        handler.setFormatter(structlog.stdlib.ProcessorFormatter(
            processor=structlog.processors.JSONRenderer(),
        ))
    
    # Configure root logger - clear existing handlers first
    root_logger = logging.getLogger()
    
    # Remove any existing handlers to avoid duplication
    for existing_handler in root_logger.handlers[:]:
        root_logger.removeHandler(existing_handler)
    
    # Add our handler
    root_logger.addHandler(handler)
    root_logger.setLevel(logging.INFO)
    
    # Disable or reduce noise from third-party libraries
    logging.getLogger("uvicorn").setLevel(logging.WARNING)
    logging.getLogger("uvicorn.error").setLevel(logging.WARNING)  
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("fastapi").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("asyncio").setLevel(logging.WARNING)
    
    # Reduce noise from app modules that use standard logging
    logging.getLogger("app.support.vectorized_operations").setLevel(logging.ERROR)
    logging.getLogger("app.support").setLevel(logging.ERROR)
    
    # Keep our important application logs at INFO level
    logging.getLogger("app").setLevel(logging.INFO)
    logging.getLogger("middleware").setLevel(logging.INFO)


def configure_uvicorn_logging():
    """Configure uvicorn logging to reduce noise."""
    # Disable uvicorn's default logging
    uvicorn_logger = logging.getLogger("uvicorn")
    uvicorn_logger.setLevel(logging.WARNING)
    
    # Remove all handlers from uvicorn loggers to prevent duplicate output
    for logger_name in ["uvicorn", "uvicorn.error", "uvicorn.access"]:
        logger = logging.getLogger(logger_name)
        logger.handlers.clear()
        logger.propagate = False


def get_logger(name: str = None) -> structlog.BoundLogger:
    """Get a structured logger instance."""
    if name:
        return structlog.get_logger(name)
    return structlog.get_logger()