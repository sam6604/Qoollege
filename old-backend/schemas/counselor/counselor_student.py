from datetime import datetime
from uuid import UUID

from pydantic import EmailStr
from sqlmodel import SQLModel


class CounselorStudentBase(SQLModel):
    counselor_id: UUID
    student_id: UUID


class CounselorStudentCreate(CounselorStudentBase):
    pass


class CounselorStudentUpdate(SQLModel):
    counselor_id: UUID | None = None


class UserRead(SQLModel):
    id: UUID
    email: EmailStr
    first_name: str | None
    last_name: str | None


class CounselorStudentRead(SQLModel):
    id: UUID
    counselor_id: UUID
    student_id: UUID
    created_at: datetime
    updated_at: datetime


class CounselorStudentResponse(SQLModel):
    id: UUID
    created_at: datetime
    updated_at: datetime
    counselor: UserRead | None
    student: UserRead | None


class CounselorStudentWithCount(SQLModel):
    total: int
    data: list[CounselorStudentResponse]


class AssignedStudentInfo(SQLModel):
    id: UUID
    first_name: str
    last_name: str
    email: EmailStr
