from typing import Any, List
from uuid import UUID   
import json
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from sqlmodel import Session

from app.api.deps import get_current_user, get_db # Assuming get_current_user_with_roles exists for admin checks
from app.models.user import User
from app.schemas.sat_question import SATQuestionCreate, SATQuestionRead as SATQuestionPublic, SATQuestionUpdate # Renaming SATQuestionRead
from app.cruds.sat_questions import sat_question

router = APIRouter(prefix="/sat_question", tags=["SAT Coach"])

@router.post("/", response_model=SATQuestionPublic, status_code=201)
def add_new_question(
    *,
    db: Session = Depends(get_db),
    question_in: SATQuestionCreate,
    current_user: User = Depends(get_current_user), # Temp: allow any active user
) -> Any:
    """
    Add a new SAT question. (Admin/Superuser access)
    """
    
    for role in current_user.roles:
        print(role.role)
    
    if not any(role.role in ["SUPERUSER", "STAFF"] for role in current_user.roles):
        raise HTTPException(status_code=403, detail="Not authorized to create questions")
    
    question_in.created_by_id = current_user.id
    question_in.updated_by_id = None

    try:
        question = sat_question.create(db=db, obj_in=question_in)
        print(f"SAT question added: {question.id}")
        return question
    except Exception as e:
        print(f"Error adding SAT question: {e}")
        raise HTTPException(status_code=500, detail="Server error while adding question.")


@router.post("/upload/", status_code=202)
async def bulk_upload_questions(
    *,
    db: Session = Depends(get_db),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Bulk upload SAT questions from a JSON file. (Admin/Superuser access)
    Validates file format and data before inserting valid records.
    """
    print(f"User {current_user.id if current_user else 'Anonymous'} initiating bulk upload: {file.filename}")
    
    if not any(role.role in ["SUPERUSER", "STAFF"] for role in current_user.roles):
        raise HTTPException(status_code=403, detail="Not authorized to upload questions")

    if not file.filename.endswith(".json"):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a JSON file.")

    try:
        contents = await file.read()

        # Parse JSON array
        questions = json.loads(contents.decode('utf-8'))
        if not isinstance(questions, list):
            raise HTTPException(status_code=400, detail="JSON file must contain an array of questions")

        success_count = 0
        error_count = 0
        errors = []

        # Process each question
        for idx, question in enumerate(questions):
            try:
                # Basic data validation
                if not question.get("question_text"):
                    raise ValueError("Question text is required")
                if not question.get("correct_options"):
                    raise ValueError("Correct options are required")
                if not question.get("options"):
                    raise ValueError("Options are required")

                # Create question object
                question_data = SATQuestionCreate(
                    question_text=str(question["question_text"]),
                    correct_options=question["correct_options"],
                    options=question["options"],
                    difficulty=str(question.get("difficulty", "medium")).lower(),
                    question_type=str(question.get("question_type", "math")).lower(),
                    grade=str(question.get("grade", "Below 10th")),
                    explanation=str(question.get("explanation")) if question.get("explanation") else None,
                    created_by_id=None,
                    updated_by_id=None
                )

                # Validate correct_options against available options
                invalid_options = [opt for opt in question_data.correct_options if opt >= len(question_data.options)]
                if invalid_options:
                    raise ValueError(f"Correct options {invalid_options} not found in available options")

                # Insert into database
                sat_question.create(db=db, obj_in=question_data)
                success_count += 1

            except Exception as e:
                error_count += 1
                error_msg = f"Question {idx + 1}: {str(e)}"
                print(error_msg)
                errors.append(error_msg)
                continue

        await file.close()
        
        result = {
            "message": "File processing completed",
            "total_processed": success_count + error_count,
            "successful": success_count,
            "failed": error_count,
        }
        
        if errors:
            result["errors"] = errors

        return result

    except Exception as e:
        print(f"Error processing file: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")


@router.put("/{question_id}", response_model=SATQuestionPublic)
def update_existing_question(
    *,
    db: Session = Depends(get_db),
    question_id: UUID,
    question_in: SATQuestionUpdate,
    current_user: User = Depends(get_current_user), # Temp: allow any active user
) -> Any:
    """
    Update an existing SAT question. (Admin/Superuser access)
    """
    print(f"User {current_user.id if current_user else 'Anonymous'} updating question {question_id}")
    if not any(role.role in ["SUPERUSER", "STAFF"] for role in current_user.roles):
        raise HTTPException(status_code=403, detail="Not authorized to update questions")

    question = sat_question.get(db=db, id=question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    question_in.updated_by_id = current_user.id

    try:
        updated_question = sat_question.update(db=db, db_obj=question, obj_in=question_in)
        print(f"SAT question updated: {updated_question.id}")
        return updated_question
    except Exception as e:
        print(f"Error updating SAT question {question_id}: {e}")
        raise HTTPException(status_code=500, detail="Server error while updating question.")


@router.get("/next/", response_model=SATQuestionPublic)
def get_next_sat_question(
    *,
    db: Session = Depends(get_db),
    grade: str = Query(default="Below 10th"),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Get the next SAT question for the user based on their attempt history.
    """

    next_question = sat_question.get_next_for_user(db=db, user_id=current_user.id, grade=grade)
    if not next_question:
        raise HTTPException(status_code=404, detail="No SAT questions available.")

    return next_question


@router.get("/{question_id}", response_model=SATQuestionPublic)
def get_question(
    *,
    db: Session = Depends(get_db),
    question_id: UUID,
) -> Any:
    """
    Get a specific SAT question by ID.
    """
    
    question = sat_question.get(db=db, id=question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    return question


@router.get("/", response_model=List[SATQuestionPublic])
def list_questions(
    *,
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100,
) -> Any:
    """
    List SAT questions with pagination.
    """

    questions = sat_question.get_multi(db=db, skip=skip, limit=limit)
    return questions


@router.delete("/{question_id}")
def delete_question(
    *,
    db: Session = Depends(get_db),
    question_id: UUID
) -> Any:
    """
    Delete an SAT question.
    """

    # TODO: Add role check when roles are implemented
    # if "ADMIN" not in [role.role for role in current_user.roles]:
    #     raise HTTPException(status_code=403, detail="Not authorized to delete questions")

    question = sat_question.remove(db=db, id=question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    return {"message": "Question deleted successfully"}
