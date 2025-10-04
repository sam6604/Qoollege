import json
import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel, EmailStr, model_validator
from sqlmodel import Field, Relationship

from app.constants.stripe_subscription_status import StripeSubscriptionStatus
from app.constants.user_role import UserRole as UserRoleConstant
from app.models import SQLModel

if TYPE_CHECKING:
    from .chat_messeage_history import (
        ChatMessage,  # Assuming ChatMessage is in chat_message_history.py
    )
    from .counselor.comment import Comment
    from .counselor.task import Task
    from .education import Education  # Assuming Education is in education.py
    from .parent_student import ParentStudent  # Parent-Student relationship
    from .piq_essay import (  # Assuming PIQ and PIQSubmission are in piq_essay.py
        PIQ,
        PIQSubmission,
    )
    from .recommendation import (
        Recommendation,  # Assuming Recommendation is in recommendation.py
    )
    from .test import Test
    from .test_response import TestResponse
    from .university import University
    from .user_interest import (
        UserInterest,  # Assuming UserInterest is in user_interest.py
    )
    from .user_test import UserTest
    from .work import Work  # Assuming Work is in work.py


# Shared properties
class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    first_name: str | None = Field(default=None, max_length=150)
    last_name: str | None = Field(default=None, max_length=150)
    google_id: str | None = Field(
        unique=True, default=None, index=True
    )  # Store the `sub` field here
    date_of_birth: str | None = Field(default=None)


# Properties to receive via API on creation


# Properties to receive via API on update, all are optional


class UserUpdateMe(SQLModel):
    first_name: str | None = Field(default=None, max_length=150)
    last_name: str | None = Field(default=None, max_length=150)
    date_of_birth: str | None = Field(default=None)
    gender: str | None = Field(default=None, max_length=100)
    phone_number: str | None = Field(default=None, max_length=100)
    about: str | None = Field(default=None)
    parent_email: EmailStr | None = Field(
        default=None, max_length=255
    )  # New field added
    current_grade: int | None = Field(
        default=None, ge=9, le=12
    )  # Student's current grade (9-12)
    onboarding: bool | None = None  # Flag to update state


class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=40)
    new_password: str = Field(min_length=8, max_length=40)


class UpdateGrade(SQLModel):
    current_grade: int = Field(ge=9, le=12)  # Student's current grade (9-12)


# Database model, database table inferred from class name
class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str | None = Field(default=None)
    date_of_birth: str | None = Field(default=None)
    works: list["Work"] = Relationship(
        back_populates="owner", cascade_delete=True
    )  # New relationship
    gender: str | None = Field(default=None, max_length=100)
    phone_number: str | None = Field(default=None, max_length=100)
    phone_status: str | None = Field(
        default="pending", max_length=50
    )  # New field added
    parent_email: EmailStr | None = Field(
        default=None, max_length=255
    )  # New field added
    about: str | None = Field(default=None)
    user_interests: list["UserInterest"] = Relationship(
        back_populates="user", cascade_delete=True
    )
    educations: list["Education"] = Relationship(
        back_populates="owner", cascade_delete=True
    )  # temp testing

    submitted_at: datetime | None = Field(
        default_factory=datetime.utcnow
    )  # New column added
    chat_messages: list["ChatMessage"] = Relationship(
        back_populates="user", cascade_delete=True
    )
    state: str = Field(default="basic-info")  # New field to track onboarding state
    recommendations: list["Recommendation"] = Relationship(
        back_populates="user", cascade_delete=True
    )
    preference: str | None = Field(default=None)
    roles: list["UserRole"] = Relationship(
        back_populates="user", cascade_delete=True
    )  # UserRole is defined in the same file
    stripe_customer_id: str | None = Field(default=None)
    stripe_subscription_id: str | None = Field(default=None)
    stripe_subscription_status: str | None = Field(default=None)
    current_period_end: str | None = Field(default=None)
    subscription_type: str | None = Field(default=None)  # e.g. "monthly", "yearly"
    one_time_purchases: str | None = Field(
        default=None
    )  # JSON string to track one-time purchases
    total_spent: float | None = Field(
        default=0.0
    )  # Track total amount spent on one-time purchases
    current_grade: int | None = Field(
        default=None, ge=9, le=12
    )  # Student's current grade (9-12)

    assigned_universities: list["University"] = Relationship(
        back_populates="assigned_to_user",
        sa_relationship_kwargs={"primaryjoin": "User.id == University.assigned_to"},
    )
    approved_universities: list["University"] = Relationship(
        back_populates="approved_by_user",
        sa_relationship_kwargs={"primaryjoin": "User.id == University.approved_by"},
    )

    universities_created: list["University"] = Relationship(
        back_populates="created_by_user",
        sa_relationship_kwargs={"foreign_keys": "[University.created_by]"},
    )
    universities_updated: list["University"] = Relationship(
        back_populates="updated_by_user",
        sa_relationship_kwargs={"foreign_keys": "[University.updated_by]"},
    )

    # new relationships
    piq_created: list["PIQ"] = Relationship(
        back_populates="created_by_user", cascade_delete=True
    )
    piq_submissions: list["PIQSubmission"] = Relationship(
        back_populates="user", cascade_delete=True
    )

    assigned_tasks: list["Task"] = Relationship(
        back_populates="assignee",
        sa_relationship_kwargs={"foreign_keys": "Task.assigned_to"},
    )
    created_tasks: list["Task"] = Relationship(
        back_populates="creator",
        sa_relationship_kwargs={"foreign_keys": "Task.assigned_by"},
    )
    comments: list["Comment"] = Relationship(back_populates="author")

    # Parent-Student relationships
    parent_relationships: list["ParentStudent"] = Relationship(
        back_populates="parent",
        sa_relationship_kwargs={"foreign_keys": "[ParentStudent.parent_id]"},
    )
    student_relationships: list["ParentStudent"] = Relationship(
        back_populates="student",
        sa_relationship_kwargs={"foreign_keys": "[ParentStudent.student_id]"},
    )

    # SAT Test Platform relationships
    created_tests: list["Test"] = Relationship(back_populates="creator")
    test_responses: list["TestResponse"] = Relationship(
        back_populates="user", cascade_delete=True
    )
    user_tests: list["UserTest"] = Relationship(
        back_populates="user", cascade_delete=True
    )

    def has_active_account(self) -> bool:
        """Check if user has an active account via subscription or one-time purchase."""
        # Check if user has active subscription
        if self.stripe_subscription_status == StripeSubscriptionStatus.ACTIVE:
            return True
        
        # Check if user has made one-time purchases
        if self.one_time_purchases:
            try:
                purchases = json.loads(self.one_time_purchases)
                return len(purchases) > 0
            except (json.JSONDecodeError, TypeError):
                return False
        
        return False


