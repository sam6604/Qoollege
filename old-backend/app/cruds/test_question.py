import random
from typing import Any
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, and_, select

from app.cruds.base import CRUDBase
from app.models.question import Question, QuestionStatus, Subject
from app.models.test import Test
from app.models.test_question import (
    TestQuestion,
    TestQuestionCreate,
)
from app.models.test_response import TestResponse


class CRUDTestQuestion(CRUDBase[TestQuestion, TestQuestionCreate, dict]):
    def get_by_test_id(self, db: Session, test_id: UUID) -> list[TestQuestion]:
        """Check if questions exist for a test."""
        statement = select(self.model).where(self.model.test_id == test_id)
        return db.exec(statement).all()

    def get_test_question_ids(self, db: Session, test_id: UUID) -> list[UUID]:
        """Return ordered question IDs for a test."""
        statement = (
            select(self.model.question_id)
            .where(self.model.test_id == test_id)
            .order_by(self.model.created_at)
        )
        return db.exec(statement).all()

    def get_single_test_question(
        self, db: Session, test_id: UUID, question_id: UUID, user_id: UUID | None = None
    ) -> dict[str, Any] | None:
        """Get specific question with user response if exists."""
        # Get the test question relationship
        test_question_stmt = select(self.model).where(
            and_(self.model.test_id == test_id, self.model.question_id == question_id)
        )
        test_question = db.exec(test_question_stmt).first()

        if not test_question:
            return None

        # Get the question details
        question_stmt = select(Question).where(Question.id == question_id)
        question = db.exec(question_stmt).first()

        if not question:
            return None

        result = {"question": question, "user_response": None}

        # Get user response if user_id provided
        if user_id:
            response_stmt = select(TestResponse).where(
                and_(
                    TestResponse.user_id == user_id,
                    TestResponse.test_id == test_id,
                    TestResponse.question_id == question_id,
                )
            )
            user_response = db.exec(response_stmt).first()
            result["user_response"] = user_response

        return result

    def generate_test_questions(self, db: Session, test_id: UUID, user: Any = None) -> list[TestQuestion]:
        """Generate TestQuestion entries based on test config and user subscription."""
        from app.api.routes.tests import calculate_question_count
        
        # Get the test
        test_stmt = select(Test).where(Test.id == test_id)
        test = db.exec(test_stmt).first()

        if not test or not test.config:
            return []

        # Check if questions already exist for this test
        existing_questions = self.get_by_test_id(db, test_id)
        if existing_questions:
            return existing_questions

        # Parse test config
        config = test.config
        subjects = config.get("subjects", [])
        subject_question_counts = config.get("subject_question_counts", {})

        generated_questions = []

        for subject_str in subjects:
            try:
                subject = Subject(subject_str.lower())
            except ValueError:
                continue  # Skip invalid subjects

            # Use per-subject counts if available, otherwise calculate or fallback
            if subject_question_counts and subject_str in subject_question_counts:
                num_questions = subject_question_counts[subject_str]
            elif user:
                num_questions = calculate_question_count(user, subject)
            else:
                # Fallback to config or default
                num_questions = config.get("number_of_questions", 10)

            # Query available questions for this subject
            available_questions_stmt = select(Question).where(
                and_(
                    Question.test_type == test.test_type,
                    Question.subject == subject.value,
                    Question.status == QuestionStatus.PUBLISHED,
                    Question.deleted_at.is_(None),
                )
            )
            available_questions = db.exec(available_questions_stmt).all()

            if not available_questions:
                continue  # Skip if no questions available for this subject

            # Randomly select questions
            selected_questions = random.sample(
                available_questions, min(num_questions, len(available_questions))
            )

            # Create TestQuestion entries for this subject
            subject_test_questions = []
            for question in selected_questions:
                test_question = TestQuestion(
                    test_id=test_id,
                    question_id=question.id
                )
                subject_test_questions.append(test_question)
            
            # Batch insert for this subject
            if subject_test_questions:
                db.add_all(subject_test_questions)
                generated_questions.extend(subject_test_questions)

        # Commit all questions at once
        if generated_questions:
            db.commit()
            # Refresh all objects to get their IDs and timestamps
            for test_question in generated_questions:
                db.refresh(test_question)

        return generated_questions

    def count_by_test_id(self, db: Session, test_id: UUID) -> int:
        """Count questions for a specific test."""
        statement = select(func.count(self.model.question_id)).where(
            self.model.test_id == test_id
        )
        return db.exec(statement).one()
    
    def get_questions_by_subject(self, db: Session, test_id: UUID) -> dict[str, list[UUID]]:
        """Return question IDs organized by subject."""
        # Get test questions with their associated question subjects
        statement = (
            select(self.model.question_id, Question.subject)
            .join(Question, self.model.question_id == Question.id)
            .where(self.model.test_id == test_id)
            .order_by(self.model.created_at)
        )
        
        results = db.exec(statement).all()
        
        # Organize by subject
        questions_by_subject = {}
        for question_id, subject in results:
            subject_str = subject.value if subject else "unknown"
            if subject_str not in questions_by_subject:
                questions_by_subject[subject_str] = []
            questions_by_subject[subject_str].append(question_id)
        
        return questions_by_subject
    
    def get_subject_progress(self, db: Session, test_id: UUID, user_id: UUID) -> dict[str, dict[str, int]]:
        """Get progress breakdown by subject."""
        # Get all questions with subjects
        questions_by_subject = self.get_questions_by_subject(db, test_id)
        
        # Get answered questions for this user
        answered_stmt = (
            select(TestResponse.question_id)
            .where(
                and_(TestResponse.user_id == user_id, TestResponse.test_id == test_id)
            )
        )
        answered_question_ids = set(db.exec(answered_stmt).all())
        
        # Calculate progress per subject
        subject_progress = {}
        for subject, question_ids in questions_by_subject.items():
            answered_count = sum(1 for qid in question_ids if qid in answered_question_ids)
            total_count = len(question_ids)
            
            subject_progress[subject] = {
                "total": total_count,
                "answered": answered_count,
                "percentage": round((answered_count / total_count * 100), 2) if total_count > 0 else 0
            }
        
        return subject_progress

    def get_session_progress_with_subjects(
        self, db: Session, test_id: UUID, user_id: UUID, user_test: Any = None, test_data: dict = None
    ) -> dict[str, Any]:
        """Get session progress and subject data in a single optimized call."""
        from app.cruds.user_test import user_test as crud_user_test
        from app.models.test import Test
        from app.models.user_test import UserTestStatus
        from datetime import datetime, timezone
        
        # Single query to get questions with subjects and answered status
        stmt = (
            select(
                self.model.question_id,
                Question.subject,
                TestResponse.question_id.label('answered_question_id')
            )
            .join(Question, self.model.question_id == Question.id)
            .outerjoin(
                TestResponse,
                and_(
                    TestResponse.question_id == self.model.question_id,
                    TestResponse.test_id == test_id,
                    TestResponse.user_id == user_id
                )
            )
            .where(self.model.test_id == test_id)
            .order_by(self.model.created_at)
        )
        
        results = db.exec(stmt).all()
        
        # Process results
        questions_by_subject = {}
        subject_progress = {}
        answered_question_ids = []
        
        for question_id, subject, answered_question_id in results:
            subject_str = subject.value if subject else "unknown"
            
            # Build questions by subject
            if subject_str not in questions_by_subject:
                questions_by_subject[subject_str] = []
                subject_progress[subject_str] = {"total": 0, "answered": 0}
            
            questions_by_subject[subject_str].append(question_id)
            subject_progress[subject_str]["total"] += 1
            
            # Track answered questions
            if answered_question_id:
                answered_question_ids.append(question_id)
                subject_progress[subject_str]["answered"] += 1
        
        # Calculate percentages
        for subject_data in subject_progress.values():
            total = subject_data["total"]
            answered = subject_data["answered"]
            subject_data["percentage"] = round((answered / total * 100), 2) if total > 0 else 0
        
        # Calculate overall progress
        total_questions = len(results)
        answered_count = len(answered_question_ids)
        progress_percentage = round((answered_count / total_questions * 100), 2) if total_questions > 0 else 0
        
        # Calculate time remaining if test is started
        time_remaining = None
        if user_test and user_test.started_at:
            # Use test_data if available, otherwise query database
            test_duration = None
            if test_data and test_data.get("total_duration"):
                test_duration = test_data["total_duration"]
            else:
                # Fallback to database query
                test_stmt = select(Test.total_duration).where(Test.id == test_id)
                test_duration = db.exec(test_stmt).first()
            
            if test_duration:
                elapsed_seconds = int(
                    (datetime.now(timezone.utc) - user_test.started_at.astimezone(timezone.utc)).total_seconds()
                )
                time_remaining = max(0, test_duration - elapsed_seconds)
        
        return {
            "progress": {
                "status": user_test.status if user_test else UserTestStatus.NOT_STARTED,
                "answered_question_ids": answered_question_ids,
                "total_questions": total_questions,
                "answered_count": answered_count,
                "progress_percentage": progress_percentage,
                "time_remaining_seconds": time_remaining,
                "started_at": user_test.started_at if user_test else None,
                "finished_at": user_test.finished_at if user_test else None,
            },
            "questions_by_subject": questions_by_subject,
            "subject_progress": subject_progress,
        }


test_question = CRUDTestQuestion(TestQuestion)
