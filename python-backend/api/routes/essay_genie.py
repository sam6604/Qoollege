from datetime import datetime, timezone
import json

from google import genai
from google.genai import types
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_
from sqlalchemy.orm import Session
from sqlmodel import select

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.piq_essay import (
    PIQ,
    PIQCreateRequest,
    PIQDraft,
    PIQRequest,
    PIQRequestforUCQ,
    PIQSubmission,
    UCQAnswerRequest,
    UCQAnswersRequest,
    UserContextQNA,
)
from app.models.university import Program, University
from app.models.user import User


client = genai.Client(api_key=settings.GEMINI_API_KEY)

router = APIRouter(prefix="/essay_genie", tags=["essay_genie"])

generate_content_config = types.GenerateContentConfig(
    system_instruction="""You are an expert in USA university admission.
    You are given a university name and a program name.
    Generate a list of 10 PIQ essay questions for the given university and program.
    Each question should be followed by a word limit.
    The questions should be relevant to the program and university.
    The questions should be unique and not repetitive.
    The questions should be in the format of a JSON object with the following keys:
    - question: The question text (DO NOT include word limits in parentheses or within the text)
    - word_limit: The word limit as a numeric value only

    Strictly do not add '(xxx words)' inside the question string. Only set the word limit using the 'word_limit' field.
    Search the internet for the latest PIQ essay questions for the given university and program.  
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
                description="List of 10 interview-style questions with corresponding explanations."
            )
        }
    ),
)


# Generate PIQ questions for a specific university and program
@router.post("/piq")
async def generate_piq(
    request: PIQRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Fetch or generate PIQ questions for a specific university and program.
    """
    university_id = request.university_id
    program_id = request.program_id
    
    university = db.execute(select(University).where(University.id == university_id)).scalar_one_or_none()
    program = db.execute(select(Program).where(Program.id == program_id)).scalar_one_or_none()

    if not university:
        raise HTTPException(status_code=404, detail="University not found")
    
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    
    # Fetch the generated PIQ objects from the database
    piq_objects = db.exec(
        select(PIQ).where(
            and_(
                PIQ.university_id == university_id,
                PIQ.program_id == program_id,
                PIQ.is_active == True
            )
        )
    ).all()

    # Check if PIQ objects already exist
    if piq_objects:
        piq_objects = piq_objects_with_ucq_flag(piq_objects, current_user, db)
        return {
            "piq_objects": piq_objects,
            "university_name": university.name,
            "program_name": program.title
        }
    
    # Create a prompt for the Gemini model
    prompt = f"university name: {university.name}, Program name: {Program.title}"

    # Prepare contents for the request
    contents = [
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=prompt)]
        )
    ]

    # Generate response
    try:
        response = client.models.generate_content(
            model="gemini-2.0-flash-lite",
            config=generate_content_config,
            contents=contents
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating content: {str(e)}")
    
    try:
        response_data = json.loads(response.text)
        questions = response_data.get("questions", [])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Error parsing response: {str(e)}")
    
    # Check if questions are in the expected format
    if not isinstance(questions, list) or len(questions) != 10:
        raise HTTPException(status_code=500, detail="Invalid response format from API")
    

    for question_data in questions:
        question = question_data.get("question")
        word_limit = question_data.get("word_limit")

        piq_object = PIQ(
            university_id=university_id,
            program_id=program_id,
            question=question,
            word_limit=word_limit,
            created_by=None, # created_by should be None for automated generation
            is_active=True,
            created_at=datetime.now(timezone.utc)
        )
        
        # Add the PIQ object to the database
        db.add(piq_object)
        db.commit()
    
    # Fetch the generated PIQ objects from the database
    piq_objects = db.exec(
        select(PIQ).where(
            and_(
                PIQ.university_id == university_id,
                PIQ.program_id == program_id,
                PIQ.is_active == True
            )
        )
    ).all()
    piq_objects = piq_objects_with_ucq_flag(piq_objects, current_user, db)

    temp = {
        "university_name": university.name,
        "program_name": program.title,
        "piq_objects": piq_objects
    }

    return temp


def piq_objects_with_ucq_flag(piq_objects, user, db):
    """
    For each PIQ, return a dict with all PIQ fields and a ucq_generated flag for the user.
    """
    result = []
    for piq in piq_objects:
        submission = db.exec(
            select(PIQSubmission).where(
                PIQSubmission.user_id == user.id,
                PIQSubmission.piq_id == piq.id
            )
        ).first()
        ucq_generated = False
        if submission:
            ucq_generated = db.exec(
                select(UserContextQNA).where(
                    UserContextQNA.piq_submission_id == submission.id
                )
            ).first() is not None
        piq_dict = piq.dict() if hasattr(piq, "dict") else piq.__dict__.copy()
        piq_dict["ucq_generated"] = ucq_generated
        result.append(piq_dict)
    return result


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
    # Extract fields from the request body model
    university_id = essay.university_id
    program_id = essay.program_id
    question = essay.question
    word_limit = essay.word_limit
    is_active = essay.is_active

    # Check if university and program exist
    university = db.execute(select(University).where(University.id == university_id)).scalar_one_or_none()
    program = db.execute(select(Program).where(Program.id == program_id)).scalar_one_or_none()

    if not university:
        raise HTTPException(status_code=404, detail="University not found")
    
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    # Create new PIQ object
    piq_object = PIQ(
        university_id=university_id,
        program_id=program_id,
        question=question,
        word_limit=word_limit,
        created_by=user.id,
        is_active=is_active,
        created_at=datetime.now(timezone.utc)
    )

    db.add(piq_object)
    db.commit()
    
    temp = {
        "message": "PIQ essay question added successfully",
        "PIQ_id": piq_object.id,
        "question": question,
        "word_limit": word_limit,
    }

    return temp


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
    piq_id = request.piq_id
    piq = db.exec(select(PIQ).where(PIQ.id == piq_id)).first()
    if not piq:
        raise HTTPException(status_code=404, detail="PIQ not found")
    
    existing_submission = db.exec(
        select(PIQSubmission).where(
            and_(
                PIQSubmission.user_id == current_user.id,
                PIQSubmission.piq_id == piq_id,
            )
        )
    ).first()

    if not existing_submission:
        existing_submission = PIQSubmission(
            user_id=current_user.id,
            piq_id=piq_id,
        )
        db.add(existing_submission)
        db.commit()

    existing_questions = db.exec(
        select(UserContextQNA).where(UserContextQNA.piq_submission_id == existing_submission.id)
    ).all()

    if existing_questions:
        existing_drafts = db.exec(
            select(PIQDraft).where(PIQDraft.submission_id == existing_submission.id)
        ).all()
        drafts = [{"id": d.id, "content": d.content} for d in existing_drafts] if existing_drafts else []
        
        return {
            "submission_id": existing_questions[0].piq_submission_id,
            "main_piq_question": piq.question,
            "ucqs": [{"id": q.id, "question": q.question, "answer":q.answer} for q in existing_questions],
            "piq_drafts": drafts
        }


    # ✨ Include user context in the prompt
    prompt = f"""
    You are an expert in USA university admissions.

    Use the following user details to personalize the follow-up questions:

    - Full Name: {current_user.first_name or ""} {current_user.last_name or ""}
    - Gender: {current_user.gender or "Not specified"}
    - Date of Birth: {current_user.date_of_birth or "Not specified"}
    - About: {current_user.about or "Not provided"}
    - Preferences: {current_user.preference or "Not specified"}

    Given this PIQ question:  
    **"{piq.question}"**

    Generate atleast 3 thoughtful and personalized follow-up questions that help the applicant reflect deeply before writing their essay.  

    Return them in this JSON format: ["",""]
    """
    try:
        response = client.models.generate_content(
            model="gemini-2.0-flash-lite",
            contents=[types.Content(
                role="user",
                parts=[types.Part(text=prompt)]
            )],
            config=types.GenerateContentConfig(
                temperature=0.7,
                response_mime_type="application/json",
                response_schema=genai.types.Schema(
                            type=genai.types.Type.ARRAY,
                            items=genai.types.Schema(
                                type=genai.types.Type.STRING,
                                description="Follow-up question."
                            )
                        ),
            )
        )
        ucqs = json.loads(response.text)
    except Exception as e:
        existing_submission.generation_status = "error"
        db.commit()
        raise HTTPException(status_code=500, detail=f"Gemini error: {str(e)}")

    stored_questions = []
    for q in ucqs:
        context_qna = UserContextQNA(
            piq_submission_id=existing_submission.id,
            question=q,
            answer=None,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc)
        )
        db.add(context_qna)
        stored_questions.append({
            "id": context_qna.id,
            "question": context_qna.question
        })

    existing_submission.generation_status = "processing"
    db.commit()

    return {
        "submission_id": existing_submission.id,
        "main_piq_question": piq.question,
        "ucqs": stored_questions,
        "piq_drafts": [],  # No drafts generated yet
    }


