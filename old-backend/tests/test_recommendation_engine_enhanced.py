"""
Unit tests for enhanced recommendation engine features.
Tests the new improvements: GPA normalization, test score validation, and resource protection.
"""
import pytest
from unittest.mock import Mock, patch, MagicMock
import pandas as pd
import uuid
from datetime import datetime

from app.support.recommendation_engine import AcademicProfile, StudentPreferences
from app.support.recommendation_v2_optimized import (
    OptimizedRecommendationEngine,
    _sanitize_for_json,
    _check_for_uuids
)


class TestEnhancedAcademicProfile:
    """Test enhanced AcademicProfile with GPA normalization and test score validation."""
    
    def test_default_gpa_scale(self):
        """Test default GPA scale is 4.0."""
        profile = AcademicProfile(gpa=3.5, sat_score=1400)
        assert profile.gpa_scale == 4.0
    
    def test_custom_gpa_scale(self):
        """Test custom GPA scale setting."""
        profile = AcademicProfile(gpa=4.5, gpa_scale=5.0, sat_score=1400)
        assert profile.gpa_scale == 5.0
        assert profile.gpa == 4.5
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_gpa_normalization_5_scale_unweighted(self, mock_logger):
        """Test GPA normalization for unweighted 5.0 scale GPA."""
        profile = AcademicProfile(gpa=3.5, gpa_scale=5.0, sat_score=1400)
        profile.validate()
        
        # 3.5 on 5.0 scale that's ≤4.0 should remain unchanged
        assert profile.gpa == 3.5
        assert profile.gpa_scale == 4.0
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_gpa_normalization_5_scale_weighted(self, mock_logger):
        """Test GPA normalization for weighted 5.0 scale GPA."""
        profile = AcademicProfile(gpa=4.8, gpa_scale=5.0, sat_score=1400)
        profile.validate()
        
        # 4.8 on 5.0 scale should normalize conservatively
        expected = min((4.8 / 5.0) * 4.0, 4.0)
        assert profile.gpa == expected
        assert profile.gpa_scale == 4.0
        
        # Should log the normalization
        mock_log_instance = mock_logger.return_value
        mock_log_instance.info.assert_called()
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_gpa_normalization_percentage_scale(self, mock_logger):
        """Test GPA normalization for percentage-based scale."""
        profile = AcademicProfile(gpa=85.0, gpa_scale=100.0, sat_score=1400)
        profile.validate()
        
        # 85% should become 3.4/4.0
        expected = (85.0 / 100.0) * 4.0
        assert abs(profile.gpa - expected) < 0.01  # Use tolerance for float comparison
        assert profile.gpa_scale == 4.0
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_gpa_normalization_10_scale(self, mock_logger):
        """Test GPA normalization for 10-point international scale."""
        profile = AcademicProfile(gpa=8.0, gpa_scale=10.0, sat_score=1400)
        profile.validate()
        
        # 8.0/10 should become 3.2/4.0
        expected = (8.0 / 10.0) * 4.0
        assert profile.gpa == expected
        assert profile.gpa_scale == 4.0
    
    def test_gpa_scale_validation_negative(self):
        """Test GPA scale validation rejects negative values."""
        with pytest.raises(ValueError, match="GPA scale must be a positive number"):
            profile = AcademicProfile(gpa=3.0, gpa_scale=-1.0, sat_score=1400)
            profile.validate()
    
    def test_gpa_scale_validation_too_large(self):
        """Test GPA scale validation rejects unreasonably large values."""
        with pytest.raises(ValueError, match="GPA scale cannot exceed 100.0"):
            profile = AcademicProfile(gpa=3.0, gpa_scale=150.0, sat_score=1400)
            profile.validate()
    
    def test_gpa_validation_against_scale(self):
        """Test GPA validation uses the correct scale."""
        # Valid on 5.0 scale
        profile = AcademicProfile(gpa=4.5, gpa_scale=5.0, sat_score=1400)
        profile.validate()  # Should not raise
        
        # Invalid - exceeds scale
        with pytest.raises(ValueError, match="GPA must be between 0 and 5.0"):
            profile = AcademicProfile(gpa=5.5, gpa_scale=5.0, sat_score=1400)
            profile.validate()
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_no_test_scores_warning(self, mock_logger):
        """Test warning logged when no test scores provided."""
        mock_log_instance = Mock()
        mock_logger.return_value = mock_log_instance
        
        profile = AcademicProfile(gpa=3.5, sat_score=0, act_score=0)
        profile.validate()
        
        # Should warn about missing test scores
        warning_calls = [str(call) for call in mock_log_instance.warning.call_args_list]
        assert any("No standardized test scores" in call for call in warning_calls)
    
    @patch('app.support.recommendation_engine.logging.getLogger')  
    def test_score_discrepancy_detection(self, mock_logger):
        """Test detection of SAT/ACT score discrepancies."""
        mock_log_instance = Mock()
        mock_logger.return_value = mock_log_instance
        
        # Create profile with conflicting scores: SAT 1500 vs ACT 20 (≈1030 SAT)
        profile = AcademicProfile(gpa=3.5, sat_score=1500, act_score=20)
        profile.validate()
        
        # Should warn about discrepancy
        warning_calls = [str(call) for call in mock_log_instance.warning.call_args_list]
        assert any("discrepancy" in call.lower() for call in warning_calls)
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_unrealistic_pattern_low_sat_high_gpa(self, mock_logger):
        """Test detection of unrealistic SAT/GPA patterns."""
        mock_log_instance = Mock()
        mock_logger.return_value = mock_log_instance
        
        profile = AcademicProfile(gpa=3.8, sat_score=700)  # High GPA, low SAT
        profile.validate()
        
        # Should warn about unusual pattern
        warning_calls = [str(call) for call in mock_log_instance.warning.call_args_list]
        assert any("unusual pattern" in call.lower() for call in warning_calls)
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_unrealistic_pattern_low_act_high_gpa(self, mock_logger):
        """Test detection of unrealistic ACT/GPA patterns."""
        mock_log_instance = Mock()
        mock_logger.return_value = mock_log_instance
        
        profile = AcademicProfile(gpa=3.7, act_score=15)  # High GPA, low ACT
        profile.validate()
        
        # Should warn about unusual pattern
        warning_calls = [str(call) for call in mock_log_instance.warning.call_args_list]
        assert any("unusual pattern" in call.lower() for call in warning_calls)
    
    def test_act_to_sat_conversion_mapping(self):
        """Test ACT to SAT conversion uses correct concordance values."""
        profile = AcademicProfile(gpa=3.5)
        
        # Test key concordance points
        assert profile._convert_act_to_sat(36) == 1600  # Perfect score
        assert profile._convert_act_to_sat(32) == 1440  # Strong score  
        assert profile._convert_act_to_sat(28) == 1300  # Good score
        assert profile._convert_act_to_sat(24) == 1160  # Average score
        assert profile._convert_act_to_sat(20) == 1030  # Below average
        assert profile._convert_act_to_sat(16) == 890   # Low score
        assert profile._convert_act_to_sat(1) == 400    # Minimum
        assert profile._convert_act_to_sat(0) == 400    # Invalid, returns minimum
    
    def test_from_dict_with_gpa_scale(self):
        """Test creating AcademicProfile from dict with GPA scale."""
        data = {
            'GPA': 4.2,
            'SAT': 1450,
            'gpa_scale': 5.0
        }
        
        profile = AcademicProfile.from_dict(data)
        
        assert profile.gpa == 4.2
        assert profile.sat_score == 1450
        assert profile.gpa_scale == 5.0
    
    def test_from_dict_flexible_gpa_scale_keys(self):
        """Test flexible GPA scale key names."""
        data = {
            'gpa': 85.0,
            'sat_score': 1350,
            'GPA_SCALE': 100.0  # Uppercase with underscore
        }
        
        profile = AcademicProfile.from_dict(data)
        
        assert profile.gpa == 85.0
        assert profile.gpa_scale == 100.0


