import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Union

from pydantic import BaseModel
from pydantic import Field as PydanticField
from sqlmodel import JSON, Column, Field, Relationship

from app.models import SQLModel
from app.seeds.question_content_models import VisualType

if TYPE_CHECKING:
    from .question import Question
    from .test import Test
    from .user import User


# Base response model for all question responses
class BaseQuestionResponse(BaseModel):
    timestamp: datetime = PydanticField(default_factory=lambda: datetime.now(timezone.utc))


# Specific response type classes for current visual types
class MCQResponse(BaseQuestionResponse):
    qType: VisualType = PydanticField(
        VisualType.MCQ, description="Question visual type discriminator"
    )
    ans: list[int] = PydanticField(..., description="List of selected option indices")


class ParagraphMCQResponse(BaseQuestionResponse):
    qType: VisualType = PydanticField(
        VisualType.PARAGRAPH_MCQ, description="Question visual type discriminator"
    )
    ans: list[int] = PydanticField(..., description="List of selected option indices")


# Union type for validation with type discriminator
QuestionResponse = Union[MCQResponse, ParagraphMCQResponse]


# Base model for shared properties
class TestResponseBase(SQLModel):
    response: dict | None = Field(
        default=None,
        sa_column=Column(JSON),
        description="User's answer and response data",
    )
    is_correct: bool | None = Field(
        default=None, description="NULL = not evaluated, TRUE/FALSE = evaluated result"
    )
    evaluation_metadata: dict | None = Field(
        default=None, sa_column=Column(JSON), description="Additional evaluation data"
    )
    evaluated_at: datetime | None = Field(
        default=None, description="When the response was evaluated"
    )
    time_spent: int | None = Field(
        default=None, description="Time spent on question in seconds"
    )


# Database model
class TestResponse(TestResponseBase, table=True):
    __tablename__ = "test_responses"

    user_id: uuid.UUID = Field(foreign_key="user.id", primary_key=True)
    test_id: uuid.UUID = Field(foreign_key="tests.id", primary_key=True)
    question_id: uuid.UUID = Field(foreign_key="questions.id", primary_key=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    # Relationships
    user: "User" = Relationship(back_populates="test_responses")
    test: "Test" = Relationship(back_populates="test_responses")
    question: "Question" = Relationship(back_populates="test_responses")


# API response models
class TestResponsePublic(TestResponseBase):
    user_id: uuid.UUID
    test_id: uuid.UUID
    question_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class TestResponseCreate(TestResponseBase):
    user_id: uuid.UUID
    test_id: uuid.UUID
    question_id: uuid.UUID


class TestResponseUpdate(SQLModel):
    response: dict | None = None


class TestResponsesPublic(SQLModel):
    data: list[TestResponsePublic]
    count: int


# API request/response models for save response endpoint
class SaveResponseRequest(SQLModel):
    response: QuestionResponse = Field(..., description="Typed response data")


class SaveResponseResponse(SQLModel):
    success: bool = Field(default=True)
    message: str = Field(default="Response saved successfully")
    response_id: str | None = Field(
        default=None, description="Composite ID: user_id-test_id-question_id"
    )
