"""
Scoring constants for the recommendation system.

This module defines all scoring weights, thresholds, and configuration
constants to replace magic numbers throughout the codebase.
"""

from enum import IntEnum
from dataclasses import dataclass


class AcademicScoreWeights(IntEnum):
    """Weights for academic scoring components."""
    GPA_REQUIREMENT = 50
    TEST_SCORES = 20
    MAJOR_MATCH = 20
    COURSE_RIGOR = 10


class PreferenceScoreWeights(IntEnum):
    """Weights for preference scoring components."""
    LOCATION_MATCH = 50
    CAMPUS_SIZE = 30
    CAMPUS_SETTING = 10
    SCHOOL_TYPE = 10


class ActivityScoreWeights(IntEnum):
    """Weights for activity scoring components."""
    ATHLETICS = 50
    EXTRACURRICULARS = 50


class FinalScoringWeights:
    """Final weighted scoring ratios."""
    ACADEMIC = 0.40
    PREFERENCES = 0.30
    ACTIVITIES = 0.30


class ScoreThresholds(IntEnum):
    """University classification score thresholds."""
    SAFETY_SCHOOL_MIN = 80
    TARGET_SCHOOL_MIN = 50
    MATCH_REQUIREMENTS_ALL = 6  # Number of match criteria for perfect match


class AcademicRequirements:
    """Academic requirement thresholds."""
    MIN_SAT = 400
    MAX_SAT = 1600
    MIN_ACT = 1
    MAX_ACT = 36
    MIN_GPA = 0.0
    MAX_GPA = 4.0
    
    # Input validation limits
    MAX_STRING_LENGTH = 20
    MAX_MAJOR_COUNT = 10
    MAX_STATE_COUNT = 10


class CacheTTLConfig:
    """Cache time-to-live configurations in seconds."""
    UNIVERSITY_CACHE = 3600      # 1 hour
    PROGRAMS_CACHE = 1800        # 30 minutes
    RECOMMENDATION_CACHE = 300   # 5 minutes
    SEARCH_CACHE = 60           # 1 minute
    
    # Cache sizes
    UNIVERSITY_CACHE_SIZE = 2000
    PROGRAMS_CACHE_SIZE = 1500
    RECOMMENDATION_CACHE_SIZE = 500
    SEARCH_CACHE_SIZE = 200


class APIConfig:
    """Configuration for external API calls."""
    GEMINI_RATE_LIMIT_DELAY = 3.0      # seconds between calls
    GEMINI_TIMEOUT = 30                # seconds
    MAX_RETRIES = 3
    BATCH_SIZE = 3                     # universities per AI batch
    
    # Rate limiting
    MIN_DELAY_BETWEEN_CALLS = 1.0      # minimum seconds between calls
    DELAY_PER_UNIVERSITY = 0.5         # additional delay per university in batch


class DatabaseConfig:
    """Database operation configuration."""
    MAX_RESULTS_PER_CLASSIFICATION = 2
    MIN_UNIVERSITY_SCORE = 0.0
    DEFAULT_LIMIT = 50
    
    # Query timeouts
    DEFAULT_QUERY_TIMEOUT = 30         # seconds
    COMPLEX_QUERY_TIMEOUT = 60         # seconds for batch operations


class MemoryOptimization:
    """Memory optimization thresholds."""
    CATEGORY_THRESHOLD = 0.5           # Convert to category if < 50% unique values
    MEMORY_REDUCTION_TARGET = 0.25     # Target 25% memory reduction
    DATAFRAME_CHUNK_SIZE = 10000       # Process DataFrames in chunks


@dataclass
class ProcessingLimits:
    """Processing and validation limits."""
    max_universities_to_process: int = 1000
    max_recommendations_per_user: int = 5
    max_concurrent_requests: int = 10
    request_timeout_seconds: int = 300


# Pre-configured scoring weights instance
DEFAULT_SCORING_WEIGHTS = {
    'academic': FinalScoringWeights.ACADEMIC,
    'preferences': FinalScoringWeights.PREFERENCES,
    'activities': FinalScoringWeights.ACTIVITIES,
    'academic_components': {
        'gpa_requirement': AcademicScoreWeights.GPA_REQUIREMENT,
        'test_scores': AcademicScoreWeights.TEST_SCORES,
        'major_match': AcademicScoreWeights.MAJOR_MATCH,
        'course_rigor': AcademicScoreWeights.COURSE_RIGOR
    },
    'preference_components': {
        'location_match': PreferenceScoreWeights.LOCATION_MATCH,
        'campus_size': PreferenceScoreWeights.CAMPUS_SIZE,
        'campus_setting': PreferenceScoreWeights.CAMPUS_SETTING,
        'school_type': PreferenceScoreWeights.SCHOOL_TYPE
    },
    'activity_components': {
        'athletics': ActivityScoreWeights.ATHLETICS,
        'extracurriculars': ActivityScoreWeights.EXTRACURRICULARS
    }
}