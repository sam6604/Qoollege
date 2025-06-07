import uuid
from datetime import datetime
from typing import List, Literal, Optional

from typing import TYPE_CHECKING
from app.models import SQLModel
from pydantic import BaseModel, EmailStr, model_validator
from sqlmodel import Column, Field, Relationship

if TYPE_CHECKING:
    from .item import Item  # Assuming Item is in item.py
    from .work import Work # Assuming Work is in work.py
    from .user_interest import UserInterest # Assuming UserInterest is in user_interest.py
    from .education import Education # Assuming Education is in education.py
    from .user_activity import UserActivity # Assuming UserActivity is in user_activity.py
    from .chat_messeage_history import ChatMessage # Assuming ChatMessage is in chat_message_history.py
    from .recommendation import Recommendation # Assuming Recommendation is in recommendation.py
    from .university import University, UniversityLog # Assuming University and UniversityLog are in university.py
    # from .user_role import UserRole # UserRole is defined in the same file
    from .piq_essay import PIQ, PIQSubmission # Assuming PIQ and PIQSubmission are in piq_essay.py
    from .sat_question import SATQuestion # Assuming SATQuestion is in sat_question.py
    from .sat_attempt import SATAttempt # Assuming SATAttempt is in sat_attempt.py


# Shared properties
class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    first_name: str | None = Field(default=None, max_length=150)
    last_name: str | None = Field(default=None, max_length=150)
    google_id: str | None = Field(unique=True, default=None, index=True)  # Store the `sub` field here
    date_of_birth: str | None = Field(default=None) 
    

# Properties to receive via API on creation
class UserCreate(UserBase):
    password: str | None = Field(default=None, min_length=8, max_length=40)
    parent_email: EmailStr | None = Field(default=None, max_length=255)  # Optional added new

class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str | None  = Field(default=None, min_length=8, max_length=40)    
    first_name: str | None = Field(default=None, max_length=150)
    last_name: str | None = Field(default=None, max_length=150)
    date_of_birth: str | None = Field(default=None)
    parent_email: EmailStr | None = Field(default=None, max_length=255)  # New field added    
    google_id: str | None = Field(default=None, max_length=255)

# Properties to receive via API on update, all are optional
class UserUpdate(UserBase):
    password: str | None = Field(default=None, min_length=8, max_length=40)
    date_of_birth: str | None = Field(default=None)
    gender: str | None = Field(default=None, max_length=100)
    phone_number: str | None = Field(default=None, max_length=100)
    about: str | None = Field(default=None)
    parent_email: EmailStr | None = Field(default=None, max_length=255)  # New field added
    # now add your properties here
    # one by one

class UserUpdateMe(SQLModel):
    first_name: str | None = Field(default=None, max_length=150)
    last_name: str | None = Field(default=None, max_length=150)
    date_of_birth: str | None = Field(default=None)
    gender: str | None = Field(default=None, max_length=100)
    phone_number: str | None = Field(default=None, max_length=100)
    about: str | None = Field(default=None)
    parent_email: EmailStr | None = Field(default=None, max_length=255)  # New field added
    onboarding: Optional[bool] = None  # Flag to update state



class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=40)
    new_password: str = Field(min_length=8, max_length=40)


