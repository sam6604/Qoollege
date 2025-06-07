from datetime import datetime
from typing import Optional
import uuid
from sqlmodel import Relationship, Field
from pydantic import constr
from app.models.user import User
from pydantic import constr
from app.models import SQLModel

class ChatMessageBase(SQLModel):
    content: str
    sender: constr(pattern="^(user|bot)$")  # Use constr instead of Field for regex validation


class ChatMessage(ChatMessageBase, table=True):
    __tablename__ = "chat_message"  # Ensure it matches the actual table name
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    user_id: Optional[uuid.UUID] = Field(
        foreign_key="user.id", nullable=True, ondelete="CASCADE"
    )

    # Relationship
    user: User | None = Relationship(back_populates="chat_messages")


class ChatMessageCreate(ChatMessageBase):
    pass



class ChatMessagePublic(ChatMessageBase):
    id: uuid.UUID  
    created_at: datetime
    user_id: Optional[uuid.UUID]
    content: str
    sender: constr(pattern="^(user|bot)$")  # Use constr instead of Field for regex validation
   

class ChatMessagesPublic(SQLModel):
    data: list[ChatMessagePublic]
    count: int
    month_count: int








