from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.deps import get_current_user, get_db
from app.constants.user_role import UserRole
from app.models.pricing_rules import DesignationType, PricingRule
from app.models.university import University
from app.models.user import User
from app.schemas.pricing_rules import (
    PricingRuleCreate,
    PricingRuleCreateWithDesignation,
    PricingRuleList,
    PricingRuleRead,
    PricingRuleUpdate,
)

router = APIRouter(prefix="/pricing_rules", tags=["Pricing Rules"])


@router.post("/default")
def create_default_pricing(
    # university_id: UUID
    data: PricingRuleCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Create a default pricing rule for a university.
    This is used when no specific degree type pricing is defined.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    university_id = data.university_id
    # 🔒 Check if university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    # ❌ Avoid duplicate default pricing rule
    existing_rule = session.exec(
        select(PricingRule).where(
            PricingRule.university_id == university_id,
            PricingRule.designation == None,  # None indicates default pricing rule
        )
    ).first()

    if existing_rule:
        raise HTTPException(
            status_code=400,
            detail="Default pricing rule already exists for this university.",
        )

    # ✅ Create new pricing rule
    new_rule = PricingRule(
        university_id=university_id,
        designation=None,
        cost_per_credit_in_state=data.cost_per_credit_in_state,
        cost_per_credit_out_of_state=data.cost_per_credit_out_of_state,
    )

    session.add(new_rule)
    session.commit()
    session.refresh(new_rule)

    return PricingRuleRead.model_validate(new_rule)


@router.put("/default")
def update_default_pricing(
    university_id: UUID,
    data: PricingRuleUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Update the default pricing rule for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    # Check if university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    existing_rule: PricingRule | None = session.exec(
        select(PricingRule).where(
            PricingRule.university_id == university_id, PricingRule.designation == None
        )
    ).first()

    if not existing_rule:
        raise HTTPException(
            status_code=404,
            detail="Default pricing rule not found for this university.",
        )

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(existing_rule, key, value)

    session.commit()
    session.refresh(existing_rule)

    return PricingRuleRead.model_validate(existing_rule)


@router.get("/default")
def get_default_pricing(
    university_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Get the default pricing rule for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    # Check if university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    rule = session.exec(
        select(PricingRule).where(
            PricingRule.university_id == university_id, PricingRule.designation == None
        )
    ).first()

    if not rule:
        raise HTTPException(
            status_code=404,
            detail="Default pricing rule not found for this university.",
        )

    return PricingRuleRead.model_validate(rule)


@router.post("/overrides")
def create_override(
    # university_id: UUID,
    data: PricingRuleCreateWithDesignation,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Create a degree-specific pricing override for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    university_id = data.university_id
    if not data.designation:
        raise HTTPException(status_code=422, detail="Designation is required.")

    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    # Validate designation
    valid_designations = {e.value for e in DesignationType}
    if data.designation not in valid_designations:
        raise HTTPException(
            status_code=400, detail=f"Invalid designation: {data.designation}"
        )

    existing_rule = session.exec(
        select(PricingRule).where(
            PricingRule.university_id == university_id,
            PricingRule.designation == data.designation,
        )
    ).first()

    if existing_rule:
        raise HTTPException(
            status_code=400, detail="Pricing rule for this degree type already exists."
        )

    new_rule = PricingRule(
        university_id=university_id,
        designation=data.designation,
        cost_per_credit_in_state=data.cost_per_credit_in_state,
        cost_per_credit_out_of_state=data.cost_per_credit_out_of_state,
    )

    session.add(new_rule)
    session.commit()
    session.refresh(new_rule)

    return PricingRuleRead.model_validate(new_rule)


@router.get("/overrides")
def get_overrides(
    university_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Get all degree-specific pricing overrides for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    # Check if university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    rules = session.exec(
        select(PricingRule).where(
            PricingRule.university_id == university_id, PricingRule.designation != None
        )
    ).all()

    return PricingRuleList(
        results=[PricingRuleRead.model_validate(rule) for rule in rules],
        total=len(rules),
    )


@router.put("/overrides/{designation}")
def update_override(
    university_id: UUID,
    designation: str,
    data: PricingRuleUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Update a degree-specific pricing rule for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    # Validate designation string
    valid_designations = {e.value for e in DesignationType}
    if designation not in valid_designations:
        raise HTTPException(
            status_code=400, detail=f"Invalid designation: {designation}"
        )

    existing_rule: PricingRule | None = session.exec(
        select(PricingRule).where(
            PricingRule.university_id == university_id,
            PricingRule.designation == designation,
        )
    ).first()

    # Check if the university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    if not existing_rule:
        raise HTTPException(
            status_code=404, detail="Pricing rule for this degree type not found."
        )

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(existing_rule, key, value)

    session.commit()
    session.refresh(existing_rule)

    return PricingRuleRead.model_validate(existing_rule)


@router.delete("/overrides/{designation}")
def delete_override(
    university_id: UUID,
    designation: str,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Delete a degree-specific pricing override for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    existing_rule = session.exec(
        select(PricingRule).where(
            PricingRule.university_id == university_id,
            PricingRule.designation == designation,
        )
    ).first()
    # Check if the university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    if not existing_rule:
        raise HTTPException(
            status_code=404, detail="Pricing rule for this degree type not found."
        )

    session.delete(existing_rule)
    session.commit()

    return {"detail": "Pricing rule deleted successfully."}
