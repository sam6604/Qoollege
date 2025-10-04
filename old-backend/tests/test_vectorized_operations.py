"""
Test suite for vectorized operations and performance optimizations.

This file tests:
- VectorizedScorer functionality
- VectorizedDataProcessor operations
- Memory optimization functions
- Performance characteristics
"""

import pytest
import pandas as pd
import numpy as np
from unittest.mock import patch

from app.support.vectorized_operations import (
    VectorizedScorer,
    VectorizedDataProcessor,
    optimize_dataframe_memory,
    ScoringWeights
)
from app.constants.scoring import ScoreThresholds
from app.models.recommendation_models import ClassificationType


class TestVectorizedScorer:
    """Test VectorizedScorer functionality."""
    
    def test_scorer_initialization(self):
        """Test scorer initialization with default weights."""
        scorer = VectorizedScorer()
        
        assert isinstance(scorer.weights, ScoringWeights)
        # Test that weights are properly initialized with expected values
        assert scorer.weights.gpa_requirement > 0
        assert scorer.weights.location_match > 0
        assert scorer.weights.athletics > 0
    
    def test_ensure_required_columns(self):
        """Test ensuring required columns exist."""
        scorer = VectorizedScorer()
        
        # Create DataFrame missing some columns
        df = pd.DataFrame({
            'id': [1, 2, 3],
            'major_match': [True, False, True]
        })
        
        # Apply column ensuring
        scorer._ensure_required_columns(df)
        
        # All required columns should exist
        required = [
            'major_match', 'campus_size_match', 'campus_setting_match',
            'location_match', 'course_rigor_match', 'sat_requirement_met',
            'act_requirement_met', 'gpa_requirement_met', 'athletics_match',
            'extracurricular_match', 'school_type_match'
        ]
        
        for col in required:
            assert col in df.columns
            # Missing columns should default to False
            if col != 'major_match':
                assert df[col].iloc[0] == False
    
    def test_calculate_academic_scores(self):
        """Test academic score calculation."""
        scorer = VectorizedScorer()
        
        df = pd.DataFrame({
            'gpa_requirement_met': [True, False, True],
            'sat_requirement_met': [True, True, False],
            'act_requirement_met': [False, True, True],
            'major_match': [True, True, False],
            'course_rigor_match': [True, False, True]
        })
        
        scores = scorer._calculate_academic_scores_vectorized(df)
        
        assert len(scores) == 3
        assert all(isinstance(s, (int, float)) for s in scores)
        
        # First row should have highest score (all True except ACT)
        assert scores.iloc[0] > scores.iloc[1]
    
    def test_calculate_preferences_scores(self):
        """Test preference score calculation."""
        scorer = VectorizedScorer()
        
        df = pd.DataFrame({
            'location_match': [True, False, True],
            'campus_size_match': [True, True, False],
            'campus_setting_match': [False, True, True],
            'school_type_match': [True, False, False]
        })
        
        scores = scorer._calculate_preferences_scores_vectorized(df)
        
        assert len(scores) == 3
        # Scores should reflect the weighted sum of matches
        assert scores.iloc[0] == (
            scorer.weights.location_match + 
            scorer.weights.campus_size + 
            scorer.weights.school_type
        )
    
    def test_calculate_activities_scores(self):
        """Test activities score calculation."""
        scorer = VectorizedScorer()
        
        df = pd.DataFrame({
            'athletics_match': [True, False, True],
            'extracurricular_match': [False, True, True]
        })
        
        scores = scorer._calculate_activities_scores_vectorized(df)
        
        assert len(scores) == 3
        assert scores.iloc[2] == (
            scorer.weights.athletics + 
            scorer.weights.extracurriculars
        )
    
    def test_calculate_weighted_scores(self):
        """Test overall weighted score calculation."""
        scorer = VectorizedScorer()
        
        # Create complete DataFrame
        df = pd.DataFrame({
            'gpa_requirement_met': [True, True, False],
            'sat_requirement_met': [True, False, True],
            'act_requirement_met': [True, True, False],
            'major_match': [True, True, False],
            'course_rigor_match': [True, False, True],
            'location_match': [True, False, True],
            'campus_size_match': [True, True, False],
            'campus_setting_match': [False, True, True],
            'school_type_match': [True, False, False],
            'athletics_match': [True, False, True],
            'extracurricular_match': [False, True, True]
        })
        
        scorer._ensure_required_columns(df)
        
        # First calculate component scores
        df['academic_score'] = scorer._calculate_academic_scores_vectorized(df)
        df['preferences_score'] = scorer._calculate_preferences_scores_vectorized(df)
        df['activities_score'] = scorer._calculate_activities_scores_vectorized(df)
        
        # Then calculate weighted scores
        scores = scorer._calculate_weighted_scores_vectorized(df)
        
        assert len(scores) == 3
        assert all(scores >= 0)
        # First row should have high score (most matches)
        assert scores.iloc[0] > scores.iloc[1]
    
    def test_classification_logic(self):
        """Test university classification logic."""
        scorer = VectorizedScorer()
        
        # Test different classification scenarios
        test_cases = [
            # Perfect match
            {
                'data': {
                    'major_match': True,
                    'campus_size_match': True,
                    'campus_setting_match': True,
                    'location_match': True,
                    'athletics_match': True,
                    'extracurricular_match': True,
                    'school_type_match': True,
                    'university_score': 950
                },
                'expected': ClassificationType.MATCH.value
            },
            # Safety school
            {
                'data': {
                    'major_match': True,
                    'campus_size_match': False,
                    'campus_setting_match': True,
                    'location_match': True,
                    'athletics_match': False,
                    'extracurricular_match': True,
                    'school_type_match': True,
                    'university_score': 90  # Above SAFETY_SCHOOL_MIN (80)
                },
                'expected': ClassificationType.SAFETY.value
            },
            # Target school
            {
                'data': {
                    'major_match': True,
                    'campus_size_match': False,
                    'campus_setting_match': False,
                    'location_match': True,
                    'athletics_match': False,
                    'extracurricular_match': False,
                    'school_type_match': True,
                    'university_score': 65  # Between TARGET_SCHOOL_MIN (50) and SAFETY_SCHOOL_MIN (80)
                },
                'expected': ClassificationType.TARGET.value
            },
            # Reach school
            {
                'data': {
                    'major_match': False,
                    'campus_size_match': False,
                    'campus_setting_match': False,
                    'location_match': False,
                    'athletics_match': False,
                    'extracurricular_match': False,
                    'school_type_match': False,
                    'university_score': 30  # Below TARGET_SCHOOL_MIN (50)
                },
                'expected': ClassificationType.REACH.value
            }
        ]
        
        for case in test_cases:
            df = pd.DataFrame([case['data']])
            classifications = scorer._calculate_classifications_vectorized(df)
            assert classifications.iloc[0] == case['expected']
    
    def test_calculate_all_scores_integration(self):
        """Test complete scoring pipeline."""
        scorer = VectorizedScorer()
        
        # Create test DataFrame
        df = pd.DataFrame({
            'id': [1, 2, 3, 4, 5],
            'name': ['Uni A', 'Uni B', 'Uni C', 'Uni D', 'Uni E'],
            'major_match': [True, True, False, True, False],
            'location_match': [True, False, True, False, True],
            'campus_size_match': [True, True, False, False, True],
            'school_type_match': [True, True, True, False, True],
            'sat_requirement_met': [True, True, False, True, False],
            'gpa_requirement_met': [True, False, True, True, False]
        })
        
        result = scorer.calculate_all_scores(df)
        
        assert 'university_score' in result.columns
        assert 'classification' in result.columns
        assert len(result) == 5
        assert all(result['university_score'] >= 0)
        assert all(result['classification'].isin([
            ClassificationType.MATCH.value,
            ClassificationType.SAFETY.value,
            ClassificationType.TARGET.value,
            ClassificationType.REACH.value
        ]))


