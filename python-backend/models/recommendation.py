from typing import Dict, List, Optional
from pydantic import BaseModel
from datetime import datetime
import uuid
from sqlmodel import Field, Relationship
from app.models.user import User
from app.models import SQLModel
from sqlalchemy import Column
from sqlalchemy.dialects.postgresql import JSONB
from pydantic import ConfigDict



class Recommendation(SQLModel, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    status: str = Field(default="active", index=True)

    # Relationship to User
    user: User | None = Relationship(back_populates="recommendations")


    # Relationship to RecommendedUniversity
    recommended_universities: list["RecommendedUniversity"] = Relationship(back_populates="recommendation")

class RecommendedUniversity(SQLModel, table=True):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    recommendation_id: uuid.UUID = Field(foreign_key="recommendation.id")
    university_id: uuid.UUID = Field()
    user_score: float = Field(ge=0, le=100)
    min_score: Optional[float] = None
    max_score: Optional[float] = None
    acceptance_rate: Optional[float] = None
    classification: Optional[str] = None
    zone: Optional[str] = None
    extra_data: Optional[Dict[str, any]] = Field(
        default=None,
        sa_column=Column(JSONB)  # or Column(JSON) if you prefer
    )

    # Relationship to Recommendation
    recommendation: Recommendation | None = Relationship(back_populates="recommended_universities")


class RecommendationRequest(BaseModel):
    user_id: uuid.UUID
    preferences: Dict[str, str]
    university_ids: List[uuid.UUID]

class UniversityRecommendationRequest(BaseModel):
    student_id: uuid.UUID
    criteria: Dict[str, str]


class RecommendationResponse(BaseModel):
    status: str
    universities: List[RecommendedUniversity]
