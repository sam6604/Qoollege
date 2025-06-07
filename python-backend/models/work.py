from datetime import date
from typing import Optional
import uuid

from sqlmodel import Field, Relationship
from app.models.user import User
from app.models import SQLModel

# Shared properties for Work
class WorkBase(SQLModel):
    job_title: str = Field(min_length=1, max_length=255)
    job_description: str | None = Field(default=None, max_length=255)
    employer: str = Field(max_length=255)  # Added employer
    currently_working: bool = Field(default=False)  # Added currently_working
    
    #added years_of_experience
    years_of_experience: Optional[str] = Field(default=None, max_length=50)  # New optional string field
    
# Properties to receive on Work creation
class WorkCreate(WorkBase):
    pass

# Properties to receive on Work update
class WorkUpdate(WorkBase):
    job_title: str | None = Field(default=None, min_length=1, max_length=255)  # type: ignore

# Database model, database table inferred from class name
class Work(WorkBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    job_title: str = Field(max_length=255)
    owner_id: uuid.UUID = Field(
        foreign_key="user.id", nullable=False, ondelete="CASCADE"
    )
    owner: User | None = Relationship(back_populates="works")
   
    employer: str = Field(max_length=255)  # Added employer
    job_description: Optional[str] = Field(default=None, max_length=1000)
    currently_working: bool = Field(default=False)  # Added currently_working


# Properties to return via API, id is always required
class WorkPublic(WorkBase):
    id: uuid.UUID
    owner_id: uuid.UUID

class WorksPublic(SQLModel):
    data: list[WorkPublic]
    count: int
