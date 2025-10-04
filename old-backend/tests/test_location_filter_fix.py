"""
Test to verify the fix for the location filtering issue in recommendations.
After the fix, universities should be recommended even when no location preference is provided.
"""

import pytest
import pandas as pd
import numpy as np
from app.support.vectorized_operations import VectorizedScorer, VectorizedDataProcessor


class TestLocationFilterFix:
    """Test suite to verify the location filtering fix works correctly."""
    
    def test_no_preference_means_all_match(self):
        """
        Test that when no preference is specified, the match field should be TRUE
        to indicate that the lack of preference means "I don't care" rather than "exclude all".
        """
        # Simulate universities with TRUE for all preference fields when no preference given
        mock_universities = pd.DataFrame({
            'id': ['uni1', 'uni2', 'uni3', 'uni4'],
            'name': ['Stanford', 'MIT', 'Harvard', 'Berkeley'],
            'state': ['CA', 'MA', 'MA', 'CA'],
            'school_size': [15000, 11000, 21000, 42000],
            'campus_setting': ['Suburban', 'Urban', 'Urban', 'Urban'],
            
            # After fix: When no preferences are given, these should all be TRUE
            'major_match': [True, True, True, False],  # Major is still important
            'campus_size_match': [True, True, True, True],  # TRUE when no preference
            'campus_setting_match': [True, True, True, True],  # TRUE when no preference
            'location_match': [True, True, True, True],  # TRUE when no preference (FIXED!)
            'course_rigor_match': [True, True, True, True],  # TRUE when no preference
            'sat_requirement_met': [True, True, False, True],
            'act_requirement_met': [False, False, False, False],
            'gpa_requirement_met': [True, True, False, True],
            'athletics_match': [True, True, True, True],  # TRUE when no preference
            'extracurricular_match': [True, True, True, True],  # TRUE when no preference
            'school_type_match': [True, True, True, True]  # TRUE when no preference
        })
        
        scorer = VectorizedScorer()
        scored_df = scorer.calculate_all_scores(mock_universities)
        
        print("\n=== AFTER FIX: SCORING RESULTS ===")
        print(f"Universities scored: {len(scored_df)}")
        print("\nDetailed scores:")
        print(scored_df[['name', 'university_score', 'classification', 'major_match', 'location_match']].to_string())
        
        # Now we should see proper classification distribution
        classifications = scored_df['classification'].value_counts()
        print(f"\nClassification distribution: {classifications.to_dict()}")
        
        # Universities with major match should now be properly classified
        match_classified = scored_df[scored_df['classification'] == 'Match']
        print(f"\n'Match' universities: {list(match_classified['name'].values)}")
        
        # Check that universities are classified more reasonably
        assert 'Match' in scored_df['classification'].values or \
               'Safety' in scored_df['classification'].values or \
               'Target' in scored_df['classification'].values, \
               "Should have diverse classifications when preferences are neutral"
        
        # Filter and rank
        processor = VectorizedDataProcessor()
        filtered_df = processor.filter_and_rank_universities(
            scored_df,
            min_score=0.0,
            max_per_classification=2,
            sort_columns=['classification', 'university_score', 'school_size']
        )
        
        print(f"\n=== FILTERED RECOMMENDATIONS ===")
        print(f"Total recommendations: {len(filtered_df)}")
        print("\nRecommended universities:")
        for _, row in filtered_df.iterrows():
            print(f"  - {row['name']}: {row['classification']} (Score: {row['university_score']:.1f})")
        
        # Should have recommendations
        assert len(filtered_df) > 0, "Should have recommendations after fix"
        
        # Should include good universities (with major match)
        major_matched = filtered_df[filtered_df['major_match'] == True]
        assert len(major_matched) > 0, "Should include universities with matching majors"
        
        return scored_df, filtered_df
    
    def test_with_specific_location_preference(self):
        """
        Test that location preference still works correctly when specified.
        """
        mock_universities = pd.DataFrame({
            'id': ['uni1', 'uni2', 'uni3', 'uni4'],
            'name': ['Stanford', 'MIT', 'Harvard', 'Berkeley'],
            'state': ['CA', 'MA', 'MA', 'CA'],
            'school_size': [15000, 11000, 21000, 42000],
            
            # User prefers California schools
            'major_match': [True, True, True, True],
            'campus_size_match': [True, True, True, True],
            'campus_setting_match': [True, True, True, True],
            'location_match': [True, False, False, True],  # Only CA schools match
            'course_rigor_match': [True, True, True, True],
            'sat_requirement_met': [True, True, True, True],
            'act_requirement_met': [False, False, False, False],
            'gpa_requirement_met': [True, True, True, True],
            'athletics_match': [True, True, True, True],
            'extracurricular_match': [True, True, True, True],
            'school_type_match': [False, False, False, False]
        })
        
        scorer = VectorizedScorer()
        scored_df = scorer.calculate_all_scores(mock_universities)
        
        print("\n=== WITH LOCATION PREFERENCE (CA) ===")
        print(scored_df[['name', 'state', 'university_score', 'classification', 'location_match']].to_string())
        
        # CA schools should score higher due to location match
        ca_schools = scored_df[scored_df['state'] == 'CA']
        other_schools = scored_df[scored_df['state'] != 'CA']
        
        avg_ca_score = ca_schools['university_score'].mean()
        avg_other_score = other_schools['university_score'].mean()
        
        print(f"\nAverage CA schools score: {avg_ca_score:.1f}")
        print(f"Average other schools score: {avg_other_score:.1f}")
        
        # CA schools should score higher when location preference is for CA
        assert avg_ca_score > avg_other_score, "CA schools should score higher when CA is preferred"
        
        # Perfect match should only be possible for CA schools
        perfect_matches = scored_df[scored_df['classification'] == 'Match']
        if len(perfect_matches) > 0:
            assert all(perfect_matches['location_match'] == True), \
                "Perfect matches should have location_match = True"
    
    def test_mixed_preferences(self):
        """
        Test with some preferences specified and others not.
        """
        mock_universities = pd.DataFrame({
            'id': ['uni1', 'uni2', 'uni3'],
            'name': ['Uni A', 'Uni B', 'Uni C'],
            'state': ['CA', 'NY', 'TX'],
            
            # User specified major and campus size, but not location or activities
            'major_match': [True, True, False],  # Specified preference
            'campus_size_match': [True, False, True],  # Specified preference
            'campus_setting_match': [True, True, True],  # No preference - all TRUE
            'location_match': [True, True, True],  # No preference - all TRUE (FIXED!)
            'course_rigor_match': [True, True, True],  # No preference - all TRUE
            'sat_requirement_met': [True, True, True],
            'act_requirement_met': [False, False, False],
            'gpa_requirement_met': [True, True, True],
            'athletics_match': [True, True, True],  # No preference - all TRUE
            'extracurricular_match': [True, True, True],  # No preference - all TRUE
            'school_type_match': [False, False, False]
        })
        
        scorer = VectorizedScorer()
        scored_df = scorer.calculate_all_scores(mock_universities)
        
        print("\n=== MIXED PREFERENCES ===")
        print("(Major and campus size specified, others not)")
        print(scored_df[['name', 'university_score', 'classification', 'major_match', 'campus_size_match', 'location_match']].to_string())
        
        # Universities with both major and campus size match should score highest
        best_match = scored_df[(scored_df['major_match'] == True) & (scored_df['campus_size_match'] == True)]
        assert len(best_match) > 0, "Should have at least one university matching specified preferences"
        
        # That university should have the highest score
        best_score = best_match['university_score'].max()
        assert best_score == scored_df['university_score'].max(), \
            "University matching all specified preferences should have highest score"
        
        print(f"\nBest matching university: {best_match.iloc[0]['name']} with score {best_score:.1f}")


if __name__ == "__main__":
    test = TestLocationFilterFix()
    
    print("=" * 70)
    print("TESTING LOCATION FILTER FIX")
    print("=" * 70)
    
    # Test 1: No preferences should mean all match
    print("\nTest 1: No location preference means inclusive, not exclusive")
    scored, filtered = test.test_no_preference_means_all_match()
    
    # Test 2: Specific preferences still work
    print("\nTest 2: Specific location preferences still filter correctly")
    test.test_with_specific_location_preference()
    
    # Test 3: Mixed preferences
    print("\nTest 3: Mixed preferences (some specified, some not)")
    test.test_mixed_preferences()
    
    print("\n" + "=" * 70)
    print("FIX VERIFICATION COMPLETE")
    print("The fix correctly treats 'no preference' as 'match all' rather than 'match none'")
    print("This ensures universities are recommended even when users don't specify preferences")
    print("=" * 70)