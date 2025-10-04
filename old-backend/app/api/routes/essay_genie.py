import json
import logging
import re
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from google import genai
from google.genai import types
from google.genai.types import GoogleSearch, Tool
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session
from sqlmodel import select

from app.api.deps import get_current_user, get_db
from app.constants.piq_status import PIQSubmissionStatus
from app.constants.user_role import UserRole
from app.core.config import settings
from app.models.piq_essay import (
    PIQ,
    PIQCreateRequest,
    PIQDraft,
    PIQRequest,
    PIQRequestforUCQ,
    PIQSubmission,
    UCQAnswersRequest,
    UserContextQNA,
)
from app.models.university import Program, University
from app.models.user import User

client = genai.Client(
    api_key=settings.GEMINI_API_KEY,
    http_options=types.HttpOptions(
        retry_options=types.HttpRetryOptions(
            initial_delay=1,  # Start with shorter delay
            max_delay=30,     # Maximum delay between retries
            attempts=5        # Increase retry attempts
        )
    ),
)

router = APIRouter(prefix="/essay-genie", tags=["Essay Genie"])

google_search_tool = Tool(google_search=GoogleSearch())

# strict schema for JSON format conversion with Gemini
generate_content_config = types.GenerateContentConfig(
    system_instruction="""You are an expert in USA university admission.
    Convert the given PIQ text into a list of 10 PIQ essay questions in JSON format:
    - 'question': question string only (no word count text inside)
    - 'word_limit': integer (do not include 'words' or parentheses)
    """,
    temperature=0.7,
    top_p=0.95,
    top_k=40,
    max_output_tokens=8192,
    response_mime_type="application/json",
    response_schema=genai.types.Schema(
        type=genai.types.Type.OBJECT,
        properties={
            "questions": genai.types.Schema(
                type=genai.types.Type.ARRAY,
                items=genai.types.Schema(
                    type=genai.types.Type.OBJECT,
                    properties={
                        "question": genai.types.Schema(type=genai.types.Type.STRING),
                        "word_limit": genai.types.Schema(type=genai.types.Type.INTEGER),
                    },
                ),
                description="List of 10 PIQ questions",
            )
        },
    ),
)



@router.post("/piq")
async def generate_piq(
    request: PIQRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        university_id = request.university_id
        program_id = request.program_id
        word_limit = request.word_limit

        try:
            university = db.execute(
                select(University).where(University.id == university_id)
            ).scalar_one_or_none()
            program = db.execute(
                select(Program).where(Program.id == program_id)
            ).scalar_one_or_none()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching university/program: {str(e)}",
            )

        if not university:
            raise HTTPException(status_code=404, detail="University not found")
        if not program:
            raise HTTPException(status_code=404, detail="Program not found")

        # Fetch the generated PIQ objects from the database
        # Only include automatically generated questions (created_by is None)
        # or questions created by the current user
        try:
            piq_objects = db.exec(
                select(PIQ).where(
                    and_(
                        PIQ.university_id == university_id,
                        PIQ.program_id == program_id,
                        PIQ.is_active == True,
                        or_(
                            PIQ.created_by.is_(None), PIQ.created_by == current_user.id
                        ),
                    )
                )
            ).all()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching PIQ objects: {str(e)}",
            )

        if piq_objects:
            try:
                piq_objects = piq_objects_with_ucq_flag(piq_objects, current_user, db)
                return {
                    "piq_objects": piq_objects,
                    "university_name": university.name,
                    "program_name": program.title,
                }
            except Exception as e:
                raise HTTPException(
                    status_code=500, detail=f"Error processing PIQ objects: {str(e)}"
                )

        ### -------- Step 1: Google Search Based Gemini Call -------- ###
        search_contents = [
            types.Content(
                role="user",
                parts=[
                    types.Part(
                        text=f"List PIQ essay questions asked by '{university.name}' for the program '{program.title}',along with word count limit."
                    )
                ],
            )
        ]

        # PIQ generation with retry mechanism
        max_search_retries = 3
        for attempt in range(max_search_retries):
            try:
                logging.info(f"PIQ search attempt {attempt + 1}/{max_search_retries}")

                search_response = client.models.generate_content(
                    model="gemini-2.0-flash",
                    contents=search_contents,
                    config=types.GenerateContentConfig(
                        tools=[google_search_tool],
                        response_modalities=["TEXT"],
                    ),
                )

                # Join all parts into one raw string
                raw_text = "\n".join(
                    part.text
                    for part in search_response.candidates[0].content.parts
                    if hasattr(part, "text")
                )

                if not raw_text.strip():
                    raise ValueError("Empty search response from Gemini API")

                break  # Success, exit retry loop

            except Exception as e:
                logging.warning(f"PIQ search attempt {attempt + 1} failed: {str(e)}")
                if attempt == max_search_retries - 1:
                    raise HTTPException(
                        status_code=500, detail=f"Search-based Gemini call failed after {max_search_retries} attempts: {str(e)}"
                    )

        ### -------- Step 2: Convert Text to JSON Format Using Schema -------- ###
        format_contents = [
            types.Content(
                role="user",
                parts=[
                    types.Part(
                        text=f"Convert the following text into a list of 10 PIQ essay questions in JSON format: {raw_text}"
                    )
                ],
            )
        ]

        # Format response with retry mechanism
        max_format_retries = 3
        for attempt in range(max_format_retries):
            try:
                logging.info(f"PIQ format attempt {attempt + 1}/{max_format_retries}")

                format_response = client.models.generate_content(
                    model="gemini-2.0-flash",
                    config=generate_content_config,
                    contents=format_contents,
                )

                if not format_response or not format_response.text:
                    raise ValueError("Empty format response from Gemini API")

                response_data = json.loads(format_response.text)
                questions = response_data.get("questions", [])

                if not questions or len(questions) == 0:
                    raise ValueError("No questions returned from formatting")

                break  # Success, exit retry loop

            except (json.JSONDecodeError, ValueError) as e:
                logging.warning(f"PIQ format attempt {attempt + 1} failed: {str(e)}")
                if attempt == max_format_retries - 1:
                    raise HTTPException(
                        status_code=500, detail=f"Error formatting PIQs after {max_format_retries} attempts: {str(e)}"
                    )
            except Exception as e:
                logging.error(f"Unexpected error in PIQ format attempt {attempt + 1}: {str(e)}")
                if attempt == max_format_retries - 1:
                    raise HTTPException(
                        status_code=500, detail=f"Error formatting PIQs: {str(e)}"
                    )

        if not isinstance(questions, list) or len(questions) != 10:
            raise HTTPException(status_code=500, detail="Invalid formatted PIQ output")

        # Save to DB
        try:
            for question_data in questions:
                if (
                    not isinstance(question_data, dict)
                    or "question" not in question_data
                ):
                    raise ValueError(f"Invalid question data format: {question_data}")

                piq_object = PIQ(
                    university_id=university_id,
                    program_id=program_id,
                    question=question_data["question"],
                    word_limit=word_limit,
                    created_by=None,  # created_by should be None for automated generation
                    is_active=True,
                    created_at=datetime.now(timezone.utc),
                )
                db.add(piq_object)
            db.commit()
        except Exception as e:
            db.rollback()
            raise HTTPException(
                status_code=500,
                detail=f"Database error while saving PIQ objects: {str(e)}",
            )

        try:
            piq_objects = db.exec(
                select(PIQ).where(
                    and_(
                        PIQ.university_id == university_id,
                        PIQ.program_id == program_id,
                        PIQ.is_active == True,
                    )
                )
            ).all()
            piq_objects = piq_objects_with_ucq_flag(piq_objects, current_user, db)

            return {
                "university_name": university.name,
                "program_name": program.title,
                "piq_objects": piq_objects,
            }
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error fetching final PIQ objects: {str(e)}"
            )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Unexpected error in generate_piq: {str(e)}"
        )


