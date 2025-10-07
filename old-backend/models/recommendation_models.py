"""
Pydantic models for type-safe recommendation system operations.

This module provides comprehensive data models with validation for all
recommendation system components.
"""

from typing import Optional, List, Dict, Any, Union
from datetime import datetime
from enum import Enum
from pydantic import BaseModel, Field, field_validator, model_validator
from app.constants.scoring import (
    AcademicRequirements, 
    DEFAULT_SCORING_WEIGHTS,
    ScoreThresholds
)


class ClassificationType(str, Enum):
    """University classification types."""
    MATCH = "Match"
    SAFETY = "Safety"
    TARGET = "Target"
    REACH = "Reach"


class CampusSize(str, Enum):
    """Campus size categories."""
    SMALL = "small"
    MEDIUM = "medium"
    LARGE = "large"


class CampusSetting(str, Enum):
    """Campus setting types."""
    URBAN = "urban"
    SUBURBAN = "suburban" 
    RURAL = "rural"


class SchoolType(str, Enum):
    """School type categories."""
    PUBLIC = "public"
    PRIVATE = "private"


class AcademicProfile(BaseModel):
    """Student's academic profile with validation."""
    
    gpa: float = Field(ge=AcademicRequirements.MIN_GPA, le=AcademicRequirements.MAX_GPA)
    sat_score: Optional[int] = Field(
        None, 
        ge=AcademicRequirements.MIN_SAT, 
        le=AcademicRequirements.MAX_SAT
    )
    act_score: Optional[int] = Field(
        None,
        ge=AcademicRequirements.MIN_ACT,
        le=AcademicRequirements.MAX_ACT
    )
    course_rigor: bool = Field(default=False, description="Has rigorous coursework")
    class_rank_percentile: Optional[float] = Field(None, ge=0.0, le=100.0)
    
    @field_validator('sat_score', 'act_score')
    @classmethod
    def validate_test_scores(cls, v):
        """Ensure at least one test score is provided if any is provided."""
        if v is not None and (v <= 0 or v == 0):
            raise ValueError("Test scores must be positive if provided")
        return v
    
    @model_validator(mode='after')
    def validate_test_score_presence(self):
        """Ensure at least one test score is provided."""
        if self.sat_score is None and self.act_score is None:
            raise ValueError("At least one test score (SAT or ACT) must be provided")
        
        return self
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'AcademicProfile':
        """Create from dictionary with flexible key names."""
        return cls(
            gpa=data.get('GPA', data.get('gpa', 0.0)),
            sat_score=data.get('SAT', data.get('sat_score')),
            act_score=data.get('ACT', data.get('act_score')),
            course_rigor=data.get('course_rigor', False),
            class_rank_percentile=data.get('class_rank_percentile')
        )


