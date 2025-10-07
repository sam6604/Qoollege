from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import TYPE_CHECKING, Optional
from uuid import UUID, uuid4

from pydantic import EmailStr
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from .user import User


class RoleType(str, Enum):
    PARENT = "parent"
    STUDENT = "student"


class InvitationStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    EXPIRED = "expired"
    REJECTED = "rejected"


class ParentStudentInvitation(SQLModel, table=True):
    """Model for parent-student invitation, supporting both new and existing users."""

    __tablename__ = "parent_student_invitations"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)

    # Sender information
    sender_id: UUID = Field(foreign_key="user.id", index=True)
    sender_role: RoleType = Field()

    # Recipient information
    recipient_email: EmailStr = Field(index=True)
    recipient_first_name: str = Field(max_length=150)
    recipient_last_name: str = Field(max_length=150)

    # Invitation details
    invitation_code: str = Field(unique=True, index=True)
    recipient_role: RoleType = Field()
    status: InvitationStatus = Field(default=InvitationStatus.PENDING)

    # Timestamps
    created_at: datetime = Field(default_factory=datetime.now)
    expires_at: datetime = Field(
        default_factory=lambda: datetime.now(tz=timezone.utc) + timedelta(days=7)
    )
    accepted_at: datetime | None = Field(default=None)
    rejected_at: datetime | None = Field(default=None)

    # # Optional: If recipient already has an account
    recipient_id: UUID | None = Field(
        default=None,
        foreign_key="user.id",
        index=True,
    )

    # Relationships
    sender: Optional["User"] = Relationship(
        sa_relationship_kwargs={
            "foreign_keys": "[ParentStudentInvitation.sender_id]",
        }
    )
    recipient: Optional["User"] = Relationship(
        sa_relationship_kwargs={
            "foreign_keys": "[ParentStudentInvitation.recipient_id]",
        }
    )