def piq_objects_with_ucq_flag(piq_objects, user, db):
    """
    For each PIQ, return a dict with all PIQ fields and a ucq_generated flag for the user.
    """
    try:
        if not piq_objects:
            return []

        if not user or not hasattr(user, "id"):
            raise ValueError("Invalid user object")

        result = []
        for piq in piq_objects:
            try:
                if not piq or not hasattr(piq, "id"):
                    continue  # Skip invalid PIQ objects

                submission = db.exec(
                    select(PIQSubmission).where(
                        PIQSubmission.user_id == user.id, PIQSubmission.piq_id == piq.id
                    )
                ).first()

                ucq_generated = False
                if submission:
                    try:
                        ucq_generated = (
                            db.exec(
                                select(UserContextQNA).where(
                                    UserContextQNA.piq_submission_id == submission.id
                                )
                            ).first()
                            is not None
                        )
                    except Exception:
                        logging.exception(
                            f"Error checking UCQ generation for submission {submission.id}"
                        )
                        ucq_generated = False

                try:
                    piq_dict = (
                        piq.dict() if hasattr(piq, "dict") else piq.__dict__.copy()
                    )
                    # Remove internal SQLAlchemy attributes
                    piq_dict = {
                        k: v for k, v in piq_dict.items() if not k.startswith("_")
                    }
                    piq_dict["ucq_generated"] = ucq_generated
                    result.append(piq_dict)
                except Exception:
                    logging.exception(
                        f"Could not process PIQ object to dict: {getattr(piq, 'id', 'N/A')}"
                    )
                    continue

            except Exception:
                logging.exception(
                    f"Failed to process PIQ object: {getattr(piq, 'id', 'N/A')}"
                )
                continue

        return result

    except Exception:
        logging.exception("Critical error in piq_objects_with_ucq_flag")
        # Return empty list if there's a critical error
        return []

def remove_extra_whitespace(text: str) -> str:
    """
    Remove extra whitespace from the text.
    """
    return re.sub(r"\s+", " ", text).strip()

def normalize_question(text: str) -> str:
    # Normalize whitespace
    text = remove_extra_whitespace(text)    
    # Remove space before question mark
    text = re.sub(r"\s+\?", "?", text)
    return text.lower()


