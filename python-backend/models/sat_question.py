from typing import TYPE_CHECKING, List, Optional
from uuid import UUID, uuid4
from datetime import datetime
from sqlmodel import Field, Relationship, SQLModel, Column, JSON

from app.schemas.sat_question import DifficultyEnum, QuestionTypeEnum

if TYPE_CHECKING:
    from .user import User


class SATQuestionBase(SQLModel):
    question_text: str = Field(nullable=False)
    options: List[str] = Field(sa_column=Column(JSON), default=[])
    grade: str = Field(nullable=False)
    correct_options: List[int] = Field(sa_column=Column(JSON), default=[])
    question_type: QuestionTypeEnum = Field(nullable=False)
    difficulty: DifficultyEnum = Field(nullable=False)



class SATQuestion(SATQuestionBase, table=True):
    __tablename__ = "sat_question"
    
    
    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True, nullable=False)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False) # nullable is fine here as no sa_column
    updated_at: datetime = Field(default_factory=datetime.utcnow,nullable=False)
    created_by_id: UUID = Field(foreign_key="user.id", nullable=True)
    updated_by_id: UUID = Field(foreign_key="user.id", nullable=True)
    created_by: Optional["User"] = Relationship(back_populates="created_sat_questions", sa_relationship_kwargs={"foreign_keys": "[SATQuestion.created_by_id]"})
    updated_by: Optional["User"] = Relationship(back_populates="updated_sat_questions", sa_relationship_kwargs={"foreign_keys": "[SATQuestion.updated_by_id]"})
    sat_attempts: List["SATAttempt"] = Relationship(back_populates="question")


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
