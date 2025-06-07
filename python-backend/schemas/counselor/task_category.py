from typing import Optional, Dict, Any
from uuid import UUID

from sqlmodel import SQLModel


class TaskCategoryBase(SQLModel):
    name: str
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = {}

class TaskCategoryCreate(TaskCategoryBase):
    pass

class TaskCategoryUpdate(SQLModel):
    name: Optional[str] = None
    description: Optional[str] = None
    config: Optional[Dict[str, Any]] = None

class TaskCategoryRead(TaskCategoryBase):
    id: UUID
