import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import TYPE_CHECKING, Any, Optional

from sqlmodel import JSON, Column, Field, Relationship

from app.models import SQLModel
from app.models.question import Subject, TestType

if TYPE_CHECKING:
    from .test_question import TestQuestion
    from .test_response import TestResponse
    from .user import User
    from .user_test import UserTest


class TestVisibility(str, Enum):
    PUBLIC = "public"
    PRIVATE = "private"


# Base model for shared properties
class TestBase(SQLModel):
    test_type: TestType
    total_duration: int | None = Field(
        default=None, description="Total test duration in seconds"
    )
    config: dict[str, Any] | None = Field(
        default=None,
        sa_column=Column(JSON),
        description="Test configuration and settings",
    )
    visibility: TestVisibility = Field(default=TestVisibility.PRIVATE)


# Database model
class Test(TestBase, table=True):
    __tablename__ = "tests"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_by: uuid.UUID = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deleted_at: datetime | None = Field(default=None)

    # Relationships
    creator: "User" = Relationship(back_populates="created_tests")
    test_questions: list["TestQuestion"] = Relationship(
        back_populates="test", cascade_delete=True
    )
    test_responses: list["TestResponse"] = Relationship(
        back_populates="test", cascade_delete=True
    )
    user_tests: list["UserTest"] = Relationship(
        back_populates="test", cascade_delete=True
    )


# API response models
class TestPublic(TestBase):
    id: uuid.UUID
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime


class TestCreate(TestBase):
    pass


class TestCreateRequest(SQLModel):
    """Specialized input class for creating tests with business logic validation."""

    test_type: TestType = Field(
        default=TestType.SAT, description="Test type - defaults to SAT"
    )
    subjects: list[str] | None = Field(
        default=None, description="Array of subjects (ebrw, math)"
    )

    def get_validated_subjects(self) -> list[Subject]:
        """
        Validate and return subjects based on business rules:
        - If subjects is empty/null for SAT: default to both EBRW and MATH
        - For SAT: must contain at least EBRW or MATH (or both)
        - At least 1 subject must be present after validation
        """
        # Handle empty/null subjects for SAT - default to both
        if self.test_type == TestType.SAT and (
            not self.subjects or len(self.subjects) == 0
        ):
            return [Subject.EBRW, Subject.MATH]

        # If subjects provided, validate them
        if not self.subjects or len(self.subjects) == 0:
            raise ValueError("At least one subject must be specified")

        # Convert string subjects to Subject enum
        valid_subjects = []
        for subject_str in self.subjects:
            try:
                subject = Subject(subject_str.lower())
                valid_subjects.append(subject)
            except ValueError:
                raise ValueError(
                    f"Invalid subject: {subject_str}. Valid subjects are: {[s.value for s in Subject]}"
                )

        # SAT-specific validation: must have EBRW or MATH
        if self.test_type == TestType.SAT:
            has_valid_sat_subject = any(
                subject in [Subject.EBRW, Subject.MATH] for subject in valid_subjects
            )
            if not has_valid_sat_subject:
                raise ValueError(
                    "For SAT tests, subjects must include at least 'ebrw' or 'math'"
                )

        return valid_subjects


class TestUpdate(SQLModel):
    test_type: Optional["TestType"] = None
    total_duration: int | None = None
    config: dict[str, Any] | None = None
    visibility: TestVisibility | None = None


class TestWithUserDataPublic(SQLModel):
    """Enhanced test model that includes user progress data."""

    # Basic test info
    id: uuid.UUID
    test_type: TestType
    total_duration: int | None
    subjects: list[str]  # Extracted from config
    created_at: datetime
    updated_at: datetime

    # User progress data
    user_status: str | None = Field(
        default="not_started", description="User's progress status with this test"
    )
    total_questions: int = Field(description="Total number of questions in the test")
    answered_questions: int = Field(
        default=0, description="Number of questions user has answered"
    )
    final_score: int | None = Field(
        default=None, description="User's final score if completed"
    )
    started_at: datetime | None = Field(
        default=None, description="When user started the test"
    )
    finished_at: datetime | None = Field(
        default=None, description="When user finished the test"
    )


class TestsPublic(SQLModel):
    data: list[TestPublic]
    count: int


class TestsWithUserDataPublic(SQLModel):
    data: list[TestWithUserDataPublic]
    count: int


# Subject Progress Models
class SubjectProgress(SQLModel):
    """Progress tracking for a specific subject."""
    
    subject: str
    total_questions: int
    answered_questions: int
    progress_percentage: float


