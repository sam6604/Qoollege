import uuid
from typing import List
from sqlmodel import Field, Relationship
from app.models import SQLModel

class InterestBase(SQLModel):
    name: str

# Define Interest model
class Interest(SQLModel, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str | None = Field(default=None)
    user_interests: List["UserInterest"] = Relationship(back_populates="interest")

    
# Define base, create, update, and public models for Interest
class InterestCreate(InterestBase):
    pass    


class InterestPublic(InterestBase):
    id: uuid.UUID








