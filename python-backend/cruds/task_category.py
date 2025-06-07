from typing import Optional, List
from uuid import UUID

from sqlalchemy import distinct
from sqlmodel import Session, select

from app.cruds.base import CRUDBase
from app.models.counselor.task import Task
from app.models.counselor.task_category import TaskCategory
from app.models.counselor.task_type import TaskType
from app.schemas.counselor.task_category import TaskCategoryCreate, TaskCategoryUpdate


class CRUDTaskCategory(CRUDBase[TaskCategory, TaskCategoryCreate, TaskCategoryUpdate]):
    def get(self, db: Session, id: UUID) -> Optional[TaskCategory]:
        return db.query(TaskCategory).filter(TaskCategory.id == id).first()
    
    def get_categories_with_user_tasks(self, db: Session, user_id: UUID) -> List[TaskCategory]:
        """Get all categories that have at least one task"""
        
        return db.query(TaskCategory).join(
            TaskType, TaskCategory.id == TaskType.category_id
        ).join(
            Task, TaskType.id == Task.type_id
        ).filter(
            (Task.assigned_to == user_id) | (Task.assigned_by == user_id)
        ).distinct().all()


task_category = CRUDTaskCategory(TaskCategory)
