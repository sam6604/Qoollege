import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session

from app.api.deps import get_current_student_user, get_db
from app.core.logging import get_logger
from app.cruds.test import test as crud_test
from app.cruds.test_question import test_question as crud_test_question
from app.cruds.user_test import user_test as crud_user_test
from app.cruds.test_response import test_response as crud_test_response
from app.models.question import Subject, TestType
from app.models.test import (
    QuestionWithResponse,
    SingleQuestionResponse,
    SubjectProgress,
    TestCreate,
    TestCreateRequest,
    TestEvaluationSummary,
    TestProgressInfo,
    TestPublic,
    TestResultsSummary,
    TestSessionResponse,
    TestSubmissionResponse,
    TestsWithUserDataPublic,
    TestVisibility,
)
from app.models.test_response import (
    SaveResponseRequest,
    SaveResponseResponse,
)
from app.models.user import User
from app.models.user_test import UserTestStatus

router = APIRouter(prefix="/tests", tags=["Tests"])
logger = get_logger("tests_routes")


@router.get("/can-create")
def can_create_test(
    *,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_student_user),
) -> dict:
    """
    Check if user can create a new test.
    Returns creation status and remaining tests for non-paid users.
    """
    logger.info("Checking test creation eligibility", user_id=current_user.id, is_premium=current_user.has_active_account())
    
    if current_user.has_active_account():
        logger.info("Premium user test creation approved", user_id=current_user.id)
        return {
            "can_create": True,
            "is_premium": True,
            "remaining_tests": None,
            "message": "Premium user - unlimited test creation"
        }
    
    existing_tests_count = crud_test.count_by_creator(db, creator_id=current_user.id)
    remaining_tests = max(0, 3 - existing_tests_count)
    
    logger.info("Free user test creation check", user_id=current_user.id, existing_tests=existing_tests_count, remaining_tests=remaining_tests)
    
    return {
        "can_create": remaining_tests > 0,
        "is_premium": False,
        "remaining_tests": remaining_tests,
        "message": f"Free user - {remaining_tests} tests remaining" if remaining_tests > 0 
                  else "Test creation limit reached. Upgrade to premium for unlimited tests."
    }


def calculate_question_count(user: User, subject: Subject) -> int:
    """Calculate number of questions per subject based on subscription status."""
    # Check if user has active account (subscription or one-time purchase)
    if user.has_active_account():
        if subject == Subject.EBRW:
            return 54
        if subject == Subject.MATH:
            return 44
        return 30
    else:
        return 10


def calculate_duration(subjects: list[Subject], questions_per_subject: int) -> int:
    """Calculate total test duration in seconds based on subjects and question count."""
    total_duration = 0

    for subject in subjects:
        if subject == Subject.EBRW:
            # 71 seconds per question for EBRW
            total_duration += questions_per_subject * 71
        elif subject == Subject.MATH:
            # 95 seconds per question for Math
            total_duration += questions_per_subject * 95
        else:
            # Default 60 seconds per question for other subjects
            total_duration += questions_per_subject * 60

    return total_duration


