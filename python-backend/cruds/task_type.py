from typing import List, Optional
from uuid import UUID

from sqlmodel import Session

from app.cruds.base import CRUDBase
from app.models.counselor.task import Task
from app.models.counselor.task_type import TaskType
from app.schemas.counselor.task_type import TaskTypeCreate, TaskTypeUpdate


class CRUDTaskType(CRUDBase[TaskType, TaskTypeCreate, TaskTypeUpdate]):
    def get(self, db: Session, id: UUID) -> Optional[TaskType]:
        return db.query(TaskType).filter(TaskType.id == id).first()

    def get_by_category(self, db: Session, category_id: UUID) -> List[TaskType]:
        return db.query(TaskType).filter(TaskType.category_id == category_id).all()
    
    def get_types_with_user_tasks(self, db: Session, user_id: UUID) -> List[TaskType]:
        """Get task types where the user has tasks (assigned to or created by them)"""
        
        return db.query(TaskType).join(
            Task, Task.type_id == TaskType.id
        ).filter(
            (Task.assigned_to == user_id) | (Task.assigned_by == user_id)
        ).distinct().all()
        
    def has_tasks(self, db: Session, id: UUID) -> bool:
        """Check if the task type has any associated tasks"""
        return db.query(Task).filter(Task.type_id == id).count() > 0   

task_type = CRUDTaskType(TaskType)
