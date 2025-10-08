import uuid
from datetime import datetime

from pydantic import constr
from sqlmodel import Field, Relationship

from app.models import SQLModel
from app.models.user import User


class ChatMessageBase(SQLModel):
    content: str
    sender: constr(
        pattern="^(user|bot)$"
    )  # Use constr instead of Field for regex validation


class ChatMessage(ChatMessageBase, table=True):
    __tablename__ = "chat_message"  # Ensure it matches the actual table name
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    user_id: uuid.UUID | None = Field(
        foreign_key="user.id", nullable=True, ondelete="CASCADE"
    )

    # Relationship
    user: User | None = Relationship(back_populates="chat_messages")


class ChatMessageCreate(ChatMessageBase):
    pass


class ChatMessagePublic(ChatMessageBase):
    id: uuid.UUID
    created_at: datetime
    user_id: uuid.UUID | None
    content: str
    sender: constr(
        pattern="^(user|bot)$"
    )  # Use constr instead of Field for regex validation


class ChatMessagesPublic(SQLModel):
    data: list[ChatMessagePublic]
    count: int
    month_count: int
