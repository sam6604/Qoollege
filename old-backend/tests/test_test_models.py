"""
Unit tests for test models functionality.
"""
import pytest
import uuid
from datetime import datetime, timezone
from typing import Any, Dict

from app.models.question import Subject, TestType, Difficulty
from app.models.test import (
    TestBase,
    Test,
    TestPublic,
    TestCreate,
    TestCreateRequest,
    TestUpdate,
    TestWithUserDataPublic,
    TestsPublic,
    TestsWithUserDataPublic,
    SubjectProgress,
    TestProgressInfo,
    TestResultsSummary,
    TestSessionResponse,
    QuestionWithResponse,
    SingleQuestionResponse,
    TestEvaluationSummary,
    TestSubmissionResponse,
    TestVisibility,
    # Analytics models
    TestStatsOverview,
    PerformanceTrend,
    PerformanceTrendsResponse,
    SubjectMastery,
    SubjectMasteryResponse,
    PerformanceHistory,
    PerformanceHistoryResponse,
    TimeEfficiency,
    TimeEfficiencyResponse,
    QuestionAnalysis,
    QuestionAnalysisResponse,
    ProgressTracking,
    ProgressTrackingResponse,
    WeaknessArea,
    WeaknessAnalysisResponse,
    ScoreComparison,
    ScoreComparisonResponse,
    MasteryLevel,
    MasteryLevelsResponse,
    EfficiencyMetrics,
    EfficiencyAnalysisResponse,
    ImprovementRate,
    ImprovementRateResponse,
    TimeSeriesDataPoint,
    TimeSeriesResponse,
    SubjectProgressionPoint,
    SubjectProgressionResponse,
)
from app.models.user_test import UserTestStatus


class TestTestBase:
    """Test cases for TestBase model."""

    def test_test_base_creation(self):
        """Test TestBase model creation with valid data."""
        test_base = TestBase(
            test_type=TestType.SAT,
            total_duration=1800,
            config={"subjects": ["ebrw", "math"], "number_of_questions": 10},
            visibility=TestVisibility.PRIVATE
        )
        
        assert test_base.test_type == TestType.SAT
        assert test_base.total_duration == 1800
        assert test_base.config["subjects"] == ["ebrw", "math"]
        assert test_base.visibility == TestVisibility.PRIVATE

    def test_test_base_defaults(self):
        """Test TestBase model with default values."""
        test_base = TestBase(test_type=TestType.SAT)
        
        assert test_base.test_type == TestType.SAT
        assert test_base.total_duration is None
        assert test_base.config is None
        assert test_base.visibility == TestVisibility.PRIVATE


class TestTestModel:
    """Test cases for Test model."""

    def test_test_model_creation(self):
        """Test Test model creation with valid data."""
        test_id = uuid.uuid4()
        user_id = uuid.uuid4()
        now = datetime.now(timezone.utc)
        
        test = Test(
            id=test_id,
            test_type=TestType.SAT,
            total_duration=1800,
            config={"subjects": ["ebrw", "math"]},
            visibility=TestVisibility.PRIVATE,
            created_by=user_id,
            created_at=now,
            updated_at=now
        )
        
        assert test.id == test_id
        assert test.test_type == TestType.SAT
        assert test.created_by == user_id
        assert test.deleted_at is None

    def test_test_model_soft_delete(self):
        """Test Test model with soft delete."""
        test = Test(
            test_type=TestType.SAT,
            created_by=uuid.uuid4(),
            deleted_at=datetime.now(timezone.utc)  # This is fine - explicit timezone
        )
        
        assert test.deleted_at is not None