class TestOptimizedEngineWithoutResourceLimits:
    """Test OptimizedRecommendationEngine after removal of resource limits."""
    
    def test_no_resource_limits_applied(self):
        """Test that engine processes all universities without limits."""
        engine = OptimizedRecommendationEngine()
        
        # Create large DataFrame that would have been limited before
        df = pd.DataFrame({
            'id': [f'uni-{i}' for i in range(2000)],
            'name': [f'University {i}' for i in range(2000)],
            'acceptance_rate': [0.1 + (i * 0.0004) for i in range(2000)]
        })
        
        # Engine should process all universities without limiting
        # Note: We can't test the actual processing without mocking the database
        # but we can verify the engine doesn't have resource limit methods
        assert not hasattr(engine, '_apply_resource_limits')
        assert not hasattr(engine, '_check_processing_timeout')
    
    def test_engine_methods_exist(self):
        """Test that essential engine methods still exist after refactoring."""
        engine = OptimizedRecommendationEngine()
        
        # Verify core methods exist
        assert hasattr(engine, 'generate_recommendations')
        assert hasattr(engine, '_find_universities_with_caching')
        assert hasattr(engine, '_vectorized_scoring')
        assert hasattr(engine, '_batch_enrich_universities')
        assert hasattr(engine, '_ai_enrich_with_batching')
        assert hasattr(engine, '_create_and_save_recommendation')
        assert hasattr(engine, 'get_performance_metrics')
        assert hasattr(engine, 'clear_caches')


