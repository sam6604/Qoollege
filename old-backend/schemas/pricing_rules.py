from uuid import UUID

from pydantic import BaseModel, Field

from app.models.pricing_rules import DesignationType


class PricingRuleCreate(BaseModel):
    """Defaut_pricing"""

    university_id: UUID
    cost_per_credit_in_state: float = Field(..., ge=0)
    cost_per_credit_out_of_state: float = Field(..., ge=0)


class PricingRuleCreateWithDesignation(PricingRuleCreate):
    # designation: Optional[DesignationType] = None  # None for default pricing
    designation: DesignationType


class PricingRuleUpdate(BaseModel):
    """Defaut_pricing"""

    cost_per_credit_in_state: float | None = Field(None, ge=0)
    cost_per_credit_out_of_state: float | None = Field(None, ge=0)


class PricingRuleRead(BaseModel):
    id: UUID
    university_id: UUID
    designation: DesignationType | None
    cost_per_credit_in_state: float
    cost_per_credit_out_of_state: float

    class Config:
        from_attributes = True  # Changed from orm_mode = True


class PricingRuleList(BaseModel):
    results: list[PricingRuleRead]
    total: int