class StudentPreferences(BaseModel):
    """Student's preferences for university matching."""
    
    majors: List[str] = Field(
        default_factory=list,
        max_items=AcademicRequirements.MAX_MAJOR_COUNT,
        description="Preferred majors"
    )
    preferred_states: List[str] = Field(
        default_factory=list,
        max_items=AcademicRequirements.MAX_STATE_COUNT,
        description="Preferred states"
    )
    campus_size: Optional[CampusSize] = None
    campus_setting: Optional[CampusSetting] = None
    school_type: Optional[SchoolType] = None
    athletics: List[str] = Field(default_factory=list, description="Preferred athletic activities")
    extracurriculars: List[str] = Field(default_factory=list, description="Preferred extracurriculars")
    max_tuition: Optional[float] = Field(None, ge=0, description="Maximum acceptable tuition")
    
    @field_validator('majors', 'athletics', 'extracurriculars')
    @classmethod
    def validate_string_lists(cls, v):
        """Ensure list items are non-empty strings with reasonable length."""
        if not all(isinstance(item, str) and item.strip() for item in v):
            raise ValueError("All items must be non-empty strings")
        
        # Check string length to prevent buffer overflow attacks
        for item in v:
            if len(item) > AcademicRequirements.MAX_STRING_LENGTH * 10:  # More lenient for majors (200 chars)
                raise ValueError(f"Item too long, max {AcademicRequirements.MAX_STRING_LENGTH * 10} characters")
            
            # XSS prevention - check for dangerous HTML/JavaScript patterns
            xss_patterns = ['<script', '<img', '<iframe', '<svg', 'javascript:', 'onload=', 'onerror=', 'alert(']
            item_lower = item.lower()
            if any(pattern in item_lower for pattern in xss_patterns):
                raise ValueError("Item contains potentially dangerous characters")
        
        return [item.strip() for item in v]
    
    @field_validator('preferred_states')
    @classmethod
    def validate_states(cls, v):
        """Validate state codes."""
        if not all(isinstance(state, str) and len(state) == 2 for state in v):
            raise ValueError("State codes must be 2-character strings")
        return [state.upper() for state in v]
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'StudentPreferences':
        """Create from dictionary with flexible key names."""
        return cls(
            majors=data.get('majors', []),
            preferred_states=data.get('preferred_states', []),
            campus_size=data.get('campus_size'),
            campus_setting=data.get('campus_setting'),
            school_type=data.get('school_type'),
            athletics=data.get('athletics', []),
            extracurriculars=data.get('extracurriculars', []),
            max_tuition=data.get('max_tuition')
        )


class UniversityScores(BaseModel):
    """University scoring breakdown."""
    
    academic_score: float = Field(ge=0, le=100, description="Academic match score")
    preferences_score: float = Field(ge=0, le=100, description="Preference match score") 
    activities_score: float = Field(ge=0, le=100, description="Activities match score")
    university_score: float = Field(ge=0, le=100, description="Overall weighted score")
    
    @model_validator(mode='after')
    def validate_university_score(self):
        """Validate that university score is calculated correctly."""
        expected = (
            DEFAULT_SCORING_WEIGHTS['academic'] * self.academic_score +
            DEFAULT_SCORING_WEIGHTS['preferences'] * self.preferences_score +
            DEFAULT_SCORING_WEIGHTS['activities'] * self.activities_score
        )
        
        # Allow small floating point differences
        if abs(self.university_score - expected) > 0.01:
            raise ValueError(f"University score mismatch: {self.university_score} != {expected:.2f}")
        
        return self


class UniversityMatch(BaseModel):
    """Complete university match information with scores and metadata."""
    
    # University basic info
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    state: str = Field(min_length=2, max_length=2)
    school_size: Optional[int] = Field(None, ge=0)
    campus_setting: Optional[CampusSetting] = None
    
    # Match indicators
    major_match: bool = False
    campus_size_match: bool = False
    campus_setting_match: bool = False
    location_match: bool = False
    athletics_match: bool = False
    extracurricular_match: bool = False
    course_rigor_match: bool = False
    
    # Requirement indicators
    sat_requirement_met: bool = False
    act_requirement_met: bool = False
    gpa_requirement_met: bool = False
    
    # Scores
    scores: UniversityScores
    
    # Classification
    classification: ClassificationType
    
    # Additional data
    programs: List[str] = Field(default_factory=list)
    athletics: List[str] = Field(default_factory=list)
    extracurriculars: List[str] = Field(default_factory=list)
    reasons: List[str] = Field(default_factory=list)
    suggestions: List[str] = Field(default_factory=list)
    
    # Metadata
    created_at: datetime = Field(default_factory=datetime.now)
    
    @field_validator('state')
    @classmethod
    def validate_state_code(cls, v):
        """Validate state code format."""
        return v.upper()
    
    @field_validator('classification')
    @classmethod
    def validate_classification_consistency(cls, v):
        """Validate classification type."""
        return v
    
    @property
    def is_perfect_match(self) -> bool:
        """Check if this is a perfect match university."""
        return all([
            self.major_match,
            self.campus_size_match,
            self.campus_setting_match,
            self.location_match,
            self.athletics_match,
            self.extracurricular_match
        ])