# Submit answers and generate drafts
@router.post("/submit_answers_and_generate_drafts")
async def submit_answers_and_generate_drafts(
    request: UCQAnswersRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Submit multiple UCQ answers and generate AI drafts.
    """

    submission_id = request.submission_id
    
    # 2. Validate submission and user access
    submission = db.exec(select(PIQSubmission).where(PIQSubmission.id == submission_id)).first()
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found.")

    if submission.user_id != current_user.id and "SUPERUSER" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="Not authorized to access this submission.")
    
    updated_qnas = []
    answers_changed = False  # Track if any answers were actually modified

    # 1. Update all answers
    for answer_item in request.answers:

        qna = db.exec(
            select(UserContextQNA).where(
                UserContextQNA.id == answer_item.question_id,
                UserContextQNA.piq_submission_id == submission_id
            )
        ).first()

        if not qna:
            raise HTTPException(status_code=404, detail=f"Question ID {answer_item.question_id} not found.")

        # Only update if answer is actually different
        if qna.answer != answer_item.answer:
            answers_changed = True
            qna.answer = answer_item.answer
            qna.updated_at = datetime.now(timezone.utc)
        
        updated_qnas.append(qna)

    db.commit()

    # 3. Fetch all context QNAs for draft generation
    context_qnas = db.exec(
        select(UserContextQNA).where(UserContextQNA.piq_submission_id == submission_id)
    ).all()

    for qna in context_qnas:
        if not qna.answer or qna.answer.strip() == "":
            raise HTTPException(status_code=400, detail=f"Missing answer for: {qna.question}")

    # 4. Handle existing drafts - CHANGED LOGIC HERE
    existing_drafts = db.exec(
        select(PIQDraft).where(PIQDraft.submission_id == submission_id)
    ).all()

    # Return existing drafts if no answers were changed
    if existing_drafts and not answers_changed:
        return {
            "message": "Answers submitted. Existing drafts returned (no changes detected).",
            "drafts": [d.content for d in existing_drafts]
        }

    # Delete old drafts only if answers changed
    if answers_changed and existing_drafts:
        for draft in existing_drafts:
            db.delete(draft)
        db.commit()

    # Rest of your original code remains exactly the same...
    # 5. Prepare prompt
    context_text = "\n".join(
    f"### Question:\n{qna.question}\n\n**Response:** {qna.answer}" for qna in context_qnas
    )
    
    university_name = db.exec(select(University).where(University.id == submission.piq.university_id)).first().name
    program_name = db.exec(select(Program).where(Program.id == submission.piq.program_id)).first().title
    piq_text = submission.piq.question

    prompt = f"""
        Generate three distinct essay drafts for a University of California Personal Insight Question (PIQ). Each draft must adhere to a limit of approximately 350 words and be formatted in pure Markdown.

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

        **Important Considerations:**
        * Strictly adhere to the ~350-word limit for each draft.
        * Ensure authenticity to a high school student's voice, drawing only from provided details.
        * Maintain clarity and conciseness.
        * Ensure the three drafts offer genuinely different angles and do not repeat content.
        * Output each draft as a separate Markdown string within the JSON array.
        * Draft should start with the main content, i.e. title (skip Draft 1, Draft 2, Draft 3, etc)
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
                        description="AI-generated essay draft."
                    )
                )
            }
        ),
    )

    try:
        response = client.models.generate_content(
            model="gemini-2.0-flash-lite",
            config=generate_content_config,
            contents=[types.Content(role="user", parts=[types.Part.from_text(text=prompt)])]
        )
        response_data = json.loads(response.text)
        drafts = response_data.get("drafts", [])

        if len(drafts) != 3:
            raise ValueError("Expected exactly 3 drafts.")

        for draft in drafts:
            db.add(PIQDraft(
                submission_id=submission_id,
                content=draft,
                created_at=datetime.now(timezone.utc)
            ))

        submission.generation_status = "complete"
        db.commit()

        return {
            "message": "Answers submitted and new drafts generated.",
            "drafts": drafts
        }

    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Error occurred while parsing response")
    except ValueError as e:
        raise HTTPException(status_code=500, detail=f"Invalid number of drafts generated, Try again.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Draft generation failed, Try again.")
    
    
