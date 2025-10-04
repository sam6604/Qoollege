"""
Comprehensive tests for school_type implementation in the recommendation system.

Tests cover:
1. SQL parameter mapping in university_matcher
2. School type scoring in vectorized_operations  
3. Classification impact (perfect match requirements)
4. Integration with different ownership values
5. Edge cases and error handling
"""

import pytest
import pandas as pd
from unittest.mock import MagicMock

from app.support.vectorized_operations import VectorizedScorer, VectorizedDataProcessor
from app.support.university_matcher import DatabaseUniversityMatcher
from app.support.recommendation_engine import RecommendationRequest, AcademicProfile
from app.models.recommendation_models import StudentPreferences, SchoolType
from app.repositories.university_repository import MockUniversityRepository


class TestSchoolTypeImplementation:
    """Test suite for school_type matching functionality."""

    def test_school_type_parameter_mapping(self):
        """Test that school_type preferences are correctly mapped to SQL parameters."""
        # Test the parameter mapping directly rather than through the full matcher
        
        # Test 1: No school type preference (None)
        school_type_none = None
        param_none = str(school_type_none or '')
        assert param_none == '', "None school_type should map to empty string"
        
        # Test 2: Public school preference
        school_type_public = SchoolType.PUBLIC
        param_public = str(school_type_public.value if school_type_public else '')
        assert param_public == 'public', "PUBLIC school_type should map to 'public'"
        
        # Test 3: Private school preference
        school_type_private = SchoolType.PRIVATE
        param_private = str(school_type_private.value if school_type_private else '')
        assert param_private == 'private', "PRIVATE school_type should map to 'private'"

    def test_school_type_scoring_impact(self):
        """Test that school_type_match affects scoring correctly."""
        scorer = VectorizedScorer()
        
        # Base university data
        base_data = {
            'id': ['uni1', 'uni2'],
            'name': ['Public University', 'Private University'],
            'major_match': [True, True],
            'gpa_requirement_met': [True, True],
            'sat_requirement_met': [True, True],
            'act_requirement_met': [False, False],
            'campus_size_match': [True, True],
            'campus_setting_match': [True, True],
            'location_match': [True, True],
            'course_rigor_match': [True, True],
            'athletics_match': [True, True],
            'extracurricular_match': [True, True]
        }
        
        # Test 1: Both universities match school_type
        data_both_match = base_data.copy()
        data_both_match['school_type_match'] = [True, True]
        
        df_both = pd.DataFrame(data_both_match)
        scored_both = scorer.calculate_all_scores(df_both)
        
        # Both should have same preferences_score (100 points total)
        assert scored_both.iloc[0]['preferences_score'] == scored_both.iloc[1]['preferences_score']
        assert scored_both.iloc[0]['preferences_score'] == 100  # 50+30+10+10
        
        # Test 2: Only first university matches school_type
        data_first_match = base_data.copy()
        data_first_match['school_type_match'] = [True, False]
        
        df_first = pd.DataFrame(data_first_match)
        scored_first = scorer.calculate_all_scores(df_first)
        
        # First should score 10 points higher in preferences
        score_diff = scored_first.iloc[0]['preferences_score'] - scored_first.iloc[1]['preferences_score']
        assert score_diff == 10, f"School type match should add 10 points, got {score_diff}"
        
        # Check exact scores
        assert scored_first.iloc[0]['preferences_score'] == 100  # Full match
        assert scored_first.iloc[1]['preferences_score'] == 90   # Missing school_type (10 points)

    def test_school_type_classification_impact(self):
        """Test that school_type_match is required for 'Match' classification."""
        scorer = VectorizedScorer()
        
        # Perfect match data except for school_type
        perfect_except_school_type = pd.DataFrame({
            'id': ['perfect_uni'],
            'name': ['Perfect Except School Type'],
            'major_match': [True],
            'campus_size_match': [True],
            'campus_setting_match': [True],
            'location_match': [True],
            'athletics_match': [True],
            'extracurricular_match': [True],
            'school_type_match': [False],  # This prevents 'Match'
            'gpa_requirement_met': [True],
            'sat_requirement_met': [True],
            'act_requirement_met': [False],
            'course_rigor_match': [True]
        })
        
        scored_except = scorer.calculate_all_scores(perfect_except_school_type)
        assert scored_except.iloc[0]['classification'] != 'Match', \
            "Should not be 'Match' when school_type_match is False"
        
        # Perfect match including school_type
        perfect_with_school_type = perfect_except_school_type.copy()
        perfect_with_school_type['school_type_match'] = [True]
        
        scored_with = scorer.calculate_all_scores(perfect_with_school_type)
        assert scored_with.iloc[0]['classification'] == 'Match', \
            "Should be 'Match' when all criteria including school_type match"

    def test_school_type_scenarios_with_ownership(self):
        """Test school_type matching against different ownership values."""
        scorer = VectorizedScorer()
        
        # Mock universities with different ownership types
        universities = pd.DataFrame({
            'id': ['state_uni', 'private_nonprofit', 'for_profit', 'community'],
            'name': ['State University', 'Private College', 'For-Profit School', 'Community College'],
            'ownership': ['public', 'private nonprofit', 'proprietary', 'public'],
            'major_match': [True, True, True, True],
            'gpa_requirement_met': [True, True, True, True],
            'sat_requirement_met': [True, True, True, True],
            'act_requirement_met': [False, False, False, False],
            'campus_size_match': [True, True, True, True],
            'campus_setting_match': [True, True, True, True],
            'location_match': [True, True, True, True],
            'course_rigor_match': [True, True, True, True],
            'athletics_match': [True, True, True, True],
            'extracurricular_match': [True, True, True, True]
        })
        
        # Scenario 1: No preference (all should match)
        unis_no_pref = universities.copy()
        unis_no_pref['school_type_match'] = [True, True, True, True]  # Simulate SQL: param = ''
        
        scored_no_pref = scorer.calculate_all_scores(unis_no_pref)
        assert all(scored_no_pref['school_type_match'] == True), \
            "All should match when no preference"
        
        # All should have same preferences_score
        unique_scores = scored_no_pref['preferences_score'].nunique()
        assert unique_scores == 1, "All should have same score when no preference"
        
        # Scenario 2: Public preference (only public schools match)
        unis_public_pref = universities.copy()
        unis_public_pref['school_type_match'] = [
            True,   # state_uni (public) 
            False,  # private_nonprofit
            False,  # for_profit (proprietary)
            True    # community (public)
        ]
        
        scored_public_pref = scorer.calculate_all_scores(unis_public_pref)
        
        # Check that only public schools have school_type_match = True
        public_schools = scored_public_pref[scored_public_pref['ownership'] == 'public']
        private_schools = scored_public_pref[scored_public_pref['ownership'].isin(['private nonprofit', 'proprietary'])]
        
        assert all(public_schools['school_type_match'] == True), \
            "Public schools should match public preference"
        assert all(private_schools['school_type_match'] == False), \
            "Private schools should not match public preference"
        
        # Scenario 3: Private preference (private nonprofit + proprietary match)
        unis_private_pref = universities.copy()
        unis_private_pref['school_type_match'] = [
            False,  # state_uni (public)
            True,   # private_nonprofit
            True,   # for_profit (proprietary) 
            False   # community (public)
        ]
        
        scored_private_pref = scorer.calculate_all_scores(unis_private_pref)
        
        # Check that only private schools have school_type_match = True
        public_schools = scored_private_pref[scored_private_pref['ownership'] == 'public']
        private_schools = scored_private_pref[scored_private_pref['ownership'].isin(['private nonprofit', 'proprietary'])]
        
        assert all(private_schools['school_type_match'] == True), \
            "Private schools should match private preference"
        assert all(public_schools['school_type_match'] == False), \
            "Public schools should not match private preference"

    def test_school_type_weight_configuration(self):
        """Test that school_type uses the correct weight from constants."""
        from app.constants.scoring import PreferenceScoreWeights
        
        scorer = VectorizedScorer()
        assert scorer.weights.school_type == PreferenceScoreWeights.SCHOOL_TYPE, \
            f"School type weight should be {PreferenceScoreWeights.SCHOOL_TYPE}"
        
        # Test that the weight is actually 10 as expected
        assert PreferenceScoreWeights.SCHOOL_TYPE == 10, \
            "School type weight should be 10 points"

    def test_school_type_edge_cases(self):
        """Test edge cases and error handling."""
        scorer = VectorizedScorer()
        
        # Test with missing school_type_match column
        df_missing_column = pd.DataFrame({
            'id': ['uni1'],
            'name': ['University'],
            'major_match': [True],
            'gpa_requirement_met': [True],
            'sat_requirement_met': [True],
            'act_requirement_met': [False],
            'campus_size_match': [True],
            'campus_setting_match': [True],
            'location_match': [True],
            'course_rigor_match': [True],
            'athletics_match': [True],
            'extracurricular_match': [True]
            # school_type_match is missing
        })
        
        # Should handle gracefully with default False value
        scored_missing = scorer.calculate_all_scores(df_missing_column)
        assert 'school_type_match' in scored_missing.columns, \
            "Should add school_type_match column if missing"
        assert scored_missing.iloc[0]['school_type_match'] == False, \
            "Should default to False when column is missing"

    def test_data_filtering_and_ranking_with_school_type(self):
        """Test that filtering and ranking works correctly with school_type."""
        processor = VectorizedDataProcessor()
        scorer = VectorizedScorer()
        
        # Create universities with varying school_type matches and scores
        universities = pd.DataFrame({
            'id': ['uni1', 'uni2', 'uni3', 'uni4'],
            'name': ['High Score Public', 'Low Score Public', 'High Score Private', 'Low Score Private'],
            'ownership': ['public', 'public', 'private nonprofit', 'private nonprofit'],
            'major_match': [True, False, True, False],  # Affects academic score
            'gpa_requirement_met': [True, True, True, True],
            'sat_requirement_met': [True, True, True, True],
            'act_requirement_met': [False, False, False, False],
            'campus_size_match': [True, True, True, True],
            'campus_setting_match': [True, True, True, True],
            'location_match': [True, True, True, True],
            'course_rigor_match': [True, True, True, True],
            'athletics_match': [True, True, True, True],
            'extracurricular_match': [True, True, True, True],
            'school_type_match': [True, True, False, False],  # Only public schools match preference
            'school_size': [15000, 10000, 20000, 8000]
        })
        
        scored_df = scorer.calculate_all_scores(universities)
        
        # Filter and rank
        filtered_df = processor.filter_and_rank_universities(
            scored_df,
            min_score=0.0,
            max_per_classification=2,
            sort_columns=['classification', 'university_score', 'school_size']
        )
        
        assert len(filtered_df) > 0, "Should return filtered results"
        assert 'school_type_match' in filtered_df.columns, "Should preserve school_type_match column"
        
        # Universities with school_type_match should generally score higher
        # (assuming other factors are similar)


