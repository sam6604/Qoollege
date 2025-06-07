from datetime import datetime
from typing import Optional
from uuid import UUID

from sqlmodel import SQLModel


class CommentBase(SQLModel):
    content: str

class CommentCreate(CommentBase):
    task_id: UUID
    author_id: UUID

class CommentUpdate(SQLModel):
    content: Optional[str] = None

class CommentRead(CommentBase):
    id: UUID
    task_id: UUID
    author_id: UUID
    created_at: datetime
