from datetime import datetime
from typing import Optional, List
from uuid import UUID, uuid4

from sqlmodel import SQLModel, Field, Relationship


class Task(SQLModel, table=True):
    __tablename__ = "tasks"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    title: str = Field(max_length=255, nullable=False)
    description: Optional[str] = Field(default=None)
    type_id: UUID = Field(foreign_key="task_types.id", nullable=False, index=True)
    status: str = Field(max_length=50, index=True, nullable=False)
    assigned_by: UUID = Field(foreign_key="user.id", nullable=False)
    assigned_to: Optional[UUID] = Field(foreign_key="user.id", default=None)
    university_id: Optional[UUID] = Field(foreign_key="universities.id", default=None)
    created_at: datetime = Field(default=datetime.now())
    updated_at: datetime = Field(default=datetime.now(), sa_column_kwargs={"onupdate": datetime.now()})


    task_type: Optional["TaskType"] = Relationship(back_populates="tasks")
    creator: Optional["User"] = Relationship(
        back_populates="created_tasks",
        sa_relationship_kwargs={"foreign_keys": "[Task.assigned_by]"}
    )
    assignee: Optional["User"] = Relationship(
        back_populates="assigned_tasks",
        sa_relationship_kwargs={"foreign_keys": "[Task.assigned_to]"}
    )
    # TODO: If there is existing data this relationship is causes, error in db seed. Verify
    universities: Optional["University"] = Relationship(back_populates="tasks")
    comments: List["Comment"] = Relationship(back_populates="task")
