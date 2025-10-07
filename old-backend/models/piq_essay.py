import uuid
from datetime import datetime
from typing import Optional, TYPE_CHECKING
from uuid import UUID

if TYPE_CHECKING:
    from app.models.university import Program

from app.models.user import User
from pydantic import BaseModel
from sqlmodel import CheckConstraint, Field, Relationship, JSON, Column

from app.models import SQLModel

class PIQ(SQLModel, table=True):
    __tablename__ = "piqs"

    id: uuid.UUID = Field(
        default_factory=uuid.uuid4, primary_key=True, nullable=False, index=True
    )
    university_id: Optional[uuid.UUID] = Field(default=None, foreign_key="universities.id", nullable=True)
    program_id: Optional[uuid.UUID] = Field(default=None, foreign_key="programs.id", nullable=True, ondelete="CASCADE")
    question: str = Field(nullable=False)
    word_limit: int | None = Field(default=None)
    is_active: bool = Field(default=True)
    created_by: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    extra_data: dict = Field(default_factory=dict, sa_column=Column(JSON))

    # Relationships
    submissions: list["PIQSubmission"] = Relationship(back_populates="piq", cascade_delete=True)
    created_by_user: Optional["User"] = Relationship(back_populates="piq_created")
    program: Optional["Program"] = Relationship(
        back_populates="piqs",
        sa_relationship_kwargs={
            "primaryjoin": "PIQ.program_id == Program.id"
        }
    )


class PIQRequest(BaseModel):
    university_id: UUID
    program_id: UUID
    word_limit: Optional[int] = 250  # Default word limit if not specified

    class Config:
        from_attributes = True


class PIQCreateRequest(BaseModel):
    university_id: UUID
    program_id: UUID
    question: str
    word_limit: int
    is_active: bool = True


class PIQRequestforUCQ(BaseModel):
    piq_id: UUID


class PIQSubmission(SQLModel, table=True):
    __tablename__ = "piq_submissions"
    __table_args__ = (
        CheckConstraint(
            "generation_status IN ('processing', 'complete', 'error')",
            name="ck_piq_submission_status",
        ),
    )

    id: uuid.UUID = Field(
        default_factory=uuid.uuid4, primary_key=True, nullable=False, index=True
    )
    user_id: uuid.UUID = Field(foreign_key="user.id", nullable=False)
    piq_id: uuid.UUID = Field(foreign_key="piqs.id", nullable=False, ondelete="CASCADE")
    generation_status: Optional[str] = Field(default=None, nullable=True)

    # Relationships
    piq: PIQ = Relationship(back_populates="submissions")
    user: "User" = Relationship()  # Relationship to User model
    drafts: list["PIQDraft"] = Relationship(back_populates="submission", cascade_delete=True)
    context_qnas: list["UserContextQNA"] = Relationship(back_populates="piq_submission", cascade_delete=True)


class PIQDraft(SQLModel, table=True):
    __tablename__ = "piq_drafts"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, nullable=False)
    submission_id: uuid.UUID = Field(foreign_key="piq_submissions.id", nullable=False, ondelete="CASCADE")
    content: str = Field(nullable=False)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    # Relationships
    submission: PIQSubmission = Relationship(back_populates="drafts")


class UserContextQNA(SQLModel, table=True):
    __tablename__ = "user_context_qnas"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, nullable=False)
    piq_submission_id: uuid.UUID = Field(
        foreign_key="piq_submissions.id", nullable=False, ondelete="CASCADE"
    )
    question: str = Field(nullable=False)
    answer: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    updated_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)

    # Relationships
    piq_submission: PIQSubmission = Relationship(back_populates="context_qnas")


class UCQAnswerRequest(BaseModel):
    submission_id: UUID
    question_id: UUID
    answer: str


class DraftRequest(BaseModel):
    submission_id: UUID
    answers: list[UCQAnswerRequest]


class UCQAnswerItem(BaseModel):
    question_id: UUID
    answer: str


class UCQAnswersRequest(BaseModel):
    submission_id: UUID
    answers: list[UCQAnswerItem]
