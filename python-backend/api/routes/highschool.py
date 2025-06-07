import uuid
from typing import List

from fastapi import APIRouter, HTTPException
from sqlmodel import select
from app.api.deps import CurrentUser, SessionDep
from app.models.highschool import HighSchool

# Creating the router
router = APIRouter(prefix="/highschools", tags=["highschools"])

@router.post("/", response_model=HighSchool)
def create_highschool(name: str, session: SessionDep,
                      current_user: CurrentUser
                      ):
    """
    Create a new activity.
    """
    existing_highschool = session.exec(select(HighSchool).where(HighSchool.name == name)).first()
    if existing_highschool:
        raise HTTPException(status_code=400, detail="highschool already exists")
    
    new_highschool = HighSchool(name=name)
    session.add( new_highschool)
    session.commit()
    session.refresh(new_highschool)
    return  new_highschool

@router.get("/", response_model=List[HighSchool])
def get_all_highschool(session: SessionDep):
    """
    Get all available highschools.
    """
    return session.exec(select(HighSchool)).all()

@router.put("/{highschool_id}", response_model=HighSchool)
def update_highschool(highschool_id: uuid.UUID, name: str, 
                      session: SessionDep,
                      current_user: CurrentUser):
    """
    Update the name of an existing high school.
    """
    if "SUPERUSER" not in [role.role for role in current_user.roles]:  
        raise HTTPException(
        status_code=403, detail="Only superusers are allowed to update high schools"
    )

    highschool = session.exec(select(HighSchool).where(HighSchool.id == highschool_id)).first()
    if not highschool:
        raise HTTPException(status_code=404, detail="High school not found")
    
    highschool.name = name
    session.add(highschool)
    session.commit()
    session.refresh(highschool)
    return highschool

@router.delete("/{highschool_id}", response_model=dict)
def delete_highschool(highschool_id: uuid.UUID, session: SessionDep,
                      current_user: CurrentUser):
    """
    Delete an existing high school by ID.
    """
    if "SUPERUSER" not in [role.role for role in current_user.roles]:  
        raise HTTPException(
        status_code=403, detail="Only superusers are allowed to Delete high schools"
    )

    highschool = session.exec(select(HighSchool).where(HighSchool.id == highschool_id)).first()
    if not highschool:
        raise HTTPException(status_code=404, detail="High school not found")
    
    session.delete(highschool)
    session.commit()
    
    return {"message": "High school deleted successfully"}






