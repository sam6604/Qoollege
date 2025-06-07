from datetime import date
from typing import Optional
import uuid

# from pydantic import EmailStr
from sqlmodel import Field, Relationship
from app.models.user import User
from app.models.highschool import HighSchool
from app.models import SQLModel

#Education model
# Shared properties
class EducationBase(SQLModel):
    graduation_year: Optional[int] = Field(default=None) # Graduation year optional before was not
    cgpa: Optional[float] = Field(default=None)  # CGPA (nullable)
    sat: Optional[float] = Field(default=None)  # SAT score range (nullable)
    act: Optional[float] = Field(default=None)  # ACT score range (nullable)
    currently_studying: bool = Field(default=False)  # Checkbox for currently studying
    highschool_id: uuid.UUID | None = Field(default=None)  # Foreign key to highschool table


# Properties to receive on item creation
class EducationCreate(EducationBase):
    pass


# Properties to receive on item update
class EducationUpdate(EducationBase):
    pass



# Database model, database table inferred from class name
class Education(EducationBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    # title: str = Field(max_length=255)
    owner_id: uuid.UUID = Field(
        foreign_key="user.id", nullable=False, ondelete="CASCADE"
    )
    highschool_id: uuid.UUID = Field(foreign_key="highschool.id")
    # Relationship
    highschool: HighSchool = Relationship(back_populates="educations")
    owner: User | None = Relationship(back_populates="educations")


# Properties to return via API, id is always required
class EducationPublic(EducationBase):
    id: uuid.UUID
    owner_id: uuid.UUID
    highschool : HighSchool | None


class EducationsPublic(SQLModel):
    data: list[EducationPublic]
    count: int

