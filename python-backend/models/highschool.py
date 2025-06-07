import uuid
from datetime import datetime
from pydantic import BaseModel
from sqlmodel import Field, Relationship
from app.models import SQLModel

# name, city, state, type, website

class HighSchoolBase(SQLModel):
    name: str
    city: str | None = Field(default=None, max_length=150)
    state: str | None = Field(default=None, max_length=150)
    type: str | None = Field(default=None, max_length=150)
    website: str | None = Field(default=None, max_length=150)

class HighSchool(HighSchoolBase, table=True):
    __tablename__ = "highschool"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str | None = Field(default=None, max_length=150)
    city: str | None = Field(default=None, max_length=150)
    state: str | None = Field(default=None, max_length=150)
    type: str | None = Field(default=None, max_length=150)
    website: str | None = Field(default=None, max_length=150)
    educations: list["Education"] = Relationship(back_populates="highschool")
    
class HighSchoolCreate(HighSchoolBase):
    pass    

class HighSchoolPublic(HighSchoolBase):
    id: uuid.UUID
    
