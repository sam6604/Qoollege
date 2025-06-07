import uuid
from datetime import datetime
from pydantic import BaseModel
from sqlalchemy import Column, ForeignKey, UUID
from sqlmodel import Field, Relationship
from app.models import SQLModel
from app.models.user import User
from app.models.activity import Activity


class UserActivity(SQLModel, table=True):
    __tablename__ = "user_activity"

    user_id: uuid.UUID = Field(
        sa_column=Column(
            UUID(as_uuid=True),
            ForeignKey("user.id", ondelete="CASCADE"),  # DB-level cascade
            primary_key=True
        )
    )   

    id: uuid.UUID = Field(foreign_key="activity.id", primary_key=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now())
    

    user: User | None = Relationship(back_populates="user_activities")
    activity : Activity | None = Relationship(back_populates="user_activities")


class ActivityResponse(BaseModel):
    id: uuid.UUID
    name: str

class Config:
        from_attributes = True
        


