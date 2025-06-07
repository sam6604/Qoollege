from uuid import UUID, uuid4

from sqlmodel import SQLModel, Field, Relationship

from app.models import User


class UserRole(SQLModel, table=True):
    __tablename__ = "user_roles"

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    user_id: UUID = Field(foreign_key="user.id")
    role: str = Field(default="STUDENT", max_length=50)

    user: User = Relationship(back_populates="roles")
