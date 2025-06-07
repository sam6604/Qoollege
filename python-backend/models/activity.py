import uuid
from typing import List
from sqlmodel import Field, Relationship
from app.models import SQLModel

class ActivityBase(SQLModel):
    name: str

# Define activity  model
class Activity(ActivityBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str | None = Field(default=None)
    user_activities: List["UserActivity"] = Relationship(back_populates="activity")

    
class ActivityCreate(ActivityBase):
    pass    


class ActivityPublic(ActivityBase):
    id: uuid.UUID