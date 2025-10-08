from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlmodel import Session, select

from app.api.deps import get_current_user, get_db
from app.constants.user_role import UserRole
from app.models.pricing_rules import DesignationType, FlatFeePricingRule
from app.models.university import University
from app.models.user import User
from app.schemas.flat_fee_pricing_rules import (
    FlatFeePricingRuleCreate,
    FlatFeePricingRuleCreateWithDesignation,
    FlatFeePricingRuleList,
    FlatFeePricingRuleRead,
    FlatFeePricingRuleUpdate,
)

router = APIRouter(prefix="/flat_fee_pricing_rules", tags=["Flat Fee Pricing Rules"])


@router.post("/default")
def create_default_flat_fee_pricing(
    data: FlatFeePricingRuleCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Create a default flat fee pricing rule for a university.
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
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == None,  # None indicates default pricing rule
        )
    ).first()

    if existing_rule:
        raise HTTPException(
            status_code=400,
            detail="Default flat fee pricing rule already exists for this university.",
        )

    # ✅ Create new pricing rule
    new_rule = FlatFeePricingRule(
        university_id=university_id,
        designation=None,
        flat_fee_in_state=data.flat_fee_in_state,
        flat_fee_out_of_state=data.flat_fee_out_of_state,
    )

    session.add(new_rule)
    session.commit()
    session.refresh(new_rule)

    return FlatFeePricingRuleRead.model_validate(new_rule)


@router.put("/default")
def update_default_flat_fee_pricing(
    university_id: UUID,
    data: FlatFeePricingRuleUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Update the default flat fee pricing rule for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    # Check if university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    existing_rule: FlatFeePricingRule | None = session.exec(
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == None
        )
    ).first()

    if not existing_rule:
        raise HTTPException(
            status_code=404,
            detail="Default flat fee pricing rule not found for this university.",
        )

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(existing_rule, key, value)

    session.commit()
    session.refresh(existing_rule)

    return FlatFeePricingRuleRead.model_validate(existing_rule)


@router.get("/default")
def get_default_flat_fee_pricing(
    university_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Get the default flat fee pricing rule for a university.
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
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == None
        )
    ).first()

    if not rule:
        raise HTTPException(
            status_code=404,
            detail="Default flat fee pricing rule not found for this university.",
        )

    return FlatFeePricingRuleRead.model_validate(rule)


@router.post("/overrides")
def create_flat_fee_override(
    data: FlatFeePricingRuleCreateWithDesignation,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Create a degree-specific flat fee pricing override for a university.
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
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == data.designation,
        )
    ).first()

    if existing_rule:
        raise HTTPException(
            status_code=400, detail="Flat fee pricing rule for this degree type already exists."
        )

    new_rule = FlatFeePricingRule(
        university_id=university_id,
        designation=data.designation,
        flat_fee_in_state=data.flat_fee_in_state,
        flat_fee_out_of_state=data.flat_fee_out_of_state,
    )

    session.add(new_rule)
    session.commit()
    session.refresh(new_rule)

    return FlatFeePricingRuleRead.model_validate(new_rule)


@router.get("/overrides")
def get_flat_fee_overrides(
    university_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Get all degree-specific flat fee pricing overrides for a university.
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
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation != None
        )
    ).all()

    return FlatFeePricingRuleList(
        results=[FlatFeePricingRuleRead.model_validate(rule) for rule in rules],
        total=len(rules),
    )


@router.put("/overrides/{designation}")
def update_flat_fee_override(
    university_id: UUID,
    designation: str,
    data: FlatFeePricingRuleUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Update a degree-specific flat fee pricing rule for a university.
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

    existing_rule: FlatFeePricingRule | None = session.exec(
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == designation,
        )
    ).first()

    # Check if the university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    if not existing_rule:
        raise HTTPException(
            status_code=404, detail="Flat fee pricing rule for this degree type not found."
        )

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(existing_rule, key, value)

    session.commit()
    session.refresh(existing_rule)

    return FlatFeePricingRuleRead.model_validate(existing_rule)



