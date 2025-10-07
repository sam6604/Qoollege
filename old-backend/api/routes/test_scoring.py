from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlmodel import Session, and_, func, select

from app.api.deps import get_current_student_user, get_db
from app.cruds.test_response import test_response as crud_test_response
from app.cruds.user_test import user_test as crud_user_test
from app.models.question import Question, Subject, TestType
from app.models.test import (
    EfficiencyAnalysisResponse,
    EfficiencyMetrics,
    ImprovementRate,
    ImprovementRateResponse,
    MasteryLevel,
    MasteryLevelsResponse,
    PerformanceHistory,
    ScoreComparison,
    ScoreComparisonResponse,
    TimeEfficiency,
)
from app.models.test_response import TestResponse
from app.models.user import User
from app.models.user_test import UserTest, UserTestStatus

router = APIRouter(prefix="/test-scoring", tags=["Test Scoring"])


@router.get("/score-comparisons", response_model=ScoreComparisonResponse)
def get_score_comparisons(
    *,
    db: Session = Depends(get_db),
    latest: bool = Query(default=True, description="Compare with latest test"),
    limit: int = Query(default=5, ge=1, le=10),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get score comparison analysis.
    
    Returns detailed comparisons between test attempts showing improvements,
    subject-level changes, and achievement unlocks.
    """
    
    # Get completed tests ordered by date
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
        .limit(limit + 1)  # Get one extra for comparisons
    )
    user_tests = db.exec(stmt).all()
    
    if len(user_tests) < 2:
        return ScoreComparisonResponse(
            comparisons=[],
            best_improvement=None,
            overall_trend="stable"
        )
    
    comparisons = []
    
    for i in range(len(user_tests) - 1):
        current_test = user_tests[i]
        comparison_test = user_tests[i + 1] if latest else user_tests[0]
        
        # Get subject breakdowns for both tests
        current_breakdown = crud_test_response.calculate_score(
            db, user_id=current_user.id, test_id=current_test.test_id
        )
        comparison_breakdown = crud_test_response.calculate_score(
            db, user_id=current_user.id, test_id=comparison_test.test_id
        )
        
        # Calculate improvements
        score_improvement = current_test.final_score - comparison_test.final_score
        improvement_percentage = (score_improvement / comparison_test.final_score) * 100 if comparison_test.final_score > 0 else 0
        
        # Subject-level improvements
        subject_improvements = {}
        current_subjects = current_breakdown.get("subject_breakdown", {})
        comparison_subjects = comparison_breakdown.get("subject_breakdown", {})
        
        for subject in set(current_subjects.keys()) | set(comparison_subjects.keys()):
            current_score = current_subjects.get(subject, {}).get("percentage", 0)
            comparison_score = comparison_subjects.get(subject, {}).get("percentage", 0)
            subject_improvements[subject] = int(current_score - comparison_score)
        
        # Check for achievements
        achievement = None
        if score_improvement >= 15:
            achievement = "Major Breakthrough!"
        elif score_improvement >= 10:
            achievement = "Significant Improvement"
        elif score_improvement >= 5:
            achievement = "Steady Progress"
        elif current_test.final_score >= 90:
            achievement = "Excellence Achieved"
        elif current_test.final_score >= 80:
            achievement = "Strong Performance"
        
        # Extract percentage values for PerformanceHistory models
        current_percentages = {}
        for subject, stats in current_subjects.items():
            current_percentages[subject] = int(stats["percentage"]) if isinstance(stats, dict) else int(stats)
        
        comparison_percentages = {}
        for subject, stats in comparison_subjects.items():
            comparison_percentages[subject] = int(stats["percentage"]) if isinstance(stats, dict) else int(stats)
        
        # Create comparison objects
        current_perf = PerformanceHistory(
            test_id=current_test.test_id,
            test_date=current_test.finished_at,
            final_score=current_test.final_score,
            subject_breakdown=current_percentages
        )
        
        comparison_perf = PerformanceHistory(
            test_id=comparison_test.test_id,
            test_date=comparison_test.finished_at,
            final_score=comparison_test.final_score,
            subject_breakdown=comparison_percentages
        )
        
        comparisons.append(ScoreComparison(
            current_test=current_perf,
            comparison_test=comparison_perf,
            improvement_points=score_improvement,
            improvement_percentage=round(improvement_percentage, 2),
            subject_improvements=subject_improvements,
            achievement_unlocked=achievement
        ))
        
        if not latest:  # If not comparing with latest, only do one comparison
            break
    
    # Find best improvement
    best_improvement = None
    if comparisons:
        best_improvement = max(comparisons, key=lambda x: x.improvement_points)
    
    # Determine overall trend
    overall_trend = "stable"
    if len(user_tests) >= 3:
        recent_scores = [test.final_score for test in user_tests[:3]]
        if recent_scores[0] > recent_scores[-1] + 5:
            overall_trend = "improving"
        elif recent_scores[0] < recent_scores[-1] - 5:
            overall_trend = "declining"
    
    return ScoreComparisonResponse(
        comparisons=comparisons,
        best_improvement=best_improvement,
        overall_trend=overall_trend
    )


@router.get("/mastery-levels", response_model=MasteryLevelsResponse)
def get_mastery_levels(
    *,
    db: Session = Depends(get_db),
    subject: str | None = Query(default=None, description="Filter by specific subject"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get mastery level analysis.
    
    Returns detailed mastery classifications for each subject with confidence scores,
    skill assessments, and progression requirements.
    """
    
    # Get all evaluated responses with question details
    stmt = (
        select(TestResponse.is_correct, Question.subject, Question.category, Question.difficulty)
        .join(Question, TestResponse.question_id == Question.id)
        .where(
            and_(
                TestResponse.user_id == current_user.id,
                TestResponse.is_correct.isnot(None)
            )
        )
    )
    
    # Add subject filter if specified
    if subject:
        try:
            subject_enum = Subject(subject.lower())
            stmt = stmt.where(Question.subject == subject_enum.value)
        except ValueError:
            # pass  # Invalid subject, ignore filter
            raise HTTPException(
                status_code=400,
                detail=f"Invalid subject: {subject}. Must be one of {[s.value for s in Subject]}"
            )
        
    
    results = db.exec(stmt).all()
    
    if not results:
        return MasteryLevelsResponse(
            current_levels=[],
            overall_level="beginner",
            strengths=[],
            growth_areas=["Complete more tests to assess mastery levels"]
        )
    
    # Group by subject
    subject_data = {}
    for is_correct, subj, category, difficulty in results:
        subject_str = subj.value if subj else "unknown"
        
        if subject_str not in subject_data:
            subject_data[subject_str] = {
                "total": 0,
                "correct": 0,
                "categories": set(),
                "difficulties": {"easy": 0, "medium": 0, "hard": 0},
                "difficulty_correct": {"easy": 0, "medium": 0, "hard": 0}
            }
        
        subject_data[subject_str]["total"] += 1
        if is_correct:
            subject_data[subject_str]["correct"] += 1
        
        if category:
            subject_data[subject_str]["categories"].add(category)
        
        if difficulty:
            diff_str = difficulty.value
            subject_data[subject_str]["difficulties"][diff_str] += 1
            if is_correct:
                subject_data[subject_str]["difficulty_correct"][diff_str] += 1
    
    current_levels = []
    strengths = []
    growth_areas = []
    
    for subject_name, data in subject_data.items():
        accuracy = (data["correct"] / data["total"]) * 100
        
        # Calculate difficulty-weighted performance
        easy_acc = (data["difficulty_correct"]["easy"] / data["difficulties"]["easy"]) * 100 if data["difficulties"]["easy"] > 0 else 0
        medium_acc = (data["difficulty_correct"]["medium"] / data["difficulties"]["medium"]) * 100 if data["difficulties"]["medium"] > 0 else 0
        hard_acc = (data["difficulty_correct"]["hard"] / data["difficulties"]["hard"]) * 100 if data["difficulties"]["hard"] > 0 else 0
        
        # Determine mastery level based on overall accuracy and difficulty performance
        if accuracy >= 90 and hard_acc >= 70:
            level = "expert"
            confidence = min(98, 85 + (accuracy - 90) / 2)
        elif accuracy >= 80 and medium_acc >= 75:
            level = "advanced"
            confidence = min(90, 70 + (accuracy - 80) / 2)
        elif accuracy >= 65:
            level = "intermediate"
            confidence = min(75, 50 + (accuracy - 65) / 3)
        else:
            level = "beginner"
            confidence = max(20, accuracy * 0.8)
        
        # Identify skills mastered
        skills_mastered = []
        if easy_acc >= 80:
            skills_mastered.append("Basic concepts")
        if medium_acc >= 70:
            skills_mastered.append("Intermediate problem-solving")
        if hard_acc >= 60:
            skills_mastered.append("Advanced applications")
        
        # Next level requirements
        next_requirements = []
        if level == "beginner":
            next_requirements = ["Master basic concepts", "Achieve 65%+ accuracy", "Practice fundamental skills"]
        elif level == "intermediate":
            next_requirements = ["Improve accuracy to 80%+", "Master medium difficulty questions", "Focus on weak categories"]
        elif level == "advanced":
            next_requirements = ["Achieve 90%+ accuracy", "Master hard questions", "Maintain consistency"]
        else:  # expert
            next_requirements = ["Maintain excellence", "Help others learn", "Explore advanced topics"]
        
        # Estimate time to next level
        if level == "beginner":
            time_estimate = "4-6 weeks with regular practice"
        elif level == "intermediate":
            time_estimate = "3-4 weeks with focused study"
        elif level == "advanced":
            time_estimate = "2-3 weeks with intensive practice"
        else:
            time_estimate = "Already at expert level!"
        
        mastery_level = MasteryLevel(
            subject=subject_name,
            level=level,
            confidence_percentage=round(confidence, 2),
            skills_mastered=skills_mastered,
            next_level_requirements=next_requirements,
            estimated_time_to_next_level=time_estimate
        )
        
        current_levels.append(mastery_level)
        
        # Categorize strengths and growth areas
        if level in ["advanced", "expert"]:
            strengths.append(subject_name)
        elif level == "beginner":
            growth_areas.append(subject_name)
    
    # Overall level calculation
    if not current_levels:
        overall_level = "beginner"
    else:
        level_scores = {"beginner": 1, "intermediate": 2, "advanced": 3, "expert": 4}
        avg_score = sum(level_scores[level.level] for level in current_levels) / len(current_levels)
        
        if avg_score >= 3.5:
            overall_level = "expert"
        elif avg_score >= 2.5:
            overall_level = "advanced"
        elif avg_score >= 1.5:
            overall_level = "intermediate"
        else:
            overall_level = "beginner"
    
    return MasteryLevelsResponse(
        current_levels=current_levels,
        overall_level=overall_level,
        strengths=strengths,
        growth_areas=growth_areas if growth_areas else ["Continue practicing to maintain progress"]
    )


@router.get("/improvement-rate", response_model=ImprovementRateResponse)
def get_improvement_rate(
    *,
    db: Session = Depends(get_db),
    period: str = Query(default="90d", description="Analysis period: 30d, 60d, 90d, 180d"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get improvement rate analysis.
    
    Returns learning velocity metrics, improvement trajectories,
    and plateau detection with future projections.
    """
    
    # Parse period
    days_map = {"30d": 30, "60d": 60, "90d": 90, "180d": 180}
    days = days_map.get(period, 90)
    start_date = datetime.now(timezone.utc) - timedelta(days=days)
    
    # Get completed tests in period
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
    
    tests = db.exec(stmt).all()
    
    if len(tests) < 2:
        return ImprovementRateResponse(
            current_rate=ImprovementRate(
                period=period,
                score_improvement=0.0,
                accuracy_improvement=0.0,
                speed_improvement=0.0,
                plateau_detected=False,
                projected_improvement=0.0
            ),
            historical_rates=[],
            learning_velocity="insufficient_data",
            recommendations=["Take more tests to analyze improvement rate"]
        )
    
    # Calculate improvements
    first_test = tests[0]
    last_test = tests[-1]
    
    score_improvement = last_test.final_score - first_test.final_score
    
    # Get accuracy and timing data for first and last tests
    first_responses = crud_test_response.get_test_responses(
        db, user_id=current_user.id, test_id=first_test.test_id
    )
    last_responses = crud_test_response.get_test_responses(
        db, user_id=current_user.id, test_id=last_test.test_id
    )
    
    # Calculate accuracy improvements
    first_accuracy = (sum(1 for r in first_responses if r.is_correct) / len(first_responses)) * 100 if first_responses else 0
    last_accuracy = (sum(1 for r in last_responses if r.is_correct) / len(last_responses)) * 100 if last_responses else 0
    accuracy_improvement = last_accuracy - first_accuracy
    
    # Calculate speed improvements (lower time = better speed)
    first_times = [r.time_spent for r in first_responses if r.time_spent]
    last_times = [r.time_spent for r in last_responses if r.time_spent]
    
    first_avg_time = sum(first_times) / len(first_times) if first_times else 0
    last_avg_time = sum(last_times) / len(last_times) if last_times else 0
    speed_improvement = ((first_avg_time - last_avg_time) / first_avg_time) * 100 if first_avg_time > 0 else 0
    
    # Detect plateau (last 3 tests have similar scores)
    plateau_detected = False
    if len(tests) >= 3:
        recent_scores = [test.final_score for test in tests[-3:]]
        score_variance = sum((score - sum(recent_scores) / len(recent_scores)) ** 2 for score in recent_scores) / len(recent_scores)
        plateau_detected = score_variance < 25  # Low variance indicates plateau
    
    # Project future improvement
    test_count = len(tests)
    time_span_days = (last_test.finished_at - first_test.finished_at).days
    if time_span_days > 0:
        improvement_rate_per_day = score_improvement / time_span_days
        projected_improvement = improvement_rate_per_day * 30  # Project 30 days ahead
    else:
        projected_improvement = 0
    
    current_rate = ImprovementRate(
        period=period,
        score_improvement=round(score_improvement, 2),
        accuracy_improvement=round(accuracy_improvement, 2),
        speed_improvement=round(speed_improvement, 2),
        plateau_detected=plateau_detected,
        projected_improvement=round(projected_improvement, 2)
    )
    
    # Calculate historical rates (split period into segments)
    historical_rates = []
    if len(tests) >= 4:
        mid_point = len(tests) // 2
        first_half = tests[:mid_point]
        second_half = tests[mid_point:]
        
        # First half improvement
        fh_improvement = first_half[-1].final_score - first_half[0].final_score
        historical_rates.append(ImprovementRate(
            period="first_half",
            score_improvement=round(fh_improvement, 2),
            accuracy_improvement=0.0,  # Simplified for historical
            speed_improvement=0.0,
            plateau_detected=False,
            projected_improvement=0.0
        ))
        
        # Second half improvement
        sh_improvement = second_half[-1].final_score - second_half[0].final_score
        historical_rates.append(ImprovementRate(
            period="second_half",
            score_improvement=round(sh_improvement, 2),
            accuracy_improvement=0.0,
            speed_improvement=0.0,
            plateau_detected=False,
            projected_improvement=0.0
        ))
    
    # Determine learning velocity
    if test_count < 3:
        learning_velocity = "insufficient_data"
    elif score_improvement > 15:
        learning_velocity = "fast"
    elif score_improvement > 5:
        learning_velocity = "steady"
    elif score_improvement >= 0:
        learning_velocity = "slow"
    else:
        learning_velocity = "declining"
    
    # Generate recommendations
    recommendations = []
    if plateau_detected:
        recommendations.append("Consider changing study approach - you may have hit a plateau")
    if learning_velocity == "fast":
        recommendations.append("Excellent progress! Maintain current study habits")
    elif learning_velocity == "slow":
        recommendations.append("Consider increasing study frequency or changing methods")
    elif learning_velocity == "declining":
        recommendations.append("Review fundamentals and consider getting additional help")
    else:
        recommendations.append("Take more tests to establish improvement pattern")
    
    if accuracy_improvement < 0:
        recommendations.append("Focus on accuracy - review concepts before attempting more tests")
    if speed_improvement < 0:
        recommendations.append("Practice time management skills")
    
    return ImprovementRateResponse(
        current_rate=current_rate,
        historical_rates=historical_rates,
        learning_velocity=learning_velocity,
        recommendations=recommendations
    )