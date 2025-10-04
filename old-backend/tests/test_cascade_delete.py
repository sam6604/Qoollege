"""
Database-level tests for cascade delete functionality.

Tests verify that when a Program is deleted, all related entities
are properly cascade deleted:
- PIQs associated with the program
- PIQSubmissions associated with those PIQs
- PIQDrafts associated with those submissions
- UserContextQNAs associated with those submissions
"""

import pytest
import uuid
from datetime import datetime
from sqlalchemy import create_engine, text, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from sqlalchemy.exc import IntegrityError

from app.models import SQLModel
from app.models.university import University, Program, PricingType
from app.models.piq_essay import PIQ, PIQSubmission, PIQDraft, UserContextQNA
from app.models.user import User


class TestCascadeDeleteDatabase:
    """Test cascade delete functionality with actual database operations."""

    @pytest.fixture(scope="function")
    def test_db_engine(self):
        """Create a test database engine with in-memory SQLite."""
        engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )

        # Enable foreign key constraints in SQLite
        @event.listens_for(engine, "connect")
        def set_sqlite_pragma(dbapi_connection, connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        # Create all tables
        SQLModel.metadata.create_all(engine)

        return engine

    @pytest.fixture(scope="function")
    def test_db_session(self, test_db_engine):
        """Create a test database session."""
        TestingSessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=test_db_engine
        )
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    @pytest.fixture
    def sample_user(self, test_db_session):
        """Create a sample user for testing."""
        user = User(
            id=uuid.uuid4(),
            name="Test User",
            email="test@example.com",
            password_hash="hashed_password"
        )
        test_db_session.add(user)
        test_db_session.commit()
        test_db_session.refresh(user)
        return user

    @pytest.fixture
    def sample_university(self, test_db_session, sample_user):
        """Create a sample university for testing."""
        university = University(
            id=uuid.uuid4(),
            s_card_id=12345,
            name="Test University",
            version="1.0",
            website="https://test.edu",
            latitude=40.7128,
            longitude=-74.0060,
            address="123 Test St",
            city="Test City",
            state="NY",
            region="Northeast",
            division="Test Division",
            ownership="public",
            created_by=sample_user.id
        )
        test_db_session.add(university)
        test_db_session.commit()
        test_db_session.refresh(university)
        return university

    @pytest.fixture
    def sample_program(self, test_db_session, sample_university):
        """Create a sample program for testing."""
        program = Program(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            title="Computer Science",
            level=4,
            credits=120,
            pricing_type=PricingType.CREDIT_BASED.value
        )
        test_db_session.add(program)
        test_db_session.commit()
        test_db_session.refresh(program)
        return program

    def test_cascade_delete_program_with_piqs(self, test_db_session, sample_program, sample_user):
        """Test that deleting a program cascades to delete associated PIQs."""
        # Create PIQ associated with the program
        piq = PIQ(
            id=uuid.uuid4(),
            university_id=sample_program.university_id,
            program_id=sample_program.id,
            question="What motivates you to study Computer Science?",
            word_limit=500,
            created_by=sample_user.id
        )
        test_db_session.add(piq)
        test_db_session.commit()

        # Verify PIQ exists
        assert test_db_session.query(PIQ).filter(PIQ.program_id == sample_program.id).count() == 1

        # Delete the program
        test_db_session.delete(sample_program)
        test_db_session.commit()

        # Verify PIQ was cascade deleted
        assert test_db_session.query(PIQ).filter(PIQ.program_id == sample_program.id).count() == 0
        assert test_db_session.query(Program).filter(Program.id == sample_program.id).count() == 0

    def test_cascade_delete_complete_chain(self, test_db_session, sample_program, sample_user):
        """Test complete cascade delete chain: Program → PIQ → Submission → Draft + Context."""
        # Create PIQ
        piq = PIQ(
            id=uuid.uuid4(),
            university_id=sample_program.university_id,
            program_id=sample_program.id,
            question="Describe your academic goals",
            word_limit=400,
            created_by=sample_user.id
        )
        test_db_session.add(piq)
        test_db_session.flush()

        # Create PIQ Submission
        submission = PIQSubmission(
            id=uuid.uuid4(),
            user_id=sample_user.id,
            piq_id=piq.id,
            generation_status="complete"
        )
        test_db_session.add(submission)
        test_db_session.flush()

        # Create PIQ Draft
        draft = PIQDraft(
            id=uuid.uuid4(),
            submission_id=submission.id,
            content="This is my draft response to the PIQ question."
        )
        test_db_session.add(draft)

        # Create User Context QNA
        context_qna = UserContextQNA(
            id=uuid.uuid4(),
            piq_submission_id=submission.id,
            question="What are your career goals?",
            answer="I want to become a software engineer."
        )
        test_db_session.add(context_qna)
        test_db_session.commit()

        # Verify all entities exist
        assert test_db_session.query(Program).filter(Program.id == sample_program.id).count() == 1
        assert test_db_session.query(PIQ).filter(PIQ.id == piq.id).count() == 1
        assert test_db_session.query(PIQSubmission).filter(PIQSubmission.id == submission.id).count() == 1
        assert test_db_session.query(PIQDraft).filter(PIQDraft.id == draft.id).count() == 1
        assert test_db_session.query(UserContextQNA).filter(UserContextQNA.id == context_qna.id).count() == 1

        # Delete the program
        test_db_session.delete(sample_program)
        test_db_session.commit()

        # Verify entire chain was cascade deleted
        assert test_db_session.query(Program).filter(Program.id == sample_program.id).count() == 0
        assert test_db_session.query(PIQ).filter(PIQ.id == piq.id).count() == 0
        assert test_db_session.query(PIQSubmission).filter(PIQSubmission.id == submission.id).count() == 0
        assert test_db_session.query(PIQDraft).filter(PIQDraft.id == draft.id).count() == 0
        assert test_db_session.query(UserContextQNA).filter(UserContextQNA.id == context_qna.id).count() == 0

    def test_cascade_delete_multiple_piqs(self, test_db_session, sample_program, sample_user):
        """Test deleting program with multiple PIQs and their submissions."""
        # Create multiple PIQs for the same program
        piq1 = PIQ(
            id=uuid.uuid4(),
            university_id=sample_program.university_id,
            program_id=sample_program.id,
            question="PIQ Question 1",
            word_limit=300,
            created_by=sample_user.id
        )

        piq2 = PIQ(
            id=uuid.uuid4(),
            university_id=sample_program.university_id,
            program_id=sample_program.id,
            question="PIQ Question 2",
            word_limit=400,
            created_by=sample_user.id
        )

        test_db_session.add_all([piq1, piq2])
        test_db_session.flush()

        # Create submissions for both PIQs
        submission1 = PIQSubmission(
            id=uuid.uuid4(),
            user_id=sample_user.id,
            piq_id=piq1.id
        )

        submission2 = PIQSubmission(
            id=uuid.uuid4(),
            user_id=sample_user.id,
            piq_id=piq2.id
        )

        test_db_session.add_all([submission1, submission2])
        test_db_session.commit()

        # Verify all entities exist
        assert test_db_session.query(PIQ).filter(PIQ.program_id == sample_program.id).count() == 2
        assert test_db_session.query(PIQSubmission).filter(
            PIQSubmission.piq_id.in_([piq1.id, piq2.id])
        ).count() == 2

        # Delete the program
        test_db_session.delete(sample_program)
        test_db_session.commit()

        # Verify all related entities were deleted
        assert test_db_session.query(PIQ).filter(PIQ.program_id == sample_program.id).count() == 0
        assert test_db_session.query(PIQSubmission).filter(
            PIQSubmission.piq_id.in_([piq1.id, piq2.id])
        ).count() == 0

    def test_cascade_delete_preserves_unrelated_data(self, test_db_session, sample_university, sample_user):
        """Test that cascade delete only affects related data, not unrelated entities."""
        # Create two programs
        program1 = Program(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            title="Computer Science",
            level=4,
            credits=120,
            pricing_type=PricingType.CREDIT_BASED.value
        )

        program2 = Program(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            title="Mathematics",
            level=4,
            credits=124,
            pricing_type=PricingType.FLAT_FEE.value,
            flat_fee_in_state=15000.0,
            flat_fee_out_of_state=25000.0
        )

        test_db_session.add_all([program1, program2])
        test_db_session.flush()

        # Create PIQs for both programs
        piq1 = PIQ(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            program_id=program1.id,
            question="CS Question",
            created_by=sample_user.id
        )

        piq2 = PIQ(
            id=uuid.uuid4(),
            university_id=sample_university.id,
            program_id=program2.id,
            question="Math Question",
            created_by=sample_user.id
        )

        test_db_session.add_all([piq1, piq2])
        test_db_session.commit()

        # Verify both programs and PIQs exist
        assert test_db_session.query(Program).count() == 2
        assert test_db_session.query(PIQ).count() == 2

        # Delete only program1
        test_db_session.delete(program1)
        test_db_session.commit()

        # Verify only program1 and its PIQ were deleted
        assert test_db_session.query(Program).filter(Program.id == program1.id).count() == 0
        assert test_db_session.query(PIQ).filter(PIQ.id == piq1.id).count() == 0

        # Verify program2 and its PIQ still exist
        assert test_db_session.query(Program).filter(Program.id == program2.id).count() == 1
        assert test_db_session.query(PIQ).filter(PIQ.id == piq2.id).count() == 1

    def test_program_deletion_without_piqs(self, test_db_session, sample_program):
        """Test that programs without PIQs can be deleted normally."""
        program_id = sample_program.id

        # Verify program exists and has no PIQs
        assert test_db_session.query(Program).filter(Program.id == program_id).count() == 1
        assert test_db_session.query(PIQ).filter(PIQ.program_id == program_id).count() == 0

        # Delete the program
        test_db_session.delete(sample_program)
        test_db_session.commit()

        # Verify program was deleted
        assert test_db_session.query(Program).filter(Program.id == program_id).count() == 0

    def test_piq_orphan_prevention(self, test_db_session, sample_program, sample_user):
        """Test that PIQs cannot exist without a valid program (referential integrity)."""
        # This test verifies foreign key constraints are working
        invalid_program_id = uuid.uuid4()

        # Try to create PIQ with non-existent program_id
        piq = PIQ(
            id=uuid.uuid4(),
            university_id=sample_program.university_id,
            program_id=invalid_program_id,  # Non-existent program
            question="Invalid PIQ",
            created_by=sample_user.id
        )

        test_db_session.add(piq)

        # This should fail due to foreign key constraint
        with pytest.raises((IntegrityError, Exception)):  # SQLite/other databases
            test_db_session.commit()

        # Rollback the failed transaction
        test_db_session.rollback()


