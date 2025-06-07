from typing import Optional, List
from uuid import UUID

from sqlmodel import Session, select

from app.cruds.base import CRUDBase
from app.models.counselor.comment import Comment
from app.schemas.counselor.comment import CommentCreate, CommentUpdate


class CRUDComment(CRUDBase[Comment, CommentCreate, CommentUpdate]):
    def get(self, db: Session, id: UUID) -> Optional[Comment]:
        return db.query(Comment).filter(Comment.id == id).first()
    
    def get_by_task(self, db: Session, task_id: UUID) -> List[Comment]:
        return db.query(Comment).filter(Comment.task_id == task_id).all()
    
    def get_by_author(self, db: Session, author_id: UUID) -> List[Comment]:
        return db.query(Comment).filter(Comment.author_id == author_id).all()

comment = CRUDComment(Comment)
