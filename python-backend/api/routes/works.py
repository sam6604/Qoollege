import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import func, select

from app.models.user import Message
from app.api.deps import CurrentUser, SessionDep
from app.models.work import Work, WorkCreate, WorkPublic, WorksPublic, WorkUpdate

router = APIRouter(prefix="/works", tags=["works"])


@router.get("/", response_model=WorksPublic)
def read_works(
    session: SessionDep, current_user: CurrentUser, skip: int = 0, limit: int = 100
) -> Any:
    """
    Retrieve works.
    """
    if "SUPERUSER" in [role.role for role in current_user.roles]:
        count_statement = select(func.count()).select_from(Work)
        count = session.exec(count_statement).one()
        statement = select(Work).offset(skip).limit(limit)
        works = session.exec(statement).all()
    else:
        count_statement = (
            select(func.count())
            .select_from(Work)
            .where(Work.owner_id == current_user.id)
        )
        count = session.exec(count_statement).one()
        statement = (
            select(Work)
            .where(Work.owner_id == current_user.id)
            .offset(skip)
            .limit(limit)
        )
        works = session.exec(statement).all()

    return WorksPublic(data=works, count=count)


@router.get("/{id}", response_model=WorkPublic)
def read_work(session: SessionDep, current_user: CurrentUser, id: uuid.UUID) -> Any:
    """
    Get work by ID.
    """
    work = session.get(Work, id)
    if not work:
        raise HTTPException(status_code=404, detail="Work not found")
    if "SUPERUSER" not in [role.role for role in current_user.roles] and (work.owner_id != current_user.id):
        raise HTTPException(status_code=400, detail="Not enough permissions")
    return work


@router.post("/", response_model=WorkPublic)
def create_work(
    *, session: SessionDep, current_user: CurrentUser, work_in: WorkCreate
) -> Any:
    """
    Create new work.
    """
    work = Work.model_validate(work_in, update={"owner_id": current_user.id})
    session.add(work)
    session.commit()
    session.refresh(work)
    return work


@router.put("/{id}", response_model=WorkPublic)
def update_work(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    id: uuid.UUID,
    work_in: WorkUpdate,
) -> Any:
    """
    Update a work.
    """
    work = session.get(Work, id)
    if not work:
        raise HTTPException(status_code=404, detail="Work not found")
    if "SUPERUSER" not in [role.role for role in current_user.roles] and (work.owner_id != current_user.id):
        raise HTTPException(status_code=400, detail="Not enough permissions")
    update_dict = work_in.model_dump(exclude_unset=True)
    work.sqlmodel_update(update_dict)
    session.add(work)
    session.commit()
    session.refresh(work)
    return work


@router.delete("/{id}")
def delete_work(
    session: SessionDep, current_user: CurrentUser, id: uuid.UUID
) -> Message:
    """
    Delete a work.
    """
    work = session.get(Work, id)
    if not work:
        raise HTTPException(status_code=404, detail="Work not found")
    if "SUPERUSER" not in [role.role for role in current_user.roles] and (work.owner_id != current_user.id):
        raise HTTPException(status_code=400, detail="Not enough permissions")
    session.delete(work)
    session.commit()
    return Message(message="Work deleted successfully")
