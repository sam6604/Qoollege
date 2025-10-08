import uuid
from typing import Any

from fastapi import APIRouter, BackgroundTasks, HTTPException
from sqlmodel import func, select

from app.api.deps import CurrentUser, SessionDep
from app.api.routes.recommendations import trigger_recommendation_engine
from app.constants.user_role import UserRole
from app.models.education import (
    Education,
    EducationCreate,
    EducationPublic,
    EducationsPublic,
    EducationUpdate,
)
from app.models.user import Message

router = APIRouter(prefix="/educations", tags=["Educations"])


@router.get("/", response_model=EducationsPublic)
def read_education(
    session: SessionDep, current_user: CurrentUser, skip: int = 0, limit: int = 100
) -> Any:
    """
    Retrieve items.
    """

    count_statement = (
        select(func.count())
        .select_from(Education)
        .where(Education.owner_id == current_user.id)
    )
    count = session.exec(count_statement).one()
    statement = (
        select(Education)
        .where(Education.owner_id == current_user.id)
        .offset(skip)
        .limit(limit)
    )
    educations = session.exec(statement).all()

    return EducationsPublic(data=educations, count=count)


@router.get("/{id}", response_model=EducationPublic)
def read_education(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
) -> Any:
    """
    Get item by ID.
    """
    education = session.get(Education, id)
    if not education:
        raise HTTPException(status_code=404, detail="Education not found")
    if UserRole.SUPERUSER not in [role.role for role in current_user.roles] and (
        education.owner_id != current_user.id
    ):
        raise HTTPException(status_code=400, detail="Not enough permissions")
    return education


@router.post("/", response_model=EducationPublic)
def create_education(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    background_tasks: BackgroundTasks,
    education_in: EducationCreate,
) -> Any:
    """
    Create new education.
    """
    education = Education.model_validate(
        education_in, update={"owner_id": current_user.id}
    )
    session.add(education)
    session.commit()
    session.refresh(education)
    trigger_recommendation_engine(background_tasks, current_user.id, session)

    return education


@router.put("/{id}", response_model=EducationPublic)
def update_education(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    background_tasks: BackgroundTasks,
    id: uuid.UUID,
    education_in: EducationUpdate,
) -> Any:
    """
    Update an education.
    """
    education = session.get(Education, id)
    if not education:
        raise HTTPException(status_code=404, detail="Education not found")
    if UserRole.SUPERUSER not in [role.role for role in current_user.roles] and (
        education.owner_id != current_user.id
    ):
        raise HTTPException(status_code=400, detail="Not enough permissions")
    update_dict = education_in.model_dump(exclude_unset=True)
    education.sqlmodel_update(update_dict)
    session.add(education)
    session.commit()
    session.refresh(education)

    trigger_recommendation_engine(background_tasks, current_user.id, session)

    return education


@router.delete("/{id}")
def delete_education(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
) -> Message:
    """
    Delete an education.
    """
    education = session.get(Education, id)
    if not education:
        raise HTTPException(status_code=404, detail="education not found")
    if UserRole.SUPERUSER not in [role.role for role in current_user.roles] and (
        education.owner_id != current_user.id
    ):
        raise HTTPException(status_code=400, detail="Not enough permissions")
    session.delete(education)
    session.commit()
    return Message(message="Education deleted successfully")


@router.get("/admin/user/{user_id}", response_model=EducationsPublic)
def read_user_education_admin(
    session: SessionDep, current_user: CurrentUser, user_id: uuid.UUID, skip: int = 0, limit: int = 100
) -> Any:
    """
    Retrieve education records for a specific user (Admin only).
    """
    # Check if user has admin privileges
    user_roles = [role.role for role in current_user.roles]
    if UserRole.SUPERUSER not in user_roles and UserRole.STAFF not in user_roles:
        raise HTTPException(status_code=403, detail="Not enough permissions")

    count_statement = (
        select(func.count())
        .select_from(Education)
        .where(Education.owner_id == user_id)
    )
    count = session.exec(count_statement).one()
    
    statement = (
        select(Education)
        .where(Education.owner_id == user_id)
        .offset(skip)
        .limit(limit)
    )
    educations = session.exec(statement).all()

    return EducationsPublic(data=educations, count=count)
