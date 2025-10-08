import json
import logging
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session
from pydantic import BaseModel

from app.cruds.task import create_task
from app.cruds.task_category import create_task_category, get_task_category_by_name
from app.cruds.task_type import create_task_type, get_task_type_by_name_and_category
from app.api.deps import get_db, get_current_active_user
from app.models.user import User
from app.schemas.counselor.task import TaskCreate
from app.schemas.counselor.task_category import TaskCategoryCreate
from app.schemas.counselor.task_type import TaskTypeCreate

router = APIRouter()
logger = logging.getLogger(__name__)

class DefaultTasksRequest(BaseModel):
    grade: Optional[int] = None


@router.post("/populate-default-tasks")
async def populate_default_tasks(
    request: DefaultTasksRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Populate default tasks for college applicants based on grade level.
    Creates categories, task types, and tasks if they don't exist.
    """
    try:
        # Determine grade to use
        grade = request.grade
        if grade is None:
            grade = current_user.current_grade

        if grade is None:
            raise HTTPException(
                status_code=400,
                detail="Grade is required. Please provide grade in request or ensure user has current_grade set."
            )

        if grade not in [9, 10, 11, 12]:
            raise HTTPException(
                status_code=400,
                detail="Grade must be between 9 and 12"
            )

        # Load the default tasks JSON file
        json_file_path = Path(__file__).parent.parent.parent.parent / "seeds" / "default_tasks.json"

        if not json_file_path.exists():
            raise HTTPException(status_code=500, detail="Default tasks JSON file not found")

        with open(json_file_path, 'r') as f:
            data = json.load(f)

        # Ultra-optimized: Load ALL existing categories and task types in memory for fast lookups
        from sqlmodel import select
        from app.models.counselor.task_category import TaskCategory
        from app.models.counselor.task_type import TaskType

        # Single query to load ALL existing categories and task types
        all_categories = db.exec(select(TaskCategory)).all()
        all_task_types = db.exec(select(TaskType)).all()

        # Create fast in-memory lookup dictionaries
        existing_categories_by_name = {cat.name: cat for cat in all_categories}
        existing_task_types_by_name_and_category = {(tt.name, tt.category_id): tt for tt in all_task_types}

        # Process categories: determine what exists vs what needs to be created
        categories_to_create = []
        created_categories = {}

        for category_data in data["task_categories"]:
            existing_category = existing_categories_by_name.get(category_data["name"])
            if existing_category:
                created_categories[category_data["name"]] = existing_category
                logger.info(f"Task category already exists: {category_data['name']}")
            else:
                # Prepare for bulk creation
                new_category = TaskCategory(
                    name=category_data["name"],
                    description=category_data["description"],
                    config=category_data["config"]
                )
                categories_to_create.append(new_category)
                created_categories[category_data["name"]] = new_category

        # Bulk create all missing categories in one transaction
        if categories_to_create:
            db.add_all(categories_to_create)
            db.commit()
            # Refresh all new categories to get their IDs
            for category in categories_to_create:
                db.refresh(category)
                logger.info(f"Created task category: {category.name}")

        # Process task types: determine what exists vs what needs to be created
        task_types_to_create = []
        created_task_types = {}

        for task_type_data in data["task_types"]:
            category = created_categories[task_type_data["category_name"]]
            lookup_key = (task_type_data["name"], category.id)

            existing_task_type = existing_task_types_by_name_and_category.get(lookup_key)
            if existing_task_type:
                created_task_types[task_type_data["name"]] = existing_task_type
                logger.info(f"Task type already exists: {task_type_data['name']}")
            else:
                # Prepare for bulk creation
                new_task_type = TaskType(
                    category_id=category.id,
                    name=task_type_data["name"],
                    description=task_type_data["description"],
                    config=task_type_data["config"]
                )
                task_types_to_create.append(new_task_type)
                created_task_types[task_type_data["name"]] = new_task_type

        # Bulk create all missing task types in one transaction
        if task_types_to_create:
            db.add_all(task_types_to_create)
            db.commit()
            # Refresh all new task types to get their IDs
            for task_type in task_types_to_create:
                db.refresh(task_type)
                logger.info(f"Created task type: {task_type.name}")

        # Load existing tasks for current user to avoid duplicates
        from app.models.counselor.task import Task
        existing_user_tasks_stmt = select(Task).where(Task.assigned_to == current_user.id)
        existing_user_tasks = db.exec(existing_user_tasks_stmt).all()
        existing_task_titles = {task.title for task in existing_user_tasks}

        # Prepare grade-specific tasks for bulk creation
        grade_key = f"grade_{grade}"
        tasks_to_create = []

        # Add grade-specific tasks
        if grade_key in data.get("default_tasks_by_grade", {}):
            tasks_to_create.extend(data["default_tasks_by_grade"][grade_key])

        # Add recurring tasks
        if "recurring_tasks" in data:
            tasks_to_create.extend(data["recurring_tasks"])

        # Prepare task creation data with deduplication
        tasks_to_insert = []
        created_tasks = []
        skipped_tasks = 0

        for task_data in tasks_to_create:
            # Skip if task already exists for this user
            if task_data["title"] in existing_task_titles:
                skipped_tasks += 1
                logger.info(f"Task already exists, skipping: {task_data['title']}")
                continue

            task_type = created_task_types.get(task_data["task_type_name"])
            if not task_type:
                logger.warning(f"Task type '{task_data['task_type_name']}' not found for task '{task_data['title']}'")
                continue

            # Create Task instance directly for bulk insert
            new_task = Task(
                title=task_data["title"],
                description=task_data["description"],
                type_id=task_type.id,
                status=task_data["status"],
                assigned_by=current_user.id,
                assigned_to=current_user.id,
            )
            tasks_to_insert.append(new_task)

        # Bulk create all new tasks in one transaction
        if tasks_to_insert:
            db.add_all(tasks_to_insert)
            db.commit()

            # Refresh instances to get IDs and add to created_tasks
            for task_instance in tasks_to_insert:
                db.refresh(task_instance)
                created_tasks.append(task_instance)

            logger.info(f"Bulk created {len(created_tasks)} new tasks, skipped {skipped_tasks} existing tasks")
        
        return {
            "message": f"Default tasks for grade {grade} populated successfully",
            "created_categories_count": len(categories_to_create),
            "created_task_types_count": len(task_types_to_create),
            "created_tasks_count": len(created_tasks),
            "skipped_tasks_count": skipped_tasks,
            "grade": grade,
            "user_id": current_user.id
        }
    
    except Exception as e:
        logger.error(f"Error populating default tasks: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to populate default tasks: {str(e)}")


@router.get("/default-tasks-status")
async def get_default_tasks_status(
    db: Session = Depends(get_db)
):
    """
    Check if default tasks have been populated.
    """
    try:
        # Load the default tasks JSON file
        json_file_path = Path(__file__).parent.parent.parent.parent / "seeds" / "default_tasks.json"
        
        if not json_file_path.exists():
            return {"status": "json_file_not_found"}
        
        with open(json_file_path, 'r') as f:
            data = json.load(f)
        
        # Check if categories exist
        existing_categories = 0
        for category_data in data["task_categories"]:
            if get_task_category_by_name(db, category_data["name"]):
                existing_categories += 1
        
        # Check if task types exist
        existing_task_types = 0
        created_categories = {}
        for category_data in data["task_categories"]:
            category = get_task_category_by_name(db, category_data["name"])
            if category:
                created_categories[category_data["name"]] = category
        
        for task_type_data in data["task_types"]:
            category = created_categories.get(task_type_data["category_name"])
            if category:
                if get_task_type_by_name_and_category(db, task_type_data["name"], category.id):
                    existing_task_types += 1
        
        return {
            "categories": {
                "total": len(data["task_categories"]),
                "existing": existing_categories
            },
            "task_types": {
                "total": len(data["task_types"]),
                "existing": existing_task_types
            },
            "default_tasks": {
                "total": len(data["default_tasks"])
            },
            "is_ready": existing_categories == len(data["task_categories"]) and existing_task_types == len(data["task_types"])
        }
    
    except Exception as e:
        logger.error(f"Error checking default tasks status: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to check status: {str(e)}")


@router.get("/user-grade")
async def get_user_grade(
    current_user: User = Depends(get_current_active_user)
):
    """
    Get the current user's grade.
    """
    return {
        "grade": current_user.current_grade,
        "has_grade": current_user.current_grade is not None
    }