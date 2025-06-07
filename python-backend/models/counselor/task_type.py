from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from uuid import UUID, uuid4

from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import SQLModel, Field, Relationship


class TaskType(SQLModel, table=True):
    __tablename__ = "task_types"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    category_id: UUID = Field(foreign_key="task_categories.id", index=True)
    name: str = Field(max_length=100, index=True)
    description: Optional[str] = Field(default=None)
    config: Dict[str, Any] = Field(default=dict, sa_type=JSONB)
    created_at: datetime = Field(default=datetime.now(timezone.utc))
    updated_at: datetime = Field(default=datetime.now(), sa_column_kwargs={"onupdate": datetime.now()})

    category: Optional["TaskCategory"] = Relationship(back_populates="task_types")
    tasks: List["Task"] = Relationship(back_populates="task_type")