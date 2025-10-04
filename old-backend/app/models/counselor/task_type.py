from datetime import datetime, timezone
from typing import Any, Optional, TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import JSON
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from .task_category import TaskCategory
    from .task import Task


class TaskType(SQLModel, table=True):
    __tablename__ = "task_types"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    category_id: UUID = Field(foreign_key="task_categories.id", index=True)
    name: str = Field(max_length=100, index=True)
    description: str | None = Field(default=None)
    config: dict[str, Any] = Field(default=dict, sa_type=JSON().with_variant(JSONB, "postgresql"))
    created_at: datetime = Field(default=datetime.now(timezone.utc))
    updated_at: datetime = Field(
        default=datetime.now(), sa_column_kwargs={"onupdate": datetime.now()}
    )

    category: Optional["TaskCategory"] = Relationship(back_populates="task_types")
    tasks: list["Task"] = Relationship(back_populates="task_type")
