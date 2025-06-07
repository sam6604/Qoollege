from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session

from app.api.deps import (get_current_active_user, get_current_staff_user,
                          get_current_task_user, get_db)
from app.cruds.counselor_student import counselor_student as crud_counselor_student
from app.cruds.task import task as crud_task
from app.cruds.task_type import task_type as crud_task_type
from app.cruds.user import user as crud_user
from app.models.user import User
from app.schemas.counselor.task import TaskCreate, TaskRead, TaskUpdate

router = APIRouter(
    prefix="/tasks",
    tags=["Tasks"]
)


@router.post("/", response_model=TaskRead)
def create_task(
    task: TaskCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    task_type = crud_task_type.get(db, id=task.type_id)
    if task_type is None:
        raise HTTPException(status_code=404, detail="Task type not found")
    assigned_by_user = crud_user.get(db, id=task.assigned_by)
    if assigned_by_user is None:
        raise HTTPException(status_code=404, detail="Assigned by user not found")
    assigned_to_user = crud_user.get(db, id=task.assigned_to)
    if assigned_to_user is None:
        raise HTTPException(status_code=404, detail="Assigned to user not found")
    # TODO: Check for univeristy existence
    # university = crud_university.get_university(db, id=task.university_id)
    # if university is None:
    #     raise HTTPException(status_code=404, detail="University not found")

    # Set assigned_by to current user
    if task.assigned_by is None:
        task.assigned_by = current_user.id

    # If current user is a counselor, validate they can assign to the specified user
    if task.assigned_to and crud_user.has_role(db, current_user, "COUNSELOR"):
        # Check if the assignee is one of counselor's students
        counselor_students = crud_counselor_student.get_by_counselor(db, current_user.id)
        student_ids = [row.student_id for row in counselor_students]
        
        if task.assigned_to not in student_ids and task.assigned_to != current_user.id:
            raise HTTPException(status_code=403, detail="Cannot assign tasks to users not assigned to you")
    
    return crud_task.create(db=db, obj_in=task)


@router.get("/", response_model=List[TaskRead])
def read_tasks(
    assigned_to: Optional[UUID] = Query(None, description="Filter by assigned user ID"),
    university_id: Optional[UUID] = Query(None, description="Filter by university ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_task_user)
):
    # Staff can see all tasks with optional filters
    if crud_user.has_role(db, current_user, "STAFF"):
        # If no filters are provided, get all tasks
        if not assigned_to and not university_id:
            tasks = crud_task.get_all(db)
        else:
            # Apply filters
            tasks = crud_task.get_with_filters(db, assigned_to=assigned_to, university_id=university_id)
    elif crud_user.has_role(db, current_user, "COUNSELOR"):
        # Counselors can see tasks assigned to their students + their own tasks
        counselor_students = crud_counselor_student.get_by_counselor(db, current_user.id)
        student_ids = [row.student_id for row in counselor_students]
        
        # Get tasks assigned to counselor's students
        student_tasks = []
        for student_id in student_ids:
            student_tasks.extend(crud_task.get_by_assignee(db, user_id=student_id))
        
        # Get counselor's own tasks (assigned to or created by them)
        assigned_tasks = crud_task.get_by_assignee(db, user_id=current_user.id)
        created_tasks = crud_task.get_by_creator(db, user_id=current_user.id)
        
        # Combine and deduplicate
        task_ids = set()
        tasks = []
        for task in student_tasks + assigned_tasks + created_tasks:
            if task.id not in task_ids:
                task_ids.add(task.id)
                tasks.append(task)
        
        # Apply filters for counselors
        if assigned_to:
            # Ensure counselor can only filter by their students or themselves
            if assigned_to not in student_ids and assigned_to != current_user.id:
                raise HTTPException(status_code=403, detail="Cannot filter by users not assigned to you")
            tasks = [task for task in tasks if task.assigned_to == assigned_to]
        if university_id:
            tasks = [task for task in tasks if task.university_id == university_id]
    else:
        # Students can only see their own tasks
        assigned_tasks = crud_task.get_by_assignee(db, user_id=current_user.id)
        created_tasks = crud_task.get_by_creator(db, user_id=current_user.id)
        
        # Combine and deduplicate
        task_ids = set()
        tasks = []
        for task in assigned_tasks + created_tasks:
            if task.id not in task_ids:
                task_ids.add(task.id)
                tasks.append(task)
        
        # Apply filters for students (can only filter their own tasks)
        if assigned_to and assigned_to != current_user.id:
            raise HTTPException(status_code=403, detail="Cannot filter by other users")
        if assigned_to:
            tasks = [task for task in tasks if task.assigned_to == assigned_to]
        if university_id:
            tasks = [task for task in tasks if task.university_id == university_id]
    
    return tasks


@router.get("/{task_id}", response_model=TaskRead)
def read_task(
    task_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_task_user)
):
    db_task = crud_task.get(db, id=task_id)
    if db_task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    # Check if user has permission to view this task
    if not crud_user.has_role(db, current_user, "STAFF"):
        # Check if user is the assignee or creator
        if db_task.assigned_to == current_user.id or db_task.assigned_by == current_user.id:
            return db_task
        
        # If user is a counselor, check if task is assigned to their student
        if crud_user.has_role(db, current_user, "COUNSELOR"):
            counselor_students = crud_counselor_student.get_by_counselor(db, current_user.id)
            student_ids = [row.student_id for row in counselor_students]
            
            if db_task.assigned_to in student_ids:
                return db_task
        
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    return db_task


@router.get("/assignee/{user_id}", response_model=List[TaskRead])
def read_tasks_by_assignee(
    user_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_task_user)
):
    user = crud_user.get(db, id=user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    # Users can only see their own assigned tasks, staff can see any, counselors can see their students' tasks
    if not crud_user.has_role(db, current_user, "STAFF"):
        if user_id != current_user.id:
            # Check if user is a counselor and the target is their student
            if crud_user.has_role(db, current_user, "COUNSELOR"):
                counselor_students = crud_counselor_student.get_by_counselor(db, current_user.id)
                student_ids = [row.student_id for row in counselor_students]
                
                if user_id not in student_ids:
                    raise HTTPException(status_code=403, detail="Not enough permissions")
            else:
                raise HTTPException(status_code=403, detail="Not enough permissions")
    
    tasks = crud_task.get_by_assignee(db, user_id=user_id)
    return tasks


@router.get("/counselor/my-students-tasks", response_model=List[TaskRead])
def read_counselor_students_tasks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """Get all tasks assigned to students under the current counselor."""
    # Only counselors can access this endpoint
    if not crud_user.has_role(db, current_user, "COUNSELOR"):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Get all students assigned to this counselor
    counselor_students = crud_counselor_student.get_by_counselor(db, current_user.id)
    student_ids = [row.student_id for row in counselor_students]
    
    # Get all tasks for these students
    all_tasks = []
    for student_id in student_ids:
        student_tasks = crud_task.get_by_assignee(db, user_id=student_id)
        all_tasks.extend(student_tasks)
    
    return all_tasks


@router.get("/creator/{user_id}", response_model=List[TaskRead])
def read_tasks_by_creator(
    user_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_task_user)
):
    user = crud_user.get(db, id=user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    # Users can only see their own created tasks, staff can see any
    if not crud_user.has_role(db, current_user, "STAFF") and user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    tasks = crud_task.get_by_creator(db, user_id=user_id)
    return tasks


@router.get("/status/{status}", response_model=List[TaskRead])
def read_tasks_by_status(
    status: str, 
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user)  # Staff only
):
    tasks = crud_task.get_by_status(db, status=status)
    return tasks


