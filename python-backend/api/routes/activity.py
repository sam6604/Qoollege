import uuid
from typing import List

from fastapi import APIRouter, HTTPException
from sqlmodel import select

# Importing dependencies for database session
from app.api.deps import CurrentUser, SessionDep

# Importing models
from app.models.activity import Activity
from app.models.user import Message


# Creating the router
router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("/", response_model=List[Activity])
def get_all_activities(session: SessionDep):
    """
    Get all available activities.
    """
    return session.exec(select(Activity)).all()


@router.post("/", response_model=Activity)
def create_activity(name: str, session: SessionDep):
    """
    Create a new activity.
    """
    existing_activity = session.exec(select(Activity).where(Activity.name == name)).first()
    if existing_activity:
        raise HTTPException(status_code=400, detail="Activity already exists")
    
    activity = Activity(name=name)
    session.add(activity)
    session.commit()
    session.refresh(activity)
    return activity



@router.delete("/{id}")
def delete_activity(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
) -> Message:
    """
    Delete an activity.
    """

    activity = session.get(Activity, id)
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    if "SUPERUSER" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    session.delete(activity)
    session.commit()
    return {"message": "Activity deleted successfully"}