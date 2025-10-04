import uuid

from fastapi import APIRouter, HTTPException, Body
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.constants.user_role import UserRole
from app.models.interest import Interest, InterestCreate, InterestUpdate
from app.models.user import Message

router = APIRouter(prefix="/interests", tags=["Interests"])


@router.get("/", response_model=list[Interest])
def get_all_interests(session: SessionDep):
    """
    Get all available interests.
    """
    return session.exec(select(Interest)).all()


@router.post("/", response_model=Interest)
def create_interest(interest_in: InterestCreate, session: SessionDep):
    """
    Add a new interest option.
    """
    existing_interest = session.exec(
        select(Interest).where(Interest.name == interest_in.name)
    ).first()
    if existing_interest:
        raise HTTPException(status_code=400, detail="Interest already exists")

    interest = Interest(name=interest_in.name)
    session.add(interest)
    session.commit()
    session.refresh(interest)
    return interest


@router.put("/{id}", response_model=Interest)
def update_interest(
    id: uuid.UUID,
    interest_update: InterestUpdate,
    session: SessionDep,
    current_user: CurrentUser,
) -> Interest:
    """
    Update an interest.
    """
    if UserRole.SUPERUSER not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=400, detail="Not enough permissions")

    interest = session.get(Interest, id)
    if not interest:
        raise HTTPException(status_code=404, detail="Interest not found")

    # Check if another interest with the same name already exists
    existing_interest = session.exec(
        select(Interest).where(Interest.name == interest_update.name, Interest.id != id)
    ).first()
    if existing_interest:
        raise HTTPException(status_code=400, detail="Interest with this name already exists")

    interest.name = interest_update.name
    session.add(interest)
    session.commit()
    session.refresh(interest)
    return interest


@router.delete("/{id}")
def delete_interest(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
) -> Message:
    """
    Delete an interest.
    """
    interest = session.get(Interest, id)
    if not interest:
        raise HTTPException(status_code=404, detail="Interest not found")
    if UserRole.SUPERUSER not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=400, detail="Not enough permissions")
    session.delete(interest)
    session.commit()
    return {"message": "Interest deleted successfully"}