@router.put("/default/upsert")
async def upsert_default_flat_fee_pricing(
    request: Request,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Create or update a default flat fee pricing rule for a university (upsert operation).
    If a default rule exists, it will be updated; otherwise, a new one will be created.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    # Manual JSON parsing to work around FastAPI auto-parsing issue
    import json
    try:
        body = await request.body()
        parsed_data = json.loads(body.decode())
        data = FlatFeePricingRuleCreate(**parsed_data)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Invalid request body: {str(e)}")

    university_id = data.university_id
    # Check if university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    # Check if default pricing rule exists
    existing_rule = session.exec(
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == None,  # None indicates default pricing rule
        )
    ).first()

    if existing_rule:
        # Update existing rule
        existing_rule.flat_fee_in_state = data.flat_fee_in_state
        existing_rule.flat_fee_out_of_state = data.flat_fee_out_of_state
        session.commit()
        session.refresh(existing_rule)
        return FlatFeePricingRuleRead.model_validate(existing_rule)
    else:
        # Create new rule
        new_rule = FlatFeePricingRule(
            university_id=university_id,
            designation=None,
            flat_fee_in_state=data.flat_fee_in_state,
            flat_fee_out_of_state=data.flat_fee_out_of_state,
        )
        session.add(new_rule)
        session.commit()
        session.refresh(new_rule)
        return FlatFeePricingRuleRead.model_validate(new_rule)


@router.put("/overrides/{designation}/upsert")
async def upsert_flat_fee_override(
    university_id: UUID,
    designation: str,
    request: Request,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Create or update a degree-specific flat fee pricing override (upsert operation).
    If an override exists for the designation, it will be updated; otherwise, a new one will be created.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    # Manual JSON parsing to work around FastAPI auto-parsing issue
    import json
    try:
        body = await request.body()
        parsed_data = json.loads(body.decode())
        data = FlatFeePricingRuleUpdate(**parsed_data)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Invalid request body: {str(e)}")

    # Check if university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    # Validate designation
    valid_designations = {e.value for e in DesignationType}
    if designation not in valid_designations:
        raise HTTPException(
            status_code=400, detail=f"Invalid designation: {designation}"
        )

    # Check if override exists
    existing_rule = session.exec(
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == designation,
        )
    ).first()

    if existing_rule:
        # Update existing rule
        update_data = data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(existing_rule, key, value)
        session.commit()
        session.refresh(existing_rule)
        return FlatFeePricingRuleRead.model_validate(existing_rule)
    else:
        # Create new rule - validate that required fields are provided
        if data.flat_fee_in_state is None or data.flat_fee_out_of_state is None:
            raise HTTPException(
                status_code=422,
                detail="Both flat_fee_in_state and flat_fee_out_of_state are required when creating a new override"
            )

        new_rule = FlatFeePricingRule(
            university_id=university_id,
            designation=designation,
            flat_fee_in_state=data.flat_fee_in_state,
            flat_fee_out_of_state=data.flat_fee_out_of_state,
        )
        session.add(new_rule)
        session.commit()
        session.refresh(new_rule)
        return FlatFeePricingRuleRead.model_validate(new_rule)


@router.delete("/overrides/{designation}")
def delete_flat_fee_override(
    university_id: UUID,
    designation: str,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Delete a degree-specific flat fee pricing override for a university.
    """

    if not any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        raise HTTPException(status_code=403, detail="Not authenticated")

    existing_rule = session.exec(
        select(FlatFeePricingRule).where(
            FlatFeePricingRule.university_id == university_id,
            FlatFeePricingRule.designation == designation,
        )
    ).first()

    # Check if the university exists
    university = session.get(University, university_id)
    if not university:
        raise HTTPException(status_code=404, detail="University not found")

    if not existing_rule:
        raise HTTPException(
            status_code=404, detail="Flat fee pricing rule for this degree type not found."
        )

    session.delete(existing_rule)
    session.commit()

    return {"detail": "Flat fee pricing rule deleted successfully."}