class TestVectorizedDataProcessor:
    """Test VectorizedDataProcessor operations."""
    
    def test_processor_initialization(self):
        """Test processor initialization."""
        processor = VectorizedDataProcessor()
        assert processor is not None
    
    def test_filter_and_rank_universities_basic(self):
        """Test basic filtering and ranking."""
        processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': [1, 2, 3, 4, 5],
            'university_score': [950, 850, 750, 650, 550],
            'classification': ['Safety', 'Safety', 'Target', 'Target', 'Reach'],
            'school_size': [20000, 15000, 10000, 5000, 2000]
        })
        
        result = processor.filter_and_rank_universities(df)
        
        assert len(result) <= len(df)
        # Should be sorted by classification, then score
        assert result.iloc[0]['classification'] in ['Match', 'Reach', 'Safety', 'Target']
    
    def test_filter_by_minimum_score(self):
        """Test filtering by minimum score."""
        processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': [1, 2, 3, 4, 5],
            'university_score': [950, 850, 750, 650, 550],
            'classification': ['Safety', 'Safety', 'Target', 'Target', 'Reach'],
            'school_size': [20000, 15000, 10000, 5000, 2000]
        })
        
        result = processor.filter_and_rank_universities(df, min_score=700)
        
        assert len(result) == 3  # Only scores >= 700
        assert all(result['university_score'] >= 700)
    
    def test_limit_per_classification(self):
        """Test limiting universities per classification."""
        processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': list(range(10)),
            'university_score': [900 - i*10 for i in range(10)],
            'classification': ['Safety'] * 4 + ['Target'] * 3 + ['Reach'] * 3,
            'school_size': [10000 + i*1000 for i in range(10)]
        })
        
        result = processor.filter_and_rank_universities(
            df, 
            max_per_classification=2
        )
        
        # Should have max 2 per classification
        classification_counts = result['classification'].value_counts()
        assert all(count <= 2 for count in classification_counts.values)
    
    def test_remove_duplicates(self):
        """Test duplicate removal."""
        processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': [1, 1, 2, 2, 3],  # Duplicates
            'university_score': [900, 850, 800, 750, 700],
            'classification': ['Safety', 'Safety', 'Target', 'Target', 'Reach'],
            'school_size': [10000, 12000, 8000, 8000, 15000]
        })
        
        result = processor.filter_and_rank_universities(df)
        
        assert len(result) == 3  # Only unique IDs
        assert result['id'].nunique() == 3
    
    def test_custom_sort_columns(self):
        """Test custom sorting columns."""
        processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': [1, 2, 3],
            'university_score': [750, 850, 950],
            'classification': ['Target', 'Safety', 'Safety'],
            'acceptance_rate': [0.3, 0.5, 0.7],
            'school_size': [10000, 15000, 20000]
        })
        
        result = processor.filter_and_rank_universities(
            df,
            sort_columns=['acceptance_rate', 'university_score', 'school_size']
        )
        
        # Should be sorted by acceptance rate first
        assert result.iloc[0]['acceptance_rate'] <= result.iloc[1]['acceptance_rate']
    
    def test_enrich_with_batch_data(self):
        """Test batch data enrichment."""
        processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': ['uni1', 'uni2', 'uni3'],
            'name': ['University 1', 'University 2', 'University 3']
        })
        
        programs_map = {
            'uni1': ['CS 101', 'CS 102'],
            'uni2': ['Math 101'],
            'uni3': []
        }
        
        athletics_map = {
            'uni1': ['Basketball', 'Swimming'],
            'uni2': [],
            'uni3': ['Football']
        }
        
        extracurriculars_map = {
            'uni1': ['Drama Club'],
            'uni2': ['Chess Club', 'Debate Team'],
            'uni3': []
        }
        
        result = processor.enrich_with_batch_data(
            df,
            programs_map=programs_map,
            athletics_map=athletics_map,
            extracurriculars_map=extracurriculars_map
        )
        
        assert 'programs' in result.columns
        assert 'athletics' in result.columns
        assert 'extracurriculars' in result.columns
        
        assert len(result.iloc[0]['programs']) == 2
        assert len(result.iloc[1]['extracurriculars']) == 2
        assert result.iloc[2]['athletics'] == ['Football']
    
    def test_calculate_aggregated_stats(self):
        """Test aggregated statistics calculation."""
        processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'university_score': [950, 850, 750, 650, 550],
            'academic_score': [400, 350, 300, 250, 200],
            'preferences_score': [150, 120, 100, 80, 60],
            'activities_score': [50, 40, 30, 20, 10],
            'classification': ['Safety', 'Safety', 'Target', 'Target', 'Reach'],
            'major_match': [True, True, False, True, False],
            'location_match': [True, False, True, False, True],
            'athletics_match': [True, False, False, True, False],
            'gpa_requirement_met': [True, True, True, False, False],
            'sat_requirement_met': [True, True, False, True, False],
            'act_requirement_met': [False, True, True, False, True]
        })
        
        stats = processor.calculate_aggregated_stats(df)
        
        assert 'score_distribution' in stats
        assert 'classification_counts' in stats
        assert 'match_rates' in stats
        
        assert stats['score_distribution']['median'] == df['university_score'].median()
        assert stats['classification_counts']['Safety'] == 2
        assert stats['classification_counts']['Target'] == 2
        assert stats['classification_counts']['Reach'] == 1
        
        assert stats['match_rates']['major_match'] == 60.0  # 3/5 * 100