# Add a new PIQ essay question
@router.post("/add_piq")
async def add_piq(
    essay: PIQCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """
    Add user-generated PIQ essay question.
    """
    try:
        # Extract fields from the request body model
        university_id = essay.university_id
        program_id = essay.program_id
        question = essay.question
        word_limit = essay.word_limit
        is_active = essay.is_active

        # Validate input data
        if not question or not question.strip():
            raise HTTPException(status_code=400, detail="Question cannot be empty")
        if word_limit is not None and word_limit <= 0:
            raise HTTPException(status_code=400, detail="Word limit must be positive")

        # Check if university and program exist
        try:
            university = db.execute(
                select(University).where(University.id == university_id)
            ).scalar_one_or_none()
            program = db.execute(
                select(Program).where(Program.id == program_id)
            ).scalar_one_or_none()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching university/program: {str(e)}",
            )

        if not university:
            raise HTTPException(status_code=404, detail="University not found")
        if not program:
            raise HTTPException(status_code=404, detail="Program not found")

        # Normalize input question
        try:
            normalized_input = normalize_question(question)
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error normalizing question: {str(e)}"
            )

        # Fetch existing PIQs for same university + program
        try:
            existing_piqs = (
                db.execute(
                    select(PIQ).where(
                        PIQ.university_id == university_id, PIQ.program_id == program_id
                    )
                )
                .scalars()
                .all()
            )
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching existing PIQs: {str(e)}",
            )

        # Check if any existing PIQ has the same normalized question
        try:
            for piq in existing_piqs:
                if normalize_question(piq.question) == normalized_input:
                    raise HTTPException(status_code=400, detail="Duplicate question")
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Error checking for duplicate questions: {str(e)}",
            )

        # Create new PIQ object
        try:
            piq_object = PIQ(
                university_id=university_id,
                program_id=program_id,
                question=question,
                word_limit=word_limit,
                created_by=user.id,
                is_active=is_active,
                created_at=datetime.now(timezone.utc),
            )

            db.add(piq_object)
            db.commit()
        except Exception as e:
            db.rollback()
            raise HTTPException(
                status_code=500, detail=f"Database error while saving PIQ: {str(e)}"
            )

        return {
            "message": "PIQ essay question added successfully",
            "PIQ_id": piq_object.id,
            "question": question,
            "word_limit": word_limit,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Unexpected error in add_piq: {str(e)}"
        )