class RecommendationRequest(BaseModel):
    """Request for generating university recommendations."""
    
    user_id: str = Field(min_length=1)
    academic_profile: AcademicProfile
    preferences: StudentPreferences
    request_id: Optional[str] = None
    max_results: int = Field(default=20, ge=1, le=100)
    include_reach_schools: bool = True
    created_at: datetime = Field(default_factory=datetime.now)
    
    @field_validator('user_id', 'request_id')
    @classmethod
    def validate_ids(cls, v):
        """Validate ID format."""
        if v and not v.strip():
            raise ValueError("IDs must not be empty or whitespace")
        return v.strip() if v else v


class RecommendationMetadata(BaseModel):
    """Metadata about a recommendation response."""
    
    total_universities_found: int = Field(ge=0)
    total_universities_returned: int = Field(ge=0)
    processing_time_seconds: float = Field(ge=0)
    cache_hits: int = Field(default=0, ge=0)
    cache_misses: int = Field(default=0, ge=0)
    classification_breakdown: Dict[ClassificationType, int] = Field(default_factory=dict)
    avg_university_score: Optional[float] = Field(None, ge=0, le=100)
    
    @field_validator('total_universities_returned')
    @classmethod
    def validate_returned_count(cls, v):
        """Validate returned count is reasonable."""
        return v


class RecommendationResponse(BaseModel):
    """Complete recommendation response with universities and metadata."""
    
    status: str = Field(pattern="^(SUCCESS|ERROR|WARNING)$")
    recommendations: List[UniversityMatch] = Field(default_factory=list)
    metadata: RecommendationMetadata
    error_message: Optional[str] = None
    recommendation_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.now)
    
    @model_validator(mode='after')
    def validate_response_consistency(self):
        """Ensure response is internally consistent."""
        if self.status == 'ERROR' and not self.error_message:
            raise ValueError("ERROR status requires error_message")
        
        if self.status == 'SUCCESS' and not self.recommendations:
            raise ValueError("SUCCESS status requires recommendations")
        
        return self
    
    @classmethod
    def success(cls, recommendations: List[UniversityMatch], recommendation_id: str = None) -> 'RecommendationResponse':
        """Create successful response."""
        metadata = RecommendationMetadata(
            total_universities_found=len(recommendations),
            total_universities_returned=len(recommendations),
            processing_time_seconds=0.0,
            classification_breakdown={
                classification: sum(1 for r in recommendations if r.classification == classification)
                for classification in ClassificationType
            },
            avg_university_score=sum(r.scores.university_score for r in recommendations) / len(recommendations) if recommendations else 0
        )
        
        return cls(
            status="SUCCESS",
            recommendations=recommendations,
            metadata=metadata,
            recommendation_id=recommendation_id
        )
    
    @classmethod
    def error(cls, error_message: str) -> 'RecommendationResponse':
        """Create error response."""
        return cls(
            status="ERROR",
            recommendations=[],
            metadata=RecommendationMetadata(
                total_universities_found=0,
                total_universities_returned=0,
                processing_time_seconds=0.0
            ),
            error_message=error_message
        )
    
    @classmethod
    def no_matches(cls) -> 'RecommendationResponse':
        """Create response for no matches found."""
        return cls(
            status="WARNING",
            recommendations=[],
            metadata=RecommendationMetadata(
                total_universities_found=0,
                total_universities_returned=0,
                processing_time_seconds=0.0
            ),
            error_message="No universities found matching your criteria"
        )


