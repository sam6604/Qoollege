from uuid import UUID

from sqlmodel import Session, select

from app.cruds.base import CRUDBase
from app.models.counselor.task import Task
from app.models.counselor.task_category import TaskCategory
from app.models.counselor.task_type import TaskType
from app.schemas.counselor.task_category import TaskCategoryCreate, TaskCategoryUpdate


class CRUDTaskCategory(CRUDBase[TaskCategory, TaskCategoryCreate, TaskCategoryUpdate]):
    def get(self, db: Session, id: UUID) -> TaskCategory | None:
        stmt = select(TaskCategory).where(TaskCategory.id == id)
        return db.exec(stmt).first()

    def get_by_name(self, db: Session, name: str) -> TaskCategory | None:
        stmt = select(TaskCategory).where(TaskCategory.name == name)
        return db.exec(stmt).first()

    def get_categories_with_user_tasks(
        self, db: Session, user_id: UUID
    ) -> list[TaskCategory]:
        """Get all categories that have at least one task"""
        stmt = (
            select(TaskCategory)
            .join(TaskType, TaskCategory.id == TaskType.category_id)
            .join(Task, TaskType.id == Task.type_id)
            .where((Task.assigned_to == user_id) | (Task.assigned_by == user_id))
            .distinct()
        )
        return db.exec(stmt).all()


task_category = CRUDTaskCategory(TaskCategory)

# Helper functions
def get_task_category_by_name(db: Session, name: str) -> TaskCategory | None:
    return task_category.get_by_name(db, name)

def create_task_category(db: Session, task_category_create: TaskCategoryCreate) -> TaskCategory:
    # Create TaskCategory instance directly to avoid jsonable_encoder UUID issues
    category_data = task_category_create.model_dump()
    db_category = TaskCategory(**category_data)
    db.add(db_category)
    db.commit()
    db.refresh(db_category)
    return db_category
