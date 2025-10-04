from uuid import UUID

from pydantic import BaseModel, Field

from app.models.pricing_rules import DesignationType


class FlatFeePricingRuleCreate(BaseModel):
    """Create flat fee pricing rule"""

    university_id: UUID
    flat_fee_in_state: float = Field(..., ge=0)
    flat_fee_out_of_state: float = Field(..., ge=0)


class FlatFeePricingRuleCreateWithDesignation(FlatFeePricingRuleCreate):
    designation: DesignationType


class FlatFeePricingRuleUpdate(BaseModel):
    """Update flat fee pricing rule"""

    flat_fee_in_state: float | None = Field(None, ge=0)
    flat_fee_out_of_state: float | None = Field(None, ge=0)


class FlatFeePricingRuleRead(BaseModel):
    id: UUID
    university_id: UUID
    designation: DesignationType | None
    flat_fee_in_state: float
    flat_fee_out_of_state: float

    class Config:
        from_attributes = True


class FlatFeePricingRuleList(BaseModel):
    results: list[FlatFeePricingRuleRead]
    total: int