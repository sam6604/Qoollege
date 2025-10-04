import uuid
from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlmodel import JSON, Column, Field, Relationship

from app.models import SQLModel

if TYPE_CHECKING:
    from .test_question import TestQuestion
    from .test_response import TestResponse


class TestType(str, Enum):
    SAT = "sat"
    ACT = "act"
    PSAT = "psat"


class Subject(str, Enum):
    MATH = "math"
    EBRW = "ebrw"  # Evidence-Based Reading and Writing


class Difficulty(str, Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class QuestionStatus(str, Enum):
    PUBLISHED = "published"
    DRAFT = "draft"


# Base model for shared properties
class QuestionBase(SQLModel):
    content: dict = Field(
        sa_column=Column(JSON), description="Question content and options"
    )
    test_type: TestType
    subject: Subject
    category: str | None = Field(default=None, max_length=100)
    difficulty: Difficulty
    tags: dict | None = Field(default=None, sa_column=Column(JSON))
    status: QuestionStatus = Field(default=QuestionStatus.PUBLISHED)
    needs_cal: bool = Field(
        default=False, description="Whether question requires calculator"
    )


# Database model
class Question(QuestionBase, table=True):
    __tablename__ = "questions"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    deleted_at: datetime | None = Field(default=None)

    # Relationships
    test_questions: list["TestQuestion"] = Relationship(
        back_populates="question", cascade_delete=True
    )
    test_responses: list["TestResponse"] = Relationship(
        back_populates="question", cascade_delete=True
    )


# API response models
class QuestionPublic(QuestionBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class QuestionCreate(QuestionBase):
    pass


class QuestionUpdate(SQLModel):
    content: dict | None = None
    test_type: TestType | None = None
    subject: Subject | None = None
    category: str | None = None
    difficulty: Difficulty | None = None
    tags: dict | None = None
    status: QuestionStatus | None = None
    needs_cal: bool | None = None


class QuestionsPublic(SQLModel):
    data: list[QuestionPublic]
    count: int
