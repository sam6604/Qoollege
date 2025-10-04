import uuid
from datetime import datetime

from pydantic import BaseModel
from sqlmodel import Field, Relationship

from app.models import SQLModel
from app.models.interest import Interest
from app.models.user import User


class UserInterest(SQLModel, table=True):
    __tablename__ = "user_interest"
    user_id: uuid.UUID = Field(foreign_key="user.id", primary_key=True)
    interest_id: uuid.UUID = Field(foreign_key="interest.id", primary_key=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now())

    user: User | None = Relationship(back_populates="user_interests")
    interest: Interest | None = Relationship(back_populates="user_interests")


class InterestResponse(BaseModel):
    id: uuid.UUID
    name: str

    class Config:
        from_attributes = True


class UserInterestPublic(BaseModel):
    user_id: uuid.UUID
    interest_id: uuid.UUID
    interest: InterestResponse

    class Config:
        from_attributes = True
