from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from uuid import UUID, uuid4

from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import SQLModel, Field, Relationship


class TaskCategory(SQLModel, table=True):
    __tablename__ = "task_categories"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    name: str = Field(max_length=100, nullable=False, index=True)
    description: Optional[str] = Field(default=None)
    config: Dict[str, Any] = Field(default=dict, sa_type=JSONB)
    created_at: datetime = Field(default=datetime.now(timezone.utc))
    updated_at: datetime = Field(default=datetime.now(), sa_column_kwargs={"onupdate": datetime.now()})

    task_types: List["TaskType"] = Relationship(back_populates="category")
