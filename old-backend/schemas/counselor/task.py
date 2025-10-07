from datetime import datetime
from uuid import UUID

from sqlmodel import SQLModel

from app.schemas.counselor.task_nested import (
    TaskTypeNested,
    UniversityNested,
    UserNested,
)


class TaskBase(SQLModel):
    title: str
    description: str | None = None
    type_id: UUID
    status: str
    assigned_to: UUID | None = None
    university_id: UUID | None = None


class TaskCreate(TaskBase):
    assigned_by: UUID | None = None


class TaskUpdate(SQLModel):
    title: str | None = None
    description: str | None = None
    status: str | None = None
    assigned_to: UUID | None = None
    university_id: UUID | None = None


class TaskRead(TaskBase):
    id: UUID
    assigned_by: UUID
    created_at: datetime
    updated_at: datetime
    creator: UserNested | None = None
    assignee: UserNested | None = None
    task_type: TaskTypeNested | None = None
    university: UniversityNested | None = None

    class Config:
        from_attributes = True
