from typing import Any
from uuid import UUID

from sqlmodel import SQLModel


class TaskTypeBase(SQLModel):
    category_id: UUID
    name: str
    description: str | None = None
    config: dict[str, Any] | None = {}


class TaskTypeCreate(TaskTypeBase):
    pass


class TaskTypeUpdate(SQLModel):
    category_id: UUID | None = None
    name: str | None = None
    description: str | None = None
    config: dict[str, Any] | None = None


class TaskTypeRead(TaskTypeBase):
    id: UUID
