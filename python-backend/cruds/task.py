from typing import Optional, List
from uuid import UUID

from sqlalchemy.orm import joinedload
from sqlmodel import Session, select

from app.cruds.base import CRUDBase
from app.models.counselor.task import Task
from app.models.counselor.task_type import TaskType
from app.schemas.counselor.task import TaskCreate, TaskUpdate


class CRUDTask(CRUDBase[Task, TaskCreate, TaskUpdate]):
    def _get_base_query_with_relations(self):
        """Base query with all relationships loaded"""
        return select(Task).options(
            joinedload(Task.creator),
            joinedload(Task.assignee),
            joinedload(Task.task_type).joinedload(TaskType.category),
            joinedload(Task.universities)
        )
    
    def get(self, db: Session, id: UUID) -> Optional[Task]:
        stmt = self._get_base_query_with_relations().where(Task.id == id)
        return db.exec(stmt).first()
    
    def get_multi(self, db: Session, *, skip: int = 0, limit: int = 100) -> List[Task]:
        stmt = self._get_base_query_with_relations().offset(skip).limit(limit)
        return db.exec(stmt).all()
    
    def get_all(self, db: Session) -> List[Task]:
        stmt = self._get_base_query_with_relations()
        return db.exec(stmt).all()
    
    def get_by_assignee(self, db: Session, user_id: UUID) -> List[Task]:
        stmt = self._get_base_query_with_relations().where(Task.assigned_to == user_id)
        return db.exec(stmt).all()
    
    def get_by_creator(self, db: Session, user_id: UUID) -> List[Task]:
        stmt = self._get_base_query_with_relations().where(Task.assigned_by == user_id)
        return db.exec(stmt).all()
    
    def get_by_status(self, db: Session, status: str) -> List[Task]:
        stmt = self._get_base_query_with_relations().where(Task.status == status)
        return db.exec(stmt).all()
    
    def get_by_type(self, db: Session, type_id: UUID) -> List[Task]:
        stmt = self._get_base_query_with_relations().where(Task.type_id == type_id)
        return db.exec(stmt).all()
    
    def get_by_university(self, db: Session, university_id: UUID) -> List[Task]:
        stmt = self._get_base_query_with_relations().where(Task.university_id == university_id)
        return db.exec(stmt).all()
    
    def get_with_filters(self, db: Session, assigned_to: Optional[UUID] = None, university_id: Optional[UUID] = None) -> List[Task]:
        stmt = self._get_base_query_with_relations()
        
        if assigned_to:
            stmt = stmt.where(Task.assigned_to == assigned_to)
        
        if university_id:
            stmt = stmt.where(Task.university_id == university_id)
        
        return db.exec(stmt).all()

task = CRUDTask(Task)
