"""
Test to verify if the recommendation engine is incorrectly filtering universities 
based on location match when no location preference is provided.
"""

import pytest
import pandas as pd
import numpy as np
from unittest.mock import MagicMock, patch
from app.support.recommendation_v2_optimized import OptimizedRecommendationEngine
from app.support.recommendation_engine import RecommendationRequest, AcademicProfile, StudentPreferences
from app.support.vectorized_operations import VectorizedScorer, VectorizedDataProcessor


class TestLocationFilteringIssue:
    """Test suite to identify location filtering issues in recommendations."""
    
    def test_recommendations_without_location_preference(self):
        """
        Test that universities are recommended even when no location preference is provided.
        This test checks if the system incorrectly filters out universities when 
        location_match is False due to no preferred states being specified.
        """
        # Create a request with NO location preferences
        request = RecommendationRequest(
            academic_profile=AcademicProfile(
                gpa=3.5,
                sat_score=1200,
                act_score=None
            ),
            preferences=StudentPreferences(
                majors=["Computer Science"],
                preferred_states=[],  # Empty list - no location preference
                campus_size="Large",
                campus_setting="Urban",
                course_rigor=None,
                athletics=[],
                extracurriculars=[]
            ),
            user_id="test_user_123"
        )
        
        # Create mock university data
        mock_universities = pd.DataFrame({
            'id': ['uni1', 'uni2', 'uni3', 'uni4'],
            'name': ['Uni A', 'Uni B', 'Uni C', 'Uni D'],
            'state': ['CA', 'NY', 'TX', 'FL'],
            'school_size': [15000, 20000, 25000, 18000],
            'campus_setting': ['Urban', 'Urban', 'Suburban', 'Urban'],
            
            # Match flags - note that location_match is False for all since no preference
            'major_match': [True, True, True, False],
            'campus_size_match': [True, True, True, True],
            'campus_setting_match': [True, True, False, True],
            'location_match': [False, False, False, False],  # All False - no preference given
            'course_rigor_match': [False, False, False, False],
            'sat_requirement_met': [True, True, True, True],
            'act_requirement_met': [False, False, False, False],
            'gpa_requirement_met': [True, True, True, True],
            'athletics_match': [False, False, False, False],
            'extracurricular_match': [False, False, False, False],
            'school_type_match': [True, True, True, True]  # TRUE when no preference
        })
        
        # Test the vectorized scorer
        scorer = VectorizedScorer()
        scored_df = scorer.calculate_all_scores(mock_universities)
        
        print("\n=== SCORING RESULTS ===")
        print(f"Universities scored: {len(scored_df)}")
        print("\nScore Summary:")
        print(scored_df[['name', 'university_score', 'classification', 'location_match']].to_string())
        
        # Verify that universities are not classified as "Match" just because location_match is False
        assert len(scored_df) == 4, "All universities should be scored"
        
        # Check classifications
        classifications = scored_df['classification'].value_counts()
        print(f"\nClassification distribution: {classifications.to_dict()}")
        
        # The issue: perfect_match requires location_match=True, so no "Match" classification
        # when location preference is not specified
        match_count = (scored_df['classification'] == 'Match').sum()
        print(f"\nUniversities classified as 'Match': {match_count}")
        
        # Filter and rank
        processor = VectorizedDataProcessor()
        filtered_df = processor.filter_and_rank_universities(
            scored_df,
            min_score=0.0,
            max_per_classification=2,
            sort_columns=['classification', 'university_score', 'school_size']
        )
        
        print(f"\nFiltered universities: {len(filtered_df)}")
        print("Filtered results:")
        print(filtered_df[['name', 'classification', 'university_score', 'major_match', 'location_match']].to_string())
        
        # ASSERTION: We should get recommendations even without location preference
        assert len(filtered_df) > 0, "Should have recommendations even without location preference"
        
        # Check if good universities (with major match) are included
        major_matched = filtered_df[filtered_df['major_match'] == True]
        assert len(major_matched) > 0, "Should include universities with matching majors"
        
        return scored_df, filtered_df
    
    def test_location_match_logic_in_sql_query(self):
        """
        Test the SQL query logic for location matching.
        The issue is in the SQL query where location_match returns FALSE 
        when no preferred states are provided.
        """
        # Simulate the SQL CASE statement logic
        def sql_location_match_logic(preferred_states, university_state):
            """Simulates the SQL CASE logic for location_match."""
            if preferred_states is None or len(preferred_states) == 0:
                # Current problematic behavior - returns FALSE when no preference
                return False
            else:
                return university_state in preferred_states
        
        # Test cases
        test_cases = [
            ([], "CA", False),  # No preference -> FALSE (problematic)
            (["CA", "NY"], "CA", True),  # Has preference and matches
            (["CA", "NY"], "TX", False),  # Has preference but doesn't match
            (None, "CA", False),  # None preference -> FALSE
        ]
        
        print("\n=== SQL LOCATION MATCH LOGIC TEST ===")
        for states, uni_state, expected in test_cases:
            result = sql_location_match_logic(states, uni_state)
            status = "✓" if result == expected else "✗"
            print(f"{status} preferred_states={states}, uni_state={uni_state} -> {result} (expected: {expected})")
        
        # The fix would be to change the SQL logic to:
        # WHEN no preference THEN TRUE (or neutral/NULL)
        # Instead of: WHEN no preference THEN FALSE
        
    def test_proposed_fix_location_match(self):
        """
        Test the proposed fix where location_match should be TRUE or neutral 
        when no location preference is specified.
        """
        mock_universities = pd.DataFrame({
            'id': ['uni1', 'uni2', 'uni3'],
            'name': ['Uni A', 'Uni B', 'Uni C'],
            'state': ['CA', 'NY', 'TX'],
            'major_match': [True, True, False],
            'campus_size_match': [True, False, True],
            'campus_setting_match': [True, True, False],
            # PROPOSED FIX: When no preference, location_match should be True/neutral
            'location_match': [True, True, True],  # All True when no preference
            'course_rigor_match': [False, False, False],
            'sat_requirement_met': [True, True, True],
            'act_requirement_met': [False, False, False],
            'gpa_requirement_met': [True, True, True],
            'athletics_match': [False, False, False],
            'extracurricular_match': [False, False, False],
            'school_type_match': [True, True, True]  # TRUE when no preference (FIXED!)
        })
        
        scorer = VectorizedScorer()
        scored_df = scorer.calculate_all_scores(mock_universities)
        
        print("\n=== PROPOSED FIX RESULTS ===")
        print("With location_match=True when no preference is given:")
        print(scored_df[['name', 'classification', 'major_match', 'location_match']].to_string())
        
        # Now universities with good matches in other areas can be classified properly
        match_count = (scored_df['classification'] == 'Match').sum()
        print(f"\nUniversities classified as 'Match': {match_count}")
        
        # Better distribution of classifications
        classifications = scored_df['classification'].value_counts()
        print(f"Classification distribution: {classifications.to_dict()}")


if __name__ == "__main__":
    test = TestLocationFilteringIssue()
    
    print("=" * 60)
    print("TESTING LOCATION FILTERING ISSUE")
    print("=" * 60)
    
    # Run test 1: Main issue demonstration
    scored, filtered = test.test_recommendations_without_location_preference()
    
    # Run test 2: SQL logic analysis
    test.test_location_match_logic_in_sql_query()
    
    # Run test 3: Proposed fix
    test.test_proposed_fix_location_match()
    
    print("\n" + "=" * 60)
    print("CONCLUSION:")
    print("The issue is in the SQL query logic where location_match is set to FALSE")
    print("when no preferred states are provided. This causes universities to never")
    print("be classified as 'Match' when users don't specify location preferences.")
    print("\nFIX REQUIRED in university_repository.py SQL query:")
    print("Change: WHEN array_length(...) IS NULL THEN FALSE")
    print("To:     WHEN array_length(...) IS NULL THEN TRUE")
    print("=" * 60)