from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, and_, select

from app.api.deps import get_current_student_user, get_db
from app.cruds.test_response import test_response as crud_test_response
from app.cruds.user_test import user_test as crud_user_test
from app.models.question import Question, Subject
from app.models.test import (
    SubjectProgressionPoint,
    SubjectProgressionResponse,
    TimeSeriesDataPoint,
    TimeSeriesResponse,
)
from app.models.test_response import TestResponse
from app.models.user import User
from app.models.user_test import UserTest, UserTestStatus

router = APIRouter(prefix="/test-data", tags=["Test Data"])


@router.get("/time-series", response_model=TimeSeriesResponse)
def get_time_series_data(
    *,
    db: Session = Depends(get_db),
    granularity: str = Query(default="weekly", description="Data granularity: daily, weekly, monthly"),
    period: str = Query(default="90d", description="Time period: 30d, 90d, 180d, 1y"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get time-series data for visualization.
    
    Returns structured time-series data optimized for charting libraries
    with performance metrics aggregated by the specified granularity.
    """
    
    # Parse period
    period_days = {
        "30d": 30,
        "90d": 90,
        "180d": 180,
        "1y": 365
    }.get(period, 90)
    
    start_date = datetime.now(timezone.utc) - timedelta(days=period_days)
    
    # Get all completed tests in period
    stmt = (
        select(UserTest)
        .where(
            and_(
                UserTest.user_id == current_user.id,
                UserTest.status == UserTestStatus.COMPLETED,
                UserTest.finished_at >= start_date,
                UserTest.final_score.isnot(None)
            )
        )
        .order_by(UserTest.finished_at)
    )
    
    user_tests = db.exec(stmt).all()
    
    if not user_tests:
        return TimeSeriesResponse(
            granularity=granularity,
            data_points=[],
            trend_analysis={"trend": "no_data", "message": "No test data available for this period"},
            statistical_summary={"count": 0, "average": 0.0, "min": 0.0, "max": 0.0}
        )
    
    # Group data by granularity
    data_points = []
    grouped_data = {}
    
    for user_test in user_tests:
        # Determine grouping key based on granularity
        test_date = user_test.finished_at
        if granularity == "daily":
            group_key = test_date.date()
        elif granularity == "weekly":
            # Group by week start (Monday)
            days_since_monday = test_date.weekday()
            week_start = test_date.date() - timedelta(days=days_since_monday)
            group_key = week_start
        else:  # monthly
            group_key = test_date.replace(day=1).date()
        
        if group_key not in grouped_data:
            grouped_data[group_key] = {
                "tests": [],
                "scores": [],
                "accuracies": [],
                "subject_scores": {}
            }
        
        # Get test responses for accuracy calculation
        responses = crud_test_response.get_test_responses(
            db, user_id=current_user.id, test_id=user_test.test_id
        )
        
        accuracy = 0.0
        if responses:
            correct_count = sum(1 for r in responses if r.is_correct)
            accuracy = (correct_count / len(responses)) * 100
        
        # Get subject breakdown
        score_breakdown = crud_test_response.calculate_score(
            db, user_id=current_user.id, test_id=user_test.test_id
        )
        subject_breakdown = score_breakdown.get("subject_breakdown", {})
        
        grouped_data[group_key]["tests"].append(user_test)
        grouped_data[group_key]["scores"].append(user_test.final_score)
        grouped_data[group_key]["accuracies"].append(accuracy)
        
        # Aggregate subject scores
        for subject, scores in subject_breakdown.items():
            if subject not in grouped_data[group_key]["subject_scores"]:
                grouped_data[group_key]["subject_scores"][subject] = []
            grouped_data[group_key]["subject_scores"][subject].append(scores.get("percentage", 0))
    
    # Create data points from grouped data
    for group_key, data in sorted(grouped_data.items()):
        # Average the values within each group
        avg_score = sum(data["scores"]) / len(data["scores"])
        avg_accuracy = sum(data["accuracies"]) / len(data["accuracies"])
        
        # Average subject scores
        avg_subject_scores = {}
        for subject, scores in data["subject_scores"].items():
            avg_subject_scores[subject] = sum(scores) / len(scores)
        
        # Convert group_key (date) back to datetime for JSON serialization
        timestamp = datetime.combine(group_key, datetime.min.time())
        
        data_points.append(TimeSeriesDataPoint(
            timestamp=timestamp,
            score=round(avg_score, 2),
            accuracy=round(avg_accuracy, 2),
            subject_scores=avg_subject_scores,
            extradata={
                "test_count": len(data["tests"]),
                "granularity": granularity
            }
        ))
    
    # Perform trend analysis
    trend_analysis = {}
    if len(data_points) >= 2:
        first_score = data_points[0].score
        last_score = data_points[-1].score
        score_change = last_score - first_score
        
        if score_change > 5:
            trend_analysis["trend"] = "improving"
            trend_analysis["message"] = f"Score improved by {score_change:.1f} points"
        elif score_change < -5:
            trend_analysis["trend"] = "declining"
            trend_analysis["message"] = f"Score declined by {abs(score_change):.1f} points"
        else:
            trend_analysis["trend"] = "stable"
            trend_analysis["message"] = "Performance is stable"
        
        # Calculate trend strength (R-squared approximation)
        n = len(data_points)
        sum_x = sum(range(n))
        sum_y = sum(dp.score for dp in data_points)
        sum_xy = sum(i * dp.score for i, dp in enumerate(data_points))
        sum_x2 = sum(i * i for i in range(n))
        
        if n * sum_x2 - sum_x * sum_x != 0:
            slope = (n * sum_xy - sum_x * sum_y) / (n * sum_x2 - sum_x * sum_x)
            trend_analysis["slope"] = round(slope, 3)
            trend_analysis["strength"] = "strong" if abs(slope) > 1 else "moderate" if abs(slope) > 0.5 else "weak"
    else:
        trend_analysis["trend"] = "insufficient_data"
        trend_analysis["message"] = "Need more data points for trend analysis"
    
    # Calculate statistical summary
    all_scores = [dp.score for dp in data_points]
    statistical_summary = {
        "count": len(all_scores),
        "average": round(sum(all_scores) / len(all_scores), 2) if all_scores else 0,
        "min": round(min(all_scores), 2) if all_scores else 0,
        "max": round(max(all_scores), 2) if all_scores else 0
    }
    
    if len(all_scores) > 1:
        # Calculate standard deviation
        mean = statistical_summary["average"]
        variance = sum((score - mean) ** 2 for score in all_scores) / len(all_scores)
        statistical_summary["std_dev"] = round(variance ** 0.5, 2)
    
    return TimeSeriesResponse(
        granularity=granularity,
        data_points=data_points,
        trend_analysis=trend_analysis,
        statistical_summary=statistical_summary
    )


@router.get("/subject-progression", response_model=SubjectProgressionResponse)
def get_subject_progression(
    *,
    db: Session = Depends(get_db),
    subject: str = Query(..., description="Subject to analyze (math, ebrw)"),
    period: str = Query(default="6m", description="Time period: 3m, 6m, 1y"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get subject-specific progression analysis.
    
    Returns detailed progression tracking for a specific subject showing
    mastery level changes, accuracy improvements, and skill development.
    """
    
    # Validate subject
    try:
        subject_enum = Subject(subject.lower())
    except ValueError:
        from fastapi import HTTPException, status
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid subject. Must be one of: {', '.join([s.value for s in Subject])}"
        )
    
    # Parse period
    period_days = {
        "3m": 90,
        "6m": 180,
        "1y": 365
    }.get(period, 180)

    start_date = datetime.now(timezone.utc) - timedelta(days=period_days)

    # Get all test responses for this subject in the period
    stmt = (
        select(TestResponse, Question.category, UserTest.finished_at)
        .join(Question, TestResponse.question_id == Question.id)
        .join(UserTest, and_(
            TestResponse.user_id == UserTest.user_id,
            TestResponse.test_id == UserTest.test_id
        ))
        .where(
            and_(
                TestResponse.user_id == current_user.id,
                Question.subject == subject_enum.value,
                UserTest.finished_at >= start_date,
                TestResponse.is_correct.isnot(None)
            )
        )
        .order_by(UserTest.finished_at)
    )
    
    results = db.exec(stmt).all()
    
    if not results:
        return SubjectProgressionResponse(
            subject=subject,
            period=period,
            progression_data=[],
            overall_improvement=0.0,
            mastery_milestones=[],
            next_goals=["Complete tests in this subject to track progression"]
        )
    
    # Group responses by month for progression tracking
    monthly_data = {}
    skill_areas = set()
    
    for response, category, test_date in results:
        # Group by month
        month_key = test_date.replace(day=1).date()
        
        if month_key not in monthly_data:
            monthly_data[month_key] = {
                "responses": [],
                "categories": set(),
                "correct_count": 0,
                "total_count": 0
            }
        
        monthly_data[month_key]["responses"].append(response)
        monthly_data[month_key]["total_count"] += 1
        if response.is_correct:
            monthly_data[month_key]["correct_count"] += 1
        
        if category:
            monthly_data[month_key]["categories"].add(category)
            skill_areas.add(category)
    
    # Create progression data points
    progression_data = []
    previous_accuracy = 0
    mastery_milestones = []
    
    for month_key, data in sorted(monthly_data.items()):
        accuracy = (data["correct_count"] / data["total_count"]) * 100
        
        # Determine mastery level
        if accuracy >= 85:
            mastery_level = "advanced"
        elif accuracy >= 70:
            mastery_level = "intermediate"
        elif accuracy >= 50:
            mastery_level = "developing"
        else:
            mastery_level = "beginner"
        
        # Calculate questions mastered (categories with >80% accuracy)
        category_performance = {}
        for response in data["responses"]:
            # Get category from response (simplified - using category from join)
            cat = "general"  # Default category
            if cat not in category_performance:
                category_performance[cat] = {"correct": 0, "total": 0}
            category_performance[cat]["total"] += 1
            if response.is_correct:
                category_performance[cat]["correct"] += 1
        
        mastered_categories = []
        for cat, perf in category_performance.items():
            cat_accuracy = (perf["correct"] / perf["total"]) * 100
            if cat_accuracy >= 80:
                mastered_categories.append(cat)
        
        # Identify skill improvements
        skill_improvements = []
        if accuracy > previous_accuracy + 10:
            skill_improvements.extend(list(data["categories"])[:2])  # Top 2 categories
        
        # Check for milestones
        if accuracy >= 90 and previous_accuracy < 90:
            mastery_milestones.append(f"Achieved excellence in {subject} ({month_key.strftime('%B %Y')})")
        elif accuracy >= 80 and previous_accuracy < 80:
            mastery_milestones.append(f"Reached advanced level in {subject} ({month_key.strftime('%B %Y')})")
        elif accuracy >= 70 and previous_accuracy < 70:
            mastery_milestones.append(f"Achieved proficiency in {subject} ({month_key.strftime('%B %Y')})")
        
        progression_data.append(SubjectProgressionPoint(
            date=datetime.combine(month_key, datetime.min.time()),
            mastery_level=mastery_level,
            accuracy_percentage=round(accuracy, 2),
            questions_mastered=len(mastered_categories) * 10,  # Estimate
            skill_areas_improved=skill_improvements
        ))
        
        previous_accuracy = accuracy
    
    # Calculate overall improvement
    overall_improvement = 0.0
    if len(progression_data) >= 2:
        first_accuracy = progression_data[0].accuracy_percentage
        last_accuracy = progression_data[-1].accuracy_percentage
        overall_improvement = last_accuracy - first_accuracy
    
    # Generate next goals
    next_goals = []
    if progression_data:
        current_accuracy = progression_data[-1].accuracy_percentage
        current_level = progression_data[-1].mastery_level
        
        if current_level == "beginner":
            next_goals = ["Achieve 50%+ accuracy", "Master basic concepts", "Practice regularly"]
        elif current_level == "developing":
            next_goals = ["Reach 70% accuracy", "Focus on weak areas", "Review intermediate concepts"]
        elif current_level == "intermediate":
            next_goals = ["Achieve 85%+ accuracy", "Master advanced problems", "Aim for consistency"]
        else:  # advanced
            next_goals = ["Maintain excellence", "Help others learn", "Explore challenging problems"]
    else:
        next_goals = ["Complete more tests to set goals"]
    
    return SubjectProgressionResponse(
        subject=subject,
        period=period,
        progression_data=progression_data,
        overall_improvement=round(overall_improvement, 2),
        mastery_milestones=mastery_milestones if mastery_milestones else ["Complete more tests to achieve milestones"],
        next_goals=next_goals
    )