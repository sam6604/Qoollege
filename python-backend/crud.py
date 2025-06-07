import uuid
from typing import Any

from sqlmodel import Session, select

from app.core.security import get_password_hash, verify_password

from app.models.user import Item, ItemCreate, User, UserCreate, UserUpdate
from app.models.education import Education, EducationCreate
from app.models.user_activity import UserActivity
# Import new models
from app.models.work import Work, WorkCreate
from app.models.interest import Interest, InterestCreate
from app.models.user_interest import UserInterest
from app.models.chat_messeage_history import ChatMessage
from app.models.activity import Activity, ActivityCreate
from app.models.highschool import HighSchool, HighSchoolCreate
from sqlalchemy.orm import selectinload


def create_user(*, session: Session, user_create: UserCreate) -> User:
    if user_create.password:
        db_obj = User.model_validate(
            user_create, update={"hashed_password": get_password_hash(user_create.password)}
        )
    else:
        db_obj = User.model_validate(user_create)
        
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj


# Create instances of the CRUD classes
def update_user(*, session: Session, db_user: User, user_in: UserUpdate) -> Any:
    user_data = user_in.model_dump(exclude_unset=True)
    extra_data = {}
    if "password" in user_data:
        password = user_data["password"]
        hashed_password = get_password_hash(password)
        extra_data["hashed_password"] = hashed_password
    db_user.sqlmodel_update(user_data, update=extra_data)
    session.add(db_user)
    session.commit()
    session.refresh(db_user)
    return db_user


def get_user_by_email(*, session: Session, email: str) -> User | None:
    statement = (
        select(User)
        .where(User.email == email)
        .options(selectinload(User.roles))
    )
    session_user = session.exec(statement).first()
    return session_user


def authenticate(*, session: Session, email: str, password: str) -> User | None:
    db_user = get_user_by_email(session=session, email=email)
    if not db_user:
        return None
    if not verify_password(password, db_user.hashed_password):
        return None
    return db_user


def create_item(*, session: Session, item_in: ItemCreate, owner_id: uuid.UUID) -> Item:
    db_item = Item.model_validate(item_in, update={"owner_id": owner_id})
    session.add(db_item)
    session.commit()
    session.refresh(db_item)
    return db_item

def create_education(*, session: Session, education_in: EducationCreate, owner_id: uuid.UUID) -> Education:
    db_education = Education.model_validate(education_in, update={"owner_id": owner_id})
    session.add(db_education)
    session.commit()
    session.refresh(db_education)
    return db_education

def create_work(*, session: Session, work_in: WorkCreate, owner_id: uuid.UUID) -> Work:
    db_work = Work.model_validate(work_in, update={"owner_id": owner_id})
    session.add(db_work)
    session.commit()
    session.refresh(db_work)
    return db_work

# Functions for Interest
def create_interest(*, session: Session, interest_in: InterestCreate) -> Interest:
    db_obj = Interest(**interest_in.model_dump())  # Create Interest from InterestCreate data
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj

def create_user_interest(*, session: Session, user_id: uuid.UUID, interest_id: uuid.UUID) -> UserInterest:
    db_obj = UserInterest(user_id=user_id, interest_id=interest_id)
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj

def create_user_activity(*, session: Session, user_id: uuid.UUID, activity_id: uuid.UUID) -> UserActivity:
    db_obj = UserActivity(user_id=user_id, id=activity_id)
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj


def create_user_ChatMessage(*, session: Session, user_id: uuid.UUID, message: str, sender: str) -> ChatMessage:
    db_obj = ChatMessage(user_id=user_id, content=message, sender=sender)
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj

def create_activity(*, session: Session, activity_in: ActivityCreate) -> Activity:
    db_obj = Activity(**activity_in.model_dump())  # Create Activity from ActivityCreate data
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj

def create_high_school(*, session: Session, high_school_in: HighSchoolCreate) -> HighSchool:
    db_obj = HighSchool(**high_school_in.model_dump())  # Create HighSchool from HighSchoolCreate data
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj

