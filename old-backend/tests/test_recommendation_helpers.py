"""
Unit tests for recommendation helper functions.
Tests the individual helper functions extracted from get_latest_recommendation.
"""
import pytest
from unittest.mock import Mock, patch, MagicMock
from datetime import datetime, timezone

from app.constants.recommendation_status import RecommendationStatus
from app.models.recommendation import Recommendation, RecommendedUniversity
from app.api.routes.recommendations import (
    _validate_user_access,
    _ensure_utc_timezone,
    _build_error_response,
    _get_latest_recommendation,
    _get_successful_recommendation,
    _determine_data_source,
    _get_university_recommendations,
    _fetch_universities_batch,
    _process_university_recommendations,
    _build_success_response
)


class TestValidateUserAccess:
    """Test user access validation."""
    
    def test_valid_user_with_active_account_and_student_role(self):
        """Test user with active account and student role passes validation."""
        current_user = Mock()
        current_user.has_active_account.return_value = True
        current_user.roles = [Mock(role="STUDENT")]
        current_user.id = "user-123"
        
        # Should not raise exception
        _validate_user_access(current_user)
    
    def test_user_without_active_account_raises_exception(self):
        """Test user without active account raises HTTPException."""
        from fastapi import HTTPException
        
        current_user = Mock()
        current_user.has_active_account.return_value = False
        current_user.roles = [Mock(role="STUDENT")]
        current_user.id = "user-123"
        
        with pytest.raises(HTTPException) as exc_info:
            _validate_user_access(current_user)
        
        assert exc_info.value.status_code == 403
        assert "active subscription or purchase" in exc_info.value.detail
    
    def test_user_without_student_role_raises_exception(self):
        """Test user without student role raises HTTPException."""
        from fastapi import HTTPException
        from app.constants.user_role import UserRole
        
        current_user = Mock()
        current_user.has_active_account.return_value = True
        current_user.roles = [Mock(role="ADMIN")]  # Not STUDENT
        current_user.id = "user-123"
        
        with pytest.raises(HTTPException) as exc_info:
            _validate_user_access(current_user)
        
        assert exc_info.value.status_code == 403
        assert "not authorized" in exc_info.value.detail
    
    def test_user_with_one_time_purchase_passes_validation(self):
        """Test user with one-time purchase (no active subscription) passes validation."""
        current_user = Mock()
        current_user.has_active_account.return_value = True  # True due to one-time purchase
        current_user.roles = [Mock(role="STUDENT")]
        current_user.id = "user-123"
        
        # Should not raise exception
        _validate_user_access(current_user)


class TestEnsureUtcTimezone:
    """Test timezone handling utility."""
    
    def test_naive_datetime_gets_utc_timezone(self):
        """Test naive datetime gets UTC timezone added."""
        naive_dt = datetime(2024, 1, 15, 10, 30, 0)
        
        result = _ensure_utc_timezone(naive_dt)
        
        assert result.tzinfo == timezone.utc
        assert result.year == 2024
        assert result.month == 1
        assert result.day == 15
    
    def test_aware_datetime_unchanged(self):
        """Test datetime with timezone is returned unchanged."""
        aware_dt = datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc)
        
        result = _ensure_utc_timezone(aware_dt)
        
        assert result == aware_dt
        assert result.tzinfo == timezone.utc


class TestBuildErrorResponse:
    """Test error response building."""
    
    def test_build_error_response_with_status_enum(self):
        """Test building error response with valid status enum."""
        created_at = datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc)
        status_enum = RecommendationStatus.ERROR_CGPA_NOT_FOUND
        
        with patch('app.api.routes.recommendations.get_user_message') as mock_get_message, \
             patch('app.api.routes.recommendations.is_error_status') as mock_is_error:
            
            mock_get_message.return_value = {
                "title": "GPA Required",
                "message": "Your GPA is needed",
                "action": "Please add your GPA"
            }
            mock_is_error.return_value = True
            
            result = _build_error_response(
                status_enum.value,
                status_enum,
                created_at
            )
            
            assert result["status"] == "ERROR_CGPA_NOT_FOUND"
            assert result["is_error"] is True
            assert result["recommendations"] == []
            assert result["metadata"]["recommendation_count"] == 0
            assert result["metadata"]["requires_user_action"] is True
            assert result["status_details"]["title"] == "GPA Required"
    
    def test_build_error_response_without_status_enum(self):
        """Test building error response without status enum (unknown status)."""
        created_at = datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc)
        
        result = _build_error_response("UNKNOWN_STATUS", None, created_at)
        
        assert result["status"] == "UNKNOWN_STATUS"
        assert result["is_error"] is False
        assert result["recommendations"] == []
        assert result["status_details"]["title"] == "Unknown Status"
        assert result["status_details"]["action"] is not None


