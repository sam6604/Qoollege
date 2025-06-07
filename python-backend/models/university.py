from datetime import datetime
from typing import List, Optional
import uuid
from app.models.user import User
from pydantic import BaseModel
from app.models import SQLModel
from sqlmodel import Field, Relationship, Column, JSON



# Pydantic models
class ProgramSchema(BaseModel):
    title: str
    designation: str
    level: int
    duration: Optional[str] = None
    credits: Optional[int] = None


class AthleticsSchema(BaseModel):
    title: str
    gender: str
    division: str
    div_num: int

class ExtracurricularSchema(BaseModel):
    title: str
    type: str

class UniversitySchema(BaseModel):
    id: str
    s_card_id: int
    name: str
    description: str
    version: str
    website: str
    
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    
    logo_url: Optional[str] = None
    banner_image_url: Optional[str] = None
    
    latitude: float
    longitude: float
    address: str
    city: str
    state: str
    region: str
    division: str 
      
    ownership: str
    tuition_in_state: Optional[int] = None
    tuition_out_of_state: Optional[int] = None
    common_app_url: Optional[str] = None
    institution_url: Optional[str] = None
    admission_rate: Optional[float] = None
    graduation_rate: Optional[float] = None
    
    early_action_deadline: Optional[str] = None
    regular_deadline: Optional[str] = None
    transfer_deadline: Optional[str] = None
    
    sat_optional: bool = True
    sat_min: Optional[int] = None
    sat_max: Optional[int] = None
    sat_avg: Optional[int] = None
    sat_perc25: Optional[int] = None
    sat_perc50: Optional[int] = None
    sat_perc75: Optional[int] = None
    act_min: Optional[int] = None
    act_max: Optional[int] = None
    act_avg: Optional[int] = None
    act_perc25: Optional[int] = None
    act_perc50: Optional[int] = None
    act_perc75: Optional[int] = None
    cgpa_min: Optional[float] = None
    cgpa_max: Optional[float] = None
    cgpa_avg: Optional[float] = None
    cgpa_perc25: Optional[float] = None
    cgpa_perc50: Optional[float] = None
    cgpa_perc75: Optional[float] = None
    weighted_CGPA_min: Optional[float] = None
    weighted_CGPA_max: Optional[float] = None
    weighted_CGPA_avg: Optional[float] = None
    weighted_CGPA_perc25: Optional[float] = None
    weighted_CGPA_perc50: Optional[float] = None
    weighted_CGPA_perc75: Optional[float] = None
    
    status: str = 'DRAFT'
    created_by: str
    updated_by: Optional[str] = None
    
    created_at: datetime = datetime.now()
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

class ProgramCreate(ProgramSchema):
    cost_per_credit_in_state: Optional[float] = None
    cost_per_credit_out_of_state: Optional[float] = None


class CostPerCredit(BaseModel):
    in_state: Optional[float] = None
    out_of_state: Optional[float] = None

class ProgramUpdate(BaseModel):
    id: Optional[str] = None
    title: str
    designation: str
    level: int
    duration: Optional[str] = None
    credits: Optional[int] = None

class UniversityCreate(UniversitySchema):
    programs: List[ProgramCreate] = []
    athletics: List[AthleticsSchema] = []
    extracurriculars: List[ExtracurricularSchema] = []

