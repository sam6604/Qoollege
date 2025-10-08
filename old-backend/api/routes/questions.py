import json
from pathlib import Path
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlmodel import Session

from app.api.deps import get_db, staff_or_superuser
from app.cruds.question import question as crud_question
from app.models.question import (
    Difficulty,
    QuestionCreate,
    QuestionPublic,
    QuestionsPublic,
    QuestionStatus,
    Subject,
    TestType,
)
from app.models.user import User
from app.seeds.question_content_models import create_question_content

router = APIRouter(
    prefix="/questions",
    tags=["Questions"],
    dependencies=[
        Depends(staff_or_superuser)
    ],  # All endpoints require STAFF or SUPERUSER role
)


@router.get("/", response_model=QuestionsPublic)
def read_questions(
    *,
    db: Session = Depends(get_db),
    response: Response,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, le=100),
    search: str | None = Query(None, description="Search term for question text"),
    test_type: TestType | None = None,
    subject: Subject | None = None,
    category: str | None = None,
    difficulty: Difficulty | None = None,
    status: QuestionStatus | None = None,
    needs_cal: bool | None = None,
    current_user: User = Depends(staff_or_superuser),
) -> Any:
    """
    Retrieve questions with optional filters and text search.
    Only accessible by STAFF and SUPERUSER.
    """
    # Use optimized method to reduce database calls
    questions, count = crud_question.get_with_count_by_filters(
        db,
        search_term=search,
        test_type=test_type,
        subject=subject,
        category=category,
        difficulty=difficulty,
        status=status,
        needs_cal=needs_cal,
        skip=skip,
        limit=limit,
    )

    # Add caching headers for better performance
    response.headers["Cache-Control"] = "public, max-age=30"  # Cache for 30 seconds
    response.headers["ETag"] = f"{hash(str((skip, limit, search or '', test_type or '', subject or '', category or '', difficulty or 0, status or '', needs_cal or False)))}"

    return QuestionsPublic(data=questions, count=count)


@router.get("/{question_id}", response_model=QuestionPublic)
def read_question(
    *,
    db: Session = Depends(get_db),
    question_id: UUID,
    current_user: User = Depends(staff_or_superuser),
) -> Any:
    """
    Get question by ID.
    Only accessible by STAFF and SUPERUSER.
    """
    question = crud_question.get(db, id=question_id)
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Question not found"
        )
    if question.deleted_at:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Question has been deleted"
        )
    return question


@router.delete("/{question_id}", response_model=QuestionPublic)
def delete_question(
    *,
    db: Session = Depends(get_db),
    question_id: UUID,
    current_user: User = Depends(staff_or_superuser),
) -> Any:
    """
    Soft delete a question.
    Only accessible by STAFF and SUPERUSER.
    """
    question = crud_question.get(db, id=question_id)
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Question not found"
        )
    if question.deleted_at:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question has already been deleted",
        )

    question = crud_question.soft_delete(db, id=question_id)
    return question


@router.get("/search/content", response_model=QuestionsPublic)
def search_questions(
    *,
    db: Session = Depends(get_db),
    q: str = Query(..., min_length=1, description="Search term"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, le=100),
    current_user: User = Depends(staff_or_superuser),
) -> Any:
    """
    Search questions by content (question text).
    Only accessible by STAFF and SUPERUSER.
    """
    questions = crud_question.search_by_content(
        db, search_term=q, skip=skip, limit=limit
    )

    # For search results, we don't have an efficient count query
    # so we return the length of results
    return QuestionsPublic(data=questions, count=len(questions))


@router.get("/category/{category}", response_model=QuestionsPublic)
def read_questions_by_category(
    *,
    db: Session = Depends(get_db),
    category: str,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, le=100),
    current_user: User = Depends(staff_or_superuser),
) -> Any:
    """
    Get questions by category.
    Only accessible by STAFF and SUPERUSER.
    """
    questions = crud_question.get_by_category(
        db, category=category, skip=skip, limit=limit
    )

    count = crud_question.count_by_filters(db, category=category)

    return QuestionsPublic(data=questions, count=count)


@router.post("/seed")
def seed_questions(
    *, db: Session = Depends(get_db), current_user: User = Depends(staff_or_superuser)
) -> dict:
    """
    Seed the database with predefined questions from JSON file.
    Only accessible by STAFF and SUPERUSER.
    Used for local testing and development.
    """
    # Get the path to the JSON file
    json_file = (
        Path(__file__).parent.parent.parent / "seeds" / "questions_seed_data.json"
    )

    if not json_file.exists():
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Seed data file not found",
        )

    # Load questions from JSON
    try:
        with open(json_file, encoding="utf-8") as f:
            questions_data = json.load(f)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error reading seed data: {str(e)}",
        )

    success_count = 0
    skip_count = 0
    error_count = 0
    errors = []

    for idx, question_data in enumerate(questions_data):
        try:
            # Extract content to check if question already exists
            content_data = question_data.get("content", {})
            question_text = content_data.get("question_text", "")

            # Check if question already exists
            existing = crud_question.get_by_question_text(db, question_text)
            if existing:
                skip_count += 1
                continue

            # Validate content based on visual_type
            validated_content = create_question_content(content_data)

            # Create question object
            question_create = QuestionCreate(
                content=validated_content.model_dump(),
                test_type=question_data["test_type"],
                subject=question_data["subject"],
                category=question_data.get("category"),
                difficulty=question_data["difficulty"],
                tags=question_data.get("tags"),
                status=question_data.get("status", "published"),
                needs_cal=question_data.get("needs_cal", False),
            )

            # Create the question
            question = crud_question.create(db, obj_in=question_create)
            success_count += 1

        except ValueError as e:
            error_count += 1
            errors.append(f"Question {idx + 1}: Validation error - {str(e)}")
            db.rollback()
        except Exception as e:
            error_count += 1
            errors.append(f"Question {idx + 1}: Error - {str(e)}")
            db.rollback()

    return {
        "message": "Seeding completed",
        "total": len(questions_data),
        "success": success_count,
        "skipped": skip_count,
        "errors": error_count,
        "error_details": errors if errors else None,
    }
