from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, and_, func, select

from app.api.deps import get_current_student_user, get_db
from app.cruds.test_response import test_response as crud_test_response
from app.cruds.user_test import user_test as crud_user_test
from app.models.question import Question
from app.models.test import (
    PerformanceHistory,
    PerformanceHistoryResponse,
    PerformanceTrend,
    PerformanceTrendsResponse,
    SubjectMastery,
    SubjectMasteryResponse,
    TestStatsOverview,
)
from app.models.test_response import TestResponse
from app.models.user import User
from app.models.user_test import UserTest, UserTestStatus

router = APIRouter(prefix="/test-stats", tags=["Test Statistics"])


@router.get("/overview", response_model=TestStatsOverview)
def get_test_stats_overview(
    *,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get overall test statistics summary.
    
    Returns comprehensive overview of user's test performance including:
    - Total tests taken and completed
    - Average scores and completion rates  
    - Best and recent performance
    - Overall improvement trend
    """
    
    # Get all user tests
    user_tests = crud_user_test.get_by_user(db, user_id=current_user.id)
    
    if not user_tests:
        return TestStatsOverview(
            total_tests_taken=0,
            total_tests_completed=0,
            average_score=0.0,
            completion_rate=0.0,
            total_time_spent_hours=0.0,
            improvement_trend="stable"
        )
    
    # Calculate basic stats
    total_tests = len(user_tests)
    completed_tests = [test for test in user_tests if test.status == UserTestStatus.COMPLETED]
    total_completed = len(completed_tests)
    
    # Calculate scores
    scores = [test.final_score for test in completed_tests if test.final_score is not None]
    average_score = sum(scores) / len(scores) if scores else 0.0
    best_score = max(scores) if scores else None
    
    # Get most recent score
    recent_tests = sorted(user_tests, key=lambda x: x.created_at, reverse=True)
    recent_score = None
    for test in recent_tests:
        if test.final_score is not None:
            recent_score = test.final_score
            break
    
    # Calculate total time spent
    durations = [test.duration for test in completed_tests if test.duration is not None]
    total_time_hours = sum(durations) / 3600 if durations else 0.0
    
    # Calculate improvement trend (compare recent vs older scores)
    improvement_trend = "stable"
    if len(scores) >= 3:
        recent_avg = sum(scores[-2:]) / 2
        older_avg = sum(scores[:2]) / 2
        if recent_avg > older_avg * 1.05:
            improvement_trend = "improving"
        elif recent_avg < older_avg * 0.95:
            improvement_trend = "declining"
    
    return TestStatsOverview(
        total_tests_taken=total_tests,
        total_tests_completed=total_completed,
        average_score=round(average_score, 2),
        completion_rate=round((total_completed / total_tests) * 100, 2) if total_tests > 0 else 0.0,
        total_time_spent_hours=round(total_time_hours, 2),
        best_score=best_score,
        recent_score=recent_score,
        improvement_trend=improvement_trend
    )


@router.get("/performance-trends", response_model=PerformanceTrendsResponse)
def get_performance_trends(
    *,
    db: Session = Depends(get_db),
    period: str = Query(default="30d", description="Time period: 7d, 30d, 90d, 1y"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get performance trends over time.
    
    Returns time-series data showing accuracy improvements, question counts,
    and timing metrics over the specified period.
    """
    
    # Parse period
    days_map = {"7d": 7, "30d": 30, "90d": 90, "1y": 365}
    days = days_map.get(period, 30)
    start_date = datetime.now(timezone.utc) - timedelta(days=days)
    
    # Get user tests in the period
    stmt = (
        select(UserTest)
        .where(
            and_(
                UserTest.user_id == current_user.id,
                UserTest.finished_at >= start_date,
                UserTest.status == UserTestStatus.COMPLETED
            )
        )
        .order_by(UserTest.finished_at)
    )
    user_tests = db.exec(stmt).all()
    
    trends = []
    for user_test in user_tests:
        # Get responses for this test
        responses = crud_test_response.get_test_responses(
            db, user_id=current_user.id, test_id=user_test.test_id
        )
        
        if responses:
            correct_count = sum(1 for r in responses if r.is_correct)
            accuracy = (correct_count / len(responses)) * 100
            
            # Calculate average time per question
            times = [r.time_spent for r in responses if r.time_spent]
            avg_time = sum(times) / len(times) if times else 0.0
            
            trends.append(PerformanceTrend(
                date=user_test.finished_at,
                accuracy_percentage=round(accuracy, 2),
                questions_answered=len(responses),
                average_time_per_question=round(avg_time, 2)
            ))
    
    # Calculate overall improvement
    overall_improvement = 0.0
    if len(trends) >= 2:
        first_accuracy = trends[0].accuracy_percentage
        last_accuracy = trends[-1].accuracy_percentage
        overall_improvement = last_accuracy - first_accuracy
    
    # Calculate consistency score (lower variance = higher consistency)
    consistency_score = 100.0
    if len(trends) > 1:
        accuracies = [t.accuracy_percentage for t in trends]
        avg_accuracy = sum(accuracies) / len(accuracies)
        variance = sum((acc - avg_accuracy) ** 2 for acc in accuracies) / len(accuracies)
        consistency_score = max(0, 100 - variance)
    
    return PerformanceTrendsResponse(
        period=period,
        trends=trends,
        overall_improvement=round(overall_improvement, 2),
        consistency_score=round(consistency_score, 2)
    )


@router.get("/subject-mastery", response_model=SubjectMasteryResponse)
def get_subject_mastery(
    *,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get subject-wise mastery analysis.
    
    Returns detailed breakdown of performance by subject including:
    - Accuracy percentages and question counts
    - Mastery level classifications
    - Areas for improvement
    """
    
    # Get all test responses with questions joined
    stmt = (
        # select(TestResponse, Subject)
        select(TestResponse.is_correct, Question.subject, Question.category)
        .join_from(TestResponse, UserTest, TestResponse.test_id == UserTest.test_id)
        .join(Question, TestResponse.question_id == Question.id)
        .where(
            and_(
                TestResponse.user_id == current_user.id,
                UserTest.user_id == current_user.id,
                TestResponse.is_correct.isnot(None)
            )
        )
    )
    
    # Query with proper join
    stmt = (
        select(TestResponse.is_correct, Question.subject, Question.category)
        .join(Question, TestResponse.question_id == Question.id)
        .where(
            and_(
                TestResponse.user_id == current_user.id,
                TestResponse.is_correct.isnot(None)
            )
        )
    )
    
    results = db.exec(stmt).all()
    
    # Group by subject
    subject_data = {}
    for is_correct, subject, category in results:
        subject_str = subject.value if subject else "unknown"
        if subject_str not in subject_data:
            subject_data[subject_str] = {"correct": 0, "total": 0, "categories": set()}
        
        subject_data[subject_str]["total"] += 1
        if is_correct:
            subject_data[subject_str]["correct"] += 1
        if category:
            subject_data[subject_str]["categories"].add(category)
    
    subjects = []
    for subject_name, data in subject_data.items():
        accuracy = (data["correct"] / data["total"]) * 100 if data["total"] > 0 else 0
        
        # Determine mastery level
        if accuracy >= 80:
            mastery_level = "advanced"
            confidence = min(95, 70 + (accuracy - 80) * 1.25)
        elif accuracy >= 60:
            mastery_level = "intermediate"  
            confidence = min(75, 50 + (accuracy - 60) * 1.25)
        else:
            mastery_level = "beginner"
            confidence = max(25, accuracy * 0.8)
        
        # Identify improvement areas
        areas_for_improvement = []
        if accuracy < 70:
            areas_for_improvement.extend(list(data["categories"])[:3])
        
        subjects.append(SubjectMastery(
            subject=subject_name,
            accuracy_percentage=round(accuracy, 2),
            questions_attempted=data["total"],
            questions_correct=data["correct"],
            mastery_level=mastery_level,
            confidence_score=round(confidence, 2),
            areas_for_improvement=areas_for_improvement
        ))
    
    # Determine strongest and weakest subjects
    strongest = max(subjects, key=lambda x: x.accuracy_percentage).subject if subjects else "none"
    weakest = min(subjects, key=lambda x: x.accuracy_percentage).subject if subjects else "none"
    
    # Overall mastery level
    avg_accuracy = sum(s.accuracy_percentage for s in subjects) / len(subjects) if subjects else 0
    if avg_accuracy >= 75:
        overall_mastery = "advanced"
    elif avg_accuracy >= 55:
        overall_mastery = "intermediate"
    else:
        overall_mastery = "beginner"
    
    return SubjectMasteryResponse(
        subjects=subjects,
        strongest_subject=strongest,
        weakest_subject=weakest,
        overall_mastery_level=overall_mastery
    )


@router.get("/performance-history", response_model=PerformanceHistoryResponse)
def get_performance_history(
    *,
    db: Session = Depends(get_db),
    limit: int = Query(default=10, ge=1, le=50),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get historical performance comparisons.
    
    Returns chronological test performance data with improvements
    and percentile rankings for comparison analysis.
    """
    
    # Get completed tests
    stmt = (
        select(UserTest)
        .where(
            and_(
                UserTest.user_id == current_user.id,
                UserTest.status == UserTestStatus.COMPLETED,
                UserTest.final_score.isnot(None)
            )
        )
        .order_by(UserTest.finished_at.desc())
        .limit(limit)
    )
    user_tests = db.exec(stmt).all()
    
    tests = []
    previous_score = None
    
    for user_test in reversed(user_tests):  # Process in chronological order
        # Get subject breakdown
        score_breakdown = crud_test_response.calculate_score(
            db, user_id=current_user.id, test_id=user_test.test_id
        )
        
        # Calculate improvement from previous
        improvement = None
        if previous_score is not None:
            improvement = user_test.final_score - previous_score
        
        # Calculate percentile (simplified - compare against all user scores)
        all_scores_stmt = (
            select(func.count(UserTest.final_score))
            .where(
                and_(
                    UserTest.status == UserTestStatus.COMPLETED,
                    UserTest.final_score < user_test.final_score
                )
            )
        )
        lower_scores = db.exec(all_scores_stmt).one()
        
        total_scores_stmt = select(func.count(UserTest.final_score)).where(
            UserTest.status == UserTestStatus.COMPLETED
        )
        total_scores = db.exec(total_scores_stmt).one()
        
        percentile = (lower_scores / total_scores) * 100 if total_scores > 0 else None
        
        # Extract percentage values from subject breakdown
        subject_percentages = {}
        for subject, stats in score_breakdown["subject_breakdown"].items():
            subject_percentages[subject] = int(stats["percentage"]) if isinstance(stats, dict) else int(stats)
        
        tests.append(PerformanceHistory(
            test_id=user_test.test_id,
            test_date=user_test.finished_at,
            final_score=user_test.final_score,
            subject_breakdown=subject_percentages,
            improvement_from_previous=improvement,
            percentile_rank=round(percentile, 2) if percentile else None
        ))
        
        previous_score = user_test.final_score
    
    # Reverse back to most recent first
    tests.reverse()
    
    # Find best performance
    best_performance = max(tests, key=lambda x: x.final_score) if tests else None
    most_recent = tests[0] if tests else None
    
    # Calculate average improvement
    improvements = [t.improvement_from_previous for t in tests if t.improvement_from_previous is not None]
    average_improvement = sum(improvements) / len(improvements) if improvements else 0.0
    
    return PerformanceHistoryResponse(
        tests=tests,
        best_performance=best_performance,
        most_recent=most_recent,
        average_improvement=round(average_improvement, 2)
    )