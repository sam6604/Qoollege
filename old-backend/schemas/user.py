from datetime import datetime
from uuid import UUID

from pydantic import EmailStr, Field
from sqlmodel import SQLModel

from app.models.user import UserBase


class UserCreate(UserBase):
    password: str | None = Field(default=None, min_length=8, max_length=40)
    parent_email: EmailStr | None = Field(
        default=None, max_length=255
    )  # Optional added new
    current_grade: int | None = Field(
        default=None, ge=9, le=12
    )  # Student's current grade (9-12)


class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str | None = Field(default=None, min_length=8, max_length=40)
    first_name: str | None = Field(default=None, max_length=150)
    last_name: str | None = Field(default=None, max_length=150)
    date_of_birth: str | None = Field(default=None)
    parent_email: EmailStr | None = Field(
        default=None, max_length=255
    )  # New field added
    google_id: str | None = Field(default=None, max_length=255)
    current_grade: int | None = Field(
        default=None, ge=9, le=12
    )  # Student's current grade (9-12)


class UserLogin(SQLModel):
    email: EmailStr
    password: str


class UserUpdate(UserBase):
    password: str | None = Field(default=None, min_length=8, max_length=40)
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
    # now add your properties here
    # one by one


class UserRoleRead(SQLModel):
    id: UUID
    user_id: UUID
    role: str


class UserRead(UserBase):
    id: UUID
    is_active: bool
    created_at: datetime


class UserWithRoles(UserRead):
    roles: list[UserRoleRead] = []


class UserRoleSelection(SQLModel):
    role: str
