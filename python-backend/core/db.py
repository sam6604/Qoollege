import json
import os
from sqlmodel import Session, create_engine, select

from app import crud
from app.core.config import settings
from app.models.user import User, UserCreate
from app.models.user_role import UserRole
from app.models.interest import Interest, InterestCreate
from app.models.activity import Activity, ActivityCreate
from app.models.highschool import HighSchool, HighSchoolCreate

engine = create_engine(str(settings.SQLALCHEMY_DATABASE_URI))


def init_db(session: Session) -> None:
    get_admin_user(session)
    setup_intrestes(session)
    setp_activities(session)
    setup_high_schools(session)

def setup_high_schools(session):
    # Get JSON file path
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    json_file_path = os.path.join(BASE_DIR, "high_school.json")

    # Verify file existence
    if not os.path.exists(json_file_path):
        raise FileNotFoundError(f"File not found: {json_file_path}")

    # Load JSON data
    with open(json_file_path, "r", encoding="utf-8") as file:
        high_schools_data = json.load(file)

    # Insert schools into the database
    for school_data in high_schools_data:
        high_school = session.exec(
            select(HighSchool).where(HighSchool.name == school_data["name"])
        ).first()

        if not high_school:
            high_school_in = HighSchoolCreate(
                **school_data)  # Unpack all fields
            print(high_school_in)
            crud.create_high_school(
                session=session, high_school_in=high_school_in)

    session.commit()


def setp_activities(session):
    activities = [
        "Sports",
        "Music",
        "Theater and Drama",
        "Debate and Public Speaking",
        "Volunteering and Community Service",
        "Science Clubs",
        "Math Clubs",
        "Art and Craft",
        "Math Clubs",
        "Writing",
        "Math Clubs",
        "Student Government and Leadership",
        "Language Clubs"
    ]

    for activity_name in activities:
        activity = session.exec(
            select(Activity).where(Activity.name == activity_name)
        ).first()
        if not activity:
            Activity_in = ActivityCreate(
                name=activity_name,
            )
            activity = crud.create_activity(
                session=session, activity_in=Activity_in)

    session.commit()  # Commit all changes


def setup_intrestes(session):
    interests = [
        "Arts and Humanities",
        "Social Sciences",
        "Business and Economics",
        "Mathematics",
        "Health and Medicine",
        "Computer Science and Information Technology",
        "Law and Public Policy",
        "Physical Sciences",
        "Engineering",
        "Environmental Science",
        "Education"
    ]
    for interest_name in interests:
        interest = session.exec(
            select(Interest).where(Interest.name == interest_name)
        ).first()
        if not interest:
            Interest_in = InterestCreate(
                name=interest_name,
            )
            interest = crud.create_interest(
                session=session, interest_in=Interest_in)

    session.commit()  # Commit all changes


def get_admin_user(session):
    user = session.exec(
        select(User).where(User.email == settings.FIRST_SUPERUSER)
    ).first()
    if not user:
        user_in = UserCreate(
            first_name='Super',
            last_name='Admin',
            email=settings.FIRST_SUPERUSER,
            password=settings.FIRST_SUPERUSER_PASSWORD,
        )
        user = crud.create_user(session=session, user_create=user_in)
        user_role = UserRole(
            user_id=user.id,
            role="SUPERUSER"
        )
        session.add(user_role)
        session.commit()  # Commit all changes

        session.refresh(user_role)  # Refresh the instance to get the new ID
        session.refresh(user)

        print(f"Admin user created: {user.email}")
    else:
        print(f"Admin user already exists: {user.email}")

    return user
