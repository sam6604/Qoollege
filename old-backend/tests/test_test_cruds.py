"""
Unit tests for test CRUD services functionality.
"""
import pytest
import uuid
from datetime import datetime, timezone, timedelta
from unittest.mock import Mock, patch, MagicMock
from sqlmodel import Session, select

from app.cruds.test import CRUDTest, test as crud_test
from app.cruds.test_response import CRUDTestResponse, test_response as crud_test_response
from app.cruds.test_question import test_question as crud_test_question
from app.cruds.user_test import user_test as crud_user_test
from app.models.question import Subject, TestType, Difficulty, Question
from app.models.test import (
    Test,
    TestCreate,
    TestUpdate,
    TestVisibility,
    TestWithUserDataPublic,
)
from app.models.test_response import (
    TestResponse,
    TestResponseCreate,
    TestResponseUpdate,
    MCQResponse,
    ParagraphMCQResponse,
)
from app.models.user_test import UserTest, UserTestStatus
from app.services.response_validator import ValidationResult
from app.seeds.question_content_models import VisualType


class TestCRUDTest:
    """Test cases for CRUDTest service."""

    def test_crud_test_initialization(self):
        """Test CRUDTest initialization."""
        crud = CRUDTest(Test)
        assert crud.model == Test

    def test_get_by_creator(self):
        """Test getting tests by creator."""
        mock_db = Mock(spec=Session)
        mock_result = Mock()
        mock_result.all.return_value = [Mock(spec=Test), Mock(spec=Test)]
        mock_db.exec.return_value = mock_result
        
        creator_id = uuid.uuid4()
        
        result = crud_test.get_by_creator(
            db=mock_db,
            creator_id=creator_id,
            skip=0,
            limit=10
        )
        
        assert len(result) == 2
        mock_db.exec.assert_called_once()

    def test_count_by_creator(self):
        """Test counting tests by creator."""
        mock_db = Mock(spec=Session)
        mock_db.exec.return_value.one.return_value = 5
        
        creator_id = uuid.uuid4()
        
        result = crud_test.count_by_creator(db=mock_db, creator_id=creator_id)
        
        assert result == 5
        mock_db.exec.assert_called_once()

    def test_get_by_visibility(self):
        """Test getting tests by visibility."""
        mock_db = Mock(spec=Session)
        mock_result = Mock()
        mock_result.all.return_value = [Mock(spec=Test)]
        mock_db.exec.return_value = mock_result
        
        result = crud_test.get_by_visibility(
            db=mock_db,
            visibility=TestVisibility.PUBLIC,
            skip=0,
            limit=50
        )
        
        assert len(result) == 1
        mock_db.exec.assert_called_once()

    def test_get_by_test_type(self):
        """Test getting tests by test type."""
        mock_db = Mock(spec=Session)
        mock_result = Mock()
        mock_result.all.return_value = [Mock(spec=Test), Mock(spec=Test)]
        mock_db.exec.return_value = mock_result
        
        result = crud_test.get_by_test_type(
            db=mock_db,
            test_type=TestType.SAT,
            skip=0,
            limit=100
        )
        
        assert len(result) == 2
        mock_db.exec.assert_called_once()

    def test_create_test(self):
        """Test creating a new test."""
        mock_db = Mock(spec=Session)
        creator_id = uuid.uuid4()
        
        test_create = TestCreate(
            test_type=TestType.SAT,
            total_duration=1800,
            config={"subjects": ["math", "ebrw"]},
            visibility=TestVisibility.PRIVATE
        )
        
        # Mock the created test
        mock_test = Mock(spec=Test)
        mock_test.id = uuid.uuid4()
        mock_test.created_by = creator_id
        
        # Mock database operations
        def mock_add(obj):
            # Simulate setting the creator_id
            obj.created_by = creator_id
            obj.id = mock_test.id
        
        mock_db.add = mock_add
        mock_db.commit = Mock()
        mock_db.refresh = Mock()
        
        # Patch the Test constructor to return our mock
        with patch('app.cruds.test.Test') as mock_test_class:
            mock_test_class.return_value = mock_test
            
            result = crud_test.create_test(
                db=mock_db,
                obj_in=test_create,
                creator_id=creator_id
            )
        
        assert result == mock_test
        assert result.created_by == creator_id
        mock_db.commit.assert_called_once()

    def test_get_user_active_tests(self):
        """Test getting user's accessible tests."""
        mock_db = Mock(spec=Session)
        mock_result = Mock()
        mock_result.all.return_value = [Mock(spec=Test), Mock(spec=Test)]
        mock_db.exec.return_value = mock_result
        
        user_id = uuid.uuid4()
        
        result = crud_test.get_user_active_tests(
            db=mock_db,
            user_id=user_id,
            skip=0,
            limit=20
        )
        
        assert len(result) == 2
        mock_db.exec.assert_called_once()

    def test_soft_delete(self):
        """Test soft deleting a test."""
        mock_db = Mock(spec=Session)
        test_id = uuid.uuid4()
        
        # Mock existing test
        mock_test = Mock(spec=Test)
        mock_test.id = test_id
        mock_test.deleted_at = None
        
        # Mock get method
        with patch.object(crud_test, 'get', return_value=mock_test):
            result = crud_test.soft_delete(db=mock_db, id=test_id)
        
        assert result == mock_test
        assert mock_test.deleted_at is not None
        mock_db.add.assert_called_once_with(mock_test)
        mock_db.commit.assert_called_once()

    def test_soft_delete_nonexistent(self):
        """Test soft deleting a non-existent test."""
        mock_db = Mock(spec=Session)
        test_id = uuid.uuid4()
        
        # Mock get method returning None
        with patch.object(crud_test, 'get', return_value=None):
            result = crud_test.soft_delete(db=mock_db, id=test_id)
        
        assert result is None

    def test_count_my_tests(self):
        """Test counting user's tests by type."""
        mock_db = Mock(spec=Session)
        mock_db.exec.return_value.one.return_value = 3
        
        user_id = uuid.uuid4()
        
        result = crud_test.count_my_tests(
            db=mock_db,
            user_id=user_id,
            test_type=TestType.SAT
        )
        
        assert result == 3
        mock_db.exec.assert_called_once()

    @patch('app.cruds.test.crud_user_test')
    def test_get_my_tests_with_user_data(self, mock_crud_user_test):
        """Test getting user's tests with progress data."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        
        # Mock test data
        mock_test = Mock(spec=Test)
        mock_test.id = uuid.uuid4()
        mock_test.test_type = TestType.SAT
        mock_test.total_duration = 1800
        mock_test.created_at = datetime.now(timezone.utc)
        mock_test.updated_at = datetime.now(timezone.utc)
        mock_test.config = {
            "subjects": ["math", "ebrw"],
            "number_of_questions": 10
        }
        
        mock_result = Mock()
        mock_result.all.return_value = [mock_test]
        mock_db.exec.return_value = mock_result
        
        # Mock user test data
        mock_user_test = Mock(spec=UserTest)
        mock_user_test.status = UserTestStatus.COMPLETED
        mock_user_test.final_score = 85
        mock_user_test.started_at = datetime.now(timezone.utc)
        mock_user_test.finished_at = datetime.now(timezone.utc)
        
        mock_crud_user_test.get_by_user_and_test.return_value = mock_user_test
        mock_crud_user_test.count_answered_questions.return_value = 18
        
        result = crud_test.get_my_tests_with_user_data(
            db=mock_db,
            user_id=user_id,
            test_type=TestType.SAT,
            skip=0,
            limit=100
        )
        
        assert len(result) == 1
        test_data = result[0]
        assert isinstance(test_data, TestWithUserDataPublic)
        assert test_data.test_type == TestType.SAT
        assert test_data.final_score == 85
        assert test_data.answered_questions == 18
        assert test_data.total_questions == 20  # 10 questions * 2 subjects

    @patch('app.cruds.test.crud_user_test')
    def test_get_my_tests_with_user_data_not_started(self, mock_crud_user_test):
        """Test getting user's tests with no user data."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        
        # Mock test data
        mock_test = Mock(spec=Test)
        mock_test.id = uuid.uuid4()
        mock_test.test_type = TestType.SAT
        mock_test.total_duration = 1800
        mock_test.created_at = datetime.now(timezone.utc)
        mock_test.updated_at = datetime.now(timezone.utc)
        mock_test.config = {
            "subjects": ["math"],
            "number_of_questions": 5
        }
        
        mock_result = Mock()
        mock_result.all.return_value = [mock_test]
        mock_db.exec.return_value = mock_result
        
        # Mock no user test data
        mock_crud_user_test.get_by_user_and_test.return_value = None
        mock_crud_user_test.count_answered_questions.return_value = 0
        
        result = crud_test.get_my_tests_with_user_data(
            db=mock_db,
            user_id=user_id,
            test_type=TestType.SAT,
            skip=0,
            limit=100
        )
        
        assert len(result) == 1
        test_data = result[0]
        assert test_data.user_status == "not_started"
        assert test_data.final_score is None
        assert test_data.answered_questions == 0
        assert test_data.total_questions == 5  # 5 questions * 1 subject