@router.post("/", response_model=TestPublic)
def create_test(
    *,
    db: Session = Depends(get_db),
    test_request: TestCreateRequest,
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Create a new test with business logic validation.
    Only accessible by users with STUDENT role.

    Business Logic:
    - test_type defaults to SAT and is mandatory
    - subjects array from user (at least 1 required)
    - For SAT: if subjects empty/null, defaults to both EBRW and MATH
    - For SAT: subjects must contain at least EBRW or MATH (or both)
    - Question count depends on subscription status (10 if active, 5 if inactive)
    - Duration calculated based on subjects (EBRW: 71s/question, MATH: 95s/question)
    - Visibility is always PRIVATE
    - Test creation limit: 3 tests for non-paid users, unlimited for paid users
    """

    logger.info("Creating new test", user_id=current_user.id, test_type=test_request.test_type, subjects=test_request.subjects)
    
    # Check test creation limit for non-paid users
    if not current_user.has_active_account():
        existing_tests_count = crud_test.count_by_creator(db, creator_id=current_user.id)
        if existing_tests_count >= 3:
            logger.warning("Test creation limit exceeded", user_id=current_user.id, existing_tests=existing_tests_count)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Test creation limit reached. Upgrade to premium to create unlimited tests."
            )

    try:
        # Validate and get subjects using business logic
        subjects = test_request.get_validated_subjects()
        logger.info("Test subjects validated", user_id=current_user.id, validated_subjects=[s.value for s in subjects])
    except ValueError as e:
        logger.error("Test subject validation failed", user_id=current_user.id, error=str(e))
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    # Calculate question count and duration per subject based on subscription
    total_duration = 0
    subject_question_counts = {}
    
    for subject in subjects:
        questions_count = calculate_question_count(current_user, subject)
        subject_question_counts[subject.value] = questions_count
        
        # Add duration for this subject
        if subject == Subject.EBRW:
            total_duration += questions_count * 71
        elif subject == Subject.MATH:
            total_duration += questions_count * 95
        else:
            total_duration += questions_count * 60

    # Use the first subject's question count for backward compatibility in config
    # (This is used by the old question generation logic)
    questions_per_subject = calculate_question_count(current_user, subjects[0])

    # Build the config without test_type and total_duration (now separate columns)
    config = {
        "subjects": [subject.value for subject in subjects],
        "number_of_questions": questions_per_subject,
        "subject_question_counts": subject_question_counts,  # New: per-subject counts
    }

    # Create TestCreate object with calculated values
    test_create = TestCreate(
        test_type=test_request.test_type,
        total_duration=total_duration,
        config=config,
        visibility=TestVisibility.PRIVATE,  # Always private
    )

    # Create the test
    test = crud_test.create_test(db, obj_in=test_create, creator_id=current_user.id)
    logger.info("Test created successfully", user_id=current_user.id, test_id=test.id, duration=total_duration, questions_per_subject=questions_per_subject)
    return test


@router.get("/my-tests", response_model=TestsWithUserDataPublic)
def read_my_tests(
    *,
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, le=100),
    test_type: TestType = Query(default=TestType.SAT),
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Retrieve tests created by the current user with comprehensive progress data.
    Only accessible by users with STUDENT role.

    Returns enhanced test data including:
    - Basic test info (type, duration, subjects)
    - User progress (status, answered/total questions)
    - Timing data (started_at, finished_at)
    - Score data (final_score if completed)
    """
    logger.info("Fetching user tests", user_id=current_user.id, test_type=test_type, skip=skip, limit=limit)
    
    tests_with_data = crud_test.get_my_tests_with_user_data(
        db, user_id=current_user.id, test_type=test_type, skip=skip, limit=limit
    )
    
    # Get total count from database
    total_count = crud_test.count_my_tests(
        db, user_id=current_user.id, test_type=test_type
    )

    logger.info("User tests retrieved", user_id=current_user.id, count=total_count, returned=len(tests_with_data))
    return TestsWithUserDataPublic(data=tests_with_data, count=total_count)


@router.get("/{test_id}", response_model=TestPublic)
def read_test(
    *,
    db: Session = Depends(get_db),
    test_id: str,
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get test by ID.
    User can access public tests or tests they created.
    Only accessible by users with STUDENT role.
    """
    logger.info("Fetching test details", test_id=test_id, user_id=current_user.id)
    
    test = crud_test.get(db, id=test_id)
    if not test:
        logger.warning("Test not found", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test not found"
        )

    # Check if user can access this test
    if test.visibility == TestVisibility.PRIVATE and test.created_by != current_user.id:
        logger.warning("Unauthorized test access attempt", test_id=test_id, user_id=current_user.id, creator_id=test.created_by)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this test",
        )

    if test.deleted_at:
        logger.warning("Access to deleted test attempted", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test has been deleted"
        )

    logger.info("Test details retrieved successfully", test_id=test_id, user_id=current_user.id)
    return test


@router.delete("/{test_id}", response_model=TestPublic)
def delete_test(
    *,
    db: Session = Depends(get_db),
    test_id: str,
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Soft delete a test.
    Only the creator can delete their own tests.
    Only accessible by users with STUDENT role.
    """
    logger.info("Attempting to delete test", test_id=test_id, user_id=current_user.id)
    
    test = crud_test.get(db, id=test_id)
    if not test:
        logger.warning("Test not found for deletion", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test not found"
        )

    # Check if user is the creator
    if test.created_by != current_user.id:
        logger.warning("Unauthorized test deletion attempt", test_id=test_id, user_id=current_user.id, creator_id=test.created_by)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this test",
        )

    if test.deleted_at:
        logger.warning("Attempted to delete already deleted test", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Test has already been deleted",
        )

    test = crud_test.soft_delete(db, id=uuid.UUID(test_id))
    logger.info("Test deleted successfully", test_id=test_id, user_id=current_user.id)
    return test


@router.get("/{test_id}/session", response_model=TestSessionResponse)
def get_test_session(
    *,
    db: Session = Depends(get_db),
    test_id: str,
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get or initialize a test session.

    This endpoint handles all test states:
    - Not started: Returns test info with question IDs, initializes if needed
    - In progress: Returns current progress and remaining time
    - Completed: Returns test results and score breakdown
    - Expired: Returns expired status with partial results

    Business Logic:
    - Generates TestQuestion entries on first access if they don't exist
    - Creates/updates UserTest record to track session
    - Checks time expiry and updates status accordingly
    - Returns lightweight response without question content
    """

    logger.info("Getting test session", test_id=test_id, user_id=current_user.id)
    
    # 1. Check test exists and get user test data in single query
    try:
        test_uuid = uuid.UUID(test_id)
    except ValueError:
        logger.error("Invalid test ID format", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid test ID format"
        )

    # Get test and user_test data in single optimized query
    test_and_user_data = crud_user_test.get_test_and_user_test(
        db, test_id=test_uuid, user_id=current_user.id
    )
    
    test_data = test_and_user_data["test"]
    user_test_data = test_and_user_data["user_test"]
    
    if not test_data:
        logger.warning("Test not found for session", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test not found"
        )

    # Check if user can access this test
    if test_data["visibility"] == TestVisibility.PRIVATE and test_data["created_by"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this test",
        )

    if test_data["deleted_at"]:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test has been deleted"
        )

    # 2. Generate TestQuestion entries if they don't exist
    test_questions = crud_test_question.get_by_test_id(db, test_uuid)
    if not test_questions:
        logger.info("Generating test questions", test_id=test_id, user_id=current_user.id)
        # Generate questions based on test config and user subscription
        test_questions = crud_test_question.generate_test_questions(db, test_uuid, current_user)
        if not test_questions:
            logger.error("Failed to generate test questions", test_id=test_id, user_id=current_user.id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to generate test questions. Check if questions exist for the selected subjects.",
            )
        logger.info("Test questions generated successfully", test_id=test_id, questions_count=len(test_questions), user_id=current_user.id)

    # 3. Create user_test object if data exists (for compatibility)
    user_test = None
    if user_test_data:
        # Create a simple object to maintain compatibility
        from types import SimpleNamespace
        user_test = SimpleNamespace(**user_test_data)

    # Check for test expiry if in progress
    if user_test and user_test.status == UserTestStatus.IN_PROGRESS:
        is_expired = crud_user_test.check_test_expiry(
            db, user_id=current_user.id, test_id=test_uuid
        )
        if is_expired:
            logger.warning("Test expired during session", test_id=test_id, user_id=current_user.id)
            # Refresh user_test to get updated status
            user_test = crud_user_test.get_by_user_and_test(
                db, user_id=current_user.id, test_id=test_uuid
            )

    # 4. Get optimized session progress (combines multiple queries)
    progress_and_subjects = crud_test_question.get_session_progress_with_subjects(
        db, test_uuid, current_user.id, user_test, test_data
    )
    
    # Extract data from optimized query result
    progress_info = progress_and_subjects["progress"]
    questions_by_subject = progress_and_subjects["questions_by_subject"]
    subject_progress_data = progress_and_subjects["subject_progress"]
    subjects = test_data["config"].get("subjects", []) if test_data["config"] else []
    
    # Build subject progress list
    subject_progress_list = [
        SubjectProgress(
            subject=subject,
            total_questions=data["total"],
            answered_questions=data["answered"],
            progress_percentage=data["percentage"]
        )
        for subject, data in subject_progress_data.items()
    ]

    # 5. Build TestProgressInfo
    test_progress_info = TestProgressInfo(
        test_id=test_data["id"],
        test_type=test_data["test_type"],
        subjects=subjects,
        total_duration=test_data["total_duration"] or 0,
        total_questions=progress_info["total_questions"],
        answered_questions=progress_info["answered_count"],
        progress_percentage=progress_info["progress_percentage"],
        subject_progress=subject_progress_list,
        time_remaining_seconds=progress_info["time_remaining_seconds"],
        started_at=progress_info["started_at"],
        current_status=progress_info["status"],
    )

    # 6. Build response based on test status
    response = TestSessionResponse(
        test_info=test_progress_info,
        questions_by_subject=questions_by_subject,
        answered_question_ids=progress_info["answered_question_ids"],
    )

    # Add results if test is completed
    if user_test and user_test.status == UserTestStatus.COMPLETED:
        # Get only the score calculation (avoid redundant queries)
        from app.cruds.test_response import test_response
        score_breakdown = test_response.calculate_score(db, current_user.id, test_uuid)

        response.results = TestResultsSummary(
            final_score=user_test.final_score or 0,
            questions_correct=score_breakdown["questions_correct"],
            questions_incorrect=score_breakdown["questions_incorrect"],
            subject_breakdown=score_breakdown["subject_breakdown"],
            finished_at=user_test.finished_at,
            duration_seconds=user_test.duration or 0,
        )

    # Initialize test session if first time (creates UserTest record)
    if not user_test and progress_info["status"] == UserTestStatus.NOT_STARTED:
        # Don't auto-start the test, just return the session info
        # The test will be started when the user answers the first question
        logger.info("Test session initialized", test_id=test_id, user_id=current_user.id)
        pass
    
    logger.info("Test session retrieved successfully", test_id=test_id, user_id=current_user.id, status=progress_info["status"], progress=f"{progress_info['answered_count']}/{progress_info['total_questions']}")
    return response


@router.get("/{test_id}/questions/{question_id}", response_model=SingleQuestionResponse)
def get_test_question(
    *,
    db: Session = Depends(get_db),
    test_id: str,
    question_id: str,
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Get individual question content with user response.

    Returns:
    - Question content and metadata
    - User's response if exists
    - Correctness only if test is completed
    - Question number and total questions

    Business Logic:
    - Validates question belongs to the test
    - Checks user has access to the test
    - Shows correct answer only if test is completed
    - Initializes test session on first question access
    """

    logger.info("Getting test question", test_id=test_id, question_id=question_id, user_id=current_user.id)
    
    # 1. Validate IDs and check test exists
    try:
        test_uuid = uuid.UUID(test_id)
        question_uuid = uuid.UUID(question_id)
    except ValueError:
        logger.error("Invalid test or question ID format", test_id=test_id, question_id=question_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid test or question ID format",
        )

    test = crud_test.get(db, id=test_uuid)
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test not found"
        )

    # Check user access
    if test.visibility == TestVisibility.PRIVATE and test.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this test",
        )

    # 2. Validate question belongs to test
    question_data = crud_test_question.get_single_test_question(
        db, test_uuid, question_uuid, current_user.id
    )

    if not question_data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found in this test",
        )

    question = question_data["question"]
    user_response = question_data["user_response"]

    # 3. Get test questions to determine question number and total
    questions_by_subject = crud_test_question.get_questions_by_subject(db, test_uuid)
    
    # Find question number across all subjects
    question_number = 1  # Fallback
    total_questions = 0
    current_position = 0
    
    for subject, question_list in questions_by_subject.items():
        total_questions += len(question_list)
        if question_uuid in question_list:
            question_number = current_position + question_list.index(question_uuid) + 1
        current_position += len(question_list)

    # 4. Get user test status
    user_test = crud_user_test.get_by_user_and_test(
        db, user_id=current_user.id, test_id=test_uuid
    )

    # Initialize test session if this is the first question access
    if not user_test:
        logger.info("Initializing test session from question access", test_id=test_id, question_id=question_id, user_id=current_user.id)
        user_test = crud_user_test.initialize_test_session(
            db, user_id=current_user.id, test_id=test_uuid
        )

    # 5. Build question response
    # Filter sensitive fields for active tests (non-completed and non-expired)
    question_content = question.content.copy() if question.content else {}
    
    # Remove sensitive fields if test is still active
    if user_test.status not in [UserTestStatus.COMPLETED, UserTestStatus.EXPIRED]:
        # Remove fields that shouldn't be visible during active test
        sensitive_fields = ["correct_answer", "hint", "explanation"]
        for field in sensitive_fields:
            question_content.pop(field, None)
    
    question_response_data = QuestionWithResponse(
        question_id=question.id,
        question_number=question_number,
        total_questions=total_questions,
        content=question_content,
        visual_type=question_content.get("visual_type", "") if question_content else "",
        subject=question.subject.value if question.subject else "",
        difficulty=question.difficulty.value if question.difficulty else None,
        user_response=user_response.response if user_response else None,
        time_spent=user_response.time_spent if user_response else None,
    )

    # 6. Add correctness info only if test is completed or expired
    if user_test.status in [UserTestStatus.COMPLETED, UserTestStatus.EXPIRED]:
        if user_response:
            question_response_data.is_correct = user_response.is_correct
        # Add correct answer from question content
        if question.content and "correctAnswer" in question.content:
            question_response_data.correct_answer = question.content["correctAnswer"]

    # 7. Determine if user can modify response
    can_modify = user_test.status in [
        UserTestStatus.NOT_STARTED,
        UserTestStatus.IN_PROGRESS,
    ]

    logger.info("Question retrieved successfully", test_id=test_id, question_id=question_id, user_id=current_user.id, can_modify=can_modify, question_number=question_number)
    
    return SingleQuestionResponse(
        question_data=question_response_data,
        test_status=user_test.status,
        can_modify_response=can_modify,
    )


