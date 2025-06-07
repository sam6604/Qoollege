from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.api.deps import (get_current_active_user, get_current_staff_user,
                          get_db)
from app.cruds.comment import comment as crud_comment
from app.cruds.task import task as crud_task
from app.cruds.user import user as crud_user
from app.models.user import User
from app.schemas.counselor.comment import CommentCreate, CommentRead, CommentUpdate

router = APIRouter(prefix="/comments", tags=["Comments"])

@router.post("/", response_model=CommentRead)
def create_comment(
    comment: CommentCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    task = crud_task.get(db, id=comment.task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    author = crud_user.get(db, id=comment.author_id)
    if author is None:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check permissions: only assignee, assigner, or staff can comment
    is_staff = crud_user.has_role(db, current_user, "STAFF")
    is_assignee = task.assigned_to == current_user.id
    is_assigner = task.assigned_by == current_user.id
    
    if not (is_staff or is_assignee or is_assigner):
        raise HTTPException(
            status_code=403, 
            detail="Only task assignee, assigner, or staff can comment on this task"
        )
    
    # Set author_id to current user
    comment.author_id = author.id
    return crud_comment.create(db=db, obj_in=comment)

@router.get("/", response_model=List[CommentRead])
def read_comments(
    skip: int = 0, 
    limit: int = 100, 
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user)  # Staff only for all comments
):
    comments = crud_comment.get_multi(db, skip=skip, limit=limit)
    return comments

@router.get("/my-comments", response_model=List[CommentRead])
def read_my_comments(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get comments created by the current user"""
    comments = crud_comment.get_by_author(db, author_id=current_user.id)
    return comments[skip:skip + limit]

@router.get("/{comment_id}", response_model=CommentRead)
def read_comment(
    comment_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_comment = crud_comment.get(db, id=comment_id)
    if db_comment is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    # Get the task to check permissions
    task = crud_task.get(db, id=db_comment.task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Associated task not found")
    
    # Check permissions: only assignee, assigner, comment author, or staff can view
    is_staff = crud_user.has_role(db, current_user, "STAFF")
    is_assignee = task.assigned_to == current_user.id
    is_assigner = task.assigned_by == current_user.id
    is_author = db_comment.author_id == current_user.id
    
    if not (is_staff or is_assignee or is_assigner or is_author):
        raise HTTPException(
            status_code=403, 
            detail="Not enough permissions to view this comment"
        )
    
    return db_comment

@router.get("/task/{task_id}", response_model=List[CommentRead])
def read_comments_by_task(
    task_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    # Check if task exists
    task = crud_task.get(db, id=task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    # Check permissions: only assignee, assigner, or staff can view task comments
    is_staff = crud_user.has_role(db, current_user, "STAFF")
    is_assignee = task.assigned_to == current_user.id
    is_assigner = task.assigned_by == current_user.id
    
    if not (is_staff or is_assignee or is_assigner):
        raise HTTPException(
            status_code=403, 
            detail="Only task assignee, assigner, or staff can view comments for this task"
        )
    
    comments = crud_comment.get_by_task(db, task_id=task_id)
    return comments

@router.get("/author/{author_id}", response_model=List[CommentRead])
def read_comments_by_author(
    author_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    author = crud_user.get(db, id=author_id)
    if not author:
        raise HTTPException(status_code=404, detail="Author not found")
    
    # Only staff or the author themselves can view comments by author
    is_staff = crud_user.has_role(db, current_user, "STAFF")
    is_self = author_id == current_user.id
    
    if not (is_staff or is_self):
        raise HTTPException(
            status_code=403, 
            detail="Only staff or the author can view comments by author"
        )
    
    comments = crud_comment.get_by_author(db, author_id=author_id)
    return comments

@router.put("/{comment_id}", response_model=CommentRead)
def update_comment(
    comment_id: UUID, 
    comment: CommentUpdate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_comment = crud_comment.get(db, id=comment_id)
    if db_comment is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    # Only comment author or staff can update comment
    is_staff = crud_user.has_role(db, current_user, "STAFF")
    is_author = db_comment.author_id == current_user.id
    
    if not (is_staff or is_author):
        raise HTTPException(
            status_code=403, 
            detail="Only comment author or staff can update this comment"
        )
    
    return crud_comment.update(db=db, db_obj=db_comment, obj_in=comment)

@router.delete("/{comment_id}", response_model=CommentRead)
def delete_comment(
    comment_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    db_comment = crud_comment.get(db, id=comment_id)
    if db_comment is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    # Only comment author or staff can delete comment
    is_staff = crud_user.has_role(db, current_user, "STAFF")
    is_author = db_comment.author_id == current_user.id
    
    if not (is_staff or is_author):
        raise HTTPException(
            status_code=403, 
            detail="Only comment author or staff can delete this comment"
        )
    
    return crud_comment.remove(db=db, id=comment_id)
