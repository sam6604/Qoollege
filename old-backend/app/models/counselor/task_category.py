from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import JSON
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, Relationship, SQLModel


class TaskCategory(SQLModel, table=True):
    __tablename__ = "task_categories"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    name: str = Field(max_length=100, nullable=False, index=True)
    description: str | None = Field(default=None)
    config: dict[str, Any] = Field(default=dict, sa_type=JSON().with_variant(JSONB, "postgresql"))
    created_at: datetime = Field(default=datetime.now(timezone.utc))
    updated_at: datetime = Field(
        default=datetime.now(), sa_column_kwargs={"onupdate": datetime.now()}
    )

    task_types: list["TaskType"] = Relationship(back_populates="category")