# Generate UCQ questions based on user context
@router.post("/generate_ucq")
async def generate_ucq(
    request: PIQRequestforUCQ,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Fetch or generate UCQ questions based on user context.
    """
    try:
        piq_id = request.piq_id

        # Validate PIQ ID
        if not piq_id:
            raise HTTPException(status_code=400, detail="PIQ ID is required")

        try:
            piq = db.exec(select(PIQ).where(PIQ.id == piq_id)).first()
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Database error while fetching PIQ: {str(e)}"
            )

        if not piq:
            raise HTTPException(status_code=404, detail="PIQ not found")

        try:
            existing_submission = db.exec(
                select(PIQSubmission).where(
                    and_(
                        PIQSubmission.user_id == current_user.id,
                        PIQSubmission.piq_id == piq_id,
                    )
                )
            ).first()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching submission: {str(e)}",
            )

        if not existing_submission:
            try:
                existing_submission = PIQSubmission(
                    user_id=current_user.id,
                    piq_id=piq_id,
                )
                db.add(existing_submission)
                db.commit()
            except Exception as e:
                db.rollback()
                raise HTTPException(
                    status_code=500,
                    detail=f"Database error while creating submission: {str(e)}",
                )

        try:
            existing_questions = db.exec(
                select(UserContextQNA).where(
                    UserContextQNA.piq_submission_id == existing_submission.id
                )
            ).all()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching existing questions: {str(e)}",
            )

        if existing_questions:
            try:
                existing_drafts = db.exec(
                    select(PIQDraft).where(
                        PIQDraft.submission_id == existing_submission.id
                    )
                ).all()
                drafts = (
                    [{"id": d.id, "content": d.content} for d in existing_drafts]
                    if existing_drafts
                    else []
                )

                return {
                    "submission_id": existing_questions[0].piq_submission_id,
                    "main_piq_question": piq.question,
                    "word_limit": piq.word_limit,
                    "ucqs": [
                        {"id": q.id, "question": q.question, "answer": q.answer}
                        for q in existing_questions
                    ],
                    "piq_drafts": drafts,
                }
            except Exception as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Error processing existing questions: {str(e)}",
                )

        try:
            education_json = []
            for edu in current_user.educations:
                edu_dict = {
                    "graduation_year": edu.graduation_year,
                    "act_score": edu.act,
                    "currently_studying": edu.currently_studying,
                    "sat_score": edu.sat,
                    "cgpa": edu.cgpa,
                }
                education_json.append(edu_dict)
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Error processing user education data: {str(e)}",
            )

        # ✨ Include user context in the prompt
        prompt = f"""
        You are an expert in USA university admissions.

        Use the following user details to personalize the follow-up questions:

        - Full Name: {current_user.first_name or ""} {current_user.last_name or ""}
        - Gender: {current_user.gender or "Not specified"}
        - Date of Birth: {current_user.date_of_birth or "Not specified"}
        - About: {current_user.about or "Not provided"}
        - Preferences: {current_user.preference or "Not specified"}
        - Education: {education_json or "Not provided"}

        Given this PIQ question:  
        **"{piq.question}"**

        Generate  thoughtful and personalized follow-up questions that help the applicant reflect deeply before writing their essay.  
        max 5 and min 2 questions.
        Each question should be concise, clear, and relevant to the PIQ.

        Return them in this JSON format: ["",""]
        """
        # UCQ generation with retry mechanism
        max_ucq_retries = 3
        ucqs = []
        for attempt in range(max_ucq_retries):
            try:
                logging.info(f"UCQ generation attempt {attempt + 1}/{max_ucq_retries}")

                response = client.models.generate_content(
                    model="gemini-2.5-pro",
                    contents=[types.Content(role="user", parts=[types.Part(text=prompt)])],
                    config=types.GenerateContentConfig(
                        temperature=0.7,
                        response_mime_type="application/json",
                        response_schema=genai.types.Schema(
                            type=genai.types.Type.ARRAY,
                            items=genai.types.Schema(
                                type=genai.types.Type.STRING,
                                description="Follow-up question.",
                            ),
                        ),
                    ),
                )

                if not response or not response.text:
                    raise ValueError("Empty UCQ response from Gemini API")

                ucqs = json.loads(response.text)

                if not ucqs or len(ucqs) < 2 or len(ucqs) > 5:
                    raise ValueError(f"Invalid number of UCQs generated: {len(ucqs) if ucqs else 0}")

                break  # Success, exit retry loop

            except (json.JSONDecodeError, ValueError) as e:
                logging.warning(f"UCQ generation attempt {attempt + 1} failed: {str(e)}")
                if attempt == max_ucq_retries - 1:
                    existing_submission.generation_status = PIQSubmissionStatus.ERROR
                    db.commit()
                    raise HTTPException(
                        status_code=500,
                        detail=f"UCQ generation failed after {max_ucq_retries} attempts: {str(e)}"
                    )
            except Exception as e:
                logging.error(f"Unexpected error in UCQ generation attempt {attempt + 1}: {str(e)}")
                if attempt == max_ucq_retries - 1:
                    existing_submission.generation_status = PIQSubmissionStatus.ERROR
                    db.commit()
                    raise HTTPException(status_code=500, detail=f"Gemini error: {str(e)}")

        try:
            stored_questions = []
            for q in ucqs:
                if not q or not isinstance(q, str):
                    continue  # Skip invalid questions

                context_qna = UserContextQNA(
                    piq_submission_id=existing_submission.id,
                    question=q,
                    answer=None,
                    created_at=datetime.now(timezone.utc),
                    updated_at=datetime.now(timezone.utc),
                )
                db.add(context_qna)
                stored_questions.append(
                    {"id": context_qna.id, "question": context_qna.question}
                )

            existing_submission.generation_status = PIQSubmissionStatus.PROCESSING
            db.commit()
        except Exception as e:
            db.rollback()
            existing_submission.generation_status = PIQSubmissionStatus.ERROR
            db.commit()
            raise HTTPException(
                status_code=500,
                detail=f"Database error while storing questions: {str(e)}",
            )

        return {
            "submission_id": existing_submission.id,
            "main_piq_question": piq.question,
            "word_limit": piq.word_limit,
            "ucqs": stored_questions,
            "piq_drafts": [],  # No drafts generated yet
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Unexpected error in generate_ucq: {str(e)}"
        )


# Submit answers and generate drafts
@router.post("/submit_answers_and_generate_drafts")
async def submit_answers_and_generate_drafts(
    request: UCQAnswersRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Submit multiple UCQ answers and generate AI drafts.
    """
    try:
        submission_id = request.submission_id

        # Validate input
        if not submission_id:
            raise HTTPException(status_code=400, detail="Submission ID is required")
        if not request.answers:
            raise HTTPException(status_code=400, detail="Answers are required")

        # 2. Validate submission and user access
        try:
            submission = db.exec(
                select(PIQSubmission).where(PIQSubmission.id == submission_id)
            ).first()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching submission: {str(e)}",
            )

        if not submission:
            raise HTTPException(status_code=404, detail="Submission not found.")

        try:
            user_roles = [role.role for role in current_user.roles]
            if (
                submission.user_id != current_user.id
                and UserRole.SUPERUSER not in user_roles
            ):
                raise HTTPException(
                    status_code=403, detail="Not authorized to access this submission."
                )
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error validating user permissions: {str(e)}"
            )

        updated_qnas = []
        answers_changed = False  # Track if any answers were actually modified

        # 1. Update all answers
        try:
            for answer_item in request.answers:
                if not hasattr(answer_item, "question_id") or not hasattr(
                    answer_item, "answer"
                ):
                    raise HTTPException(status_code=400, detail="Invalid answer format")

                try:
                    qna = db.exec(
                        select(UserContextQNA).where(
                            UserContextQNA.id == answer_item.question_id,
                            UserContextQNA.piq_submission_id == submission_id,
                        )
                    ).first()
                except Exception as e:
                    raise HTTPException(
                        status_code=500,
                        detail=f"Database error while fetching question: {str(e)}",
                    )

                if not qna:
                    raise HTTPException(
                        status_code=404,
                        detail=f"Question ID {answer_item.question_id} not found.",
                    )

                # Only update if answer is actually different
                if qna.answer != answer_item.answer:
                    answers_changed = True
                    qna.answer = answer_item.answer
                    qna.updated_at = datetime.now(timezone.utc)

                updated_qnas.append(qna)

            db.commit()
        except HTTPException:
            raise
        except Exception as e:
            db.rollback()
            raise HTTPException(
                status_code=500, detail=f"Error updating answers: {str(e)}"
            )

        # 3. Fetch all context QNAs for draft generation
        try:
            context_qnas = db.exec(
                select(UserContextQNA).where(
                    UserContextQNA.piq_submission_id == submission_id
                )
            ).all()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching context QNAs: {str(e)}",
            )

        try:
            for qna in context_qnas:
                if not qna.answer or qna.answer.strip() == "":
                    raise HTTPException(
                        status_code=400, detail=f"Missing answer for: {qna.question}"
                    )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error validating answers: {str(e)}"
            )

        # 4. Handle existing drafts - CHANGED LOGIC HERE
        try:
            existing_drafts = db.exec(
                select(PIQDraft).where(PIQDraft.submission_id == submission_id)
            ).all()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching existing drafts: {str(e)}",
            )

        # Return existing drafts if no answers were changed
        if existing_drafts and not answers_changed:
            try:
                return {
                    "message": "Answers submitted. Existing drafts returned (no changes detected).",
                    "drafts": [d.content for d in existing_drafts],
                }
            except Exception as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Error processing existing drafts: {str(e)}",
                )

        # Delete old drafts only if answers changed
        if answers_changed and existing_drafts:
            try:
                for draft in existing_drafts:
                    db.delete(draft)
                db.commit()
            except Exception as e:
                db.rollback()
                raise HTTPException(
                    status_code=500,
                    detail=f"Database error while deleting old drafts: {str(e)}",
                )

        # Rest of your original code remains exactly the same...
        # 5. Prepare prompt
        try:
            context_text = "\n".join(
                f"### Question:\n{qna.question}\n\n**Response:** {qna.answer}"
                for qna in context_qnas
            )
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error preparing context text: {str(e)}"
            )

        try:
            # Handle standalone PIQs (no university/program association)
            if submission.piq.university_id is None and submission.piq.program_id is None:
                university_name = "General Application"
                program_name = "Common Application"
            else:
                university = db.exec(
                    select(University).where(University.id == submission.piq.university_id)
                ).first()
                program = db.exec(
                    select(Program).where(Program.id == submission.piq.program_id)
                ).first()

                if not university or not program:
                    raise HTTPException(
                        status_code=404, detail="University or program not found"
                    )

                university_name = university.name
                program_name = program.title
            
            piq_text = submission.piq.question
            word_limit = submission.piq.word_limit
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching university/program data: {str(e)}",
            )

        # Handle None word_limit case
        target_word_count = (word_limit or 650) * 3
        final_word_count = word_limit or 650
        
        prompt = f"""
        Generate three distinct essay drafts for a University of California Personal Insight Question (PIQ). 
        
        ⚠️  MANDATORY WORD COUNT: Each draft must contain EXACTLY {target_word_count} words (±10 words tolerance). This is intentionally 3x longer than the final {final_word_count} word requirement to force students to edit and personalize the content.
        
        Format each draft in pure Markdown.

        ---

        **I. Application Context:**
        * **University & Program:** {university_name} & {program_name}
        * **Personal Insight Question (PIQ):** {piq_text}

        **II. Student's Core Information & Responses:**
        * **User's Specific Questions (UCQ) & Answers:** {context_text}

        ---

        **III. Draft Requirements:**
        1.  **Draft 1 (Focused Narrative):** Emphasize a single, pivotal moment from the UCQ answers. Introduce the situation/challenge, describe actions/steps in detail, and conclude with immediate positive outcome and reflection.
        2.  **Draft 2 (Evolving Journey):** Highlight growth and development over time. Begin with an early experience, show how skills evolved through subsequent related experiences, and reflect on cumulative impact.
        3.  **Draft 3 (Broader Impact):** Connect personal experience to wider significance. Introduce the experience, describe actions/outcome, then expand on how it shaped perspective, contributed to a larger cause, or influenced future aspirations.

        ---

        **CRITICAL REQUIREMENTS - MUST FOLLOW EXACTLY:**
        
        **📝 FORMATTING REQUIREMENTS:**
        * **Structure:** Each draft MUST start with a compelling H2 title (## Title Here)
        * **Content Organization:** Use bullet points, numbered lists, and clear paragraphs for readability
        * **Markdown Elements:** Include bold text (**bold**), italics (*italics*), and proper line breaks
        * **Visual Appeal:** Structure content with headers, subheadings, and lists to make it scan-friendly
        
        **📊 WORD COUNT:**
        * **EXACT TARGET:** Each draft must be EXACTLY {target_word_count} words (±10 words maximum). Count every single word.
        * **VERIFICATION:** Before finalizing each draft, count the words to ensure it meets the {target_word_count}-word requirement.
        * **NO SHORTCUTS:** Do not write shorter drafts. Students need substantial content to edit down to {final_word_count} words.
        
        **✍️ CONTENT REQUIREMENTS:**
        * **Voice:** Ensure authenticity to a high school student's voice, drawing only from provided details
        * **Uniqueness:** Each draft must offer genuinely different angles and approaches - no repetitive content
        * **Detail:** Use detailed examples, specific scenarios, and comprehensive explanations to reach word count
        * **Output:** Each draft as a separate Markdown string within the JSON array
        
        **📋 STRUCTURE TEMPLATE FOR EACH DRAFT:**
        ```
        ## [Compelling Essay Title]
        
        ### Opening Hook
        * Engaging opening statement or question
        * Brief context setting
        
        ### Main Story/Experience
        * **Challenge/Situation:** What happened?
        * **Actions Taken:** What did you do?
          - Specific action 1
          - Specific action 2  
          - Specific action 3
        * **Results:** What was the outcome?
        
        ### Reflection & Growth
        * **Lessons Learned:**
          - Key insight 1
          - Key insight 2
        * **Future Applications:** How will this experience influence your college journey?
        
        ### Conclusion
        * Tie back to the original question
        * Forward-looking statement about goals/aspirations
        ```
        
        **🎯 FINAL INSTRUCTION:** Follow this structure template exactly for all three drafts. Make each essay visually appealing with proper headers, bullet points, and formatting that will render beautifully in a web UI. The goal is essays that are easy to read, edit, and look professional.
        """

        # 6. Generate drafts using Gemini
        generate_content_config = types.GenerateContentConfig(
            system_instruction="You are a helpful assistant that creates 3 essay drafts in JSON array format.",
            temperature=0.7,
            top_p=0.95,
            top_k=40,
            max_output_tokens=8192,
            response_mime_type="application/json",
            response_schema=genai.types.Schema(
                type=genai.types.Type.OBJECT,
                properties={
                    "drafts": genai.types.Schema(
                        type=genai.types.Type.ARRAY,
                        items=genai.types.Schema(
                            type=genai.types.Type.STRING,
                            description="AI-generated essay draft.",
                        ),
                    )
                },
            ),
        )

        # Enhanced retry mechanism for draft generation
        max_retries = 3
        retry_delay = 5  # seconds

        for attempt in range(max_retries):
            try:
                logging.info(f"Attempting draft generation, attempt {attempt + 1}/{max_retries}")

                response = client.models.generate_content(
                    model="gemini-2.5-pro",
                    config=generate_content_config,
                    contents=[
                        types.Content(
                            role="user", parts=[types.Part.from_text(text=prompt)]
                        )
                    ],
                )

                if not response or not response.text:
                    raise ValueError("Empty response from Gemini API")

                response_data = json.loads(response.text)
                drafts = response_data.get("drafts", [])

                if len(drafts) < 3:
                    raise ValueError(f"Expected at least 3 drafts, got {len(drafts)}")

                # Validate draft content
                for i, draft in enumerate(drafts[0:3]):
                    if not draft or not isinstance(draft, str):
                        raise ValueError(f"Invalid draft content at index {i}")
                    if len(draft.strip()) < 100:
                        raise ValueError(f"Draft {i} is too short (< 100 characters)")

                # Save drafts to database
                try:
                    for draft in drafts[0:3]:
                        db.add(
                            PIQDraft(
                                submission_id=submission_id,
                                content=draft,
                                created_at=datetime.now(timezone.utc),
                            )
                        )

                    submission.generation_status = "complete"
                    db.commit()
                    logging.info("Draft generation successful and saved to database")
                except Exception as e:
                    db.rollback()
                    raise HTTPException(
                        status_code=500,
                        detail=f"Database error while saving drafts: {str(e)}",
                    )

                return {
                    "message": "Answers submitted and new drafts generated.",
                    "drafts": drafts,
                }

            except (json.JSONDecodeError, ValueError) as e:
                logging.warning(f"Draft generation attempt {attempt + 1} failed: {str(e)}")
                if attempt == max_retries - 1:
                    # Last attempt failed
                    submission.generation_status = "error"
                    db.commit()
                    raise HTTPException(
                        status_code=500,
                        detail=f"Draft generation failed after {max_retries} attempts: {str(e)}"
                    )

                # Wait before retrying
                retry_delay *= 2  # Exponential backoff

            except Exception as e:
                logging.error(f"Unexpected error during draft generation: {str(e)}")
                submission.generation_status = "error"
                db.commit()
                if "timeout" in str(e).lower() or "connection" in str(e).lower():
                    raise HTTPException(
                        status_code=504,
                        detail="Request timeout - the AI service is taking too long to respond. Please try again."
                    )
                raise HTTPException(
                    status_code=500, detail=f"Draft generation failed: {str(e)}"
                )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error in submit_answers_and_generate_drafts: {str(e)}",
        )