class UniversityUpdate(BaseModel):
    id: str
    s_card_id: int
    name: str
    description: str
    version: str
    website: str
    
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    
    logo_url: Optional[str] = None
    banner_image_url: Optional[str] = None
    
    latitude: float
    longitude: float
    address: str
    city: str
    state: str
    region: str
    division: str 
      
    ownership: str
    tuition_in_state: Optional[int] = None
    tuition_out_of_state: Optional[int] = None
    common_app_url: Optional[str] = None
    institution_url: Optional[str] = None
    admission_rate: Optional[float] = None
    graduation_rate: Optional[float] = None
    
    early_action_deadline: Optional[str] = None
    regular_deadline: Optional[str] = None
    transfer_deadline: Optional[str] = None
    
    sat_optional: bool = True
    sat_min: Optional[int] = None
    sat_max: Optional[int] = None
    sat_avg: Optional[int] = None
    sat_perc25: Optional[int] = None
    sat_perc50: Optional[int] = None
    sat_perc75: Optional[int] = None
    act_min: Optional[int] = None
    act_max: Optional[int] = None
    act_avg: Optional[int] = None
    act_perc25: Optional[int] = None
    act_perc50: Optional[int] = None
    act_perc75: Optional[int] = None
    cgpa_min: Optional[float] = None
    cgpa_max: Optional[float] = None
    cgpa_avg: Optional[float] = None
    cgpa_perc25: Optional[float] = None
    cgpa_perc50: Optional[float] = None
    cgpa_perc75: Optional[float] = None
    weighted_CGPA_min: Optional[float] = None
    weighted_CGPA_max: Optional[float] = None
    weighted_CGPA_avg: Optional[float] = None
    weighted_CGPA_perc25: Optional[float] = None
    weighted_CGPA_perc50: Optional[float] = None
    weighted_CGPA_perc75: Optional[float] = None
    
    cost_per_credit_in_state: Optional[float] = None
    cost_per_credit_out_of_state: Optional[float] = None
    
    status: str = 'DRAFT'
    created_at: datetime = datetime.now()
    updated_at: Optional[datetime] = None
    
    programs: List[ProgramUpdate] = []
    athletics: List[AthleticsSchema] = []
    extracurriculars: List[ExtracurricularSchema] = []

    class Config:
        from_attributes = True


class UniversityResponse(UniversitySchema):
    programs: List[ProgramSchema] = []
    athletics: List[AthleticsSchema] = []
    extracurriculars: List[ExtracurricularSchema] = []

class ProgramResponse(ProgramSchema):
    id: uuid.UUID
    university_id: uuid.UUID

    class Config:
        from_attributes = True

class AthleticsResponse(AthleticsSchema):
    id: uuid.UUID
    university_id: uuid.UUID

    class Config:
        from_attributes = True

class ExtracurricularResponse(ExtracurricularSchema):
    id: uuid.UUID
    university_id: uuid.UUID

    class Config:
        from_attributes = True 

class University(SQLModel, table=True):
    __tablename__ = "universities"

    id:uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    s_card_id: int = Field(unique=True)
    name: str = Field(index=True)
    description: str = Field(nullable=True)
    version: str = Field(nullable=True)
    website: str = Field(nullable=True)
    
    # Contact information
    contact_phone: str = Field(nullable=True)
    contact_email: str = Field(nullable=True)
    
    # Media
    logo_url: str = Field(nullable=True)
    banner_image_url: str = Field(nullable=True)
    
    # Location
    latitude: float = Field(nullable=True)
    longitude: float = Field(nullable=True)
    address: str = Field(nullable=True)
    city: str = Field(nullable=True)
    state: str = Field(nullable=True)
    region: str = Field(nullable=True)
    division: str = Field(nullable=True)
    
    # Academics
    ownership: str = Field(nullable=True)
    tuition_in_state: int = Field(nullable=True)
    tuition_out_of_state: int = Field(nullable=True)
    cost_per_credit_in_state: Optional[float] = Field(default=None, nullable=True)
    cost_per_credit_out_of_state: Optional[float] = Field(default=None, nullable=True)
    common_app_url: str = Field(nullable=True)
    institution_url: str = Field(nullable=True)
    admission_rate: float = Field(nullable=True)
    graduation_rate: float = Field(nullable=True)
    
    # Deadlines
    early_action_deadline: str = Field(nullable=True)
    regular_deadline: str = Field(nullable=True)
    transfer_deadline: str = Field(nullable=True)
    
    # Admissions
    sat_optional: bool = Field(default=True)
    sat_min: int = Field(nullable=True)
    sat_max: int = Field(nullable=True)
    sat_avg: int = Field(nullable=True)
    sat_perc25: int = Field(nullable=True)
    sat_perc50: int = Field(nullable=True)
    sat_perc75: int = Field(nullable=True)
    
    act_min: int = Field(nullable=True)
    act_max: int = Field(nullable=True)
    act_avg: int = Field(nullable=True)
    act_perc25: int = Field(nullable=True)
    act_perc50: int = Field(nullable=True)
    act_perc75: int = Field(nullable=True)
    
    cgpa_min: float = Field(nullable=True)
    cgpa_max: float = Field(nullable=True)
    cgpa_avg: float = Field(nullable=True)
    cgpa_perc25: float = Field(nullable=True)
    cgpa_perc50: float = Field(nullable=True)
    cgpa_perc75: float = Field(nullable=True)
    
    weighted_CGPA_min: float = Field(nullable=True)
    weighted_CGPA_max: float = Field(nullable=True)
    weighted_CGPA_avg: float = Field(nullable=True)
    weighted_CGPA_perc25: float = Field(nullable=True)
    weighted_CGPA_perc50: float = Field(nullable=True)
    weighted_CGPA_perc75: float = Field(nullable=True)
    
    created_by: uuid.UUID = Field(foreign_key="user.id", ondelete="CASCADE")
    updated_by: Optional[uuid.UUID] = Field(default=None, nullable=True, foreign_key="user.id", ondelete="CASCADE")

    assigned_to: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id", ondelete="CASCADE")
    approved_by: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id", ondelete="CASCADE")
    approved_at: Optional[datetime] = Field(default=None)      

    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now())
    updated_at: Optional[datetime] = Field(default=None, sa_column_kwargs={"onupdate": datetime.now})

    status: str = Field(default="DRAFT", sa_column_kwargs={"server_default": "DRAFT"})
    university_logs: List["UniversityLog"] = Relationship(back_populates="university", cascade_delete=True)
    programs: List["Program"] = Relationship(back_populates="university", cascade_delete=True)
    athletics: List["Athletics"] = Relationship(back_populates="university", cascade_delete=True)
    extracurriculars: List["Extracurricular"] = Relationship(back_populates="university", cascade_delete=True)
    sources: List["Source"] = Relationship(back_populates="university", cascade_delete=True)

    created_by_user: User = Relationship(back_populates="universities_created", sa_relationship_kwargs={"primaryjoin": "University.created_by == User.id", "lazy": "joined"})
    updated_by_user: User = Relationship(back_populates="universities_updated",  sa_relationship_kwargs={"primaryjoin": "University.updated_by == User.id", "lazy": "joined"})

    assigned_to_user: User = Relationship(back_populates="assigned_universities", sa_relationship_kwargs={"primaryjoin": "University.assigned_to == User.id", "lazy": "joined"})
    approved_by_user: User = Relationship(back_populates="approved_universities", sa_relationship_kwargs={"primaryjoin": "University.approved_by == User.id", "lazy": "joined"})

    tasks: List["Task"] = Relationship(back_populates="universities")
    # Properties to return via API, id is always required

