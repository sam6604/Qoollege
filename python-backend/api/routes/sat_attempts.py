from typing import Any
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.sat_attempt import SATAttemptCreate, SATAttemptRead as SATAttemptPublic, DetailedStats, DifficultyStats, TimeOfDayStats, WeeklyProgressResponse
from app.models.sat_attempt import SATAttempt
from app.cruds.sat_attempts import sat_attempt
from app.cruds.sat_questions import sat_question

router = APIRouter(prefix="/sat-attempt", tags=["SAT Coach"])


@router.post("/", response_model=SATAttemptPublic, status_code=201)
def log_user_attempt(
    *,
    db: Session = Depends(get_db),
    attempt_in: SATAttemptCreate,
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Log a user's attempt for a given SAT question.
    """

    # Check if attempted in last 7 days
    last_7_days = datetime.utcnow() - timedelta(days=7)
    last_attempt = db.exec(
        select(SATAttempt)
        .where(SATAttempt.user_id == current_user.id, SATAttempt.timestamp >= last_7_days, SATAttempt.question_id == attempt_in.question_id)
    ).first()
    
    if last_attempt:
        raise HTTPException(status_code=400, detail="You have already attempted this question in the last 7 days.")

    # Validate that the question exists
    question = sat_question.get(db=db, id=attempt_in.question_id)
    if not question:
        raise HTTPException(status_code=404, detail=f"Question with id {attempt_in.question_id} not found.")

    # Validate and set is_correct based on selected_options if not already set
    if attempt_in.selected_options:
        # Sort both lists to ensure order-independent comparison
        selected = sorted(attempt_in.selected_options)
        correct = sorted(question.correct_options)
        is_correct = (selected == correct)

    try:
        attempt = sat_attempt.create(db=db, obj_in=attempt_in, is_correct=is_correct, user_id=current_user.id)
        print(f"SAT attempt logged: {attempt.id} for user {current_user.id}")
        return attempt
    except Exception as e:
        print(f"Error logging SAT attempt for user {current_user.id}: {e}")
        raise HTTPException(status_code=500, detail="Server error while logging attempt.")

@router.get("/stats/detailed", response_model=DetailedStats)
def get_detailed_stats(
    *,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Get detailed SAT attempt statistics for the current user.
    """

    try:
        # Get all attempts for the user
        attempts = sat_attempt.get_multi(db=db, user_id=current_user.id)

        # Overall stats
        total_attempted = len(attempts)
        total_correct = sum(1 for a in attempts if a.is_correct)
        overall_accuracy = (total_correct / total_attempted * 100) if total_attempted > 0 else 0

        # Weekly stats
        week_ago = datetime.utcnow() - timedelta(days=7)
        weekly_attempts = [a for a in attempts if a.timestamp >= week_ago]
        weekly_attempted = len(weekly_attempts)
        weekly_correct = sum(1 for a in weekly_attempts if a.is_correct)
        weekly_accuracy = (weekly_correct / weekly_attempted * 100) if weekly_attempted > 0 else 0

        # Streak calculation
        dates = sorted(set(a.timestamp.date() for a in attempts))
        current_streak = 0
        longest_streak = 0
        temp_streak = 0
        today = datetime.utcnow().date()
        
        for i, date in enumerate(dates):
            if i == 0 or (dates[i-1] + timedelta(days=1)) == date:
                temp_streak += 1
            else:
                temp_streak = 1
            
            longest_streak = max(longest_streak, temp_streak)
            
            if date == today:
                current_streak = temp_streak

        # Average time per question (assuming we store this in the attempt model)
        avg_time = 45  # Default 45 seconds, update this when we track actual time

        # Difficulty breakdown
        difficulty_stats = {}
        for attempt in attempts:
            diff = attempt.question.difficulty
            if diff not in difficulty_stats:
                difficulty_stats[diff] = {"correct": 0, "total": 0}
            difficulty_stats[diff]["total"] += 1
            if attempt.is_correct:
                difficulty_stats[diff]["correct"] += 1

        difficulty_breakdown = [
            DifficultyStats(
                difficulty=diff,
                correct=stats["correct"],
                total=stats["total"],
                percentage=(stats["correct"] / stats["total"] * 100) if stats["total"] > 0 else 0
            )
            for diff, stats in difficulty_stats.items()
        ]

        # Time of day performance
        def get_period(hour):
            if 5 <= hour < 12:
                return "Morning"
            elif 12 <= hour < 17:
                return "Afternoon"
            else:
                return "Evening"

        time_stats = {}
        for attempt in attempts:
            period = get_period(attempt.timestamp.hour)
            if period not in time_stats:
                time_stats[period] = {"correct": 0, "total": 0}
            time_stats[period]["total"] += 1
            if attempt.is_correct:
                time_stats[period]["correct"] += 1

        time_of_day_performance = [
            TimeOfDayStats(
                period=period,
                accuracy=(stats["correct"] / stats["total"] * 100) if stats["total"] > 0 else 0
            )
            for period, stats in time_stats.items()
        ]

        return DetailedStats(
            overall_accuracy=overall_accuracy,
            total_correct=total_correct,
            total_attempted=total_attempted,
            weekly_accuracy=weekly_accuracy,
            weekly_correct=weekly_correct,
            weekly_attempted=weekly_attempted,
            current_streak=current_streak,
            longest_streak=longest_streak,
            avg_time_per_question=avg_time,
            difficulty_breakdown=difficulty_breakdown,
            time_of_day_performance=time_of_day_performance
        )

    except Exception as e:
        print(f"Error fetching detailed stats for user {current_user.id}: {e}")
        raise HTTPException(status_code=500, detail="Server error while fetching statistics.")

@router.get("/stats/weekly-progress", response_model=WeeklyProgressResponse)
def get_weekly_progress(
    *,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    weeks: int = Query(default=4, ge=1, le=52)
) -> Any:
    """
    Get weekly progress for the specified number of weeks.
    """
    
    try:
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(weeks=weeks)
        
        # Get attempts within the date range
        attempts = sat_attempt.get_by_date_range(db=db, user_id=current_user.id, start_date=start_date, end_date=end_date)

        # Group attempts by week
        weekly_stats = []
        for week in range(weeks):
            week_start = end_date - timedelta(weeks=week+1)
            week_end = end_date - timedelta(weeks=week)
            
            week_attempts = [
                a for a in attempts 
                if week_start <= a.timestamp < week_end
            ]
            
            total = len(week_attempts)
            correct = sum(1 for a in week_attempts if a.is_correct)
            accuracy = (correct / total * 100) if total > 0 else 0
            
            weekly_stats.append({
                "week": weeks - week,
                "accuracy": accuracy,
                "attempts": total,
                "correct": correct
            })

        return {
            "weekly_progress": weekly_stats,
            "trending_message": "Trending upward! Keep up the great work! 📈" 
            if len(weekly_stats) > 1 and weekly_stats[-1]["accuracy"] > weekly_stats[0]["accuracy"]
            else "Keep practicing to improve your scores!"
        }

    except Exception as e:
        print(f"Error fetching weekly progress for user {current_user.id}: {e}")
        raise HTTPException(status_code=500, detail="Server error while fetching weekly progress.")
