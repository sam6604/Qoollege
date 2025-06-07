from datetime import datetime
import uuid
from app.models.user import User
from fastapi import APIRouter, BackgroundTasks
from app.api.deps import SessionDep, CurrentUser
from sqlmodel import select
from app.models.education import Education
from app.support.recommendation_iii import get as get_iii
from app.api.routes.university import load_university_data 
from app.models.recommendation import Recommendation, RecommendedUniversity
import json
router = APIRouter(prefix="/recommendations", tags=["recommendations"])

def trigger_recommendation_engine(
    background_tasks: BackgroundTasks,
    user_id: str,
    session: SessionDep,
):
    background_tasks.add_task(recommend_universities, user_id, session)

    return {"message": "Recommendation engine triggered successfully."}


def recommend_universities(
    user_id: str,
    session: SessionDep,
):
    recommendation = session.exec(
        select(Recommendation)
        .where(Recommendation.user_id == user_id)
        .where(Recommendation.status != "completed" or Recommendation.status != "cancelled")
    ).all()

    for rec in recommendation:
        rec.status = "cancelled"
        session.add(rec)
        session.commit()

    recommendation = Recommendation(
        user_id=user_id,
        created_at=datetime.utcnow(),
        status="new",
    )

    session.add(recommendation)
    session.commit()
    session.refresh(recommendation)

    education = session.exec(
        select(Education)
        .where(Education.owner_id == user_id)
        .order_by(Education.graduation_year.desc())
    ).first()

    if not education:
        recommendation.status = "EDUCATION_NOT_FOUND"
        session.add(recommendation)
        session.commit()
        session.refresh(recommendation)
        return
    
    if education.cgpa is None:
        recommendation.status = "CGPA_NOT_FOUND"
        session.add(recommendation)
        session.commit()
        session.refresh(recommendation)
        return

    recommendation.status = "processing"
    session.add(recommendation)
    session.commit()
    session.refresh(recommendation)

    student = {
        "SAT": education.sat,
        "ACT": education.act,
        "GPA": education.cgpa,
    }
    
    student_preference = session.exec(
        select(User).where(User.id == user_id).with_only_columns(User.preference)
    ).first()

    print(f"Student preferences: {student_preference}")

    try:
        student_preference = json.loads(student_preference) if student_preference else None
    except json.JSONDecodeError:
        student_preference = None
        print(f"Error decoding JSON: {student_preference}")
    
    universities = get_iii(student, student_preference)

    for uni in universities[:6]:
        # Define keys to exclude
        excluded_keys = {"uuid", "user_score", "min_score", "max_score", "classification", "zone", "acceptance_rate"}

        # Create extra_data with all keys except excluded ones
        extra_data = {}
        for key, value in uni.items():
            if key not in excluded_keys:
                if isinstance(value, uuid.UUID):
                    extra_data[key] = str(value)
                else:
                    extra_data[key] = value

        recommended_entry = RecommendedUniversity(
                                recommendation_id=recommendation.id,
                                university_id=uni.get("id"),
                                user_score=uni.get("user_score"),
                                min_score=uni.get("min_score"),
                                max_score=uni.get("max_score"),
                                classification=uni.get("classification", None),
                                zone=uni.get("zone", None),
                                acceptance_rate=uni.get("acceptance_rate", None),
                                extra_data=extra_data
                            )
        session.add(recommended_entry)
        session.commit()

    recommendation.status = "completed"
    session.add(recommendation)
    session.commit()
    session.refresh(recommendation)

    print("Recommendation engine completed successfully.")
    
@router.post("/get-latest-recommendation")
def get_latest_recommendation(current_user: CurrentUser, session: SessionDep):
    last_recommendation = session.exec(
        select(Recommendation)
        .where(Recommendation.user_id == current_user.id)
        .where(Recommendation.status != "completed" and Recommendation.status != "cancelled")
        .order_by(Recommendation.created_at.desc())
    ).first()

    recommendation_status = last_recommendation.status if last_recommendation else "none"

    last_completed_recommendation = session.exec(
        select(Recommendation)
        .where(Recommendation.user_id == current_user.id)
        .where(Recommendation.status == "completed")
        .order_by(Recommendation.created_at.desc())
    ).first()

    if last_completed_recommendation:
        temp_rec = session.exec(
            select(RecommendedUniversity)
            .where(RecommendedUniversity.recommendation_id == last_completed_recommendation.id)
        ).all()

        universities = load_university_data()
        university_map = {str(u["id"]): u for u in universities}

        recommendations = []
        try:
            for recommendation in temp_rec:
                university_data = university_map.get(str(recommendation.university_id))
                if university_data:
                    recommendations.append({
                        **recommendation.model_dump(),
                        "university": {
                            key: university_data[key] for key in ["id", "name", "academics", "admissions"]
                        },
                    })
                else:
                    print(f"No university found for university_id={recommendation.university_id}")

        except Exception as e:
            print(f"Error in get_latest_recommendation: {e}")
            recommendations = []
    else:
        recommendations = []
    return {
        "status": recommendation_status,
        "recommendations": recommendations
    }
    


    



