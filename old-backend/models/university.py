from typing import List, Optional, Literal, TYPE_CHECKING
import uuid
from datetime import datetime
from enum import Enum

if TYPE_CHECKING:
    from app.models.piq_essay import PIQ

from app.models.pricing_rules import PricingRule, FlatFeePricingRule
from pydantic import BaseModel, Field as PydanticField, field_validator, model_validator
from sqlmodel import JSON, Column, Field, Relationship

from app.constants.university_status import UniversityStatus
from app.models import SQLModel
from app.models.counselor.task import Task
from app.models.user import User


# Enums for pricing types
class PricingType(str, Enum):
    UNKNOWN = "UNKNOWN"  # Default - pricing not yet determined
    CREDIT_BASED = "CREDIT_BASED"
    FLAT_FEE = "FLAT_FEE"


# Pydantic models
class ProgramSchema(BaseModel):
    title: str
    cip_code: float | None = None
    level: int
    duration: str | None = None
    credits: int | None = None
    pricing_type: str = PricingType.UNKNOWN.value  # Default to UNKNOWN
    flat_fee_in_state: float | None = None
    flat_fee_out_of_state: float | None = None

    @field_validator('pricing_type')
    @classmethod
    def validate_pricing_type(cls, v):
        if v is not None:
            valid_types = [PricingType.UNKNOWN.value, PricingType.CREDIT_BASED.value, PricingType.FLAT_FEE.value]
            if v not in valid_types:
                raise ValueError(f"pricing_type must be one of {', '.join(valid_types)}")
        return v

    @model_validator(mode='after')
    def validate_flat_fee_requirements(self):
        # Note: flat_fee_in_state and flat_fee_out_of_state are optional for FLAT_FEE programs
        # When null, they will use values from the flat fee pricing rules system
        return self


class AthleticsSchema(BaseModel):
    title: str
    gender: str
    division: str


class ExtracurricularSchema(BaseModel):
    title: str


class UniversitySchema(BaseModel):
    id: str
    s_card_id: int
    name: str
    version: str
    website: str
    school_size: int | None = None
    contact_phone: str | None = None
    contact_email: str | None = None

    logo_url: str | None = None
    banner_image_url: str | None = None

    latitude: float
    longitude: float
    address: str
    city: str
    state: str
    region: str
    division: str
    campus_setting: str | None = None
    ownership: str
    common_app_url: str | None = None
    institution_url: str | None = None
    admission_rate: float | None = PydanticField(None, ge=0, le=100, description="Admission rate percentage (0-100)")
    graduation_rate: float | None = PydanticField(None, ge=0, le=100, description="Graduation rate percentage (0-100)")

    early_action_deadline: str | None = None
    regular_deadline: str | None = None
    transfer_deadline: str | None = None

    sat_optional: bool = True
    sat_min: int | None = None
    sat_avg: int | None = None
    sat_perc25: int | None = None
    sat_perc50: int | None = None
    sat_perc75: int | None = None
    act_min: int | None = None
    act_avg: int | None = None
    act_perc25: int | None = None
    act_perc50: int | None = None
    act_perc75: int | None = None
    cgpa_min: float | None = None
    cgpa_avg: float | None = None
    cgpa_perc25: float | None = None
    cgpa_perc50: float | None = None
    cgpa_perc75: float | None = None
    is_rigor: bool = False

    status: str = UniversityStatus.DRAFT
    created_by: str
    updated_by: Optional[str] = None
    university_group: Optional[str] = None
    

    created_at: datetime = datetime.now()
    updated_at: datetime | None = None

    class Config:
        from_attributes = True



class ProgramUpdate(BaseModel):
    id: str | None = None
    title: str
    cip_code: float | None = None
    level: int
    duration: str | None = None
    credits: int | None = None
    pricing_type: str = PricingType.UNKNOWN.value  # Default to UNKNOWN
    flat_fee_in_state: float | None = None
    flat_fee_out_of_state: float | None = None

    @field_validator('pricing_type')
    @classmethod
    def validate_pricing_type(cls, v):
        if v is not None:
            valid_types = [PricingType.UNKNOWN.value, PricingType.CREDIT_BASED.value, PricingType.FLAT_FEE.value]
            if v not in valid_types:
                raise ValueError(f"pricing_type must be one of {', '.join(valid_types)}")
        return v

    @model_validator(mode='after')
    def validate_flat_fee_requirements(self):
        # Note: flat_fee_in_state and flat_fee_out_of_state are optional for FLAT_FEE programs
        # When null, they will use values from the flat fee pricing rules system
        return self