class TestMemoryOptimization:
    """Test memory optimization functions."""
    
    def test_optimize_dataframe_memory_numeric(self):
        """Test memory optimization for numeric columns."""
        # Create DataFrame with inefficient dtypes
        df = pd.DataFrame({
            'small_int': np.array([1, 2, 3, 4, 5], dtype=np.int64),
            'large_float': np.array([1.1, 2.2, 3.3, 4.4, 5.5], dtype=np.float64),
            'bool_as_int': np.array([0, 1, 0, 1, 1], dtype=np.int64)
        })
        
        original_memory = df.memory_usage(deep=True).sum()
        optimized = optimize_dataframe_memory(df)
        optimized_memory = optimized.memory_usage(deep=True).sum()
        
        # Memory should be reduced
        assert optimized_memory < original_memory
        
        # Data should be preserved
        assert df.equals(optimized.astype(df.dtypes))
    
    def test_optimize_dataframe_memory_categorical(self):
        """Test memory optimization for categorical columns."""
        # Create DataFrame with repeated strings
        df = pd.DataFrame({
            'category': ['A', 'B', 'A', 'B', 'C'] * 200,  # 1000 rows
            'unique_str': [f'unique_{i}' for i in range(1000)]
        })
        
        original_memory = df.memory_usage(deep=True).sum()
        optimized = optimize_dataframe_memory(df)
        optimized_memory = optimized.memory_usage(deep=True).sum()
        
        # Category column should be optimized
        assert optimized_memory < original_memory
        assert optimized['category'].dtype.name == 'category'
    
    def test_optimize_empty_dataframe(self):
        """Test optimization of empty DataFrame."""
        df = pd.DataFrame()
        optimized = optimize_dataframe_memory(df)
        
        assert optimized.empty
        assert len(optimized) == 0
    
    def test_optimize_mixed_types(self):
        """Test optimization with mixed data types."""
        df = pd.DataFrame({
            'int_col': range(100),
            'float_col': np.random.random(100),
            'str_col': ['category_' + str(i % 10) for i in range(100)],
            'bool_col': [i % 2 == 0 for i in range(100)],
            'datetime_col': pd.date_range('2024-01-01', periods=100)
        })
        
        optimized = optimize_dataframe_memory(df)
        
        # All columns should be present
        assert list(optimized.columns) == list(df.columns)
        
        # Data integrity check
        assert len(optimized) == len(df)
        assert optimized['int_col'].sum() == df['int_col'].sum()
        assert optimized['bool_col'].sum() == df['bool_col'].sum()