# Session Management Response Models
class TestProgressInfo(SQLModel):
    """Test metadata and progress tracking."""

    test_id: uuid.UUID
    test_type: TestType
    subjects: list[str]
    total_duration: int  # in seconds
    total_questions: int
    answered_questions: int
    progress_percentage: float
    subject_progress: list[SubjectProgress]  # Per-subject progress breakdown
    time_remaining_seconds: int | None  # None means no time limit or not started
    started_at: datetime | None
    current_status: str  # not_started, in_progress, completed, expired


class TestResultsSummary(SQLModel):
    """Completion statistics for finished tests."""

    final_score: int
    questions_correct: int
    questions_incorrect: int
    subject_breakdown: dict[
        str, dict[str, int]
    ]  # subject -> {correct, incorrect, total}
    finished_at: datetime
    duration_seconds: int


class TestSessionResponse(SQLModel):
    """Unified response for all test states."""

    test_info: TestProgressInfo
    questions_by_subject: dict[str, list[uuid.UUID]]  # Subject -> ordered question IDs
    answered_question_ids: list[uuid.UUID]  # Questions user has answered (flat list)
    results: TestResultsSummary | None = None  # Only present if test is completed


# Individual Question Response Models
class QuestionWithResponse(SQLModel):
    """Combined question and response data."""

    question_id: uuid.UUID
    question_number: int  # 1-based index in the test
    total_questions: int
    content: dict[str, Any]  # Question content JSONB
    visual_type: str
    subject: str
    difficulty: str | None
    user_response: dict[str, Any] | None = None  # User's response if exists
    is_correct: bool | None = None  # Only shown if test is completed
    correct_answer: Any | None = None  # Only shown if test is completed
    time_spent: int | None = None  # Time spent on question in seconds


class SingleQuestionResponse(SQLModel):
    """Response for individual question endpoint."""

    question_data: QuestionWithResponse
    test_status: str  # Current test status
    can_modify_response: bool  # Whether user can still modify response


# Test Submission Response Models
class TestEvaluationSummary(SQLModel):
    """Detailed scoring breakdown after test evaluation."""
    
    total_questions: int
    questions_answered: int
    questions_correct: int  
    questions_incorrect: int
    questions_unanswered: int
    score_percentage: float
    subject_breakdown: dict[str, dict[str, int]]  # subject -> {total, correct, incorrect, percentage}
    evaluation_completed_at: datetime


class TestSubmissionResponse(SQLModel):
    """Response for test submission endpoint."""
    
    success: bool
    message: str
    test_id: uuid.UUID
    final_score: int
    evaluation_summary: TestEvaluationSummary
    submitted_at: datetime
    duration_seconds: int


# Enhanced Analytics Response Models
class TestStatsOverview(SQLModel):
    """Overall test statistics summary."""
    
    total_tests_taken: int
    total_tests_completed: int
    average_score: float
    completion_rate: float
    total_time_spent_hours: float
    best_score: int | None = None
    recent_score: int | None = None
    improvement_trend: str  # "improving", "stable", "declining"


class PerformanceTrend(SQLModel):
    """Performance trend data point."""
    
    date: datetime
    accuracy_percentage: float
    questions_answered: int
    average_time_per_question: float


class PerformanceTrendsResponse(SQLModel):
    """Performance trends over time."""
    
    period: str
    trends: list[PerformanceTrend]
    overall_improvement: float  # percentage change
    consistency_score: float  # 0-100


class SubjectMastery(SQLModel):
    """Subject mastery analysis."""
    
    subject: str
    accuracy_percentage: float
    questions_attempted: int
    questions_correct: int
    mastery_level: str  # "beginner", "intermediate", "advanced"
    confidence_score: float
    areas_for_improvement: list[str]


class SubjectMasteryResponse(SQLModel):
    """Subject mastery analysis response."""
    
    subjects: list[SubjectMastery]
    strongest_subject: str
    weakest_subject: str
    overall_mastery_level: str


class PerformanceHistory(SQLModel):
    """Historical performance comparison."""
    
    test_id: uuid.UUID
    test_date: datetime
    final_score: int
    subject_breakdown: dict[str, int]
    improvement_from_previous: int | None = None
    percentile_rank: float | None = None


class PerformanceHistoryResponse(SQLModel):
    """Performance history response."""
    
    tests: list[PerformanceHistory]
    best_performance: PerformanceHistory | None = None
    most_recent: PerformanceHistory | None = None
    average_improvement: float


class TimeEfficiency(SQLModel):
    """Time efficiency metrics."""
    
    subject: str | None = None
    average_time_per_question: float
    optimal_time_range: dict[str, float]  # {"min": 60, "max": 90}
    efficiency_score: float  # 0-100
    speed_vs_accuracy_ratio: float


class TimeEfficiencyResponse(SQLModel):
    """Time efficiency analysis response."""
    
    overall_efficiency: TimeEfficiency
    subject_breakdown: list[TimeEfficiency]
    recommendations: list[str]


