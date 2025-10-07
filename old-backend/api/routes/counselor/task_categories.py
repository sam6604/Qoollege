from math import ceil
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.api.deps import get_current_active_user, get_current_staff_user, get_db
from app.cruds.task_category import task_category as crud_task_category
from app.models.user import User
from app.schemas.counselor.task_category import (
    TaskCategoryCreate,
    TaskCategoryRead,
    TaskCategoryUpdate,
)

router = APIRouter(prefix="/task-categories", tags=["Task Categories"])


@router.post("/", response_model=TaskCategoryRead)
def create_task_category(
    category: TaskCategoryCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user),  # Staff only
):
    return crud_task_category.create(db=db, obj_in=category)


@router.get("/", response_model=dict)
def read_task_categories(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_active_user),  # Authenticated users
):
    data = crud_task_category.get_multi(db, skip=skip, limit=limit)
    total = crud_task_category.count(db)
    return {
        "data": data,
        "count": total,
        "page": (skip // limit) + 1 if limit else 1,
        "pages": ceil(total / limit) if limit else 1,
    }


@router.get("/my-categories", response_model=list[TaskCategoryRead])
def read_my_task_categories(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)
):
    """Get categories where the current user has tasks (assigned to or created by them)"""
    categories = crud_task_category.get_categories_with_user_tasks(db, current_user.id)
    return categories


@router.get("/{category_id}", response_model=TaskCategoryRead)
def read_task_category(
    category_id: UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_active_user),  # Authenticated users
):
    db_category = crud_task_category.get(db, id=category_id)
    if db_category is None:
        raise HTTPException(status_code=404, detail="Task category not found")
    return db_category


@router.put("/{category_id}", response_model=TaskCategoryRead)
def update_task_category(
    category_id: UUID,
    category: TaskCategoryUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user),  # Staff only
):
    db_category = crud_task_category.get(db, id=category_id)
    if db_category is None:
        raise HTTPException(status_code=404, detail="Task category not found")
    return crud_task_category.update(db=db, db_obj=db_category, obj_in=category)


@router.delete("/{category_id}", response_model=TaskCategoryRead)
def delete_task_category(
    category_id: UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user),  # Staff only
):
    db_category = crud_task_category.get(db, id=category_id)
    if db_category is None:
        raise HTTPException(status_code=404, detail="Task category not found")
    return crud_task_category.remove(db=db, id=category_id)
