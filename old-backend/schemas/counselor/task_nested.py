from typing import Any
from uuid import UUID

from sqlmodel import SQLModel

# Nested schemas for task relationships to avoid circular imports


class TaskCategoryNested(SQLModel):
    id: UUID
    name: str
    description: str | None = None
    config: dict[str, Any] = {}


class TaskTypeNested(SQLModel):
    id: UUID
    id: UUID
    name: str
    description: str | None = None
    config: dict[str, Any] = {}
    category: TaskCategoryNested | None = None


class UserNested(SQLModel):
    id: UUID
    email: str
    first_name: str | None = None
    last_name: str | None = None
    is_active: bool


class UniversityNested(SQLModel):
    id: UUID
    name: str
    description: str | None = None

    class Config:
        from_attributes = True