class TestPerformanceCharacteristics:
    """Test performance characteristics of vectorized operations."""
    
    def test_large_dataset_processing(self):
        """Test processing of large datasets."""
        scorer = VectorizedScorer()
        processor = VectorizedDataProcessor()
        
        # Create large dataset
        size = 50000
        df = pd.DataFrame({
            'id': range(size),
            'major_match': np.random.choice([True, False], size),
            'location_match': np.random.choice([True, False], size),
            'campus_size_match': np.random.choice([True, False], size),
            'campus_setting_match': np.random.choice([True, False], size),
            'school_type_match': np.random.choice([True, False], size),
            'sat_requirement_met': np.random.choice([True, False], size),
            'act_requirement_met': np.random.choice([True, False], size),
            'gpa_requirement_met': np.random.choice([True, False], size),
            'athletics_match': np.random.choice([True, False], size),
            'extracurricular_match': np.random.choice([True, False], size),
            'school_size': np.random.randint(1000, 30000, size)
        })
        
        # Process through scorer
        scored = scorer.calculate_all_scores(df)
        assert len(scored) == size
        assert 'university_score' in scored.columns
        assert 'classification' in scored.columns
        
        # Process through data processor
        filtered = processor.filter_and_rank_universities(
            scored,
            min_score=0,
            max_per_classification=1000  # High limit to test performance
        )
        
        assert len(filtered) <= size
        assert filtered['university_score'].min() >= 0
    
    def test_vectorization_efficiency(self):
        """Test that operations are truly vectorized."""
        scorer = VectorizedScorer()
        
        # Create test data
        df = pd.DataFrame({
            'major_match': [True] * 10000,
            'location_match': [False] * 10000,
            'gpa_requirement_met': [True] * 10000,
            'sat_requirement_met': [False] * 10000,
            'act_requirement_met': [True] * 10000
        })
        
        # Ensure columns
        scorer._ensure_required_columns(df)
        
        # This should complete quickly due to vectorization
        import time
        start = time.time()
        # Use the full scoring pipeline to create all needed columns
        result = scorer.calculate_all_scores(df)
        duration = time.time() - start
        
        assert len(result) == 10000
        assert duration < 1.0  # Should be very fast for 10k rows
    
    def test_memory_efficiency_with_optimization(self):
        """Test memory efficiency with optimization."""
        # Create large DataFrame
        size = 100000
        df = pd.DataFrame({
            'int_small': np.random.randint(0, 100, size),
            'int_large': np.random.randint(0, 1000000, size),
            'float_data': np.random.random(size),
            'category': np.random.choice(['A', 'B', 'C', 'D'], size),
            'bool_data': np.random.choice([True, False], size)
        })
        
        original_memory = df.memory_usage(deep=True).sum() / 1024 / 1024  # MB
        optimized = optimize_dataframe_memory(df)
        optimized_memory = optimized.memory_usage(deep=True).sum() / 1024 / 1024  # MB
        
        # Should achieve significant memory reduction
        reduction_percentage = (1 - optimized_memory / original_memory) * 100
        assert reduction_percentage > 20  # At least 20% reduction
        
        # Data integrity maintained
        assert len(optimized) == size
        assert set(optimized.columns) == set(df.columns)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])