# Properties to return via API, id is always required
class UserPublic(UserBase):
    id: uuid.UUID
    email: str
    parent_email: EmailStr | None = None  # Add parent_email here
    about: str | None = None  # Add about field here
    date_of_birth: str | None = None
    phone_number: str | None = None
    gender: str | None = None
    state: str | None = None  # New field added
    current_grade: int | None = None  # Student's current grade (9-12)
    stripe_customer_id: str | None = Field(default=None)
    stripe_subscription_status: str | None = Field(default=None)


class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int


class UserGridItemResponse(UserPublic):
    roles: list[str] = []
    recommendations_count: int = 0
    ollie_conversations_count: int = 0
    essay_submissions_count: int = 0
    submitted_at: datetime | None = None

    class Config:
        from_attributes = True


class UserGridResponse(SQLModel):
    data: list[UserGridItemResponse]
    count: int
    page: int = 1
    total_pages: int
    total_count: int

    class Config:
        from_attributes = True


# Generic message
class Message(SQLModel):
    message: str


# JSON payload containing access token
class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"


# Contents of JWT token
class TokenPayload(SQLModel):
    sub: str | None = None


class NewPassword(SQLModel):
    token: str
    new_password: str = Field(min_length=8, max_length=40)


# User Role

# class UserRoleEnum(str, Enum):
#     STAFF = "staff"
#     STUDENT = "student"
# PARENT = "parent"

# TODO: to be removed along with above commented code
# Moved to app/models/user_role.py
# class UserRole(SQLModel, table=True):
#     __tablename__ = "user_roles"
#
#     id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
#     user_id: uuid.UUID = Field(foreign_key="user.id")
#     role: str = Field(default="STUDENT")
#
#     user: User = Relationship(back_populates="roles")


#     TODO: to be moved to Schemas
class UserRoleActionRequest(BaseModel):
    user_id: uuid.UUID
    role: str
    action: Literal["assign", "unassign"]

    _allowed_roles = {
        UserRoleConstant.STAFF,
        UserRoleConstant.STUDENT,
        UserRoleConstant.PARENT,
        UserRoleConstant.COUNSELOR,
    }

    @model_validator(mode="after")
    def check_role(self):
        if self.role not in self._allowed_roles:
            raise ValueError(
                f"Invalid role: {self.role}. Allowed roles: {self._allowed_roles}"
            )
        return self
