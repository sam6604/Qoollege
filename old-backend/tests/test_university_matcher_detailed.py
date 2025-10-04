"""
Detailed test suite for the DatabaseUniversityMatcher component.

This file provides comprehensive testing for:
- SQL query building
- Parameter validation
- Search criteria construction
- State preference handling
- Major matching with CIP codes
"""

import pytest
import pandas as pd
import uuid
from unittest.mock import Mock, MagicMock, patch
from sqlalchemy import text

from app.support.university_matcher import DatabaseUniversityMatcher
from app.support.recommendation_engine import (
    RecommendationRequest,
    AcademicProfile,
    StudentPreferences
)


class TestDatabaseUniversityMatcher:
    """Test DatabaseUniversityMatcher functionality."""
    
    def test_matcher_initialization(self):
        """Test matcher initialization with and without repository."""
        # Without repository
        matcher1 = DatabaseUniversityMatcher()
        assert matcher1.university_repository is None
        
        # With repository
        mock_repo = Mock()
        matcher2 = DatabaseUniversityMatcher(mock_repo)
        assert matcher2.university_repository is mock_repo
    
    def test_build_query_parameters_complete(self):
        """Test building complete query parameters."""
        matcher = DatabaseUniversityMatcher()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(
                gpa=3.75,
                sat_score=1450,
                act_score=33
            ),
            preferences=StudentPreferences(
                majors=["Computer Science"],
                preferred_states=["CA", "NY", "TX"],
                campus_size="15000",
                campus_setting="Urban",
                course_rigor="Rigorous",
                athletics=[{"sport": "Basketball"}, {"sport": "Swimming"}],
                extracurriculars=["Drama Club", "Chess Club"],
                school_type=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        cip_pattern = "11.01%|11.02%"
        params = matcher._build_query_parameters(request, cip_pattern)
        
        # Verify all parameters are present
        assert params['cip_pattern'] == cip_pattern
        assert params['campus_size_param'] == "15000"
        assert params['campus_size_numeric'] == 15000
        assert params['campus_setting_param'] == "Urban"
        assert params['course_rigor_param'] == False  # "Rigorous" not in ["true", "1", "yes"]
        assert params['course_rigor_enabled'] is True
        assert params['preferred_states'] == ["CA", "NY", "TX"]
        assert params['student_sat'] == 1450
        assert params['student_act'] == 33
        assert params['student_gpa'] == 3.75
        assert "Basketball" in params['athletics_list']
        assert "Swimming" in params['athletics_list']
        assert "Drama Club" in params['extracurriculars_list']
        assert "Chess Club" in params['extracurriculars_list']
    
    def test_build_query_parameters_minimal(self):
        """Test building query parameters with minimal input."""
        matcher = DatabaseUniversityMatcher()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.0),
            preferences=StudentPreferences(majors=["Art"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        params = matcher._build_query_parameters(request, "")
        
        # Verify defaults are applied
        assert params['cip_pattern'] == ""
        assert params['campus_size_param'] == ""
        assert params['campus_size_numeric'] == 0
        assert params['campus_setting_param'] == ""
        assert params['course_rigor_enabled'] is False
        assert params['preferred_states'] == []
        assert params['student_sat'] == 0
        assert params['student_act'] == 0
        assert params['student_gpa'] == 3.0
        assert params['athletics_list'] == []
        assert params['extracurriculars_list'] == []
    
    def test_build_query_parameters_validation(self):
        """Test parameter validation and sanitization."""
        matcher = DatabaseUniversityMatcher()
        
        # Test with invalid values
        request = RecommendationRequest(
            academic_profile=AcademicProfile(
                gpa=5.5,  # Above max
                sat_score=2000,  # Above max
                act_score=50  # Above max
            ),
            preferences=StudentPreferences(majors=["Math"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        params = matcher._build_query_parameters(request, "")
        
        # Values should be clamped to valid ranges
        assert params['student_gpa'] <= 4.0
        assert params['student_sat'] <= 1600
        assert params['student_act'] <= 36
    
    def test_campus_size_numeric_mapping(self):
        """Test campus size to numeric value mapping."""
        matcher = DatabaseUniversityMatcher()
        
        test_cases = [
            ("5000", 5000),
            ("10000", 10000), 
            ("15000", 15000),
            ("", 0),
            (None, 0)
        ]
        
        for size_input, expected_numeric in test_cases:
            request = RecommendationRequest(
                academic_profile=AcademicProfile(gpa=3.0),
                preferences=StudentPreferences(
                    majors=["Math"],
                    campus_size=size_input,
                    school_type=None
                ),
                user_id=str(uuid.uuid4())
            )
            
            params = matcher._build_query_parameters(request, "")
            assert params['campus_size_numeric'] == expected_numeric
    
    def test_athletics_list_processing(self):
        """Test processing of athletics preferences."""
        matcher = DatabaseUniversityMatcher()
        
        # Test with various athletics formats
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.0),
            preferences=StudentPreferences(
                majors=["Math"],
                athletics=[
                    {"sport": "Basketball"},
                    {"sport": "Swimming"},
                    {"sport": "  Tennis  "},  # With whitespace
                    {"sport": ""},  # Empty
                    {"other": "Invalid"}  # Missing 'sport' key
                ],
                school_type=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        params = matcher._build_query_parameters(request, "")
        
        # Should only include valid sports
        assert "Basketball" in params['athletics_list']
        assert "Swimming" in params['athletics_list']
        assert "Tennis" in params['athletics_list']
        assert "" not in params['athletics_list']
        assert len(params['athletics_list']) == 3
    
    def test_build_search_criteria(self):
        """Test search criteria building."""
        matcher = DatabaseUniversityMatcher()
        
        academic_profile = AcademicProfile(gpa=3.5, sat_score=1400)
        preferences = StudentPreferences(
            majors=["Computer Science"],
            preferred_states=["CA"],
            school_type=None
        )
        
        with patch('app.support.university_matcher.get_cip_themes') as mock_themes:
            mock_themes.return_value = [
                {"theme": "Computer Science", "cip_codes": ["11.01", "11.02"]}
            ]
            
            criteria = matcher.build_search_criteria(academic_profile, preferences)
            
            assert 'cip_pattern' in criteria
            assert 'preferred_states' in criteria
            assert criteria['preferred_states'] == ["CA"]
            assert criteria['student_gpa'] == 3.5
            assert criteria['student_sat'] == 1400
    
    @patch('app.support.university_matcher.engine')
    def test_find_matching_universities_success(self, mock_engine):
        """Test successful university matching."""
        matcher = DatabaseUniversityMatcher()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(
                majors=["Computer Science"],
                preferred_states=["CA", "NY"],
                school_type=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        # Mock database connection and results
        mock_connection = MagicMock()
        mock_result = MagicMock()
        mock_result.fetchall.return_value = [
            {'id': '1', 'name': 'Stanford', 'state': 'CA', 'location_match': True},
            {'id': '2', 'name': 'MIT', 'state': 'MA', 'location_match': False}
        ]
        mock_result.keys.return_value = ['id', 'name', 'state', 'location_match']
        mock_connection.execute.return_value = mock_result
        mock_engine.connect.return_value.__enter__.return_value = mock_connection
        
        with patch('app.support.university_matcher.get_cip_themes') as mock_themes:
            mock_themes.return_value = [
                {"theme": "Computer Science", "cip_codes": ["11.01"]}
            ]
            
            df = matcher.find_matching_universities(request)
            
            assert len(df) == 2
            assert df.iloc[0]['name'] == 'Stanford'
            assert bool(df.iloc[0]['location_match']) is True  # Handle np.True_
            assert df.iloc[1]['name'] == 'MIT'
            assert bool(df.iloc[1]['location_match']) is False  # Handle np.False_
            assert 'cip_pattern' in df.attrs
    
    @patch('app.support.university_matcher.engine')
    def test_find_matching_universities_empty_result(self, mock_engine):
        """Test when no universities match criteria."""
        matcher = DatabaseUniversityMatcher()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=2.0, sat_score=800),
            preferences=StudentPreferences(majors=["Underwater Basketweaving"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        # Mock empty database results
        mock_connection = MagicMock()
        mock_result = MagicMock()
        mock_result.fetchall.return_value = []
        mock_result.keys.return_value = []
        mock_connection.execute.return_value = mock_result
        mock_engine.connect.return_value.__enter__.return_value = mock_connection
        
        with patch('app.support.university_matcher.get_cip_themes') as mock_themes:
            mock_themes.return_value = []
            
            df = matcher.find_matching_universities(request)
            
            assert len(df) == 0
            assert df.empty


class TestSQLQueryGeneration:
    """Test SQL query generation."""
    
    def test_build_university_query_structure(self):
        """Test that the SQL query has the correct structure."""
        matcher = DatabaseUniversityMatcher()
        
        query = matcher._build_university_query()
        query_text = str(query)
        
        # Verify key SQL components are present
        assert "SELECT" in query_text
        assert "DISTINCT" in query_text
        assert "FROM universities u" in query_text
        assert "JOIN programs p" in query_text
        assert "WHERE" in query_text
        assert "u.status = 'PUBLISHED'" in query_text
        assert "p.cip_code IS NOT NULL" in query_text
    
    def test_query_match_columns(self):
        """Test that all match columns are included in query."""
        matcher = DatabaseUniversityMatcher()
        
        query_text = str(matcher._build_university_query())
        
        # Verify all match columns are present
        match_columns = [
            'major_match',
            'campus_size_match',
            'campus_setting_match',
            'location_match',
            'course_rigor_match',
            'sat_requirement_met',
            'act_requirement_met',
            'gpa_requirement_met',
            'athletics_match',
            'extracurricular_match'
        ]
        
        for column in match_columns:
            assert column in query_text
    
    def test_query_parameterization(self):
        """Test that query uses proper parameterization."""
        matcher = DatabaseUniversityMatcher()
        
        query_text = str(matcher._build_university_query())
        
        # Check for parameter placeholders
        parameters = [
            ':cip_pattern',
            ':campus_size_param',
            ':campus_size_numeric',
            ':campus_setting_param',
            ':preferred_states',
            ':course_rigor_enabled',
            ':course_rigor_param',
            ':student_sat',
            ':student_act',
            ':student_gpa',
            ':athletics_list',
            ':extracurriculars_list'
        ]
        
        for param in parameters:
            assert param in query_text


class TestStatePreferenceLogic:
    """Test state preference handling specifically."""
    
    def test_no_state_preferences(self):
        """Test when no state preferences are specified."""
        matcher = DatabaseUniversityMatcher()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5),
            preferences=StudentPreferences(
                majors=["Math"],
                preferred_states=None,  # No preferences
                school_type=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        params = matcher._build_query_parameters(request, "")
        
        assert params['preferred_states'] == []
        # With empty array, the SQL should return TRUE for all universities
    
    def test_single_state_preference(self):
        """Test with a single state preference."""
        matcher = DatabaseUniversityMatcher()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5),
            preferences=StudentPreferences(
                majors=["Math"],
                preferred_states=["CA"],
                school_type=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        params = matcher._build_query_parameters(request, "")
        
        assert params['preferred_states'] == ["CA"]
    
    def test_multiple_state_preferences(self):
        """Test with multiple state preferences."""
        matcher = DatabaseUniversityMatcher()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5),
            preferences=StudentPreferences(
                majors=["Math"],
                preferred_states=["CA", "NY", "TX", "FL", "WA"],
                school_type=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        params = matcher._build_query_parameters(request, "")
        
        assert params['preferred_states'] == ["CA", "NY", "TX", "FL", "WA"]
        assert len(params['preferred_states']) == 5
    
    def test_state_preference_sql_logic(self):
        """Test the SQL logic for state preferences."""
        matcher = DatabaseUniversityMatcher()
        query_text = str(matcher._build_university_query())
        
        # Verify the CASE statement for location_match
        assert "location_match" in query_text
        assert "array_length(CAST(:preferred_states AS text[]), 1) IS NULL" in query_text
        assert "u.state = ANY(CAST(:preferred_states AS text[]))" in query_text
        
        # The logic should be:
        # - If preferred_states is NULL/empty -> TRUE (all match)
        # - Otherwise -> check if state is in the array


class TestCIPCodeMatching:
    """Test CIP code matching for majors."""
    
    def test_cip_pattern_generation_single_major(self):
        """Test CIP pattern generation for single major."""
        # Mock the module-level mapping
        with patch('app.support.university_matcher.major_to_cip_mapping', [
            {"theme": "Computer Science", "cip_codes": ["11.01", "11.02", "11.07"]}
        ]):
            matcher = DatabaseUniversityMatcher()
            
            request = RecommendationRequest(
                academic_profile=AcademicProfile(gpa=3.5),
                preferences=StudentPreferences(majors=["Computer Science"], school_type=None),
                user_id=str(uuid.uuid4())
            )
            
            # Build pattern through the actual flow
            criteria = matcher.build_search_criteria(
                request.academic_profile,
                request.preferences
            )
            
            # The pattern should be pipe-separated with % suffix
            assert "11.01%" in criteria['cip_pattern']
            assert "11.02%" in criteria['cip_pattern'] 
            assert "11.07%" in criteria['cip_pattern']
    
    def test_cip_pattern_multiple_majors(self):
        """Test CIP pattern generation for multiple majors."""
        # Mock the module-level mapping
        with patch('app.support.university_matcher.major_to_cip_mapping', [
            {"theme": "Computer Science", "cip_codes": ["11.01"]},
            {"theme": "Engineering", "cip_codes": ["14.01", "14.02"]},
            {"theme": "Math", "cip_codes": ["27.01"]}
        ]):
            matcher = DatabaseUniversityMatcher()
            
            request = RecommendationRequest(
                academic_profile=AcademicProfile(gpa=3.5),
                preferences=StudentPreferences(
                    majors=["Computer Science", "Engineering", "Math"],
                    school_type=None
                ),
                user_id=str(uuid.uuid4())
            )
            
            criteria = matcher.build_search_criteria(
                request.academic_profile,
                request.preferences
            )
            
            # Should combine all CIP codes
            assert "11.01%" in criteria['cip_pattern']
            assert "14.01%" in criteria['cip_pattern']
            assert "14.02%" in criteria['cip_pattern']
            assert "27.01%" in criteria['cip_pattern']
    
    @patch('app.support.university_matcher.get_cip_themes')
    def test_cip_pattern_unknown_major(self, mock_themes):
        """Test CIP pattern when major is not in the mapping."""
        matcher = DatabaseUniversityMatcher()
        
        mock_themes.return_value = [
            {"theme": "Computer Science", "cip_codes": ["11.01"]}
        ]
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5),
            preferences=StudentPreferences(majors=["Underwater Basketweaving"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        criteria = matcher.build_search_criteria(
            request.academic_profile,
            request.preferences
        )
        
        # Should return empty pattern
        assert criteria['cip_pattern'] == ""


if __name__ == "__main__":
    pytest.main([__file__, "-v"])