class TestDetermineDataSource:
    """Test data source determination logic."""
    
    def test_latest_recommendation_with_success_status(self):
        """Test using latest recommendation when it has success status."""
        latest_rec = Mock()
        latest_rec.status = RecommendationStatus.COMPLETED
        session = Mock()
        user_id = "user-123"
        
        with patch('app.api.routes.recommendations.is_error_status') as mock_is_error:
            mock_is_error.return_value = False
            
            data_source, status_enum = _determine_data_source(latest_rec, session, user_id)
            
            assert data_source == latest_rec
            assert status_enum == RecommendationStatus.COMPLETED
            # Should not call session for successful recommendation
            session.exec.assert_not_called()
    
    def test_latest_recommendation_with_error_status_and_successful_fallback(self):
        """Test fallback to successful recommendation when latest has error."""
        latest_rec = Mock()
        latest_rec.status = RecommendationStatus.ERROR_CGPA_NOT_FOUND
        
        successful_rec = Mock()
        successful_rec.id = "successful-rec-456"
        
        session = Mock()
        session.exec.return_value.first.return_value = successful_rec
        user_id = "user-123"
        
        with patch('app.api.routes.recommendations.is_error_status') as mock_is_error, \
             patch('app.api.routes.recommendations._get_successful_recommendation') as mock_get_successful:
            
            mock_is_error.return_value = True
            mock_get_successful.return_value = successful_rec
            
            data_source, status_enum = _determine_data_source(latest_rec, session, user_id)
            
            assert data_source == successful_rec
            assert status_enum == RecommendationStatus.ERROR_CGPA_NOT_FOUND
            mock_get_successful.assert_called_once_with(session, user_id)
    
    def test_latest_recommendation_with_error_status_no_successful_fallback(self):
        """Test handling when no successful recommendation exists."""
        latest_rec = Mock()
        latest_rec.status = RecommendationStatus.ERROR_CGPA_NOT_FOUND
        
        session = Mock()
        user_id = "user-123"
        
        with patch('app.api.routes.recommendations.is_error_status') as mock_is_error, \
             patch('app.api.routes.recommendations._get_successful_recommendation') as mock_get_successful:
            
            mock_is_error.return_value = True
            mock_get_successful.return_value = None
            
            data_source, status_enum = _determine_data_source(latest_rec, session, user_id)
            
            assert data_source is None
            assert status_enum == RecommendationStatus.ERROR_CGPA_NOT_FOUND