class TestUtilityFunctions:
    """Test utility functions for data processing and sanitization."""
    
    def test_sanitize_for_json_basic_types(self):
        """Test sanitization of basic data types."""
        data = {
            'string': 'test',
            'int': 123,
            'float': 45.67,
            'bool': True,
            'none': None
        }
        
        result = _sanitize_for_json(data)
        
        assert result == data  # Should be unchanged
    
    def test_sanitize_for_json_uuid_conversion(self):
        """Test UUID objects are converted to strings."""
        test_uuid = uuid.UUID('12345678-1234-5678-1234-567812345678')
        data = {
            'id': test_uuid,
            'name': 'Test University'
        }
        
        result = _sanitize_for_json(data)
        
        assert result['id'] == '12345678-1234-5678-1234-567812345678'
        assert result['name'] == 'Test University'
    
    def test_sanitize_for_json_pandas_nan(self):
        """Test pandas NaN values are converted to None."""
        import pandas as pd
        
        data = {
            'valid_value': 'test',
            'nan_value': pd.NA
        }
        
        result = _sanitize_for_json(data)
        
        assert result['valid_value'] == 'test'
        assert result['nan_value'] is None
    
    def test_sanitize_for_json_numpy_scalars(self):
        """Test numpy scalar types are converted properly."""
        import numpy as np
        
        data = {
            'numpy_int': np.int64(42),
            'numpy_float': np.float64(3.14)
        }
        
        result = _sanitize_for_json(data)
        
        assert result['numpy_int'] == 42
        assert result['numpy_float'] == 3.14
        assert isinstance(result['numpy_int'], int)
        assert isinstance(result['numpy_float'], float)
    
    def test_sanitize_for_json_nested_structures(self):
        """Test recursive sanitization of nested data structures."""
        test_uuid = uuid.UUID('12345678-1234-5678-1234-567812345678')
        
        data = {
            'level1': {
                'level2': {
                    'uuid_field': test_uuid,
                    'list_field': [test_uuid, 'string', 123],
                    'nested_dict': {
                        'another_uuid': test_uuid
                    }
                }
            }
        }
        
        result = _sanitize_for_json(data)
        
        expected_uuid_str = '12345678-1234-5678-1234-567812345678'
        assert result['level1']['level2']['uuid_field'] == expected_uuid_str
        assert result['level1']['level2']['list_field'][0] == expected_uuid_str
        assert result['level1']['level2']['nested_dict']['another_uuid'] == expected_uuid_str
    
    def test_check_for_uuids_finds_uuid(self):
        """Test UUID detection in data structures."""
        test_uuid = uuid.UUID('12345678-1234-5678-1234-567812345678')
        data = {
            'normal_field': 'test',
            'uuid_field': test_uuid
        }
        
        with patch('app.support.recommendation_v2_optimized.logger') as mock_logger:
            result = _check_for_uuids(data)
        
        # Should find UUID and log warning
        mock_logger.warning.assert_called_with(
            f"Found UUID object at root.uuid_field: {test_uuid}"
        )
        assert result is True
    
    def test_check_for_uuids_no_uuids(self):
        """Test UUID detection when no UUIDs present."""
        data = {
            'string_field': 'test',
            'int_field': 123,
            'list_field': ['item1', 'item2'],
            'dict_field': {'nested': 'value'}
        }
        
        result = _check_for_uuids(data)
        
        # Should not find any UUIDs
        assert result is None or result is False
    
    def test_check_for_uuids_nested_structures(self):
        """Test UUID detection in nested data structures."""
        test_uuid = uuid.UUID('87654321-4321-8765-4321-876543218765')
        data = {
            'level1': {
                'level2': [
                    {'nested_uuid': test_uuid}
                ]
            }
        }
        
        with patch('app.support.recommendation_v2_optimized.logger') as mock_logger:
            result = _check_for_uuids(data)
        
        # Should find UUID in nested structure
        mock_logger.warning.assert_called_with(
            f"Found UUID object at root.level1.level2[0].nested_uuid: {test_uuid}"
        )
        assert result is True


