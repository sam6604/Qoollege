from typing import Optional, Dict, Any
from uuid import UUID

from sqlmodel import SQLModel


class TaskTypeBase(SQLModel):
    category_id: UUID
    name: str
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = {}

class TaskTypeCreate(TaskTypeBase):
    pass

class TaskTypeUpdate(SQLModel):
    category_id: Optional[UUID] = None
    name: Optional[str] = None
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = None

class TaskTypeRead(TaskTypeBase):
    id: UUID
