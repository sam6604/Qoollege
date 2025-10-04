"""
Pytest configuration and fixtures for testing.
"""
import pytest
from unittest.mock import Mock, patch
from typing import List, Dict, Any
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.models.recommendation_models import (
    AcademicProfile, StudentPreferences, RecommendationRequest,
    UniversityMatch, UniversityScores, ClassificationType
)
from app.support.recommendation_engine import RecommendationEngine, ScoreCalculator
from app.support.university_matcher import UniversityMatcher
from app.support.recommendation_enricher import RecommendationEnricher
from app.support.recommendation_persister import RecommendationPersister


@pytest.fixture
def sample_academic_profile():
    """Sample academic profile for testing."""
    return AcademicProfile(
        gpa=3.7,
        sat_score=1450,
        act_score=None,
        course_rigor=True,
        class_rank_percentile=85.0
    )


@pytest.fixture
def sample_student_preferences():
    """Sample student preferences for testing."""
    return StudentPreferences(
        majors=["Computer Science", "Software Engineering"],
        preferred_states=["CA", "NY"],
        campus_size="medium",
        campus_setting="urban",
        school_type="public",
        athletics=["basketball", "tennis"],
        extracurriculars=["debate", "robotics"],
        max_tuition=50000.0
    )


@pytest.fixture
def sample_recommendation_request(sample_academic_profile, sample_student_preferences):
    """Sample recommendation request for testing."""
    return RecommendationRequest(
        user_id="test-user-123",
        academic_profile=sample_academic_profile,
        preferences=sample_student_preferences,
        max_results=20,
        include_reach_schools=True
    )


@pytest.fixture
def sample_university_scores():
    """Sample university scores for testing."""
    return UniversityScores(
        academic_score=85.0,
        preferences_score=75.0,
        activities_score=65.0,
        university_score=76.0  # Weighted average: 0.4*85 + 0.3*75 + 0.3*65
    )


@pytest.fixture
def sample_university_match(sample_university_scores):
    """Sample university match for testing."""
    return UniversityMatch(
        id="test-university-1",
        name="Test University",
        state="CA",
        school_size=15000,
        campus_setting="urban",
        
        # Match indicators
        major_match=True,
        campus_size_match=True,
        campus_setting_match=True,
        location_match=True,
        athletics_match=True,
        extracurricular_match=False,
        course_rigor_match=True,
        
        # Requirements
        sat_requirement_met=True,
        act_requirement_met=True,
        gpa_requirement_met=True,
        
        scores=sample_university_scores,
        classification=ClassificationType.SAFETY,
        
        programs=["Computer Science", "Software Engineering"],
        athletics=["basketball", "tennis", "soccer"],
        extracurriculars=["robotics", "chess club"],
        reasons=["Strong CS program", "Good location match"],
        suggestions=["Consider applying early action"]
    )


@pytest.fixture
def mock_university_matcher():
    """Mock university matcher for testing."""
    matcher = Mock(spec=UniversityMatcher)
    return matcher


@pytest.fixture
def mock_score_calculator():
    """Mock score calculator for testing."""
    calculator = Mock(spec=ScoreCalculator)
    return calculator


@pytest.fixture
def mock_recommendation_enricher():
    """Mock recommendation enricher for testing."""
    enricher = Mock(spec=RecommendationEnricher)
    return enricher


@pytest.fixture
def mock_recommendation_persister():
    """Mock recommendation persister for testing."""
    persister = Mock(spec=RecommendationPersister)
    return persister


@pytest.fixture
def recommendation_engine(
    mock_university_matcher,
    mock_score_calculator, 
    mock_recommendation_enricher,
    mock_recommendation_persister
):
    """Recommendation engine with mocked dependencies."""
    return RecommendationEngine(
        matcher=mock_university_matcher,
        scorer=mock_score_calculator,
        enricher=mock_recommendation_enricher,
        persister=mock_recommendation_persister
    )


@pytest.fixture
def sample_universities_data():
    """Sample university data for testing."""
    return [
        {
            "id": "university-1",
            "name": "Stanford University",
            "state": "CA",
            "campus_setting": "suburban",
            "school_size": 17000,
            "major_match": True,
            "location_match": True,
            "gpa_requirement_met": True,
            "sat_requirement_met": True
        },
        {
            "id": "university-2", 
            "name": "MIT",
            "state": "MA",
            "campus_setting": "urban",
            "school_size": 11000,
            "major_match": True,
            "location_match": False,
            "gpa_requirement_met": True,
            "sat_requirement_met": True
        },
        {
            "id": "university-3",
            "name": "UC Berkeley",
            "state": "CA",
            "campus_setting": "urban", 
            "school_size": 45000,
            "major_match": True,
            "location_match": True,
            "gpa_requirement_met": False,
            "sat_requirement_met": False
        }
    ]


@pytest.fixture
def malicious_sql_inputs():
    """Sample malicious SQL injection inputs for security testing."""
    return [
        "'; DROP TABLE universities; --",
        "' OR 1=1 --",
        "'; INSERT INTO users (username) VALUES ('hacker'); --",
        "' UNION SELECT * FROM user_passwords --",
        "'; DELETE FROM recommendations WHERE user_id='target'; --",
        "<script>alert('xss')</script>",
        "../../etc/passwd",
        "../../../windows/system32/config/sam",
        "'; EXEC xp_cmdshell('dir'); --"
    ]


@pytest.fixture
def invalid_test_data():
    """Invalid data for validation testing.""" 
    return {
        "invalid_gpas": [-1.0, 5.0, float('inf'), float('nan'), None, "invalid"],
        "invalid_sat_scores": [-1, 1700, 399, float('inf'), "invalid"],
        "invalid_act_scores": [-1, 37, 0, float('inf'), "invalid"],
        "invalid_states": ["", "X", "XXX", 123, None, "invalid-state"],
        "invalid_emails": ["notanemail", "@domain.com", "user@", "", None],
        "invalid_user_ids": ["", None, " ", "\t", "\n"]
    }


# Performance testing fixtures
@pytest.fixture
def large_dataset():
    """Large dataset for performance testing."""
    universities = []
    for i in range(1000):
        universities.append({
            "id": f"university-{i}",
            "name": f"University {i}",
            "state": ["CA", "NY", "TX", "FL", "MA"][i % 5],
            "campus_setting": ["urban", "suburban", "rural"][i % 3],
            "school_size": 10000 + (i * 50),
            "major_match": i % 2 == 0,
            "location_match": i % 3 == 0,
            "gpa_requirement_met": i % 4 != 3,
            "sat_requirement_met": i % 5 != 4
        })
    return universities


# Database fixtures (if needed)
@pytest.fixture(scope="session")
def test_engine():
    """Test database engine (in-memory SQLite for testing)."""
    engine = create_engine("sqlite:///:memory:", echo=False)
    return engine


@pytest.fixture
def test_session(test_engine):
    """Test database session."""
    TestSessionLocal = sessionmaker(bind=test_engine)
    session = TestSessionLocal()
    try:
        yield session
    finally:
        session.close()


# Mock external services
@pytest.fixture
def mock_external_api():
    """Mock external API responses."""
    with patch('requests.get') as mock_get, \
         patch('requests.post') as mock_post:
        
        # Configure mock responses
        mock_get.return_value.status_code = 200
        mock_get.return_value.json.return_value = {"status": "success"}
        
        mock_post.return_value.status_code = 200
        mock_post.return_value.json.return_value = {"status": "success"}
        
        yield {"get": mock_get, "post": mock_post}