class TestTestCreateRequest:
    """Test cases for TestCreateRequest model."""

    def test_test_create_request_sat_default_subjects(self):
        """Test SAT test creation with default subjects."""
        request = TestCreateRequest(test_type=TestType.SAT)
        
        subjects = request.get_validated_subjects()
        
        assert Subject.EBRW in subjects
        assert Subject.MATH in subjects
        assert len(subjects) == 2

    def test_test_create_request_sat_empty_subjects(self):
        """Test SAT test creation with empty subjects list."""
        request = TestCreateRequest(test_type=TestType.SAT, subjects=[])
        
        subjects = request.get_validated_subjects()
        
        assert Subject.EBRW in subjects
        assert Subject.MATH in subjects
        assert len(subjects) == 2

    def test_test_create_request_sat_valid_subjects(self):
        """Test SAT test creation with valid subjects."""
        request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["ebrw", "math"]
        )
        
        subjects = request.get_validated_subjects()
        
        assert Subject.EBRW in subjects
        assert Subject.MATH in subjects
        assert len(subjects) == 2

    def test_test_create_request_sat_partial_subjects(self):
        """Test SAT test creation with only one valid subject."""
        request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["math"]
        )
        
        subjects = request.get_validated_subjects()
        
        assert Subject.MATH in subjects
        assert len(subjects) == 1

    def test_test_create_request_sat_invalid_subjects(self):
        """Test SAT test creation with invalid subjects."""
        request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["science", "history"]  # Not valid for SAT
        )
        
        with pytest.raises(ValueError) as exc_info:
            request.get_validated_subjects()
        
        # The error message should be about invalid subject, not about SAT requirement
        assert "Invalid subject" in str(exc_info.value)

    def test_test_create_request_invalid_subject_value(self):
        """Test test creation with invalid subject value."""
        request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["invalid_subject"]
        )
        
        with pytest.raises(ValueError) as exc_info:
            request.get_validated_subjects()
        
        assert "Invalid subject" in str(exc_info.value)

    def test_test_create_request_act_no_subjects(self):
        """Test ACT test creation with no subjects."""
        request = TestCreateRequest(test_type=TestType.ACT, subjects=None)
        
        with pytest.raises(ValueError) as exc_info:
            request.get_validated_subjects()
        
        assert "At least one subject must be specified" in str(exc_info.value)

    def test_test_create_request_case_insensitive(self):
        """Test that subjects are case insensitive."""
        request = TestCreateRequest(
            test_type=TestType.SAT,
            subjects=["EBRW", "Math"]
        )
        
        subjects = request.get_validated_subjects()
        
        assert Subject.EBRW in subjects
        assert Subject.MATH in subjects


class TestSubjectProgress:
    """Test cases for SubjectProgress model."""

    def test_subject_progress_creation(self):
        """Test SubjectProgress model creation."""
        progress = SubjectProgress(
            subject="math",
            total_questions=10,
            answered_questions=7,
            progress_percentage=70.0
        )
        
        assert progress.subject == "math"
        assert progress.total_questions == 10
        assert progress.answered_questions == 7
        assert progress.progress_percentage == 70.0


class TestTestProgressInfo:
    """Test cases for TestProgressInfo model."""

    def test_test_progress_info_creation(self):
        """Test TestProgressInfo model creation."""
        test_id = uuid.uuid4()
        now = datetime.now(timezone.utc)
        
        subject_progress = [
            SubjectProgress(
                subject="math",
                total_questions=5,
                answered_questions=3,
                progress_percentage=60.0
            ),
            SubjectProgress(
                subject="ebrw",
                total_questions=5,
                answered_questions=2,
                progress_percentage=40.0
            )
        ]
        
        progress_info = TestProgressInfo(
            test_id=test_id,
            test_type=TestType.SAT,
            subjects=["math", "ebrw"],
            total_duration=1800,
            total_questions=10,
            answered_questions=5,
            progress_percentage=50.0,
            subject_progress=subject_progress,
            time_remaining_seconds=900,
            started_at=now,
            current_status="in_progress"
        )
        
        assert progress_info.test_id == test_id
        assert progress_info.test_type == TestType.SAT
        assert len(progress_info.subject_progress) == 2
        assert progress_info.progress_percentage == 50.0


