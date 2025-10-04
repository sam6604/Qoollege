import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict
from sqlalchemy import Column, JSON
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, Relationship

from app.constants.recommendation_status import RecommendationStatus
from app.models import SQLModel
from app.models.user import User


class Recommendation(SQLModel, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    status: str = Field(default=RecommendationStatus.NEW, index=True)

    # Relationship to User
    user: User | None = Relationship(back_populates="recommendations")

    # Relationship to RecommendedUniversity
    recommended_universities: list["RecommendedUniversity"] = Relationship(
        back_populates="recommendation"
    )


class RecommendedUniversity(SQLModel, table=True):
    model_config = ConfigDict(arbitrary_types_allowed=True)

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    recommendation_id: uuid.UUID = Field(foreign_key="recommendation.id")
    university_id: uuid.UUID = Field()
    user_score: float = Field(ge=0, le=100)
    min_score: float | None = None
    max_score: float | None = None
    acceptance_rate: float | None = None
    classification: str | None = None
    zone: str | None = None
    extra_data: dict[str, Any] | None = Field(
        default=None,
        sa_column=Column(JSON().with_variant(JSONB, "postgresql")),
    )

    # Relationship to Recommendation
    recommendation: Recommendation | None = Relationship(
        back_populates="recommended_universities"
    )


class RecommendationRequest(BaseModel):
    user_id: uuid.UUID
    preferences: dict[str, str]
    university_ids: list[uuid.UUID]


class UniversityRecommendationRequest(BaseModel):
    student_id: uuid.UUID
    criteria: dict[str, str]


class RecommendationResponse(BaseModel):
    status: str
    universities: list[RecommendedUniversity]