class QuestionAnalysis(SQLModel):
    """Individual question performance analysis."""
    
    question_id: uuid.UUID
    subject: str
    difficulty: str
    accuracy_rate: float
    average_time_spent: float
    common_wrong_answers: list[str]
    user_response: dict[str, Any] | None = None
    is_correct: bool | None = None


class QuestionAnalysisResponse(SQLModel):
    """Question-level analysis response."""
    
    test_id: uuid.UUID
    questions: list[QuestionAnalysis]
    overall_accuracy: float
    most_challenging_questions: list[uuid.UUID]
    fastest_correct_answers: list[uuid.UUID]


class ProgressTracking(SQLModel):
    """Progress tracking across multiple attempts."""
    
    test_date: datetime
    score: int
    accuracy_percentage: float
    subjects_improved: list[str]
    subjects_declined: list[str]
    milestone_achieved: str | None = None


class ProgressTrackingResponse(SQLModel):
    """Progress tracking response."""
    
    test_type: str
    progress_data: list[ProgressTracking]
    improvement_velocity: float  # points per test
    consistency_rating: str  # "high", "medium", "low"
    predicted_next_score: int | None = None


class WeaknessArea(SQLModel):
    """Identified weakness area."""
    
    subject: str
    category: str
    accuracy_percentage: float
    questions_attempted: int
    priority: str  # "high", "medium", "low"
    recommended_study_time: int  # minutes
    improvement_potential: float


class WeaknessAnalysisResponse(SQLModel):
    """Weakness identification response."""
    
    weakness_areas: list[WeaknessArea]
    study_plan_suggestions: list[str]
    estimated_improvement_timeline: str


class ScoreComparison(SQLModel):
    """Score comparison data."""
    
    current_test: PerformanceHistory
    comparison_test: PerformanceHistory
    improvement_points: int
    improvement_percentage: float
    subject_improvements: dict[str, int]
    achievement_unlocked: str | None = None


class ScoreComparisonResponse(SQLModel):
    """Score comparison response."""
    
    comparisons: list[ScoreComparison]
    best_improvement: ScoreComparison | None = None
    overall_trend: str  # "improving", "stable", "declining"


class MasteryLevel(SQLModel):
    """Mastery level assessment."""
    
    subject: str
    level: str  # "beginner", "intermediate", "advanced", "expert"
    confidence_percentage: float
    skills_mastered: list[str]
    next_level_requirements: list[str]
    estimated_time_to_next_level: str


class MasteryLevelsResponse(SQLModel):
    """Mastery levels response."""
    
    current_levels: list[MasteryLevel]
    overall_level: str
    strengths: list[str]
    growth_areas: list[str]


class EfficiencyMetrics(SQLModel):
    """Efficiency analysis metrics."""
    
    speed_score: float  # 0-100
    accuracy_score: float  # 0-100
    efficiency_rating: str  # "excellent", "good", "needs_improvement"
    optimal_pace_suggestions: dict[str, str]


class EfficiencyAnalysisResponse(SQLModel):
    """Efficiency analysis response."""
    
    test_id: uuid.UUID
    overall_efficiency: EfficiencyMetrics
    subject_efficiency: list[TimeEfficiency]
    improvement_recommendations: list[str]


class ImprovementRate(SQLModel):
    """Learning velocity and improvement metrics."""
    
    period: str
    score_improvement: float
    accuracy_improvement: float
    speed_improvement: float
    plateau_detected: bool
    projected_improvement: float


class ImprovementRateResponse(SQLModel):
    """Improvement rate analysis response."""
    
    current_rate: ImprovementRate
    historical_rates: list[ImprovementRate]
    learning_velocity: str  # "fast", "steady", "slow"
    recommendations: list[str]


class TimeSeriesDataPoint(SQLModel):
    """Time series data point."""
    
    timestamp: datetime
    score: float
    accuracy: float
    subject_scores: dict[str, float]
    extradata: dict[str, Any] | None = None


class TimeSeriesResponse(SQLModel):
    """Time series data response."""
    
    granularity: str  # "daily", "weekly", "monthly"
    data_points: list[TimeSeriesDataPoint]
    trend_analysis: dict[str, str]
    statistical_summary: dict[str, float]


class SubjectProgressionPoint(SQLModel):
    """Subject progression data point."""
    
    date: datetime
    mastery_level: str
    accuracy_percentage: float
    questions_mastered: int
    skill_areas_improved: list[str]


class SubjectProgressionResponse(SQLModel):
    """Subject progression response."""
    
    subject: str
    period: str
    progression_data: list[SubjectProgressionPoint]
    overall_improvement: float
    mastery_milestones: list[str]
    next_goals: list[str]
