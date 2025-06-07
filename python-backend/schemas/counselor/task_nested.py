from datetime import datetime
from typing import Any, Dict, Optional
from uuid import UUID

from sqlmodel import SQLModel


# Nested schemas for task relationships to avoid circular imports

class TaskCategoryNested(SQLModel):
    id: UUID
    name: str
    description: Optional[str] = None
    config: Dict[str, Any] = {}

class TaskTypeNested(SQLModel):
    id: UUID
    id: UUID
    name: str
    description: Optional[str] = None
    config: Dict[str, Any] = {}
    category: Optional[TaskCategoryNested] = None

class UserNested(SQLModel):
    id: UUID
    email: str
    full_name: Optional[str] = None
    is_active: bool

class UniversityNested(SQLModel):
    id: UUID
    name: str
    country: Optional[str] = None
    created_at: datetime
