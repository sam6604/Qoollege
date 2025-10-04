"""
Unit tests for tests routes functionality.
"""
import pytest
import uuid
from datetime import datetime, timezone
from unittest.mock import Mock, patch
from fastapi import HTTPException, status
from sqlmodel import Session

from app.api.routes.tests import (
    can_create_test,
    create_test,
    read_my_tests,
    read_test,
    delete_test,
    get_test_session,
    get_test_question,
    save_test_response,
    submit_test,
    calculate_question_count,
    calculate_duration,
)
from app.models.question import Subject, TestType, Difficulty
from app.models.test import (
    TestCreateRequest,
    TestPublic,
    TestVisibility,
    TestSessionResponse,
    SingleQuestionResponse,
    TestSubmissionResponse,
    TestEvaluationSummary,
)
from app.models.test_response import SaveResponseRequest, SaveResponseResponse, MCQResponse
from app.models.user import User
from app.models.user_test import UserTestStatus


class TestCanCreateTest:
    """Test cases for can_create_test endpoint."""

    def test_can_create_test_premium_user(self):
        """Test that premium users can create unlimited tests."""
        # Mock user with active account
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = True
        
        mock_db = Mock(spec=Session)
        
        result = can_create_test(db=mock_db, current_user=mock_user)
        
        assert result["can_create"] is True
        assert result["is_premium"] is True
        assert result["remaining_tests"] is None
        assert "Premium user" in result["message"]

    @patch('app.api.routes.tests.crud_test')
    def test_can_create_test_free_user_with_remaining(self, mock_crud_test):
        """Test that free users can create tests if under limit."""
        # Mock user without active account
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = False
        mock_user.id = uuid.uuid4()
        
        mock_db = Mock(spec=Session)
        mock_crud_test.count_by_creator.return_value = 1  # Has created 1 test
        
        result = can_create_test(db=mock_db, current_user=mock_user)
        
        assert result["can_create"] is True
        assert result["is_premium"] is False
        assert result["remaining_tests"] == 2  # 3 - 1 = 2
        assert "2 tests remaining" in result["message"]

    @patch('app.api.routes.tests.crud_test')
    def test_can_create_test_free_user_at_limit(self, mock_crud_test):
        """Test that free users cannot create tests if at limit."""
        # Mock user without active account
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = False
        mock_user.id = uuid.uuid4()
        
        mock_db = Mock(spec=Session)
        mock_crud_test.count_by_creator.return_value = 3  # Has created 3 tests
        
        result = can_create_test(db=mock_db, current_user=mock_user)
        
        assert result["can_create"] is False
        assert result["is_premium"] is False
        assert result["remaining_tests"] == 0
        assert "limit reached" in result["message"]


class TestCalculateQuestionCount:
    """Test cases for calculate_question_count utility function."""

    def test_calculate_question_count_premium_user(self):
        """Test question count for premium users."""
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = True
        
        # Test EBRW for premium users
        count_ebrw = calculate_question_count(mock_user, Subject.EBRW)
        assert count_ebrw == 54
        
        # Test Math for premium users
        count_math = calculate_question_count(mock_user, Subject.MATH)
        assert count_math == 44

    def test_calculate_question_count_free_user(self):
        """Test question count for free users."""
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = False
        
        # Test EBRW for free users
        count_ebrw = calculate_question_count(mock_user, Subject.EBRW)
        assert count_ebrw == 10
        
        # Test Math for free users  
        count_math = calculate_question_count(mock_user, Subject.MATH)
        assert count_math == 10


class TestCalculateDuration:
    """Test cases for calculate_duration utility function."""

    def test_calculate_duration_ebrw_only(self):
        """Test duration calculation for EBRW only."""
        subjects = [Subject.EBRW]
        questions_per_subject = 10
        
        duration = calculate_duration(subjects, questions_per_subject)
        
        # 10 questions * 71 seconds = 710 seconds
        assert duration == 710

    def test_calculate_duration_math_only(self):
        """Test duration calculation for Math only."""
        subjects = [Subject.MATH]
        questions_per_subject = 5
        
        duration = calculate_duration(subjects, questions_per_subject)
        
        # 5 questions * 95 seconds = 475 seconds
        assert duration == 475

    def test_calculate_duration_both_subjects(self):
        """Test duration calculation for both subjects."""
        subjects = [Subject.EBRW, Subject.MATH]
        questions_per_subject = 10
        
        duration = calculate_duration(subjects, questions_per_subject)
        
        # (10 * 71) + (10 * 95) = 710 + 950 = 1660 seconds
        assert duration == 1660


