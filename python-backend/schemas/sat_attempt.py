from datetime import datetime, timedelta
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel
from sqlmodel import SQLModel


class SATAttemptBase(SQLModel):
    user_id: UUID
    question_id: UUID
    selected_options: List[int]
    is_correct: Optional[bool] = None
    time_spent: Optional[int] = None  # Time spent in seconds

class SATAttemptCreate(SQLModel):
    question_id: UUID
    selected_options: List[int]

class SATAttemptRead(SATAttemptBase):
    id: UUID
    timestamp: datetime

class SATAttemptUpdate(SQLModel):
    selected_options: Optional[List[int]] = None
    is_correct: Optional[bool] = None

class DifficultyStats(BaseModel):
    difficulty: str  # "Easy", "Medium", "Hard"
    correct: int
    total: int
    percentage: float

class TimeOfDayStats(BaseModel):
    period: str  # "Morning", "Afternoon", "Evening"
    accuracy: float

class DailyProgress(BaseModel):
    questions_attempted: int
    target_questions: int  # Today's goal
    sessions_this_week: int
    avg_session_duration: int  # in minutes

class StudyStreak(BaseModel):
    current_streak: int
    longest_streak: int

class RecentActivity(BaseModel):
    date: datetime
    questions_attempted: int
    accuracy: float

class WeeklyProgressItem(BaseModel):
    week: int
    accuracy: float
    attempts: int
    correct: int

class WeeklyProgressResponse(BaseModel):
    weekly_progress: List[WeeklyProgressItem]
    trending_message: str

class MonthlyProgress(BaseModel):
    weeks: List[WeeklyProgressItem]
    trending_message: str

class PerformanceInsights(BaseModel):
    strongest_subject: str
    needs_practice: str
    monthly_improvement: float  # percentage
    avg_time_per_question: int  # seconds

class DetailedStats(BaseModel):
    overall_accuracy: float
    total_correct: int
    total_attempted: int
    weekly_accuracy: float
    weekly_correct: int
    weekly_attempted: int
    current_streak: int
    longest_streak: int
    avg_time_per_question: int
    difficulty_breakdown: List[DifficultyStats]
    time_of_day_performance: List[TimeOfDayStats]

class SATStatsPublic(BaseModel):
    total_attempted: int
    total_correct: int
    total_incorrect: int
    accuracy: float 