class Program(SQLModel, table=True):
    __tablename__ = "programs"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    university_id: uuid.UUID = Field(foreign_key="universities.id", nullable=False, ondelete="CASCADE")
    title: str = Field()
    designation: str = Field()
    level: int = Field()
    duration: str = Field(nullable=True)
    credits: int = Field(nullable=True)
    cost_per_credit_in_state: float = Field(nullable=True) #update to float
    cost_per_credit_out_of_state: float = Field(nullable=True) #update to float
    
    university: University = Relationship(back_populates="programs")

class Athletics(SQLModel, table=True):
    __tablename__ = "athletics"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    university_id: uuid.UUID = Field(foreign_key="universities.id", nullable=False, ondelete="CASCADE")
    title: str = Field()
    gender: str = Field()
    division: str = Field()
    div_num: int = Field()
    
    university: University = Relationship(back_populates="athletics")

class Extracurricular(SQLModel, table=True):
    __tablename__ = "extracurriculars"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    university_id: uuid.UUID = Field(foreign_key="universities.id", nullable=False, ondelete="CASCADE")
    title: str = Field()
    type: str = Field()
    
    university: University = Relationship(back_populates="extracurriculars")

class UniversityLog(SQLModel, table=True):
    __tablename__ = "university_logs"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    university_id: uuid.UUID = Field(foreign_key="universities.id", nullable=False, ondelete="CASCADE")
    user_id: uuid.UUID = Field(foreign_key="user.id")
    previous_data: dict | None = Field(sa_column=Column(JSON))
    new_data: dict = Field(sa_column=Column(JSON))
    action: str = Field()  # CREATE, UPDATE, APPROVE
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    university: "University" = Relationship(back_populates="university_logs")
    user: User = Relationship(back_populates="university_logs")

class Source(SQLModel, table=True):
    __tablename__ = "sources"    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    university_id: uuid.UUID = Field(foreign_key="universities.id", nullable=False, ondelete="CASCADE")
    field : str = Field()
    source: list[str]= Field(sa_column=Column(JSON))    

    university: University = Relationship(back_populates="sources")
    

