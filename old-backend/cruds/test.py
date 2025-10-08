from uuid import UUID
from datetime import datetime, timezone

from sqlalchemy import func
from sqlmodel import Session, and_, select

from app.cruds.base import CRUDBase
from app.cruds.user_test import user_test as crud_user_test
from app.models.question import TestType
from app.models.test import (
    Test,
    TestCreate,
    TestUpdate,
    TestVisibility,
    TestWithUserDataPublic,
)
from app.models.user_test import UserTestStatus


class CRUDTest(CRUDBase[Test, TestCreate, TestUpdate]):
    def get_by_creator(
        self, db: Session, *, creator_id: UUID, skip: int = 0, limit: int = 100
    ) -> list[Test]:
        """Get tests created by a specific user."""
        statement = (
            select(self.model)
            .where(
                and_(
                    self.model.created_by == creator_id, self.model.deleted_at.is_(None)
                )
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def count_by_creator(self, db: Session, *, creator_id: UUID) -> int:
        """Count tests created by a specific user (excluding deleted)."""
        statement = select(func.count(self.model.id)).where(
            and_(
                self.model.created_by == creator_id, self.model.deleted_at.is_(None)
            )
        )
        return db.exec(statement).one()

    def get_by_visibility(
        self,
        db: Session,
        *,
        visibility: TestVisibility,
        skip: int = 0,
        limit: int = 100,
    ) -> list[Test]:
        """Get tests by visibility."""
        statement = (
            select(self.model)
            .where(
                and_(
                    self.model.visibility == visibility, self.model.deleted_at.is_(None)
                )
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def get_by_test_type(
        self, db: Session, *, test_type: TestType, skip: int = 0, limit: int = 100
    ) -> list[Test]:
        """Get tests by test type."""
        statement = (
            select(self.model)
            .where(
                and_(self.model.test_type == test_type, self.model.deleted_at.is_(None))
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def create_test(self, db: Session, *, obj_in: TestCreate, creator_id: UUID) -> Test:
        """Create a new test with creator association."""
        obj_data = obj_in.model_dump()
        obj_data["created_by"] = creator_id

        db_obj = Test(**obj_data)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def get_user_active_tests(
        self, db: Session, *, user_id: UUID, skip: int = 0, limit: int = 100
    ) -> list[Test]:
        """Get tests that a user can access (public tests or tests they created)."""
        statement = (
            select(self.model)
            .where(
                and_(
                    self.model.deleted_at.is_(None),
                    (
                        (self.model.visibility == TestVisibility.PUBLIC)
                        | (self.model.created_by == user_id)
                    ),
                )
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def soft_delete(self, db: Session, *, id: UUID) -> Test | None:
        """Soft delete a test by setting deleted_at timestamp."""
        test = self.get(db, id=id)
        if test:
            test.deleted_at = datetime.now(timezone.utc)
            db.add(test)
            db.commit()
            db.refresh(test)
        return test

    def count_my_tests(
        self,
        db: Session,
        *,
        user_id: UUID,
        test_type: TestType,
    ) -> int:
        """Get total count of tests created by user for a given test type."""
        statement = (
            select(func.count(self.model.id))
            .where(
                and_(
                    self.model.created_by == user_id,
                    self.model.test_type == test_type,
                    self.model.deleted_at.is_(None),
                )
            )
        )
        return db.exec(statement).one()

    def get_my_tests_with_user_data(
        self,
        db: Session,
        *,
        user_id: UUID,
        test_type: TestType,
        skip: int = 0,
        limit: int = 100,
    ) -> list[TestWithUserDataPublic]:
        """Get tests created by user with comprehensive progress data."""
        # Get user's created tests filtered by test_type, sorted by latest first
        statement = (
            select(self.model)
            .where(
                and_(
                    self.model.created_by == user_id,
                    self.model.test_type == test_type,
                    self.model.deleted_at.is_(None),
                )
            )
            .order_by(self.model.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        tests = db.exec(statement).all()

        result = []
        for test in tests:
            # Get user test data (status, scores, timing)
            user_test_data = crud_user_test.get_by_user_and_test(
                db, user_id=user_id, test_id=test.id
            )

            # Check for test expiry if in progress
            if user_test_data and user_test_data.status == UserTestStatus.IN_PROGRESS:
                is_expired = crud_user_test.check_test_expiry(
                    db, user_id=user_id, test_id=test.id
                )
                if is_expired:
                    # Refresh user_test_data to get updated status
                    user_test_data = crud_user_test.get_by_user_and_test(
                        db, user_id=user_id, test_id=test.id
                    )

            # Count answered questions
            answered_count = crud_user_test.count_answered_questions(
                db, user_id=user_id, test_id=test.id
            )

            # Extract subjects from config
            subjects = test.config.get("subjects", []) if test.config else []

            # Calculate total questions from config
            total_questions = (
                test.config.get("number_of_questions", 0) if test.config else 0
            )
            if isinstance(subjects, list) and len(subjects) > 0:
                # Total questions = questions_per_subject * number_of_subjects
                total_questions = total_questions * len(subjects)

            # Build enhanced response
            test_with_data = TestWithUserDataPublic(
                id=test.id,
                test_type=test.test_type,
                total_duration=test.total_duration,
                subjects=subjects,
                created_at=test.created_at,
                updated_at=test.updated_at,
                user_status=user_test_data.status.value
                if user_test_data
                else "not_started",
                total_questions=total_questions,
                answered_questions=answered_count,
                final_score=user_test_data.final_score if user_test_data else None,
                started_at=user_test_data.started_at if user_test_data else None,
                finished_at=user_test_data.finished_at if user_test_data else None,
            )
            result.append(test_with_data)

        return result


test = CRUDTest(Test)
