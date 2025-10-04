import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship

from app.models import SQLModel

if TYPE_CHECKING:
    from .question import Question
    from .test import Test


# Junction table for Test-Question many-to-many relationship
class TestQuestion(SQLModel, table=True):
    __tablename__ = "test_questions"

    test_id: uuid.UUID = Field(foreign_key="tests.id", primary_key=True)
    question_id: uuid.UUID = Field(foreign_key="questions.id", primary_key=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    # Relationships
    test: "Test" = Relationship(back_populates="test_questions")
    question: "Question" = Relationship(back_populates="test_questions")


# API response models
class TestQuestionPublic(SQLModel):
    test_id: uuid.UUID
    question_id: uuid.UUID
    created_at: datetime


class TestQuestionCreate(SQLModel):
    test_id: uuid.UUID
    question_id: uuid.UUID


class TestQuestionsPublic(SQLModel):
    data: list[TestQuestionPublic]
    count: int
