from typing import TYPE_CHECKING, Optional, List
from uuid import UUID, uuid4
from datetime import datetime
from sqlmodel import Field, Relationship, SQLModel, Column, JSON
from .user import User

if TYPE_CHECKING:
    from .sat_question import SATQuestion

class SATAttemptBase(SQLModel):
    user_id: UUID = Field(foreign_key="user.id", nullable=False)
    question_id: UUID = Field(foreign_key="sat_question.id", nullable=False)
    selected_options: List[int] = Field(sa_column=Column(JSON), default=[])  # Store multiple selections
    is_correct: Optional[bool] = Field(nullable=True)
    time_spent: Optional[int] = Field(nullable=True)  # Time spent in seconds
    
    class Config:
        arbitrary_types_allowed = True

class SATAttempt(SATAttemptBase, table=True):
    __tablename__ = "sat_attempt"
    
    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True, nullable=False)
    timestamp: datetime = Field(default_factory=datetime.utcnow, nullable=False)

    user: Optional["User"] = Relationship(back_populates="sat_attempts")
    question: Optional["SATQuestion"] = Relationship(back_populates="sat_attempts")