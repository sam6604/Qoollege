from datetime import timezone
from uuid import UUID

from sqlalchemy import String, func
from sqlmodel import Session, and_, select

from app.cruds.base import CRUDBase
from app.models.question import (
    Difficulty,
    Question,
    QuestionCreate,
    QuestionStatus,
    QuestionUpdate,
    Subject,
    TestType,
)


class CRUDQuestion(CRUDBase[Question, QuestionCreate, QuestionUpdate]):
    def _build_filter_conditions(
        self,
        *,
        search_term: str | None = None,
        test_type: TestType | None = None,
        subject: Subject | None = None,
        category: str | None = None,
        difficulty: Difficulty | None = None,
        status: QuestionStatus | None = None,
        needs_cal: bool | None = None,
    ):
        """Build filter conditions to avoid duplication."""
        conditions = [self.model.deleted_at.is_(None)]
        if search_term:
            conditions.append(
                func.cast(self.model.content["question_text"], String).ilike(
                    f"%{search_term}%"
                )
            )
        if test_type:
            conditions.append(self.model.test_type == test_type)
        if subject:
            conditions.append(self.model.subject == subject)
        if category:
            conditions.append(self.model.category == category)
        if difficulty:
            conditions.append(self.model.difficulty == difficulty)
        if status:
            conditions.append(self.model.status == status)
        if needs_cal is not None:
            conditions.append(self.model.needs_cal == needs_cal)
        return conditions

    def get_by_filters(
        self,
        db: Session,
        *,
        search_term: str | None = None,
        test_type: TestType | None = None,
        subject: Subject | None = None,
        category: str | None = None,
        difficulty: Difficulty | None = None,
        status: QuestionStatus | None = None,
        needs_cal: bool | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> list[Question]:
        """Get questions by various filters with optional text search."""
        conditions = self._build_filter_conditions(
            search_term=search_term,
            test_type=test_type,
            subject=subject,
            category=category,
            difficulty=difficulty,
            status=status,
            needs_cal=needs_cal,
        )

        statement = select(self.model).where(and_(*conditions)).offset(skip).limit(limit)
        return db.exec(statement).all()

    def count_by_filters(
        self,
        db: Session,
        *,
        search_term: str | None = None,
        test_type: TestType | None = None,
        subject: Subject | None = None,
        category: str | None = None,
        difficulty: Difficulty | None = None,
        status: QuestionStatus | None = None,
        needs_cal: bool | None = None,
    ) -> int:
        """Count questions by various filters with optional text search."""
        conditions = self._build_filter_conditions(
            search_term=search_term,
            test_type=test_type,
            subject=subject,
            category=category,
            difficulty=difficulty,
            status=status,
            needs_cal=needs_cal,
        )

        statement = select(func.count(self.model.id)).where(and_(*conditions))
        return db.exec(statement).one()

    def get_with_count_by_filters(
        self,
        db: Session,
        *,
        search_term: str | None = None,
        test_type: TestType | None = None,
        subject: Subject | None = None,
        category: str | None = None,
        difficulty: Difficulty | None = None,
        status: QuestionStatus | None = None,
        needs_cal: bool | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> tuple[list[Question], int]:
        """Get questions and count in optimized way to reduce database calls."""
        conditions = self._build_filter_conditions(
            search_term=search_term,
            test_type=test_type,
            subject=subject,
            category=category,
            difficulty=difficulty,
            status=status,
            needs_cal=needs_cal,
        )

        # Get count first (lighter query)
        count_statement = select(func.count(self.model.id)).where(and_(*conditions))
        count = db.exec(count_statement).one()

        # Only get data if count > 0
        if count == 0:
            return [], 0

        # Get data with efficient query
        data_statement = select(self.model).where(and_(*conditions)).offset(skip).limit(limit)
        questions = db.exec(data_statement).all()

        return questions, count

    def get_by_category(
        self, db: Session, category: str, *, skip: int = 0, limit: int = 100
    ) -> list[Question]:
        """Get questions by category."""
        statement = (
            select(self.model)
            .where(
                and_(
                    self.model.category == category,
                    self.model.deleted_at.is_(None)
                )
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def get_published(
        self, db: Session, *, skip: int = 0, limit: int = 100
    ) -> list[Question]:
        """Get only published questions."""
        statement = (
            select(self.model)
            .where(
                and_(
                    self.model.status == QuestionStatus.PUBLISHED,
                    self.model.deleted_at.is_(None)
                )
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def search_by_content(
        self, db: Session, search_term: str, *, skip: int = 0, limit: int = 100
    ) -> list[Question]:
        """Search questions by content (question text)."""
        # Using JSON search - this is PostgreSQL specific
        statement = (
            select(self.model)
            .where(
                and_(
                    func.cast(self.model.content["question_text"], String).ilike(
                        f"%{search_term}%"
                    ),
                    self.model.deleted_at.is_(None)
                )
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def get_by_question_text(self, db: Session, question_text: str) -> Question | None:
        """Get a question by its exact question text."""
        statement = select(self.model).where(
            and_(
                func.cast(self.model.content["question_text"], String) == question_text,
                self.model.deleted_at.is_(None)
            )
        )
        return db.exec(statement).first()

    def soft_delete(self, db: Session, *, id: UUID) -> Question | None:
        """Soft delete a question by setting deleted_at timestamp."""
        question = self.get(db, id=id)
        if question:
            from datetime import datetime

            question.deleted_at = datetime.now(timezone.utc)
            db.add(question)
            db.commit()
            db.refresh(question)
        return question


question = CRUDQuestion(Question)
