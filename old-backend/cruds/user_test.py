from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlmodel import Session, and_, func, select

from app.cruds.base import CRUDBase
from app.models.test import Test
from app.models.test_response import TestResponse
from app.models.user_test import (
    UserTest,
    UserTestCreate,
    UserTestStatus,
    UserTestUpdate,
)


class CRUDUserTest(CRUDBase[UserTest, UserTestCreate, UserTestUpdate]):
    def get_by_user_and_test(
        self, db: Session, *, user_id: UUID, test_id: UUID
    ) -> UserTest | None:
        """Get UserTest record for a specific user and test."""
        statement = select(self.model).where(
            and_(self.model.user_id == user_id, self.model.test_id == test_id)
        )
        return db.exec(statement).first()

    def get_by_user(
        self, db: Session, *, user_id: UUID, skip: int = 0, limit: int = 100
    ) -> list[UserTest]:
        """Get all UserTest records for a specific user."""
        statement = (
            select(self.model)
            .where(self.model.user_id == user_id)
            .offset(skip)
            .limit(limit)
        )
        return db.exec(statement).all()

    def count_answered_questions(
        self, db: Session, *, user_id: UUID, test_id: UUID
    ) -> int:
        """Count how many questions a user has answered for a specific test."""
        statement = select(func.count(TestResponse.question_id)).where(
            and_(TestResponse.user_id == user_id, TestResponse.test_id == test_id)
        )
        result = db.exec(statement).first()
        return result or 0

    # Session Management Methods
    def initialize_test_session(
        self, db: Session, *, user_id: UUID, test_id: UUID
    ) -> UserTest:
        """Create/update UserTest record when test starts."""
        existing_user_test = self.get_by_user_and_test(
            db, user_id=user_id, test_id=test_id
        )

        if existing_user_test:
            # Update existing record if not already started
            if existing_user_test.status == UserTestStatus.NOT_STARTED:
                update_data = {
                    "status": UserTestStatus.IN_PROGRESS,
                    "started_at": datetime.now(timezone.utc),
                    "updated_at": datetime.now(timezone.utc),
                }
                return self.update(db, db_obj=existing_user_test, obj_in=update_data)
            return existing_user_test
        else:
            # Create new UserTest record
            create_data = UserTestCreate(
                user_id=user_id, test_id=test_id, status=UserTestStatus.IN_PROGRESS
            )
            new_user_test = self.create(db, obj_in=create_data)

            # Update with started_at timestamp
            update_data = {
                "started_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }
            return self.update(db, db_obj=new_user_test, obj_in=update_data)

    def get_session_progress(
        self, db: Session, *, user_id: UUID, test_id: UUID
    ) -> dict[str, Any]:
        """Return answered question IDs and progress information."""
        # Get UserTest record
        user_test = self.get_by_user_and_test(db, user_id=user_id, test_id=test_id)

        # Get answered question IDs
        answered_stmt = (
            select(TestResponse.question_id)
            .where(
                and_(TestResponse.user_id == user_id, TestResponse.test_id == test_id)
            )
            .order_by(TestResponse.created_at)
        )
        answered_question_ids = db.exec(answered_stmt).all()

        # Get total questions for this test
        from app.cruds.test_question import test_question

        total_questions = test_question.count_by_test_id(db, test_id)

        # Calculate time remaining if test is started
        time_remaining = None
        if user_test and user_test.started_at:
            time_remaining = self.calculate_time_remaining(
                db, user_id=user_id, test_id=test_id
            )

        return {
            "status": user_test.status if user_test else UserTestStatus.NOT_STARTED,
            "answered_question_ids": answered_question_ids,
            "total_questions": total_questions,
            "answered_count": len(answered_question_ids),
            "progress_percentage": round(
                (len(answered_question_ids) / total_questions * 100), 2
            )
            if total_questions > 0
            else 0,
            "time_remaining_seconds": time_remaining,
            "started_at": user_test.started_at if user_test else None,
            "finished_at": user_test.finished_at if user_test else None,
        }

    def calculate_time_remaining(
        self, db: Session, *, user_id: UUID, test_id: UUID
    ) -> int | None:
        """Calculate time remaining based on started_at + total_duration."""
        user_test = self.get_by_user_and_test(db, user_id=user_id, test_id=test_id)

        if not user_test or not user_test.started_at:
            return None

        # Get test to check total_duration
        test_stmt = select(Test).where(Test.id == test_id)
        test = db.exec(test_stmt).first()

        if not test or not test.total_duration:
            return None  # No time limit

        # Calculate elapsed time
        elapsed_seconds = int(
            (datetime.now(timezone.utc) - user_test.started_at.astimezone(timezone.utc)).total_seconds()
        )
        remaining_seconds = test.total_duration - elapsed_seconds

        return max(0, remaining_seconds)  # Don't return negative time

    def get_test_and_user_test(
        self, db: Session, *, test_id: UUID, user_id: UUID
    ) -> dict[str, Any]:
        """Get test and user_test data in a single optimized query."""
        from app.models.test import Test, TestVisibility
        
        # Single query with LEFT JOIN to get both test and user_test
        stmt = (
            select(
                Test.id,
                Test.test_type,
                Test.visibility,
                Test.created_by,
                Test.deleted_at,
                Test.config,
                Test.total_duration,
                self.model.status,
                self.model.started_at,
                self.model.finished_at,
                self.model.final_score,
                self.model.duration,
                self.model.created_at.label('user_test_created_at'),
                self.model.updated_at
            )
            .outerjoin(
                self.model,
                and_(
                    self.model.test_id == test_id,
                    self.model.user_id == user_id
                )
            )
            .where(Test.id == test_id)
        )
        
        result = db.exec(stmt).first()
        
        if not result:
            return {"test": None, "user_test": None}
        
        # Extract test data
        test_data = {
            "id": result.id,
            "test_type": result.test_type,
            "visibility": result.visibility,
            "created_by": result.created_by,
            "deleted_at": result.deleted_at,
            "config": result.config,
            "total_duration": result.total_duration
        }
        
        # Extract user_test data if exists
        user_test_data = None
        if result.status:  # If user_test exists
            user_test_data = {
                "status": result.status,
                "started_at": result.started_at,
                "finished_at": result.finished_at,
                "final_score": result.final_score,
                "duration": result.duration,
                "created_at": result.user_test_created_at,
                "updated_at": result.updated_at,
                "user_id": user_id,
                "test_id": test_id
            }
        
        return {"test": test_data, "user_test": user_test_data}

    # Test Completion Methods
    def submit_test(
        self, db: Session, *, user_id: UUID, test_id: UUID
    ) -> dict[str, Any]:
        """Handle test submission and evaluation."""
        # Get UserTest record
        user_test = self.get_by_user_and_test(db, user_id=user_id, test_id=test_id)

        if not user_test:
            raise ValueError("UserTest record not found")

        if user_test.status == UserTestStatus.COMPLETED:
            # Already completed, return existing summary
            return self.get_test_summary(db, user_id=user_id, test_id=test_id)

        # Evaluate all responses
        from app.cruds.test_response import test_response

        evaluation_result = test_response.bulk_evaluate_test(db, user_id, test_id)

        # Calculate final score
        score_result = test_response.calculate_score(db, user_id, test_id)

        # Mark test as completed
        completion_result = self.mark_test_completed(
            db, user_id=user_id, test_id=test_id, final_score=score_result["percentage"]
        )

        return {
            "submission_timestamp": completion_result.finished_at,
            "evaluation_summary": evaluation_result,
            "score_breakdown": score_result,
            "test_status": completion_result.status,
            "total_duration": completion_result.duration,
        }

    def mark_test_completed(
        self,
        db: Session,
        *,
        user_id: UUID,
        test_id: UUID,
        final_score: float | None = None,
    ) -> UserTest:
        """Update status to completed with final score."""
        user_test = self.get_by_user_and_test(db, user_id=user_id, test_id=test_id)

        if not user_test:
            raise ValueError("UserTest record not found")

        # Calculate duration if test was started
        duration = None
        if user_test.started_at:
            duration = int((datetime.now(timezone.utc) - user_test.started_at.astimezone(timezone.utc)).total_seconds())

        update_data = {
            "status": UserTestStatus.COMPLETED,
            "finished_at": datetime.now(timezone.utc),
            "final_score": int(final_score) if final_score is not None else None,
            "duration": duration,
            "updated_at": datetime.now(timezone.utc),
        }

        return self.update(db, db_obj=user_test, obj_in=update_data)

    def get_test_summary(
        self, db: Session, *, user_id: UUID, test_id: UUID
    ) -> dict[str, Any]:
        """Return completed test statistics."""
        user_test = self.get_by_user_and_test(db, user_id=user_id, test_id=test_id)

        if not user_test:
            return {"error": "UserTest record not found"}

        # Get test details
        test_stmt = select(Test).where(Test.id == test_id)
        test = db.exec(test_stmt).first()

        # Get detailed score breakdown
        from app.cruds.test_response import test_response

        score_breakdown = test_response.calculate_score(db, user_id, test_id)

        # Get progress information
        progress_info = self.get_session_progress(db, user_id=user_id, test_id=test_id)

        return {
            "test_id": test_id,
            "user_id": user_id,
            "test_type": test.test_type if test else None,
            "status": user_test.status,
            "started_at": user_test.started_at,
            "finished_at": user_test.finished_at,
            "duration_seconds": user_test.duration,
            "final_score_percentage": user_test.final_score,
            "questions_summary": {
                "total_questions": progress_info["total_questions"],
                "questions_answered": score_breakdown["questions_answered"],
                "questions_correct": score_breakdown["questions_correct"],
                "questions_incorrect": score_breakdown["questions_incorrect"],
            },
            "subject_breakdown": score_breakdown["subject_breakdown"],
            "completion_status": {
                "is_completed": user_test.status == UserTestStatus.COMPLETED,
                "completion_percentage": progress_info["progress_percentage"],
            },
        }

    def check_test_expiry(self, db: Session, *, user_id: UUID, test_id: UUID) -> bool:
        """Check if test has expired based on time limit."""
        time_remaining = self.calculate_time_remaining(
            db, user_id=user_id, test_id=test_id
        )

        if time_remaining is not None and time_remaining < 0:
            # Test has expired, mark as expired
            user_test = self.get_by_user_and_test(db, user_id=user_id, test_id=test_id)
            if user_test and user_test.status == UserTestStatus.IN_PROGRESS:
                update_data = {
                    "status": UserTestStatus.EXPIRED,
                    "finished_at": datetime.now(timezone.utc),
                    "updated_at": datetime.now(timezone.utc),
                }
                self.update(db, db_obj=user_test, obj_in=update_data)
            return True

        return False


user_test = CRUDUserTest(UserTest)