class UniversityCreate(UniversitySchema):
    programs: List[ProgramSchema] = []
    athletics: List[AthleticsSchema] = []
    extracurriculars: List[ExtracurricularSchema] = []
    university_group: Optional[str] = None


class UniversityUpdate(BaseModel):
    id: str
    s_card_id: int
    name: str
    version: str
    website: str
    school_size: int | None = None
    campus_setting: str | None = None
    # Contact information
    contact_phone: str | None = None
    contact_email: str | None = None

    logo_url: str | None = None
    banner_image_url: str | None = None

    latitude: float
    longitude: float
    address: str
    city: str
    state: str
    region: str
    division: str

    ownership: str
    common_app_url: str | None = None
    institution_url: str | None = None
    admission_rate: float | None = PydanticField(None, ge=0, le=100, description="Admission rate percentage (0-100)")
    graduation_rate: float | None = PydanticField(None, ge=0, le=100, description="Graduation rate percentage (0-100)")

    early_action_deadline: str | None = None
    regular_deadline: str | None = None
    transfer_deadline: str | None = None

    sat_optional: bool = True
    sat_min: int | None = None
    sat_avg: int | None = None
    sat_perc25: int | None = None
    sat_perc50: int | None = None
    sat_perc75: int | None = None
    act_min: int | None = None
    act_avg: int | None = None
    act_perc25: int | None = None
    act_perc50: int | None = None
    act_perc75: int | None = None
    cgpa_min: float | None = None
    cgpa_avg: float | None = None
    cgpa_perc25: float | None = None
    cgpa_perc50: float | None = None
    cgpa_perc75: float | None = None
    is_rigor: bool = False

    status: str = UniversityStatus.DRAFT
    created_at: datetime = datetime.now()
    updated_at: datetime | None = None

    programs: List[ProgramUpdate] = []
    athletics: List[AthleticsSchema] = []
    extracurriculars: List[ExtracurricularSchema] = []

    university_group: Optional[str] = None

    class Config:
        from_attributes = True


class UniversityResponse(UniversitySchema):
    programs: list[ProgramSchema] = []
    athletics: list[AthleticsSchema] = []
    extracurriculars: list[ExtracurricularSchema] = []


class ProgramResponse(BaseModel):
    id: uuid.UUID
    university_id: uuid.UUID
    title: str
    cip_code: float | None = None
    level: int
    duration: str | None = None
    credits: int | None = None
    pricing_type: str = PricingType.UNKNOWN.value  # Default to UNKNOWN
    flat_fee_in_state: float | None = None
    flat_fee_out_of_state: float | None = None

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

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    s_card_id: int = Field(unique=True)
    name: str = Field(index=True)
    version: str = Field(nullable=True)
    website: str = Field(nullable=True)
    school_size: int = Field(nullable=True)
    campus_setting: str = Field(default=None, nullable=True)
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
    sat_avg: int = Field(nullable=True)
    sat_perc25: int = Field(nullable=True)
    sat_perc50: int = Field(nullable=True)
    sat_perc75: int = Field(nullable=True)

    act_min: int = Field(nullable=True)
    act_avg: int = Field(nullable=True)
    act_perc25: int = Field(nullable=True)
    act_perc50: int = Field(nullable=True)
    act_perc75: int = Field(nullable=True)

    cgpa_min: float = Field(nullable=True)
    cgpa_avg: float = Field(nullable=True)
    cgpa_perc25: float = Field(nullable=True)
    cgpa_perc50: float = Field(nullable=True)
    cgpa_perc75: float = Field(nullable=True)

    university_group: Optional[str] = Field(default=None, nullable=True, index=True)

    ## Is_rigor
    is_rigor: bool = Field(default=False)

    created_by: uuid.UUID = Field(foreign_key="user.id", ondelete="CASCADE")
    updated_by: uuid.UUID | None = Field(
        default=None, nullable=True, foreign_key="user.id", ondelete="CASCADE"
    )

    assigned_to: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="CASCADE"
    )
    approved_by: uuid.UUID | None = Field(
        default=None, foreign_key="user.id", ondelete="CASCADE"
    )
    approved_at: datetime | None = Field(default=None)

    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now())
    updated_at: datetime | None = Field(
        default=None, sa_column_kwargs={"onupdate": datetime.now}
    )

    status: str = Field(
        default=UniversityStatus.DRAFT,
        sa_column_kwargs={"server_default": UniversityStatus.DRAFT},
    )
    programs: list["Program"] = Relationship(
        back_populates="university", cascade_delete=True
    )
    athletics: list["Athletics"] = Relationship(
        back_populates="university", cascade_delete=True
    )
    extracurriculars: list["Extracurricular"] = Relationship(
        back_populates="university", cascade_delete=True
    )
    sources: list["Source"] = Relationship(
        back_populates="university", cascade_delete=True
    )
    extra_data: list["UniversityExtraData"] = Relationship(
        back_populates="university", cascade_delete=True
    )

    created_by_user: User = Relationship(
        back_populates="universities_created",
        sa_relationship_kwargs={
            "primaryjoin": "University.created_by == User.id",
            "lazy": "joined",
        },
    )
    updated_by_user: User = Relationship(
        back_populates="universities_updated",
        sa_relationship_kwargs={
            "primaryjoin": "University.updated_by == User.id",
            "lazy": "joined",
        },
    )

    assigned_to_user: User = Relationship(
        back_populates="assigned_universities",
        sa_relationship_kwargs={
            "primaryjoin": "University.assigned_to == User.id",
            "lazy": "joined",
        },
    )
    approved_by_user: User = Relationship(
        back_populates="approved_universities",
        sa_relationship_kwargs={
            "primaryjoin": "University.approved_by == User.id",
            "lazy": "joined",
        },
    )

    tasks: list["Task"] = Relationship(
        back_populates="university",
        sa_relationship_kwargs={
            "primaryjoin": "University.id == Task.university_id",
            "lazy": "selectin",
        },
    )

    pricing_rules: list["PricingRule"] = Relationship(
        back_populates="university",
        sa_relationship_kwargs={
            "primaryjoin": "University.id == PricingRule.university_id",
            "lazy": "selectin",
        },
    )

    flat_fee_pricing_rules: list["FlatFeePricingRule"] = Relationship(
        back_populates="university",
        sa_relationship_kwargs={
            "primaryjoin": "University.id == FlatFeePricingRule.university_id",
            "lazy": "selectin",
        },
    )

    # Properties to return via API, id is always required


