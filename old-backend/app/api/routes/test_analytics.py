from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, Path, Query
from sqlmodel import Session, and_, func, select

from app.api.deps import get_current_student_user, get_db
from app.cruds.test_response import test_response as crud_test_response
from app.cruds.user_test import user_test as crud_user_test
from app.models.question import Question, Subject, TestType
from app.models.test import (
    ProgressTracking,
    ProgressTrackingResponse,
    QuestionAnalysis,
    QuestionAnalysisResponse,
    Test,
    TimeEfficiency,
    TimeEfficiencyResponse,
    WeaknessArea,
    WeaknessAnalysisResponse,
)
from app.models.test_response import TestResponse
from app.models.user import User
from app.models.user_test import UserTest, UserTestStatus

router = APIRouter(prefix="/test-analytics", tags=["Test Analytics"])


@router.get("/time-efficiency", response_model=TimeEfficiencyResponse)
def get_time_efficiency(
    *,
    db: Session = Depends(get_db),
    subject: str | None = Query(default=None, description="Filter by subject (math, ebrw)"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get time efficiency metrics.
    
    Returns detailed timing analysis including average time per question,
    efficiency scores, and recommendations for optimization.
    """
    
    # Base query for test responses with timing data
    base_stmt = (
        select(TestResponse.time_spent, TestResponse.is_correct, Question.subject, Question.difficulty)
        .join(Question, TestResponse.question_id == Question.id)
        .where(
            and_(
                TestResponse.user_id == current_user.id,
                TestResponse.time_spent.isnot(None),
                TestResponse.is_correct.isnot(None)
            )
        )
    )
    
    # Add subject filter if specified
    if subject:
        try:
            subject_enum = Subject(subject.lower())
            base_stmt = base_stmt.where(Question.subject == subject_enum.value)
        except ValueError:
            pass  # Invalid subject, ignore filter
    
    results = db.exec(base_stmt).all()
    
    if not results:
        return TimeEfficiencyResponse(
            overall_efficiency=TimeEfficiency(
                average_time_per_question=0.0,
                optimal_time_range={"min": 60, "max": 90},
                efficiency_score=0.0,
                speed_vs_accuracy_ratio=0.0
            ),
            subject_breakdown=[],
            recommendations=["Take more tests to get timing analytics"]
        )
    
    # Calculate overall metrics
    total_time = sum(r.time_spent for r in results)
    total_questions = len(results)
    correct_questions = sum(1 for r in results if r.is_correct)
    
    avg_time = total_time / total_questions
    accuracy_rate = (correct_questions / total_questions) * 100
    
    # Calculate efficiency score (balance of speed and accuracy)
    # Optimal time ranges: Math = 80-100s, EBRW = 60-80s
    optimal_range = {"min": 60, "max": 90}
    if subject == "math":
        optimal_range = {"min": 80, "max": 100}
    elif subject == "ebrw":
        optimal_range = {"min": 60, "max": 80}
    
    # Score based on timing (closer to optimal = higher score)
    time_score = 100
    if avg_time < optimal_range["min"]:
        time_score = 80 - (optimal_range["min"] - avg_time) / 2
    elif avg_time > optimal_range["max"]:
        time_score = 80 - (avg_time - optimal_range["max"]) / 3
    
    efficiency_score = (time_score + accuracy_rate) / 2
    speed_accuracy_ratio = accuracy_rate / (avg_time / 60)  # accuracy per minute
    
    overall_efficiency = TimeEfficiency(
        subject=subject,
        average_time_per_question=round(avg_time, 2),
        optimal_time_range=optimal_range,
        efficiency_score=round(efficiency_score, 2),
        speed_vs_accuracy_ratio=round(speed_accuracy_ratio, 2)
    )
    
    # Calculate subject breakdown
    subject_breakdown = []
    subject_data = {}
    
    for time_spent, is_correct, subj, difficulty in results:
        subj_str = subj.value if subj else "unknown"
        if subj_str not in subject_data:
            subject_data[subj_str] = {"times": [], "correct": 0, "total": 0}
        
        subject_data[subj_str]["times"].append(time_spent)
        subject_data[subj_str]["total"] += 1
        if is_correct:
            subject_data[subj_str]["correct"] += 1
    
    for subj_name, data in subject_data.items():
        avg_time_subj = sum(data["times"]) / len(data["times"])
        accuracy_subj = (data["correct"] / data["total"]) * 100
        
        # Adjust optimal range by subject
        subj_optimal = optimal_range.copy()
        if subj_name == "math":
            subj_optimal = {"min": 80, "max": 100}
        elif subj_name == "ebrw":
            subj_optimal = {"min": 60, "max": 80}
        
        # Calculate subject efficiency
        time_score_subj = 100
        if avg_time_subj < subj_optimal["min"]:
            time_score_subj = 80 - (subj_optimal["min"] - avg_time_subj) / 2
        elif avg_time_subj > subj_optimal["max"]:
            time_score_subj = 80 - (avg_time_subj - subj_optimal["max"]) / 3
        
        efficiency_subj = (time_score_subj + accuracy_subj) / 2
        speed_accuracy_subj = accuracy_subj / (avg_time_subj / 60)
        
        subject_breakdown.append(TimeEfficiency(
            subject=subj_name,
            average_time_per_question=round(avg_time_subj, 2),
            optimal_time_range=subj_optimal,
            efficiency_score=round(efficiency_subj, 2),
            speed_vs_accuracy_ratio=round(speed_accuracy_subj, 2)
        ))
    
    # Generate recommendations
    recommendations = []
    if avg_time > optimal_range["max"]:
        recommendations.append("Practice time management - you're spending too much time per question")
    elif avg_time < optimal_range["min"]:
        recommendations.append("Slow down and read questions more carefully")
    
    if accuracy_rate < 70:
        recommendations.append("Focus on accuracy before speed - review fundamental concepts")
    elif efficiency_score > 85:
        recommendations.append("Excellent efficiency! Maintain this pace")
    
    return TimeEfficiencyResponse(
        overall_efficiency=overall_efficiency,
        subject_breakdown=subject_breakdown,
        recommendations=recommendations
    )


@router.get("/progress-tracking", response_model=ProgressTrackingResponse)
def get_progress_tracking(
    *,
    db: Session = Depends(get_db),
    test_type: TestType = Query(default=TestType.SAT, description="Filter by test type"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get progress tracking across multiple test attempts.
    
    Returns progression analysis showing improvement patterns,
    consistency metrics, and milestone achievements.
    """
    
    # Get all completed tests of specified type
    stmt = (
        select(UserTest, Test)
        .join(Test, UserTest.test_id == Test.id)
        .where(
            and_(
                UserTest.user_id == current_user.id,
                UserTest.status == UserTestStatus.COMPLETED,
                Test.test_type == test_type.value,
                UserTest.final_score.isnot(None)
            )
        )
        .order_by(UserTest.finished_at)
    )
    
    results = db.exec(stmt).all()
    
    progress_data = []
    previous_score = None
    previous_subjects = {}
    
    for user_test, test in results:
        # Get subject breakdown for this test
        score_breakdown = crud_test_response.calculate_score(
            db, user_id=current_user.id, test_id=user_test.test_id
        )
        
        current_subjects = score_breakdown.get("subject_breakdown", {})
        
        # Compare with previous test
        improved_subjects = []
        declined_subjects = []
        
        if previous_subjects:
            for subject, scores in current_subjects.items():
                prev_score = previous_subjects.get(subject, {}).get("percentage", 0)
                curr_score = scores.get("percentage", 0)
                
                if curr_score > prev_score + 5:  # 5% improvement threshold
                    improved_subjects.append(subject)
                elif curr_score < prev_score - 5:  # 5% decline threshold
                    declined_subjects.append(subject)
        
        # Check for milestones
        milestone = None
        score = user_test.final_score
        if score >= 90:
            milestone = "Excellence Achieved!"
        elif score >= 80:
            milestone = "Strong Performance"
        elif score >= 70:
            milestone = "Good Progress"
        elif previous_score and score > previous_score + 10:
            milestone = "Major Improvement"
        
        # Calculate accuracy percentage
        responses = crud_test_response.get_test_responses(
            db, user_id=current_user.id, test_id=user_test.test_id
        )
        correct_count = sum(1 for r in responses if r.is_correct)
        accuracy = (correct_count / len(responses)) * 100 if responses else 0
        
        progress_data.append(ProgressTracking(
            test_date=user_test.finished_at,
            score=score,
            accuracy_percentage=round(accuracy, 2),
            subjects_improved=improved_subjects,
            subjects_declined=declined_subjects,
            milestone_achieved=milestone
        ))
        
        previous_score = score
        previous_subjects = current_subjects
    
    # Calculate improvement velocity (average score change per test)
    improvement_velocity = 0.0
    if len(progress_data) >= 2:
        score_changes = []
        for i in range(1, len(progress_data)):
            change = progress_data[i].score - progress_data[i-1].score
            score_changes.append(change)
        improvement_velocity = sum(score_changes) / len(score_changes)
    
    # Calculate consistency rating
    consistency_rating = "high"
    if len(progress_data) >= 3:
        scores = [p.score for p in progress_data]
        avg_score = sum(scores) / len(scores)
        variance = sum((score - avg_score) ** 2 for score in scores) / len(scores)
        std_dev = variance ** 0.5
        
        if std_dev > 15:
            consistency_rating = "low"
        elif std_dev > 8:
            consistency_rating = "medium"
    
    # Predict next score (simple linear trend)
    predicted_next_score = None
    if len(progress_data) >= 3:
        recent_scores = [p.score for p in progress_data[-3:]]
        trend = (recent_scores[-1] - recent_scores[0]) / 2
        predicted_next_score = max(0, min(100, progress_data[-1].score + trend))
        predicted_next_score = int(predicted_next_score)
    
    return ProgressTrackingResponse(
        test_type=test_type.value,
        progress_data=progress_data,
        improvement_velocity=round(improvement_velocity, 2),
        consistency_rating=consistency_rating,
        predicted_next_score=predicted_next_score
    )


@router.get("/weakness-analysis", response_model=WeaknessAnalysisResponse)
def get_weakness_analysis(
    *,
    db: Session = Depends(get_db),
    threshold: float = Query(default=60.0, ge=0, le=100, description="Accuracy threshold below which areas are considered weak"),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get weakness identification analysis.
    
    Returns detailed breakdown of low-performing areas with study recommendations
    and improvement potential estimates.
    """
    
    # Get all responses with question details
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
    
    results = db.exec(stmt).all()
    
    if not results:
        return WeaknessAnalysisResponse(
            weakness_areas=[],
            study_plan_suggestions=["Take more tests to identify weakness areas"],
            estimated_improvement_timeline="Complete at least 3 tests for analysis"
        )
    
    # Group by subject and category
    performance_data = {}
    
    for is_correct, subject, category, difficulty in results:
        subject_str = subject.value if subject else "unknown"
        category_str = category or "general"
        
        key = f"{subject_str}_{category_str}"
        if key not in performance_data:
            performance_data[key] = {
                "subject": subject_str,
                "category": category_str,
                "correct": 0,
                "total": 0,
                "difficulties": []
            }
        
        performance_data[key]["total"] += 1
        if is_correct:
            performance_data[key]["correct"] += 1
        
        if difficulty:
            performance_data[key]["difficulties"].append(difficulty.value)
    
    # Identify weakness areas
    weakness_areas = []
    
    for key, data in performance_data.items():
        accuracy = (data["correct"] / data["total"]) * 100
        
        if accuracy < threshold:
            # Determine priority based on accuracy and volume
            if accuracy < 40:
                priority = "high"
            elif accuracy < 55:
                priority = "medium"
            else:
                priority = "low"
            
            # Estimate study time based on difficulty and performance
            base_time = 60  # minutes
            if accuracy < 30:
                study_time = base_time * 2
            elif accuracy < 50:
                study_time = int(base_time * 1.5)
            else:
                study_time = base_time
            
            # Calculate improvement potential (how much accuracy could realistically improve)
            improvement_potential = min(95 - accuracy, 30)  # Cap at 30% improvement
            
            weakness_areas.append(WeaknessArea(
                subject=data["subject"],
                category=data["category"],
                accuracy_percentage=round(accuracy, 2),
                questions_attempted=data["total"],
                priority=priority,
                recommended_study_time=study_time,
                improvement_potential=round(improvement_potential, 2)
            ))
    
    # Sort by priority and accuracy (worst first)
    weakness_areas.sort(key=lambda x: (
        {"high": 0, "medium": 1, "low": 2}[x.priority],
        x.accuracy_percentage
    ))
    
    # Generate study plan suggestions
    study_suggestions = []
    
    if not weakness_areas:
        study_suggestions = ["Great job! No major weaknesses identified. Focus on maintaining consistency."]
    else:
        high_priority = [w for w in weakness_areas if w.priority == "high"]
        medium_priority = [w for w in weakness_areas if w.priority == "medium"]
        
        if high_priority:
            subjects = list(set(w.subject for w in high_priority))
            study_suggestions.append(f"Priority focus: {', '.join(subjects)} - these need immediate attention")
        
        if medium_priority:
            study_suggestions.append("Review and practice medium-priority areas after addressing critical weaknesses")
        
        total_study_time = sum(w.recommended_study_time for w in weakness_areas[:5])  # Top 5
        study_suggestions.append(f"Estimated weekly study time: {total_study_time // 60}h {total_study_time % 60}m")
    
    # Estimate improvement timeline
    timeline = "2-3 weeks with consistent practice"
    if len(weakness_areas) > 5:
        timeline = "4-6 weeks with systematic approach"
    elif len(weakness_areas) > 10:
        timeline = "2-3 months with dedicated study plan"
    
    return WeaknessAnalysisResponse(
        weakness_areas=weakness_areas[:10],  # Limit to top 10
        study_plan_suggestions=study_suggestions,
        estimated_improvement_timeline=timeline
    )