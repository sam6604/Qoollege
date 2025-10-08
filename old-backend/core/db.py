import json
import os

from sqlalchemy.pool import QueuePool
from sqlmodel import Session, create_engine, select

from app import crud
from app.constants.user_role import UserRole as UserRoleConstants
from app.core.config import settings
from app.core.logging import get_logger
from app.models.highschool import HighSchool, HighSchoolCreate
from app.models.interest import Interest, InterestCreate
from app.models.user import User
from app.models.user_role import UserRole
from app.schemas.user import UserCreate

engine = create_engine(
    str(settings.SQLALCHEMY_DATABASE_URI),
    pool_size=20,  # Increase from default 5
    max_overflow=30,  # Increase from default 10
    pool_timeout=30,  # Seconds to wait before timing out
    pool_pre_ping=True,  # Enable connection health checks
    pool_recycle=3600,  # Recycle connections after 1 hour
    poolclass=QueuePool,
)

logger = get_logger("database")


def init_db(session: Session) -> None:
    get_admin_user(session)
    setup_intrestes(session)
    setup_high_schools(session)


def setup_high_schools(session):
    # Get JSON file path
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    json_file_path = os.path.join(BASE_DIR, "high_school.json")

    # Verify file existence
    if not os.path.exists(json_file_path):
        raise FileNotFoundError(f"File not found: {json_file_path}")

    # Load JSON data
    with open(json_file_path, encoding="utf-8") as file:
        high_schools_data = json.load(file)

    # Insert schools into the database
    for school_data in high_schools_data:
        high_school = session.exec(
            select(HighSchool).where(HighSchool.name == school_data["name"])
        ).first()

        if not high_school:
            high_school_in = HighSchoolCreate(**school_data)  # Unpack all fields
            logger.debug("Creating high school", name=school_data.get('name', 'unknown'))
            crud.create_high_school(session=session, high_school_in=high_school_in)

    session.commit()


def setup_intrestes(session):
    # Generic non-academic, non-sports interests/activities
    # These serve as a consistent list for both AI collection and user selection
    interests = [
        # Arts & Creative
        "Theater & Drama",
        "Dance",
        "Music & Band",
        "Photography",
        "Film & Video Production",
        "Creative Writing",
        "Visual Arts",
        "Poetry & Spoken Word",
        
        # Leadership & Service
        "Student Government",
        "Community Service",
        "Volunteering",
        "Peer Mentoring",
        "Environmental Activism",
        "Social Justice Advocacy",
        
        # Cultural & Social
        "Cultural Clubs",
        "International Student Organizations",
        "Language Exchange",
        "Religious & Spiritual Groups",
        "LGBTQ+ Organizations",
        "Greek Life",
        
        # Hobbies & Interests
        "Gaming & Esports",
        "Chess Club",
        "Debate & Public Speaking",
        "Model UN",
        "Robotics",
        "Coding & Technology",
        "Entrepreneurship",
        "Investment Club",
        
        # Wellness & Recreation
        "Outdoor Adventure",
        "Hiking & Nature",
        "Yoga & Meditation",
        "Cooking Club",
        "Board Games",
        "Book Club",
        
        # Media & Communications
        "Student Newspaper",
        "Radio Station",
        "Podcasting",
        "Social Media Management",
        "Broadcasting",
        "Journalism",
        
        # Professional Development
        "Career Networking",
        "Industry Clubs",
        "Professional Societies",
        "Internship Programs",
        "Research Groups",
        "Academic Competitions"
    ]

    for interest_name in interests:
        interest = session.exec(
            select(Interest).where(Interest.name == interest_name)
        ).first()
        if not interest:
            Interest_in = InterestCreate(
                name=interest_name,
            )
            interest = crud.create_interest(session=session, interest_in=Interest_in)

    session.commit()  # Commit all changes


def get_admin_user(session):
    user = session.exec(
        select(User).where(User.email == settings.FIRST_SUPERUSER)
    ).first()
    if not user:
        user_in = UserCreate(
            first_name="Super",
            last_name="Admin",
            email=settings.FIRST_SUPERUSER,
            password=settings.FIRST_SUPERUSER_PASSWORD,
        )
        user = crud.create_user(session=session, user_create=user_in)
        user_role = UserRole(user_id=user.id, role=UserRoleConstants.SUPERUSER)
        session.add(user_role)
        session.commit()  # Commit all changes

        session.refresh(user_role)  # Refresh the instance to get the new ID
        session.refresh(user)

        logger.info("Admin user created", email=user.email)
    else:
        logger.debug("Admin user already exists", email=user.email)

    return user