@router.get("/detailed", summary="Detailed User Dashboard with PIQ Questions and UCQs")
def user_dashboard_detailed(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    user_id: UUID | None = None,
):
    try:
        # Use provided user_id only if current user has appropriate permissions
        target_user_id = current_user.id
        
        if user_id:
            try:
                user_roles = [role.role for role in current_user.roles]
                if any(
                    role in [UserRole.SUPERUSER, UserRole.STAFF] for role in user_roles
                ):
                    target_user_id = user_id
                else:
                    raise HTTPException(
                        status_code=403,
                        detail="Not authorized to access other users' data",
                    )
            except Exception as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Error validating user permissions: {str(e)}",
                )

        # Get all PIQ submissions for the target user with related data
        try:
            submissions = db.exec(
                select(PIQSubmission, PIQ, University, Program)
                .join(PIQ, PIQSubmission.piq_id == PIQ.id)
                .join(University, PIQ.university_id == University.id)
                .join(Program, PIQ.program_id == Program.id)
                .where(PIQSubmission.user_id == target_user_id)
            ).all()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching submissions: {str(e)}",
            )

        if not submissions:
            return []

        # Group by university and program
        grouped_data = {}
        
        for submission, piq, university, program in submissions:
            key = f"{university.id}_{program.id}"
            
            if key not in grouped_data:
                grouped_data[key] = {
                    "university_id": str(university.id),
                    "university_name": university.name,
                    "program_id": str(program.id),
                    "program_name": program.title,
                    "piqs": []
                }
            
            # Get UCQs for this submission
            try:
                ucqs = db.exec(
                    select(UserContextQNA)
                    .where(UserContextQNA.piq_submission_id == submission.id)
                    .order_by(UserContextQNA.created_at)
                ).all()
                
                # Get drafts for this submission
                drafts = db.exec(
                    select(PIQDraft)
                    .where(PIQDraft.submission_id == submission.id)
                    .order_by(PIQDraft.created_at)
                ).all()
                
                # Determine status
                status = "not_started"
                if ucqs:
                    answered_ucqs = sum(1 for ucq in ucqs if ucq.answer and ucq.answer.strip())
                    if drafts:
                        status = "completed"
                    elif answered_ucqs == len(ucqs) and answered_ucqs > 0:
                        status = "ready_for_draft"
                    elif answered_ucqs > 0:
                        status = "in_progress"
                    else:
                        status = "ucqs_generated"
                
                piq_data = {
                    "piq_id": str(piq.id),
                    "submission_id": str(submission.id),
                    "question": piq.question,
                    "word_limit": piq.word_limit,
                    "status": status,
                    "generation_status": submission.generation_status,
                    "ucqs": [
                        {
                            "id": str(ucq.id),
                            "question": ucq.question,
                            "answer": ucq.answer,
                            "is_answered": bool(ucq.answer and ucq.answer.strip()),
                            "created_at": ucq.created_at.isoformat(),
                            "updated_at": ucq.updated_at.isoformat() if ucq.updated_at else None
                        } for ucq in ucqs
                    ],
                    "drafts": [
                        {
                            "id": str(draft.id),
                            "content": draft.content,
                            "created_at": draft.created_at.isoformat(),
                            "word_count": len(draft.content.split())
                        } for draft in drafts
                    ],
                    "stats": {
                        "total_ucqs": len(ucqs),
                        "answered_ucqs": sum(1 for ucq in ucqs if ucq.answer and ucq.answer.strip()),
                        "total_drafts": len(drafts)
                    }
                }
                
                grouped_data[key]["piqs"].append(piq_data)
                
            except Exception as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Error processing UCQs and drafts: {str(e)}"
                )

        return list(grouped_data.values())
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error in user_dashboard_detailed: {str(e)}",
        )