@router.get("/type/{type_id}", response_model=List[TaskRead])
def read_tasks_by_type(
    type_id: UUID, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_task_user)
):
    task_type = crud_task_type.get(db, id=type_id)
    if task_type is None:
        raise HTTPException(status_code=404, detail="Task type not found")

    tasks = crud_task.get_by_type(db, type_id=type_id)
    # Filter tasks based on user permissions
    if not crud_user.has_role(db, current_user, "STAFF"):
        tasks = [task for task in tasks if 
                task.assigned_to == current_user.id or task.assigned_by == current_user.id]
    return tasks


@router.put("/{task_id}", response_model=TaskRead)
def update_task(
    task_id: UUID, 
    task: TaskUpdate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_task_user)
):
    db_task = crud_task.get(db, id=task_id)
    if db_task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    
    # Check permissions: task creator, assignee, counselor of assignee, or staff can update
    if not crud_user.has_role(db, current_user, "STAFF"):
        has_permission = False
        
        # Check if user is the assignee or creator
        if db_task.assigned_to == current_user.id or db_task.assigned_by == current_user.id:
            has_permission = True
        
        # If user is a counselor, check if task is assigned to their student
        if not has_permission and crud_user.has_role(db, current_user, "COUNSELOR"):
            counselor_students = crud_counselor_student.get_by_counselor(db, current_user.id)
            student_ids = [row.student_id for row in counselor_students]
            
            if db_task.assigned_to in student_ids:
                has_permission = True
        
        if not has_permission:
            raise HTTPException(status_code=403, detail="Not enough permissions")
    
    return crud_task.update(db=db, db_obj=db_task, obj_in=task)


@router.delete("/{task_id}", response_model=TaskRead)
def delete_task(
    task_id: UUID, 
    db: Session = Depends(get_db),
    _: User = Depends(get_current_staff_user)  # Staff only
):
    db_task = crud_task.get(db, id=task_id)
    if db_task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return crud_task.remove(db=db, id=task_id)