@router.get("/overview", summary="User Dashboard Overview")
def user_dashboard_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Get all PIQ submissions for the current user
    submissions = db.exec(
        select(PIQSubmission).where(PIQSubmission.user_id == current_user.id)
    ).all()

    if not submissions:
        raise HTTPException(status_code=404, detail="No submissions found for user.")

    # Map: (university_id, program_id) -> list of submission ids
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

    for s in submissions:
        uni, prog = piq_id_to_uni_prog.get(s.piq_id, (None, None))
        if not uni or not prog:
            continue
        key = (uni.id, prog.id)
        group_map.setdefault(key, {
            "university_id": uni.id,
            "university_name": uni.name,
            "program_id": prog.id,
            "program_name": prog.title,
            "submission_ids": []
        })
        group_map[key]["submission_ids"].append(s.id)

    # For each group, calculate totals
    result = []
    for group in group_map.values():
        submission_ids = group["submission_ids"]
        total_submissions = len(submission_ids)

        total_questions = db.exec(
            select(UserContextQNA)
            .where(UserContextQNA.piq_submission_id.in_(submission_ids))
        ).all()

        total_questions_count = len(total_questions)
        answered_questions_count = sum(
            1 for q in total_questions if q.answer and q.answer.strip()
        )

        result.append({
            "university_id": group["university_id"],
            "university_name": group["university_name"],
            "program_id": group["program_id"],
            "program_name": group["program_name"],
            "total_piq_submissions": total_submissions,
            "total_ucqs_generated": total_questions_count,
            "total_ucqs_answered": answered_questions_count
        })

    return result