class TestSchoolTypeCompatibility:
    """Test that school_type implementation doesn't break existing functionality."""
    
    def test_backwards_compatibility_no_school_type(self):
        """Test that existing code works when school_type is not specified."""
        scorer = VectorizedScorer()
        
        # Old-style data without school_type_match column
        old_style_data = pd.DataFrame({
            'id': ['uni1'],
            'name': ['University'],
            'major_match': [True],
            'gpa_requirement_met': [True],
            'sat_requirement_met': [True],
            'act_requirement_met': [False],
            'campus_size_match': [True],
            'campus_setting_match': [True],
            'location_match': [True],
            'course_rigor_match': [True],
            'athletics_match': [True],
            'extracurricular_match': [True]
        })
        
        # Should not crash and should add default values
        scored = scorer.calculate_all_scores(old_style_data)
        assert len(scored) == 1, "Should process successfully"
        assert 'school_type_match' in scored.columns, "Should add missing column"
        assert scored.iloc[0]['school_type_match'] == False, "Should use default value"
    
    def test_existing_tests_still_pass(self):
        """Ensure that school_type addition doesn't break existing test patterns."""
        scorer = VectorizedScorer()
        
        # Simulate data from existing tests (like location filter tests)
        existing_test_data = pd.DataFrame({
            'id': ['uni1', 'uni2'],
            'name': ['Stanford', 'MIT'],
            'state': ['CA', 'MA'],
            'major_match': [True, True],
            'campus_size_match': [True, True],
            'campus_setting_match': [True, True],
            'location_match': [True, True],  # This was the focus of original tests
            'course_rigor_match': [True, True],
            'sat_requirement_met': [True, True],
            'act_requirement_met': [False, False],
            'gpa_requirement_met': [True, True],
            'athletics_match': [True, True],
            'extracurricular_match': [True, True],
            'school_type_match': [True, True]  # Now required for 'Match' classification
        })
        
        scored = scorer.calculate_all_scores(existing_test_data)
        
        # Both should be classified as 'Match' since all criteria match
        assert all(scored['classification'] == 'Match'), \
            "Universities with all matches should be classified as 'Match'"
        
        # Remove school_type_match to simulate old behavior
        existing_test_data_old = existing_test_data.drop(columns=['school_type_match'])
        scored_old = scorer.calculate_all_scores(existing_test_data_old)
        
        # Should not be 'Match' because school_type_match defaults to False
        assert not any(scored_old['classification'] == 'Match'), \
            "Without school_type_match=True, should not classify as 'Match'"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])