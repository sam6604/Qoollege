# constants/recommendation_status.py
from enum import Enum
from typing import Dict

class RecommendationStatus(str, Enum):
    """Recommendation process statuses with clear categorization."""
    
    # Success States
    NEW = "NEW"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    COMPLETED_WITH_ENRICHMENT = "COMPLETED_WITH_ENRICHMENT"
    
    # Warning States (Partial Success)
    WARNING_ENRICHMENT_FAILED = "WARNING_ENRICHMENT_FAILED"
    WARNING_LIMITED_RESULTS = "WARNING_LIMITED_RESULTS"
    WARNING_INCOMPLETE_DATA = "WARNING_INCOMPLETE_DATA"
    
    # Error States - Data Issues
    ERROR_EDUCATION_NOT_FOUND = "ERROR_EDUCATION_NOT_FOUND"
    ERROR_CGPA_NOT_FOUND = "ERROR_CGPA_NOT_FOUND"
    ERROR_MAJOR_NOT_FOUND = "ERROR_MAJOR_NOT_FOUND"
    ERROR_PREFERENCES_INVALID = "ERROR_PREFERENCES_INVALID"
    ERROR_TEST_SCORES_INVALID = "ERROR_TEST_SCORES_INVALID"
    
    # Error States - Processing Issues
    ERROR_NO_MATCHING_UNIVERSITIES = "ERROR_NO_MATCHING_UNIVERSITIES"
    ERROR_INVALID_RESPONSE_FORMAT = "ERROR_INVALID_RESPONSE_FORMAT"
    ERROR_DATABASE_CONNECTION = "ERROR_DATABASE_CONNECTION"
    ERROR_EXTERNAL_API_FAILURE = "ERROR_EXTERNAL_API_FAILURE"
    ERROR_RECOMMENDATION_ENGINE = "ERROR_RECOMMENDATION_ENGINE"
    
    # Error States - Business Logic
    ERROR_SUBSCRIPTION_INACTIVE = "ERROR_SUBSCRIPTION_INACTIVE"
    ERROR_USER_NOT_AUTHORIZED = "ERROR_USER_NOT_AUTHORIZED"
    ERROR_RATE_LIMIT_EXCEEDED = "ERROR_RATE_LIMIT_EXCEEDED"
    ERROR_CONCURRENT_REQUEST = "ERROR_CONCURRENT_REQUEST"
    
    # System States
    CANCELLED = "CANCELLED"
    EXPIRED = "EXPIRED"
    PENDING_RETRY = "PENDING_RETRY"

    # Legacy status mapping for backward compatibility
    EDUCATION_NOT_FOUND = "ERROR_EDUCATION_NOT_FOUND"
    CGPA_NOT_FOUND = "ERROR_CGPA_NOT_FOUND" 
    MAJOR_NOT_FOUND = "ERROR_MAJOR_NOT_FOUND"
    INVALID_RESPONSE_FORMAT = "ERROR_INVALID_RESPONSE_FORMAT"
    RECOMMENDATION_ENGINE_ERROR = "ERROR_RECOMMENDATION_ENGINE"
    RECOMMENDATION_ENGINE_FAILURE = "ERROR_RECOMMENDATION_ENGINE"


