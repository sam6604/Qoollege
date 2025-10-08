import uuid
from datetime import datetime
from enum import Enum
from uuid import UUID

from sqlmodel import Field, Relationship, SQLModel, UniqueConstraint


class PricingRule(SQLModel, table=True):
    __tablename__ = "pricing_rules"
    __table_args__ = (
        UniqueConstraint(
            "university_id", "designation", name="uq_university_designation"
        ),
    )

    id: UUID = Field(
        default_factory=uuid.uuid4, primary_key=True, nullable=False, index=True
    )
    university_id: UUID = Field(foreign_key="universities.id", nullable=False)
    designation: str | None = Field(
        default=None, max_length=50
    )  # Null = default pricing
    cost_per_credit_in_state: float = Field(nullable=False)
    cost_per_credit_out_of_state: float = Field(nullable=False)

    # relationships
    university: "University" = Relationship(back_populates="pricing_rules")


class FlatFeePricingRule(SQLModel, table=True):
    __tablename__ = "flat_fee_pricing_rules"
    __table_args__ = (
        UniqueConstraint(
            "university_id", "designation", name="uq_university_designation_flat"
        ),
    )

    id: UUID = Field(
        default_factory=uuid.uuid4, primary_key=True, nullable=False, index=True
    )
    university_id: UUID = Field(
        foreign_key="universities.id", nullable=False, ondelete="CASCADE"
    )
    designation: str | None = Field(
        default=None, max_length=50
    )  # Null = default pricing for flat fees
    flat_fee_in_state: float = Field(nullable=False)
    flat_fee_out_of_state: float = Field(nullable=False)

    # Timestamps
    created_at: datetime = Field(default_factory=lambda: datetime.now())
    updated_at: datetime | None = Field(
        default=None, sa_column_kwargs={"onupdate": datetime.now}
    )

    # relationships
    university: "University" = Relationship(
        back_populates="flat_fee_pricing_rules",
        sa_relationship_kwargs={
            "primaryjoin": "FlatFeePricingRule.university_id == University.id"
        }
    )


class DesignationType(str, Enum):
    UNDERGRADUATE_CERTIFICATE = "UNDERGRADUATE_CERTIFICATE"
    ASSOCIATES = "ASSOCIATES"
    BACHELORS = "BACHELORS"
    POST_BACCALAUREATE_CERTIFICATE = "POST_BACCALAUREATE_CERTIFICATE"
    MASTERS = "MASTERS"
    DOCTORAL = "DOCTORAL"
    FIRST_PROFESSIONAL = "FIRST_PROFESSIONAL"
    GRADUATE_PROFESSIONAL_CERTIFICATE = "GRADUATE_PROFESSIONAL_CERTIFICATE"
