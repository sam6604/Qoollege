from datetime import datetime
from typing import Optional
from uuid import UUID

from sqlmodel import SQLModel

from app.schemas.counselor.task_nested import TaskTypeNested, UniversityNested, UserNested


class TaskBase(SQLModel):
    title: str
    description: Optional[str] = None
    type_id: UUID
    status: str
    assigned_to: Optional[UUID] = None
    university_id: Optional[UUID] = None

class TaskCreate(TaskBase):
    assigned_by: UUID

class TaskUpdate(SQLModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    assigned_to: Optional[UUID] = None
    university_id: Optional[UUID] = None

class TaskRead(TaskBase):
    id: UUID
    assigned_by: UUID
    created_at: datetime
    updated_at: datetime
    creator: Optional[UserNested] = None
    assignee: Optional[UserNested] = None
    task_type: Optional[TaskTypeNested] = None
    university: Optional[UniversityNested] = None
    
    class Config:
        orm_mode = True