class TestIntegrationScenarios:
    """Test integration scenarios with multiple enhanced features."""
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_international_student_profile(self, mock_logger):
        """Test complete flow for international student with different GPA scale."""
        # International student with 10-point GPA scale and only SAT score
        profile = AcademicProfile(
            gpa=8.5,
            gpa_scale=10.0,
            sat_score=1350
            # ACT score not provided (None)
        )
        
        profile.validate()
        
        # Should normalize GPA to 4.0 scale
        expected_gpa = (8.5 / 10.0) * 4.0
        assert abs(profile.gpa - expected_gpa) < 0.01  # Use tolerance for float comparison
        assert profile.gpa_scale == 4.0
        
        # Should log normalization but NOT missing test scores (SAT is provided)
        mock_log_instance = mock_logger.return_value
        log_calls = [str(call) for call in mock_log_instance.info.call_args_list + mock_log_instance.warning.call_args_list]
        
        normalization_logged = any("GPA normalized" in call for call in log_calls)
        # Should NOT warn about missing scores since SAT is provided
        missing_scores_logged = any("No standardized test scores" in call for call in log_calls)
        
        assert normalization_logged
        assert not missing_scores_logged  # Should NOT warn since SAT is provided
    
    @patch('app.support.recommendation_engine.logging.getLogger')
    def test_weighted_gpa_with_score_discrepancy(self, mock_logger):
        """Test weighted GPA normalization with test score discrepancy detection."""
        # Student with weighted 5.0 scale GPA but conflicting test scores
        profile = AcademicProfile(
            gpa=4.6,
            gpa_scale=5.0,
            sat_score=1200,  # Relatively low for high GPA
            act_score=35     # Very high score
        )
        
        profile.validate()
        
        # Should normalize weighted GPA
        expected_gpa = min((4.6 / 5.0) * 4.0, 4.0)
        assert profile.gpa == expected_gpa
        
        # Should detect multiple issues
        mock_log_instance = mock_logger.return_value
        log_calls = [str(call) for call in mock_log_instance.warning.call_args_list + mock_log_instance.info.call_args_list]
        
        # Should log GPA normalization
        normalization_logged = any("GPA normalized" in call for call in log_calls)
        
        # Should detect SAT/ACT discrepancy (1200 SAT vs 35 ACT ≈ 1560 SAT)
        discrepancy_logged = any("discrepancy" in call.lower() for call in log_calls)
        
        assert normalization_logged
        assert discrepancy_logged