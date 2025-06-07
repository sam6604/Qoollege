from datetime import datetime, timedelta
from typing import Optional
from sqlmodel import select, func, and_, or_
from sqlalchemy.orm import Session
from app.models.sat_question import SATQuestion
from app.schemas.sat_question import SATQuestionCreate, SATQuestionUpdate
from app.models.sat_attempt import SATAttempt
from app.cruds.base import CRUDBase
from uuid import UUID


class CRUDSATQuestion(CRUDBase[SATQuestion, SATQuestionCreate, SATQuestionUpdate]):
    def get_next_for_user(self, db: Session, *, user_id: UUID, grade: str) -> Optional[SATQuestion]:
        # Get the timestamp for 7 days ago
        seven_days_ago = datetime.utcnow() - timedelta(days=7)

        # Subquery to get the latest attempt timestamp for each question by this user
        latest_attempts = (
            select(
                SATAttempt.question_id,
                func.max(SATAttempt.timestamp).label('last_attempt')
            )
            .where(SATAttempt.user_id == user_id)
            .group_by(SATAttempt.question_id)
            .subquery()
        )

        # Main query to get questions that either:
        # 1. Have no attempts (not in latest_attempts)
        # 2. Last attempt was more than 7 days ago
        stmt = (
            select(self.model)
            .outerjoin(
                latest_attempts,
                self.model.id == latest_attempts.c.question_id
            )
            .where(
                or_(
                    latest_attempts.c.last_attempt == None,
                    latest_attempts.c.last_attempt < seven_days_ago
                )
            )
        )

        # Add grade filter if specified
        if grade:
            stmt = stmt.where(self.model.grade == grade)

        # Get a random question meeting the criteria
        next_question = db.exec(stmt.order_by(func.random())).first()

        return next_question

sat_question = CRUDSATQuestion(SATQuestion)