class TestCascadeDeletePerformance:
    """Test performance aspects of cascade delete operations."""

    @pytest.fixture(scope="function")
    def test_db_engine(self):
        """Create a test database engine."""
        engine = create_engine("sqlite:///:memory:")
        SQLModel.metadata.create_all(engine)
        return engine

    @pytest.fixture(scope="function")
    def test_db_session(self, test_db_engine):
        """Create a test database session."""
        TestingSessionLocal = sessionmaker(bind=test_db_engine)
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    def test_bulk_cascade_delete_performance(self, test_db_session):
        """Test performance of cascade delete with many related entities."""
        # This test ensures cascade delete performs reasonably with larger datasets

        # Create test user
        user = User(
            id=uuid.uuid4(),
            name="Performance Test User",
            email="perf@test.com",
            password_hash="hash"
        )
        test_db_session.add(user)

        # Create test university
        university = University(
            id=uuid.uuid4(),
            s_card_id=99999,
            name="Performance Test University",
            version="1.0",
            website="https://perf.edu",
            latitude=0.0,
            longitude=0.0,
            address="Perf St",
            city="Perf City",
            state="XX",
            region="Test",
            division="Test",
            ownership="test",
            created_by=user.id
        )
        test_db_session.add(university)

        # Create test program
        program = Program(
            id=uuid.uuid4(),
            university_id=university.id,
            title="Performance Test Program",
            level=4,
            credits=120,
            pricing_type=PricingType.UNKNOWN.value
        )
        test_db_session.add(program)
        test_db_session.flush()

        # Create multiple PIQs with submissions and drafts
        entities_created = 0
        for i in range(10):  # Create 10 PIQs
            piq = PIQ(
                id=uuid.uuid4(),
                university_id=university.id,
                program_id=program.id,
                question=f"Performance test question {i}",
                created_by=user.id
            )
            test_db_session.add(piq)
            test_db_session.flush()
            entities_created += 1

            # Create 3 submissions per PIQ
            for j in range(3):
                submission = PIQSubmission(
                    id=uuid.uuid4(),
                    user_id=user.id,
                    piq_id=piq.id
                )
                test_db_session.add(submission)
                test_db_session.flush()
                entities_created += 1

                # Create 2 drafts per submission
                for k in range(2):
                    draft = PIQDraft(
                        id=uuid.uuid4(),
                        submission_id=submission.id,
                        content=f"Draft {k} for submission {j} of PIQ {i}"
                    )
                    test_db_session.add(draft)
                    entities_created += 1

        test_db_session.commit()

        # Verify entities were created (10 PIQs + 30 submissions + 60 drafts = 100 entities)
        expected_entities = 10 + (10 * 3) + (10 * 3 * 2)  # 100 entities
        assert entities_created == expected_entities

        # Record start time
        start_time = datetime.now()

        # Delete the program (should cascade delete all related entities)
        test_db_session.delete(program)
        test_db_session.commit()

        # Record end time
        end_time = datetime.now()
        delete_duration = (end_time - start_time).total_seconds()

        # Verify all entities were deleted
        assert test_db_session.query(Program).filter(Program.id == program.id).count() == 0
        assert test_db_session.query(PIQ).filter(PIQ.program_id == program.id).count() == 0

        # Performance assertion (should complete in reasonable time)
        assert delete_duration < 5.0, f"Cascade delete took too long: {delete_duration} seconds"

        print(f"Cascade delete of {expected_entities} entities completed in {delete_duration:.3f} seconds")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])