# Database model, database table inferred from class name
class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str | None = Field(default=None)
    date_of_birth: str | None = Field(default=None)
    items: list["Item"] = Relationship(back_populates="owner", cascade_delete=True)
    works: list["Work"] = Relationship(back_populates="owner", cascade_delete=True)  # New relationship
    gender: Optional[str] = Field(default=None, max_length=100)
    phone_number: Optional[str] = Field(default=None, max_length=100)
    parent_email: EmailStr | None = Field(default=None, max_length=255)  # New field added
    about: Optional[str] = Field(default=None)
    user_interests: list["UserInterest"] = Relationship(back_populates="user", cascade_delete=True)
    educations: list["Education"] = Relationship(back_populates="owner", cascade_delete=True) #temp testing
    user_activities: list["UserActivity"] = Relationship(back_populates="user", cascade_delete=True)

    submitted_at: Optional[datetime] = Field(default_factory=datetime.utcnow)  # New column added
    chat_messages: list["ChatMessage"] = Relationship(back_populates="user", cascade_delete=True)
    state: str = Field(default="basic-info")  # New field to track onboarding state
    recommendations: list["Recommendation"] = Relationship(back_populates="user", cascade_delete=True)
    preference: Optional[str] = Field(default=None)
    university_logs: list["UniversityLog"] = Relationship(back_populates="user", cascade_delete=True)
    roles: list["UserRole"] = Relationship(back_populates="user", cascade_delete=True) # UserRole is defined in the same file
    stripe_customer_id: str | None  = Field(default=None)
    stripe_subscription_id: str | None  = Field(default=None)
    stripe_subscription_status: str | None  = Field(default=None)
    current_period_end: str | None  = Field(default=None)
    subscription_type: str | None  = Field(default=None)  # e.g. "monthly", "yearly"
 

    assigned_universities: list["University"] = Relationship(back_populates="assigned_to_user", sa_relationship_kwargs={"primaryjoin": "User.id == University.assigned_to"})
    approved_universities: list["University"] = Relationship(back_populates="approved_by_user", sa_relationship_kwargs={"primaryjoin": "User.id == University.approved_by"})

    universities_created: list["University"] = Relationship(
        back_populates="created_by_user",
        sa_relationship_kwargs={"foreign_keys": "[University.created_by]"}
    )
    universities_updated: list["University"] = Relationship(
        back_populates="updated_by_user",
        sa_relationship_kwargs={"foreign_keys": "[University.updated_by]"}
    )

    #new relationships
    piq_created: list["PIQ"] = Relationship(back_populates="created_by_user", cascade_delete=True)
    piq_submissions: list["PIQSubmission"] = Relationship(back_populates="user", cascade_delete=True)

    # SAT Question and Attempt relationships
    created_sat_questions: list["SATQuestion"] = Relationship(back_populates="created_by", sa_relationship_kwargs={"foreign_keys": "[SATQuestion.created_by_id]"})
    updated_sat_questions: list["SATQuestion"] = Relationship(back_populates="updated_by", sa_relationship_kwargs={"foreign_keys": "[SATQuestion.updated_by_id]"})
    sat_attempts: list["SATAttempt"] = Relationship(back_populates="user", cascade_delete=True)

    assigned_tasks: List["Task"] = Relationship(
        back_populates="assignee",
        sa_relationship_kwargs={"foreign_keys": "Task.assigned_to"}
    )
    created_tasks: List["Task"] = Relationship(
        back_populates="creator",
        sa_relationship_kwargs={"foreign_keys": "Task.assigned_by"}
    )
    comments: List["Comment"] = Relationship(back_populates="author")

 
# Properties to return via API, id is always required
class UserPublic(UserBase):
    id: uuid.UUID
    email:str
    parent_email: Optional[EmailStr] = None  # Add parent_email here
    about: Optional[str] = None  # Add about field here
    date_of_birth: Optional[str] = None
    phone_number: Optional[str] = None
    gender: Optional[str] = None
    state: Optional[str] = None # New field added
    stripe_customer_id: str | None  = Field(default=None)
    stripe_subscription_status: str | None  = Field(default=None)

 
class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int

class UserGridItemResponse(UserPublic):
    roles: list[str] = []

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

# Shared properties
class ItemBase(SQLModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=255)


# Properties to receive on item creation
class ItemCreate(ItemBase):
    pass


# Properties to receive on item update
class ItemUpdate(ItemBase):
    title: str | None = Field(default=None, min_length=1, max_length=255)  # type: ignore


# Database model, database table inferred from class name
class Item(ItemBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    title: str = Field(max_length=255)
    owner_id: uuid.UUID = Field(
        foreign_key="user.id", nullable=False, ondelete="CASCADE"
    )
    owner: User | None = Relationship(back_populates="items")



# Properties to return via API, id is always required
class ItemPublic(ItemBase):
    id: uuid.UUID
    owner_id: uuid.UUID


class ItemsPublic(SQLModel):
    data: list[ItemPublic]
    count: int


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

    _allowed_roles = {"STAFF", "STUDENT", "PARENT", "COUNSELOR"}

    @model_validator(mode="after")
    def check_role(self):
        if self.role not in self._allowed_roles:
            raise ValueError(f"Invalid role: {self.role}. Allowed roles: {self._allowed_roles}")
        return self