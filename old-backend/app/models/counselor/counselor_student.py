from datetime import datetime
from typing import Optional
from uuid import UUID, uuid4

from sqlmodel import Field, Relationship, SQLModel


class CounselorStudent(SQLModel, table=True):
    __tablename__ = "counselor_students"

    id: UUID = Field(default_factory=uuid4, primary_key=True, index=True)
    counselor_id: UUID = Field(foreign_key="user.id", index=True)
    student_id: UUID = Field(foreign_key="user.id", index=True, unique=True)
    created_at: datetime = Field(default=datetime.now())
    updated_at: datetime = Field(
        default=datetime.now(), sa_column_kwargs={"onupdate": datetime.now()}
    )

    counselor: Optional["User"] = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[CounselorStudent.counselor_id]"}
    )
    student: Optional["User"] = Relationship(
        sa_relationship_kwargs={"foreign_keys": "[CounselorStudent.student_id]"}
    )
