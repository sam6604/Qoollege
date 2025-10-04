from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, and_, select

from app.cruds.base import CRUDBase
from app.models.question import Question
from app.models.test_response import (
    QuestionResponse,
    TestResponse,
    TestResponseCreate,
    TestResponseUpdate,
)
from app.services.response_validator import ValidationResult, response_validator


class CRUDTestResponse(CRUDBase[TestResponse, TestResponseCreate, TestResponseUpdate]):
    def save_response(
        self,
        db: Session,
        user_id: UUID,
        test_id: UUID,
        question_id: UUID,
        response_data: QuestionResponse,
        time_spent: int | None = None,
    ) -> tuple[TestResponse | None, ValidationResult]:
        """
        Save/update response with validation.

        Returns:
            Tuple of (TestResponse, ValidationResult)
        """
        # Validate the response data
        validation_result = response_validator.validate_response(
            db, question_id, response_data.model_dump()
        )

        if not validation_result.is_valid:
            return None, validation_result

        # Check if response already exists (upsert logic)
        existing_response = self.get_user_response(db, user_id, test_id, question_id)

        # Prepare response data for storage
        response_json = validation_result.response_data
        
        # Ensure datetime objects are converted to strings for JSON storage
        if isinstance(response_json, dict) and 'timestamp' in response_json:
            if hasattr(response_json['timestamp'], 'isoformat'):
                response_json['timestamp'] = response_json['timestamp'].isoformat()

        if existing_response:
            # Update existing response
            existing_response.response = response_json
            existing_response.updated_at = datetime.now(timezone.utc)
            if time_spent is not None:
                existing_response.time_spent = time_spent
            
            db.add(existing_response)
            db.commit()
            db.refresh(existing_response)
            return existing_response, validation_result
        else:
            # Create new response
            create_data = TestResponseCreate(
                user_id=user_id,
                test_id=test_id,
                question_id=question_id,
                response=response_json,
                time_spent=time_spent,
            )
            new_response = self.create(db, obj_in=create_data)
            return new_response, validation_result

    def get_user_response(
        self, db: Session, user_id: UUID, test_id: UUID, question_id: UUID
    ) -> TestResponse | None:
        """Retrieve typed response for user/question combination."""
        statement = select(self.model).where(
            and_(
                self.model.user_id == user_id,
                self.model.test_id == test_id,
                self.model.question_id == question_id,
            )
        )
        return db.exec(statement).first()

    def get_test_responses(
        self, db: Session, user_id: UUID, test_id: UUID
    ) -> list[TestResponse]:
        """Get all responses for a user's test."""
        statement = (
            select(self.model)
            .where(and_(self.model.user_id == user_id, self.model.test_id == test_id))
            .order_by(self.model.created_at)
        )
        return db.exec(statement).all()

    def get_all_test_responses(self, db: Session, test_id: UUID) -> list[TestResponse]:
        """Get all responses for a test (all users)."""
        statement = (
            select(self.model)
            .where(self.model.test_id == test_id)
            .order_by(self.model.user_id, self.model.created_at)
        )
        return db.exec(statement).all()

    def evaluate_response(self, db: Session, response: TestResponse) -> bool:
        """
        Evaluate a single response by comparing with correct answer.

        Returns:
            True if response is correct, False otherwise
        """
        # Get the question to access correct answer
        question_stmt = select(Question).where(Question.id == response.question_id)
        question = db.exec(question_stmt).first()

        if not question or not question.content:
            return False

        # Get correct answer from question content
        correct_answer = question.content.get("correct_answer", [])
        if not correct_answer:
            return False

        # Get user's answer from response
        if not response.response:
            return False

        user_answer = response.response.get("ans", [])
        if not isinstance(user_answer, list):
            return False

        # Sort both answers for comparison (order shouldn't matter for MCQ)
        correct_sorted = sorted(correct_answer)
        user_sorted = sorted(user_answer)

        is_correct = correct_sorted == user_sorted

        # Update response with evaluation result
        update_data = {
            "is_correct": is_correct,
            "evaluated_at": datetime.now(timezone.utc),
            "evaluation_metadata": {
                "correct_answer": correct_answer,
                "user_answer": user_answer,
                "evaluation_method": "exact_match",
            },
        }

        self.update(db, db_obj=response, obj_in=update_data)

        return is_correct

    def bulk_evaluate_test(
        self, db: Session, user_id: UUID, test_id: UUID
    ) -> dict[str, Any]:
        """
        Evaluate all responses for a user's test.

        Returns:
            Dictionary with evaluation summary
        """
        # Get all responses for the test
        responses = self.get_test_responses(db, user_id, test_id)

        if not responses:
            return {
                "total_questions": 0,
                "answered_questions": 0,
                "correct_answers": 0,
                "incorrect_answers": 0,
                "score_percentage": 0.0,
                "evaluation_completed_at": datetime.now(timezone.utc),
            }

        correct_count = 0
        evaluated_count = 0

        # Evaluate each response
        for response in responses:
            if response.is_correct is None:  # Not yet evaluated
                is_correct = self.evaluate_response(db, response)
                if is_correct:
                    correct_count += 1
                evaluated_count += 1
            else:  # Already evaluated
                if response.is_correct:
                    correct_count += 1
                evaluated_count += 1

        # Calculate score
        score_percentage = (
            (correct_count / evaluated_count * 100) if evaluated_count > 0 else 0.0
        )

        return {
            "total_questions": len(responses),
            "answered_questions": evaluated_count,
            "correct_answers": correct_count,
            "incorrect_answers": evaluated_count - correct_count,
            "score_percentage": round(score_percentage, 2),
            "evaluation_completed_at": datetime.now(timezone.utc),
        }

    def calculate_score(
        self, db: Session, user_id: UUID, test_id: UUID
    ) -> dict[str, Any]:
        """
        Calculate final test score based on evaluated responses.

        Returns:
            Dictionary with detailed scoring information
        """
        # Get all responses for the test
        responses = self.get_test_responses(db, user_id, test_id)

        if not responses:
            return {
                "total_score": 0,
                "max_possible_score": 0,
                "percentage": 0.0,
                "questions_answered": 0,
                "questions_correct": 0,
                "questions_incorrect": 0,
                "subject_breakdown": {},
            }

        # Get questions to analyze by subject
        question_ids = [r.question_id for r in responses]
        questions_stmt = select(Question).where(Question.id.in_(question_ids))
        questions = db.exec(questions_stmt).all()
        questions_dict = {q.id: q for q in questions}

        # Initialize counters
        total_correct = 0
        total_answered = 0
        subject_stats = {}

        # Process each response
        for response in responses:
            if response.is_correct is not None:  # Only count evaluated responses
                total_answered += 1
                question = questions_dict.get(response.question_id)

                if response.is_correct:
                    total_correct += 1

                # Track by subject
                if question and question.subject:
                    subject = question.subject.value
                    if subject not in subject_stats:
                        subject_stats[subject] = {
                            "total": 0,
                            "correct": 0,
                            "percentage": 0,
                        }

                    subject_stats[subject]["total"] += 1
                    if response.is_correct:
                        subject_stats[subject]["correct"] += 1

        # Calculate subject percentages
        for subject in subject_stats:
            stats = subject_stats[subject]
            if stats["total"] > 0:
                stats["percentage"] = round(stats["correct"] / stats["total"] * 100)

        # Calculate overall percentage
        percentage = (
            (total_correct / total_answered * 100) if total_answered > 0 else 0.0
        )

        return {
            "total_score": total_correct,
            "max_possible_score": total_answered,
            "percentage": round(percentage, 2),
            "questions_answered": total_answered,
            "questions_correct": total_correct,
            "questions_incorrect": total_answered - total_correct,
            "subject_breakdown": subject_stats,
        }

    def get_unanswered_questions(
        self, db: Session, user_id: UUID, test_id: UUID
    ) -> list[UUID]:
        """Get list of question IDs that user hasn't answered yet."""
        # Get all question IDs for the test
        from app.cruds.test_question import test_question

        all_question_ids = test_question.get_test_question_ids(db, test_id)

        # Get answered question IDs
        answered_stmt = select(self.model.question_id).where(
            and_(self.model.user_id == user_id, self.model.test_id == test_id)
        )
        answered_question_ids = db.exec(answered_stmt).all()

        # Return unanswered questions
        return [qid for qid in all_question_ids if qid not in answered_question_ids]

    def count_responses_by_test(self, db: Session, test_id: UUID) -> int:
        """Count total responses for a test across all users."""
        statement = select(func.count(self.model.user_id)).where(
            self.model.test_id == test_id
        )
        return db.exec(statement).one()


test_response = CRUDTestResponse(TestResponse)
