from typing import Any
from uuid import UUID

from sqlmodel import SQLModel


class TaskCategoryBase(SQLModel):
    name: str
    description: str | None = None
    config: dict[str, Any] | None = {}


class TaskCategoryCreate(TaskCategoryBase):
    pass


class TaskCategoryUpdate(SQLModel):
    name: str | None = None
    description: str | None = None
    config: dict[str, Any] | None = None


class TaskCategoryRead(TaskCategoryBase):
    id: UUID