class TestProcessUniversityRecommendations:
    """Test university recommendation processing."""
    
    def test_process_recommendations_with_valid_data(self):
        """Test processing recommendations with complete university data."""
        # Mock university recommendations
        rec1 = Mock()
        rec1.university_id = "uni-1"
        rec1.model_dump.return_value = {
            "recommendation_id": "rec-1",
            "university_id": "uni-1",
            "user_score": 85.5
        }
        
        rec2 = Mock()
        rec2.university_id = "uni-2"
        rec2.model_dump.return_value = {
            "recommendation_id": "rec-1",
            "university_id": "uni-2", 
            "user_score": 78.2
        }
        
        university_recommendations = [rec1, rec2]
        
        # Mock university map
        university_map = {
            "uni-1": {
                "id": "uni-1",
                "name": "Stanford University",
                "academics": {"majors": ["CS"]},
                "admissions": {"sat_range": "1400-1570"},
                "website": "https://stanford.edu",
                "location": {"state": "CA"}
            },
            "uni-2": {
                "id": "uni-2",
                "name": "MIT",
                "academics": {"majors": ["CS", "EE"]},
                "admissions": {"sat_range": "1510-1580"},
                "website": "https://mit.edu",
                "location": {"state": "MA"}
            }
        }
        
        result = _process_university_recommendations(
            university_recommendations, university_map, "user-123"
        )
        
        assert len(result) == 2
        
        # Check first recommendation
        first_rec = result[0]
        assert first_rec["university_id"] == "uni-1"
        assert first_rec["user_score"] == 85.5
        assert first_rec["university"]["name"] == "Stanford University"
        assert first_rec["university"]["state"] == "CA"
        
        # Check second recommendation
        second_rec = result[1]
        assert second_rec["university_id"] == "uni-2"
        assert second_rec["user_score"] == 78.2
        assert second_rec["university"]["name"] == "MIT"
        assert second_rec["university"]["state"] == "MA"
    
    def test_process_recommendations_with_missing_university_data(self):
        """Test processing when some university data is missing."""
        rec1 = Mock()
        rec1.university_id = "uni-1"
        rec1.model_dump.return_value = {
            "recommendation_id": "rec-1",
            "university_id": "uni-1",
            "user_score": 85.5
        }
        
        rec2 = Mock()
        rec2.university_id = "uni-missing"
        rec2.model_dump.return_value = {
            "recommendation_id": "rec-1",
            "university_id": "uni-missing",
            "user_score": 78.2
        }
        
        university_recommendations = [rec1, rec2]
        
        # University map missing uni-missing
        university_map = {
            "uni-1": {
                "id": "uni-1",
                "name": "Stanford University",
                "academics": {},
                "admissions": {},
                "website": "https://stanford.edu",
                "location": {"state": "CA"}
            }
        }
        
        result = _process_university_recommendations(
            university_recommendations, university_map, "user-123"
        )
        
        # Should only return the first one, skip the missing university
        assert len(result) == 1
        assert result[0]["university_id"] == "uni-1"
    
    def test_process_recommendations_with_university_without_state(self):
        """Test processing university data without state information."""
        rec1 = Mock()
        rec1.university_id = "uni-1"
        rec1.model_dump.return_value = {
            "recommendation_id": "rec-1",
            "university_id": "uni-1",
            "user_score": 85.5
        }
        
        university_recommendations = [rec1]
        
        # University map without location/state
        university_map = {
            "uni-1": {
                "id": "uni-1",
                "name": "International University",
                "academics": {},
                "admissions": {},
                "website": "https://international.edu"
                # No location field
            }
        }
        
        result = _process_university_recommendations(
            university_recommendations, university_map, "user-123"
        )
        
        assert len(result) == 1
        assert result[0]["university_id"] == "uni-1"
        assert "state" not in result[0]["university"]
    
    def test_process_recommendations_with_uuid_objects(self):
        """Test processing recommendations with UUID objects gets converted to strings."""
        import uuid
        
        rec1 = Mock()
        rec_uuid = uuid.uuid4()
        uni_uuid = uuid.uuid4()
        
        # Set the university_id attribute used for lookup
        rec1.university_id = uni_uuid
        
        rec1.model_dump.return_value = {
            "recommendation_id": rec_uuid,  # UUID object
            "university_id": uni_uuid,     # UUID object  
            "user_score": 85.5
        }
        
        university_recommendations = [rec1]
        
        university_map = {
            str(uni_uuid): {
                "id": str(uni_uuid),
                "name": "UUID University",
                "academics": {},
                "admissions": {},
                "website": "https://uuid.edu"
            }
        }
        
        result = _process_university_recommendations(
            university_recommendations, university_map, "user-123"
        )
        
        assert len(result) == 1
        # Should convert UUIDs to strings
        assert result[0]["recommendation_id"] == str(rec_uuid)
        assert result[0]["university_id"] == str(uni_uuid)
        assert isinstance(result[0]["recommendation_id"], str)
        assert isinstance(result[0]["university_id"], str)