@router.post(
    "/{test_id}/questions/{question_id}/response", response_model=SaveResponseResponse
)
def save_test_response(
    *,
    db: Session = Depends(get_db),
    test_id: str,
    question_id: str,
    response_data: SaveResponseRequest,
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Save or update user's response to a test question.

    Business Logic:
    - Validates user has access to the test
    - Validates test is in progress (not completed or expired)
    - Validates question belongs to the test
    - Validates response type matches question visual type
    - Saves/updates the response with timestamp
    - Initializes test session if first response

    Returns:
    - Success confirmation with response ID
    """

    logger.info("Saving test response", test_id=test_id, question_id=question_id, user_id=current_user.id, response=response_data.response)
    
    # 1. Validate IDs
    try:
        test_uuid = uuid.UUID(test_id)
        question_uuid = uuid.UUID(question_id)
    except ValueError:
        logger.error("Invalid test or question ID format for response", test_id=test_id, question_id=question_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid test or question ID format",
        )

    # 2. Check test exists and user has access
    test = crud_test.get(db, id=test_uuid)
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test not found"
        )

    if test.visibility == TestVisibility.PRIVATE and test.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this test",
        )

    # 3. Check question belongs to test
    question_data = crud_test_question.get_single_test_question(
        db, test_uuid, question_uuid
    )

    if not question_data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question not found in this test",
        )

    question = question_data["question"]

    # 4. Get or create user test session
    user_test = crud_user_test.get_by_user_and_test(
        db, user_id=current_user.id, test_id=test_uuid
    )

    if not user_test:
        logger.info("Initializing test session from first response", test_id=test_id, user_id=current_user.id)
        # Initialize test session on first response
        user_test = crud_user_test.initialize_test_session(
            db, user_id=current_user.id, test_id=test_uuid
        )

    # 5. Validate test status - can only save responses during active test
    if user_test.status not in [UserTestStatus.NOT_STARTED, UserTestStatus.IN_PROGRESS]:
        logger.warning("Attempted to save response on inactive test", test_id=test_id, user_id=current_user.id, test_status=user_test.status)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot save response. Test status is: {user_test.status}",
        )

    # Check for test expiry
    is_expired = crud_user_test.check_test_expiry(
        db, user_id=current_user.id, test_id=test_uuid
    )
    if is_expired:
        logger.warning("Attempted to save response on expired test", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Test has expired. Cannot save response.",
        )

    # 6. Save the response
    response_result, validation_result = crud_test_response.save_response(
        db,
        user_id=current_user.id,
        test_id=test_uuid,
        question_id=question_uuid,
        response_data=response_data.response,
    )

    # 7. Check validation result
    if not validation_result.is_valid:
        logger.error("Response validation failed", test_id=test_id, question_id=question_id, user_id=current_user.id, errors=validation_result.errors)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid response: {'; '.join(validation_result.errors)}",
        )

    # 8. Return success response
    response_id = f"{current_user.id}-{test_uuid}-{question_uuid}"

    logger.info("Response saved successfully", test_id=test_id, question_id=question_id, user_id=current_user.id, response_id=response_id)
    
    return SaveResponseResponse(
        success=True, message="Response saved successfully", response_id=response_id
    )


@router.post("/{test_id}/submit", response_model=TestSubmissionResponse)
def submit_test(
    *,
    db: Session = Depends(get_db),
    test_id: str,
    current_user: User = Depends(get_current_student_user),
) -> Any:
    """
    Submit test for evaluation and finalize results.

    Business Logic:
    - Validates user has access to the test
    - Evaluates all TestResponse entries for the test
    - Calculates final score and updates UserTest record
    - Marks test as completed with timestamp
    - Returns comprehensive test results summary
    - Works even if not all questions are answered

    Returns:
    - Test submission confirmation with detailed evaluation results
    """

    logger.info("Submitting test", test_id=test_id, user_id=current_user.id)
    
    # 1. Validate test ID and check test exists
    try:
        test_uuid = uuid.UUID(test_id)
    except ValueError:
        logger.error("Invalid test ID format for submission", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid test ID format"
        )

    test = crud_test.get(db, id=test_uuid)
    if not test:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Test not found"
        )

    # Check user access
    if test.visibility == TestVisibility.PRIVATE and test.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this test",
        )

    # 2. Get user test session
    user_test = crud_user_test.get_by_user_and_test(
        db, user_id=current_user.id, test_id=test_uuid
    )

    if not user_test:
        logger.error("Test session not found for submission", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Test session not found. Please start the test first.",
        )

    # 3. Check if test is already completed
    if user_test.status == UserTestStatus.COMPLETED:
        logger.warning("Attempted to submit already completed test", test_id=test_id, user_id=current_user.id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Test has already been submitted and completed.",
        )

    # 4. Check if test has expired and update status if needed
    is_expired = crud_user_test.check_test_expiry(
        db, user_id=current_user.id, test_id=test_uuid
    )

    # If expired, we can still submit but with current responses
    if is_expired:
        logger.info("Submitting expired test with current responses", test_id=test_id, user_id=current_user.id)
        # Refresh user_test to get updated status
        user_test = crud_user_test.get_by_user_and_test(
            db, user_id=current_user.id, test_id=test_uuid
        )

    # 5. Submit the test (evaluate responses and calculate final score)
    submission_result = crud_user_test.submit_test(
        db, user_id=current_user.id, test_id=test_uuid
    )

    # 6. Get detailed evaluation summary
    evaluation_result = crud_test_response.bulk_evaluate_test(
        db, user_id=current_user.id, test_id=test_uuid
    )

    # 7. Calculate comprehensive scoring with subject breakdown
    scoring_result = crud_test_response.calculate_score(
        db, user_id=current_user.id, test_id=test_uuid
    )

    # 8. Get total questions count from test
    total_questions_count = crud_test_question.count_by_test_id(db, test_uuid)

    # 9. Build evaluation summary
    evaluation_summary = TestEvaluationSummary(
        total_questions=total_questions_count,
        questions_answered=evaluation_result["answered_questions"],
        questions_correct=evaluation_result["correct_answers"],
        questions_incorrect=evaluation_result["incorrect_answers"],
        questions_unanswered=total_questions_count - evaluation_result["answered_questions"],
        score_percentage=evaluation_result["score_percentage"],
        subject_breakdown=scoring_result["subject_breakdown"],
        evaluation_completed_at=evaluation_result["evaluation_completed_at"],
    )

    # 10. Get final user test data for duration
    final_user_test = crud_user_test.get_by_user_and_test(
        db, user_id=current_user.id, test_id=test_uuid
    )

    duration_seconds = final_user_test.duration or 0
    final_score = final_user_test.final_score or 0

    logger.info("Test submitted successfully", test_id=test_id, user_id=current_user.id, final_score=final_score, answered_questions=evaluation_result["answered_questions"], total_questions=total_questions_count, duration=duration_seconds)
    
    # 11. Return comprehensive submission response
    return TestSubmissionResponse(
        success=True,
        message="Test submitted successfully and evaluation completed.",
        test_id=test_uuid,
        final_score=final_score,
        evaluation_summary=evaluation_summary,
        submitted_at=final_user_test.finished_at or datetime.now(timezone.utc),
        duration_seconds=duration_seconds,
    )


