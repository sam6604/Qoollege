from datetime import datetime
from uuid import UUID

from sqlmodel import SQLModel


class CommentBase(SQLModel):
    content: str


class CommentCreate(CommentBase):
    task_id: UUID
    author_id: UUID


class CommentUpdate(SQLModel):
    content: str | None = None


class CommentAuthor(SQLModel):
    id: UUID
    first_name: str
    last_name: str
    email: str


class CommentRead(CommentBase):
    id: UUID
    task_id: UUID
    author: CommentAuthor
    created_at: datetime