class TestTestResultsSummary:
    """Test cases for TestResultsSummary model."""

    def test_test_results_summary_creation(self):
        """Test TestResultsSummary model creation."""
        now = datetime.now(timezone.utc)
        
        subject_breakdown = {
            "math": {"correct": 4, "incorrect": 1, "total": 5},
            "ebrw": {"correct": 3, "incorrect": 2, "total": 5}
        }
        
        results = TestResultsSummary(
            final_score=85,
            questions_correct=7,
            questions_incorrect=3,
            subject_breakdown=subject_breakdown,
            finished_at=now,
            duration_seconds=1500
        )
        
        assert results.final_score == 85
        assert results.questions_correct == 7
        assert results.questions_incorrect == 3
        assert "math" in results.subject_breakdown
        assert results.duration_seconds == 1500


class TestQuestionWithResponse:
    """Test cases for QuestionWithResponse model."""

    def test_question_with_response_creation(self):
        """Test QuestionWithResponse model creation."""
        question_id = uuid.uuid4()
        
        content = {
            "question_text": "What is 2+2?",
            "options": ["A) 3", "B) 4", "C) 5", "D) 6"],
            "visual_type": "multiple_choice"
        }
        
        question = QuestionWithResponse(
            question_id=question_id,
            question_number=1,
            total_questions=10,
            content=content,
            visual_type="multiple_choice",
            subject="math",
            difficulty="easy",
            user_response={"selected_option": "B"},
            is_correct=True,
            correct_answer="B",
            time_spent=45
        )
        
        assert question.question_id == question_id
        assert question.question_number == 1
        assert question.content["question_text"] == "What is 2+2?"
        assert question.user_response["selected_option"] == "B"
        assert question.is_correct is True

    def test_question_with_response_no_user_response(self):
        """Test QuestionWithResponse without user response."""
        question_id = uuid.uuid4()
        
        question = QuestionWithResponse(
            question_id=question_id,
            question_number=1,
            total_questions=10,
            content={"question_text": "Test question"},
            visual_type="multiple_choice",
            subject="math",
            difficulty="easy"
        )
        
        assert question.user_response is None
        assert question.is_correct is None
        assert question.time_spent is None


class TestTestEvaluationSummary:
    """Test cases for TestEvaluationSummary model."""

    def test_test_evaluation_summary_creation(self):
        """Test TestEvaluationSummary model creation."""
        now = datetime.now(timezone.utc)
        
        subject_breakdown = {
            "math": {"total": 5, "correct": 4, "incorrect": 1, "percentage": 80},
            "ebrw": {"total": 5, "correct": 3, "incorrect": 2, "percentage": 60}
        }
        
        evaluation = TestEvaluationSummary(
            total_questions=10,
            questions_answered=10,
            questions_correct=7,
            questions_incorrect=3,
            questions_unanswered=0,
            score_percentage=70.0,
            subject_breakdown=subject_breakdown,
            evaluation_completed_at=now
        )
        
        assert evaluation.total_questions == 10
        assert evaluation.questions_correct == 7
        assert evaluation.score_percentage == 70.0
        assert len(evaluation.subject_breakdown) == 2


class TestTestSubmissionResponse:
    """Test cases for TestSubmissionResponse model."""

    def test_test_submission_response_creation(self):
        """Test TestSubmissionResponse model creation."""
        test_id = uuid.uuid4()
        now = datetime.now(timezone.utc)
        
        evaluation_summary = TestEvaluationSummary(
            total_questions=10,
            questions_answered=10,
            questions_correct=8,
            questions_incorrect=2,
            questions_unanswered=0,
            score_percentage=80.0,
            subject_breakdown={},
            evaluation_completed_at=now
        )
        
        response = TestSubmissionResponse(
            success=True,
            message="Test submitted successfully",
            test_id=test_id,
            final_score=85,
            evaluation_summary=evaluation_summary,
            submitted_at=now,
            duration_seconds=1800
        )
        
        assert response.success is True
        assert response.test_id == test_id
        assert response.final_score == 85
        assert response.duration_seconds == 1800


