from math import ceil
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from app.api.deps import get_current_active_user, get_current_staff_user, get_db
from app.cruds.task_category import task_category as crud_task_category
from app.cruds.task_type import task_type as crud_task_type
from app.models.user import User
from app.schemas.counselor.task_type import TaskTypeCreate, TaskTypeRead, TaskTypeUpdate

router = APIRouter(prefix="/task-types", tags=["Task Types"])


@router.post("/", response_model=TaskTypeRead)
def create_task_type(
    task_type: TaskTypeCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user),  # Staff only
):
    db_category = crud_task_category.get(db, id=task_type.category_id)
    if db_category is None:
        raise HTTPException(status_code=404, detail="Task category not found")

    return crud_task_type.create(db=db, obj_in=task_type)


@router.get("/", response_model=dict)
def read_task_types(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_active_user),  # Authenticated users
):
    data = crud_task_type.get_multi(db, skip=skip, limit=limit)
    total = crud_task_type.count(db)
    return {
        "data": data,
        "count": total,
        "page": (skip // limit) + 1 if limit else 1,
        "pages": ceil(total / limit) if limit else 1,
    }


@router.get("/my-types", response_model=list[TaskTypeRead])
def read_my_task_types(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)
):
    """Get task types where the current user has tasks (assigned to or created by them)"""
    task_types = crud_task_type.get_types_with_user_tasks(db, user_id=current_user.id)
    return task_types


@router.get("/{type_id}", response_model=TaskTypeRead)
def read_task_type(
    type_id: UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_active_user),  # Authenticated users
):
    db_task_type = crud_task_type.get(db, id=type_id)
    if db_task_type is None:
        raise HTTPException(status_code=404, detail="Task type not found")
    return db_task_type


@router.get("/category/{category_id}", response_model=list[TaskTypeRead])
def read_task_types_by_category(
    category_id: UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_active_user),  # Authenticated users
):
    category = crud_task_category.get(db, id=category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Task category not found")

    task_types = crud_task_type.get_by_category(db, category_id=category_id)
    return task_types


@router.put("/{type_id}", response_model=TaskTypeRead)
def update_task_type(
    type_id: UUID,
    task_type: TaskTypeUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user),  # Staff only
):
    db_task_type = crud_task_type.get(db, id=type_id)
    if db_task_type is None:
        raise HTTPException(status_code=404, detail="Task type not found")
    category = crud_task_category.get(db, id=task_type.category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Task category not found")

    try:
        return crud_task_type.update(db=db, db_obj=db_task_type, obj_in=task_type)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400, detail="Integrity error: duplicate or invalid value"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


@router.delete("/{type_id}", response_model=TaskTypeRead)
def delete_task_type(
    type_id: UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user),  # Staff only
):
    db_task_type = crud_task_type.get(db, id=type_id)
    if db_task_type is None:
        raise HTTPException(status_code=404, detail="Task type not found")

    # Check if there are any tasks of this type
    if crud_task_type.has_tasks(db, id=type_id):
        raise HTTPException(
            status_code=400, detail="Cannot delete task type with existing tasks"
        )
    return crud_task_type.remove(db=db, id=type_id)
