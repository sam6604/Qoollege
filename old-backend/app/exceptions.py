"""
Custom exceptions for the recommendation system.

This module defines specific exception types for better error handling
and debugging throughout the recommendation system.
"""

from typing import Optional, Dict, Any


class RecommendationError(Exception):
    """Base exception for all recommendation system errors."""
    
    def __init__(self, message: str, details: Optional[Dict[str, Any]] = None):
        super().__init__(message)
        self.message = message
        self.details = details or {}


class ValidationError(RecommendationError):
    """Raised when input validation fails."""
    
    def __init__(self, field: str, value: Any, message: str):
        super().__init__(f"Validation failed for {field}: {message}")
        self.field = field
        self.value = value
        self.details = {"field": field, "value": value}


class DataNotFoundError(RecommendationError):
    """Raised when required data is missing."""
    
    def __init__(self, data_type: str, identifier: str = None):
        message = f"Required {data_type} not found"
        if identifier:
            message += f" (ID: {identifier})"
        super().__init__(message)
        self.data_type = data_type
        self.identifier = identifier
        self.details = {"data_type": data_type, "identifier": identifier}


class ExternalAPIError(RecommendationError):
    """Raised when external API calls fail."""
    
    def __init__(self, api_name: str, status_code: Optional[int] = None, response_text: str = ""):
        message = f"External API '{api_name}' failed"
        if status_code:
            message += f" with status {status_code}"
        super().__init__(message)
        self.api_name = api_name
        self.status_code = status_code
        self.response_text = response_text
        self.details = {
            "api_name": api_name,
            "status_code": status_code,
            "response_text": response_text
        }


class DatabaseError(RecommendationError):
    """Raised when database operations fail."""
    
    def __init__(self, operation: str, table: str = None, original_error: Exception = None):
        message = f"Database {operation} failed"
        if table:
            message += f" on table '{table}'"
        super().__init__(message)
        self.operation = operation
        self.table = table
        self.original_error = original_error
        self.details = {
            "operation": operation,
            "table": table,
            "original_error": str(original_error) if original_error else None
        }


class CacheError(RecommendationError):
    """Raised when cache operations fail."""
    
    def __init__(self, operation: str, cache_key: str = None, original_error: Exception = None):
        message = f"Cache {operation} failed"
        if cache_key:
            message += f" for key '{cache_key}'"
        super().__init__(message)
        self.operation = operation
        self.cache_key = cache_key
        self.original_error = original_error
        self.details = {
            "operation": operation,
            "cache_key": cache_key,
            "original_error": str(original_error) if original_error else None
        }


class ScoringError(RecommendationError):
    """Raised when scoring calculations fail."""
    
    def __init__(self, scoring_type: str, university_id: str = None, original_error: Exception = None):
        message = f"Scoring calculation failed for {scoring_type}"
        if university_id:
            message += f" (University: {university_id})"
        super().__init__(message)
        self.scoring_type = scoring_type
        self.university_id = university_id
        self.original_error = original_error
        self.details = {
            "scoring_type": scoring_type,
            "university_id": university_id,
            "original_error": str(original_error) if original_error else None
        }


class EnrichmentError(RecommendationError):
    """Raised when recommendation enrichment fails."""
    
    def __init__(self, enrichment_type: str, batch_size: int = None, original_error: Exception = None):
        message = f"Recommendation enrichment failed: {enrichment_type}"
        if batch_size:
            message += f" (batch size: {batch_size})"
        super().__init__(message)
        self.enrichment_type = enrichment_type
        self.batch_size = batch_size
        self.original_error = original_error
        self.details = {
            "enrichment_type": enrichment_type,
            "batch_size": batch_size,
            "original_error": str(original_error) if original_error else None
        }


class RateLimitError(RecommendationError):
    """Raised when rate limits are exceeded."""
    
    def __init__(self, service: str, retry_after: Optional[int] = None):
        message = f"Rate limit exceeded for {service}"
        if retry_after:
            message += f", retry after {retry_after} seconds"
        super().__init__(message)
        self.service = service
        self.retry_after = retry_after
        self.details = {"service": service, "retry_after": retry_after}


class ConfigurationError(RecommendationError):
    """Raised when system configuration is invalid."""
    
    def __init__(self, config_key: str, config_value: Any = None, message: str = ""):
        error_message = f"Invalid configuration for '{config_key}'"
        if message:
            error_message += f": {message}"
        super().__init__(error_message)
        self.config_key = config_key
        self.config_value = config_value
        self.details = {"config_key": config_key, "config_value": config_value}


# Utility functions for exception handling

def handle_database_error(operation: str, table: str = None) -> callable:
    """Decorator to handle database errors consistently."""
    def decorator(func):
        def wrapper(*args, **kwargs):
            try:
                return func(*args, **kwargs)
            except Exception as e:
                raise DatabaseError(operation, table, e)
        return wrapper
    return decorator


def handle_validation_error(field: str) -> callable:
    """Decorator to handle validation errors consistently."""
    def decorator(func):
        def wrapper(*args, **kwargs):
            try:
                return func(*args, **kwargs)
            except (ValueError, TypeError) as e:
                value = kwargs.get(field) or (args[0] if args else None)
                raise ValidationError(field, value, str(e))
        return wrapper
    return decorator


def handle_external_api_error(api_name: str) -> callable:
    """Decorator to handle external API errors consistently."""
    def decorator(func):
        def wrapper(*args, **kwargs):
            try:
                return func(*args, **kwargs)
            except Exception as e:
                if hasattr(e, 'response') and hasattr(e.response, 'status_code'):
                    raise ExternalAPIError(api_name, e.response.status_code, str(e))
                else:
                    raise ExternalAPIError(api_name, None, str(e))
        return wrapper
    return decorator