import uuid
from typing import List

from fastapi import APIRouter, HTTPException
from sqlmodel import select

# Importing dependencies for database session
from app.api.deps import CurrentUser, SessionDep

# Importing models
from app.models.interest import Interest
from app.models.user import Message


# Creating the router
router = APIRouter(prefix="/interests", tags=["interests"])


@router.get("/", response_model=List[Interest])
def get_all_interests(session: SessionDep):
    """
    Get all available interests.
    """
    return session.exec(select(Interest)).all()


@router.post("/", response_model=Interest)
def create_interest(name: str, session: SessionDep):
    """
    Add a new interest option.
    """
    existing_interest = session.exec(select(Interest).where(Interest.name == name)).first()
    if existing_interest:
        raise HTTPException(status_code=400, detail="Interest already exists")
    
    interest = Interest(name=name)
    session.add(interest)
    session.commit()
    session.refresh(interest)
    return interest



@router.delete("/{id}")
def delete_inerest(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
    ) -> Message:
    
    """
    Delete an interest.
    """
    interest = session.get(Interest, id)
    if not interest:
        raise HTTPException(status_code=404, detail="Interest not found")
    if "SUPERUSER" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=400, detail="Not enough permissions")
    session.delete(interest)
    session.commit()
    return {"message": "Interest deleted successfully"}



