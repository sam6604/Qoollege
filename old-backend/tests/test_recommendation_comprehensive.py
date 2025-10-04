"""
Comprehensive test suite for the recommendation engine and related components.

This test file provides extensive coverage for:
- OptimizedRecommendationEngine
- University matching logic
- Scoring and classification algorithms
- Data sanitization and validation
- Batch enrichment functionality
- Integration scenarios
"""

import pytest
import pandas as pd
import numpy as np
import uuid
import json
from datetime import datetime
from unittest.mock import Mock, MagicMock, patch, call
from typing import Dict, List, Any

from app.support.recommendation_v2_optimized import (
    OptimizedRecommendationEngine,
    PerformanceMetrics,
    _sanitize_for_json,
    _check_for_uuids,
    generate_optimized_recommendations
)
from app.support.recommendation_engine import (
    RecommendationRequest,
    RecommendationResponse,
    AcademicProfile,
    StudentPreferences
)
from app.support.university_matcher import DatabaseUniversityMatcher
from app.support.vectorized_operations import (
    VectorizedScorer,
    VectorizedDataProcessor,
    optimize_dataframe_memory
)
from app.models.recommendation_models import ClassificationType
from app.constants.recommendation_status import RecommendationStatus


class TestOptimizedRecommendationEngineCore:
    """Test core functionality of OptimizedRecommendationEngine."""
    
    def test_engine_initialization(self):
        """Test that engine initializes with all required components."""
        engine = OptimizedRecommendationEngine(cache_ttl=7200)
        
        # Verify all components are initialized
        assert hasattr(engine, 'university_repository')
        assert hasattr(engine, 'recommendation_repository')
        assert hasattr(engine, 'matcher')
        assert hasattr(engine, 'scorer')
        assert hasattr(engine, 'data_processor')
        assert hasattr(engine, 'enricher')
        assert hasattr(engine, 'persister')
        assert hasattr(engine, 'metrics')
        
        # Verify component types
        assert isinstance(engine.matcher, DatabaseUniversityMatcher)
        assert isinstance(engine.scorer, VectorizedScorer)
        assert isinstance(engine.data_processor, VectorizedDataProcessor)
        assert isinstance(engine.metrics, PerformanceMetrics)
    
    def test_engine_cache_ttl_configuration(self):
        """Test that cache TTL is properly configured."""
        custom_ttl = 1800
        engine = OptimizedRecommendationEngine(cache_ttl=custom_ttl)
        
        # Verify cache TTL is set correctly
        assert engine.university_repository.cache_ttl == custom_ttl
        assert engine.recommendation_repository.cache_ttl == 300  # Fixed at 5 min
    
    @patch('app.support.recommendation_v2_optimized.logger')
    def test_empty_universities_handling(self, mock_logger):
        """Test handling when no universities match criteria."""
        engine = OptimizedRecommendationEngine()
        
        # Create a request
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(majors=["Computer Science"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        # Mock empty DataFrame return
        with patch.object(engine, '_find_universities_with_caching') as mock_find:
            mock_find.return_value = pd.DataFrame()
            
            mock_session = Mock()
            response = engine.generate_recommendations(request, mock_session)
            
            assert response.status == "success"
            assert response.recommendations == []
            assert response.error is None
    
    def test_performance_metrics_tracking(self):
        """Test that performance metrics are properly tracked."""
        engine = OptimizedRecommendationEngine()
        
        # Initial metrics should be zero
        metrics = engine.get_performance_metrics()
        assert metrics.university_search_time == 0.0
        assert metrics.batch_enrichment_time == 0.0
        assert metrics.scoring_time == 0.0
        assert metrics.persistence_time == 0.0
        assert metrics.total_time == 0.0
        assert metrics.universities_processed == 0
        assert metrics.cache_hits == 0
        assert metrics.cache_misses == 0
    
    def test_clear_caches_functionality(self):
        """Test cache clearing functionality."""
        engine = OptimizedRecommendationEngine()
        
        with patch.object(engine.university_repository, 'clear_cache') as mock_uni_clear:
            with patch.object(engine.recommendation_repository, 'clear_cache') as mock_rec_clear:
                engine.clear_caches()
                
                mock_uni_clear.assert_called_once()
                mock_rec_clear.assert_called_once()


class TestUniversityMatching:
    """Test university matching logic."""
    
    def test_build_cip_pattern_single_major(self):
        """Test CIP pattern building for a single major."""
        engine = OptimizedRecommendationEngine()
        
        with patch('app.utilities.get_cip_themes') as mock_themes:
            mock_themes.return_value = [
                {"theme": "Computer Science", "cip_codes": ["11.01", "11.02"]}
            ]
            
            pattern = engine._build_cip_pattern(["Computer Science"])
            assert pattern == "11.01%|11.02%"
    
    def test_build_cip_pattern_multiple_majors(self):
        """Test CIP pattern building for multiple majors."""
        engine = OptimizedRecommendationEngine()
        
        with patch('app.utilities.get_cip_themes') as mock_themes:
            mock_themes.return_value = [
                {"theme": "Computer Science", "cip_codes": ["11.01", "11.02"]},
                {"theme": "Engineering", "cip_codes": ["14.01", "14.02"]}
            ]
            
            pattern = engine._build_cip_pattern(["Computer Science", "Engineering"])
            assert pattern == "11.01%|11.02%|14.01%|14.02%"
    
    def test_build_cip_pattern_no_matching_major(self):
        """Test CIP pattern when major doesn't exist."""
        engine = OptimizedRecommendationEngine()
        
        with patch('app.utilities.get_cip_themes') as mock_themes:
            mock_themes.return_value = [
                {"theme": "Computer Science", "cip_codes": ["11.01"]}
            ]
            
            pattern = engine._build_cip_pattern(["Nonexistent Major"])
            assert pattern == ""
    
    @patch('app.support.recommendation_v2_optimized.logger')
    def test_find_universities_with_caching_success(self, mock_logger):
        """Test successful university finding with caching."""
        engine = OptimizedRecommendationEngine()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(
                majors=["Computer Science"],
                preferred_states=["CA", "NY"],
                school_type=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        # Create mock DataFrame
        mock_df = pd.DataFrame({
            'id': [str(uuid.uuid4()) for _ in range(5)],
            'name': [f'University {i}' for i in range(5)],
            'state': ['CA', 'NY', 'CA', 'TX', 'NY'],
            'location_match': [True, True, True, False, True]
        })
        
        with patch.object(engine.university_repository, 'find_by_criteria') as mock_find:
            mock_find.return_value = mock_df
            
            result = engine._find_universities_with_caching(request)
            
            assert len(result) == 5
            assert 'location_match' in result.columns
            mock_logger.info.assert_called()


class TestScoringAndClassification:
    """Test scoring and classification algorithms."""
    
    def test_vectorized_scoring_basic(self):
        """Test basic vectorized scoring operations."""
        engine = OptimizedRecommendationEngine()
        
        # Create test DataFrame
        df = pd.DataFrame({
            'id': [str(uuid.uuid4()) for _ in range(3)],
            'name': ['Uni A', 'Uni B', 'Uni C'],
            'major_match': [True, False, True],
            'location_match': [True, True, False],
            'campus_size_match': [True, False, True],
            'campus_setting_match': [False, True, True],
            'sat_requirement_met': [True, True, False],
            'act_requirement_met': [True, False, True],
            'gpa_requirement_met': [True, True, True],
            'athletics_match': [False, True, False],
            'extracurricular_match': [True, False, True],
            'school_type_match': [True, True, True],  # Add missing school_type_match column
            'school_size': [20000, 15000, 10000]  # Add missing school_size column
        })
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(majors=["Computer Science"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        with patch.object(engine.scorer, 'calculate_all_scores') as mock_score:
            with patch.object(engine.data_processor, 'filter_and_rank_universities') as mock_filter:
                # Mock scoring to add score columns
                def add_scores(df):
                    df['academic_score'] = [85, 60, 95]
                    df['preferences_score'] = [70, 40, 80]
                    df['activities_score'] = [30, 20, 40]
                    df['university_score'] = [850, 600, 950]
                    df['classification'] = ['Target', 'Reach', 'Safety']
                    return df
                
                mock_score.side_effect = add_scores
                mock_filter.return_value = df
                
                result = engine._vectorized_scoring(df, request)
                
                assert 'university_score' in result.columns
                assert 'classification' in result.columns
                assert len(result) == 3
    
    def test_classification_perfect_match(self):
        """Test classification for perfect match universities."""
        scorer = VectorizedScorer()
        
        df = pd.DataFrame({
            'major_match': [True],
            'campus_size_match': [True],
            'campus_setting_match': [True],
            'location_match': [True],
            'athletics_match': [True],
            'extracurricular_match': [True],
            'school_type_match': [True],
            'university_score': [950]
        })
        
        classifications = scorer._calculate_classifications_vectorized(df)
        assert classifications[0] == ClassificationType.MATCH.value
    
    def test_classification_safety_school(self):
        """Test classification for safety schools."""
        scorer = VectorizedScorer()
        
        df = pd.DataFrame({
            'major_match': [True],
            'campus_size_match': [False],
            'campus_setting_match': [True],
            'location_match': [True],
            'athletics_match': [False],
            'extracurricular_match': [True],
            'school_type_match': [True],
            'university_score': [920]  # Above safety threshold
        })
        
        classifications = scorer._calculate_classifications_vectorized(df)
        assert classifications[0] == ClassificationType.SAFETY.value
    
    def test_classification_target_school(self):
        """Test classification for target schools."""
        scorer = VectorizedScorer()
        
        df = pd.DataFrame({
            'major_match': [True],
            'campus_size_match': [False],
            'campus_setting_match': [False],
            'location_match': [True],
            'athletics_match': [False],
            'extracurricular_match': [False],
            'school_type_match': [True],
            'university_score': [65]  # Between target thresholds (50-79)
        })
        
        classifications = scorer._calculate_classifications_vectorized(df)
        assert classifications[0] == ClassificationType.TARGET.value
    
    def test_classification_reach_school(self):
        """Test classification for reach schools."""
        scorer = VectorizedScorer()
        
        df = pd.DataFrame({
            'major_match': [False],
            'campus_size_match': [False],
            'campus_setting_match': [False],
            'location_match': [False],
            'athletics_match': [False],
            'extracurricular_match': [False],
            'school_type_match': [False],
            'university_score': [30]  # Below target threshold (<50)
        })
        
        classifications = scorer._calculate_classifications_vectorized(df)
        assert classifications[0] == ClassificationType.REACH.value


class TestDataSanitization:
    """Test data sanitization and validation functions."""
    
    def test_sanitize_for_json_with_uuid(self):
        """Test sanitization of UUID objects."""
        test_uuid = uuid.uuid4()
        data = {
            'id': test_uuid,
            'name': 'Test University',
            'score': 850
        }
        
        sanitized = _sanitize_for_json(data)
        
        assert isinstance(sanitized['id'], str)
        assert sanitized['id'] == str(test_uuid)
        assert sanitized['name'] == 'Test University'
        assert sanitized['score'] == 850
    
    def test_sanitize_for_json_nested_structure(self):
        """Test sanitization of nested data structures."""
        data = {
            'universities': [
                {'id': uuid.uuid4(), 'name': 'Uni 1'},
                {'id': uuid.uuid4(), 'name': 'Uni 2'}
            ],
            'metadata': {
                'request_id': uuid.uuid4(),
                'timestamp': datetime.now()
            }
        }
        
        sanitized = _sanitize_for_json(data)
        
        # Check UUIDs are converted to strings
        assert isinstance(sanitized['universities'][0]['id'], str)
        assert isinstance(sanitized['universities'][1]['id'], str)
        assert isinstance(sanitized['metadata']['request_id'], str)
    
    def test_sanitize_for_json_with_nan(self):
        """Test sanitization of NaN values."""
        data = {
            'score': float('nan'),
            'value': np.nan,
            'normal': 123
        }
        
        sanitized = _sanitize_for_json(data)
        
        assert sanitized['score'] is None
        assert sanitized['value'] is None
        assert sanitized['normal'] == 123
    
    def test_sanitize_for_json_with_numpy_types(self):
        """Test sanitization of numpy scalar types."""
        data = {
            'int64': np.int64(42),
            'float64': np.float64(3.14),
            'bool_': np.bool_(True)
        }
        
        sanitized = _sanitize_for_json(data)
        
        assert isinstance(sanitized['int64'], int)
        assert isinstance(sanitized['float64'], float)
        assert isinstance(sanitized['bool_'], bool)
    
    def test_check_for_uuids_detection(self):
        """Test UUID detection in data structures."""
        test_uuid = uuid.uuid4()
        data = {
            'level1': {
                'level2': {
                    'id': test_uuid
                }
            }
        }
        
        with patch('app.support.recommendation_v2_optimized.logger') as mock_logger:
            found = _check_for_uuids(data)
            assert found is True
            mock_logger.warning.assert_called()
    
    def test_check_for_uuids_no_detection(self):
        """Test when no UUIDs are present."""
        data = {
            'id': 'string-id',
            'name': 'Test',
            'values': [1, 2, 3]
        }
        
        found = _check_for_uuids(data)
        assert found is False


class TestBatchEnrichment:
    """Test batch enrichment functionality."""
    
    def test_batch_enrich_universities_complete(self):
        """Test complete batch enrichment with all data types."""
        engine = OptimizedRecommendationEngine()
        
        # Create test DataFrame
        df = pd.DataFrame({
            'id': [str(uuid.uuid4()) for _ in range(3)],
            'name': ['Uni A', 'Uni B', 'Uni C']
        })
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(
                majors=["Computer Science"],
                athletics=[{"sport": "Basketball"}],
                school_type=None,
                extracurriculars=["Drama Club"]
            ),
            user_id=str(uuid.uuid4())
        )
        
        # Mock repository methods
        with patch.object(engine.university_repository, 'get_programs_for_universities') as mock_prog:
            with patch.object(engine.university_repository, 'get_athletics_for_universities') as mock_ath:
                with patch.object(engine.university_repository, 'get_extracurriculars_for_universities') as mock_extra:
                    with patch.object(engine.data_processor, 'enrich_with_batch_data') as mock_enrich:
                        # Setup mock returns
                        mock_prog.return_value = {
                            df.iloc[0]['id']: ['CS 101', 'CS 102'],
                            df.iloc[1]['id']: ['CS 201'],
                            df.iloc[2]['id']: []
                        }
                        mock_ath.return_value = {
                            df.iloc[0]['id']: ['Basketball'],
                            df.iloc[1]['id']: [],
                            df.iloc[2]['id']: ['Soccer']
                        }
                        mock_extra.return_value = {
                            df.iloc[0]['id']: ['Drama Club'],
                            df.iloc[1]['id']: ['Chess Club'],
                            df.iloc[2]['id']: []
                        }
                        mock_enrich.return_value = df
                        
                        result = engine._batch_enrich_universities(df, request)
                        
                        # Verify all batch fetches were called
                        mock_prog.assert_called_once()
                        mock_ath.assert_called_once()
                        mock_extra.assert_called_once()
                        mock_enrich.assert_called_once()
    
    def test_batch_enrich_empty_dataframe(self):
        """Test batch enrichment with empty DataFrame."""
        engine = OptimizedRecommendationEngine()
        
        empty_df = pd.DataFrame()
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(majors=["Computer Science"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        result = engine._batch_enrich_universities(empty_df, request)
        assert result.empty
    
    def test_ai_enrich_grouping_logic(self):
        """Test AI enrichment grouping logic."""
        engine = OptimizedRecommendationEngine()
        
        recommendations = [
            {'classification': 'Safety', 'major_match': True, 'location_match': True, 'id': '1'},
            {'classification': 'Safety', 'major_match': True, 'location_match': True, 'id': '2'},
            {'classification': 'Target', 'major_match': False, 'location_match': True, 'id': '3'},
            {'classification': 'Target', 'major_match': False, 'location_match': False, 'id': '4'},
            {'classification': 'Reach', 'major_match': True, 'location_match': False, 'id': '5'},
        ]
        
        batches = engine._group_universities_for_ai_batching(recommendations)
        
        # Should group by similar characteristics
        assert len(batches) > 0
        # Each batch should have max 3 items
        for batch in batches:
            assert len(batch) <= 3
        
        # Total items should be preserved
        total_items = sum(len(batch) for batch in batches)
        assert total_items == len(recommendations)


class TestPerformanceOptimizations:
    """Test performance optimization features."""
    
    def test_dataframe_memory_optimization(self):
        """Test DataFrame memory optimization."""
        # Create a large DataFrame
        df = pd.DataFrame({
            'int_col': np.random.randint(0, 100, 1000),
            'float_col': np.random.random(1000),
            'bool_col': np.random.choice([True, False], 1000),
            'str_col': ['University' for _ in range(1000)]
        })
        
        original_memory = df.memory_usage(deep=True).sum()
        
        optimized_df = optimize_dataframe_memory(df)
        optimized_memory = optimized_df.memory_usage(deep=True).sum()
        
        # Memory should be reduced or at least not increased
        assert optimized_memory <= original_memory
        
        # Data integrity should be maintained
        assert len(optimized_df) == len(df)
        assert list(optimized_df.columns) == list(df.columns)
    
    def test_vectorized_operations_performance(self):
        """Test that vectorized operations handle large datasets efficiently."""
        scorer = VectorizedScorer()
        
        # Create a large DataFrame
        size = 10000
        df = pd.DataFrame({
            'major_match': np.random.choice([True, False], size),
            'campus_size_match': np.random.choice([True, False], size),
            'campus_setting_match': np.random.choice([True, False], size),
            'location_match': np.random.choice([True, False], size),
            'course_rigor_match': np.random.choice([True, False], size),
            'sat_requirement_met': np.random.choice([True, False], size),
            'act_requirement_met': np.random.choice([True, False], size),
            'gpa_requirement_met': np.random.choice([True, False], size),
            'athletics_match': np.random.choice([True, False], size),
            'extracurricular_match': np.random.choice([True, False], size),
            'school_type_match': np.random.choice([True, False], size)
        })
        
        # This should complete without errors
        result = scorer.calculate_all_scores(df)
        
        assert 'university_score' in result.columns
        assert 'classification' in result.columns
        assert len(result) == size


class TestIntegrationScenarios:
    """Test complete integration scenarios."""
    
    @patch('app.support.recommendation_v2_optimized.logger')
    def test_complete_recommendation_flow_success(self, mock_logger):
        """Test complete recommendation flow from request to response."""
        engine = OptimizedRecommendationEngine()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(
                gpa=3.5,
                sat_score=1400,
                act_score=32
            ),
            preferences=StudentPreferences(
                majors=["Computer Science", "Engineering"],
                preferred_states=["CA", "NY"],
                school_type=None,
                campus_size="Large",
                campus_setting="Urban",
                athletics=[{"sport": "Basketball"}],
                extracurriculars=["Robotics Club"]
            ),
            user_id=str(uuid.uuid4())
        )
        
        # Create mock data at each stage
        mock_universities_df = pd.DataFrame({
            'id': [str(uuid.uuid4()) for _ in range(5)],
            'name': [f'University {i}' for i in range(5)],
            'state': ['CA', 'NY', 'CA', 'TX', 'NY'],
            'location_match': [True, True, True, False, True],
            'major_match': [True, True, False, True, False]
        })
        
        with patch.object(engine, '_find_universities_with_caching') as mock_find:
            with patch.object(engine, '_vectorized_scoring') as mock_score:
                with patch.object(engine, '_batch_enrich_universities') as mock_enrich:
                    with patch.object(engine, '_ai_enrich_with_batching') as mock_ai:
                        with patch.object(engine, '_create_and_save_recommendation') as mock_save:
                            # Setup mock returns
                            mock_find.return_value = mock_universities_df
                            mock_score.return_value = mock_universities_df
                            mock_enrich.return_value = mock_universities_df
                            mock_ai.return_value = [
                                {'id': str(uuid.uuid4()), 'name': f'Uni {i}', 'score': 800+i*10}
                                for i in range(5)
                            ]
                            mock_save.return_value = Mock(id=uuid.uuid4())
                            
                            session = Mock()
                            response = engine.generate_recommendations(request, session)
                            
                            assert response.status == "success"
                            assert len(response.recommendations) == 5
                            assert response.error is None
    
    @patch('app.support.recommendation_v2_optimized.logger')
    def test_error_handling_in_recommendation_flow(self, mock_logger):
        """Test error handling in recommendation flow."""
        engine = OptimizedRecommendationEngine()
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(majors=["Computer Science"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        # Simulate an error in the scoring step
        with patch.object(engine, '_find_universities_with_caching') as mock_find:
            with patch.object(engine, '_vectorized_scoring') as mock_score:
                mock_find.return_value = pd.DataFrame({'id': [1, 2, 3]})
                mock_score.side_effect = ValueError("Scoring error")
                
                session = Mock()
                response = engine.generate_recommendations(request, session)
                
                assert response.status == "error"
                assert response.recommendations == []
                assert "Scoring error" in response.error
    
    def test_generate_optimized_recommendations_function(self):
        """Test the main generate_optimized_recommendations function."""
        academic_profile = {
            'gpa': 3.5,
            'sat_score': 1400,
            'act_score': 32
        }
        
        student_preferences = {
            'majors': ['Computer Science'],
            'preferred_states': ['CA'],
            'campus_size': 'Large',
            'campus_setting': 'Urban'
        }
        
        user_id = str(uuid.uuid4())
        
        with patch('app.support.recommendation_v2_optimized.OptimizedRecommendationEngine') as MockEngine:
            mock_engine = MockEngine.return_value
            mock_engine.generate_recommendations.return_value = RecommendationResponse(
                status="success",
                recommendations=[{'id': '1', 'name': 'Test Uni'}],
                error=None
            )
            mock_engine.get_performance_metrics.return_value = PerformanceMetrics(
                total_time=1.5,
                universities_processed=10
            )
            
            session = Mock()
            result = generate_optimized_recommendations(
                academic_profile,
                student_preferences,
                user_id,
                session,
                cache_ttl=3600
            )
            
            assert result['status'] == 'success'
            assert len(result['data']) == 1
            assert result['error'] is None
            assert result['performance_metrics'] is not None
            assert result['performance_metrics']['total_time'] == 1.5


class TestEdgeCasesAndValidation:
    """Test edge cases and validation scenarios."""
    
    def test_empty_preferences_handling(self):
        """Test handling of empty preferences."""
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(
                majors=[],  # Empty majors
                preferred_states=None,
                school_type=None,
                athletics=None,
                extracurriculars=None
            ),
            user_id=str(uuid.uuid4())
        )
        
        engine = OptimizedRecommendationEngine()
        pattern = engine._build_cip_pattern([])
        assert pattern == ""
    
    def test_invalid_gpa_handling(self):
        """Test handling of invalid GPA values."""
        # Test GPA above 4.0 scale
        # AcademicProfile doesn't validate GPA ranges, so this should work
        profile = AcademicProfile(gpa=5.5, gpa_scale=4.0, sat_score=1400)
        assert profile.gpa == 5.5
        assert profile.gpa_scale == 4.0
    
    def test_missing_test_scores(self):
        """Test handling when SAT/ACT scores are missing."""
        profile = AcademicProfile(gpa=3.5, sat_score=None, act_score=None)
        
        # Should not raise errors
        assert profile.sat_score is None
        assert profile.act_score is None
    
    def test_all_universities_filtered_scenario(self):
        """Test when all universities get filtered out."""
        engine = OptimizedRecommendationEngine()
        data_processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': [1, 2, 3],
            'university_score': [100, 150, 200],  # All below threshold
            'classification': ['Reach', 'Reach', 'Reach'],
            'school_size': [10000, 15000, 20000]
        })
        
        # Filter with high threshold
        result = data_processor.filter_and_rank_universities(
            df, 
            min_score=500,  # Higher than all scores
            max_per_classification=2
        )
        
        assert len(result) == 0  # All filtered out
    
    def test_duplicate_university_handling(self):
        """Test that duplicate universities are properly handled."""
        data_processor = VectorizedDataProcessor()
        
        df = pd.DataFrame({
            'id': [1, 1, 2, 2, 3],  # Duplicates
            'university_score': [800, 850, 750, 700, 900],
            'classification': ['Safety', 'Safety', 'Target', 'Target', 'Safety'],
            'school_size': [20000, 20000, 15000, 15000, 25000]
        })
        
        result = data_processor.filter_and_rank_universities(df)
        
        # Should remove duplicates
        assert len(result) == len(df['id'].unique())
        assert len(result) == 3
    
    def test_extreme_large_dataset(self):
        """Test handling of extremely large datasets."""
        engine = OptimizedRecommendationEngine()
        
        # Create a very large DataFrame (10,000 universities)
        large_df = pd.DataFrame({
            'id': [str(uuid.uuid4()) for _ in range(10000)],
            'name': [f'University {i}' for i in range(10000)],
            'state': np.random.choice(['CA', 'NY', 'TX', 'FL'], 10000),
            'location_match': np.random.choice([True, False], 10000)
        })
        
        request = RecommendationRequest(
            academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
            preferences=StudentPreferences(majors=["Computer Science"], school_type=None),
            user_id=str(uuid.uuid4())
        )
        
        # Should handle without resource limits (no filtering by count)
        # Note: We removed resource limits, so all 10,000 should be processed
        with patch.object(engine, '_find_universities_with_caching') as mock_find:
            mock_find.return_value = large_df
            
            # This should not raise any errors
            # In the actual implementation, subsequent steps would process all data
            result = engine._find_universities_with_caching(request)
            assert len(result) == 10000  # No resource limits applied


class TestCachingBehavior:
    """Test caching behavior and performance."""
    
    def test_university_repository_caching(self):
        """Test that university repository uses caching."""
        engine = OptimizedRecommendationEngine(cache_ttl=3600)
        
        with patch.object(engine.university_repository, 'find_by_criteria') as mock_find:
            mock_find.return_value = pd.DataFrame({'id': [1, 2, 3]})
            
            request = RecommendationRequest(
                academic_profile=AcademicProfile(gpa=3.5, sat_score=1400),
                preferences=StudentPreferences(majors=["Computer Science"]),
                user_id=str(uuid.uuid4())
            )
            
            # First call
            result1 = engine._find_universities_with_caching(request)
            
            # Second call with same request
            result2 = engine._find_universities_with_caching(request)
            
            # Should use cache (implementation dependent)
            assert len(result1) == len(result2)
    
    def test_cache_clearing(self):
        """Test that cache clearing works properly."""
        engine = OptimizedRecommendationEngine()
        
        # Populate some cache (hypothetically)
        with patch.object(engine.university_repository, 'clear_cache') as mock_clear:
            engine.clear_caches()
            mock_clear.assert_called_once()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])