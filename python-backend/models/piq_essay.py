from typing import Optional
import uuid
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel
from sqlmodel import CheckConstraint, Field, Relationship
from app.models import SQLModel



class PIQ(SQLModel, table=True):
    __tablename__ = "piqs"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4,primary_key=True,nullable=False,index=True)
    university_id: uuid.UUID = Field(foreign_key="universities.id",nullable=False)
    program_id: uuid.UUID = Field(foreign_key="programs.id",nullable=False)
    question: str = Field(nullable=False)
    word_limit: Optional[int] = Field(default=None)
    is_active: bool = Field(default=True)
    created_by: Optional[uuid.UUID] = Field(default=None,foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow,nullable=False)

    # Relationships
    submissions: list["PIQSubmission"] = Relationship(back_populates="piq")
    created_by_user: Optional["User"] = Relationship(back_populates="piq_created")


class PIQRequest(BaseModel):
    university_id: UUID
    program_id: UUID
     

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
            name="ck_piq_submission_status"
        ),
    )
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4,primary_key=True,nullable=False,index=True)
    user_id: uuid.UUID = Field(foreign_key="user.id",nullable=False)
    piq_id: uuid.UUID = Field(foreign_key="piqs.id",nullable=False)
    generation_status: Optional[str] = Field(default=None,nullable=True)


# Relationships
    piq: PIQ = Relationship(back_populates="submissions")
    user: "User" = Relationship()  # Relationship to User model
    drafts: list["PIQDraft"] = Relationship(back_populates="submission")
    context_qnas: list["UserContextQNA"] = Relationship(back_populates="piq_submission")


class PIQDraft(SQLModel, table=True):
    __tablename__ = "piq_drafts"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4,primary_key=True,nullable=False)
    submission_id: uuid.UUID = Field(foreign_key="piq_submissions.id",nullable=False)
    content: str = Field(nullable=False)
    created_at: datetime = Field(default_factory=datetime.utcnow,nullable=False)
 # Relationships
    submission: PIQSubmission = Relationship(back_populates="drafts")


class DraftRequest(BaseModel):
    submission_id: uuid.UUID   

class UserContextQNA(SQLModel, table=True):
    __tablename__ = "user_context_qnas"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4,primary_key=True,nullable=False)
    piq_submission_id: uuid.UUID = Field(foreign_key="piq_submissions.id",nullable=False)
    question: str = Field(nullable=False)
    answer: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow,nullable=False)
    updated_at: datetime = Field(default_factory=datetime.utcnow,nullable=False)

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