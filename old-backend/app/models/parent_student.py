from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING, Optional
from uuid import UUID, uuid4

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from .user import User


class RelationshipType(str, Enum):
    PARENT = "parent"
    GUARDIAN = "guardian"
    OTHER = "other"


class ParentStudent(SQLModel, table=True):
    """Model representing a parent-student relationship, with unique constraint and relationship type enum."""

    __tablename__ = "parent_students"

    ## Unique constraint to ensure a parent can only have one relationship with a student
    __table_args__ = (
        UniqueConstraint("parent_id", "student_id", name="uq_parent_student"),
    )

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    parent_id: UUID = Field(foreign_key="user.id", index=True)
    student_id: UUID = Field(foreign_key="user.id", index=True)
    relationship_type: RelationshipType = Field(
        default=RelationshipType.PARENT, max_length=50
    )  # parent, guardian, etc.
    is_primary: bool = Field(default=False)  # primary contact
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Relationships
    relationship_invitation_id: UUID = Field(  # Uncomment if needed
        default=None,
        foreign_key="parent_student_invitations.id",
        index=True,
        ondelete="CASCADE",
    )

    parent: Optional["User"] = Relationship(
        back_populates="parent_relationships",
        sa_relationship_kwargs={
            "foreign_keys": "[ParentStudent.parent_id]",
        },
    )

    student: Optional["User"] = Relationship(
        back_populates="student_relationships",
        sa_relationship_kwargs={
            "foreign_keys": "[ParentStudent.student_id]",
        },
    )