class TestCreateTest:
    """Test cases for create_test endpoint."""

    @patch('app.api.routes.tests.crud_test')
    def test_create_test_success_premium_user(self, mock_crud_test):
        """Test successful test creation for premium user."""
        # Mock user with active account
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = True
        mock_user.id = uuid.uuid4()
        
        mock_db = Mock(spec=Session)
        
        # Mock created test
        test_id = uuid.uuid4()
        mock_test = Mock(spec=TestPublic)
        mock_test.id = test_id
        mock_crud_test.create_test.return_value = mock_test
        
        test_request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["ebrw", "math"]
        )
        
        result = create_test(
            db=mock_db,
            test_request=test_request,
            current_user=mock_user
        )
        
        # Verify test creation was called
        mock_crud_test.create_test.assert_called_once()
        call_args = mock_crud_test.create_test.call_args
        test_create_obj = call_args[1]['obj_in']
        
        assert test_create_obj.test_type == TestType.SAT
        assert test_create_obj.visibility == TestVisibility.PRIVATE
        assert test_create_obj.config["subjects"] == ["ebrw", "math"]
        assert test_create_obj.config["number_of_questions"] == 54  # Premium user with EBRW first
        # Duration calculation: (54 * 71 seconds for EBRW) + (44 * 95 seconds for Math) = 3834 + 4180 = 8014
        assert test_create_obj.total_duration == 8014
        
        assert result == mock_test

    @patch('app.api.routes.tests.crud_test')
    def test_create_test_free_user_under_limit(self, mock_crud_test):
        """Test test creation for free user under limit."""
        # Mock user without active account
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = False
        mock_user.id = uuid.uuid4()
        
        mock_db = Mock(spec=Session)
        mock_crud_test.count_by_creator.return_value = 2  # Under limit
        
        # Mock created test
        mock_test = Mock(spec=TestPublic)
        mock_test.id = uuid.uuid4()  # Add the id attribute that's accessed in the route
        mock_crud_test.create_test.return_value = mock_test
        
        test_request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["math"]
        )
        
        result = create_test(
            db=mock_db,
            test_request=test_request,
            current_user=mock_user
        )
        
        # Verify test creation was called
        mock_crud_test.create_test.assert_called_once()
        call_args = mock_crud_test.create_test.call_args
        test_create_obj = call_args[1]['obj_in']
        
        assert test_create_obj.config["number_of_questions"] == 10  # Free user with Math
        assert test_create_obj.total_duration == 950  # 10 * 95 seconds for Math
        
        assert result == mock_test

    @patch('app.api.routes.tests.crud_test')
    def test_create_test_free_user_at_limit(self, mock_crud_test):
        """Test test creation fails for free user at limit."""
        # Mock user without active account
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = False
        mock_user.id = uuid.uuid4()
        
        mock_db = Mock(spec=Session)
        mock_crud_test.count_by_creator.return_value = 3  # At limit
        
        test_request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["math"]
        )
        
        with pytest.raises(HTTPException) as exc_info:
            create_test(
                db=mock_db,
                test_request=test_request,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN
        assert "limit reached" in str(exc_info.value.detail)

    def test_create_test_invalid_subjects(self):
        """Test test creation with invalid subjects."""
        mock_user = Mock(spec=User)
        mock_user.has_active_account.return_value = True
        mock_db = Mock(spec=Session)
        
        test_request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["invalid_subject"]
        )
        
        with pytest.raises(HTTPException) as exc_info:
            create_test(
                db=mock_db,
                test_request=test_request,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
        assert "Invalid subject" in str(exc_info.value.detail)


class TestReadMyTests:
    """Test cases for read_my_tests endpoint."""

    @patch('app.api.routes.tests.crud_test')
    def test_read_my_tests_success(self, mock_crud_test):
        """Test successful retrieval of user's tests."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        
        # Mock test data
        mock_tests = [Mock(), Mock()]
        mock_crud_test.get_my_tests_with_user_data.return_value = mock_tests
        mock_crud_test.count_my_tests.return_value = 2
        
        # Mock return from actual API call to avoid validation errors
        with patch('app.api.routes.tests.TestsWithUserDataPublic') as mock_response_class:
            mock_response = Mock()
            mock_response.data = mock_tests
            mock_response.count = 2
            mock_response_class.return_value = mock_response
            
            result = read_my_tests(
                db=mock_db,
                skip=0,
                limit=100,
                test_type=TestType.SAT,
                current_user=mock_user
            )
        
        mock_crud_test.get_my_tests_with_user_data.assert_called_once_with(
            mock_db, user_id=mock_user.id, test_type=TestType.SAT, skip=0, limit=100
        )
        mock_crud_test.count_my_tests.assert_called_once_with(
            mock_db, user_id=mock_user.id, test_type=TestType.SAT
        )
        
        assert result.data == mock_tests
        assert result.count == 2


class TestReadTest:
    """Test cases for read_test endpoint."""

    @patch('app.api.routes.tests.crud_test')
    def test_read_test_success_own_test(self, mock_crud_test):
        """Test successful reading of user's own test."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock test owned by user
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_test.deleted_at = None
        mock_crud_test.get.return_value = mock_test
        
        result = read_test(
            db=mock_db,
            test_id=test_id,
            current_user=mock_user
        )
        
        assert result == mock_test

    @patch('app.api.routes.tests.crud_test')
    def test_read_test_not_found(self, mock_crud_test):
        """Test reading non-existent test."""
        mock_user = Mock(spec=User)
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        mock_crud_test.get.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            read_test(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_404_NOT_FOUND

    @patch('app.api.routes.tests.crud_test')
    def test_read_test_unauthorized_private(self, mock_crud_test):
        """Test reading private test of another user."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        other_user_id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock test owned by other user
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = other_user_id
        mock_crud_test.get.return_value = mock_test
        
        with pytest.raises(HTTPException) as exc_info:
            read_test(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN

    @patch('app.api.routes.tests.crud_test')
    def test_read_test_deleted(self, mock_crud_test):
        """Test reading deleted test."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock deleted test
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_test.deleted_at = datetime.now(timezone.utc)
        mock_crud_test.get.return_value = mock_test
        
        with pytest.raises(HTTPException) as exc_info:
            read_test(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_404_NOT_FOUND
        assert "deleted" in str(exc_info.value.detail)


class TestDeleteTest:
    """Test cases for delete_test endpoint."""

    @patch('app.api.routes.tests.crud_test')
    def test_delete_test_success(self, mock_crud_test):
        """Test successful test deletion."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock test owned by user
        mock_test = Mock()
        mock_test.created_by = mock_user.id
        mock_test.deleted_at = None
        mock_crud_test.get.return_value = mock_test
        
        # Mock soft deleted test
        mock_deleted_test = Mock()
        mock_crud_test.soft_delete.return_value = mock_deleted_test
        
        result = delete_test(
            db=mock_db,
            test_id=test_id,
            current_user=mock_user
        )
        
        mock_crud_test.soft_delete.assert_called_once_with(mock_db, id=uuid.UUID(test_id))
        assert result == mock_deleted_test

    @patch('app.api.routes.tests.crud_test')
    def test_delete_test_unauthorized(self, mock_crud_test):
        """Test deleting test of another user."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        other_user_id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock test owned by other user
        mock_test = Mock()
        mock_test.created_by = other_user_id
        mock_crud_test.get.return_value = mock_test
        
        with pytest.raises(HTTPException) as exc_info:
            delete_test(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN

    @patch('app.api.routes.tests.crud_test')
    def test_delete_test_already_deleted(self, mock_crud_test):
        """Test deleting already deleted test."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock already deleted test
        mock_test = Mock()
        mock_test.created_by = mock_user.id
        mock_test.deleted_at = datetime.now(timezone.utc)
        mock_crud_test.get.return_value = mock_test
        
        with pytest.raises(HTTPException) as exc_info:
            delete_test(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_404_NOT_FOUND
        assert "already been deleted" in str(exc_info.value.detail)


class TestGetTestSession:
    """Test cases for get_test_session endpoint."""

    def test_get_test_session_invalid_uuid(self):
        """Test get_test_session with invalid UUID."""
        mock_user = Mock(spec=User)
        mock_db = Mock(spec=Session)
        
        with pytest.raises(HTTPException) as exc_info:
            get_test_session(
                db=mock_db,
                test_id="invalid-uuid",
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
        assert "Invalid test ID format" in str(exc_info.value.detail)

    @patch('app.api.routes.tests.crud_test')
    def test_get_test_session_test_not_found(self, mock_crud_test):
        """Test get_test_session with non-existent test."""
        mock_user = Mock(spec=User)
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        mock_crud_test.get.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            get_test_session(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_404_NOT_FOUND

    @patch('app.api.routes.tests.crud_test_question')
    @patch('app.api.routes.tests.crud_user_test')
    def test_get_test_session_success_not_started(
        self, mock_crud_user_test, mock_crud_test_question
    ):
        """Test successful get_test_session for not started test."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        test_uuid = uuid.UUID(test_id)
        
        # Mock the new consolidated get_test_and_user_test method
        mock_crud_user_test.get_test_and_user_test.return_value = {
            "test": {
                "id": test_uuid,
                "test_type": TestType.SAT,
                "visibility": TestVisibility.PRIVATE,
                "created_by": mock_user.id,
                "deleted_at": None,
                "config": {"subjects": ["ebrw", "math"]},
                "total_duration": 1000
            },
            "user_test": None  # Not started
        }
        
        # Mock test questions
        mock_questions = [Mock(), Mock()]
        mock_crud_test_question.get_by_test_id.return_value = mock_questions
        
        # Mock the new consolidated progress method
        mock_crud_test_question.get_session_progress_with_subjects.return_value = {
            "progress": {
                "total_questions": 4,
                "answered_count": 0,
                "progress_percentage": 0.0,
                "time_remaining_seconds": None,
                "started_at": None,
                "status": UserTestStatus.NOT_STARTED,
                "answered_question_ids": []
            },
            "questions_by_subject": {
                "ebrw": [uuid.uuid4(), uuid.uuid4()],
                "math": [uuid.uuid4(), uuid.uuid4()]
            },
            "subject_progress": {
                "ebrw": {"total": 2, "answered": 0, "percentage": 0.0},
                "math": {"total": 2, "answered": 0, "percentage": 0.0}
            }
        }
        
        result = get_test_session(
            db=mock_db,
            test_id=test_id,
            current_user=mock_user
        )
        
        assert isinstance(result, TestSessionResponse)
        assert result.test_info.test_id == test_uuid
        assert result.test_info.current_status == UserTestStatus.NOT_STARTED
        assert result.results is None  # No results for not started test


class TestGetTestQuestion:
    """Test cases for get_test_question endpoint."""

    def test_get_test_question_invalid_uuids(self):
        """Test get_test_question with invalid UUIDs."""
        mock_user = Mock(spec=User)
        mock_db = Mock(spec=Session)
        
        with pytest.raises(HTTPException) as exc_info:
            get_test_question(
                db=mock_db,
                test_id="invalid-uuid",
                question_id="invalid-uuid",
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST

    @patch('app.api.routes.tests.crud_test')
    @patch('app.api.routes.tests.crud_test_question')
    @patch('app.api.routes.tests.crud_user_test')
    def test_get_test_question_success(
        self, mock_crud_user_test, mock_crud_test_question, mock_crud_test
    ):
        """Test successful get_test_question."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        question_id = str(uuid.uuid4())
        question_uuid = uuid.UUID(question_id)
        
        # Mock test
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_crud_test.get.return_value = mock_test
        
        # Mock question data
        mock_question = Mock()
        mock_question.id = question_uuid
        mock_question.content = {
            "question_text": "What is 2+2?",
            "options": ["A) 3", "B) 4", "C) 5", "D) 6"],
            "correct_answer": "B",
            "visual_type": "multiple_choice"
        }
        mock_question.subject = Subject.MATH
        mock_question.difficulty = Difficulty.EASY
        
        mock_user_response = Mock()
        mock_user_response.response = {"selected_option": "B"}
        mock_user_response.time_spent = 30
        
        mock_crud_test_question.get_single_test_question.return_value = {
            "question": mock_question,
            "user_response": mock_user_response
        }
        
        # Mock questions by subject for numbering
        mock_crud_test_question.get_questions_by_subject.return_value = {
            "math": [question_uuid, uuid.uuid4()]
        }
        
        # Mock user test
        mock_user_test = Mock()
        mock_user_test.status = UserTestStatus.IN_PROGRESS
        mock_crud_user_test.get_by_user_and_test.return_value = mock_user_test
        
        result = get_test_question(
            db=mock_db,
            test_id=test_id,
            question_id=question_id,
            current_user=mock_user
        )
        
        assert isinstance(result, SingleQuestionResponse)
        assert result.question_data.question_id == question_uuid
        assert result.question_data.question_number == 1
        assert result.test_status == UserTestStatus.IN_PROGRESS
        assert result.can_modify_response is True


class TestSaveTestResponse:
    """Test cases for save_test_response endpoint."""

    def test_save_test_response_invalid_uuids(self):
        """Test save_test_response with invalid UUIDs."""
        mock_user = Mock(spec=User)
        mock_db = Mock(spec=Session)
        response_data = SaveResponseRequest(response=MCQResponse(ans=[1]))
        
        with pytest.raises(HTTPException) as exc_info:
            save_test_response(
                db=mock_db,
                test_id="invalid-uuid",
                question_id="invalid-uuid",
                response_data=response_data,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST

    @patch('app.api.routes.tests.crud_test')
    @patch('app.api.routes.tests.crud_test_question')
    @patch('app.api.routes.tests.crud_user_test')
    @patch('app.api.routes.tests.crud_test_response')
    def test_save_test_response_success(
        self, mock_crud_test_response, mock_crud_user_test, 
        mock_crud_test_question, mock_crud_test
    ):
        """Test successful save_test_response."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        question_id = str(uuid.uuid4())
        # Convert to UUID for validation but don't store unused variables
        uuid.UUID(test_id)  # Validates format
        uuid.UUID(question_id)  # Validates format
        
        # Mock test
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_crud_test.get.return_value = mock_test
        
        # Mock question
        mock_question = Mock()
        mock_crud_test_question.get_single_test_question.return_value = {
            "question": mock_question
        }
        
        # Mock user test
        mock_user_test = Mock()
        mock_user_test.status = UserTestStatus.IN_PROGRESS
        mock_crud_user_test.get_by_user_and_test.return_value = mock_user_test
        mock_crud_user_test.check_test_expiry.return_value = False
        
        # Mock response saving
        mock_validation_result = Mock()
        mock_validation_result.is_valid = True
        mock_crud_test_response.save_response.return_value = (Mock(), mock_validation_result)
        
        response_data = SaveResponseRequest(response=MCQResponse(ans=[1]))
        
        result = save_test_response(
            db=mock_db,
            test_id=test_id,
            question_id=question_id,
            response_data=response_data,
            current_user=mock_user
        )
        
        assert isinstance(result, SaveResponseResponse)
        assert result.success is True
        assert "saved successfully" in result.message

    @patch('app.api.routes.tests.crud_test')
    @patch('app.api.routes.tests.crud_test_question')
    @patch('app.api.routes.tests.crud_user_test')
    def test_save_test_response_test_completed(
        self, mock_crud_user_test, mock_crud_test_question, mock_crud_test
    ):
        """Test save_test_response on completed test."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        question_id = str(uuid.uuid4())
        
        # Mock test
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_crud_test.get.return_value = mock_test
        
        # Mock question
        mock_question = Mock()
        mock_crud_test_question.get_single_test_question.return_value = {
            "question": mock_question
        }
        
        # Mock completed user test
        mock_user_test = Mock()
        mock_user_test.status = UserTestStatus.COMPLETED
        mock_crud_user_test.get_by_user_and_test.return_value = mock_user_test
        
        response_data = SaveResponseRequest(response=MCQResponse(ans=[1]))
        
        with pytest.raises(HTTPException) as exc_info:
            save_test_response(
                db=mock_db,
                test_id=test_id,
                question_id=question_id,
                response_data=response_data,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
        assert "Cannot save response" in str(exc_info.value.detail)


class TestSubmitTest:
    """Test cases for submit_test endpoint."""

    def test_submit_test_invalid_uuid(self):
        """Test submit_test with invalid UUID."""
        mock_user = Mock(spec=User)
        mock_db = Mock(spec=Session)
        
        with pytest.raises(HTTPException) as exc_info:
            submit_test(
                db=mock_db,
                test_id="invalid-uuid",
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST

    @patch('app.api.routes.tests.crud_test')
    @patch('app.api.routes.tests.crud_user_test')
    @patch('app.api.routes.tests.crud_test_response')
    @patch('app.api.routes.tests.crud_test_question')
    def test_submit_test_success(
        self, mock_crud_test_question, mock_crud_test_response,
        mock_crud_user_test, mock_crud_test
    ):
        """Test successful test submission."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        test_uuid = uuid.UUID(test_id)
        
        # Mock test
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_crud_test.get.return_value = mock_test
        
        # Mock user test
        mock_user_test = Mock()
        mock_user_test.status = UserTestStatus.IN_PROGRESS
        mock_user_test.final_score = 85
        mock_user_test.finished_at = datetime.now(timezone.utc)
        mock_user_test.duration = 1800
        mock_crud_user_test.get_by_user_and_test.return_value = mock_user_test
        mock_crud_user_test.check_test_expiry.return_value = False
        mock_crud_user_test.submit_test.return_value = Mock()
        
        # Mock evaluation results
        mock_crud_test_response.bulk_evaluate_test.return_value = {
            "answered_questions": 10,
            "correct_answers": 8,
            "incorrect_answers": 2,
            "score_percentage": 80.0,
            "evaluation_completed_at": datetime.now(timezone.utc)
        }
        
        mock_crud_test_response.calculate_score.return_value = {
            "subject_breakdown": {
                "math": {"total": 5, "correct": 4, "incorrect": 1, "percentage": 80},
                "ebrw": {"total": 5, "correct": 4, "incorrect": 1, "percentage": 80}
            }
        }
        
        mock_crud_test_question.count_by_test_id.return_value = 10
        
        result = submit_test(
            db=mock_db,
            test_id=test_id,
            current_user=mock_user
        )
        
        assert isinstance(result, TestSubmissionResponse)
        assert result.success is True
        assert result.final_score == 85
        assert result.test_id == test_uuid
        assert isinstance(result.evaluation_summary, TestEvaluationSummary)

    @patch('app.api.routes.tests.crud_test')
    @patch('app.api.routes.tests.crud_user_test')
    def test_submit_test_already_completed(self, mock_crud_user_test, mock_crud_test):
        """Test submit_test on already completed test."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock test
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_crud_test.get.return_value = mock_test
        
        # Mock completed user test
        mock_user_test = Mock()
        mock_user_test.status = UserTestStatus.COMPLETED
        mock_crud_user_test.get_by_user_and_test.return_value = mock_user_test
        
        with pytest.raises(HTTPException) as exc_info:
            submit_test(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
        assert "already been submitted" in str(exc_info.value.detail)

    @patch('app.api.routes.tests.crud_test')
    @patch('app.api.routes.tests.crud_user_test')
    def test_submit_test_no_session(self, mock_crud_user_test, mock_crud_test):
        """Test submit_test when no session exists."""
        mock_user = Mock(spec=User)
        mock_user.id = uuid.uuid4()
        mock_db = Mock(spec=Session)
        test_id = str(uuid.uuid4())
        
        # Mock test
        mock_test = Mock()
        mock_test.visibility = TestVisibility.PRIVATE
        mock_test.created_by = mock_user.id
        mock_crud_test.get.return_value = mock_test
        
        # No user test session
        mock_crud_user_test.get_by_user_and_test.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            submit_test(
                db=mock_db,
                test_id=test_id,
                current_user=mock_user
            )
        
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
        assert "session not found" in str(exc_info.value.detail)