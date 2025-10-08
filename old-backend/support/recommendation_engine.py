from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import List, Optional, Any, Dict
import logging
import pandas as pd
from sqlalchemy.orm import Session

from app.constants.recommendation_status import RecommendationStatus
from app.models.recommendation import Recommendation

logger = logging.getLogger(__name__)


@dataclass
class AcademicProfile:
    """Student's academic credentials."""
    gpa: float
    sat_score: Optional[int] = None
    act_score: Optional[int] = None
    gpa_scale: float = 4.0  # Default to 4.0 scale
    
    def validate(self) -> None:
        """Validate academic credentials with enhanced test score validation."""
        # GPA scale validation
        if not isinstance(self.gpa_scale, (int, float)) or self.gpa_scale <= 0:
            raise ValueError("GPA scale must be a positive number")
        if self.gpa_scale > 100.0:  # Allow percentage scales up to 100.0
            raise ValueError("GPA scale cannot exceed 100.0")
            
        # GPA validation (before normalization)
        if not isinstance(self.gpa, (int, float)) or self.gpa != self.gpa:  # Check for NaN
            raise ValueError("GPA must be a valid number")
        if self.gpa == float("inf") or self.gpa == float("-inf"):
            raise ValueError("GPA cannot be infinite")
        if self.gpa < 0 or self.gpa > self.gpa_scale:
            raise ValueError(f"GPA must be between 0 and {self.gpa_scale}")

        # Enhanced test score validation
        self._validate_test_scores()
        
        # Normalize GPA to 4.0 scale for internal processing
        if self.gpa_scale != 4.0:
            self._normalize_gpa()

    def _validate_test_scores(self) -> None:
        """Validate test scores with comprehensive edge case handling."""
        import logging
        logger = logging.getLogger(__name__)
        
        # Convert None to 0 for easier processing
        sat = self.sat_score if self.sat_score is not None else 0
        act = self.act_score if self.act_score is not None else 0
        
        # Validate SAT if provided
        if sat != 0:
            if not isinstance(sat, (int, float)) or sat != sat:  # NaN check
                raise ValueError("SAT score must be a valid number")
            if sat == float("inf") or sat == float("-inf"):
                raise ValueError("SAT score cannot be infinite")
            if sat < 400 or sat > 1600:
                raise ValueError("SAT score must be between 400 and 1600")
        
        # Validate ACT if provided
        if act != 0:
            if not isinstance(act, (int, float)) or act != act:  # NaN check
                raise ValueError("ACT score must be a valid number")
            if act == float("inf") or act == float("-inf"):
                raise ValueError("ACT score cannot be infinite")
            if act < 1 or act > 36:
                raise ValueError("ACT score must be between 1 and 36")
        
        # Check for no standardized test scores
        if sat == 0 and act == 0:
            logger.warning("No standardized test scores provided - recommendations may be less accurate")
        
        # Check for conflicting high scores (potential data entry errors)
        if sat > 0 and act > 0:
            # Convert ACT to SAT equivalent for comparison
            act_to_sat_equivalent = self._convert_act_to_sat(act)
            score_difference = abs(sat - act_to_sat_equivalent)
            
            if score_difference > 100:  # More than 100 point difference
                logger.warning(f"SAT ({sat}) and ACT ({act}) scores show significant discrepancy. "
                             f"SAT equivalent of ACT would be ~{act_to_sat_equivalent}")
        
        # Check for unrealistic score patterns
        if sat > 0 and sat < 800 and self.gpa > 3.5:
            logger.warning(f"Low SAT score ({sat}) with high GPA ({self.gpa}) - unusual pattern detected")
        
        if act > 0 and act < 18 and self.gpa > 3.5:
            logger.warning(f"Low ACT score ({act}) with high GPA ({self.gpa}) - unusual pattern detected")
    
    def _convert_act_to_sat(self, act_score: int) -> int:
        """Convert ACT score to SAT equivalent using concordance tables."""
        # Simplified concordance mapping based on College Board data
        act_to_sat_map = {
            36: 1600, 35: 1560, 34: 1520, 33: 1480, 32: 1440, 31: 1400,
            30: 1370, 29: 1330, 28: 1300, 27: 1260, 26: 1220, 25: 1190,
            24: 1160, 23: 1130, 22: 1100, 21: 1060, 20: 1030, 19: 1000,
            18: 970, 17: 930, 16: 890, 15: 850, 14: 800, 13: 760,
            12: 710, 11: 670, 10: 630, 9: 590, 8: 550, 7: 510,
            6: 470, 5: 430, 4: 400, 3: 400, 2: 400, 1: 400
        }
        return act_to_sat_map.get(act_score, 400)
    
    def _normalize_gpa(self) -> None:
        """Normalize GPA to 4.0 scale for consistent processing."""
        import logging
        logger = logging.getLogger(__name__)
        
        original_gpa = self.gpa
        original_scale = self.gpa_scale
        
        # Convert to 4.0 scale
        if self.gpa_scale == 5.0:  # Common weighted GPA scale
            # For 5.0 scale, cap at 4.0 if the GPA is reasonable (not weighted)
            if self.gpa <= 4.0:
                self.gpa = self.gpa  # Already on 4.0 scale
            else:
                # Weighted GPA - normalize more conservatively
                self.gpa = min((self.gpa / 5.0) * 4.0, 4.0)
        elif self.gpa_scale == 100.0:  # Percentage-based
            self.gpa = (self.gpa / 100.0) * 4.0
        elif self.gpa_scale == 10.0:  # Some international systems
            self.gpa = (self.gpa / 10.0) * 4.0
        else:
            # Generic linear scaling
            self.gpa = (self.gpa / self.gpa_scale) * 4.0
        
        # Ensure normalized GPA doesn't exceed 4.0
        self.gpa = min(self.gpa, 4.0)
        
        # Update scale to 4.0
        self.gpa_scale = 4.0
        
        logger.info(f"GPA normalized from {original_gpa} (scale: {original_scale}) to {self.gpa:.2f} (4.0 scale)")
    
    def get_original_gpa_info(self) -> Dict[str, float]:
        """Get original GPA information before normalization."""
        return {
            "normalized_gpa": self.gpa,
            "scale": self.gpa_scale
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'AcademicProfile':
        """Create AcademicProfile from dictionary with flexible key names."""
        return cls(
            gpa=data.get('GPA', data.get('gpa', 0.0)),
            sat_score=data.get('SAT', data.get('sat_score')),
            act_score=data.get('ACT', data.get('act_score')),
            gpa_scale=data.get('gpa_scale', data.get('GPA_SCALE', 4.0))
        )


@dataclass
class StudentPreferences:
    """Student's preferences for university selection."""
    majors: List[str]
    preferred_states: List[str] = None
    campus_size: Optional[str] = None
    campus_setting: Optional[str] = None
    course_rigor: Optional[str] = None
    athletics: List[Dict[str, str]] = None
    extracurriculars: List[str] = None
    school_type: Optional[str] = None
    
    def __post_init__(self):
        # Validate and normalize all fields
        self.majors = self._normalize_string_list(self.majors)
        self.preferred_states = self._normalize_string_list(self.preferred_states)
        self.athletics = self._normalize_athletics(self.athletics)
        self.extracurriculars = self._normalize_string_list(self.extracurriculars)
        self.campus_size = self._normalize_string(self.campus_size)
        self.campus_setting = self._normalize_string(self.campus_setting)
        self.course_rigor = self._normalize_string(self.course_rigor)
        self.school_type = self._normalize_string(self.school_type)
    
    def _normalize_string_list(self, values) -> List[str]:
        """Normalize any field to always be a list of valid strings."""
        if values is None:
            return []
        
        # If it's already a list, validate each item
        if isinstance(values, list):
            valid_items = []
            for item in values:
                if isinstance(item, str) and item.strip():
                    valid_items.append(item.strip())
            return valid_items
        
        # If it's a single string, convert to list
        if isinstance(values, str) and values.strip():
            return [values.strip()]
        
        # For any other invalid format, return empty list
        return []
    
    def _normalize_string(self, value) -> Optional[str]:
        """Normalize string fields to valid strings or None."""
        if isinstance(value, str) and value.strip():
            return value.strip()
        return None
    
    def _normalize_athletics(self, athletics) -> List[Dict[str, str]]:
        """Normalize athletics to always be a list of valid dict entries."""
        if athletics is None:
            return []
        
        if isinstance(athletics, list):
            valid_athletics = []
            for item in athletics:
                if isinstance(item, dict):
                    # Validate that all keys and values are strings
                    valid_entry = {}
                    for key, val in item.items():
                        if isinstance(key, str) and isinstance(val, str):
                            key_clean = key.strip()
                            val_clean = val.strip()
                            if key_clean and val_clean:
                                valid_entry[key_clean] = val_clean
                    if valid_entry:
                        valid_athletics.append(valid_entry)
            return valid_athletics
        
        # For any other invalid format, return empty list
        return []
    
    @classmethod 
    def from_dict(cls, data: Dict[str, Any]) -> 'StudentPreferences':
        """Create StudentPreferences from dictionary with flexible key names."""
        # Handle nested structure for geography and academics
        geography = data.get("geography", {})
        academics = data.get("academics", {})
        
        return cls(
            majors=academics.get("major", []),
            preferred_states=geography.get("state"),  # Let __post_init__ handle validation
            campus_size=geography.get("campusSize", ""),
            campus_setting=geography.get("urbanRural", ""),
            course_rigor=data.get("course_rigor", ""),
            athletics=data.get("athletics", {}).get("collegiate", []),
            extracurriculars=data.get("extracurriculars", [])
        )


@dataclass
class RecommendationRequest:
    """Encapsulates all input data for recommendations."""
    academic_profile: AcademicProfile
    preferences: StudentPreferences
    user_id: str


@dataclass
class RecommendationResponse:
    """Response from recommendation engine."""
    status: str
    recommendations: List[Dict[str, Any]]
    error: Optional[str] = None
    
    @classmethod
    def success(cls, recommendations: List[Dict[str, Any]]) -> 'RecommendationResponse':
        return cls(status="success", recommendations=recommendations, error=None)
    
    @classmethod
    def success_enriched(cls, recommendations: List[Dict[str, Any]]) -> 'RecommendationResponse':
        return cls(status="success_enriched", recommendations=recommendations, error=None)
    
    @classmethod
    def error(cls, error_message: str) -> 'RecommendationResponse':
        return cls(status="error", recommendations=[], error=error_message)
    
    @classmethod
    def empty(cls) -> 'RecommendationResponse':
        return cls(status="success", recommendations=[], error=None)
    
    @classmethod
    def system_error(cls, error_message: str = "System error occurred") -> 'RecommendationResponse':
        return cls(status="error", recommendations=[], error=error_message)


class UniversityMatcher(ABC):
    """Abstract base class for university matching logic."""
    
    @abstractmethod
    def find_matching_universities(self, request: RecommendationRequest) -> pd.DataFrame:
        """Find universities matching the student's criteria."""
        pass


class ScoreCalculator(ABC):
    """Abstract base class for score calculation logic."""
    
    @abstractmethod
    def calculate_scores(self, universities: pd.DataFrame, request: RecommendationRequest) -> pd.DataFrame:
        """Calculate match scores for universities."""
        pass


class RecommendationEnricher(ABC):
    """Abstract base class for recommendation enrichment (AI insights)."""
    
    @abstractmethod
    def enrich(self, recommendations: pd.DataFrame) -> List[Dict[str, Any]]:
        """Enrich recommendations with AI-generated insights."""
        pass


class RecommendationPersister(ABC):
    """Abstract base class for persisting recommendations."""
    
    @abstractmethod
    def save(self, recommendations: List[Dict[str, Any]], user_id: str, session: Session) -> None:
        """Save recommendations to database."""
        pass


class RecommendationEngine:
    """Orchestrates the recommendation generation process using clean architecture."""
    
    def __init__(
        self,
        matcher: UniversityMatcher,
        scorer: ScoreCalculator,
        enricher: RecommendationEnricher,
        persister: RecommendationPersister
    ):
        self.matcher = matcher
        self.scorer = scorer
        self.enricher = enricher
        self.persister = persister
    
    def generate_recommendations(
        self,
        request: RecommendationRequest,
        recommendation: Recommendation,
        session: Session
    ) -> RecommendationResponse:
        """Generate recommendations using clean architecture."""
        try:
            logger.info(f"Starting recommendation generation for user {request.user_id}")
            
            # Input validation is handled by Pydantic models automatically
            
            # Match universities
            candidates = self.matcher.find_matching_universities(request)
            if candidates.empty:
                logger.warning(f"No matching universities found for user {request.user_id}")
                return RecommendationResponse.empty()
            
            logger.info(f"Found {len(candidates)} candidate universities for user {request.user_id}")
            
            # Calculate scores
            scored_candidates = self.scorer.calculate_scores(candidates, request)
            
            # Filter and rank - keep top universities by classification
            top_recommendations = self._select_top_recommendations(scored_candidates)
            
            logger.info(f"Selected {len(top_recommendations)} top recommendations for user {request.user_id}")
            
            # Update recommendation status to indicate core processing is complete
            recommendation.status = RecommendationStatus.COMPLETED
            session.add(recommendation)
            session.commit()
            session.refresh(recommendation)
            
            # Enrich with AI insights (optional - failures here don't block the response)
            try:
                enriched = self.enricher.enrich(top_recommendations)
                logger.info(f"Successfully enriched recommendations for user {request.user_id}")
                
                # Update status to indicate enrichment succeeded
                recommendation.status = RecommendationStatus.COMPLETED_WITH_ENRICHMENT
                session.add(recommendation)
                session.commit()
                session.refresh(recommendation)
                
                return RecommendationResponse.success_enriched(enriched)
            
            except Exception as enrich_error:
                logger.warning(f"Enrichment failed for user {request.user_id}: {enrich_error}")
                # Return basic recommendations without enrichment
                return RecommendationResponse.success(top_recommendations.to_dict(orient="records"))
            
        except ValueError as e:
            logger.error(f"Validation failed for user {request.user_id}: {e}")
            return RecommendationResponse.error(f"Invalid input data: {str(e)}")
        except Exception as e:
            logger.exception(f"Unexpected error in recommendation engine for user {request.user_id}")
            return RecommendationResponse.error(f"System error occurred: {str(e)}")
    
    def _select_top_recommendations(self, scored_universities: pd.DataFrame) -> pd.DataFrame:
        """Select top recommendations by classification and score."""
        # Remove duplicates and sort by classification and score
        scored_universities = scored_universities.drop_duplicates()
        
        # Group by classification and select top 2 from each category
        # Sort by classification first, then by school_size (descending for larger schools first),
        # then by university_score as a tiebreaker
        sort_columns = ["classification"]
        sort_ascending = [True]
        
        # Add school_size to sorting if it exists in the dataframe
        if "school_size" in scored_universities.columns:
            sort_columns.append("school_size")
            sort_ascending.append(False)  # Descending for larger schools first
        
        sort_columns.append("university_score")
        sort_ascending.append(False)  # Descending for higher scores
        
        top_recommendations = (
            scored_universities.sort_values(
                sort_columns, 
                ascending=sort_ascending
            )
            .groupby("classification", group_keys=False)
            .head(2)
        )
        
        return top_recommendations


def create_recommendation_request(
    academic_profile: Dict[str, Any], 
    student_preferences: Dict[str, Any], 
    user_id: str
) -> RecommendationRequest:
    """Factory function to create RecommendationRequest from raw data."""
    
    # Create academic profile
    academic = AcademicProfile(
        gpa=academic_profile.get("GPA", 0),
        sat_score=academic_profile.get("SAT", 0) or None,
        act_score=academic_profile.get("ACT", 0) or None
    )
    
    # Extract preferences
    academics = student_preferences.get("academics", {})
    geography = student_preferences.get("geography", {})
    athletics = student_preferences.get("athletics", {})
    
    preferences = StudentPreferences(
        majors=academics.get("major", []),
        preferred_states=geography.get("state"),  # Let __post_init__ handle validation
        campus_size=geography.get("campusSize"),
        campus_setting=geography.get("urbanRural"),
        course_rigor=student_preferences.get("course_rigor"),
        athletics=athletics.get("collegiate", []),
        extracurriculars=student_preferences.get("extracurriculars", [])
    )
    
    return RecommendationRequest(
        academic_profile=academic,
        preferences=preferences,
        user_id=user_id
    )