# User-friendly messages for each status
STATUS_MESSAGES: Dict[RecommendationStatus, Dict[str, str]] = {
    # Success Messages
    RecommendationStatus.NEW: {
        "title": "Starting Recommendations",
        "message": "We're preparing to generate your personalized university recommendations.",
        "action": None
    },
    RecommendationStatus.PROCESSING: {
        "title": "Processing",
        "message": "We're analyzing universities that match your profile. This may take a few moments.",
        "action": None
    },
    RecommendationStatus.COMPLETED: {
        "title": "Recommendations Ready",
        "message": "Your university recommendations are ready to view.",
        "action": None
    },
    RecommendationStatus.COMPLETED_WITH_ENRICHMENT: {
        "title": "Enhanced Recommendations Ready",
        "message": "Your recommendations are ready with personalized insights and suggestions.",
        "action": None
    },
    
    # Warning Messages
    RecommendationStatus.WARNING_ENRICHMENT_FAILED: {
        "title": "Partial Results Available",
        "message": "We generated your recommendations but couldn't add personalized insights at this time.",
        "action": "You can still view your recommendations. We'll try to add insights later."
    },
    RecommendationStatus.WARNING_LIMITED_RESULTS: {
        "title": "Limited Matches Found",
        "message": "We found fewer universities than usual matching your criteria.",
        "action": "Consider broadening your preferences for more options."
    },
    RecommendationStatus.WARNING_INCOMPLETE_DATA: {
        "title": "Update Your Profile",
        "message": "Your recommendations are based on incomplete profile data.",
        "action": "Update your academic profile and preferences for better recommendations."
    },
    
    # Error Messages - Data Issues
    RecommendationStatus.ERROR_EDUCATION_NOT_FOUND: {
        "title": "Education Information Missing",
        "message": "We need your education details to generate recommendations.",
        "action": "Please add your high school information in your profile."
    },
    RecommendationStatus.ERROR_CGPA_NOT_FOUND: {
        "title": "GPA Required",
        "message": "Your GPA is needed to match you with suitable universities.",
        "action": "Please add your current GPA in the education section."
    },
    RecommendationStatus.ERROR_MAJOR_NOT_FOUND: {
        "title": "Major Selection Required",
        "message": "Please select at least one major you're interested in studying.",
        "action": "Go to preferences and add your preferred majors."
    },
    RecommendationStatus.ERROR_PREFERENCES_INVALID: {
        "title": "Invalid Preferences",
        "message": "Some of your preferences couldn't be processed.",
        "action": "Please review and update your preferences."
    },
    RecommendationStatus.ERROR_TEST_SCORES_INVALID: {
        "title": "Invalid Test Scores",
        "message": "The SAT or ACT scores provided appear to be invalid.",
        "action": "Please verify your test scores are entered correctly."
    },
    
    # Error Messages - Processing Issues
    RecommendationStatus.ERROR_NO_MATCHING_UNIVERSITIES: {
        "title": "No Matches Found",
        "message": "We couldn't find universities matching your specific criteria.",
        "action": "Try adjusting your preferences for more results."
    },
    RecommendationStatus.ERROR_INVALID_RESPONSE_FORMAT: {
        "title": "Processing Error",
        "message": "We encountered an issue processing your recommendations.",
        "action": "Please try again. If the problem persists, contact support."
    },
    RecommendationStatus.ERROR_DATABASE_CONNECTION: {
        "title": "Connection Issue",
        "message": "We're having trouble accessing university data.",
        "action": "Please try again in a few moments."
    },
    RecommendationStatus.ERROR_EXTERNAL_API_FAILURE: {
        "title": "Service Temporarily Unavailable",
        "message": "Our recommendation service is temporarily unavailable.",
        "action": "Please try again in a few minutes."
    },
    RecommendationStatus.ERROR_RECOMMENDATION_ENGINE: {
        "title": "System Error",
        "message": "An unexpected error occurred while generating recommendations.",
        "action": "Our team has been notified. Please try again later."
    },
    
    # Error Messages - Business Logic
    RecommendationStatus.ERROR_SUBSCRIPTION_INACTIVE: {
        "title": "Subscription Required",
        "message": "An active subscription is needed to access recommendations.",
        "action": "Please activate your subscription to continue."
    },
    RecommendationStatus.ERROR_USER_NOT_AUTHORIZED: {
        "title": "Access Denied",
        "message": "You don't have permission to access recommendations.",
        "action": "Please ensure you're logged in with a student account."
    },
    RecommendationStatus.ERROR_RATE_LIMIT_EXCEEDED: {
        "title": "Too Many Requests",
        "message": "You've made too many recommendation requests recently.",
        "action": "Please wait a few minutes before trying again."
    },
    RecommendationStatus.ERROR_CONCURRENT_REQUEST: {
        "title": "Request in Progress",
        "message": "A recommendation request is already being processed for your account.",
        "action": "Please wait for the current request to complete."
    },
    
    # System Messages
    RecommendationStatus.CANCELLED: {
        "title": "Request Cancelled",
        "message": "Your recommendation request was cancelled.",
        "action": "You can start a new recommendation request anytime."
    },
    RecommendationStatus.EXPIRED: {
        "title": "Recommendations Expired",
        "message": "These recommendations have expired.",
        "action": "Generate new recommendations for updated results."
    },
    RecommendationStatus.PENDING_RETRY: {
        "title": "Retrying",
        "message": "We're retrying your recommendation request.",
        "action": "Please wait while we process your request again."
    }
}


def get_user_message(status: RecommendationStatus) -> Dict[str, str]:
    """Get user-friendly message for a status."""
    return STATUS_MESSAGES.get(status, {
        "title": "Unknown Status",
        "message": "An unexpected status occurred.",
        "action": "Please contact support if this persists."
    })


# Helper functions for status categorization
def is_error_status(status: RecommendationStatus) -> bool:
    """Check if status represents an error state."""
    return status.value.startswith("ERROR_")


def is_warning_status(status: RecommendationStatus) -> bool:
    """Check if status represents a warning state."""
    return status.value.startswith("WARNING_")


def is_success_status(status: RecommendationStatus) -> bool:
    """Check if status represents a successful completion."""
    return status in [
        RecommendationStatus.COMPLETED,
        RecommendationStatus.COMPLETED_WITH_ENRICHMENT
    ]


def requires_user_action(status: RecommendationStatus) -> bool:
    """Check if status requires user action."""
    message = get_user_message(status)
    return message.get("action") is not None