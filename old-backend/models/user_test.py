import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship

from app.models import SQLModel

if TYPE_CHECKING:
    from .test import Test
    from .user import User


class UserTestStatus(str, Enum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    EXPIRED = "expired"


# Base model for shared properties
class UserTestBase(SQLModel):
    final_score: int | None = Field(default=None, description="Final test score")
    duration: int | None = Field(default=None, description="Test duration in seconds")
    status: UserTestStatus = Field(default=UserTestStatus.NOT_STARTED)


# Database model
class UserTest(UserTestBase, table=True):
    __tablename__ = "user_tests"

    user_id: uuid.UUID = Field(foreign_key="user.id", primary_key=True)
    test_id: uuid.UUID = Field(foreign_key="tests.id", primary_key=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    started_at: datetime | None = Field(default=None)
    finished_at: datetime | None = Field(default=None)
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    # Relationships
    user: "User" = Relationship(back_populates="user_tests")
    test: "Test" = Relationship(back_populates="user_tests")


# API response models
class UserTestPublic(UserTestBase):
    user_id: uuid.UUID
    test_id: uuid.UUID
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None
    updated_at: datetime


class UserTestCreate(UserTestBase):
    user_id: uuid.UUID
    test_id: uuid.UUID


class UserTestUpdate(SQLModel):
    final_score: int | None = None
    duration: int | None = None
    status: UserTestStatus | None = None
    started_at: datetime | None = None
    finished_at: datetime | None = None


class UserTestsPublic(SQLModel):
    data: list[UserTestPublic]
    count: int