class Program(SQLModel, table=True):
    __tablename__ = "programs"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    university_id: uuid.UUID = Field(
        foreign_key="universities.id", nullable=False, ondelete="CASCADE"
    )
    title: str = Field()
    level: int = Field()
    cip_code: float = Field(default=None, nullable=True)
    duration: str = Field(nullable=True)
    credits: int = Field(nullable=True)

    # New pricing fields
    pricing_type: str = Field(default=PricingType.UNKNOWN.value, nullable=False, max_length=20)
    flat_fee_in_state: float | None = Field(default=None, nullable=True)
    flat_fee_out_of_state: float | None = Field(default=None, nullable=True)

    university: University = Relationship(back_populates="programs")

    # Cascade delete relationships
    piqs: list["PIQ"] = Relationship(
        back_populates="program",
        sa_relationship_kwargs={
            "primaryjoin": "Program.id == PIQ.program_id",
            "lazy": "selectin",
        },
        cascade_delete=True
    )


class Athletics(SQLModel, table=True):
    __tablename__ = "athletics"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    university_id: uuid.UUID = Field(
        foreign_key="universities.id", nullable=False, ondelete="CASCADE"
    )
    title: str = Field()
    gender: str = Field()
    division: str = Field()
    university: University = Relationship(back_populates="athletics")


class Extracurricular(SQLModel, table=True):
    __tablename__ = "extracurriculars"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    university_id: uuid.UUID = Field(
        foreign_key="universities.id", nullable=False, ondelete="CASCADE"
    )
    title: str = Field()

    university: University = Relationship(back_populates="extracurriculars")


class Source(SQLModel, table=True):
    __tablename__ = "sources"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    university_id: uuid.UUID = Field(
        foreign_key="universities.id", nullable=False, ondelete="CASCADE"
    )
    field: str = Field()
    source: list[str] = Field(sa_column=Column(JSON))

    university: University = Relationship(back_populates="sources")


class UniversityExtraData(SQLModel, table=True):
    __tablename__ = "universities_extra_data"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    university_id: uuid.UUID = Field(
        foreign_key="universities.id", nullable=False, ondelete="CASCADE", index=True
    )
    key: str = Field(nullable=False, index=True)
    value: str = Field(nullable=False)
    
    created_at: datetime = Field(default_factory=lambda: datetime.now())
    updated_at: datetime | None = Field(
        default=None, sa_column_kwargs={"onupdate": datetime.now}
    )
    
    university: University = Relationship(back_populates="extra_data")