class TestAnalyticsModels:
    """Test cases for analytics models."""

    def test_test_stats_overview_creation(self):
        """Test TestStatsOverview model creation."""
        stats = TestStatsOverview(
            total_tests_taken=15,
            total_tests_completed=12,
            average_score=78.5,
            completion_rate=80.0,
            total_time_spent_hours=25.5,
            best_score=95,
            recent_score=82,
            improvement_trend="improving"
        )
        
        assert stats.total_tests_taken == 15
        assert stats.completion_rate == 80.0
        assert stats.improvement_trend == "improving"

    def test_performance_trend_creation(self):
        """Test PerformanceTrend model creation."""
        now = datetime.now(timezone.utc)
        
        trend = PerformanceTrend(
            date=now,
            accuracy_percentage=85.0,
            questions_answered=50,
            average_time_per_question=75.0
        )
        
        assert trend.accuracy_percentage == 85.0
        assert trend.questions_answered == 50

    def test_subject_mastery_creation(self):
        """Test SubjectMastery model creation."""
        mastery = SubjectMastery(
            subject="math",
            accuracy_percentage=88.0,
            questions_attempted=100,
            questions_correct=88,
            mastery_level="advanced",
            confidence_score=92.0,
            areas_for_improvement=["geometry", "algebra"]
        )
        
        assert mastery.subject == "math"
        assert mastery.mastery_level == "advanced"
        assert len(mastery.areas_for_improvement) == 2

    def test_time_efficiency_creation(self):
        """Test TimeEfficiency model creation."""
        efficiency = TimeEfficiency(
            subject="ebrw",
            average_time_per_question=68.0,
            optimal_time_range={"min": 60.0, "max": 75.0},
            efficiency_score=85.0,
            speed_vs_accuracy_ratio=1.2
        )
        
        assert efficiency.subject == "ebrw"
        assert efficiency.efficiency_score == 85.0
        assert efficiency.optimal_time_range["min"] == 60.0

    def test_weakness_area_creation(self):
        """Test WeaknessArea model creation."""
        weakness = WeaknessArea(
            subject="math",
            category="algebra",
            accuracy_percentage=65.0,
            questions_attempted=20,
            priority="high",
            recommended_study_time=120,
            improvement_potential=25.0
        )
        
        assert weakness.subject == "math"
        assert weakness.priority == "high"
        assert weakness.recommended_study_time == 120

    def test_mastery_level_creation(self):
        """Test MasteryLevel model creation."""
        mastery = MasteryLevel(
            subject="ebrw",
            level="intermediate",
            confidence_percentage=75.0,
            skills_mastered=["reading comprehension", "grammar"],
            next_level_requirements=["improve vocabulary", "practice essay writing"],
            estimated_time_to_next_level="2-3 months"
        )
        
        assert mastery.subject == "ebrw"
        assert mastery.level == "intermediate"
        assert len(mastery.skills_mastered) == 2

    def test_efficiency_metrics_creation(self):
        """Test EfficiencyMetrics model creation."""
        metrics = EfficiencyMetrics(
            speed_score=78.0,
            accuracy_score=85.0,
            efficiency_rating="good",
            optimal_pace_suggestions={
                "math": "Spend 10-15 more seconds per question",
                "ebrw": "You're at optimal pace"
            }
        )
        
        assert metrics.speed_score == 78.0
        assert metrics.efficiency_rating == "good"
        assert "math" in metrics.optimal_pace_suggestions

    def test_improvement_rate_creation(self):
        """Test ImprovementRate model creation."""
        rate = ImprovementRate(
            period="last_30_days",
            score_improvement=12.0,
            accuracy_improvement=8.5,
            speed_improvement=15.0,
            plateau_detected=False,
            projected_improvement=18.0
        )
        
        assert rate.period == "last_30_days"
        assert rate.plateau_detected is False
        assert rate.projected_improvement == 18.0

    def test_time_series_data_point_creation(self):
        """Test TimeSeriesDataPoint model creation."""
        now = datetime.now(timezone.utc)
        
        data_point = TimeSeriesDataPoint(
            timestamp=now,
            score=82.5,
            accuracy=78.0,
            subject_scores={"math": 85.0, "ebrw": 80.0},
            extradata={"test_duration": 1800}
        )
        
        assert data_point.score == 82.5
        assert data_point.subject_scores["math"] == 85.0
        assert data_point.extradata["test_duration"] == 1800


