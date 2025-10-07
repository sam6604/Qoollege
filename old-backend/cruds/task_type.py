from uuid import UUID

from sqlmodel import Session, select, func

from app.cruds.base import CRUDBase
from app.models.counselor.task import Task
from app.models.counselor.task_type import TaskType
from app.schemas.counselor.task_type import TaskTypeCreate, TaskTypeUpdate


class CRUDTaskType(CRUDBase[TaskType, TaskTypeCreate, TaskTypeUpdate]):
    def get(self, db: Session, id: UUID) -> TaskType | None:
        stmt = select(TaskType).where(TaskType.id == id)
        return db.exec(stmt).first()

    def get_by_category(self, db: Session, category_id: UUID) -> list[TaskType]:
        stmt = select(TaskType).where(TaskType.category_id == category_id)
        return db.exec(stmt).all()

    def get_types_with_user_tasks(self, db: Session, user_id: UUID) -> list[TaskType]:
        """Get task types where the user has tasks (assigned to or created by them)"""
        stmt = (
            select(TaskType)
            .join(Task, Task.type_id == TaskType.id)
            .where((Task.assigned_to == user_id) | (Task.assigned_by == user_id))
            .distinct()
        )
        return db.exec(stmt).all()

    def has_tasks(self, db: Session, id: UUID) -> bool:
        """Check if the task type has any associated tasks"""
        stmt = select(func.count(Task.id)).where(Task.type_id == id)
        return db.exec(stmt).first() > 0

    def get_by_name_and_category(self, db: Session, name: str, category_id: UUID) -> TaskType | None:
        stmt = select(TaskType).where(
            TaskType.name == name,
            TaskType.category_id == category_id
        )
        return db.exec(stmt).first()


task_type = CRUDTaskType(TaskType)

# Helper functions
def get_task_type_by_name_and_category(db: Session, name: str, category_id: UUID) -> TaskType | None:
    return task_type.get_by_name_and_category(db, name, category_id)

def create_task_type(db: Session, task_type_create: TaskTypeCreate) -> TaskType:
    # Create TaskType instance directly to avoid jsonable_encoder UUID issues
    type_data = task_type_create.model_dump()
    db_type = TaskType(**type_data)
    db.add(db_type)
    db.commit()
    db.refresh(db_type)
    return db_type