class TestCRUDTestResponse:
    """Test cases for CRUDTestResponse service."""

    def test_crud_test_response_initialization(self):
        """Test CRUDTestResponse initialization."""
        crud = CRUDTestResponse(TestResponse)
        assert crud.model == TestResponse

    @patch('app.cruds.test_response.response_validator')
    def test_save_response_new(self, mock_validator):
        """Test saving a new response."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        question_id = uuid.uuid4()
        
        response_data = MCQResponse(
            ans=[0]  # Use index instead of letter, let timestamp default
        )
        
        # Mock validation result
        mock_validation = Mock(spec=ValidationResult)
        mock_validation.is_valid = True
        mock_validation.response_data = {"ans": [0], "timestamp": "2024-01-01T00:00:00"}
        mock_validator.validate_response.return_value = mock_validation
        
        # Mock no existing response
        with patch.object(crud_test_response, 'get_user_response', return_value=None):
            with patch.object(crud_test_response, 'create') as mock_create:
                mock_response = Mock(spec=TestResponse)
                mock_create.return_value = mock_response
                
                result, validation = crud_test_response.save_response(
                    db=mock_db,
                    user_id=user_id,
                    test_id=test_id,
                    question_id=question_id,
                    response_data=response_data
                )
        
        assert result == mock_response
        assert validation == mock_validation
        mock_create.assert_called_once()

    @patch('app.cruds.test_response.response_validator')
    def test_save_response_update_existing(self, mock_validator):
        """Test updating an existing response."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        question_id = uuid.uuid4()
        
        response_data = MCQResponse(
            ans=[1]  # Use index instead of letter, let timestamp default
        )
        
        # Mock validation result
        mock_validation = Mock(spec=ValidationResult)
        mock_validation.is_valid = True
        mock_validation.response_data = {"ans": [1], "timestamp": "2024-01-01T00:00:00"}
        mock_validator.validate_response.return_value = mock_validation
        
        # Mock existing response
        mock_existing = Mock(spec=TestResponse)
        mock_existing.response = {"ans": [0]}
        
        with patch.object(crud_test_response, 'get_user_response', return_value=mock_existing):
            result, validation = crud_test_response.save_response(
                db=mock_db,
                user_id=user_id,
                test_id=test_id,
                question_id=question_id,
                response_data=response_data,
                time_spent=45
            )
        
        assert result == mock_existing
        assert validation == mock_validation
        assert mock_existing.response == {"ans": [1], "timestamp": "2024-01-01T00:00:00"}
        assert mock_existing.time_spent == 45
        mock_db.add.assert_called_once_with(mock_existing)
        mock_db.commit.assert_called_once()

    @patch('app.cruds.test_response.response_validator')
    def test_save_response_validation_error(self, mock_validator):
        """Test saving response with validation error."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        question_id = uuid.uuid4()
        
        response_data = MCQResponse(ans=[999])  # Invalid index, let timestamp default
        
        # Mock validation failure
        mock_validation = Mock(spec=ValidationResult)
        mock_validation.is_valid = False
        mock_validation.errors = ["Invalid option selected"]
        mock_validator.validate_response.return_value = mock_validation
        
        result, validation = crud_test_response.save_response(
            db=mock_db,
            user_id=user_id,
            test_id=test_id,
            question_id=question_id,
            response_data=response_data
        )
        
        assert result is None
        assert validation == mock_validation
        assert not validation.is_valid

    def test_get_user_response(self):
        """Test getting user's response for a specific question."""
        mock_db = Mock(spec=Session)
        mock_response = Mock(spec=TestResponse)
        mock_db.exec.return_value.first.return_value = mock_response
        
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        question_id = uuid.uuid4()
        
        result = crud_test_response.get_user_response(
            db=mock_db,
            user_id=user_id,
            test_id=test_id,
            question_id=question_id
        )
        
        assert result == mock_response
        mock_db.exec.assert_called_once()

    def test_get_test_responses(self):
        """Test getting all responses for a user's test."""
        mock_db = Mock(spec=Session)
        mock_responses = [Mock(spec=TestResponse), Mock(spec=TestResponse)]
        mock_db.exec.return_value.all.return_value = mock_responses
        
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        result = crud_test_response.get_test_responses(
            db=mock_db,
            user_id=user_id,
            test_id=test_id
        )
        
        assert len(result) == 2
        assert result == mock_responses
        mock_db.exec.assert_called_once()

    def test_get_all_test_responses(self):
        """Test getting all responses for a test across all users."""
        mock_db = Mock(spec=Session)
        mock_responses = [Mock(spec=TestResponse) for _ in range(3)]
        mock_db.exec.return_value.all.return_value = mock_responses
        
        test_id = uuid.uuid4()
        
        result = crud_test_response.get_all_test_responses(
            db=mock_db,
            test_id=test_id
        )
        
        assert len(result) == 3
        mock_db.exec.assert_called_once()

    def test_evaluate_response_correct(self):
        """Test evaluating a correct response."""
        mock_db = Mock(spec=Session)
        question_id = uuid.uuid4()
        
        # Mock question with correct answer
        mock_question = Mock(spec=Question)
        mock_question.content = {"correct_answer": [0, 1]}
        mock_db.exec.return_value.first.return_value = mock_question
        
        # Mock response
        mock_response = Mock(spec=TestResponse)
        mock_response.question_id = question_id
        mock_response.response = {"ans": [0, 1]}
        
        with patch.object(crud_test_response, 'update') as mock_update:
            result = crud_test_response.evaluate_response(
                db=mock_db,
                response=mock_response
            )
        
        assert result is True
        mock_update.assert_called_once()
        
        # Check the update call
        call_args = mock_update.call_args
        update_data = call_args[1]['obj_in']
        assert update_data['is_correct'] is True

    def test_evaluate_response_incorrect(self):
        """Test evaluating an incorrect response."""
        mock_db = Mock(spec=Session)
        question_id = uuid.uuid4()
        
        # Mock question with correct answer
        mock_question = Mock(spec=Question)
        mock_question.content = {"correct_answer": [0, 1]}
        mock_db.exec.return_value.first.return_value = mock_question
        
        # Mock response with wrong answer
        mock_response = Mock(spec=TestResponse)
        mock_response.question_id = question_id
        mock_response.response = {"ans": [2, 3]}
        
        with patch.object(crud_test_response, 'update') as mock_update:
            result = crud_test_response.evaluate_response(
                db=mock_db,
                response=mock_response
            )
        
        assert result is False
        mock_update.assert_called_once()
        
        # Check the update call
        call_args = mock_update.call_args
        update_data = call_args[1]['obj_in']
        assert update_data['is_correct'] is False

    def test_evaluate_response_no_question(self):
        """Test evaluating response when question not found."""
        mock_db = Mock(spec=Session)
        mock_db.exec.return_value.first.return_value = None
        
        mock_response = Mock(spec=TestResponse)
        mock_response.question_id = uuid.uuid4()
        
        result = crud_test_response.evaluate_response(
            db=mock_db,
            response=mock_response
        )
        
        assert result is False

    def test_bulk_evaluate_test(self):
        """Test bulk evaluation of all test responses."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        # Mock responses
        mock_response1 = Mock(spec=TestResponse)
        mock_response1.is_correct = None  # Not evaluated yet
        
        mock_response2 = Mock(spec=TestResponse)
        mock_response2.is_correct = True  # Already evaluated
        
        mock_response3 = Mock(spec=TestResponse)
        mock_response3.is_correct = False  # Already evaluated
        
        responses = [mock_response1, mock_response2, mock_response3]
        
        with patch.object(crud_test_response, 'get_test_responses', return_value=responses):
            with patch.object(crud_test_response, 'evaluate_response', return_value=True):
                result = crud_test_response.bulk_evaluate_test(
                    db=mock_db,
                    user_id=user_id,
                    test_id=test_id
                )
        
        assert result["total_questions"] == 3
        assert result["answered_questions"] == 3
        assert result["correct_answers"] == 2  # 1 newly evaluated + 1 already correct
        assert result["incorrect_answers"] == 1
        assert result["score_percentage"] == 66.67

    def test_bulk_evaluate_test_no_responses(self):
        """Test bulk evaluation with no responses."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        with patch.object(crud_test_response, 'get_test_responses', return_value=[]):
            result = crud_test_response.bulk_evaluate_test(
                db=mock_db,
                user_id=user_id,
                test_id=test_id
            )
        
        assert result["total_questions"] == 0
        assert result["answered_questions"] == 0
        assert result["correct_answers"] == 0
        assert result["score_percentage"] == 0.0

    def test_calculate_score(self):
        """Test calculating detailed test score."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        # Mock responses
        response1_id = uuid.uuid4()
        response2_id = uuid.uuid4()
        
        mock_response1 = Mock(spec=TestResponse)
        mock_response1.question_id = response1_id
        mock_response1.is_correct = True
        
        mock_response2 = Mock(spec=TestResponse)
        mock_response2.question_id = response2_id
        mock_response2.is_correct = False
        
        responses = [mock_response1, mock_response2]
        
        # Mock questions
        mock_question1 = Mock(spec=Question)
        mock_question1.id = response1_id
        mock_question1.subject = Subject.MATH
        
        mock_question2 = Mock(spec=Question)
        mock_question2.id = response2_id
        mock_question2.subject = Subject.EBRW
        
        questions = [mock_question1, mock_question2]
        
        with patch.object(crud_test_response, 'get_test_responses', return_value=responses):
            mock_db.exec.return_value.all.return_value = questions
            
            result = crud_test_response.calculate_score(
                db=mock_db,
                user_id=user_id,
                test_id=test_id
            )
        
        assert result["total_score"] == 1
        assert result["max_possible_score"] == 2
        assert result["percentage"] == 50.0
        assert result["questions_correct"] == 1
        assert result["questions_incorrect"] == 1
        
        # Check subject breakdown
        assert "math" in result["subject_breakdown"]
        assert "ebrw" in result["subject_breakdown"]
        assert result["subject_breakdown"]["math"]["correct"] == 1
        assert result["subject_breakdown"]["ebrw"]["correct"] == 0

    def test_calculate_score_no_responses(self):
        """Test calculating score with no responses."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        with patch.object(crud_test_response, 'get_test_responses', return_value=[]):
            result = crud_test_response.calculate_score(
                db=mock_db,
                user_id=user_id,
                test_id=test_id
            )
        
        assert result["total_score"] == 0
        assert result["max_possible_score"] == 0
        assert result["percentage"] == 0.0
        assert result["subject_breakdown"] == {}

    def test_get_unanswered_questions(self):
        """Test getting unanswered questions."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        # Mock all question IDs for test
        question1_id = uuid.uuid4()
        question2_id = uuid.uuid4()
        question3_id = uuid.uuid4()
        all_questions = [question1_id, question2_id, question3_id]
        
        # Mock answered questions (only question1 and question2)
        answered_questions = [question1_id, question2_id]
        mock_db.exec.return_value.all.return_value = answered_questions
        
        with patch('app.cruds.test_question.test_question') as mock_test_question:
            mock_test_question.get_test_question_ids.return_value = all_questions
            
            result = crud_test_response.get_unanswered_questions(
                db=mock_db,
                user_id=user_id,
                test_id=test_id
            )
        
        assert len(result) == 1
        assert question3_id in result
        assert question1_id not in result
        assert question2_id not in result

    def test_count_responses_by_test(self):
        """Test counting responses by test."""
        mock_db = Mock(spec=Session)
        mock_db.exec.return_value.one.return_value = 25
        
        test_id = uuid.uuid4()
        
        result = crud_test_response.count_responses_by_test(
            db=mock_db,
            test_id=test_id
        )
        
        assert result == 25
        mock_db.exec.assert_called_once()


class TestCRUDIntegration:
    """Integration tests for CRUD interactions."""

    @patch('app.cruds.test.crud_user_test')
    def test_test_with_responses_integration(self, mock_crud_user_test):
        """Test integration between test and response CRUDs."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        # Mock test data
        mock_test = Mock(spec=Test)
        mock_test.id = test_id
        mock_test.test_type = TestType.SAT
        mock_test.total_duration = 1800
        mock_test.config = {"subjects": ["math"], "number_of_questions": 5}
        mock_test.created_at = datetime.now(timezone.utc)
        mock_test.updated_at = datetime.now(timezone.utc)
        
        # Mock user test with responses
        mock_user_test = Mock(spec=UserTest)
        mock_user_test.status = UserTestStatus.IN_PROGRESS
        mock_user_test.final_score = None
        mock_user_test.started_at = datetime.now(timezone.utc)
        mock_user_test.finished_at = None
        
        mock_crud_user_test.get_by_user_and_test.return_value = mock_user_test
        mock_crud_user_test.count_answered_questions.return_value = 3
        
        # Test getting user tests with progress
        mock_result = Mock()
        mock_result.all.return_value = [mock_test]
        mock_db.exec.return_value = mock_result
        
        result = crud_test.get_my_tests_with_user_data(
            db=mock_db,
            user_id=user_id,
            test_type=TestType.SAT,
            skip=0,
            limit=10
        )
        
        assert len(result) == 1
        test_data = result[0]
        assert test_data.user_status == "in_progress"
        assert test_data.answered_questions == 3
        assert test_data.total_questions == 5

    def test_response_validation_integration(self):
        """Test response validation integration."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        question_id = uuid.uuid4()
        
        response_data = MCQResponse(
            ans=[0, 1]  # Let timestamp default
        )
        
        # Mock validation success
        with patch('app.cruds.test_response.response_validator') as mock_validator:
            mock_validation = Mock(spec=ValidationResult)
            mock_validation.is_valid = True
            mock_validation.response_data = {
                "ans": [0, 1],
                "timestamp": "2024-01-01T00:00:00"
            }
            mock_validator.validate_response.return_value = mock_validation
            
            # Mock new response creation
            with patch.object(crud_test_response, 'get_user_response', return_value=None):
                with patch.object(crud_test_response, 'create') as mock_create:
                    mock_response = Mock(spec=TestResponse)
                    mock_create.return_value = mock_response
                    
                    result, validation = crud_test_response.save_response(
                        db=mock_db,
                        user_id=user_id,
                        test_id=test_id,
                        question_id=question_id,
                        response_data=response_data
                    )
            
            assert result == mock_response
            assert validation.is_valid
            mock_validator.validate_response.assert_called_once()


class TestEdgeCases:
    """Test edge cases and error conditions."""

    def test_soft_delete_already_deleted(self):
        """Test soft deleting an already deleted test."""
        mock_db = Mock(spec=Session)
        test_id = uuid.uuid4()
        
        # Mock already deleted test
        mock_test = Mock(spec=Test)
        mock_test.deleted_at = datetime.now(timezone.utc) - timedelta(days=1)
        
        with patch.object(crud_test, 'get', return_value=mock_test):
            result = crud_test.soft_delete(db=mock_db, id=test_id)
        
        # Should still return the test but update timestamp
        assert result == mock_test
        assert mock_test.deleted_at is not None

    def test_evaluate_response_no_user_answer(self):
        """Test evaluating response with no user answer."""
        mock_db = Mock(spec=Session)
        
        mock_question = Mock(spec=Question)
        mock_question.content = {"correct_answer": [0]}
        mock_db.exec.return_value.first.return_value = mock_question
        
        mock_response = Mock(spec=TestResponse)
        mock_response.response = None  # No user answer
        
        result = crud_test_response.evaluate_response(
            db=mock_db,
            response=mock_response
        )
        
        assert result is False

    def test_calculate_score_mixed_evaluation_states(self):
        """Test calculating score with mixed evaluation states."""
        mock_db = Mock(spec=Session)
        user_id = uuid.uuid4()
        test_id = uuid.uuid4()
        
        # Mock responses with mixed evaluation states
        mock_response1 = Mock(spec=TestResponse)
        mock_response1.question_id = uuid.uuid4()
        mock_response1.is_correct = True  # Evaluated
        
        mock_response2 = Mock(spec=TestResponse)
        mock_response2.question_id = uuid.uuid4()
        mock_response2.is_correct = None  # Not evaluated
        
        responses = [mock_response1, mock_response2]
        
        with patch.object(crud_test_response, 'get_test_responses', return_value=responses):
            mock_db.exec.return_value.all.return_value = []  # No questions found
            
            result = crud_test_response.calculate_score(
                db=mock_db,
                user_id=user_id,
                test_id=test_id
            )
        
        # Only evaluated responses should be counted
        assert result["questions_answered"] == 1
        assert result["questions_correct"] == 1
        assert result["percentage"] == 100.0