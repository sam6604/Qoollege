from datetime import datetime
from typing import List, Optional
from uuid import UUID
from enum import Enum
from sqlmodel import SQLModel


class DifficultyEnum(str, Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"

class QuestionTypeEnum(str, Enum):
    MATH = "math"
    READING = "reading"
    WRITING = "writing"

class SATQuestionBase(SQLModel):
    question_text: str
    options: List[str]
    grade: str
    correct_options: List[int]
    question_type: QuestionTypeEnum
    difficulty: DifficultyEnum

class SATQuestionCreate(SATQuestionBase):
    created_by_id: Optional[UUID] = None
    updated_by_id: Optional[UUID] = None

class SATQuestionRead(SATQuestionBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

class SATQuestionUpdate(SQLModel):
    question_text: Optional[str] = None
    option1: Optional[str] = None
    option2: Optional[str] = None
    option3: Optional[str] = None
    option4: Optional[str] = None
    option5: Optional[str] = None
    option6: Optional[str] = None
    correct_options: Optional[List[str]] = None
    difficulty: Optional[DifficultyEnum] = None
    question_type: Optional[QuestionTypeEnum] = None
    updated_by_id: Optional[UUID] = None 