class TestBuildSuccessResponse:
    """Test success response building."""
    
    def test_build_success_response_with_status_enum(self):
        """Test building success response with valid status enum."""
        processed_recommendations = [
            {
                "university_id": "uni-1",
                "user_score": 85.5,
                "university": {"name": "Stanford"}
            }
        ]
        created_at = datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc)
        status_enum = RecommendationStatus.COMPLETED
        
        with patch('app.api.routes.recommendations.get_user_message') as mock_get_message, \
             patch('app.api.routes.recommendations.is_error_status') as mock_is_error:
            
            mock_get_message.return_value = {
                "title": "Recommendations Ready",
                "message": "Your recommendations are ready",
                "action": None
            }
            mock_is_error.return_value = False
            
            result = _build_success_response(
                status_enum.value,
                status_enum,
                processed_recommendations,
                created_at
            )
            
            assert result["status"] == "COMPLETED"
            assert result["is_error"] is False
            assert len(result["recommendations"]) == 1
            assert result["metadata"]["recommendation_count"] == 1
            assert result["metadata"]["requires_user_action"] is False
            assert result["status_details"]["title"] == "Recommendations Ready"
    
    def test_build_success_response_without_status_enum(self):
        """Test building success response without status enum."""
        processed_recommendations = []
        created_at = datetime(2024, 1, 15, 10, 30, 0, tzinfo=timezone.utc)
        
        result = _build_success_response(
            "UNKNOWN_STATUS",
            None,
            processed_recommendations,
            created_at
        )
        
        assert result["status"] == "UNKNOWN_STATUS"
        assert result["is_error"] is False
        assert result["recommendations"] == []
        assert result["metadata"]["recommendation_count"] == 0
        assert result["status_details"]["title"] == "Recommendations Ready"
        assert result["status_details"]["action"] is None


class TestDatabaseQueryFunctions:
    """Test database query functions (with mocked sessions)."""
    
    def test_get_latest_recommendation(self):
        """Test getting latest recommendation for user."""
        mock_session = Mock()
        mock_recommendation = Mock()
        mock_recommendation.id = "rec-123"
        mock_session.exec.return_value.first.return_value = mock_recommendation
        
        result = _get_latest_recommendation(mock_session, "user-123")
        
        assert result == mock_recommendation
        mock_session.exec.assert_called_once()
    
    def test_get_successful_recommendation(self):
        """Test getting latest successful recommendation for user."""
        mock_session = Mock()
        mock_recommendation = Mock()
        mock_recommendation.id = "rec-successful-123"
        mock_session.exec.return_value.first.return_value = mock_recommendation
        
        result = _get_successful_recommendation(mock_session, "user-123")
        
        assert result == mock_recommendation
        mock_session.exec.assert_called_once()
    
    def test_get_university_recommendations(self):
        """Test getting university recommendations for a recommendation."""
        mock_session = Mock()
        mock_university_recs = [Mock(), Mock()]
        mock_session.exec.return_value.all.return_value = mock_university_recs
        
        result = _get_university_recommendations(mock_session, "rec-123")
        
        assert result == mock_university_recs
        mock_session.exec.assert_called_once()


class TestFetchUniversitiesBatch:
    """Test batch university fetching."""
    
    @patch('app.api.routes.recommendations.engine')
    @patch('app.api.routes.recommendations.transform_university_data')
    @patch('app.api.routes.recommendations.text')
    def test_fetch_universities_batch(self, mock_text, mock_transform, mock_engine):
        """Test batch fetching of universities."""
        # Mock database connection and results
        mock_connection = Mock()
        mock_engine.connect.return_value.__enter__.return_value = mock_connection
        
        mock_result = Mock()
        mock_connection.execute.return_value = mock_result
        mock_result.fetchall.return_value = ["row1", "row2"]
        
        mock_transform.return_value = [
            {"id": "uni-1", "name": "Stanford"},
            {"id": "uni-2", "name": "MIT"}
        ]
        
        university_ids = ["uni-1", "uni-2"]
        result = _fetch_universities_batch(university_ids)
        
        assert len(result) == 2
        assert "uni-1" in result
        assert "uni-2" in result
        assert result["uni-1"]["name"] == "Stanford"
        assert result["uni-2"]["name"] == "MIT"
        
        mock_connection.execute.assert_called_once()
        mock_transform.assert_called_once_with(["row1", "row2"])