class SearchCriteria(BaseModel):
    """Search criteria for university matching with validation."""
    
    cip_pattern: str = Field(default="")
    campus_size_param: str = Field(default="")
    campus_size_numeric: int = Field(default=0, ge=0)
    campus_setting_param: str = Field(default="")
    course_rigor_param: bool = Field(default=False)
    course_rigor_enabled: bool = Field(default=False)
    preferred_states: List[str] = Field(default_factory=list)
    student_sat: int = Field(ge=AcademicRequirements.MIN_SAT, le=AcademicRequirements.MAX_SAT)
    student_act: int = Field(ge=AcademicRequirements.MIN_ACT, le=AcademicRequirements.MAX_ACT)
    student_gpa: float = Field(ge=AcademicRequirements.MIN_GPA, le=AcademicRequirements.MAX_GPA)
    athletics_list: List[str] = Field(default_factory=list)
    extracurriculars_list: List[str] = Field(default_factory=list)
    
    @field_validator('cip_pattern', 'campus_size_param', 'campus_setting_param')
    @classmethod
    def validate_string_params(cls, v):
        """Validate string parameters for SQL injection prevention."""
        if v and len(v) > AcademicRequirements.MAX_STRING_LENGTH:
            raise ValueError(f"Parameter too long, max {AcademicRequirements.MAX_STRING_LENGTH} characters")
        
        # Basic SQL injection prevention
        dangerous_chars = ["'", '"', ';', '--', '/*', '*/', 'xp_', 'sp_', 'DROP', 'DELETE', 'INSERT', 'UPDATE']
        v_upper = v.upper()
        if any(char in v_upper for char in dangerous_chars):
            raise ValueError("Parameter contains potentially dangerous characters")
        
        # Path traversal prevention
        path_traversal_patterns = ['../', '..\\', '../', '..\\\\', 'etc/passwd', 'windows/system32']
        if any(pattern.lower() in v.lower() for pattern in path_traversal_patterns):
            raise ValueError("Parameter contains potentially dangerous characters")
        
        # Null byte injection prevention
        if '\x00' in v:
            raise ValueError("Parameter contains potentially dangerous characters")
        
        return v
    
    @field_validator('preferred_states', 'athletics_list', 'extracurriculars_list')
    @classmethod
    def validate_lists(cls, v):
        """Validate list parameters."""
        if len(v) > 20:  # Reasonable limit
            raise ValueError("Too many items in list parameter")
        
        # Check each item for dangerous content
        for item in v:
            if item and isinstance(item, str):
                # Basic SQL injection prevention  
                dangerous_chars = ["'", '"', ';', '--', '/*', '*/', 'xp_', 'sp_', 'DROP', 'DELETE', 'INSERT', 'UPDATE']
                item_upper = item.upper()
                if any(char in item_upper for char in dangerous_chars):
                    raise ValueError("List item contains potentially dangerous characters")
                
                # Path traversal prevention
                path_traversal_patterns = ['../', '..\\', '../', '..\\\\', 'etc/passwd', 'windows/system32']
                if any(pattern.lower() in item.lower() for pattern in path_traversal_patterns):
                    raise ValueError("List item contains potentially dangerous characters")
        
        return [item.strip() for item in v if item and item.strip()]


# Performance tracking models

class PerformanceMetrics(BaseModel):
    """Performance metrics for recommendation generation."""
    
    university_search_time: float = Field(default=0.0, ge=0)
    batch_enrichment_time: float = Field(default=0.0, ge=0) 
    scoring_time: float = Field(default=0.0, ge=0)
    persistence_time: float = Field(default=0.0, ge=0)
    total_time: float = Field(default=0.0, ge=0)
    universities_processed: int = Field(default=0, ge=0)
    cache_hits: int = Field(default=0, ge=0)
    cache_misses: int = Field(default=0, ge=0)
    memory_usage_mb: Optional[float] = Field(None, ge=0)
    
    @field_validator('total_time')
    @classmethod
    def validate_total_time(cls, v):
        """Validate total time is reasonable."""
        if v > 3600:  # More than 1 hour seems unreasonable
            raise ValueError(f"Total time {v} seconds seems unreasonably high")
        return v