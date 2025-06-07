from typing import Optional, List
from datetime import datetime
from uuid import UUID

from sqlmodel import Session, select

from app.cruds.base import CRUDBase
from app.models.sat_attempt import SATAttempt
from app.schemas.sat_attempt import SATAttemptCreate, SATAttemptUpdate, SATStatsPublic


class CRUDSATAttempt(CRUDBase[SATAttempt, SATAttemptCreate, SATAttemptUpdate]):
    def get(self, db: Session, id: UUID) -> Optional[SATAttempt]:
        return db.exec(select(SATAttempt).where(SATAttempt.id == id)).first()

    def get_by_user(self, db: Session, user_id: UUID) -> List[SATAttempt]:
        return db.exec(select(SATAttempt).where(SATAttempt.user_id == user_id)).all()

    def get_by_question(self, db: Session, question_id: UUID) -> List[SATAttempt]:
        return db.exec(select(SATAttempt).where(SATAttempt.question_id == question_id)).all()
    
    def get_multi(self, db: Session, user_id: UUID) -> List[SATAttempt]:
        return db.exec(select(SATAttempt).where(SATAttempt.user_id == user_id)).all()
    
    def get_by_date_range(self, db: Session, user_id: UUID, start_date: datetime, end_date: datetime) -> List[SATAttempt]:
        return db.exec(select(SATAttempt).where(SATAttempt.user_id == user_id, SATAttempt.timestamp >= start_date, SATAttempt.timestamp <= end_date)).all()
    
    def get_user_stats(self, db: Session, *, user_id: UUID) -> SATStatsPublic:
        attempts = db.exec(select(SATAttempt).where(SATAttempt.user_id == user_id)).all()

        total_attempted = len(attempts)
        total_correct = sum(1 for att in attempts if att.is_correct is True) # Ensure is_correct is explicitly True
        total_incorrect = sum(1 for att in attempts if att.is_correct is False) # Ensure is_correct is explicitly False

        # Accuracy calculation
        if total_attempted > 0:
            accuracy = (total_correct / total_attempted) * 100
        else:
            accuracy = 0.0

        return SATStatsPublic(
            total_attempted=total_attempted,
            total_correct=total_correct,
            total_incorrect=total_incorrect, # This is actually total_wrong, not (total - correct) if some are not graded
            accuracy=accuracy,
        )
    
    def create(self, db: Session, *, obj_in: SATAttemptCreate, is_correct: bool = False, user_id: UUID) -> SATAttempt:
        db_obj = SATAttempt(**obj_in.model_dump(), is_correct=is_correct, user_id=user_id)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

sat_attempt = CRUDSATAttempt(SATAttempt)