class TestResponseModels:
    """Test cases for response wrapper models."""

    def test_tests_with_user_data_public_creation(self):
        """Test TestsWithUserDataPublic model creation."""
        test1 = TestWithUserDataPublic(
            id=uuid.uuid4(),
            test_type=TestType.SAT,
            total_duration=1800,
            subjects=["math", "ebrw"],
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
            total_questions=10,
            answered_questions=5,
            final_score=85
        )
        
        response = TestsWithUserDataPublic(
            data=[test1],
            count=1
        )
        
        assert len(response.data) == 1
        assert response.count == 1
        assert response.data[0].test_type == TestType.SAT

    def test_performance_trends_response_creation(self):
        """Test PerformanceTrendsResponse model creation."""
        trend1 = PerformanceTrend(
            date=datetime.now(timezone.utc),
            accuracy_percentage=80.0,
            questions_answered=25,
            average_time_per_question=70.0
        )
        
        response = PerformanceTrendsResponse(
            period="last_30_days",
            trends=[trend1],
            overall_improvement=12.5,
            consistency_score=78.0
        )
        
        assert response.period == "last_30_days"
        assert len(response.trends) == 1
        assert response.overall_improvement == 12.5

    def test_subject_mastery_response_creation(self):
        """Test SubjectMasteryResponse model creation."""
        mastery1 = SubjectMastery(
            subject="math",
            accuracy_percentage=85.0,
            questions_attempted=50,
            questions_correct=42,
            mastery_level="advanced",
            confidence_score=88.0,
            areas_for_improvement=["geometry"]
        )
        
        response = SubjectMasteryResponse(
            subjects=[mastery1],
            strongest_subject="math",
            weakest_subject="ebrw",
            overall_mastery_level="intermediate"
        )
        
        assert len(response.subjects) == 1
        assert response.strongest_subject == "math"
        assert response.overall_mastery_level == "intermediate"


class TestModelValidation:
    """Test cases for model validation and edge cases."""

    def test_test_visibility_enum_values(self):
        """Test TestVisibility enum values."""
        assert TestVisibility.PUBLIC == "public"
        assert TestVisibility.PRIVATE == "private"

    def test_test_with_user_data_defaults(self):
        """Test TestWithUserDataPublic with default values."""
        test_data = TestWithUserDataPublic(
            id=uuid.uuid4(),
            test_type=TestType.SAT,
            total_duration=1800,
            subjects=["math"],
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
            total_questions=10
        )
        
        assert test_data.user_status == "not_started"
        assert test_data.answered_questions == 0
        assert test_data.final_score is None
        assert test_data.started_at is None

    def test_question_with_response_optional_fields(self):
        """Test QuestionWithResponse with only required fields."""
        question = QuestionWithResponse(
            question_id=uuid.uuid4(),
            question_number=1,
            total_questions=10,
            content={"question_text": "Test"},
            visual_type="multiple_choice",
            subject="math",
            difficulty=None
        )
        
        assert question.difficulty is None
        assert question.user_response is None
        assert question.is_correct is None
        assert question.correct_answer is None
        assert question.time_spent is None

    def test_empty_config_handling(self):
        """Test handling of empty or None config."""
        test_base = TestBase(
            test_type=TestType.SAT,
            config=None
        )
        
        assert test_base.config is None
        
        test_base_empty = TestBase(
            test_type=TestType.SAT,
            config={}
        )
        
        assert test_base_empty.config == {}

    def test_subject_progress_zero_values(self):
        """Test SubjectProgress with zero values."""
        progress = SubjectProgress(
            subject="math",
            total_questions=0,
            answered_questions=0,
            progress_percentage=0.0
        )
        
        assert progress.total_questions == 0
        assert progress.progress_percentage == 0.0