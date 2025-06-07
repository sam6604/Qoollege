from datetime import datetime
from typing import Optional, List
from uuid import UUID

from pydantic import EmailStr
from sqlmodel import SQLModel


class UserBase(SQLModel):
    username: str
    email: EmailStr
    full_name: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserRegister(UserBase):
    password: str

class UserLogin(SQLModel):
    email: EmailStr
    password: str

class UserUpdate(SQLModel):
    username: Optional[str] = None
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    is_active: Optional[bool] = None

class UserRoleRead(SQLModel):
    id: UUID
    user_id: UUID
    role: str

class UserRead(UserBase):
    id: UUID
    is_active: bool
    created_at: datetime

class UserWithRoles(UserRead):
    roles: List[UserRoleRead] = []