@router.delete("/piq/{piq_id}", summary="Delete PIQ and related data")
def delete_piq(
    piq_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Delete a PIQ and all its related data (submissions, UCQs, drafts).
    Only staff/superuser can delete PIQs.
    """
    try:
        # Check permissions
        user_roles = [role.role for role in current_user.roles]
        if not any(role in [UserRole.SUPERUSER, UserRole.STAFF] for role in user_roles):
            raise HTTPException(
                status_code=403,
                detail="Not authorized to delete PIQs"
            )
        
        # Find the PIQ
        try:
            piq = db.exec(select(PIQ).where(PIQ.id == piq_id)).first()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching PIQ: {str(e)}"
            )
        
        if not piq:
            raise HTTPException(status_code=404, detail="PIQ not found")
        
        # Get all submissions for this PIQ
        try:
            submissions = db.exec(
                select(PIQSubmission).where(PIQSubmission.piq_id == piq_id)
            ).all()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching submissions: {str(e)}"
            )
        
        deleted_count = {
            "submissions": 0,
            "ucqs": 0,
            "drafts": 0
        }
        
        # For each submission, delete UCQs and drafts first
        for submission in submissions:
            try:
                # Delete UCQs
                ucqs = db.exec(
                    select(UserContextQNA).where(
                        UserContextQNA.piq_submission_id == submission.id
                    )
                ).all()
                
                for ucq in ucqs:
                    db.delete(ucq)
                    deleted_count["ucqs"] += 1
                
                # Delete drafts
                drafts = db.exec(
                    select(PIQDraft).where(
                        PIQDraft.submission_id == submission.id
                    )
                ).all()
                
                for draft in drafts:
                    db.delete(draft)
                    deleted_count["drafts"] += 1
                
                # Delete submission
                db.delete(submission)
                deleted_count["submissions"] += 1
                
            except Exception as e:
                db.rollback()
                raise HTTPException(
                    status_code=500,
                    detail=f"Error deleting submission data: {str(e)}"
                )
        
        # Finally delete the PIQ
        try:
            db.delete(piq)
            db.commit()
        except Exception as e:
            db.rollback()
            raise HTTPException(
                status_code=500,
                detail=f"Error deleting PIQ: {str(e)}"
            )
        
        return {
            "message": "PIQ and related data deleted successfully",
            "deleted_piq_id": str(piq_id),
            "deleted_counts": deleted_count,
            "piq_question": piq.question
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error in delete_piq: {str(e)}"
        )


@router.get("/overview", summary="User Dashboard Overview")
def user_dashboard_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    user_id: UUID | None = None,
):
    try:
        # Use provided user_id only if current user has appropriate permissions
        target_user_id = current_user.id

        if user_id:
            try:
                user_roles = [role.role for role in current_user.roles]
                if any(
                    role in [UserRole.SUPERUSER, UserRole.STAFF] for role in user_roles
                ):
                    target_user_id = user_id
                else:
                    raise HTTPException(
                        status_code=403,
                        detail="Not authorized to access other users' data",
                    )
            except Exception as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Error validating user permissions: {str(e)}",
                )

        # Get all PIQ submissions for the target user
        try:
            submissions = db.exec(
                select(PIQSubmission).where(PIQSubmission.user_id == target_user_id)
            ).all()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching submissions: {str(e)}",
            )

        if not submissions:
            raise HTTPException(
                status_code=404, detail="No submissions found for user."
            )

        # Map: (university_id, program_id) -> list of submission ids
        try:
            group_map = {}
            piq_ids = [s.piq_id for s in submissions]

            piqs = db.exec(
                select(PIQ, University, Program)
                .join(University, PIQ.university_id == University.id)
                .join(Program, PIQ.program_id == Program.id)
                .where(PIQ.id.in_(piq_ids))
            ).all()

            piq_id_to_uni_prog = {
                piq.id: (university, program) for piq, university, program in piqs
            }
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Database error while fetching PIQ data: {str(e)}",
            )

        try:
            for s in submissions:
                uni, prog = piq_id_to_uni_prog.get(s.piq_id, (None, None))
                if not uni or not prog:
                    continue
                key = (uni.id, prog.id)
                group_map.setdefault(
                    key,
                    {
                        "university_id": uni.id,
                        "university_name": uni.name,
                        "program_id": prog.id,
                        "program_name": prog.title,
                        "submission_ids": [],
                    },
                )
                group_map[key]["submission_ids"].append(s.id)
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error processing submissions data: {str(e)}"
            )

        # For each group, calculate totals
        try:
            result = []
            for group in group_map.values():
                submission_ids = group["submission_ids"]
                total_submissions = len(submission_ids)

                try:
                    total_questions = db.exec(
                        select(UserContextQNA).where(
                            UserContextQNA.piq_submission_id.in_(submission_ids)
                        )
                    ).all()
                except Exception as e:
                    raise HTTPException(
                        status_code=500,
                        detail=f"Database error while fetching questions: {str(e)}",
                    )

                total_questions_count = len(total_questions)
                try:
                    answered_questions_count = sum(
                        1 for q in total_questions if q.answer and q.answer.strip()
                    )
                except Exception as e:
                    raise HTTPException(
                        status_code=500,
                        detail=f"Error counting answered questions: {str(e)}",
                    )

                result.append(
                    {
                        "university_id": group["university_id"],
                        "university_name": group["university_name"],
                        "program_id": group["program_id"],
                        "program_name": group["program_name"],
                        "total_piq_submissions": total_submissions,
                        "total_ucqs_generated": total_questions_count,
                        "total_ucqs_answered": answered_questions_count,
                    }
                )

            return result
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error calculating totals: {str(e)}"
            )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error in user_dashboard_overview: {str(e)}",
        )


@router.get("/standalone/piqs", summary="Get all active standalone PIQs for users")
def get_standalone_piqs_for_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get all active standalone PIQs (university_id=null, program_id=null) for regular users.
    """
    try:
        # Query for active standalone PIQs
        statement = select(PIQ).where(
            PIQ.university_id.is_(None),
            PIQ.program_id.is_(None),
            PIQ.is_active == True
        ).order_by(PIQ.created_at.desc())
        
        piqs = db.exec(statement).all()
        
        # Add UCQ generation flag for each PIQ
        piq_objects = piq_objects_with_ucq_flag(piqs, current_user, db)
        
        return {
            "piq_objects": piq_objects,
            "university_name": None,
            "program_name": None,
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching standalone PIQs: {str(e)}"
        )


@router.get("/standalone/overview", summary="Get standalone PIQ stats for dashboard")
def get_standalone_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get overview stats for standalone PIQs for the current user.
    """
    try:
        # Get all standalone PIQ submissions for the current user
        submissions = db.exec(
            select(PIQSubmission, PIQ)
            .join(PIQ, PIQSubmission.piq_id == PIQ.id)
            .where(
                PIQSubmission.user_id == current_user.id,
                PIQ.university_id.is_(None),
                PIQ.program_id.is_(None),
                PIQ.is_active == True
            )
        ).all()
        
        if not submissions:
            return {
                "university_id": None,
                "university_name": "General PIQs",
                "program_id": None,
                "program_name": "Standalone Questions",
                "total_piq_submissions": 0,
                "total_ucqs_generated": 0,
                "total_ucqs_answered": 0,
            }
        
        submission_ids = [s.id for s, _ in submissions]
        
        # Get all UCQs for these submissions
        total_questions = db.exec(
            select(UserContextQNA).where(
                UserContextQNA.piq_submission_id.in_(submission_ids)
            )
        ).all()
        
        answered_questions_count = sum(
            1 for q in total_questions if q.answer and q.answer.strip()
        )
        
        return {
            "university_id": None,
            "university_name": "General PIQs",
            "program_id": None,
            "program_name": "Standalone Questions",
            "total_piq_submissions": len(submissions),
            "total_ucqs_generated": len(total_questions),
            "total_ucqs_answered": answered_questions_count,
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching standalone PIQ overview: {str(e)}"
        )


@router.get("/university/{university_id}/piqs", summary="Get university-only PIQs")
def get_university_only_piqs(
    university_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get PIQs that are specific to a university but not to any program 
    (university_id exists, program_id is null).
    """
    try:
        # Validate university exists
        university = db.exec(
            select(University).where(University.id == university_id)
        ).first()
        
        if not university:
            raise HTTPException(status_code=404, detail="University not found")
        
        # Query for university-only PIQs
        statement = select(PIQ).where(
            PIQ.university_id == university_id,
            PIQ.program_id.is_(None),
            PIQ.is_active == True
        ).order_by(PIQ.created_at.desc())
        
        piqs = db.exec(statement).all()
        
        # Add UCQ generation flag for each PIQ
        piq_objects = piq_objects_with_ucq_flag(piqs, current_user, db)
        
        return {
            "piq_objects": piq_objects,
            "university_name": university.name,
            "program_name": None,
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching university-only PIQs: {str(e)}"
        )


@router.get("/university/{university_id}/overview", summary="Get university-only PIQ stats")
def get_university_only_overview(
    university_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get overview stats for university-only PIQs for the current user.
    """
    try:
        # Validate university exists
        university = db.exec(
            select(University).where(University.id == university_id)
        ).first()
        
        if not university:
            raise HTTPException(status_code=404, detail="University not found")
        
        # Get all university-only PIQ submissions for the current user
        submissions = db.exec(
            select(PIQSubmission, PIQ)
            .join(PIQ, PIQSubmission.piq_id == PIQ.id)
            .where(
                PIQSubmission.user_id == current_user.id,
                PIQ.university_id == university_id,
                PIQ.program_id.is_(None),
                PIQ.is_active == True
            )
        ).all()
        
        if not submissions:
            return {
                "university_id": university_id,
                "university_name": university.name,
                "program_id": None,
                "program_name": f"{university.name} General",
                "total_piq_submissions": 0,
                "total_ucqs_generated": 0,
                "total_ucqs_answered": 0,
            }
        
        submission_ids = [s.id for s, _ in submissions]
        
        # Get all UCQs for these submissions
        total_questions = db.exec(
            select(UserContextQNA).where(
                UserContextQNA.piq_submission_id.in_(submission_ids)
            )
        ).all()
        
        answered_questions_count = sum(
            1 for q in total_questions if q.answer and q.answer.strip()
        )
        
        return {
            "university_id": university_id,
            "university_name": university.name,
            "program_id": None,
            "program_name": f"{university.name} General",
            "total_piq_submissions": len(submissions),
            "total_ucqs_generated": len(total_questions),
            "total_ucqs_answered": answered_questions_count,
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching university-only PIQ overview: {str(e)}"
        )
