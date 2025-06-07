from datetime import datetime
from typing import Optional
from uuid import UUID

from sqlmodel import SQLModel


class CounselorStudentBase(SQLModel):
    counselor_id: UUID
    student_id: UUID

class CounselorStudentCreate(CounselorStudentBase):
    pass

class CounselorStudentUpdate(SQLModel):
    counselor_id: Optional[UUID] = None

class CounselorStudentRead(CounselorStudentBase):
    id: UUID
    created_at: datetime
    updated_at: datetime
